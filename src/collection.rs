//! Local project browsing. The worker reads only bicycle files beneath
//! a chosen directory, skips directory links, and holds summaries in RAM.
//! Reopen reads the original again. A summary never becomes a design.
use crate::{project::{solve_doc,available},storage::*,model::Design};
use serde_json::{Value,json};
use std::{fs,path::{Path,PathBuf},sync::mpsc::{self,Receiver,SyncSender},collections::HashSet};

pub fn card(doc:&Value)->Result<Value,String>{
    let design:Design=serde_json::from_value(doc["design"].clone()).map_err(|e|e.to_string())?;
    let s=solve_doc(doc)?;
    let g=&design.g;
    let mut frame=vec![];
    for id in ["cs","ss","dt","st","ht","tt","brace"].into_iter().chain(design.extra_tubes.iter().map(|t|t.id.as_str())) {
        if !available(&s,g,id){continue}
        let tube=&s.tubes[id];
        let len=tube.stations.len();
        let n=(len-1).min(16);
        let path:Vec<[i32;2]>=(0..=n).map(|i|{
           let v=tube.stations[i*(len-1)/n.max(1)].p;
           [v.x.round() as i32,v.y.round() as i32]
        }).collect();
        frame.push(json!({"id":id,"line":path}));
    }
    let mut points=json!({});
    for k in ["front","rear","htBottom","htTop","stTop","saddle","bar","hands","seatOrigin"]{
        if let Some(p)=s.p.get(k){points[k]=json!([p.x.round() as i32,p.y.round() as i32]);}
    }
    let mut dims=json!({});
    for k in ["reach","stack","wheelbase","chainstay","topLength","headAngle","seatAngle","seatCT","drop","headLength","bbHeight","barX","barY","saddleX","saddleY","trail","standover","frontCenter"]{
       if let Some(a)=s.m.get(k){dims[k]=json!((a*1000.).round()/1000.);}
    }
    let mut sets=json!({});
    for (key,t) in &design.tubes {
        if t.bends.is_empty() || key.ends_with('L')&&!g.asymmetric || !available(&s,g,key){continue}
        sets[key]=Value::Array(t.bends.iter().map(|b|json!(b.radius)).collect())
    }
    // Keep the summary small enough to browse locally. Include component
    // notes but no user annotations, photos or complete design inputs.
    let offered=|k:&str|s.m.get(k).copied().filter(|n|n.is_finite());
    let lowest=|kind:&str|s.gaps.iter().filter(|c|c.kind==kind&&c.valid)
        .min_by(|x,y|x.gap.total_cmp(&y.gap))
        .map(|c|json!({"tube":c.id,"gap":c.gap,"station":c.station,"measured":c.measured}));
    // Record each physical side separately. A bad layout can invalidate both
    // intersections, so don't count those secondary holds as missed receivers.
    let mut flags=vec![];
    for id in ["cs","csL","ss","ssL","cbr","sbr"]{
        let Some(m)=s.tubes.get(id) else{continue};
        if matches!(id,"cbr"|"sbr"){
            if !m.form_ok||!m.pattern_ok||s.issues.iter().any(|i|i.area==id&&i.target.as_deref()==Some("bridgeGap")){
                flags.push(json!({"id":id,"reason":"bridge"}));
            }
        }else if !m.form_ok{
            flags.push(json!({"id":id,"reason":"layout"}));
        }else if !m.pattern_ok{
            for end in [false,true]{
                if let Some(p)=crate::miter::pattern(&design,&s,id,end,720).filter(|p|p.issue.is_some()){
                    let bend=p.coverage.is_some_and(|c|c.sectors.iter().any(|t|t.cause==crate::miter::contact::Cause::Bend));
                    flags.push(json!({"id":id,"end":p.end,"reason":if bend{"bend"}else{"receiver"}}));
                }
            }
        }
    }
    let review=json!({
        "pairFlags":flags,
        "issues":s.issues,"imports":doc["sourceWarnings"].as_array().map(|a|a.iter().take(100).filter_map(Value::as_str).map(|m|m.chars().take(500).collect::<String>()).collect::<Vec<_>>()).unwrap_or_default(),
        "post":g.post_type,"travel":g.post_travel,"postInsertion":offered("postInsertion"),
        "postAvailable":offered("postAvailable"),"allowance":g.post_allowance,
        "postMargin":offered("postMargin"),"postMinimum":offered("postMinimumMargin"),"collar":offered("dropperExtension"),
        "bossStop":offered("bossStop"),"fittingStop":offered("fittingStop"),
        "fittings":s.routes.iter().filter(|r|r.spec.enabled).count(),"off":s.routes.iter().filter(|r|!r.spec.enabled).count(),
        "gapTarget":g.min_gap,"referenceCrank":g.reference_crank,"tire":lowest("tire"),"ring":lowest("ring"),"arm":lowest("arm"),
        "heldStays":s.tubes.iter().filter(|(id,m)|matches!(id.as_str(),"cs"|"ss"|"csL"|"ssL")&&!m.form_ok).map(|(id,_)|id).collect::<Vec<_>>()
    });
    let checks=s.issues.len()+doc["sourceWarnings"].as_array().map_or(0,Vec::len);
    let errors=s.issues.iter().filter(|x|x.level=="error").count();
    Ok(json!({
       "name":doc["name"],"revision":doc["revision"],"color":doc["style"]["frame"],"accent":doc["style"]["accent"],
       "review":review,"frame":frame,"points":points,"dims":dims,"sets":sets,"hub":g.hub_width,"head":g.head_angle,
       "wheel":[g.front_bsd,g.rear_bsd],"tire":[g.front_dia,g.rear_dia],"shell":g.bb_width,
       "travel":g.travel,"hanger":g.hanger,"material":design.tubes["dt"].material,
       "errors":errors,"checks":checks,"asymmetric":g.asymmetric,"yoke":g.yoke,
       "bottles":s.mounts.iter().filter(|b|b.spec.enabled&&b.spec.cargo&&b.spec.load==crate::mounts::Load::Bottle).count()
    }))
}

