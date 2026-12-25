#![cfg_attr(target_os="windows",windows_subsystem="windows")]
mod desktop;
mod capture;
mod inbox;
mod updater;
use std::{borrow::Cow,fs,path::PathBuf,time::{Instant,Duration},panic::AssertUnwindSafe};
use serde_json::{json,Value};
use tao::{dpi::LogicalSize,event::{Event, WindowEvent},event_loop::{ControlFlow,EventLoopBuilder},window::{WindowBuilder,Icon}};
use velodraft::storage::{data_dir,save_json};
use wry::{WebViewBuilder,WebContext,DragDropEvent,NewWindowResponse,http::Response};

enum Ui{
    Call(String),Open(PathBuf),Reply(u64,Result<Value,String>),
    Installed(u64,Result<(),String>),Resumed(Result<(),String>),BrowserExited,
}

// WebView2 needs its owning thread to dispatch messages for the next
// editor, even when the new window lives in another process.
fn background(
    proxy:tao::event_loop::EventLoopProxy<Ui>,
    job:impl FnOnce()->Result<(),String>+Send+'static,
    done:impl FnOnce(Result<(),String>)->Ui+Send+'static,
)->Result<(),String>{
    std::thread::Builder::new().name("velodraft-install".into()).spawn(move||{
        let result=std::panic::catch_unwind(AssertUnwindSafe(job))
            .unwrap_or_else(|_|Err("Installation was interrupted. Check App backups before retrying.".into()));
        let _=proxy.send_event(done(result));
    }).map(|_|()).map_err(|e|format!("Cannot start the update worker. {e}"))
}

