//! Shared document model. The desktop and stdio clients both use these
//! transactions, including transitions between constraint systems.
use crate::{model::{Design, Solved}, solve::with_parts, interchange};
use serde_json::{Value,json};
use std::sync::LazyLock;

pub static CATALOG:LazyLock<Value>=LazyLock::new(||serde_json::from_str(include_str!("catalog.json")).unwrap());
pub const FORMAT:&str="velodraft";
pub fn style()->Value{
    json!({"frame":"#e46532","accent":"#253441","fork":"#e46532","tire":"#232832","sidewall":"#be9061",
        "rim":"#252e39","ink":"#fff7e8","wordmark":"STRATO","finish":"solid","decalSize":22,"decalOffset":50,
        "surface":"satin","stripeColor":"#f7f3df","stripeAt":71,"stripeWidth":8,"stripeType":"double",
        "badgeArt":null,"badgeHeight":34,"badgeMode":"off","badgeAngle":0,"badgeAt":50,"badgeFace":"front",
        "decalArt":null,"decalHeight":22,"decalMode":"text","decalAngle":0,"decalWidth":100,"decalStyle":"italic","topLabel":"","topSize":12,"topAt":65,"fadeAt":50,
        "paintMasks":[],"paintTubes":{},"bar":"#232832","saddle":"#232832","post":"#333a45","tape":"#252e39","silver":"#b2bfcb","spoke":"#77828d"})
}
pub fn new_doc(name:&str,design:&Design)->Value{
    json!({"name":name,"version":design.version(),"format":FORMAT,"revision":"A","design":design,"style":style(),"notes":"",
        "hardware":{},"drawing":{"marks":[],"overlay":null},"sourceWarnings":[]})
}
pub fn merge(v:&mut Value,changes:&Value){
    if let (Some(dst),Some(src))=(v.as_object_mut(),changes.as_object()){
        for (key,val) in src{
            let target=dst.entry(key.clone()).or_insert(Value::Null);
            merge(target,val);
        }
    }else{*v=changes.clone()}
}
pub fn solve_doc(doc:&Value)->Result<Solved,String>{
    let data:Design=serde_json::from_value(doc["design"].clone()).map_err(|e|format!("Invalid frame. {e}"))?;
    with_parts(&data,&doc["hardware"]["choices"])
}
fn select(category:&str,key:&str)->Result<&'static Value,String>{
    CATALOG[category].as_array().and_then(|l|l.iter().find(|row|row["id"]==key))
        .ok_or_else(||format!("Unknown {category} preset '{key}'."))
}
pub fn standard_patch(choices:&Value)->Result<Value,String>{
    let mut patch=json!({"g":{},"tubes":{}});
    let Some(list)=choices.as_object() else{return Err("Pass standards as a map of preset IDs.".into())};
    for (key,val) in list{
        let id=val.as_str().ok_or("Choose a preset ID.")?;
        match key.as_str(){
            "front"|"rear"=>{
                let item=select("wheel",id)?;
                for prop in ["Bsd","Tire","Dia","Rim","Spokes","Erd","RimWidth"]{
                    let k=prop[..1].to_lowercase()+&prop[1..];
                    patch["g"][format!("{key}{prop}")]=item[k].clone();
                }
                patch["g"][format!("{key}Pattern")]=json!("spokes");
                patch["g"][format!("{key}RimOffset")]=json!(0.);
            },
            "hub"|"shell"|"crank"|"fork"|"gearing"|"post"|"brake"|"headset"|"hanger"|"bar"|"stem"|"saddle"=>{
                let item=select(key,id)?;
                if key=="stem"{
                    patch["g"]["stemReach"]=json!(0.);
                    patch["g"]["stemStack"]=json!(0.);
                }
                if key=="gearing"{patch["g"]["driveWidth"]=json!(if item["g"]["drive"]=="belt"{11.}else{6.6});}
                if key=="fork"{
                    let model=if id.starts_with("wren"){"wren"}else if item["source"]=="fork27"{
                        if id.starts_with("sid-sl"){"sidSl"}else{id.trim_end_matches(|c:char|c.is_ascii_digit())}
                    }else{""};
                    merge(&mut patch["g"],&json!({"forkModel":model,"forkTrim":"","forkArch":"auto","forkBsd":0,"forkMaxEdge":0}));
                    if item["g"]["stanchion"].is_null()&&item["g"]["forkType"]=="suspension"{patch["g"]["stanchion"]=json!(if id=="enduro"{36}else{32});}
                }
                if key=="crank"{
                    merge(&mut patch["g"],&json!({"armMode":"flat","armGuard":false,"armLeft":[],"armRight":[],"armBoot":0,"armBootSpan":40,"crankCheckStart":0,"crankCheckEnd":0}));
                    for key in ["ringDia","innerRingDia","thirdRingDia"]{patch["g"][key]=json!(0.);}
                    patch["g"]["legacyRingProfile"]=json!(false);
                    patch["g"]["referenceCrank"]=json!(false);
                }
                merge(&mut patch["g"],&item["g"]);
                if !item["tubes"].is_null(){merge(&mut patch["tubes"],&item["tubes"]);}
            },
            _=>return Err(format!("Unknown standard {key}."))
        }
    }
    Ok(patch)
}
pub fn new_bike(args:&Value)->Result<Value,String>{
    let id=args["bike"].as_str().unwrap_or("trail");
    let bike=select("bikes",id)?;
    let mut choices=bike["choices"].clone();
    if let Some(extra)=args.get("choices"){
        merge(&mut choices,extra);
        // Infer the interface on creation only. An explicit choice always
        // wins, and switching drivetrains on a saved frame leaves it alone.
        if extra.get("hanger").is_none(){
            if let Some(id)=extra["gearing"].as_str(){
                let g=&select("gearing",id)?["g"];
                if g["drive"]=="derailleur"{
                    if matches!(g["derailleur"].as_str(),Some("Eagle Transmission"|"DH Transmission"|"XPLR Full Mount")){choices["hanger"]=json!("full")}
                    else if choices["hanger"]=="full"{choices["hanger"]=json!("udh")}
                    else if choices["hanger"]=="fixed"{choices["hanger"]=json!("hanger")}
                }
            }
        }
    }
    let mut doc=new_doc(args["name"].as_str().unwrap_or(bike["title"].as_str().unwrap()),&Design::default());
    merge(&mut doc["design"]["g"],&bike["g"]);
    merge(&mut doc["design"]["tubes"],&bike["tubes"]);
    merge(&mut doc["design"],&standard_patch(&choices)?);
    doc["style"]["frame"]=bike["color"].clone();
    doc["style"]["fork"]=bike.get("forkColor").unwrap_or(&bike["color"]).clone();
    if let Some(note)=bike["designNote"].as_str(){
        doc["notes"]=json!(note);
        doc["style"]["decalSize"]=json!(14.);
        doc["style"]["stripeWidth"]=json!(5.);
    }
    doc["hardware"]=json!({"bike":id,"choices":choices});
    if let Some(layout)=args.get("layout").filter(|v|!v.is_null()&&v.as_str()!=Some("hardtail")){
        merge(&mut doc["design"]["g"],&json!({"rearMode":"horizontal","chainX":455.0,"bbMode":"drop","drop":12.0,"seatAngle":77.0}));
        doc=update(&doc,&json!({"linkage":{"layout":layout}}))?;
    }
    if let Some(changes)=args.get("patch"){doc=update(&doc,changes)?;}
    normalize(doc)
}
pub fn parse_doc(text:&str,filename:&str)->Result<Value,String>{
    if text.trim_start_matches('\u{feff}').trim_start().starts_with('<'){
        let imported=interchange::read(text,None)?;
        let mut doc=new_doc(filename,&imported.design);
        merge(&mut doc["style"],&imported.style);
        doc["hardware"]=imported.hardware;
        doc["hardware"]["importVersion"]=json!(imported.version);
        doc["sourceWarnings"]=json!(imported.warnings);
        return normalize(doc)
    }
    let raw=serde_json::from_str::<Value>(text.trim_start_matches('\u{feff}')).map_err(|e|format!("Could not open the design. {e}"))?;
    normalize(raw)
}
pub fn normalize(raw:Value)->Result<Value,String>{
    if raw["format"]!=FORMAT || !matches!(raw["version"].as_u64(),Some(1..=16)){return Err("Select a Velodraft project or a supported XML drawing.".into())}
    if raw["version"]==11 && !raw["setups"].is_object(){return Err("Missing the riding setups in this v11 drawing.".into())}
    if raw["version"]==10 && !(raw["design"]["g"]["stemReach"].as_f64().is_some_and(|n|n>0.)
        &&raw["design"]["g"]["stemStack"].is_number()){
        return Err("Missing the stem reach or stack in this v10 drawing.".into())
    }
    if raw["version"]==7 && !raw["design"]["linkage"]["hardware"]["members"].as_object().is_some_and(|m|!m.is_empty())
        && !raw["design"]["cables"].as_object().is_some_and(|c|c.values().any(|r|
            r["pins"].as_array().is_some_and(|pins|pins.iter().any(|p|p["target"].as_str().is_some_and(crate::routes::other_arm))))) {
        return Err("Missing moving arm data in the v7 drawing.".into())
    }
    if raw["version"]==6 && !(
        raw["design"]["linkage"]["hardware"]["banks"].as_object().is_some_and(|m|m.values().any(|b|b["extension"].is_object())) ||
        raw["design"]["linkage"]["hardware"]["plates"]["axles"].as_object().is_some_and(|m|!m.is_empty())) {
        return Err("Missing inner race projections or axle trials in the v6 drawing.".into())
    }
    if raw["version"]==5 && !["window","secondWindow"].iter().any(|key|raw["design"]["linkage"]["hardware"]["plates"][*key].is_object()){
        return Err("Missing rocker opening in the v5 drawing.".into())
    }
    if raw["version"]==4 && !(raw["design"]["linkage"]["hardware"]["shockFit"].is_object() ||
        raw["design"]["linkage"]["hardware"]["plates"].is_object() ||
        raw["design"]["linkage"]["hardware"]["banks"].as_object().is_some_and(|m|!m.is_empty())) {
        return Err("Missing pivot, rocker or shock fit data in the v4 drawing.".into())
    }
    if raw["version"]==2&&!raw["design"]["linkage"].is_object(){return Err("Missing suspension assembly in the v2 drawing.".into())}
    if !raw["design"]["g"].is_object()|| !raw["design"]["tubes"].is_object(){return Err("The project is missing its frame data.".into())}
    let mut doc=new_doc("Untitled",&Design::default());
    merge(&mut doc,&raw);
    // Older projects keep their actual placement, including hand-edited offsets.
    // The preference takes effect only on the next shell edit.
    crate::rear_parts::bb_offset::initialize(&raw,&mut doc);
    crate::rear_parts::sidewinder::sync(&mut doc);
    // Upgrade earlier v11 setup snapshots alongside the active bike.
    if let Some(rows)=doc.get_mut("setups").and_then(|bag|bag.get_mut("saved")).and_then(Value::as_array_mut){
        for row in rows{
            if let Some(g)=row["g"].as_object_mut(){
                g.entry("forkArch").or_insert(json!("auto"));
                g.entry("saddleWidth").or_insert(json!(142));
                g.entry("saddleShape").or_insert(json!("trail"));
                g.entry("saddleNose").or_insert(json!(0));
            }
        }
    }
    // Older drawings did not distinguish a cassette from a shift method.
    // Never infer an electronic system or hide a cable based on tooth counts.
    if raw["design"]["g"].get("shiftControl").is_none(){
        doc["design"]["g"]["shiftControl"]=json!(if doc["design"]["g"]["drive"]=="derailleur"{"unknown"}else{"none"});
    }
    // Pre-1.0 XML imports stored the version under a source-specific CAD key.
    // Recognize only the old importer envelope, leaving custom hardware alone.
    if let Some(hw)=doc["hardware"].as_object_mut(){
        if !hw.contains_key("importVersion") && hw.contains_key("sourcePost") && hw.contains_key("count"){
            let old=hw.iter().find(|(key,v)|key.ends_with("cad") &&
                (v.is_number() || v.as_str().is_some_and(|s|s.is_empty()||s.parse::<f64>().is_ok())))
                .map(|(k,_)|k.clone());
            if let Some(k)=old{
                if let Some(version)=hw.remove(&k){hw.insert("importVersion".into(),version);}
            }
        }
    }
    if doc["hardware"].get("importVersion").is_some()&&raw["design"]["g"].get("legacyRingProfile").is_none(){
        if let Some(notes)=doc["sourceWarnings"].as_array_mut(){
            notes.push(json!("Earlier drawing import. Check drive type, pitch, crank chainline and ring OD. The prior importer treated belts as chains and shifted the ring inward by half its thickness. Your saved settings are unchanged."));
        }
    }
    // Old v1 drawings used one OD and a developed station for both bridges.
    if let Some(dia)=raw["design"]["g"]["bridgeDia"].as_f64(){
        for (id,k) in [("cbr","bridgeCSMode"),("sbr","bridgeSSMode")]{
            if raw["design"]["tubes"].get(id).is_none(){
                for k2 in ["h","h2","w","w2"]{doc["design"]["tubes"][id][k2]=json!(dia)}
                doc["design"]["g"][k]=json!("run");
            }
        }
    }
    for key in ["name","revision","notes"]{
        let s=doc[key].as_str().ok_or_else(||format!("Missing {key}."))?;
        if s.len()>if key=="notes"{65536}else{256}{return Err(format!("Please shorten {key}."))}
    }
    if doc["name"].as_str().unwrap_or("").trim().is_empty(){return Err("Give this bike a name.".into())}
    let mut design:Design=serde_json::from_value(doc["design"].clone()).map_err(|e|format!("Invalid design. {e}"))?;
    for profile in design.tubes.values_mut(){profile.sync_sections();}
    design.validate()?;
    if raw["version"]==9 && design.version()<9 {
        return Err("Missing stay hardware data in the v9 drawing.".into())
    }
    if raw["version"]==8 && design.version()<8 {
        return Err("Missing moving tube stock number in the v8 drawing.".into())
    }
    // A v15 editor would silently ignore a moved yoke or use the old
    // tandem landings. Use the lowest reader which understands every
    // retained operation, including dormant attachments and hidden picks.
    let drawing=&doc["drawing"];
    let shop_features=drawing.get("suspensionYoke").is_some()
        || drawing["dimensions3d"].as_array().is_some_and(|rows|!rows.is_empty())
        || ["braceFoot","lateralDrop","lateralHead","fabrication"].iter()
            .any(|key|drawing["tandem"].get(*key).is_some());
    doc["version"]=json!(if shop_features {16}
        else if doc.get("setups").is_some(){design.version().max(11)}
        else{design.version()});
    doc["design"]=json!(design);
    let defaults=style();
    for (k,sample) in defaults.as_object().unwrap(){
        let v=&doc["style"][k];
        if sample.is_string()!=v.is_string() || sample.is_number()!=v.is_number(){return Err(format!("Check finish value {k}."))}
        if sample.as_str().is_some_and(|s|s.starts_with('#')){
            let color=v.as_str().unwrap();
            if !(color.len()==7&&color.starts_with('#')&&color[1..].bytes().all(|b|b.is_ascii_hexdigit())){doc["style"][k]=sample.clone();}
        }
    }
    crate::decal::verify(&doc["style"])?;
    crate::finish::verify(&doc["style"])?;
    if let Some(colors)=doc["style"]["paintTubes"].as_object_mut(){
        colors.retain(|key,val| (["ht","st","dt","tt","cs","ss","brace","bb","cbr","sbr"].contains(&key.as_str()) || crate::extra::active(&design,key)) &&
            val.as_str().is_some_and(|s|s.len()==7&&s.starts_with('#')&&s[1..].bytes().all(|b|b.is_ascii_hexdigit())));
    }else{doc["style"]["paintTubes"]=json!({});}
    if !doc["sourceWarnings"].is_array() || !doc["drawing"]["marks"].is_array() || !doc["hardware"].is_object(){
        return Err("Check project annotations and component information.".into())
    }
    crate::setups::check(&doc)?;
    check_drawing(&doc["drawing"])?;
    crate::reference_mesh::verify(&doc["drawing"])?;
    verify_bag_images(&doc["drawing"])?;
    // A full-list edit (including an AI proposal) may remove the last use
    // of a private image. Disabled bags still own their prints. A retained
    // finish already requires v13 through Design::version.
    if let Some(drawing)=doc["drawing"].as_object_mut()
        && let Some(assets)=drawing.get_mut("bagAssets").and_then(Value::as_object_mut) {
        assets.retain(|id,_|design.bags.iter().any(|b|b.finish.as_ref()
            .and_then(|f|f.print.as_ref()).is_some_and(|p|p.asset==*id)));
        if assets.is_empty(){drawing.remove("bagAssets");}
    }
    Ok(doc)
}
/// A mode change captures the old measurements at solver precision. Patch
/// values provided in the same operation then take precedence.
pub fn constraint_patch(s:&Solved,changes:&Value)->Result<Value,String>{
    let mut fill=json!({});
    let Some(list)=changes.as_object()else{return Err("Specify geometry fields.".into())};
    for (k,v) in list{
        let mode=v.as_str().unwrap_or("");
        let pairs:&[(&str,&str)]=match (k.as_str(),mode){
            ("frontMode","stack")=>&[("stack","stack"),("reach","reach")],
            ("frontMode","front")=>&[("frontCenter","frontCenter"),("headLength","headLength")],
            ("frontMode","horizontal")=>&[("frontX","frontX"),("headLength","headLength")],
            ("frontMode","wheelbase")=>&[("frontCenter","wheelbase"),("headLength","headLength")],
            ("frontMode","top")=>&[("topLength","topLength"),("topAngle","topAngle")],
            ("frontMode","actual")=>&[("topLength","actualTop"),("topAngle","topAngle")],
            ("frontMode","hands")=>&[("handDistance","handDistance"),("handAngle","handAngle")],
            ("frontMode","bar")=>&[("barX","barX"),("barY","barY")],
            ("frontMode","triangle")=>&[("compartment","compartment"),("barDistance","barDistance")],
            ("rearMode","length")=>&[("chainstay","chainstay"),("seatOffset","seatOffset")],
            ("rearMode","axle")=>&[("axleToSeat","axleToSeat"),("chainstay","chainstay")],
            ("rearMode","horizontal")=>&[("chainX","chainX"),("seatOffset","seatOffset")],
            ("rearMode","gap")=>&[("wheelGap","wheelGap"),("seatOffset","seatOffset")],
            ("bbMode","drop")=>&[("drop","drop")],
            ("bbMode","height")=>&[("bbHeight","bbHeight")],
            ("bbMode","pedal")=>&[("pedalHeight","pedalHeight")],
            ("seatMode","cc")=>&[("seatLength","seatCC")],
            ("seatMode","ct")=>&[("seatLength","seatCT")],
            ("extMode","center")=>&[("seatExt","seatExt"),("upperExt","upperExt"),("lowerExt","lowerExt")],
            ("extMode","edge")=>&[("seatExt","seatLip"),("upperExt","upperLip"),("lowerExt","lowerLip")],
            ("saddleMode","xy")=>&[("saddleX","saddleX"),("saddleY","saddleY")],
            ("saddleMode","polar")=>&[("saddleHeight","saddleHeight"),("seatAngle","seatAngle")],
            ("forkMode","direct")=>&[("forkLength","forkAC")],
            ("forkMode","axial")=>&[("forkLength","forkAxial")],
            _=>continue
        };
        for (prop,m) in pairs{fill[*prop]=json!(s.m[*m]);}
    }
    merge(&mut fill,changes);
    Ok(fill)
}



