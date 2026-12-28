//! Desktop-only file boundary. All imported source files are read-only.
//! Exports go through a native Save dialog. No listening socket is required.
use base64::{Engine,engine::general_purpose::STANDARD};
use std::{fs,collections::HashMap,path::{Path,PathBuf},process::Command,time::SystemTime};
use serde_json::{Value,json};
use tao::window::Window;
use rfd::FileDialog;
use velodraft::{request,storage::*,project::{normalize,solve_doc}};
use std::hash::{DefaultHasher,Hash,Hasher};
use velodraft::{collection::Collection,workshop};

fn extension(path:&Path)->String{
    path.extension().and_then(|s|s.to_str()).unwrap_or_default().to_ascii_lowercase()
}
fn beside_app(name:&str)->Option<PathBuf>{
    std::env::current_exe().ok()?.parent().map(|dir|dir.join(name))
}
const PRACTICE:[&str;20]=["Pine Ridge 29","Slider practice","Cable practice","Full wrap practice","Relief practice","Tracing practice","Stock practice","Joint practice","Horst practice","Rocker practice","Hardware practice","Moving arm practice","Horst reference","Section practice","Unicrown practice","Hood practice","Socket practice","Klunker practice","Bikepacking practice","Bag designer practice"];
fn practice(name:&str)->Option<PathBuf>{
    if !PRACTICE.contains(&name){return None}
    beside_app("Example designs").map(|p|p.join(format!("{name}.velo"))).filter(|p|p.is_file()&&!p.is_symlink())
}
// Examples supplied next to the application start as unsaved working copies.
fn is_example(path:&Path)->bool{
    let Some(folder)=beside_app("Example designs") else{return false};
    let Some(dir)=path.parent() else{return false};
    dir==folder||matches!((dir.canonicalize(),folder.canonicalize()),(Ok(a),Ok(b)) if a==b)
}
fn stamp_file(path:&Path)->Result<u64,String>{
    let mut h=DefaultHasher::new();read(path)?.hash(&mut h);Ok(h.finish())
}
fn safe_stem(s:&str)->String{
    let stem:String=s.trim().chars().take(128).map(|c|if c.is_control()||r#"\/:*?"<>|"#.contains(c){'-'}else{c}).collect();
    if ensure_name(&stem).is_ok(){stem}else{"Bike".into()}
}
fn set_extension(mut path:PathBuf,ext:&str)->Result<PathBuf,String>{
    if extension(&path)=="bcad"{return Err("Imported source drawings are protected. Choose a new name.".into())}
    if extension(&path)!=ext{
        let mut name=path.file_name().ok_or("Choose a file name.")?.to_os_string();
        name.push(format!(".{ext}"));path.set_file_name(name);
        if path.exists(){return Err("The destination already exists. Select it explicitly to replace it.".into())}
    }
    if path.is_symlink(){return Err("Choose a regular destination file.".into())}
    Ok(path)
}
pub struct Desktop{
    updates:crate::updater::Updates,
    dirty:bool,
    pub live:WindowShare,
    checks:velodraft::packet_review::Lease,
    pub test:bool,
    pub ready:bool,
    pub exit:bool,
    known:HashMap<PathBuf,u64>,
    projects:Collection,
    folder:Option<PathBuf>,
    recent:Vec<PathBuf>,
    last_dir:Option<PathBuf>,
    launch:Option<PathBuf>,
    draft:PathBuf,
    keep_draft:bool,
}
impl Desktop{
    pub fn new(test:bool,launch:Option<PathBuf>)->Self{
        let recent=read_json(&data_dir().join("recent.json")).ok()
            .and_then(|v|serde_json::from_value::<Vec<PathBuf>>(v).ok()).unwrap_or_default();
        let last_dir=recent.first().and_then(|p|p.parent().map(PathBuf::from));
        let live=WindowShare::default();
        let draft=data_dir().join("Drafts").join(format!("{}.json",live.id));
        let folder=read_json(&data_dir().join("design-folder.json")).ok().and_then(|v|v.as_str().map(PathBuf::from));
        Self{live,test,updates:Default::default(),dirty:false,checks:Default::default(),projects:Collection::default(),folder,ready:false,exit:false,known:HashMap::new(),recent,last_dir,launch,draft,keep_draft:false}
    }
    pub fn browse(&mut self,path:PathBuf)->Result<Value,String>{
        self.projects.begin(path.clone())?;
        self.folder=Some(path.clone());
        if !self.test{save_json(&data_dir().join("design-folder.json"),&json!(path),true)?;}
        Ok(json!({"collection":true,"id":unique()}))
    }
    fn remember(&mut self,path:&Path){
        self.recent.retain(|p|p!=path);self.recent.insert(0,path.to_owned());self.recent.truncate(12);
        self.last_dir=path.parent().map(PathBuf::from);
        if !self.test{let _=save_json(&data_dir().join("recent.json"),&json!(self.recent),true);}
    }
    pub fn open(&mut self,path:&Path)->Result<Value,String>{
        let ext=extension(path);
        if !matches!(ext.as_str(),"velo"|"bcad"){return Err("Open a .velo project or a supported drawing.".into())}
        let doc=read_doc(path)?;
        solve_doc(&doc)?;
        self.remember(path);
        if ext=="velo"&&!is_example(path){
            self.known.insert(path.to_owned(),stamp_file(path)?);
            Ok(json!({"doc":doc,"path":path}))
        }else{Ok(json!({"doc":doc,"source":path,"path":""}))}
    }
    fn suggest(&self,window:&Window)->FileDialog{
        let mut dialog=FileDialog::new().set_parent(window);
        if let Some(dir)=self.last_dir.as_ref().filter(|p|p.is_dir()){dialog=dialog.set_directory(dir);}
        dialog
    }
    fn drafts(&self)->Vec<Value>{
        let mut list=vec![];
        if let Ok(entries)=fs::read_dir(data_dir().join("Drafts")){
            for file in entries.flatten(){
                let path=file.path();
                if extension(&path)!="json"||path==self.draft{continue}
                let dt=fs::metadata(&path).and_then(|v|v.modified()).unwrap_or(SystemTime::UNIX_EPOCH);
                if let Ok(rec)=read_json(&path){
                    if let Ok(doc)=normalize(rec["doc"].clone()){
                        if solve_doc(&doc).is_ok(){
                            list.push((dt,json!({"doc":doc,"path":"","recovery":path.file_stem(),"savedAt":dt.duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_secs()})));
                        }
                    }
                }
            }
        }
        list.sort_by_key(|f|std::cmp::Reverse(f.0));list.into_iter().take(5).map(|f|f.1).collect()
    }
    fn remove_draft(&self){
        if self.draft.is_file(){let _=fs::remove_file(&self.draft);}
    }
    pub fn finish(&mut self){self.updates.shutdown();self.checks.close();self.live.stop();if !self.keep_draft{self.remove_draft();}}
    fn save(&mut self,args:&Value,window:&Window)->Result<Value,String>{
        let doc=normalize(args["doc"].clone())?;
        solve_doc(&doc)?;
        let variant=args["variant"]==true;
        let chosen=args["path"].as_str().filter(|_|!variant).map(PathBuf::from).filter(|p|self.known.contains_key(p)&&extension(p)=="velo");
        let safe_test=data_dir().join("Test exports");
        let chosen=chosen.filter(|p|!self.test||p.parent()==Some(safe_test.as_path()));
        let path=if let Some(path)=chosen{
            if !path.exists()||self.known.get(&path)!=Some(&stamp_file(&path)?){
                return Err("The original file changed outside Velodraft. Use Save as to keep both versions.".into())
            }
            path
        }else if self.test{
            safe_test.join(format!("test-{}.velo",unique()))
        }else{
            let name=safe_stem(doc["name"].as_str().unwrap_or("Bike"));
            let Some(file)=self.suggest(window).set_title("Save a Velodraft project")
                .set_file_name(format!("{name}.velo")).add_filter("Velodraft project",&["velo"]).save_file()else{return Ok(Value::Null)};
            set_extension(file,"velo")?
        };
        if variant&&path.exists(){return Err("Save the variant under a new filename. The existing drawing is unchanged.".into())}
        if path.exists(){
            let stem=safe_stem(path.file_stem().and_then(|k|k.to_str()).unwrap_or("bike"));
            velodraft::history::preserve(&data_dir().join("Previous"),&path,&stem)?;
            // History can also contain explicitly saved files. Never purge
            // a builder's project merely because a revision is older.
        }
        save_json(&path,&doc,!variant)?;
        self.known.insert(path.clone(),stamp_file(&path)?);
        self.remember(&path);
        Ok(json!(path))
    }
    fn export(&self,args:&Value,window:&Window)->Result<Value,String>{
        let ext=args["ext"].as_str().ok_or("Choose an export format.")?;
        let name=safe_stem(args["name"].as_str().unwrap_or("Frame"));
        let filetype=match ext{"pdf"=>"PDF drawing","svg"=>"SVG drawing","csv"=>"CSV table","stl"=>"STL model",
            "dxf"=>"DXF drawing","step"=>"STEP model","glb"=>"3D assembly (GLB)","png"=>"PNG image","zip"=>"ZIP archive","json"=>"JSON data","txt"=>"Text",
            _=>return Err("Choose a supported format.".into())};
        let bytes=STANDARD.decode(args["base64"].as_str().ok_or("Empty file.")?).map_err(|e|e.to_string())?;
        if ext=="pdf"&&!bytes.starts_with(b"%PDF-"){return Err("Invalid PDF.".into())}
        if ext=="step" && (!bytes.starts_with(b"ISO-10303-21;") || !bytes.trim_ascii_end().ends_with(b"END-ISO-10303-21;")){
            return Err("Invalid STEP model.".into())
        }
        if ext=="glb" && (bytes.len()<28 || !bytes.starts_with(b"glTF\x02\0\0\0")
            || bytes[8..12]!=(bytes.len() as u32).to_le_bytes() || &bytes[16..20]!=b"JSON"){
            return Err("Invalid GLB assembly.".into())
        }
        let preview=args["preview"]==true&&ext=="pdf";
        let path=if preview||self.test{
            data_dir().join(if self.test{"Test exports"}else{"Print"}).join(format!("{name}-{}.{}",unique(),ext))
        }else{
            let Some(file)=self.suggest(window).set_title(format!("Export {filetype}")).set_file_name(format!("{name}.{ext}"))
                .add_filter(filetype,&[ext]).save_file()else{return Ok(Value::Null)};
            set_extension(file,ext)?
        };
        atomic(&path,&bytes,true)?;
        if preview&&!self.test{
            Command::new("explorer.exe").arg(&path).spawn().map_err(explain)?;
        }
        Ok(json!(path))
    }
    pub fn install_failed(&mut self,error:&str){self.updates.install_failed(error)}
    pub fn installation(&mut self,a:&Value)->Result<crate::updater::Installation,String>{
        if self.test{return Err("Updates are unavailable during diagnostics.".into())}
        if self.dirty{return Err("Save the current bike before restarting.".into())}
        let path=a["path"].as_str().filter(|s|!s.is_empty()).map(PathBuf::from);
        if let Some(p)=&path{
            if !self.known.contains_key(p)||extension(p)!="velo"||self.known.get(p)!=Some(&stamp_file(p)?){
                return Err("The saved drawing has changed. Reopen it or save a copy before restarting.".into())
            }
        }
        self.updates.take_install(a["version"].as_str().unwrap_or_default(),path)
    }
    pub fn handle(&mut self,cmd:&str,a:&Value,window:&Window)->Result<Value,String>{
        let data=data_dir();
        match cmd{
            "boot"=>{
                let (mut launch,mut error)=(Value::Null,Value::Null);
                let mut collection=false;
                if let Some(path)=self.launch.take(){
                    if path.is_dir(){match self.browse(path){Ok(_)=>collection=true,Err(e)=>error=json!(e)}}
                    else{match self.open(&path){Ok(v)=>launch=v,Err(e)=>error=json!(e)}}
                }
                let prefs=read_json(&data.join("settings.json")).unwrap_or(json!({}));
                let exercises=PRACTICE.into_iter().filter(|name|practice(name).is_some()).collect::<Vec<_>>();
                let recover=if launch.is_null(){self.drafts()}else{vec![]};
                return Ok(json!({"collection":collection,"launch":launch,"error":error,"prefs":prefs,"test":self.test,"diagnostic":self.test&&std::env::var_os("VELODRAFT_DATA_DIR").is_some(),"recent":self.recent,
                    "hasGuide":beside_app("Quick start.pdf").is_some_and(|p|p.is_file()),"hasExamples":!exercises.is_empty(),"exercises":exercises,
                    "updated":std::env::args_os().any(|a|a=="--after-update"),
                    "mcpPath":beside_app("velodraft-mcp.exe").filter(|p|p.is_file()&&!p.is_symlink()),
                    "aiFolder":documents(),"version":env!("CARGO_PKG_VERSION"),"recover":recover}))
            }
            "ready"|"failed"=>{
                self.ready=true;
                if self.test{save_json(&data.join("self-test.json"),&json!({"result":cmd,"data":a}),true)?;self.exit=true;}
            }
            "title"=>{
                let title=a["name"].as_str().unwrap_or("Drawing").replace(['\n','\r','\0']," ");
                self.dirty=a["dirty"]==true;
                window.set_title(&format!("{title}{}  —  Velodraft",if a["dirty"]==true{" *"}else{""}))
            }
            "collection"=>{
                match a["action"].as_str(){
                    Some("choose")=>{
                        let file=if self.test{Some(data.join("Test exports"))}else{
                          self.suggest(window).set_title("Browse a folder of bicycle designs").pick_folder()
                        };
                        let Some(folder)=file else{return Ok(Value::Null)};
                        self.browse(folder)?;
                    },
                    Some("clear")=>{
                        self.projects=Collection::default();self.folder=None;
                        if !self.test{save_json(&data.join("design-folder.json"),&Value::Null,true)?;}
                    },
                    Some("stop")=>self.projects.stop(),
                    action=>{
                       if action==Some("refresh") || !self.projects.loaded(){
                          if let Some(folder)=&self.folder{self.projects.begin(folder.clone())?;}
                       }
                    }
                }
                return Ok(self.projects.snapshot(a))
            }
            "collectionRead"=>{
                let path=PathBuf::from(a["target"].as_str().ok_or("Choose a design.")?);
                if !self.projects.contains(&path)||path.is_symlink(){return Err("Refresh this folder and select the file again.".into())}
                return read_doc(&path)
            }
            "open"=>{
                let path=if let Some(s)=a["target"].as_str().filter(|p|!p.is_empty()){
                    let p=PathBuf::from(s);
                    if !self.recent.contains(&p)&&!self.known.contains_key(&p)&&!(self.projects.contains(&p)&&!p.is_symlink())&&!p.starts_with(documents()){return Err("Use Open to choose this project.".into())}p
                }else{
                    let mut d=self.suggest(window).set_title("Open design").add_filter("Bicycle designs",&["velo","bcad"])
                        .add_filter("Velodraft",&["velo"]).add_filter("Imported drawing",&["bcad"]);
                    if a["ai"]==true{fs::create_dir_all(documents()).map_err(explain)?;d=d.set_directory(documents());}
                    let Some(file)=d.pick_file()else{return Ok(Value::Null)};file
                };
                return self.open(&path)
            }
            "previousList"|"previousRead"=>{
                let file=a["path"].as_str().map(PathBuf::from)
                    .filter(|p|self.known.contains_key(p)&&extension(p)=="velo")
                    .ok_or("Open a saved Velodraft project to see its previous versions.")?;
                let stem=safe_stem(file.file_stem().and_then(|k|k.to_str()).unwrap_or("bike"));
                let folder=data.join("Previous");
                if cmd=="previousList"{return velodraft::history::browse(&folder,&file,&stem)}
                return velodraft::history::snapshot(&folder,&file,&stem,a["id"].as_str().ok_or("Choose a previous version.")?)
            }
            "save"=>return self.save(a,window),
            "export"=>return self.export(a,window),
            "readWorkshop"=>{
                let Some(path)=self.suggest(window).set_title("Review workshop backup")
                    .add_filter("Velodraft workshop",&["json"]).pick_file() else{return Ok(Value::Null)};
                return workshop::load(&path)
            }
            "restoreWorkshop"=>return workshop::restore(&data,&a["prefs"],&a["target"]).map(|p|json!(p)),
            "photo"=>{
                let Some(file)=self.suggest(window).set_title("Choose reference photo").add_filter("Images",&["png","jpg","jpeg","webp"]).pick_file()else{return Ok(Value::Null)};
                let ext=match extension(&file).as_str(){"png"=>"png","jpg"|"jpeg"=>"jpeg","webp"=>"webp",_=>return Err("Choose a PNG, JPEG or WebP.".into())};
                if fs::metadata(&file).map_err(explain)?.len()>12*1024*1024{return Err("Use an image smaller than 12 MB.".into())}
                return Ok(json!(format!("data:image/{ext};base64,{}",STANDARD.encode(fs::read(file).map_err(explain)?))))
            }
            "practice"=>{
                let name=a["exercise"].as_str().unwrap_or(if a["slider"]==true{"Slider practice"}else{"Pine Ridge 29"});
                let file=practice(name).ok_or("Keep the Example designs folder beside Velodraft.exe.")?;
                return self.open(&file)
            }
            "guideBook"=>{
                let file=beside_app("Quick start.pdf").filter(|p|p.is_file()&&!p.is_symlink()).ok_or("Keep Quick start.pdf beside Velodraft.exe.")?;
                if !self.test{Command::new("explorer.exe").arg(file).spawn().map_err(explain)?;}
            }
            "openFolder"=>{
                let folder=match a["kind"].as_str(){Some("workshop")=>data.join("Workshop backups"),Some("history")=>data.join("Previous"),Some("drafts")=>data.join("Drafts"),_=>documents()};
                fs::create_dir_all(&folder).map_err(explain)?;
                if !self.test{Command::new("explorer.exe").arg(folder).spawn().map_err(explain)?;}
            }
            "updateStatus"=>return Ok(self.updates.status()),
            "updateCheck" if !self.test=>return self.updates.check(),
            "updateDownload" if !self.test=>return self.updates.download(),
            "updateCancel"=>return Ok(self.updates.cancel()),
            "updateLocal" if !self.test=>{
                if self.updates.running(){return Ok(self.updates.status())}
                let file=FileDialog::new().set_parent(window).set_title("Choose the signed Velodraft Windows ZIP")
                    .add_filter("Velodraft Windows package",&["zip"]).pick_file();
                return match file{Some(file)=>self.updates.local(file),None=>Ok(self.updates.status())}
            }
            "updateBackups" if !self.test=>self.updates.backups()?,
            "openAISetup"=>{
                if !self.test{Command::new("explorer.exe").arg("https://github.com/RedOctober357/velodraft/blob/main/docs/connect-ai.md").spawn().map_err(explain)?;}
            }
            "openReleases"=>{
                if !self.test{Command::new("explorer.exe").arg("https://github.com/RedOctober357/velodraft/releases").spawn().map_err(explain)?;}
            }
            "openBearingSource"=>{
                let url=a["url"].as_str().ok_or("Select a suspension reference.")?;
                if !velodraft::linkage::plates::approved_url(url) && !velodraft::linkage::shocks::approved_url(url){return Err("Unknown suspension reference.".into())}
                if !self.test{Command::new("explorer.exe").arg(url).spawn().map_err(explain)?;}
            }
            "openInsertReference"=>{
                let url=velodraft::inserts::INSERTS["references"][a["key"].as_str().unwrap_or("")].as_str().filter(|s|s.starts_with("https://")).ok_or("Unknown insert reference.")?;
                if !self.test{Command::new("explorer.exe").arg(url).spawn().map_err(explain)?;}
            }
            "openFrameReference"=>{
                let url=velodraft::rear_parts::source(a["slot"].as_str().unwrap_or(""),a["id"].as_str().unwrap_or(""),a["drawing"]==true).ok_or("Unknown frame part reference.")?;
                if !self.test{Command::new("explorer.exe").arg(url).spawn().map_err(explain)?;}
            }
            "openReference"=>{
                let refs:Value=serde_json::from_str(include_str!("sources.json")).unwrap();
                let key=a["key"].as_str().ok_or("Select a reference.")?;
                let url=refs[key]["url"].as_str().filter(|s|s.starts_with("https://")).ok_or("Unknown source.")?;
                if !self.test{Command::new("explorer.exe").arg(url).spawn().map_err(explain)?;}
            }
            "draft"=>if a["doc"].is_null(){self.remove_draft()}else{save_json(&self.draft,a,true)?},
            "removeDraft"=>{
                let key=a["key"].as_str().ok_or("Choose a draft.")?;
                if !key.is_empty()&&key.chars().all(|c|c.is_ascii_hexdigit()||c=='-'){
                    let file=data.join("Drafts").join(format!("{key}.json"));
                    if file.exists(){fs::remove_file(file).map_err(explain)?;}
                }
            }
            "keepHardware"=>return velodraft::reference_mesh::store(&data,&a["models"]),
            "readHardware"=>return velodraft::reference_mesh::recall(&data,a["key"].as_str().unwrap_or_default()),
            "retireHardware"=>{
                velodraft::reference_mesh::retire(&data,a["key"].as_str().unwrap_or_default())?;
                return Ok(Value::Null)
            }
            "prefs"=>{if a["prefs"].is_object(){save_json(&data.join("settings.json"),&a["prefs"],true)?;}}
            "packetShare"=>return self.checks.publish(&a["manifest"]),
            "packetRenew"=>self.checks.renew(a["ticket"].as_str().unwrap_or_default())?,
            "packetStop"=>self.checks.revoke(a["ticket"].as_str().unwrap_or_default()),
            "share"=>return self.live.publish(&a["doc"],&a["shop"]),
            "shareOff"=>self.live.stop(),
            "poll"=>return self.live.poll(),
            "resolve"=>self.live.consume(a["id"].as_str().unwrap_or_default())?,
            "quit"=>{self.keep_draft=a["keep"]==true;self.exit=true}
            _=>return request(cmd,a)
        }
        Ok(json!(true))
    }
}

