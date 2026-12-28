//! Portable shop settings, print preferences and optional packet definitions.
//! Reject unknown fields, broken references and invalid correction factors
//! before an imported profile can affect a drawing or a machine reading.
use crate::storage::{read_json, save_json, unique};
use serde_json::{Value,json};
use std::path::{Path,PathBuf};
use std::collections::HashSet;
use std::sync::LazyLock;

pub static BASE:LazyLock<Value>=LazyLock::new(||serde_json::from_str(include_str!("workshop.json")).unwrap());
const LIMIT:usize=32*1024*1024;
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
pub static FIXTURES:LazyLock<Value>=LazyLock::new(||serde_json::from_str(include_str!("fixtures.json")).unwrap());
pub fn check_jig(v:&Value)->Check{
    if let Some(system)=v.get("system"){
        if !system.as_str().is_some_and(|s|FIXTURES.get(s).is_some()){return Err("Unknown fixture system.".into())}
    }
    ranges(v,"?headAngle ?seatAngle ?armAngle",-90.,90.)?;
    ranges(v,"?arm",-2000.,2000.)?;
    ranges(v,"?extension ?normal",-500.,500.)?;
    fields(v,"fixture","system headAngle seatAngle arm armAngle extension normal mirror name range adapter shim measured face htx hty dax day seat diff raw bare left right")?;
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
        fields(r,"scale ranges","htx hty dax day seat diff headAngle seatAngle arm armAngle")?;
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
    fields(v,"die","id name test note before after limit wall radius diameter material comp percent adjust window")?;
    if v.get("window").is_some(){calibrated(v)?;}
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
fn printers(v:&Value)->Check{
    fields(v,"printers","active items")?;
    let list=v["items"].as_array().ok_or("Check the printer profiles.")?;
    if list.len()>40{return Err("Keep up to 40 printer profiles.".into())}
    let active=v["active"].as_str().ok_or("Missing selected printer profile.")?;
    let mut keys=HashSet::new();
    let mut names=HashSet::new();
    for p in list{
        fields(p,"printer profile","name key note paper margin overlap portrait landscape")?;
        if !keys.insert(text(p,"key",80,true)?)||!names.insert(text(p,"name",60,true)?.trim().to_lowercase()){
            return Err("Duplicate printer profile.".into())
        }
        if !p["note"].is_string(){return Err("Check printer notes.".into())}
        text(p,"note",200,false)?;
        options(p,"paper","Letter A4 A3 Tabloid Roll")?;
        range(p,"margin",5.,22.)?;
        range(p,"overlap",6.,30.)?;
        for side in ["portrait","landscape"]{
            let Some(r)=p.get(side) else{continue};
            fields(r,"printer measurement","day x y d1 d2")?;
            ranges(r,"x y ?d1 ?d2",0.001,500.)?;
            if r.get("d1").is_some()!=r.get("d2").is_some(){
                return Err("Record both diagonal readings.".into())
            }
            let date=text(r,"day",10,true)?;
            let invalid=||"Check the date of the printer test.".to_string();
            if date.len()!=10||!date.as_bytes().iter().enumerate().all(|(i,c)|if i==4||i==7{*c==b'-'}else{c.is_ascii_digit()}){
                return Err(invalid())
            }
            let year:u32=date[..4].parse().map_err(|_|invalid())?;
            let month:usize=date[5..7].parse().map_err(|_|invalid())?;
            let day:usize=date[8..].parse().map_err(|_|invalid())?;
            let leap=year%400==0||year%4==0&&year%100!=0;
            if year<1900||month==0||month>12||day==0||day>[0,31,if leap{29}else{28},31,30,31,30,31,31,30,31,30,31][month]{
                return Err(invalid())
            }
        }
    }
    if !active.is_empty()&&!keys.contains(active){return Err("Unknown printer profile.".into())}
    Ok(())
}
fn rack(v:&Value)->Check{
    fields(v,"tube rack","items kerf")?;
    range(v,"kerf",0.,50.)?;
    let list=v["items"].as_array().ok_or("Check the tube rack.")?;
    if list.len()>100{return Err("Keep up to 100 lots in the tube rack.".into())}
    let mut keys=HashSet::new();
    for l in list{
        fields(l,"tube lot","key name material spec customDensity h w h2 w2 wall wa wb la lb ta tb length loss qty sections")?;
        if !keys.insert(text(l,"key",80,true)?){return Err("Duplicate tube lot.".into())}
        text(l,"name",100,true)?;
        text(l,"material",48,true)?;
        if !l["spec"].is_string() || text(l,"spec",240,false)?.len()>240{return Err("Check supplier stock ID.".into())}
        range(l,"customDensity",0.,40.)?;
        ranges(l,"h w h2 w2",2.,300.)?;
        ranges(l,"wall wa wb",0.0001,30.)?;
        ranges(l,"la lb ta tb length loss",0.,50000.)?;
        let x=|k:&str|l[k].as_f64().unwrap();
        if range(l,"qty",0.,999.)?.fract()!=0.{return Err("Enter a whole number of blanks.".into())}
        let size=x("length")-x("loss");
        if size<=0.||x("la")+x("lb")+x("ta")+x("tb")>size+1e-6{
            return Err("Butts and transitions must fit in the usable length.".into())
        }
        if let Some(rows)=l.get("sections"){
            let mut t=crate::model::Design::default().tubes["tt"].clone();
            t.stock=x("length");t.loss=x("loss");t.wall=x("wall");t.wa=x("wa");t.wb=x("wb");
            t.taper=0.;t.taper_start=0.;
            t.sections=serde_json::from_value(rows.clone()).map_err(|_|"Check the measured sections on this lot.")?;
            t.validate_sections("tt")?;
            t.sync_sections();
            if [t.h-x("h"),t.w-x("w"),t.h2-x("h2"),t.w2-x("w2")].iter().any(|d|d.abs()>1e-7){
                return Err("The rack dimensions must match the end sections.".into())
            }
        }
        let a=x("h").min(x("w"));
        let b=x("h2").min(x("w2"));
        if x("wall")*2.>=a.min(b)||x("wa")*2.>=a||x("wb")*2.>=b{
            return Err("Tube walls must leave an opening.".into())
        }
    }
    Ok(())
}
const PACKET_SECTIONS:&str="geometry spec cables bags bagTemplates fork forkFull pivotBoard rockers rockerFull moving movingFull movingMarks movingWraps movingGuides weights wheels fit gaps arms jig cut tracker rear hardware hardwareFull slayer stock rack records saws mills cards passes contacts guides wraps strips layouts frame";
fn packet(v:&Value)->Check{
    let sections=PACKET_SECTIONS;
    fields(v,"packet selection",&format!("{sections} scope byTube longWraps"))?;
    if v.get("scope").is_some()&&!v["scope"].as_str().is_some_and(crate::extra::valid_id){
        options(v,"scope","all main stays csPair ssPair tt dt st ht bb cs csL ss ssL brace cbr sbr fork fb fbL fc fcL fs")?;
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
// Private measurements are optional. A settings-only backup must neither
// expose nor replace them. Linked corrections carry their matching limits
// with the die, so the same checks work offline and over the shop bridge.
fn calibrated(v:&Value)->Check{
    let w=&v["window"];
    fields(w,"tested stock","low high clock from plane width retired")?;
    ranges(w,"low high",0.001,179.9999)?;
    flags(w,"?retired")?;
    if w["low"].as_f64()>w["high"].as_f64(){return Err("Invalid test range.".into())}
    options(w,"from","A B")?;
    range(w,"plane",0.,360.)?;
    range(w,"width",0.01,300.)?;
    if !matches!(w["clock"].as_u64(),Some(0|90|180|270))||v["material"]=="Any"||
        range(v,"diameter",0.01,300.)?.min(w["width"].as_f64().unwrap())<=2.*range(v,"wall",0.001,30.)?{
        return Err("Check calibrated stock and orientation.".into())
    }
    Ok(())
}
fn minor(v:&Value,k:&str,limit:u64)->Result<u64,String>{
    v[k].as_u64().filter(|&n|n<=limit).ok_or_else(||format!("Invalid estimate field {k}."))
}
fn estimate(v:&Value,frozen:Option<&Value>)->Check{
    fields(v,"estimate","key project name revision basis date money mode stock scope percent waste rows title client shop terms privateNote")?;
    for k in ["key","project","basis","date","name","revision","title","client","shop","terms","privateNote"]{
        text(v,k,640,matches!(k,"key"|"project"|"basis"|"date"|"name"))?;
    }
    options(v,"money","USD CAD EUR GBP AUD NZD")?;
    options(v,"mode","markup margin")?;
    options(v,"scope","frame full")?;
    options(v,"stock","purchased allocated")?;
    let rate=minor(v,"percent",1000000)? as u128;
    let waste=minor(v,"waste",10000)? as u128;
    let mut ids=HashSet::new();
    let mut total=0u128;
    let mut stock=0u128;
    let rows=v["rows"].as_array().ok_or("Missing estimate lines.")?;
    if rows.is_empty(){return Err("Empty estimate.".into())}
    for line in rows{
        fields(line,"cost line","key identity group label unit qty rate source revision ref actualQty actualRate length allocated hold custom match")?;
        if !ids.insert(text(line,"key",256,true)?){return Err("Duplicate cost line.".into())}
        text(line,"identity",300,true)?;
        if line.get("match").is_some(){rates::spec(line)?;}
        for k in ["source","label","revision","ref","hold"]{text(line,k,1000,false)?;}
        options(line,"group","Stock Frame Components Labor Services Overhead")?;
        options(line,"unit","each m h lot pair")?;
        flags(line,"?custom")?;
        for k in ["length","allocated","actualQty","actualRate"]{if !line[k].is_null(){minor(line,k,1000000000)?;}}
        let qty=minor(line,"qty",1000000000)? as u128;
        let active=v["scope"]=="full"||line["group"]!="Components";
        if line["rate"].is_null(){
            if frozen.is_some()&&active{return Err("Unpriced line in a frozen quote.".into())}
            continue
        }
        let unit=minor(line,"rate",1000000000)? as u128;
        if active{
            let cost=(unit*qty+500)/1000;
            total+=cost;
            if line["group"]=="Stock"{stock+=cost}
        }
    }
    if let Some(q)=frozen{
        total+=(stock*waste+5000)/10000;
        let price=if v["mode"]=="margin"{
            if rate>=10000{return Err("Undefined target margin.".into())}
            (total*10000+(10000-rate)/2)/(10000-rate)
        }else{(total*(10000+rate)+5000)/10000};
        let cap=9007199254740991;
        if minor(q,"cost",cap)? as u128!=total||minor(q,"price",cap)? as u128!=price{
            return Err("Frozen quote totals do not reconcile with the saved lines.".into())
        }
    }
    Ok(())
}
fn costing(v:&Value)->Check{
    if let Some(items)=v.get("drafts"){
        let mut keys=HashSet::new();
        for row in items.as_array().ok_or("Invalid estimate list.")?{
            estimate(row,None)?;
            if !keys.insert(text(row,"key",160,true)?){return Err("Duplicate estimate.".into())}
        }
    }
    if let Some(items)=v.get("quotes"){
        let mut keys=HashSet::new();
        for q in items.as_array().ok_or("Invalid quote list.")?{
            fields(q,"quote","key ref date record cost price")?;
            if !keys.insert(text(q,"key",160,true)?){return Err("Duplicate quote.".into())}
            text(q,"date",100,true)?;
            text(q,"ref",80,true)?;
            estimate(&q["record"],Some(q))?;
        }
    }
    Ok(())
}
mod jobs;
mod rates;
mod floor;
fn book(v:&Value)->Check{
    fields(v,"workshop records","version bends scale calibrations drafts quotes jobs rates floor issued")?;
    floor::validate(v)?;
    if let Some(saved)=v.get("rates"){rates::validate(saved)?;}
    if let Some(jobs)=v.get("jobs"){jobs::validate(jobs)?;}
    costing(v)?;
    if v["version"]!=1{return Err("Unsupported workshop record version.".into())}
    let mut ids=HashSet::new();
    let mut samples=HashSet::new();
    for k in ["bends","scale","calibrations"]{
        for row in v[k].as_array().ok_or("Missing workshop records.")?{
            let id=text(row,"key",160,true)?;
            if !ids.insert(id){return Err("Duplicate workshop record.".into())}
            text(row,"date",30,true)?;
            text(row,"retired",30,false)?;
            match k{
                "bends"=>{
                    samples.insert(id);
                    fields(row,"test bend","key date recorded machine die groove nominal material height width wall clock from plane loaded released radius pointer lead method note check retired lot")?;
                    text(row,"lot",120,false)?;
                    for n in ["recorded","machine","die","groove","material","method"]{text(row,n,200,true)?;}
                    text(row,"note",500,false)?;
                    options(row,"from","A B")?;
                    flags(row,"check")?;
                    ranges(row,"height width",0.01,300.)?;
                    ranges(row,"nominal radius",1.,20000.)?;
                    ranges(row,"loaded released",0.001,179.9999)?;
                    ranges(row,"pointer lead",0.,10000.)?;
                    range(row,"plane",0.,360.)?;
                    let wall=range(row,"wall",0.001,30.)?;
                    if !matches!(row["clock"].as_u64(),Some(0|90|180|270))||
                        ["height","width"].iter().any(|n|row[n].as_f64().unwrap()<=2.*wall)||
                        (row["pointer"].as_f64().unwrap()-row["lead"].as_f64().unwrap()).abs()>300.{
                        return Err("Check offcut dimensions and orientation.".into())
                    }
                },
                "scale"=>{
                    fields(row,"scale reading","key date serial bike frame revision stage grams items note retired estimate scaleId process allowance")?;
                    text(row,"scaleId",100,false)?;
                    text(row,"process",120,false)?;
                    if row.get("allowance").is_some(){range(row,"allowance",0.,1e8)?;}
                    for n in ["serial","bike","frame","revision"]{text(row,n,256,n!="revision")?;}
                    text(row,"note",500,false)?;
                    options(row,"stage","metal finished complete")?;
                    range(row,"grams",0.1,100000.)?;
                    range(row,"estimate",0.,1e8)?;
                    let items=row["items"].as_array().ok_or("Missing hardware checklist.")?;
                    if items.len()>60||items.iter().any(|v|v.as_str().is_none_or(|n|n.len()>100)){
                        return Err("Check the included hardware.".into())
                    }
                },
                _=>{
                    fields(row,"calibration record","key date prior profile samples at")?;
                    die(&row["prior"])?;
                    die(&row["profile"])?;
                    text(row,"at",32,true)?;
                    let list=row["samples"].as_array().ok_or("No calibration readings.")?;
                    if list.len()<3||list.iter().any(|s|s.as_str().is_none_or(|a|!samples.contains(a))){
                        return Err("Missing calibration readings.".into())
                    }
                }
            }
        }
    }
    Ok(())
}
pub fn check(v:&Value)->Check{
    fields(v,"workshop backup","format version shop print saved packets rack printers book")?;
    if let Some(p)=v.get("book"){book(p)?;}
    if let Some(p)=v.get("printers"){printers(p)?;}
    if let Some(p)=v.get("rack"){rack(p)?;}
    if let Some(p)=v.get("packets"){packets(p)?;}
    if v["format"]!="velodraft.workshop"||v["version"]!=1{return Err("Select a Velodraft workshop backup (version 1).".into())}
    if v.to_string().len()>LIMIT{return Err("A workshop backup may contain up to 32 MB.".into())}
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
    fields(s,"shop settings","forkJig jigMemory jigs applyShop dieClock dies chosen jig angle guide schedule saws slayer")?;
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
    fields(a,"bend schedule","lead extra reverse fromTips reserve")?;
    if a.get("reserve").is_some(){range(a,"reserve",0.,500.)?;}
    flags(a,"reverse fromTips")?;
    ranges(a,"lead extra",0.,2000.)?;
    check_jig(&s["jig"])?;
    if let Some(jig)=s.get("forkJig"){crate::fork::Jig::read(jig)?;}
    if let Some(saved)=s.get("jigMemory"){
        for (key,setup) in saved.as_object().ok_or("Invalid stored fixture settings.")?{
            check_jig(setup)?;
            if key!=setup["system"].as_str().unwrap_or("creator"){return Err("Mismatched fixture setup.".into())}
        }
    }
    if let Some(list)=s.get("jigs"){
        let mut names=HashSet::new();
        for j in list.as_array().ok_or("Missing fixture list.")?{
            check_jig(j)?;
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
    let mut die_slots=String::from("all fb fb2 fb3 cs cs2 cs3 ss ss2 ss3 tt tt2 tt3 dt dt2 dt3 st st2 st3 brace brace2 brace3");
    for id in crate::extra::IDS {die_slots.push_str(&format!(" {id} {id}2 {id}3"));}
    fields(refs,"default dies",&die_slots)?;
    for (k,r) in refs.as_object().unwrap(){
        let id=r.as_str().ok_or("Invalid die assignment.")?;
        if !(id.is_empty()||id=="skip"||ids.contains(id)){return Err(format!("Missing default die for {k}."))}
    }
    Ok(())
}
pub fn load(path:&Path)->Result<Value,String>{
    if path.extension().and_then(|x|x.to_str()).is_none_or(|x|!x.eq_ignore_ascii_case("json"))||
        path.metadata().map(|m|m.len()).unwrap_or(u64::MAX)>LIMIT as u64 {
        return Err("Choose a workshop JSON file smaller than 32 MB.".into())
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
    if let Some(value)=prefs.get("book"){record["book"]=value.clone();}
    if let Some(value)=prefs.get("stockRack"){record["rack"]=value.clone();}
    if let Some(value)=prefs.get("printers"){record["printers"]=value.clone();}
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
    if target.get("rack").is_some()&&original.get("rack").is_none(){
        original["rack"]=json!({"items":[],"kerf":0});
    }
    if target.get("printers").is_some()&&original.get("printers").is_none(){
        original["printers"]=json!({"items":[],"active":""});
    }
    if target.get("book").is_some()&&original.get("book").is_none(){
        original["book"]=json!({"version":1,"bends":[],"calibrations":[],"scale":[]});
    }
    check(&original)?;
    let previous=data.join("Workshop backups").join(format!("Before restore-{}.json",unique()));
    save_json(&previous,&original,false)?;
    let mut updated=prefs.clone();
    for k in ["shop","print"]{updated[k]=target[k].clone()}
    if let Some(b)=target.get("book"){updated["book"]=b.clone();}
    if let Some(value)=target.get("rack"){
        if value["items"].as_array().is_some_and(Vec::is_empty)&&value["kerf"].as_f64()==Some(0.){
            updated.as_object_mut().ok_or("Settings must be an object.")?.remove("stockRack");
        }else{updated["stockRack"]=value.clone()}
    }
    if let Some(value)=target.get("printers"){
        if value["items"].as_array().is_some_and(Vec::is_empty){
            updated.as_object_mut().ok_or("Settings must be an object.")?.remove("printers");
        }else{updated["printers"]=value.clone()}
    }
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
    fn tube_rack_is_optional_validated_and_reversible(){
        let root=tempfile::tempdir().unwrap();
        let mut target=BASE.clone();
        let item=json!({"key":"steel1","name":"Demo length","material":"Steel","spec":"",
            "customDensity":0,"h":31.8,"w":31.8,"h2":31.8,"w2":31.8,"wall":0.6,"wa":0.9,
            "wb":0.9,"la":120,"lb":90,"ta":20,"tb":30,"length":770,"loss":20,"qty":2});
        target["rack"]=json!({"items":[item],"kerf":2.5});
        target["packets"]=json!({"selected":{"rack":true},"presets":[]});
        let file=restore(root.path(),&BASE,&target).unwrap();
        let current=read_json(&root.path().join("settings.json")).unwrap();
        assert_eq!(current["stockRack"]["items"][0],item);
        assert_eq!(snapshot(&current),target);
        restore(root.path(),&current,&BASE).unwrap();
        assert_eq!(read_json(&root.path().join("settings.json")).unwrap()["stockRack"],target["rack"]);
        restore(root.path(),&current,&load(&file).unwrap()).unwrap();
        assert_eq!(read_json(&root.path().join("settings.json")).unwrap(),*BASE);
        for (k,v) in [("qty",json!(1.5)),("length",json!(100)),("loss",json!(790)),
                ("key",json!("")),("wa",json!(22)),("name",json!("x\ny")),("spec",Value::Null)]{
            let mut bad=target.clone();
            bad["rack"]["items"][0][k]=v;
            assert!(check(&bad).is_err(),"{k}");
        }
        target["rack"]["items"]=json!([item,item]);
        assert!(check(&target).is_err());
    }
    #[test]
    fn printer_profiles_validate_both_orientations_and_recover(){
        let root=tempfile::tempdir().unwrap();
        let mut target=BASE.clone();
        target["printers"]=json!({"active":"front","items":[{"name":"Laser","key":"front",
            "paper":"Letter","margin":10,"overlap":8,"note":"Actual size",
            "portrait":{"day":"2024-02-29","x":100.1,"y":100,"d1":141.43,"d2":141.48},
            "landscape":{"day":"2025-10-01","x":100.0,"y":100.1}
        }]});
        let file=restore(root.path(),&BASE,&target).unwrap();
        let current=read_json(&root.path().join("settings.json")).unwrap();
        assert_eq!(snapshot(&current),target);
        restore(root.path(),&current,&BASE).unwrap();
        assert_eq!(read_json(&root.path().join("settings.json")).unwrap()["printers"],target["printers"]);
        restore(root.path(),&current,&load(&file).unwrap()).unwrap();
        assert_eq!(read_json(&root.path().join("settings.json")).unwrap(),*BASE);
        for (k,v) in [("day",json!("2025-02-29")),("day",json!("not a date")),("x",json!(0)),("y",json!(-1)),
                ("d1",json!(102)),("factor",json!(0.99))]{
            let mut bad=target.clone();
            bad["printers"]["items"][0]["landscape"][k]=v;
            assert!(check(&bad).is_err(),"{k}");
        }
        target["printers"]["active"]=json!("unknown");
        assert!(check(&target).is_err());
    }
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
    fn packet_picker_switches_round_trip_in_workshop_backups(){
        // PacketPicker stores the complete defaults object, including hidden
        // and unchecked switches. Exercise that actual key set on both paths.
        let source=include_str!("../ui/print/packet.ts");
        let defaults=source.split_once("export const sectionDefaults").unwrap().1
            .split_once('{').unwrap().1.split_once('}').unwrap().0;
        let mut selected=json!({"scope":"all","byTube":false,"longWraps":false});
        for entry in defaults.split(',').map(str::trim).filter(|s|!s.is_empty()){
            let (key,value)=entry.split_once(':').unwrap();
            let key=key.trim();
            assert!(PACKET_SECTIONS.split_whitespace().any(|k|k==key),"Missing packet section {key}");
            selected[key]=json!(value.trim().parse::<bool>().unwrap());
        }
        let mut preset=selected.clone();
        for key in ["hardwareFull","bags","bagTemplates"]{
            assert!(selected[key].is_boolean(),"Missing editor switch {key}");
            preset[key]=json!(true);
        }
        let mut prefs=BASE.clone();
        prefs["packet"]=selected;
        prefs["packetPresets"]=json!([{"name":"Bag templates","sections":preset}]);
        let backup=snapshot(&prefs);
        check(&backup).unwrap();
        let root=tempfile::tempdir().unwrap();
        let previous=restore(root.path(),&prefs,&backup).unwrap();
        assert_eq!(load(&previous).unwrap(),backup);
        assert_eq!(read_json(&root.path().join("settings.json")).unwrap(),prefs);
    }
    #[test]
    fn packet_presets_restore_and_rollback_without_touching_legacy_backups(){
        let root=tempfile::tempdir().unwrap();
        let mut profile=BASE.clone();
        let selected=json!({"scope":"csPair","byTube":true,"records":true,"mills":true,"passes":true,"wraps":true,"longWraps":false});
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
