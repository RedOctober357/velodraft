//! Import XML properties without changing the source drawing.
use crate::{form::rotate,math::*,model::*,solve::solve};
use std::collections::BTreeMap;
use serde::Serialize;
use serde_json::{Value,json};

type Props=BTreeMap<String,String>;
pub fn properties(input:&str)->Result<Props,String>{
    if input.len()>32*1024*1024{return Err("This drawing exceeds 32 MB.".into())}
    let mut data=input.trim_start_matches('\u{feff}').trim().to_owned();
    if let Some(n)=data.find("<!DOCTYPE"){
        let end=data[n..].find('>').ok_or("Incomplete XML declaration.")?+n;
        let declaration=&data[n..=end];
        if !declaration.starts_with("<!DOCTYPE properties")||declaration.contains('['){return Err("Only a plain Java properties file is supported.".into())}
        data.replace_range(n..=end,"");
    }
    let xml=roxmltree::Document::parse_with_options(&data,roxmltree::ParsingOptions{nodes_limit:300000,..Default::default()})
        .map_err(|e|format!("Cannot parse the drawing XML. {e}"))?;
    if !xml.root_element().has_tag_name("properties"){
        return Err("Expected a drawing with XML properties.".into())
    }
    let props:Props=xml.root_element().children().filter(|n|n.has_tag_name("entry")).filter_map(|n|{
        Some((n.attribute("key")?.to_owned(),n.text().unwrap_or_default().to_owned()))
    }).collect();
    if props.is_empty(){Err("The file contains no design settings.".into())}else{Ok(props)}
}
struct Reader<'a>(&'a Props);
impl Reader<'_>{
    fn get(&self,k:&str)->&str{self.0.get(k).map_or("",|v|v.trim())}
    fn num(&self,k:&str,d:f64)->f64{
        self.get(k).parse::<f64>().ok().filter(|x|x.is_finite()).unwrap_or(d)
    }
    fn idx(&self,k:&str)->i32{self.num(k,0.) as i32}
    fn yes(&self,k:&str)->bool{self.get(k).eq_ignore_ascii_case("true")}
    fn color(&self,k:&str)->Option<String>{
        if let Ok(n)=self.get(&format!("{k} color sRGB")).parse::<i64>(){return Some(format!("#{:06x}",n&0xffffff))}
        let channel=|name:&str|self.get(&format!("{k} color {name}")).parse::<u8>().ok();
        Some(format!("#{:02x}{:02x}{:02x}",channel("RED")?,channel("GREEN")?,channel("BLUE")?))
    }
    fn wall(&self,profile:&mut Profile,name:&str){
        let n=|q:&str,d:f64|self.num(&format!("{q}{name}"),d);
        if !self.0.contains_key(&format!("W1{name}")){return}
        let a=n("W1",profile.wa);
        if self.yes(&format!("BUTTED{name}")){
            profile.wa=a;profile.wb=n("W3",profile.wb);
            profile.wall=n("W2",profile.wall);
            profile.la=n("L1",profile.la);profile.lb=n("L2",profile.lb);
            if self.yes(&format!("BUTT_SWITCH_ENDS{name}")){
                std::mem::swap(&mut profile.la,&mut profile.lb);std::mem::swap(&mut profile.wa,&mut profile.wb);
            }
        }else{profile.wall=a;profile.wa=a;profile.wb=a;profile.la=0.;profile.lb=0.;}
    }
    // Only straight seat/down connections have confirmed legacy datums.
    // Test the imported stations after the main tubes have their final bends.
    fn extra_members(&self,d:&mut Design,warnings:&mut Vec<String>)->Vec<(String,String)>{
        let mut hosts=vec![];
        let mut keys=self.0.keys().filter_map(|k|k.strip_prefix("EXTRATUBEDA")?.parse::<usize>().ok()).collect::<Vec<_>>();
        keys.sort_unstable();
        keys.dedup();
        if keys.len()>9{warnings.push("Additional tubes beyond the first nine were skipped. Check the original drawing.".into());}
        for i in keys.into_iter().take(9){
            let num=|key:&str|self.num(&format!("{key}{i}"),f64::NAN);
            let (a,b)=(num("EXTRATUBEENDA"),num("EXTRATUBEENDB"));
            let (da,db)=(num("EXTRATUBEDA"),num("EXTRATUBEDB"));
            let dia=num("Extra tube diameterTNDM");
            let name=format!("EXTRATUBETNDM{i}");
            let issue=|msg:&str|format!("Extra tube {} · {msg} Recreate the member in Frame → Extra tubes.",i.saturating_add(1));
            if !(a==1.&&b==0.||a==0.&&b==1.)||self.yes(&format!("EXTRATUBEISBENTTNDM{i}")){
                warnings.push(issue("Unknown connection or curved tube."));continue
            }
            if !d.g.down_present||!(1.0..=200.0).contains(&dia)||![da,db].iter().all(|v|(0.0..=10000.).contains(v)){
                warnings.push(issue("Missing tube, diameter or attachment station."));continue
            }
            let mut trial=d.clone();
            let id=if i==0&&a==1.{
                trial.g.brace=true;trial.g.brace_a=da;trial.g.brace_b=db;
                "brace"
            }else{
                let Some(&id)=crate::extra::IDS.get(trial.extra_tubes.len()) else{warnings.push(issue("Eight extra tubes are already present."));continue};
                let end=|code:f64,at:f64|crate::extra::Endpoint{tube:if code==1.{"st"}else{"dt"}.into(),at,from_b:false,angle:None};
                trial.extra_tubes.push(crate::extra::Tube{id:id.into(),a:end(a,da),b:end(b,db)});
                trial.tubes.insert(id.into(),crate::extra::default_profile(id));
                id
            };
            let t=trial.tubes.get_mut(id).unwrap();
            t.h=dia;t.w=dia;t.h2=dia;t.w2=dia;
            self.wall(t,&name);
            if !self.0.contains_key(&format!("W1{name}")){
                warnings.push(format!("{id} · Missing wall dimensions. Check the default tube profile before cutting."));
            }
            if solve(&trial).is_err(){
                warnings.push(issue("Attachment failed on the imported frame."));continue
            }
            *d=trial;
            hosts.push((id.into(),name));
        }
        hosts
    }
    fn bends(&self,prof:&mut Profile,prefix:&str,id:&str,chord:f64,warnings:&mut Vec<String>){
        prof.bends.clear();
        let key=|k:&str|format!("{prefix}{k}");
        if !self.yes(&key("ISBENT")){return;}
        let is_stay=prefix.contains("AUX");
        let sign=if prefix.ends_with("SSAUX"){-1.}else{1.};
        let feed=self.idx(&key("B_STYLE"))==1;
        prof.mode=if feed{"feed"}else if id=="st"{"seatOffset"}else{"points"}.into();
        let count=(self.idx(&key("BENDS"))+1).clamp(1,3);
        for i in 1..=count{
            let n=|base:&str,d:f64|self.num(&key(&format!("{base}{i}")),d);
            let r=n("Crad",115.);
            let straight=n("C_s",0.);
            let angle=sign*n("C_ang",0.);
            let ratio=self.idx(&key(&format!("{i}_MM_RATIO")))==1;
            let at=100.*if ratio{n("CXr",0.5)}else{n("CX",chord/2.)/chord.max(1.)};
            let offset=n("CY",0.)*sign;
            if !feed&&(at>=100.||at<=0.){warnings.push(format!("{id} · A bend position falls outside the tube. Check the corner station."))}
            prof.bends.push(Bend{die:String::new(),at:at.clamp(0.01,99.99),side:if is_stay{offset}else{0.},rise:if is_stay{0.}else{offset},
                straight:straight.max(0.),angle:angle.clamp(-165.,165.),roll:0.,radius:r.max(0.)});
        }
        if !feed {
            if prof.bends.windows(2).any(|v|v[0].at<v[1].at){
                warnings.push(format!("{id} · Corner order was reversed in the legacy file. Check the bend sequence before use."));
            }
            prof.bends.sort_by(|a,b|a.at.total_cmp(&b.at));
        }
    }
    fn profile(&self,t:&mut Profile,id:&str,name:&str){
        let n=|k:&str,d:f64|self.num(&format!("{name} {k}"),d);
        let kind=n("type",1.) as i32;
        let basic=n("diameter",t.h);
        t.h=basic;t.h2=basic;t.w=basic;t.w2=basic;
        let variable=match id{"tt"=>kind!=0,"st"|"dt"=>kind>=2,_=>false};
        if variable{
            t.h=n("rear diameter",basic); t.h2=n("front diameter",basic);
            t.w=if kind>2||id=="tt"&&kind>1{n("rear dia2",t.h)}else{t.h};
            t.w2=if kind>2||id=="tt"&&kind>1{n("front dia2",t.h2)}else{t.h2};
        }
        if kind==0&&id!="tt"{t.h=if id=="st"{n("chord length textfield",basic)}else{n("aero diameter",basic)};t.h2=t.h;}
    }
    fn stay(&self,t:&mut Profile,id:&str,ns:&str){
        let n=|k:&str,d:f64|self.num(&format!("{ns}{k}"),self.num(k,d));
        if id=="cs"{
            t.h=n("Chain stay back diameter",15.);
            t.w=n("CHAINSTAY_HR",t.h);
            t.h2=n("Chain stay vertical diameter",23.);
            t.w2=n("Chain stay horizontal diameter",16.);
            t.taper=n("Chain stay taper",200.);
        }else{
            t.h=n("Seat stay bottom diameter",13.);
            t.w=n("SEATSTAY_HR",t.h);
            t.h2=n("SEATSTAY_VF",16.);
            t.w2=n("SEATSTAY_HF",t.h2);
            t.taper=n("SEATSTAYTAPERLENGTH",200.);
        }
    }
}
#[derive(Serialize,Debug)]
pub struct Imported{
    pub design:Design,pub version:String,pub warnings:Vec<String>,pub style:Value,pub hardware:Value,
}
pub fn read(input:&str,base:Option<Design>)->Result<Imported,String>{
    let p=properties(input)?;
    let src=Reader(&p);
    let n=|k:&str,d:f64|src.num(k,d);
    let full=p.contains_key("FCD textfield")&&p.contains_key("Head angle");
    let mut design=if full{Design::default()}else{base.ok_or("This is a component, not a complete frame. Use Apply part in the component library.")?};
    let mut warnings=vec![];
    let mut style=serde_json::Map::new();
    let g=&mut design.g;
    let t=&mut design.tubes;
    let version=n("Version",24.5);
    if full{
        if version<15.{warnings.push("This file predates version 15. Check tube sections and the fork datum.".into());}
        if version>24.5 {warnings.push("This drawing uses a newer file format. Check its controlling dimensions.".into())}
        g.head_angle=n("Head angle",g.head_angle);g.seat_angle=n("Seat angle",g.seat_angle);
        let mut m=src.idx("Top tube front center measure style");
        if version<20.7&&m>=2{m+=1;}
        let drive=n("FCD textfield",g.reach);
        g.front_mode=match m{
            0=>{g.top_length=drive;g.top_angle=n("Top tube angle textfield",0.);"top"},
            1=>{g.front_center=drive;"front"},
            2=>{g.front_x=drive;"horizontal"},
            3=>{g.bar_x=drive;g.bar_y=n("Handlebar Y textfield",600.);"bar"},
            5=>{g.compartment=drive;g.bar_distance=n("BB to handlebar direct",790.);"triangle"},
            6=>{g.hand_distance=drive;g.hand_angle=n("BB to hands angle",45.);g.grip_x=49.327;g.grip_y=11.319;"hands"},
            _=>{g.reach=drive;g.stack=n("Stack",565.);"stack"}
        }.into();
        g.head_length=n("Head tube length textfield",135.);
        let bb=n("BB textfield",70.);
        g.bb_mode=match src.idx("BB measure style"){1=>{g.bb_height=bb;"height"},2=>{g.pedal_height=bb;"pedal"},_=>{g.drop=bb;"drop"}}.into();
        g.seat_mode=if src.idx("ST measure style")==0{"cc"}else{"ct"}.into();
        g.seat_length=n("Seat tube length",g.seat_length);
        g.seat_offset=n("OFFSET_AT_BB st",0.);g.down_offset=n("OFFSET_AT_BB dt",0.);
        let edge=src.yes("Display SEATTUBEEXTENSION");
        g.ext_mode=if edge{"edge"}else{"center"}.into();
        let ext=|key:&str,f:f64|n(&format!("{key} extension{}",if edge{""}else{"2"}),f);
        g.seat_ext=ext("Seat tube",if edge{25.}else{40.});
        g.upper_ext=ext("Head tube upper",if edge{10.}else{27.});
        g.lower_ext=ext("Head tube lower",if edge{12.}else{40.});
        let rear=n("CS textfield",425.);
        g.rear_mode=match src.idx("CS measure style"){
            1=>{g.wheel_gap=rear;"gap"},
            2=>{g.axle_to_seat=rear;g.chainstay=n("PVDtf",425.);"axle"},
            _=>{g.chainstay=rear;"length"}
        }.into();
        g.bb_width=n("BB length",68.);
        g.bb_present=n("BB diameter",40.)>0.;
        g.top_present=src.get("TT is displayed")!="false";
        g.down_present=src.get("DT is displayed")!="false";
        g.standover_mode="edges".into();
        let bb=t.get_mut("bb").unwrap();
        bb.h=if g.bb_present{n("BB diameter",40.)}else{40.};bb.h2=bb.h;bb.w=bb.h;bb.w2=bb.h;
        for (id,name) in [("tt","Top tube"),("dt","Down tube"),("st","Seat tube")]{
            src.profile(t.get_mut(id).unwrap(),id,name)
        }
        let material=match src.get("MATERIAL"){"TITANIUM"=>"Titanium","ALUMINUM"|"ALUMINIUM"=>"Aluminium","CARBON"=>"Carbon","STAINLESS"=>"Stainless",_=>"Steel"};
        for prof in t.values_mut(){prof.material=material.into();}
        g.cs_shift=n("CHAINSTAYOFFSET",0.);
        g.cs_root=g.bb_width/2.-n("Chain stay position on BB",15.);
        g.ss_root=n("SSTopZOFFSET",9.);
        let attach=src.idx("Seat stay mount location");
        g.ss_mount=match attach{2=>"topTube",5=>"joint",_=>"top"}.into();
        g.ss_drop=n(&format!("Seat stay junction{attach}"),45.);
        g.yoke=src.idx("Chain stay trad wish yoke")==2;
        g.yoke_ds=false;
        g.yoke_follow_bb=g.yoke&&matches!(src.get("Yoke type"),"STRATO_MTB"|"STRATO_GRAVEL");
        if g.yoke_follow_bb{g.yoke_reference_od=crate::rear_parts::bb_offset::STRATO_OD;}
        g.yoke_offset=if g.yoke{n("yoke to BB",0.)}else{0.};
        g.yoke_length=n("CHAINSTAY_X",110.)+g.yoke_offset;
        g.yoke_width=n("CHAINSTAY_Z",48.);
        if g.yoke&&src.yes("CHAINSTAYASYMMETRIC")&&p.contains_key("nCHAINSTAY_X"){
            g.left_yoke_offset=n("nyoke to BB",g.yoke_offset);
            g.left_yoke_length=n("nCHAINSTAY_X",g.yoke_length-g.yoke_offset)+g.left_yoke_offset;
            g.left_yoke_width=n("nCHAINSTAY_Z",g.yoke_width);
            g.yoke_split=g.left_yoke_length!=g.yoke_length||g.left_yoke_width!=g.yoke_width||g.left_yoke_offset!=g.yoke_offset;
        }
        if src.idx("Chain stay trad wish yoke")==1 || src.yes("Seat stay wishbone"){warnings.push("A wishbone assembly is shown as two separate stays.".into())}
        g.asymmetric=src.yes("CHAINSTAYASYMMETRIC") || src.idx("SEATSTAYSYMMETRY")==0&&p.contains_key("SEATSTAYSYMMETRY");
        for id in ["cs","ss"]{
            let mut prof=t[id].clone();
            src.stay(&mut prof,id,"");prof.bends.clear();
            t.insert(id.into(),prof.clone());
            if g.asymmetric{src.stay(&mut prof,id,"n");t.insert(format!("{id}L"),prof);}
        }
        g.enable_c_s_bridge=src.yes("CHAINSTAYbrdgCheck");g.enable_s_s_bridge=src.yes("SEATSTAYbrdgCheck");
        let configure=|name:&str,od:f64,at:f64,tube:&mut Profile|{
            let dia=n(&format!("{name}brdgdia1"),od);
            tube.h=dia;tube.w=dia;tube.h2=dia;tube.w2=dia;
            let drilled=src.yes(&format!("{name}holeCheck"));
            let setting=if drilled{"brdgholeshift"}else{"brdgshift"};
            let mode=if drilled{"hole"}else{"axle"};
            (n(&format!("{name}{setting}"),at),mode.into(),drilled,n("Bridge_hole_dia",6.))
        };
        (g.bridge_c_s,g.bridge_c_s_mode,g.bridge_c_s_hole,g.bridge_c_s_drill)=configure("CHAINSTAY",18.,350.,t.get_mut("cbr").unwrap());
        (g.bridge_s_s,g.bridge_s_s_mode,g.bridge_s_s_hole,g.bridge_s_s_drill)=configure("SEATSTAY",16.,385.,t.get_mut("sbr").unwrap());
        for (name,enabled) in [("CHAINSTAY",g.enable_c_s_bridge),("SEATSTAY",g.enable_s_s_bridge)]{
            if enabled&&(src.yes(&format!("{name}brdgvari"))||n(&format!("{name}brdgoffset"),0.).abs()>0.001){
                warnings.push(format!("{name} bridge · using centered round stock. Check the shaped profile or offset before cutting."));
            }
        }
        if g.yoke {warnings.push("Yoke coordinates include the front offset F. Check the joint type, depth and angle in Stays → Joints → Hardware fit.".into());}
        g.seat_slot=n("ST_slot_depth",35.);g.slot_dia=n("ST_slot_hole_dia",4.);
        g.bottle_dt=false;g.bottle_st=false;
        g.saddle_height=n("Saddle height",g.saddle_height);
        g.st_first=!src.yes("ST_IS_MITERED_TO_DT");
        for (id,name) in [("tt","TOPTUBE"),("dt","DOWNTUBE"),("st","SEATTUBE"),("cs","CSSIDE"),("ss","SSSIDE")] {
            src.wall(t.get_mut(id).unwrap(),name);
        }
        if src.idx("SADDLEPOSITIONMEASURESTYLE")!=0{
            g.saddle_mode="xy".into();g.saddle_x= -g.saddle_height.abs();g.saddle_y=n("SaddleYfromBB",710.);
            warnings.push("Check imported saddle or clamp coordinates against the original.".into());
        }
    }
    if p.contains_key("Head tube diameter"){
        g.headset="Custom".into();
        let ht=t.get_mut("ht").unwrap();let style=src.idx("Head tube type");
        ht.h=n("Head tube diameter",45.);ht.h2=if style==2{n("Head tube D",ht.h)}else{ht.h};
        ht.w=ht.h;ht.w2=ht.h2;
        g.head_profile=if style==2{"butted"}else{"taper"}.into();
        g.head_waist=n("Head tube d",42.);g.head_flat=n("Head tube A",5.);g.head_transition=n("Head tube B",20.);
    }
    if p.contains_key("Dropout spacing")||p.contains_key("Dropout joint 0"){
        g.hub_width=n("Dropout spacing",g.hub_width);
        let swing=n("Dropout joint 20",0.);
        let slider=matches!(src.get("StaticDropout"),"STRATO_DSO-22"|"DS0001")&&src.idx("DropoutParamOrStatic")==1;
        let shift=if slider{22.28}else{0.};
        g.slider_offset=0.;
        if slider{
            let strato=src.get("StaticDropout")=="STRATO_DSO-22";
            g.slider_model=if strato{"dso22"}else{"ds0001"}.into();
            g.slider_axis=swing;
            g.slider_position=n("Dropout ADJ",0.);
            g.slider_travel=if strato{20.}else{20.3};
            g.slider_lift=shift;
        }else{
            g.slider_model="fixed".into();
            g.slider_position=0.;
            g.slider_lift=0.;
            g.slider_axis=0.;
        }
        let mount=|i:i32| {
            let k=|num|n(&format!("Dropout joint {}",i+num),0.);
            let p=rotate(xy(k(0)+n("Dropout ADJ",0.),k(1)+shift),Z,swing.to_radians());
            (p.x,p.y,-k(2))
        };
        (g.cs_end_x,g.cs_end_y,g.cs_inset)=mount(0);
        (g.ss_end_x,g.ss_end_y,g.ss_inset)=mount(3);
        (g.left_cs_x,g.left_cs_y,g.left_cs_inset)=mount(if p.contains_key("Dropout joint 21"){21}else{0});
        (g.left_ss_x,g.left_ss_y,g.left_ss_inset)=mount(if p.contains_key("Dropout joint 24"){24}else{3});
        g.dropout_type=if slider{"slider"}else if !full||src.get("DropoutParamOrStatic")=="0"&&matches!(src.get("DROPOUT STYLE"),"SOCKET_STYLE_DROPOUT"|"HOODED_DROPOUT"){
            match src.get("DROPOUT STYLE"){"SOCKET_STYLE_DROPOUT"=>"socket","HOODED_DROPOUT"=>"hooded",_=>if n("Dropout joint 9",0.)==180.{"track"}else{"plate"}}
        }else if g.hub_width>=142.{"thru"}else{"qr"}.into();
    }
    if p.contains_key("Fork type"){
        let f=src.idx("Fork type");
        let sus=f==1&&src.get("SUSPENSION")!="false";
        g.fork_max_diameter=0.;g.fork_max_width=0.;g.fork_hub=0.;g.fork_min_brake=0.;g.fork_max_brake=0.;
        g.fork_type=if sus{"suspension"}else{"rigid"}.into();
        g.fork_mode=if n(&format!("ForkLengthMeasurement{f}"),1.)==1.{"axial"}else{"direct"}.into();
        g.fork_length=n(&format!("FORK{f}L"),g.fork_length);
        g.rake=n(&format!("FORK{f}R"),g.rake);
        g.sag=if sus{n("Fork sag",0.)}else{0.};
        g.travel=if sus{n("Fork travel",100.)}else{0.};
        g.crown_depth=if sus{15.}else{20.};
    }
    macro_rules! read_num{($($field:ident => $key:expr),+ $(,)?)=>{$(g.$field=n($key,g.$field);)+}}
    read_num!(lower_stack=>"Lower stack height",upper_stack=>"Upper stack height",spacers=>"Headset spacers",
        rear_bsd=>"BSD rear",rear_dia=>"Wheel diameter rear",rear_tire=>"Wheel width rear",rear_rim=>"Rim depth rear",
        front_bsd=>"BSD front",front_dia=>"Wheel diameter front",front_tire=>"Wheel width front",front_rim=>"Rim depth front",
        front_rotor=>"FRONTROTORDIA",rear_rotor=>"REARROTORDIA",stem=>"Stem length",stem_angle=>"Stem angle",collar=>"Collar height",collar_dia=>"Collar diameter",
        bar_reach=>"Road bar reach",bar_drop=>"Road bar drop",bar_width=>"Handlebar width",bar_angle=>"Handlebar angle",
        post_dia=>"Seatpost diameter",post_setback=>"Seatpost setback",post_length=>"Seatpost LENGTH",
        saddle_length=>"Saddle length",saddle_tilt=>"Saddle angle",saddle_depth=>"Saddle thickness",crank=>"Crank length",q_factor=>"Crank Q factor",
        ring=>"Teeth on chainring 0",small_cog=>"Teeth on cog 0");
    read_num!(front_erd=>"ERD front",rear_erd=>"ERD rear",front_cross=>"CROSS_PATTERN front",rear_cross=>"CROSS_PATTERN rear",
        front_fd=>"FLANGEDIST_DS front",front_fn=>"FLANGEDIST_ND front",rear_fd=>"FLANGEDIST_DS rear",rear_fn=>"FLANGEDIST_ND rear",
        front_pd=>"SPOKE_CIRC_DIA front",front_pn=>"SPOKE_CIRC_DIA2 front",rear_pd=>"SPOKE_CIRC_DIA rear",rear_pn=>"SPOKE_CIRC_DIA2 rear",
        crank_thick=>"Crank thickness",ring_thick=>"CHNG_THICK",ring_spacing=>"CHNG_SPACING",crank_angle=>"Crank angle",
        front_rotor_bolts=>"FRONTROTORBOLTS",rear_rotor_bolts=>"REARROTORBOLTS",bottle_boss=>"Waterbottle boss spacing",
        bottle_dt_pos=>"bottle DOWNTUBE0 X",bottle_st_pos=>"bottle SEATTUBE0 X",pedal_width=>"PEDAL_LENGTH");
    if p.contains_key("Saddle P")&&p.contains_key("Saddle thickness"){
        g.saddle_rails=true;g.saddle_limits=false;g.saddle_min_slide=0.;g.saddle_max_slide=0.;
        g.saddle_rail_x=n("Saddle P",0.);
        g.saddle_rail_angle=n("Saddle ANGLE_SYMB",0.);
        g.saddle_ref_x=n("SADDLE_REF_POINTX",0.);
        g.saddle_ref_y=n("SADDLE_REF_POINTY",0.);
        g.saddle_shift=n("SEATRAILSHIFT",0.);
        if n("Saddle P2",0.)!=0.||n("Saddle Q2",0.)!=0.{
            warnings.push("Check the alternate saddle rail reference against the original.".into());
        }
    }
    if p.contains_key("Seatpost diameter"){
        // The dropper flag is independent of the post style and name.
        // The lower section ends at the top of the stationary body.
        g.post_shim=0.;
        if src.yes("DROPPER"){
            g.post_type="dropper".into();
            g.post_travel=n("Seatpost TRAVEL",0.);
            let lower=n("Seatpost LEN2",0.);
            let stack=g.post_length-lower-g.post_travel;
            if lower>0.&&stack>=0.{g.post_stack=stack}
            else{warnings.push("Dropper body and travel do not give a usable stack. Measure rail to collar and verify the travel.".into())}
            let label=src.get("Seatpost type");
            let mut mismatch=false;
            if let Some((pre,_))=label.rsplit_once("mm"){
                if let Some(v)=pre.split_whitespace().last().and_then(|last|last.parse::<f64>().ok()){
                    if (v-g.post_travel).abs()>0.01{mismatch=true}
                }
            }
            if mismatch||label.to_lowercase().contains("generic post"){
                warnings.push(format!("Dropper · Saved label “{}” differs from its setup. Kept {} mm travel and {} mm length. Verify against the post.",label.chars().take(100).collect::<String>(),g.post_travel,g.post_length));
            }
            if n("DROPPERSHIFT",0.)!=0.{warnings.push("Dropper imported at full extension. Check the original lowered position.".into())}
        }else{g.post_type="rigid".into();g.post_travel=0.;}
    }
    if p.contains_key("Pedal thickness"){g.pedal_stack=n("Pedal thickness",28.)/2.;}
    if p.contains_key("Front dropout spacing"){g.front_hub=n("Front dropout spacing",100.);}
    if p.contains_key("Dropout spacing"){
        g.rear_axle=if g.hub_width>=142.{12.}else{10.};
        if full&&g.hub_width>=148.{g.front_hub=110.;g.front_axle=15.;}
    }
    if full{
        g.bb_standard="Check shell".into();
        g.rear_rack=src.yes("Rack include");g.front_rack=src.yes("FRONTRack include");
    }
    if p.contains_key("CRANK_SPIDER"){
        g.crank_bolts=n("CRANK_SPIDER",4.);
        g.crank_bcd=n("SPIDER_DIAMETER",0.);
        g.crank_mount=if g.crank_bolts==0.{"Direct mount".into()}else{format!("{}-arm spider",g.crank_bolts)};
    }
    if p.contains_key("CRANK_SPIDER")||p.contains_key("CHNG_CRNK_CLEAR"){
        // CHNG_CRNK_CLEAR is from arm inside face to outer ring CENTER.
        // The set chainline is midway between first and last ring planes.
        let steps=src.idx("Number of chainrings").clamp(0,2) as f64;
        let outer=g.q_factor/2.-g.crank_thick-n("CHNG_CRNK_CLEAR",5.);
        g.chainline_mid=steps>0.;
        g.chain_line=outer-steps*g.ring_spacing*0.5;
        g.legacy_ring_profile=true;
        // A hidden part still has dimensions. Keep it as a reference in
        // the clearance checks until a builder confirms or replaces it.
        g.reference_crank=full&&src.get("Display CRANKS")=="false"&&g.bb_present;
        g.ring_dia=0.;g.inner_ring_dia=0.;g.third_ring_dia=0.;
    }
    if p.contains_key("RIM_STYLE front"){
        let pattern=|v:&str|match src.get(v){"TRISPOKE"=>"composite","DISC"=>"disc",_=>"spokes"}.to_owned();
        g.front_pattern=pattern("RIM_STYLE front");g.rear_pattern=pattern("RIM_STYLE rear");
    }
    if p.contains_key("Handlebar style"){
        g.bar_method="direct".into();g.bar_stock=g.bar_width;g.bar_min_width=0.;g.bar_clamp_max=0.;
        g.bar_style=match src.idx("Handlebar style"){0=>"drop",2=>"bmx",_=>"flat"}.into();
        if g.bar_style!="drop"{g.bar_rise=n("Mountain bar rise",10.);g.bar_sweep=n("Mountain bar sweep",-9.).abs();g.bar_reach=0.5*g.bar_width*sin(g.bar_sweep);g.bar_angle=0.;g.hand_position="tops".into();}
    }
    if p.contains_key("Number of chainrings"){g.ring3=if src.idx("Number of chainrings")>1{n("Teeth on chainring 2",0.)}else{0.};g.ring2=if src.idx("Number of chainrings")>0{n("Teeth on chainring 1",0.)}else{0.};}
    if p.contains_key("Number of cogs"){
        g.derailleur="Conventional".into();g.mech_model.clear();g.shift_control="unknown".into();g.freehub="Check driver".into();
        let gears=src.idx("Number of cogs").clamp(0,15);
        g.gear_count=(gears+1) as f64;
        g.cassette=(0..=gears).map(|i|n(&format!("Teeth on cog {i}"),g.small_cog).to_string()).collect::<Vec<_>>().join(",");
        g.big_cog=n(&format!("Teeth on cog {gears}"),g.small_cog).max(g.small_cog);
        g.sprocket=n(&format!("Teeth on cog {}",gears/2),g.small_cog).max(5.);
        g.drive=if gears>0{"derailleur"}else{"single"}.into();
    }
    if p.contains_key("BELTorCHAIN")||p.contains_key("Number of cogs"){
        let belt=p.contains_key("BELTorCHAIN")&&src.idx("BELTorCHAIN")==0;
        g.chain_pitch=if belt{n("BELT_PITCH",11.)}else{12.7};
        g.drive_width=if belt{n("BELT_WIDTH",11.)}else{n("CHAIN_WIDTH",6.6)};
        if belt{
            g.drive="belt".into();g.derailleur="None".into();g.shift_control="none".into();g.freehub="Belt".into();
            if g.gear_count!=1.||g.ring2>0.{
                warnings.push("Belt drive with more than one sprocket position. Confirm the drive layout and pitch.".into());
            }
            if g.ring_thick<g.drive_width{
                warnings.push(format!("The saved belt is {:.1} mm wide and the front sprocket is {:.1} mm. Verify the actual belt and flange clearance.",g.drive_width,g.ring_thick));
            }
        }else if g.drive=="single"{g.derailleur="None".into();g.shift_control="none".into();}
    }
    if p.contains_key("SPOKES front"){
        let count=|k:&str|[12.,14.,16.,18.,20.,24.,28.,32.,36.,40.,48.][src.idx(k).clamp(0,10) as usize];
        g.front_spokes=count("SPOKES front");g.rear_spokes=count("SPOKES rear");
    }
    if full&&p.contains_key("FRONTROTOR_INCLUDE"){g.brakes=if src.yes("FRONTROTOR_INCLUDE"){"disc"}else{"rim"}.into();}
    for (k,key) in [("FIRST","frame"),("SECOND","accent"),("FORK","fork"),("TIRES","tire"),("SIDEWALLS","sidewall"),("RIMS","rim"),("TEXTDOWNTUBE1","ink"),("SADDLE","saddle"),("SPOKES","spoke"),("SEATPOST","post"),("HANDLEBAR","bar"),("HANDLEBAR_TAPE","tape")]{
        if let Some(hex)=src.color(k){style.insert(key.into(),Value::String(hex));}
    }
    if p.contains_key("DECAL_DOWNTUBE1"){
        let word=src.get("DECAL_LOGODOWNTUBE1");
        style.insert("wordmark".into(),json!(if src.yes("DECAL_DOWNTUBE1"){word.chars().take(40).collect::<String>()}else{String::new()}));
    }
    if full{
        let st_chord=g.seat_length+if g.seat_mode=="cc"{g.seat_ext}else{0.};
        src.bends(t.get_mut("st").unwrap(),"SEATTUBE","st",st_chord,&mut warnings);
        if let Ok(s)=solve(&design){
            for (id,prefix,ns) in [("tt","TOPTUBE",""),("dt","DOWNTUBE",""),("cs","CSAUX",""),("ss","SSAUX",""),("csL","nCSAUX","n"),("ssL","nSSAUX","n")]{
                if !ns.is_empty()&&!design.g.asymmetric{continue;}
                let prof=design.tubes.get_mut(id).unwrap();
                src.bends(prof,prefix,id,s.tubes[id].chord,&mut warnings);
                if id.starts_with("cs")||id.starts_with("ss"){
                    let side=if id.starts_with("cs"){"CSSIDE"}else{"SSSIDE"};
                    let pfx=format!("{ns}{side}");
                    if src.yes(&format!("{pfx}ISBENT")){
                        if prof.bends.is_empty(){
                            src.bends(prof,&pfx,id,s.tubes[id].chord,&mut warnings);
                            if prof.mode=="feed"{for b in &mut prof.bends{b.roll= -90.;}}
                        }else{warnings.push(format!("{id} · Both projections have bends. The auxiliary plane was retained. Check rise separately."));}
                    }
                }
            }
        }else{warnings.push("Resolve the primary dimensions before checking imported bends.".into())}
    }
    if full{
        for (id,prefix) in [("cs","CSAUX"),("csL","nCSAUX")]{
            for i in 0..64{
                let key=|k:&str|format!("carve {prefix}{i} {k}");
                if !p.contains_key(&key("X")){continue}
                if design.reliefs.len()>=32{
                    warnings.push("Check the stay cutouts. The first 32 were retained.".into());break
                }
                let outside=src.yes(&key("flip"));
                let depth=n(&key("Y"),4.);
                let size=n(&key("D"),70.);
                let offset=n(&key("X"),0.);
                if !(0.01..=100.).contains(&depth)||!(0.01..=4000.).contains(&size)||!(0.0..=10000.).contains(&offset){
                    warnings.push(format!("{id} · Check cutout {} in the original file. Its dimensions could not be imported.",i+1));continue
                }
                design.reliefs.push(crate::relief::Relief{
                    tube:id.into(),enabled:!p.contains_key(&key("show"))||src.yes(&key("show")),
                    outside,from_b:outside,width_mode:src.idx(&key("WorD"))==1,size,depth,offset,
                });
            }
        }
    }
    let mut hardware=json!({"sourcePost":src.get("Seatpost type"),"dropout":src.get("StaticDropout"),"yoke":src.get("Yoke type"),"count":p.len()});
    // Parametric dropout controls can also be present but inactive on
    // a static drawing. Keep the actual centers and offer measured data
    // as a starting point, never invent an ID or infer a hood radius.
    if src.idx("DropoutParamOrStatic")==0&&src.get("DROPOUT STYLE")=="SOCKET_STYLE_DROPOUT"{
        hardware["socket"]=json!({"depth":n("Dropout joint 12",0.).clamp(0.,300.),"wall":n("Dropout joint 13",0.).clamp(0.,100.)});
        if full{warnings.push("Socket dropout. Stays → Joints → Hardware fit offers the imported depth and wall. Check the bore and end reference before using the length.".into());}
    }
    if full{
        let visible=!p.contains_key("Display CABLE_GUIDES")||src.yes("Display CABLE_GUIDES");
        for (tube,word) in [("dt","DOWNTUBE"),("st","SEATTUBE"),("tt","TOPTUBE"),("cs","dCSSIDE"),("csL","nCSSIDE"),("ss","dSSSIDE"),("ssL","nSSSIDE")]{
            for i in 0..64{
                let key=|s:&str|format!("CblGuide {word}{i} {s}");
                if !p.contains_key(&key("X")){continue}
                if design.routes.len()>=64{warnings.push("Cable positions exceed the 64-fitting limit.".into());break}
                let kind=src.idx(&key("STYLE"));
                let slot=kind==1;
                let offset=n(&key("X"),0.);
                let l=n(&key(if slot{"L2"}else{"L"}),if slot{20.}else{12.});
                let w=n(&key(if slot{"D2"}else{"D"}),9.);
                let valid=(0..=1).contains(&kind)&&(1.0..=160.).contains(&l)&&(1.0..=100.).contains(&w)&&(0.0..=10000.).contains(&offset);
                if !valid{warnings.push(format!("{tube} · Review disabled cable fitting {}.",i+1))}
                design.routes.push(crate::routes::Fitting{
                    tube:tube.into(),kind:if slot{"port"}else{"guide"}.into(),service:"other".into(),
                    enabled:valid&&visible&&src.yes(&key("show")),from_b:src.yes(&key("SWCH")),offset:offset.clamp(0.,10000.),
                    side:true,clock:(90.-n(&key("THETA"),0.)).rem_euclid(360.),length:l.clamp(1.,160.),width:w.clamp(1.,100.),flush:false,order:None
                });
            }
        }
        if !design.routes.is_empty(){warnings.push("Check fittings in Components → Cable guides. Imported side distances, guide envelopes and port centers require verification before marking.".into());}
        // Hidden placements remain available to the builder. They must
        // not impose a post stop or put holes on the job sheet.
        let visible=src.yes("Display WATERBOTTLES");
        let extras=src.extra_members(&mut design,&mut warnings);
        for (tube,word) in [("dt","DOWNTUBE"),("st","SEATTUBE"),("tt","TOPTUBE")].into_iter()
            .chain(extras.iter().map(|(id,word)|(id.as_str(),word.as_str()))){
            for i in 0..24{
                let prefix=format!("bottle {word}{i} ");
                let key=|q:&str|format!("{prefix}{q}");
                if !p.contains_key(&key("X")){continue}
                if design.mounts.len()>=24{warnings.push("Some bottle positions exceed the 24 row limit.".into());break}
                let flip=src.idx(&key("flip"));
                let reverse=matches!(flip,3..=5);
                let offset=n(&key("X"),200.);
                // Six states: top, side, underside with either cap direction.
                // Do not put a side-mounted row on a different drilling face.
                if matches!(flip,1|4) {
                    warnings.push(format!("{tube} · Recreate side-mount row {} with a measured boss clock in Fittings.",i+1));
                    continue
                }
                let valid=(0.0..=10000.0).contains(&offset)&&(0..=5).contains(&flip);
                let from_b=src.yes(&format!("BOTTLE_SWITCH_ENDS{word}{i}"));
                let size=src.idx(&key("SIZE"));
                let rack=src.idx(&key("CAGE"));
                let count=if rack==2{3}else{2};
                if count==3{warnings.push(format!("{tube} · Check three-bolt cage datum, spacing and bottle base in Cargo."));}
                let enabled=valid&&visible&&src.yes(&key("show"));
                if !valid||from_b||reverse{warnings.push(format!("{tube} · Check boss reference and direction for row {}.",i+1));}
                design.mounts.push(crate::mounts::Mount{
                    tube:tube.into(),enabled,from_b,count,below:matches!(flip,2|5),reverse,offset:offset.clamp(0.,10000.),
                    diameter:n("BOSS_D",9.).clamp(1.,100.),height:n("BOSS_T",2.).clamp(0.,100.),
                    pitch:design.g.bottle_boss.clamp(1.,1000.),length:n(&key("WBL"),201.).clamp(1.,2000.),
                    width:n(&key("WBD"),73.5).clamp(1.,500.),lift:n(&key("WBY"),14.).clamp(0.,500.),
                    base:n(&key("WBX"),15.).clamp(-500.,1000.),cargo:size!=6,..Default::default()
                });
            }
        }
    }
    if full {
        crate::rear_parts::sidewinder::from_drawing(&mut design, &mut hardware, src.yes("SingleYokeX2"), &mut warnings);
    }
    Ok(Imported{design,version:src.get("Version").into(),warnings,style:Value::Object(style),hardware})
}

