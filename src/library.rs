//! Reads components already installed on the user's PC. Only named part
//! categories and .bcad files directly in those directories are enumerated.
use crate::{storage::*,project,interchange};
use std::{path::PathBuf,fs};
use serde_json::{Value,json};

pub const CATEGORIES:&[(&str,&str)]=&[
    ("BIKE","Bikes"),("WHEELS","Wheels"),("CRANKS","Cranks"),("SPROCKETS","Cassettes"),
    ("FORK","Forks"),("HANDLEBAR","Handlebars"),("HEADSET","Headsets"),("HEADTUBE","Head tubes"),
    ("STEM","Stems"),("SADDLE","Saddles"),("SEATPOST","Seatposts"),("REARDROPOUTS","Dropouts"),
    ("PEDALS","Pedals"),("FRONTDISCBRAKE","Front discs"),("REARDISCBRAKE","Rear discs"),
    ("PAINT","Paint"),("RACK","Rear racks"),("FRONTRACK","Front racks"),("FRONTBRAKE","Front rim brakes"),
    ("REARBRAKE","Rear rim brakes")
];
pub fn root()->Option<PathBuf>{
    if let Some(path)=std::env::var_os("VELODRAFT_PARTS_DIR").map(PathBuf::from){
        return path.is_dir().then_some(path)
    }
    discover(&PathBuf::from(std::env::var_os("USERPROFILE")?))
}
// A configuration must have the expected directory layout. Check only direct
// children, and prefer the most recent compatible version on this PC.
fn discover(home:&std::path::Path)->Option<PathBuf>{
    fs::read_dir(home).ok()?.flatten().filter_map(|entry|{
        let name=entry.file_name();
        let (_,version)=name.to_str()?.strip_suffix("_configuration")?.rsplit_once('_')?;
        let (major,minor)=version.split_once('.')?;
        let v=(major.parse::<u16>().ok()?,minor.parse::<u16>().ok()?);
        let p=entry.path();
        if !entry.file_type().ok()?.is_dir()||p.is_symlink()||!["STEM","CRANKS","FORK"].iter().all(|category|{
            let dir=p.join(category);
            !dir.is_symlink()&&dir.is_dir()
        }){return None}
        Some((v,p))
    }).max().map(|(_,p)|p)
}
pub fn display_name(n:&str)->String{
    let mut b=vec![];
    let bytes=n.as_bytes();
    let mut i=0;
    while i<bytes.len(){
        if i+6<=bytes.len()&&&bytes[i..i+4]==b"3z3z"{
            if let Ok(hex)=std::str::from_utf8(&bytes[i+4..i+6]){if let Ok(c)=u8::from_str_radix(hex,16){b.push(c);i+=6;continue}}
        }
        b.push(if bytes[i]==b'+'{b' '}else{bytes[i]});i+=1;
    }
    String::from_utf8_lossy(&b).into_owned()
}
pub fn list()->Value{
    let mut items=vec![];
    if let Some(base)=root(){
        for &(category,title) in CATEGORIES{
            if let Ok(files)=fs::read_dir(base.join(category)){
                for p in files.flatten().map(|f|f.path()){
                    if p.is_symlink()||!p.is_file()||p.extension().is_none_or(|ext|!ext.eq_ignore_ascii_case("bcad")){continue}
                    let Some(file)=p.file_name().and_then(|f|f.to_str()) else{continue};
                    let name=display_name(p.file_stem().and_then(|f|f.to_str()).unwrap_or(""));
                    items.push(json!({"title":title,"category":category,"name":name,"file":file}));
                }
            }
        }
    }
    items.sort_by_cached_key(|v|format!("{} {}",v["title"],v["name"]).to_lowercase());
    json!(items)
}
pub fn apply(doc:&Value,category:&str,file:&str)->Result<Value,String>{
    ensure_name(file)?;
    if !file.to_lowercase().ends_with(".bcad")||!CATEGORIES.iter().any(|(c,_)|*c==category){return Err("Select an installed component.".into())}
    let path=root().ok_or("No compatible local component folder was found.")?.join(category).join(file);
    if path.is_symlink(){return Err("Select a regular component file.".into())}
    let name=display_name(path.file_stem().and_then(|n|n.to_str()).ok_or("Check component name.")?);
    let text=read(&path)?;
    if category=="BIKE"{return project::parse_doc(&text,&name)}
    let base=serde_json::from_value(doc["design"].clone()).map_err(|e|format!("Invalid frame. {e}"))?;
    let mut current=doc.clone();
    if category=="REARDROPOUTS"{
        crate::rear_parts::ensure(doc,"dropout")?;
        crate::rear_parts::clear(&mut current,"dropout");
    }
    let imported=interchange::read(&text,Some(base))?;
    // Some stock fork and paint files carry a complete old frame.
    // A part operation must never replace unrelated frame or rider settings.
    merge_component(&mut current,&json!(imported.design),category)?;
    let g=&mut current["design"]["g"];
    match category{
        "PAINT"=>project::merge(&mut current["style"],&imported.style),
        "RACK"|"FRONTRACK"=>{
            let end=if category=="RACK"{"rear"}else{"front"};
            let props=interchange::properties(&text)?;
            g[format!("{end}Rack")]=json!(true);
            for (key,val) in props{
                let k=key.to_ascii_lowercase();
                if k.contains("length") && k.contains("rack") && !k.contains("leg"){
                    if let Ok(length)=val.parse::<f64>(){if (70.0..=1200.).contains(&length){g[format!("{end}RackLength")]=json!(length)}}
                }
            }
        },
        "FRONTDISCBRAKE"|"REARDISCBRAKE"=>{
            g["brakes"]=json!("disc");
            let k=if category.starts_with("FRONT"){"frontBrakeMount"}else{"rearBrakeMount"};
            g[k]=json!(if name.contains("I.S."){"IS"}else if name.contains("Flat"){"Flat mount"}else{"Post mount"});
        }
        "FRONTBRAKE"|"REARBRAKE"=>g["brakes"]=json!("rim"),
        _=>{}
    }
    if !current["hardware"]["installed"].is_object(){current["hardware"]["installed"]=json!({})}
    current["hardware"]["installed"][category]=json!(name);
    if category=="STEM"{
        let flat=name.to_ascii_lowercase().replace([' ','-'],"");
        if flat.starts_with("enveinroute") {
            let g=&current["design"]["g"];
            let high=flat.contains("rise");
            let wanted=if high{12.}else{-7.};
            let size=flat.split(|c:char|!c.is_ascii_digit()).find_map(|s|s.parse::<u16>().ok());
            if g["stemAngle"].as_f64()!=Some(wanted)||size.is_some_and(|n|g["stem"].as_f64()!=Some(n as f64)){
                let hint=format!("Imported stem label differs from its data. {} reads {} mm at {}°. Check the part or choose a built-in ENVE IN-Route preset.",name,g["stem"],g["stemAngle"]);
                if let Some(notes)=current["sourceWarnings"].as_array_mut(){
                    if !notes.iter().any(|note|note==&hint){notes.push(json!(hint))}
                }
            }
        }
    }
    if category=="REARDROPOUTS"{
        current["hardware"]["dropout"]=imported.hardware["dropout"].clone();
        current["hardware"]["socket"]=imported.hardware["socket"].clone();
        crate::rear_parts::imported_contacts(&mut current);
    }
    let next=project::normalize(current)?;
    crate::setups::adopt(doc,&next)
}