enum Event{Found(usize),Sheet(PathBuf,Value),Skip,Finish}
fn projects(root:&Path,tx:&SyncSender<Event>){
    let mut stack=vec![root.to_owned()];
    let mut files=Vec::new();
    while let Some(dir)=stack.pop(){
       let Ok(entries)=fs::read_dir(&dir)else{if tx.send(Event::Skip).is_err(){return}continue};
       for entry in entries{
          let Ok(e)=entry else{if tx.send(Event::Skip).is_err(){return}continue};
          let Ok(t)=e.file_type()else{continue};
          let path=e.path();
          if t.is_symlink(){continue}
          if t.is_dir(){
             #[cfg(target_os="windows")]
             {
                 use std::os::windows::fs::MetadataExt;
                 // Skip directory junctions without opening the target.
                 if e.metadata().map_or(true,|m|m.file_attributes() & 0x400 != 0){continue}
             }
             if !matches!(e.file_name().to_str(),Some(".git"|"node_modules"|"$RECYCLE.BIN"|"System Volume Information")){
                 stack.push(path)
             }
          }else if t.is_file()&&path.extension().and_then(|p|p.to_str()).is_some_and(|x|x.eq_ignore_ascii_case("velo")||x.eq_ignore_ascii_case("bcad")){
             let date=e.metadata().ok().and_then(|m|m.modified().ok()).and_then(|m|m.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0,|d|d.as_millis() as u64);
             files.push((date,path));
          }
       }
       if tx.send(Event::Found(files.len())).is_err(){return}
    }
    files.sort_by(|a,b|b.0.cmp(&a.0).then_with(||a.1.cmp(&b.1)));
    for (modified,file) in files{
       let result=std::panic::catch_unwind(||read_doc(&file).and_then(|d|card(&d))).unwrap_or_else(|_|Err("Unable to read this design.".into()));
       let mut entry=result.unwrap_or_else(|e|json!({"error":e,"name":file.file_stem().unwrap_or_default().to_string_lossy()}));
       entry["path"]=json!(file.to_string_lossy());
       entry["relative"]=json!(file.strip_prefix(root).unwrap_or(&file).to_string_lossy());
       entry["modified"]=json!(modified);
       if tx.send(Event::Sheet(file,entry)).is_err(){return}
    }
    let _=tx.send(Event::Finish);
}