pub fn update(previous:&Value,patch:&Value)->Result<Value,String>{
    if let Some(part)=patch.get("framePart"){
        if patch.as_object().unwrap().len()!=1{return Err("Apply one frame part at a time, separate from other edits.".into())}
        return crate::rear_parts::select(previous,part);
    }
    let mut doc=crate::setups::update(previous,patch)?;
    // Leave a selected model identifiable while the builder refines its fit.
    // A different body or a different yoke layout is a new custom part.
    let before=&previous["design"]["g"];
    let after=&doc["design"]["g"];
    let changed=["sliderModel","dropoutType"].iter().any(|k|before[*k]!=after[*k]);
    let changed_yoke=after["yoke"]!=before["yoke"]||after["yokeDs"]!=before["yokeDs"];
    let keep_model=after["yoke"]==true && doc["design"]["yokeModel"].is_string();
    if !changed && (before["sliderTravel"]!=after["sliderTravel"] || before["sliderOffset"]!=after["sliderOffset"]) {
        crate::inserts::validate_window(&doc)?;
    }
    if changed{
        crate::rear_parts::clear(&mut doc,"dropout");
        doc["design"]["g"]["sliderOffset"]=json!(0.);
    }
    // A pair of independent arms still has the same model when one is removed.
    if changed_yoke && !keep_model {
        crate::rear_parts::clear(&mut doc,"yoke");
        crate::rear_parts::sidewinder::sync(&mut doc);
    }
    Ok(doc)
}
pub(crate) fn edit(previous:&Value,patch:&Value)->Result<Value,String>{
    let mut doc=previous.clone();
    let props=patch.as_object().ok_or("Supply an object of fields to change.")?;
    for key in props.keys(){
        if !matches!(key.as_str(),"name"|"notes"|"revision"|"g"|"tubes"|"extraTubes"|"style"|"choices"|"mounts"|"bags"|"loadout"|"hoods"|"stayJoints"|"routes"|"cables"|"reliefs"|"weights"|"linkage"|"forkBuild"){
            return Err(format!("Unknown group '{key}'. Use g, tubes, extraTubes, mounts, bags, loadout, routes, cables, reliefs, weights, linkage, forkBuild, hoods, stayJoints, choices, name, notes, revision or style."))
        }
    }
    let mut base=json!({"g":{},"tubes":{}});
    if let Some(choices)=patch.get("choices"){
        base=standard_patch(choices)?;
        if doc["hardware"]["choices"].is_null(){doc["hardware"]["choices"]=json!({});}
        merge(&mut doc["hardware"]["choices"],choices);
        if let Some(parts)=doc["hardware"]["components"].as_object_mut(){
            for key in choices.as_object().unwrap().keys(){
                parts.remove(key);
                if key=="wheel"{parts.remove("front");parts.remove("rear");}
                if key=="hub"{parts.remove("frontHub");parts.remove("rearHub");}
            }
        }
        if let Some(items)=doc["hardware"]["installed"].as_object_mut(){
            for (preset,installed) in [("fork","FORK"),("front","WHEELS"),("rear","WHEELS"),("post","SEATPOST"),("saddle","SADDLE"),("headset","HEADSET"),("headset","HEADTUBE"),("stem","STEM"),("crank","CRANKS"),("bar","HANDLEBAR"),("brake","REARBRAKE"),("brake","FRONTBRAKE"),("brake","FRONTDISCBRAKE"),("brake","REARDISCBRAKE"),("gearing","SPROCKETS")]{
                if choices.get(preset).is_some(){items.remove(installed);}
            }
        }
    }
    let copy_known=|dst:&mut Value,src:&Value,schema:&Value|->Result<(),String>{
        for (k,v) in src.as_object().ok_or("Supply a map of field names and values.")?{
            if schema.get(k).is_none(){return Err(format!("Unknown setting '{k}'."))}
            dst[k]=v.clone();
        }
        Ok(())
    };
    if let Some(v)=patch.get("g"){
        let table=v.get("stemReach").is_some();
        if table!=v.get("stemStack").is_some(){
            return Err("Set stemReach and stemStack together. Set both to zero to use length and angle.".into())
        }
        if !table && (v.get("stem").is_some() || v.get("stemAngle").is_some()){
            base["g"]["stemReach"]=json!(0.);
            base["g"]["stemStack"]=json!(0.);
        }
        copy_known(&mut base["g"],v,&doc["design"]["g"])?;
        // A sparse F edit translates the shoulder, retaining X. A complete
        // snapshot or explicit run already includes the offset exactly once.
        let current=&doc["design"]["g"];
        for (f,run) in [("yokeOffset","yokeLength"),("leftYokeOffset","leftYokeLength")]{
            if let Some(offset)=v[f].as_f64() && v.get(run).is_none() && v[f]!=current[f]{
                let x=current[run].as_f64().unwrap_or_default()-current[f].as_f64().unwrap_or_default();
                base["g"][run]=json!(x+offset);
            }
        }
    }
    {
        let original=&doc["design"]["g"];
        for (teeth,diameter) in [("ring","ringDia"),("ring2","innerRingDia"),("ring3","thirdRingDia")]{
            if base["g"].get(teeth).is_some_and(|n|n!=&original[teeth]) && base["g"].get(diameter).is_none(){
                base["g"][diameter]=json!(0.);
            }
        }
        let changed=base["g"].as_object().unwrap().iter().filter(|(k,v)|original[k]!=**v).map(|(k,v)|(k.clone(),v.clone())).collect::<serde_json::Map<_,_>>();
        if changed.keys().any(|k|k.ends_with("Mode")){
            let defaults=constraint_patch(&solve_doc(&doc)?,&Value::Object(changed))?;
            let mut g=defaults;merge(&mut g,&base["g"]);base["g"]=g;
        }
    }
    if base["g"]["asymmetric"]==true && doc["design"]["g"]["asymmetric"]!=true{
        for id in ["cs","ss"]{
            doc["design"]["tubes"][format!("{id}L")]=doc["design"]["tubes"][id].clone();
            for (suffix,key) in [("X","EndX"),("Y","EndY"),("Inset","Inset")]{
                let left=format!("left{}{}",if id=="cs"{"Cs"}else{"Ss"},suffix);
                let right=format!("{id}{key}");
                if base["g"].get(&left).is_none(){
                    base["g"][left]=base["g"].get(&right).unwrap_or(&doc["design"]["g"][right]).clone();
                }
            }
        }
    }
    crate::fork::edit(&mut doc,&mut base,patch)?;
    crate::extra::edit(&mut doc,patch)?;
    if let Some(tubes)=patch.get("tubes"){
        for (id,t) in tubes.as_object().ok_or("Specify tube IDs.")?{
            let extra=crate::extra::valid_id(id)&&doc["design"]["tubes"][id].is_object();
            if !(extra||matches!(id.as_str(),"tt"|"dt"|"st"|"ht"|"bb"|"cs"|"ss"|"csL"|"ssL"|"brace"|"sbr"|"cbr")||doc["design"]["forkBuild"].is_object()&&matches!(id.as_str(),"fb"|"fc"|"fs")){return Err(format!("Unknown tube {id}."))}
            if id.ends_with('L') && base["g"]["asymmetric"]!=true && (base["g"]["asymmetric"]==false || doc["design"]["g"]["asymmetric"]!=true){return Err("Set g.asymmetric to true to edit the left stay.".into())}
            if doc["design"]["tubes"][id].is_null(){doc["design"]["tubes"][id]=doc["design"]["tubes"][&id[..2]].clone();}
            if base["tubes"][id].is_null(){base["tubes"][id]=json!({});}
            let mut fields=json!(&Design::default().tubes["cs"]);
            fields["sections"]=json!([]);
            fields["sectionRef"]=Value::Null;
            if doc["design"]["tubes"][id]["sections"].is_array()&&t.get("sections").is_none()&&["h","w","h2","w2","taper","taperStart"].iter().any(|k|t.get(*k).is_some()){
                return Err("Edit the section list, or clear sections before changing the simple taper.".into())
            }
            if t["sections"].as_array().is_some_and(Vec::is_empty){base["tubes"][id]["sectionRef"]=Value::Null;}
            if t.get("sectionRef").is_none()&&doc["design"]["tubes"][id]["sectionRef"].is_object()&&
                ["sections","stock","loss","material","spec","wa","wb","wall","la","lb","ta","tb","rawButts"].iter().any(|k|t.get(*k).is_some_and(|v|*v!=doc["design"]["tubes"][id][*k]))&&
                t["sections"].as_array().is_none_or(|r|!r.is_empty()){
                base["tubes"][id]["sectionRef"]=doc["design"]["tubes"][id]["sectionRef"].clone();
                base["tubes"][id]["sectionRef"]["edited"]=json!(true);
            }
            copy_known(&mut base["tubes"][id],t,&fields)?;
            if let Some(bends)=t.get("bends"){
                for b in bends.as_array().ok_or("Bends must be an array.")?{
                    for p in b.as_object().ok_or("Provide bend dimensions.")?.keys(){
                        if !matches!(p.as_str(),"radius"|"straight"|"angle"|"roll"|"at"|"rise"|"side"|"die"){return Err(format!("Unknown bend field {p}."))}
                    }
                }
            }
        }
    }
    if let Some(weights)=patch.get("weights"){
        let fields=weights.as_object().ok_or("Supply a map of item weights in grams.")?;
        let mut current=doc["design"].get("weights").and_then(Value::as_object).cloned().unwrap_or_default();
        for (key,value) in fields{
            crate::weights::check_key(key)?;
            if value.is_null(){current.remove(key);}else{current.insert(key.clone(),value.clone());}
        }
        doc["design"]["weights"]=Value::Object(current);
    }
    if let Some(items)=patch.get("reliefs"){
        if !items.is_array(){return Err("Supply a list of stay reliefs.".into())}
        base["reliefs"]=items.clone();
    }
    // Replace only the addressed lines, including their full pin sequence.
    // A null line returns it to automatic routing without deleting fittings.
    if let Some(lines)=patch.get("cables"){
        let lines=lines.as_object().ok_or("Supply a cable map keyed by service.")?;
        let mut current=doc["design"]["cables"].as_object().cloned().unwrap_or_default();
        for (name,line) in lines{
            if !matches!(name.as_str(),"frontBrake"|"brake"|"shift"|"dropper"|"power"){
                return Err(format!("Unknown cable run '{name}'."))
            }
            if line.is_null(){current.remove(name);}else if line.is_object(){
                current.insert(name.clone(),line.clone());
            }else{return Err(format!("Supply {name} as a cable object or null."))}
        }
        doc["design"]["cables"]=Value::Object(current);
    }
    if let Some(routes)=patch.get("routes"){
        if !routes.is_array(){return Err("Supply a list of fittings.".into())}
        base["routes"]=routes.clone();
    }
    if let Some(joints)=patch.get("stayJoints"){
        if !joints.is_array(){return Err("Supply a list of stay plugs and sockets.".into())}
        base["stayJoints"]=joints.clone();
    }
    if let Some(hoods)=patch.get("hoods"){
        if !hoods.is_array(){return Err("Supply a list of stay flanges.".into())}
        base["hoods"]=hoods.clone();
    }
    if let Some(loadout)=patch.get("loadout"){base["loadout"]=loadout.clone()}
    if let Some(bags)=patch.get("bags"){
        if !bags.is_array(){return Err("Pass bags as a list.".into())}
        base["bags"]=bags.clone();
    }
    if let Some(mounts)=patch.get("mounts"){
        if !mounts.is_array(){return Err("Supply a list of boss rows.".into())}
        base["mounts"]=mounts.clone();
        base["g"]["bottleDt"]=json!(false);
        base["g"]["bottleSt"]=json!(false);
    }
    merge(&mut doc["design"],&base);
    crate::rear_parts::bb_offset::on_shell_edit(previous,&mut doc,patch)?;
    crate::rear_parts::sidewinder::change_sides(previous,&mut doc)?;
    crate::connections::recheck(previous,&mut doc,patch);
    crate::fork::sync(&mut doc,patch)?;
    if let Some(value)=patch.get("linkage"){crate::linkage::editing::merge_spec(&mut doc,value)?;}
    for key in ["name","notes","revision"]{if let Some(value)=patch.get(key){doc[key]=value.clone();}}
    if let Some(v)=patch.get("style"){
        let mut fields=v.clone();
        for (key,dest,size,display,off,name) in [
            ("decalSvg","decalArt","decalHeight","decalMode","text","Decal.svg"),
            ("badgeSvg","badgeArt","badgeHeight","badgeMode","off","Badge.svg"),
        ]{
            if let Some(svg)=fields.as_object_mut().and_then(|m|m.remove(key)){
                if fields.get(dest).is_some(){return Err(format!("Use {key} alone to supply the artwork."))}
                let (art,mode)=if svg.is_null(){(Value::Null,off)}else{
                    (crate::decal::import(&json!({"text":svg,"name":name}))?,"original")
                };
                if fields.get(size).is_none() && let Some(h)=art.get("fileHeight"){
                    fields[size]=h.clone();
                }
                fields[dest]=art;
                if fields.get(display).is_none(){fields[display]=json!(mode)}
            }
        }
        copy_known(&mut doc["style"],&fields,&style())?;
    }
    // A deliberate edit can remove the last versioned feature. Retain strict
    // checks on disk reads and compute the new version from the edited design.
    let edits_arm_pins=doc["version"]==7 && patch.get("cables").is_some();
    if edits_arm_pins||doc["version"]==9||doc["version"]==10 {doc["version"]=json!(1);}
    let doc=normalize(doc)?;
    let result=solve_doc(&doc)?;
    crate::linkage::editing::locked(previous,&doc,&result)?;
    Ok(doc)
}