pub fn merge_component(doc:&mut Value,source:&Value,category:&str)->Result<(),String>{
    let (fields,groups)=match category{
        "FORK"=>("forkModel forkTrim forkArch forkBsd forkMaxEdge forkLength forkMode rake forkType travel sag crownDepth forkMaxDiameter forkMaxWidth forkMinBrake forkMaxBrake forkHub forkAxle stanchion","fork"),
        "HEADSET"=>("lowerStack upperStack","headset"),
        "HEADTUBE"=>("headProfile headFlat headTransition headWaist headset","headset"),
        "HANDLEBAR"=>("barReach barDrop barWidth barStock barAngle barStyle barMethod barMinWidth barClampMax barRise barSweep handPosition","bar"),
        "STEM"=>("stem stemAngle collar collarDia","stem"),
        "WHEELS"=>("frontBsd frontDia frontTire frontRim frontSpokes frontCross frontFd frontFn frontPd frontPn frontErd frontPattern rearBsd rearDia rearTire rearRim rearSpokes rearCross rearFd rearFn rearPd rearPn rearErd rearPattern","front rear"),
        "CRANKS"=>("crank armMode armGuard armBoot armBootSpan armLeft armRight crankCheckStart crankCheckEnd qFactor ring ring2 ring3 crankBcd crankBolts crankMount crankThick ringSpacing ringThick chainLine chainlineMid legacyRingProfile referenceCrank ringDia innerRingDia thirdRingDia","crank"),
        "SPROCKETS"=>("cassette gearCount bigCog smallCog sprocket drive chainPitch driveWidth derailleur freehub shiftControl mechModel","gearing"),
        "PEDALS"=>("pedalStack pedalWidth",""),
        "SADDLE"=>("saddleDepth saddleLength saddleWidth saddleNose saddleShape saddleTilt saddleShift saddleRails saddleRailX saddleRailAngle saddleRefX saddleRefY saddleLimits saddleMinSlide saddleMaxSlide",""),
        "SEATPOST"=>("postDia postLength postSetback postType postTravel postShim postStack","post"),
        "REARDROPOUTS"=>("csEndX csEndY csInset ssEndX ssEndY ssInset leftCsX leftCsY leftCsInset leftSsX leftSsY leftSsInset dropoutType sliderModel sliderAxis sliderLift sliderTravel sliderPosition sliderOffset",""),
        "FRONTDISCBRAKE"=>("frontRotor frontRotorBolts","brake"),
        "REARDISCBRAKE"=>("rearRotor rearRotorBolts","brake"),
        "FRONTBRAKE"|"REARBRAKE"=>("","brake"),
        "PAINT"|"RACK"|"FRONTRACK"=>("",""),
        _=>return Err("Unknown component category.".into())
    };
    for field in fields.split_ascii_whitespace(){
        if let Some(n)=source["g"].get(field){doc["design"]["g"][field]=n.clone();}
    }
    if category=="STEM"{
        for k in ["stemReach","stemStack","stemOffset"]{doc["design"]["g"][k]=json!(0.);}
        if doc["version"]==10 {doc["version"]=json!(1);}
        if let Some(parts)=doc["hardware"]["components"].as_object_mut(){parts.remove("stem");}
    }
    if category=="HEADTUBE"{
        doc["design"]["tubes"]["ht"]=source["tubes"]["ht"].clone();
    }
    if let Some(ids)=doc["hardware"]["choices"].as_object_mut(){
        for id in groups.split_ascii_whitespace(){ids.remove(id);}
    }
    Ok(())
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn embedded_frame_in_library_part_is_never_applied(){
   let d=project::new_bike(&json!({"bike":"trail"})).unwrap();
   let donor=project::new_bike(&json!({"bike":"road"})).unwrap();
   for (category,_) in CATEGORIES.iter().copied().filter(|(c,_)|*c!="BIKE"){
      let mut local=d.clone();
      merge_component(&mut local,&donor["design"],category).unwrap();
      for key in ["reach","stack","headAngle","seatAngle","seatLength","chainstay","bbWidth","drop","hubWidth","riderMass","forearm","height","postClearDepth"]{
         assert_eq!(local["design"]["g"][key],d["design"]["g"][key],"{category}: {key}");
      }
      if category!="HEADTUBE"{assert_eq!(local["design"]["tubes"],d["design"]["tubes"])}
      if category=="FORK"{assert_eq!(local["design"]["g"]["forkLength"],donor["design"]["g"]["forkLength"])}
      if category=="PAINT"{assert_eq!(local["design"],d["design"])}
   }
 }
}

#[test]
fn discover_local_catalog_by_structure_and_version(){
    let root=tempfile::tempdir().unwrap();
    for tag in ["10.9","24.5","8.1","24.12","35.0"]{
        for part in ["STEM","CRANKS","FORK"]{
            if tag=="35.0"&&part=="FORK"{continue}
            fs::create_dir_all(root.path().join(format!("catalog_{tag}_configuration")).join(part)).unwrap();
        }
    }
    assert_eq!(discover(root.path()),Some(root.path().join("catalog_24.12_configuration")));
}
