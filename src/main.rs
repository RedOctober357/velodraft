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

enum Ui{Call(String),Open(PathBuf),Reply(u64,Result<Value,String>)}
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
    let launch=std::env::args_os().skip(1).filter(|a|a!="--after-update"&&a!="--self-test").map(PathBuf::from).find(|p|p.is_file()||p.is_dir());
    let start=Instant::now();let timeout=start+Duration::from_secs(38);
    let event_loop=EventLoopBuilder::<Ui>::with_user_event().build();
    let feedback_proxy=event_loop.create_proxy();
    let feedback_jobs=inbox::start(event_loop.create_proxy(),test);
    let ipc=event_loop.create_proxy();let drop_proxy=event_loop.create_proxy();
    let icon=Icon::from_rgba(include_bytes!("../dist/brand.rgba").to_vec(),128,128).ok();
    let window=WindowBuilder::new().with_title("Velodraft").with_visible(!test&&restart.is_none()).with_window_icon(icon)
        .with_inner_size(LogicalSize::new(1450,920)).with_min_inner_size(LogicalSize::new(970,640))
        .with_maximized(!test).build(&event_loop)?;
    fs::create_dir_all(data_dir())?;
    let mut context=WebContext::new(Some(data_dir().join("WebView")));
    let mut app=desktop::Desktop::new(test,launch);
    let web=WebViewBuilder::new_with_web_context(&mut context)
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
    event_loop.run(move |evt,_,flow|{
        *flow=if !app.ready{ControlFlow::WaitUntil(timeout)}else{ControlFlow::Wait};
        if !app.ready&&Instant::now()>timeout {
            app.ready=true;
            let _=save_json(&data_dir().join("startup-error.json"),&json!({"error":"Editor startup timed out","address":web.url().ok()}),true);
            if test||restart.is_some(){app.exit=true;}
        }
        match evt{
            Event::UserEvent(Ui::Reply(id,result))=>{
                let reply=match result{Ok(data)=>json!({"value":data}),Err(error)=>json!({"error":error})};
                let _=web.evaluate_script(&format!("window.vdReply({id},{reply});"));
            }
            Event::UserEvent(Ui::Call(payload))=>{
                if let Ok(mut v)=serde_json::from_str::<Value>(&payload){
                    let id=v["id"].as_u64().unwrap_or(0);
                    let cmd=v["cmd"].as_str().unwrap_or("");
                    if cmd=="feedbackCapture"{
                        if let Err(error)=capture::start(&web,id,feedback_proxy.clone()){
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
                        if feedback_jobs.try_send(job).is_err(){let _=feedback_proxy.send_event(Ui::Reply(id,Err("Another feedback operation is in progress.".into())));}
                        return;
                    }
                    let r=std::panic::catch_unwind(AssertUnwindSafe(||app.handle(cmd,&v["args"],&window)))
                      .unwrap_or_else(|_|Err("Unable to process this input. Your previous design is still open.".into()));
                    if matches!(cmd,"ready"|"failed")&&let Some(signal)=restart.take(){
                        if cmd=="ready"&&r.is_ok()&&updater::restart::acknowledge(&signal){
                            if !test{window.set_visible(true);}
                        }else{app.exit=true}
                    }
                    let reply=match r{Ok(data)=>json!({"value":data}),Err(error)=>json!({"error":error})};
                    let _=web.evaluate_script(&format!("window.vdReply({id},{reply});"));
                }
            }
            Event::UserEvent(Ui::Open(path))=>{
                let r=if path.is_dir(){app.browse(path)}else{app.open(&path)}.unwrap_or_else(|e|json!({"error":e}));
                let _=web.evaluate_script(&format!("window.vdEvent('drop',{r})"));
            }
            Event::WindowEvent{event:WindowEvent::CloseRequested,..}=>{
                if test||!app.ready{app.exit=true}
                else{let _=web.evaluate_script("window.vdEvent('close',null)");}
            }
            _=>{}
        }
        if app.exit{app.finish();*flow=ControlFlow::Exit}
    })
}

