//! Reads components already installed on the user's PC. Only named part
//! categories and .bcad files directly in those directories are enumerated.
use crate::{storage::*,project,bcad};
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
    let path=std::env::var_os("VELODRAFT_PARTS_DIR").map(PathBuf::from).or_else(||
        std::env::var_os("USERPROFILE").map(|p|PathBuf::from(p).join("BikeCAD_24.5_configuration")))?;
    path.is_dir().then_some(path)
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
    let path=root().ok_or("This PC has no installed BikeCAD 24.5 component folder.")?.join(category).join(file);
    if path.is_symlink(){return Err("Select a regular component file.".into())}
    let name=display_name(path.file_stem().and_then(|n|n.to_str()).ok_or("Check component name.")?);
    let text=read(&path)?;
    if category=="BIKE"{return project::parse_doc(&text,&name)}
    let base=serde_json::from_value(doc["design"].clone()).map_err(|e|format!("Invalid frame. {e}"))?;
    let mut current=doc.clone();
    let imported=bcad::read(&text,Some(base))?;
    current["design"]=json!(imported.design);
    let g=&mut current["design"]["g"];
    match category{
        "PAINT"=>project::merge(&mut current["style"],&imported.style),
        "RACK"|"FRONTRACK"=>{
            let end=if category=="RACK"{"rear"}else{"front"};
            let props=bcad::properties(&text)?;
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
    if category=="REARDROPOUTS"{current["hardware"]["dropout"]=imported.hardware["dropout"].clone();}
    project::normalize(current)
}