pub fn available(s:&Solved,g:&crate::model::Geometry,id:&str)->bool{
    s.tubes.contains_key(id)&&match id{"bb"=>g.bb_present,"tt"=>g.top_present,"dt"=>g.down_present,_=>true}
}
// User-facing reads include the swept component envelopes. Keep the
// kinematic solve used inside searches independent of the clearance grid.
pub fn inspect_doc(doc:&Value)->Result<Solved,String>{
    let mut s=solve_doc(doc)?;
    if doc["design"]["linkage"].is_object(){
        let d:Design=serde_json::from_value(doc["design"].clone()).map_err(|e|e.to_string())?;
        crate::linkage::clearance::component_checks(&d,&mut s)?;
    }
    Ok(s)
}
pub fn brief(doc:&Value)->Result<Value,String>{
    let s=inspect_doc(doc)?;
    let g=&doc["design"]["g"];
    let mut rows=json!({});
    for key in ["reach","stack","wheelbase","headLength","seatAngle","headAngle","seatCT","actualTop","topLength","chainstay","frontCenter","drop","bbHeight","trail","standover","frameMass","bareFrameMass","componentMass","completeBikeMass","wheelGap","chainstayGap","seatstayGap","frontGap","crankGap","ringGap","toeClearance","saddleDrop","barX","barY","stemFitReach","stemFitStack","shockEye","shockStroke","rearTravel","rearSag","averageLeverage","progression"]{
        if !s.m.contains_key(key){continue}
        if key.ends_with("Gap")&&(s.m[key]==999.||key=="frontGap"&&g["downPresent"]==false){rows[key]=Value::Null;continue}
        rows[key]=json!((s.m[key]*1000.).round()/1000.);
    }
    Ok(json!({"name":doc["name"],"revision":doc["revision"],"frontMode":g["frontMode"],"rearMode":g["rearMode"],"bbMode":g["bbMode"],"measurements":rows,"issues":s.issues,"importNotes":doc["sourceWarnings"]}))
}



