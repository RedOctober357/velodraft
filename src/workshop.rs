//! Portable shop settings, print preferences and optional packet definitions.
//! Reject unknown fields, broken references and invalid correction factors
//! before an imported profile can affect a drawing or a machine reading.
use crate::storage::{read_json, save_json, unique};
use serde_json::{Value,json};
use std::path::{Path,PathBuf};
use std::collections::HashSet;
use std::sync::LazyLock;

pub static BASE:LazyLock<Value>=LazyLock::new(||serde_json::from_str(include_str!("workshop.json")).unwrap());
const LIMIT:usize=2*1024*1024;
type Check=Result<(),String>;
fn fields(v:&Value,path:&str,keys:&str)->Check {
    let obj=v.as_object().ok_or_else(||format!("Missing or invalid {path}."))?;
    if obj.keys().any(|k|!keys.split_whitespace().any(|s|s==k)){
        return Err(format!("Unrecognized entry in {path}."))
    }
    Ok(())
}
fn text<'s>(v:&'s Value,k:&str,limit:usize,required:bool)->Result<&'s str,String>{
    if !required && v.get(k).is_none(){return Ok("")}
    v[k].as_str().filter(|s|(!required||!s.trim().is_empty())&&s.chars().count()<=limit&&!s.chars().any(char::is_control))
        .ok_or_else(||format!("Check the workshop field “{k}”."))
}
fn options(v:&Value,k:&str,choices:&str)->Check{
    if choices.split_whitespace().any(|opt|v[k]==opt){Ok(())}else{Err(format!("Unsupported {k}."))}
}
fn range(v:&Value,k:&str,lo:f64,hi:f64)->Result<f64,String>{
    v[k].as_f64().filter(|n|*n>=lo&&*n<=hi).ok_or_else(||format!("Expected {k} between {lo} and {hi}."))
}
fn ranges(v:&Value,keys:&str,lo:f64,hi:f64)->Check{
    for k in keys.split_whitespace(){
        if k.starts_with('?')&&v.get(&k[1..]).is_none(){continue}
        range(v,k.trim_start_matches('?'),lo,hi)?;
    }
    Ok(())
}
fn flags(v:&Value,keys:&str)->Check{
    for k in keys.split_whitespace(){
        if k.starts_with('?')&&v.get(&k[1..]).is_none(){continue}
        if !v[k.trim_start_matches('?')].is_boolean(){return Err(format!("Invalid {k} switch."))}
    }
    Ok(())
}
fn jig(v:&Value)->Check{
    fields(v,"fixture","mirror name range adapter shim measured face htx hty dax day seat diff raw bare left right")?;
    flags(v,"bare ?mirror")?;
    text(v,"name",100,false)?;
    options(v,"face","bottom middle top")?;
    ranges(v,"htx hty dax day seat",-2000.,2000.)?;
    range(v,"diff",-90.,90.)?;
    ranges(v,"raw ?adapter",0.,500.)?;
    ranges(v,"?measured",0.,450.)?;
    ranges(v,"?shim",0.01,50.)?;
    ranges(v,"left right",0.,200.)?;
    if let Some(r)=v.get("range") {
        fields(r,"scale ranges","htx hty dax day seat diff")?;
        for limit in r.as_object().unwrap().values(){
            fields(limit,"scale limits","lo hi")?;
            ranges(limit,"?lo ?hi",-100000.,100000.)?;
            if limit["lo"].as_f64().unwrap_or(-1e6)>limit["hi"].as_f64().unwrap_or(1e6){
                return Err("A fixture minimum exceeds its maximum.".into())
            }
        }
    }
    Ok(())
}
fn proof(d:&Value,t:&Value)->Check{
    fields(t,"calibration records","first second pointer")?;
    let read=|v:&Value|->Result<(f64,f64),String>{
        fields(v,"offcut readings","set measured")?;
        let a=range(v,"set",0.,180.)?;
        let b=range(v,"measured",0.,180.)?;
        if a<=0.||b<=0.||a>=180.||b>=180.{return Err("Invalid test angle.".into())}
        Ok((a,b))
    };
    let (a,b)=read(&t["first"])?;
    let gain=if let Some(v)=t.get("second"){
        let (c,e)=read(v)?;
        if (e-b).abs()<1. {return Err("The released angles in the calibration are too close.".into())}
        (c-a)/(e-b)
    }else{1.};
    let mut bad=(a-b*gain-range(d,"comp",-30.,30.)?).abs()>0.000001||
        ((gain-1.)*100.-range(d,"percent",-50.,80.)?).abs()>0.000001;
    if let Some(v)=t.get("pointer"){
        fields(v,"pointer readings","set measured")?;
        bad|=(range(v,"set",0.,10000.)?-range(v,"measured",0.,10000.)?-range(d,"adjust",-300.,300.)?).abs()>0.000001;
    }
    if bad{return Err("Calibration readings disagree with the correction. Check the offcut data.".into())}
    Ok(())
}
fn die(v:&Value)->Check{
    fields(v,"die","id name test note before after limit wall radius diameter material comp percent adjust")?;
    text(v,"name",160,true)?;
    text(v,"note",250,false)?;
    text(v,"material",80,true)?;
    range(v,"radius",1.,20000.)?;
    range(v,"diameter",0.,300.)?;
    ranges(v,"?before ?after",0.,2000.)?;
    ranges(v,"?wall",0.,30.)?;
    ranges(v,"?limit",0.,180.)?;
    range(v,"comp",-30.,30.)?;
    range(v,"percent",-50.,80.)?;
    range(v,"adjust",-300.,300.)?;
    if let Some(t)=v.get("test"){proof(v,t)?}
    Ok(())
}
fn packet(v:&Value)->Check{
    let sections="geometry spec wheels fit gaps arms jig cut tracker rear hardware slayer stock records saws mills guides wraps strips layouts frame";
    fields(v,"packet selection",&format!("{sections} scope byTube longWraps"))?;
    if v.get("scope").is_some(){
        options(v,"scope","all main stays csPair ssPair tt dt st ht bb cs csL ss ssL brace cbr sbr")?;
    }
    for (k,item) in v.as_object().unwrap() {
        if k!="scope"&&!item.is_boolean(){return Err("Check packet switches.".into())}
    }
    if !sections.split_whitespace().any(|key|v[key]==true){
        return Err("A packet needs at least one section.".into())
    }
    Ok(())
}
fn packets(v:&Value)->Check{
    fields(v,"packet presets","selected presets")?;
    if !v["selected"].is_null(){packet(&v["selected"])?}
    let list=v["presets"].as_array().ok_or("Check the list of packet presets.")?;
    let mut names=HashSet::new();
    for p in list{
        fields(p,"named packet","name sections")?;
        let name=text(p,"name",44,true)?.trim().to_lowercase();
        if !names.insert(name){return Err("Duplicate packet name.".into())}
        packet(&p["sections"])?;
    }
    Ok(())
}
pub fn check(v:&Value)->Check{
    fields(v,"workshop backup","format version shop print saved packets")?;
    if let Some(p)=v.get("packets"){packets(p)?;}
    if v["format"]!="velodraft.workshop"||v["version"]!=1{return Err("Select a Velodraft workshop backup (version 1).".into())}
    if v.to_string().len()>LIMIT{return Err("A workshop backup may contain up to 2 MB.".into())}
    text(v,"saved",50,false)?;
    let p=&v["print"];
    fields(p,"drawing settings","paper margin overlap scale precision stamp")?;
    options(p,"paper","Letter A4 A3 Tabloid Roll")?;
    range(p,"margin",5.,22.)?;
    range(p,"overlap",6.,30.)?;
    range(p,"scale",1.,1.)?;
    if !p["precision"].as_u64().is_some_and(|n|n<=4){return Err("Check drawing precision.".into())}
    text(p,"stamp",80,false)?;
    let s=&v["shop"];
    fields(s,"shop settings","jigs applyShop dieClock dies chosen jig angle guide schedule saws slayer")?;
    flags(s,"?applyShop")?;
    crate::slayer::read(&s["slayer"])?;
    if let Some(c)=s.get("saws"){
        fields(c,"hole saws","mode rack")?;
        options(c,"mode","metric inch midpoint minimum rack")?;
        let rack=c["rack"].as_array().ok_or("Check hole saw diameters.")?;
        if rack.len()>128||rack.iter().any(|d|d.as_f64().is_none_or(|v|!(1.0..=250.).contains(&v))){
            return Err("Enter up to 128 hole saw diameters from 1 to 250 mm.".into())
        }
    }
    if !matches!(s["dieClock"].as_u64(),Some(0|90|180|270)){return Err("Invalid die orientation.".into())}
    options(s,"angle","included off")?;
    let g=&s["guide"];
    fields(g,"tracing guide","wall clearance body split ring")?;
    flags(g,"split ring")?;
    range(g,"wall",0.8,10.)?;
    range(g,"clearance",0.,3.)?;
    range(g,"body",5.,180.)?;
    let a=&s["schedule"];
    fields(a,"bend schedule","lead extra reverse fromTips")?;
    flags(a,"reverse fromTips")?;
    ranges(a,"lead extra",0.,2000.)?;
    jig(&s["jig"])?;
    if let Some(list)=s.get("jigs"){
        let mut names=HashSet::new();
        for j in list.as_array().ok_or("Missing fixture list.")?{
            jig(j)?;
            if !names.insert(text(j,"name",100,true)?){return Err("Duplicate fixture name.".into())}
        }
    }
    let mut ids=HashSet::new();
    for (index,d) in s["dies"].as_array().ok_or("Missing die list.")?.iter().enumerate(){
        die(d).map_err(|e|format!("Die {} · {e}",index+1))?;
        let id=text(d,"id",160,true)?;
        if ["skip","__proto__","constructor","prototype"].contains(&id)||!ids.insert(id){return Err("Duplicate or reserved die identifier.".into())}
    }
    let refs=&s["chosen"];
    fields(refs,"default dies","all cs cs2 cs3 ss ss2 ss3 tt tt2 tt3 dt dt2 dt3 st st2 st3 brace brace2 brace3")?;
    for (k,r) in refs.as_object().unwrap(){
        let id=r.as_str().ok_or("Invalid die assignment.")?;
        if !(id.is_empty()||id=="skip"||ids.contains(id)){return Err(format!("Missing default die for {k}."))}
    }
    Ok(())
}
pub fn load(path:&Path)->Result<Value,String>{
    if path.extension().and_then(|x|x.to_str()).is_none_or(|x|!x.eq_ignore_ascii_case("json"))||
        path.metadata().map(|m|m.len()).unwrap_or(u64::MAX)>LIMIT as u64 {
        return Err("Choose a workshop JSON file smaller than 2 MB.".into())
    }
    let v=read_json(path)?;
    check(&v)?;
    Ok(v)
}
pub fn snapshot(prefs:&Value)->Value{
    let mut record=json!({"format":"velodraft.workshop","version":1,"shop":prefs["shop"],"print":prefs["print"]});
    if prefs.get("packet").is_some()||prefs.get("packetPresets").is_some(){
        record["packets"]=json!({"selected":prefs["packet"],"presets":prefs.get("packetPresets").cloned().unwrap_or(json!([]))});
    }
    record
}
pub fn restore(data:&Path,prefs:&Value,target:&Value)->Result<PathBuf,String>{
    check(target)?;
    let mut original=snapshot(prefs);
    // Explicitly represent an empty collection on rollback. Old backups
    // without a packet group leave any existing presets untouched.
    if target.get("packets").is_some()&&original.get("packets").is_none(){
        original["packets"]=json!({"selected":null,"presets":[]});
    }
    check(&original)?;
    let previous=data.join("Workshop backups").join(format!("Before restore-{}.json",unique()));
    save_json(&previous,&original,false)?;
    let mut updated=prefs.clone();
    for k in ["shop","print"]{updated[k]=target[k].clone()}
    if let Some(value)=target.get("packets"){
        let map=updated.as_object_mut().ok_or("Settings must be an object.")?;
        for (name,key) in [("packet","selected"),("packetPresets","presets")]{
            let data=&value[key];
            if data.is_null()||data.as_array().is_some_and(Vec::is_empty){map.remove(name);}
            else{map.insert(name.into(),data.clone());}
        }
    }
    save_json(&data.join("settings.json"),&updated,true)?;
    Ok(previous)
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn workshop_rollback_keeps_private_data_separate(){
        let root=tempfile::tempdir().unwrap();
        let mut prefs=BASE.clone();
        prefs["templates"]=json!(["private"]);
        let mut target=BASE.clone();
        target["shop"]["dies"][2]["comp"]=json!(2.);
        target["shop"]["dies"][2]["test"]=json!({"first":{"set":15,"measured":13}});
        let file=restore(root.path(),&prefs,&target).unwrap();
        assert_eq!(load(&file).unwrap(),*BASE);
        let current=read_json(&root.path().join("settings.json")).unwrap();
        assert_eq!(current["templates"],prefs["templates"]);
        assert_eq!(snapshot(&current),target);
        restore(root.path(),&current,&load(&file).unwrap()).unwrap();
        assert_eq!(read_json(&root.path().join("settings.json")).unwrap(),prefs);
    }
    #[test]
    fn packet_presets_restore_and_rollback_without_touching_legacy_backups(){
        let root=tempfile::tempdir().unwrap();
        let mut profile=BASE.clone();
        let selected=json!({"scope":"csPair","byTube":true,"records":true,"mills":true,"wraps":true,"longWraps":false});
        let names=json!([{"name":"Paired stays","sections":selected}]);
        profile["packets"]=json!({"selected":selected,"presets":names});
        check(&profile).unwrap();
        let temp=restore(root.path(),&BASE,&profile).unwrap();
        let file=root.path().join("settings.json");
        let current=read_json(&file).unwrap();
        assert_eq!(current["packet"],selected);
        assert_eq!(current["packetPresets"],names);
        assert_eq!(snapshot(&current),profile);
        restore(root.path(),&current,&BASE).unwrap();
        assert_eq!(read_json(&file).unwrap(),current);
        restore(root.path(),&current,&load(&temp).unwrap()).unwrap();
        assert_eq!(read_json(&file).unwrap(),*BASE);
        for bad in [json!({"scope":"wrong","spec":true}),json!({"mills":"yes"}),json!({"wraps":true,"extra":false}),json!({"byTube":true})]{
            let mut altered=profile.clone();
            altered["packets"]["selected"]=bad;
            assert!(check(&altered).is_err());
        }
        profile["packets"]["presets"].as_array_mut().unwrap().push(json!({"name":"PAIRED STAYS","sections":selected}));
        assert!(check(&profile).is_err());
    }
    #[test]
    fn workshop_rejects_invalid_settings_before_any_write(){
        let root=tempfile::tempdir().unwrap();
        let mut bad=BASE.clone();
        for (field,v) in [("/shop/dies/0/comp",json!(39)),("/shop/jig/diff",json!("4")),("/shop/guide/wall",json!(0)),("/print/scale",json!(0.92)),("/shop/chosen",json!({"ss":"missing"})),("/shop/dies/1/id",BASE["shop"]["dies"][0]["id"].clone())]{
            *bad.pointer_mut(field).unwrap()=v;
            assert!(restore(root.path(),&BASE,&bad).is_err());
            bad=BASE.clone();
        }
        bad["shop"]["dies"][0]["test"]=json!({"first":{"set":13,"measured":8}});
        assert!(restore(root.path(),&BASE,&bad).is_err());
        assert_eq!(std::fs::read_dir(root.path()).unwrap().count(),0);
    }
}
