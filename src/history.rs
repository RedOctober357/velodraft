//! Local, read-only revision picker. Use the same backup files as Save.
//! A short stable path tag separates identically named bikes. It is a
//! grouping hint only. Reads are limited to files in the history folder.
use crate::storage::{atomic,explain,read,read_doc,unique,MAX_FILE};
use serde_json::{Value,json};
use std::{fs,path::Path};

fn tag(file:&Path)->String{
    let name=file.canonicalize().unwrap_or_else(|_|file.to_owned());
    let mut key=0xcbf29ce484222325u64;
    for b in name.to_string_lossy().to_lowercase().as_bytes(){
        key=(key^(*b as u64)).wrapping_mul(0x100000001b3);
    }
    format!("p{key:016x}")
}
fn key(file:&Path,stem:&str)->String{format!("{stem}-{}",tag(file))}
pub fn preserve(dir:&Path,file:&Path,stem:&str)->Result<(),String>{
    let path=dir.join(format!("{}-{}.velo",key(file,stem),unique()));
    atomic(&path,read(file)?.as_bytes(),false)
}
fn fields(stem:&str,prefix:&str,name:&str)->Option<(bool,u128)>{
    // Read older name-only records separately. Never guess which project
    // a backup belonged to based solely on a reused filename.
    let raw=name.strip_suffix(".velo")?;
    let (rest,time)=raw.rsplit_once('-')?;
    let (base,pid)=rest.rsplit_once('-')?;
    if time.len()<12||time.len()>32||pid.len()>8||u32::from_str_radix(pid,16).is_err(){return None}
    let nanos=u128::from_str_radix(time,16).ok()?;
    if base.eq_ignore_ascii_case(prefix){Some((false,nanos))}
    else if base.eq_ignore_ascii_case(stem){Some((true,nanos))}
    else{None}
}
fn plain(p:&Path)->bool{
    p.symlink_metadata().is_ok_and(|m|m.is_file()&&m.len()<=MAX_FILE&&!m.is_symlink())
}
pub fn browse(dir:&Path,file:&Path,stem:&str)->Result<Value,String>{
    let mut rows=vec![];
    let prefix=key(file,stem);
    if !dir.try_exists().map_err(explain)?{return Ok(json!([]))}
    for entry in fs::read_dir(dir).map_err(explain)?.flatten(){
        let name=entry.file_name().to_string_lossy().to_string();
        let Some((old,time))=fields(stem,&prefix,&name)else{continue};
        if time/1_000_000>8_640_000_000_000_000||!plain(&entry.path()){continue}
        rows.push((time,old,name))
    }
    rows.sort_unstable_by_key(|(t,old,_)|(*old,std::cmp::Reverse(*t)));
    Ok(Value::Array(rows.into_iter().map(|(t,old,name)|json!({
        "id":name,"archivedAt":(t/1_000_000)as u64,"legacy":old
    })).collect()))
}
pub fn snapshot(dir:&Path,file:&Path,stem:&str,name:&str)->Result<Value,String>{
    // Accept a file token from the picker only. Do not use the token as
    // the project path or update the recent files or live design.
    let bad="That revision is unavailable. Refresh the list or open a reference file.";
    if name.contains(['/', '\\', ':'])||name.chars().any(char::is_control)
        ||fields(stem,&key(file,stem),name).is_none(){return Err(bad.into())}
    let path=dir.join(name);
    let parent=dir.canonicalize().map_err(explain)?;
    if !plain(&path)||file.canonicalize().ok()==path.canonicalize().ok(){return Err(bad.into())}
    let real=path.canonicalize().map_err(explain)?;
    if real.parent()!=Some(parent.as_path()){return Err(bad.into())}
    let doc=read_doc(&real)?;
    crate::project::solve_doc(&doc)?;
    Ok(doc)
}
#[cfg(test)]
mod tests{
    use super::*;
    use std::path::PathBuf;
    use crate::{project::new_bike,storage::save_json};
    fn sample(path:&Path,rev:&str)->PathBuf{
        let bike=path.join("All day.velo");
        let mut v=new_bike(&json!({"bike":"trail"})).unwrap();
        v["revision"]=json!(rev);
        save_json(&bike,&v,true).unwrap();bike
    }
    #[test]
    fn path_scoped_revisions_never_write_back_and_disambiguate_legacy_files(){
        let t=tempfile::tempdir().unwrap();
        let root=t.path().join("Previous");
        let a=sample(&t.path().join("north"),"A");
        let b=sample(&t.path().join("south"),"J");
        let stem="All day";
        assert_eq!(browse(&root,&a,stem).unwrap(),json!([]));
        preserve(&root,&a,stem).unwrap();
        preserve(&root,&b,stem).unwrap();
        sample(a.parent().unwrap(),"B");
        preserve(&root,&a,stem).unwrap();
        sample(a.parent().unwrap(),"C");
        let legacy=root.join(format!("{stem}-{}.velo",unique()));
        fs::copy(&b,&legacy).unwrap();
        fs::copy(&b,root.join("All day-copy.velo")).unwrap();
        let rows=browse(&root,&a,stem).unwrap();
        assert_eq!(rows.as_array().unwrap().len(),3);
        assert_eq!(rows[0]["legacy"],false);
        assert_eq!(rows[2]["legacy"],true);
        let get=|i:usize|snapshot(&root,&a,stem,rows[i]["id"].as_str().unwrap()).unwrap()["revision"].clone();
        assert_eq!(get(0),"B");assert_eq!(get(1),"A");assert_eq!(get(2),"J");
        assert_eq!(read_doc(&a).unwrap()["revision"],"C");
        assert!(snapshot(&root,&b,stem,rows[0]["id"].as_str().unwrap()).is_err());
        for name in ["..\\All day.velo","../All day.velo","All day-copy.velo","C:All day.velo"]{
            assert!(snapshot(&root,&a,stem,name).is_err())
        }
        fs::remove_file(root.join(rows[0]["id"].as_str().unwrap())).unwrap();
        assert!(snapshot(&root,&a,stem,rows[0]["id"].as_str().unwrap()).is_err());
    }
}