// Bag artwork is local to the drawing, separate from the shareable bag
// definitions. Imports are baked to PNG so a project can never load a remote
// resource or an SVG document as an embedded image.
pub(crate) fn verify_bag_images(drawing:&Value)->Result<(),String>{
    use base64::{Engine,engine::general_purpose::STANDARD};
    let Some(field)=drawing.get("bagAssets") else{return Ok(())};
    let assets=field.as_object().ok_or("Invalid collection of bag prints.")?;
    if assets.len()>12 || assets.values().map(|v|v.as_str().map_or(0,str::len)).sum::<usize>()>24*1024*1024 {
        return Err("The bag artwork is too large. Use fewer prints or smaller images.".into())
    }
    for (id,data) in assets{
        if !crate::bags::valid_asset(id){
            return Err("Invalid bag print reference.".into())
        }
        let encoded=data.as_str().and_then(|s|s.strip_prefix("data:image/png;base64,"))
            .filter(|s|s.len()<=8*1024*1024).ok_or("Check the embedded bag artwork size and type.")?;
        let image=STANDARD.decode(encoded).map_err(|_|"Cannot read a bag print.")?;
        if image.len()<45 || !image.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR")
            || !image.ends_with(b"\0\0\0\0IEND\xaeB\x60\x82")
            || [16,20].into_iter().any(|i|!(1..=2048).contains(&u32::from_be_bytes(image[i..i+4].try_into().unwrap()))){
            return Err("A bag print needs a valid PNG up to 2048 pixels per side.".into())
        }
    }
    Ok(())
}
fn check_dimensions(drawing: &Value) -> Result<(), String> {
    let Some(value) = drawing.get("dimensions3d") else {return Ok(())};
    let rows = value.as_array().ok_or("Invalid list of 3D dimensions.")?;
    if rows.len() > 64 {return Err("Keep up to 64 measurements in a drawing.".into())}
    let mut keys = std::collections::HashSet::new();
    let label = |v:&Value, limit| v.as_str().is_some_and(|s| {
        !s.trim().is_empty() && s.chars().count() <= limit && !s.chars().any(char::is_control)
    });
    for row in rows {
        if !label(&row["id"], 80) || !keys.insert(row["id"].as_str().unwrap())
            || !label(&row["label"], 80) || !row["hidden"].is_boolean()
            || ["dx","dy"].iter().any(|&key| row[key].as_f64().is_none_or(|n| n.abs()>4096.)) {
            return Err("Check each 3D measurement name, ID and label location.".into())
        }
        for pin in [&row["a"], &row["b"]] {
            let bad = "Check the picked surfaces of each 3D measurement.";
            let b = pin["b"].as_f64().ok_or(bad)?;
            let c = pin["c"].as_f64().ok_or(bad)?;
            if !label(&pin["part"], 512) || b < -1e-7 || c < -1e-7 || b+c > 1.0000001
                || pin["face"].as_array().is_none_or(|f| f.len()!=9 ||
                    f.iter().any(|v| v.as_f64().is_none_or(|n| n.abs()>1e6))) {
                return Err(bad.into())
            }
        }
    }
    Ok(())
}
// Independent placement in the drawing keeps the stored rigid hardware
// available when switching layouts. A valid old host may be inactive.
fn check_yoke_attachment(drawing:&Value)->Result<(),String>{
    let Some(item)=drawing.get("suspensionYoke") else {return Ok(())};
    let obj=item.as_object().ok_or("Invalid suspension yoke attachment.")?;
    let known=["layout","choice","on","pair","atEnd","x","y","turn","source"];
    if obj.keys().any(|k|!known.contains(&k.as_str())) {
        return Err("Unknown suspension yoke setting.".into())
    }
    let choice=item["choice"].as_str().ok_or("Choose a yoke to attach.")?;
    let installed=choice=="installed";
    let moving=item["on"]=="link";
    if serde_json::from_value::<crate::linkage::Layout>(item["layout"].clone()).is_err()
        || (!installed&&crate::rear_parts::builtin("yoke",choice).is_none())
        || (installed&&item["source"].as_str().is_none_or(|s|s.chars().count()>160||s.chars().any(char::is_control)))
        || (!installed&&obj.contains_key("source"))
        || (!moving&&(item["on"]!="frame"||obj.contains_key("pair")||obj.contains_key("atEnd")))
        || (moving&&(!matches!(item["pair"].as_str(),Some("lower"|"coupler"))||!item["atEnd"].is_boolean()))
        || (item["pair"]=="coupler"&&item["layout"]=="direct") {
        return Err("Check the suspension yoke, link and anchor.".into())
    }
    for (field,limit) in [("x",400.),("y",400.),("turn",180.)] {
        if item[field].as_f64().is_none_or(|n|n.abs()>limit){
            return Err("Check the suspension yoke offsets and rotation.".into())
        }
    }
    Ok(())
}
fn check_drawing(drawing:&Value)->Result<(),String>{
    check_dimensions(drawing)?;
    check_yoke_attachment(drawing)?;
    crate::tandem::validate(drawing)?;
    let marks=drawing["marks"].as_array().ok_or("Check drawing markups.")?;
    if marks.len()>5000{return Err("This drawing contains more than 5000 markups.".into())}
    let mut keys=std::collections::HashSet::new();
    for mark in marks{
        let id=mark["id"].as_str().ok_or("Missing markup ID.")?;
        let kind=mark["kind"].as_str().unwrap_or_default();
        let c=mark["color"].as_str().unwrap_or_default();
        if !keys.insert(id)||id.is_empty()||!matches!(kind,"length"|"h"|"v"|"angle"|"note"|"line"|"circle")
           || c.len()!=7|| !c.starts_with('#')|| !c[1..].bytes().all(|b|b.is_ascii_hexdigit())
           ||mark["text"].as_str().is_none_or(|n|n.len()>1024)||mark["offset"].as_f64().is_none_or(|v|v.abs()>100000.){
            return Err("Check markup ID, type, color, offset and label.".into());
        }
        for point in if kind=="angle"{&["a","b","c"][..]}else{&["a","b"][..]}{
            for axis in ["x","y"]{
                if mark[*point][axis].as_f64().is_none_or(|n|n.abs()>1e6){return Err("Invalid coordinate in a drawing markup.".into())}
            }
        }
    }
    let pic=&drawing["overlay"];
    if !pic.is_null(){
        let data=pic["src"].as_str().unwrap_or("");
        let (prefix,body)=data.split_once(',').ok_or("Invalid photo data.")?;
        if !matches!(prefix,"data:image/png;base64"|"data:image/jpeg;base64"|"data:image/webp;base64")
            ||body.is_empty()||body.len()>16*1024*1024||!body.bytes().all(|n|n.is_ascii_alphanumeric()||matches!(n,b'/'|b'+'|b'='))
            ||pic["visible"].as_bool().is_none()||!["x","y","width","height","angle","opacity"].iter().all(|k|pic[*k].as_f64().is_some_and(|n|n.abs()<=1e6))
            ||pic["width"].as_f64().unwrap_or_default()<=0.||pic["height"].as_f64().unwrap_or_default()<=0.{
            return Err("Use an embedded PNG, JPEG or WebP image with valid dimensions.".into());
        }
    }
    Ok(())
}
