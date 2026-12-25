//! The desktop may opt in to sharing one revision at a time. No TCP listener
//! is involved. Proposals have a unique target window and an exact base token.
use std::{fs,io::{self,Write},path::{Path,PathBuf},time::{SystemTime,UNIX_EPOCH}};
use serde_json::{json,Value};
use crate::project::{normalize,parse_doc,solve_doc};

pub const MAX_FILE:u64=48*1024*1024;
pub fn data_dir()->PathBuf{
    std::env::var_os("VELODRAFT_DATA_DIR").map(PathBuf::from).unwrap_or_else(||
        std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir).join("Velodraft"))
}
pub fn stamp()->u128{SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos()}
pub fn unique()->String{format!("{:x}-{:x}",std::process::id(),stamp())}
pub fn atomic(path:&Path,b:&[u8],replace:bool)->Result<(),String>{
    let parent=path.parent().ok_or("Choose a folder.")?;
    fs::create_dir_all(parent).map_err(explain)?;
    let mut f=tempfile::NamedTempFile::new_in(parent).map_err(explain)?;
    f.write_all(b).map_err(explain)?;
    f.as_file().sync_all().map_err(explain)?;
    if replace{f.persist(path)}else{f.persist_noclobber(path)}.map_err(|e|explain(e.error))?;
    Ok(())
}
pub fn explain(e:io::Error)->String{
    if e.kind()==io::ErrorKind::AlreadyExists{"A file with that name exists. Choose another name.".into()}
    else{e.to_string()}
}
pub fn save_json(path:&Path,v:&Value,replace:bool)->Result<(),String>{
    let b=serde_json::to_vec(v).map_err(|e|e.to_string())?;
    if b.len() as u64>MAX_FILE{return Err("This project exceeds 48 MB. Use a smaller reference image.".into())}
    atomic(path,&b,replace)
}
pub fn read(path:&Path)->Result<String,String>{
    let meta=fs::metadata(path).map_err(explain)?;
    if !meta.is_file()||meta.len()>MAX_FILE{return Err("Select a file smaller than 48 MB.".into())}
    fs::read_to_string(path).map_err(explain)
}
pub fn read_json(path:&Path)->Result<Value,String>{
    serde_json::from_str(&read(path)?).map_err(|e|e.to_string())
}
pub fn read_doc(path:&Path)->Result<Value,String>{
    let name=path.file_stem().and_then(|n|n.to_str()).unwrap_or("Imported");
    parse_doc(&read(path)?,name)
}
pub fn documents()->PathBuf{data_dir().join("AI projects")}
pub fn ensure_name(name:&str)->Result<(),String>{
    let stem=name.split('.').next().unwrap_or("").trim().to_ascii_uppercase();
    if name.is_empty()||name.len()>196||name.trim()!=name||name.starts_with('.')||name.ends_with('.')||
       name.contains(['/', '\\',':','*','?','"','<','>','|'])||name.chars().any(char::is_control)||
       ["CON","NUL","AUX","PRN","CLOCK$"].contains(&stem.as_str())||
       (stem.len()==4&&(stem.starts_with("COM")||stem.starts_with("LPT"))&&stem.as_bytes()[3].is_ascii_digit()){
        return Err("Provide a plain filename without folders or reserved characters.".into())
    }
    Ok(())
}
pub fn workspace_doc(name:&str)->Result<PathBuf,String>{
    ensure_name(name)?;
    let root=documents().canonicalize().map_err(explain)?;
    let file=root.join(name);
    let suffix=file.extension().and_then(|e|e.to_str()).unwrap_or("").to_ascii_lowercase();
    if !matches!(suffix.as_str(),"velo"|"bcad")||file.is_symlink(){return Err("Choose a project or a supported drawing in the AI projects folder.".into())}
    let canon=file.canonicalize().map_err(explain)?;
    if canon.parent()!=Some(root.as_path()){return Err("That file is outside the AI projects folder.".into())}
    Ok(canon)
}
pub fn project_list()->Result<Value,String>{
    let root=documents();fs::create_dir_all(&root).map_err(explain)?;
    let mut list=Vec::new();
    for file in fs::read_dir(&root).map_err(explain)?.flatten(){
        if let Some(n)=file.file_name().to_str(){if workspace_doc(n).is_ok(){list.push(n.to_owned())}}
    }
    list.sort();Ok(json!({"folder":root,"files":list}))
}
pub fn save_copy(doc:&Value,name:&str)->Result<PathBuf,String>{
    let mut name=name.to_owned();
    if !name.to_ascii_lowercase().ends_with(".velo"){name.push_str(".velo");}
    ensure_name(&name)?;
    let path=documents().join(name);
    let doc=normalize(doc.clone())?;
    solve_doc(&doc)?;
    save_json(&path,&doc,false)?;
    Ok(path)
}