fn main(){
    if let Err(e)=run(){
        let message=format!("Velodraft could not start.\n\n{e}\n\nCheck that the Microsoft Edge WebView2 Runtime is available.");
        let _=save_json(&data_dir().join("startup-error.json"),&json!({"error":message}),true);
        if !std::env::args().any(|a|a=="--self-test")&&updater::restart::pending().is_none(){
            rfd::MessageDialog::new().set_title("Velodraft").set_description(&message).set_level(rfd::MessageLevel::Error).show();
        }
    }
}
fn run()->Result<(),Box<dyn std::error::Error>>{
    let test=std::env::args().any(|x|x=="--self-test");
    let mut restart=updater::restart::pending();
    // A slow child that outlives a canceled restart must never open a
    // second editor against the restored installation.
    if restart.is_none()&&std::env::args_os().any(|a|a=="--after-update"){return Ok(())}
    let mut files=std::env::args_os().skip(1).filter(|a|a!="--after-update"&&a!="--self-test").map(PathBuf::from);
    let launch=if restart.is_some(){files.next()}else{files.find(|p|p.is_file()||p.is_dir())};
    if restart.is_some()&&launch.as_ref().is_some_and(|p|!p.is_file()){
        return Err("The saved bike is unavailable. The update cannot reopen it.".into())
    }
    // Older installers stall the browser process while awaiting readiness.
    // Only their first hidden editor uses a temporary rendering profile.
    // Projects, settings and shop data stay at their actual locations.
    let mut bridging=restart.is_some()&&updater::restart::legacy_parent();
    let mut temporary=if bridging{Some(tempfile::Builder::new().prefix("Velodraft-handoff-").tempdir()?)}else{None};
    let mut installing=false;
    let start=Instant::now();let timeout=start+Duration::from_secs(38);
    let event_loop=EventLoopBuilder::<Ui>::with_user_event().build();
    let feedback_proxy=event_loop.create_proxy();
    let update_proxy=event_loop.create_proxy();
    let mut feedback_jobs=(!bridging||test).then(||inbox::start(event_loop.create_proxy(),test));
    let ipc=event_loop.create_proxy();let drop_proxy=event_loop.create_proxy();
    let icon=Icon::from_rgba(include_bytes!("../dist/brand.rgba").to_vec(),128,128).ok();
    let window=WindowBuilder::new().with_title("Velodraft").with_visible(!test&&restart.is_none()).with_window_icon(icon)
        .with_inner_size(LogicalSize::new(1450,920)).with_min_inner_size(LogicalSize::new(970,640))
        .with_maximized(!test).build(&event_loop)?;
    fs::create_dir_all(data_dir())?;
    let profile=temporary.as_ref().map(|d|d.path().join("WebView")).unwrap_or_else(||data_dir().join("WebView"));
    let mut context=WebContext::new(Some(profile));
    let mut app=desktop::Desktop::new(test,launch.clone());
    let web=WebViewBuilder::new_with_web_context(&mut context)
     .with_incognito(bridging)
     .with_devtools(false).with_background_color((245,247,250,255))
     .with_custom_protocol("velodraft".into(),|_,r|{
       // Only the CAD worker can compile WASM. Its CSP permits loading
       // the kernel from this local protocol. No external origins.
       if r.uri().path()=="/step-worker.js" {
          return Response::builder().header("Content-Type","text/javascript; charset=utf-8")
              .header("Cache-Control","no-store")
              .header("Content-Security-Policy","default-src 'none'; script-src 'unsafe-eval'; connect-src 'self'")
              .body(Cow::Borrowed(&include_bytes!("../dist/step-worker.js")[..])).unwrap()
       }
       if r.uri().path()=="/occt-wasm.wasm" {
          let module=std::env::current_exe().ok().and_then(|exe|{
              let root=exe.parent()?;
              let mut path=root.join("occt-wasm.wasm");
              if !path.exists() && root.parent()?.ends_with("target") {
                  path=root.parent()?.parent()?.join("dist").join("occt-wasm.wasm");
              }
              if !fs::metadata(&path).is_ok_and(|m|m.is_file()&&m.len()<=96*1024*1024){return None}
              fs::read(path).ok()
          });
          return Response::builder().status(if module.is_some(){200}else{404})
             .header("Content-Type","application/wasm").header("Cache-Control","no-store")
             .body(Cow::Owned(module.unwrap_or_default())).unwrap()
       }
       let (mime,data):(&str,&'static [u8])=match r.uri().path(){
        ""|"/"|"/index.html"=>("text/html; charset=utf-8",include_bytes!("../dist/index.html")),
        "/app.js"=>("text/javascript; charset=utf-8",include_bytes!("../dist/app.js")),
        "/app.css"=>("text/css; charset=utf-8",include_bytes!("../dist/app.css")),
        _=>return Response::builder().status(404).body(Cow::Borrowed(&[][..])).unwrap()
       };
       Response::builder().header("Content-Type",mime).header("Cache-Control","no-store").header("X-Content-Type-Options","nosniff").body(Cow::Borrowed(data)).unwrap()
     })
     .with_navigation_handler(|url|{
        ["velodraft://localhost","http://velodraft.localhost","https://velodraft.localhost"].iter()
            .any(|origin|url.trim_end_matches('/')==*origin || url==format!("{origin}/index.html"))
     })
     .with_new_window_req_handler(|_,_|NewWindowResponse::Deny)
     .with_ipc_handler(move |msg|{let _=ipc.send_event(Ui::Call(msg.into_body()));})
     .with_drag_drop_handler(move |event|{
         if let DragDropEvent::Drop{paths,..}=event{if let Some(path)=paths.into_iter().next(){let _=drop_proxy.send_event(Ui::Open(path));}}
         true
     })
     .with_url("velodraft://localhost/").build(&window)?;
    let mut browser=Some(web);
    let mut closing:Option<updater::profile::Shutdown>=None;
    event_loop.run(move |evt,_,flow|{
        let Some(web)=browser.as_ref() else{
            if let Some(listener)=&closing && Instant::now()<listener.deadline && !matches!(evt,Event::UserEvent(Ui::BrowserExited)){
                *flow=ControlFlow::WaitUntil(listener.deadline);
            }else{
                closing.take();
                temporary.take();
                *flow=ControlFlow::Exit;
            }
            return;
        };
        *flow=if !app.ready{ControlFlow::WaitUntil(timeout)}else{ControlFlow::Wait};
        if !app.ready&&Instant::now()>timeout {
            app.ready=true;
            let _=save_json(&data_dir().join("startup-error.json"),&json!({"error":"Editor startup timed out","address":web.url().ok()}),true);
            if test||restart.is_some(){app.exit=true;}
        }
        match evt{
            Event::UserEvent(Ui::Installed(id,result))=>{
                match result{
                    Ok(())=>app.exit=true,
                    Err(error)=>{
                        installing=false;
                        app.install_failed(&error);
                        let _=update_proxy.send_event(Ui::Reply(id,Err(error)));
                    }
                }
            }
            Event::UserEvent(Ui::Resumed(result))=>{
                if result.is_ok(){
                    app.exit=true
                }else{
                    // The original installer has released its lock. If the normal
                    // profile cannot open, keep the verified editor usable.
                    bridging=false;
                    feedback_jobs=Some(inbox::start(feedback_proxy.clone(),false));
                    window.set_visible(true);
                    let _=web.evaluate_script("window.vdEvent('drop',{error:'The update succeeded, but print history is unavailable in this temporary session. Save your work and reopen Velodraft to use the normal profile.'})");
                }
            }
            Event::UserEvent(Ui::Reply(id,result))=>{
                let reply=match result{Ok(data)=>json!({"value":data}),Err(error)=>json!({"error":error})};
                let _=web.evaluate_script(&format!("window.vdReply({id},{reply});"));
            }
            Event::UserEvent(Ui::Call(payload))=>{
                if let Ok(mut v)=serde_json::from_str::<Value>(&payload){
                    let id=v["id"].as_u64().unwrap_or(0);
                    let cmd=v["cmd"].as_str().unwrap_or("");
                    if installing{
                        let _=update_proxy.send_event(Ui::Reply(id,Err("An update is being installed.".into())));
                        return;
                    }
                    if cmd=="updateInstall"&&!bridging{
                        let result=app.installation(&v["args"]).and_then(|job|{
                            background(update_proxy.clone(),move||job.run(),move|r|Ui::Installed(id,r))
                        });
                        match result{
                            Ok(())=>installing=true,
                            Err(e)=>{let _=update_proxy.send_event(Ui::Reply(id,Err(e)));}
                        }
                        return;
                    }
                    if bridging&&!test&&(matches!(cmd,"prefs"|"draft")||cmd.starts_with("feedback")){
                        let _=update_proxy.send_event(Ui::Reply(id,Ok(Value::Null)));
                        return;
                    }
                    if cmd=="feedbackCapture"{
                        if let Err(error)=capture::start(web,id,feedback_proxy.clone()){
                            let _=feedback_proxy.send_event(Ui::Reply(id,Err(error)));
                        }
                        return;
                    }
                    if cmd.starts_with("feedback"){
                        let path=if cmd=="feedbackImport"&&!test{
                            rfd::FileDialog::new().set_parent(&window).set_title("Import a Velodraft feedback report")
                                .add_filter("Velodraft report",&["zip"]).pick_file()
                        }else{None};
                        let job=(id,cmd.to_owned(),v["args"].take(),path);
                        if feedback_jobs.as_ref().is_none_or(|tx|tx.try_send(job).is_err()){let _=feedback_proxy.send_event(Ui::Reply(id,Err("Another feedback operation is in progress.".into())));}
                        return;
                    }
                    // A diagnostic editor exits as part of handling 'ready'.
                    // It must still signal success before it shuts down.
                    let signal=if !app.exit&&matches!(cmd,"ready"|"failed"){restart.take()}else{None};
                    let mut r=std::panic::catch_unwind(AssertUnwindSafe(||app.handle(cmd,&v["args"],&window)))
                      .unwrap_or_else(|_|Err("Unable to process this input. Your previous design is still open.".into()));
                    if cmd=="boot"&&restart.is_some(){
                        // A fallback starter bike cannot acknowledge a requested file.
                        if !r.as_ref().is_ok_and(|b|updater::restart::loaded(b,launch.as_deref())){
                            app.exit=true;
                        }
                        if bridging&&!test&&let Ok(b)=&mut r{b["test"]=json!(true);}
                    }
                    if let Some(signal)=signal{
                        if cmd!="ready"||r.is_err()||!updater::restart::acknowledge(&signal){
                            app.exit=true;
                        }else if bridging&&!test{
                            let reopen=launch.clone();
                            if let Err(e)=background(update_proxy.clone(),move||updater::restart::resume(&signal,reopen.as_deref()),Ui::Resumed){
                                let _=update_proxy.send_event(Ui::Resumed(Err(e)));
                            }
                        }else if !test{window.set_visible(true);}
                    }
                    let reply=match r{Ok(data)=>json!({"value":data}),Err(error)=>json!({"error":error})};
                    let _=web.evaluate_script(&format!("window.vdReply({id},{reply});"));
                }
            }
            Event::UserEvent(Ui::Open(path)) if !installing&&!bridging=>{
                let r=if path.is_dir(){app.browse(path)}else{app.open(&path)}.unwrap_or_else(|e|json!({"error":e}));
                let _=web.evaluate_script(&format!("window.vdEvent('drop',{r})"));
            }
            Event::WindowEvent{event:WindowEvent::CloseRequested,..} if !installing&&!bridging=>{
                if test||!app.ready{app.exit=true}
                else{let _=web.evaluate_script("window.vdEvent('close',null)");}
            }
            _=>{}
        }
        if app.exit{
            app.finish();
            if temporary.is_some(){
                closing=updater::profile::Shutdown::observe(web,update_proxy.clone());
                browser.take();
            }
            if let Some(listener)=&closing{*flow=ControlFlow::WaitUntil(listener.deadline)}
            else{temporary.take();*flow=ControlFlow::Exit}
        }
    })
}