#[derive(Default)]
pub struct Collection{
    worker:Option<Receiver<Event>>,
    root:Option<PathBuf>,
    visible:HashSet<PathBuf>,
    identifier:String,
    cards:Vec<Value>,
    found:usize,skipped:usize,
}
impl Collection{
    pub fn loaded(&self)->bool{self.root.is_some()}
    pub fn contains(&self,file:&Path)->bool{self.visible.contains(file)}
    pub fn begin(&mut self,root:PathBuf)->Result<(),String>{
       if !root.is_dir(){return Err("The design folder is unavailable. Reconnect the drive or choose another folder.".into())}
       let folder=root.clone();
       let (tx,rx)=mpsc::sync_channel(40);
       std::thread::Builder::new().name("design-folder".into()).spawn(move||projects(&folder,&tx)).map_err(explain)?;
       *self=Self{root:Some(root),worker:Some(rx),identifier:unique(),..Default::default()};
       Ok(())
    }
    pub fn stop(&mut self){self.worker=None;}
    pub fn snapshot(&mut self,args:&Value)->Value{
       let mut done=false;
       if let Some(rx)=&self.worker{
           for _ in 0..80{
              match rx.try_recv(){
                 Ok(Event::Skip)=>self.skipped+=1,
                 Ok(Event::Found(n))=>self.found=n,
                 Ok(Event::Sheet(path,item))=>{self.visible.insert(path);self.cards.push(item)},
                 Ok(Event::Finish)|Err(mpsc::TryRecvError::Disconnected)=>{done=true;break},
                 Err(mpsc::TryRecvError::Empty)=>break,
              }
           }
       }
       if done{self.stop()}
       let mut start=args["offset"].as_u64().unwrap_or(0) as usize;
       if args["run"].as_str()!=Some(&self.identifier)||start>self.cards.len(){start=0}
       let end=(start+90).min(self.cards.len());
       json!({"run":self.identifier,"folder":self.root,"offset":start,"count":self.found,
         "busy":self.worker.is_some()||end<self.cards.len(),"skipped":self.skipped,"list":self.cards[start..end]})
    }
}

#[cfg(test)]
mod tests{
    use super::*;
    use crate::project::new_bike;
    fn gather(folder:PathBuf)->Vec<Value>{
        let mut c=Collection::default();
        c.begin(folder).unwrap();
        let t=std::time::Instant::now();
        let mut list=vec![];let mut q=json!({});
        loop{
           let x=c.snapshot(&q);
           assert_eq!(x["offset"],list.len());
           for item in x["list"].as_array().unwrap(){
               assert!(c.contains(Path::new(item["path"].as_str().unwrap())));
               list.push(item.clone());
           }
           if x["busy"]!=true{break}
           assert!(t.elapsed().as_secs()<160);
           q=json!({"run":x["run"],"offset":list.len()});
           std::thread::sleep(std::time::Duration::from_millis(7));
        }
        list
    }
    #[test]
    fn reads_nested_frames_and_keeps_damaged_files_separate(){
        let tmp=tempfile::tempdir().unwrap();
        let sub=tmp.path().join("Examples");
        fs::create_dir(&sub).unwrap();
        let bike=new_bike(&json!({"bike":"trail","name":"29"})).unwrap();
        let path=sub.join("first.VELO");save_json(&path,&bike,false).unwrap();
        fs::write(sub.join("broken.bcad"),"broken").unwrap();
        fs::write(sub.join("unrelated.txt"),"unused").unwrap();
        let original=read(&path).unwrap();
        let items=gather(tmp.path().to_path_buf());assert_eq!(items.len(),2);
        let good=items.iter().find(|i|i["name"]=="29").unwrap();
        assert_eq!(good["hub"],148.);assert_eq!(good["dims"]["reach"],445.);
        assert!(good["points"]["front"].is_array());
        assert_eq!(items.iter().filter(|i|i.get("error").is_some()).count(),1);
        assert_eq!(read(&path).unwrap(),original);
    }
    #[test]
    fn optional_collection_survey(){
        if let Some(root)=std::env::var_os("VELODRAFT_TEST_ARCHIVE"){
            let items=gather(root.into());
            let bad=items.iter().filter(|v|v.get("error").is_some()).count();
            println!("{} local project summaries, {bad} failed",items.len());
            assert_eq!(bad,0);
        }
    }
}