fn live_root()->PathBuf{data_dir().join("Sessions")}
fn current(id:&str)->Result<PathBuf,String>{
    if id.is_empty() || id.len()>80 || !id.chars().all(|c|c.is_ascii_hexdigit()||c=='-'){return Err("Invalid sharing session.".into())}
    Ok(live_root().join(format!("{id}.json")))
}
fn pending(id:&str)->Result<PathBuf,String>{Ok(current(id)?.with_extension("proposal"))}
fn active(path:&Path)->bool{
    fs::metadata(path.with_extension("heartbeat")).and_then(|m|m.modified()).ok().and_then(|m|m.elapsed().ok()).is_some_and(|d|d.as_secs()<45)
}
fn missing()->String{"Open a design in Velodraft and turn on Share this design. Reload the current revision after any manual edits.".into()}
pub fn session(id:&str)->Result<Value,String>{
    let path=current(id)?;
    if !active(&path){return Err(missing())}
    read_json(&path).map_err(|_|missing())
}
pub fn sessions()->Vec<Value>{
    let mut list=vec![];
    if let Ok(files)=fs::read_dir(live_root()){
        for entry in files.flatten(){
            let p=entry.path();
            if p.extension().is_none_or(|e|e!="json")||!active(&p){continue}
            if let Ok(v)=read_json(&p){
                list.push(json!({"window":v["window"],"token":v["token"],"name":v["doc"]["name"],"revision":v["doc"]["revision"]}));
            }
        }
    }
    list
}
pub fn propose(id:&str,token:&str,doc:&Value,note:&str)->Result<Value,String>{
    offer(id,token,doc,note,None)
}
pub fn propose_component(id:&str,token:&str,doc:&Value,item:&Value)->Result<Value,String>{
    offer(id,token,doc,if item["group"]=="tube"{"Check the drawing, stock ends, sections and wall before using this tube."}else{"Review the source and dimensions before adding the component."},Some(item))
}
fn offer(id:&str,token:&str,doc:&Value,note:&str,item:Option<&Value>)->Result<Value,String>{
    if note.is_empty()||note.len()>1200{return Err("Summarize the proposed changes in 1–1200 characters.".into())}
    let v=session(id)?;
    if v["token"]!=token{return Err("The drawing has changed since it was read. Reload it and reapply the intended changes.".into())}
    if item.is_none()&&v["doc"]==*doc{return Err("This revision is already open. Make a change first.".into())}
    solve_doc(doc)?;
    let uid=unique();
    let mut payload=json!({"id":uid,"window":id,"token":token,"doc":doc,"note":note});
    if let Some(item)=item{payload[if item["group"]=="tube"{"tubeProfile"}else{"component"}]=item.clone();}
    save_json(&pending(id)?,&payload,false).map_err(|e|if pending(id).is_ok_and(|p|p.exists()){
        "A proposal is waiting for review. The user can accept or dismiss it in Velodraft.".to_string()
    }else{e})?;
    Ok(json!({"proposal":uid,"status":"waiting for review","saved":false}))
}

pub struct WindowShare{pub id:String}
impl Default for WindowShare{fn default()->Self{Self{id:unique()}}}
impl WindowShare{
    pub fn publish(&self,doc:&Value,shop:&Value)->Result<Value,String>{
        let path=current(&self.id)?;
        let token=unique();
        let clean=normalize(doc.clone())?;
        // Reference photos remain in the drawing. They do not go to the AI.
        let mut shared=clean;
        shared["drawing"]=json!({"marks":[],"overlay":null});
        let workshop=if shop.is_null(){Value::Null}else{crate::shop_tools::shared(shop)?};
        save_json(&path,&json!({"token":token,"window":self.id,"doc":shared,"shop":workshop}),true)?;
        fs::write(path.with_extension("heartbeat"),b"").map_err(explain)?;
        Ok(json!({"window":self.id,"token":token}))
    }
    pub fn poll(&self)->Result<Value,String>{
        let path=current(&self.id)?;
        if !path.exists(){return Ok(Value::Null)}
        fs::write(path.with_extension("heartbeat"),b"").map_err(explain)?;
        let q=pending(&self.id)?;
        if q.exists(){read_json(&q)}else{Ok(Value::Null)}
    }
    pub fn consume(&self,uid:&str)->Result<(),String>{
        let q=pending(&self.id)?;
        if q.exists()&&read_json(&q)?["id"]==uid{fs::remove_file(q).map_err(explain)?}
        Ok(())
    }
    pub fn stop(&self){
        if let Ok(p)=current(&self.id){
            let _=fs::remove_file(p.with_extension("heartbeat"));
            let _=fs::remove_file(p.with_extension("proposal"));
            let _=fs::remove_file(p);
        }
    }
}
impl Drop for WindowShare{fn drop(&mut self){self.stop()}}

