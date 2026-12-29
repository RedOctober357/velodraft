use std::collections::BTreeMap;
use crate::math::*;
use serde::{Serialize,Deserialize};

fn default_fork_arch()->String { "auto".into() }

#[derive(Debug,Clone,Deserialize,Serialize)]
pub struct Design {
    // Copied from the hardware choice for standalone solve and export requests.
    #[serde(default,rename="yokeModel",skip_serializing_if="Option::is_none")] pub yoke_model:Option<String>,
    #[serde(default,rename="forkBuild",skip_serializing_if="Option::is_none")] pub fork_build:Option<crate::fork::Fork>,
    #[serde(default,skip_serializing_if="Option::is_none")] pub linkage:Option<crate::linkage::Assembly>,
    #[serde(default,rename="stayJoints",skip_serializing_if="Vec::is_empty")] pub stay_joints:Vec<crate::connections::Joint>,
    pub g: Geometry,
    #[serde(default,skip_serializing_if="crate::weights::Loadout::packed")] pub loadout:crate::weights::Loadout,
    #[serde(default,skip_serializing_if="BTreeMap::is_empty")] pub weights:BTreeMap<String,f64>,
    #[serde(default,skip_serializing_if="Vec::is_empty")] pub hoods:Vec<crate::hood::Hood>,
    #[serde(default,skip_serializing_if="BTreeMap::is_empty")] pub cables:BTreeMap<String,crate::routes::Cable>,
    #[serde(default)] pub routes:Vec<crate::routes::Fitting>,
    #[serde(default,skip_serializing_if="Vec::is_empty")] pub reliefs:Vec<crate::relief::Relief>,
    #[serde(default)] pub mounts:Vec<crate::mounts::Mount>,
    #[serde(default,skip_serializing_if="Vec::is_empty")] pub bags:Vec<crate::bags::Bag>,
    #[serde(default,rename="extraTubes",skip_serializing_if="Vec::is_empty")] pub extra_tubes:Vec<crate::extra::Tube>,
    pub tubes:BTreeMap<String,Profile>,
}
fn default_footrest_length()->f64{78.}
fn default_footrest_depth()->f64{12.}
fn default_saddle_width()->f64{142.}
fn default_saddle_shape()->String{"trail".into()}
#[derive(Debug,Clone,Deserialize,Serialize)]
#[serde(rename_all="camelCase")]
pub struct Geometry {
    pub slider_model: String,
    pub slider_axis: f64,
    pub slider_travel: f64,
    pub slider_position: f64,
    #[serde(default)] pub slider_offset: f64,
    pub slider_lift: f64,
    pub chainline_mid: bool,
    #[serde(default)] pub legacy_ring_profile: bool,
    #[serde(default)] pub reference_crank: bool,
    pub ring_dia: f64,
    pub inner_ring_dia: f64,
    pub third_ring_dia: f64,
    #[serde(default="flat_arm")] pub arm_mode:String,
    #[serde(default)] pub arm_left:Vec<[f64;2]>,
    #[serde(default)] pub arm_right:Vec<[f64;2]>,
    #[serde(default)] pub arm_boot:f64,
    #[serde(default="boot_span")] pub arm_boot_span:f64,
    #[serde(default)] pub arm_guard:bool,
    pub crank_check_start: f64,
    pub crank_check_end: f64,
    pub hip_setback: f64,
    pub hip_rise: f64,
    pub wrist_back: f64,
    pub wrist_rise: f64,
    pub ankle_from_heel: f64,
    pub ankle_above: f64,
    pub fit_width: bool,
    pub front_rim_offset: f64,
    pub rear_rim_offset: f64,
    pub front_cross_nd: f64,
    pub rear_cross_nd: f64,
    pub front_spoke_adjust: f64,
    pub rear_spoke_adjust: f64,
    pub seat_bore: f64,
    pub frame_minimum: f64,
    pub bar_method: String,
    pub bar_stock: f64,
    pub bar_min_width: f64,
    pub bar_straight: f64,
    pub bar_clamp_max: f64,
    pub stem_clamp: f64,
    pub stem_face: f64,
    pub hanger: String,
    pub non_drive_face: f64,
    pub axle_thread: f64,
    pub freehub: String,
    pub derailleur: String,
    #[serde(default="unspecified_control")] pub shift_control:String,
    #[serde(default)] pub mech_model:String,
    pub ring_offset: f64,
    pub front_rotor_mount: String,
    pub rear_rotor_mount: String,
    pub rotor_thick: f64,
    pub front_native_rotor: f64,
    pub rear_native_rotor: f64,
    pub post_type: String,
    pub post_travel: f64,
    pub post_stack: f64,
    pub post_minimum: f64,
    pub post_clear_depth: f64,
    pub post_allowance: f64,
    pub post_shim: f64,
    pub seat_collar_lip: f64,
    pub headset: String,
    pub upper_bore: f64,
    pub lower_bore: f64,
    pub crown_race: f64,
    #[serde(default)] pub fork_model: String,
    #[serde(default)] pub fork_trim: String,
    #[serde(default="default_fork_arch")] pub fork_arch: String,
    #[serde(default)] pub fork_bsd: f64,
    #[serde(default)] pub fork_max_edge: f64,
    pub fork_max_diameter: f64,
    pub fork_max_width: f64,
    pub fork_min_brake: f64,
    pub fork_max_brake: f64,
    pub fork_hub: f64,
    pub fork_axle: f64,
    pub stanchion: f64,
    pub bar_clamp: f64,
    pub flare: f64,
    pub grip_width: f64,
    pub bar_upsweep: f64,
    pub front_hub: f64,
    pub front_axle: f64,
    pub rear_axle: f64,
    pub bb_standard: String,
    pub crank_mount: String,
    pub crank_bolts: f64,
    pub crank_bcd: f64,
    pub crank_thick: f64,
    pub ring_thick: f64,
    pub ring_spacing: f64,
    pub ring3: f64,
    pub spindle: f64,
    pub pedal_holes: f64,
    pub hole_step: f64,
    pub front_erd: f64,
    pub rear_erd: f64,
    pub front_fd: f64,
    pub front_fn: f64,
    pub rear_fd: f64,
    pub rear_fn: f64,
    pub front_pd: f64,
    pub front_pn: f64,
    pub rear_pd: f64,
    pub rear_pn: f64,
    pub front_cross: f64,
    pub rear_cross: f64,
    pub front_pattern: String,
    pub rear_pattern: String,
    pub front_rim_width: f64,
    pub rear_rim_width: f64,
    pub front_brake_mount: String,
    pub rear_brake_mount: String,
    pub rear_rotor_bolts: f64,
    pub front_rotor_bolts: f64,
    pub bar_sweep: f64,
    pub cassette: String,
    pub rear_rack_length: f64,
    pub front_rack_length: f64,
    pub rear_rack_gap: f64,
    pub front_rack_gap: f64,
    pub seat_clamp: f64,
    #[serde(default)] pub seat_collar_dia: f64,
    pub front_fender_depth: f64,
    pub rear_fender_depth: f64,
    pub brace: bool,
    pub brace_a: f64,
    pub brace_b: f64,
    pub st_first: bool,
    /// Optional balance-bike platform envelope, centered on the origin with
    /// its upper face at Y=0. A shell hides the platform without losing it.
    #[serde(default)] pub footrest_width:f64,
    #[serde(default="default_footrest_length")] pub footrest_length:f64,
    #[serde(default="default_footrest_depth")] pub footrest_depth:f64,
    pub bb_present: bool,
    pub top_present: bool,
    pub down_present: bool,
    pub cs_datum: String,
    pub cs_shift: f64,
    pub cs_inset: f64,
    pub ss_inset: f64,
    pub ss_mount: String,
    pub yoke: bool,
    pub yoke_ds: bool,
    pub yoke_length: f64,
    pub yoke_width: f64,
    pub yoke_rise: f64,
    // Length includes the signed front reference F.
    #[serde(default)] pub yoke_offset:f64,
    #[serde(default)] pub yoke_follow_bb:bool,
    #[serde(default)] pub yoke_reference_od:f64,
    #[serde(default)] pub yoke_split:bool,
    // With a registered part, moving a stay must not rotate the shoulder
    // around the bottom bracket. Pitch is positive up toward the axle.
    #[serde(default)] pub yoke_fixed:bool,
    #[serde(default)] pub yoke_pitch:f64,
    #[serde(default)] pub left_yoke_fixed:bool,
    #[serde(default)] pub left_yoke_pitch:f64,
    #[serde(default)] pub left_yoke_length:f64,
    #[serde(default)] pub left_yoke_width:f64,
    #[serde(default)] pub left_yoke_rise:f64,
    #[serde(default)] pub left_yoke_offset:f64,
    pub asymmetric: bool,
    pub left_cs_x: f64,
    pub left_cs_y: f64,
    pub left_cs_inset: f64,
    pub left_ss_x: f64,
    pub left_ss_y: f64,
    pub left_ss_inset: f64,
    pub collar_dia: f64,
    pub stem_offset: f64,
    // Optional bar center, measured from the foot of the stem in
    // steerer coordinates. A zero pair keeps the nominal-angle model.
    #[serde(default)] pub stem_reach: f64,
    #[serde(default)] pub stem_stack: f64,
    pub grip_x: f64,
    pub grip_y: f64,
    pub steer_angle: f64,
    pub ring2: f64,
    pub standover_mode: String,
    pub standover_x: f64,
    pub front_fender_gap: f64,
    pub rear_fender_gap: f64,
    pub seat_slot: f64,
    pub slot_dia: f64,
    pub bridge_offset: f64,
    pub plate_thick: f64,
    pub dropout_type: String,
    pub head_inset: f64,
    pub head_profile: String,
    pub head_waist: f64,
    pub head_flat: f64,
    pub head_transition: f64,
    pub cs_bridge_from_tyre: f64,
    pub ss_bridge_from_tyre: f64,
    pub chain_pitch: f64,
    pub drive_width: f64,
    pub front_mode: String,
    pub reach: f64,
    pub stack: f64,
    pub head_angle: f64,
    pub seat_angle: f64,
    pub seat_mode: String,
    pub seat_length: f64,
    pub top_length: f64,
    pub top_angle: f64,
    pub head_length: f64,
    pub front_center: f64,
    pub front_x: f64,
    pub bar_x: f64,
    pub bar_y: f64,
    pub bar_distance: f64,
    pub compartment: f64,
    pub hand_distance: f64,
    pub hand_angle: f64,
    pub bb_mode: String,
    pub drop: f64,
    pub bb_height: f64,
    pub pedal_height: f64,
    pub rear_mode: String,
    pub chainstay: f64,
    pub chain_x: f64,
    pub wheel_gap: f64,
    pub axle_to_seat: f64,
    pub ext_mode: String,
    pub seat_ext: f64,
    pub upper_ext: f64,
    pub lower_ext: f64,
    pub seat_offset: f64,
    pub down_offset: f64,
    pub bb_width: f64,
    pub hub_width: f64,
    pub dropout_inset: f64,
    pub cs_root: f64,
    pub ss_root: f64,
    pub ss_drop: f64,
    pub cs_end_x: f64,
    pub cs_end_y: f64,
    pub ss_end_x: f64,
    pub ss_end_y: f64,
    pub fork_mode: String,
    pub fork_length: f64,
    pub rake: f64,
    pub fork_type: String,
    pub travel: f64,
    pub sag: f64,
    pub lower_stack: f64,
    pub upper_stack: f64,
    pub crown_depth: f64,
    pub steerer: f64,
    pub spacers: f64,
    pub stem: f64,
    pub stem_angle: f64,
    pub collar: f64,
    pub bar_style: String,
    pub bar_reach: f64,
    pub bar_drop: f64,
    pub bar_rise: f64,
    pub bar_width: f64,
    pub bar_angle: f64,
    pub rear_bsd: f64,
    pub rear_dia: f64,
    pub rear_tire: f64,
    pub rear_rim: f64,
    pub rear_spokes: f64,
    pub front_bsd: f64,
    pub front_dia: f64,
    pub front_tire: f64,
    pub front_rim: f64,
    pub front_spokes: f64,
    pub front_rotor: f64,
    pub rear_rotor: f64,
    pub brakes: String,
    pub saddle_mode: String,
    pub saddle_height: f64,
    pub saddle_x: f64,
    pub saddle_y: f64,
    pub saddle_shift: f64,
    pub saddle_rails: bool,
    pub saddle_axis_pitch: f64,
    pub saddle_limits: bool,
    pub saddle_min_slide: f64,
    pub saddle_max_slide: f64,
    pub saddle_rail_x: f64,
    pub saddle_rail_angle: f64,
    pub saddle_ref_x: f64,
    pub saddle_ref_y: f64,
    pub saddle_length: f64,
    #[serde(default="default_saddle_width")] pub saddle_width: f64,
    #[serde(default)] pub saddle_nose: f64,
    #[serde(default="default_saddle_shape")] pub saddle_shape: String,
    pub saddle_tilt: f64,
    pub saddle_depth: f64,
    pub post_dia: f64,
    pub post_setback: f64,
    pub post_length: f64,
    pub crank: f64,
    pub crank_angle: f64,
    pub ring: f64,
    pub sprocket: f64,
    pub small_cog: f64,
    pub big_cog: f64,
    pub gear_count: f64,
    pub drive: String,
    pub chain_line: f64,
    pub q_factor: f64,
    pub pedal_width: f64,
    pub pedal_stack: f64,
    pub shoe_length: f64,
    pub cleat: f64,
    pub standover_at: f64,
    pub height: f64,
    pub inseam: f64,
    pub torso: f64,
    pub arm: f64,
    pub shoulders: f64,
    pub foot: f64,
    pub femur: f64,
    pub tibia: f64,
    pub forearm: f64,
    pub torso_angle: f64,
    pub ankle_angle: f64,
    pub hand_position: String,
    pub rider_mass: f64,
    pub bike_mass: f64,
    pub front_mass: f64,
    pub min_gap: f64,
    pub bridge_c_s: f64,
    pub bridge_s_s: f64,
    pub bridge_c_s_mode: String,
    pub bridge_s_s_mode: String,
    pub bridge_c_s_left: f64,
    pub bridge_s_s_left: f64,
    pub bridge_c_s_hole: bool,
    pub bridge_s_s_hole: bool,
    pub bridge_c_s_drill: f64,
    pub bridge_s_s_drill: f64,
    pub enable_c_s_bridge: bool,
    pub enable_s_s_bridge: bool,
    pub rear_rack: bool,
    pub front_rack: bool,
    pub fenders: bool,
    pub bottle_dt: bool,
    pub bottle_st: bool,
    pub bottle_height: f64,
    pub bottle_dia: f64,
    pub bottle_dt_pos: f64,
    pub bottle_st_pos: f64,
    pub bottle_boss: f64,
    pub rotor_offset: f64,
}
impl Default for Design {
    fn default()->Self{serde_json::from_str(include_str!("defaults.json")).unwrap()}
}

#[derive(Clone,Debug,Serialize,Deserialize)]
pub struct Bend {
    #[serde(default, skip_serializing_if="String::is_empty")] pub die:String,
    #[serde(default)] pub straight:f64,
    #[serde(default)] pub angle:f64,
    #[serde(default)] pub roll:f64,
    #[serde(default)] pub at:f64,
    #[serde(default)] pub rise:f64,
    #[serde(default)] pub side:f64,
    pub radius:f64,
}
#[derive(Clone,Debug,Serialize,Deserialize)]
pub struct Profile {
    #[serde(default,skip_serializing_if="Vec::is_empty")] pub sections:Vec<crate::sections::Station>,
    #[serde(default,rename="sectionRef",skip_serializing_if="Option::is_none")] pub section_ref:Option<crate::sections::Reference>,
    #[serde(skip)] pub origins:[f64;2],
    #[serde(default)] pub spec:String,
    #[serde(default,rename="customDensity")] pub custom_density:f64,
    #[serde(default)] pub ta:f64,
    #[serde(default)] pub tb:f64,
    #[serde(default)] pub crop:f64,
    #[serde(default,rename="rawButts")] pub raw_butts:bool,
    #[serde(default,rename="taperStart")] pub taper_start:f64,
    #[serde(default)] pub mode:String,
    #[serde(default)] pub reverse:bool,
    #[serde(default)] pub taper:f64,
    pub label:String,
    pub material:String,
    pub h:f64,pub w:f64,pub h2:f64,pub w2:f64,
    pub wall:f64,pub wa:f64,pub wb:f64,pub la:f64,pub lb:f64,
    pub stock:f64,pub loss:f64,
    pub bends:Vec<Bend>,
}
impl Profile{
    pub fn height(&self,t:f64)->f64{lerp(self.h,self.h2,t.clamp(0.,1.))}
    pub fn width(&self,t:f64)->f64{lerp(self.w,self.w2,t.clamp(0.,1.))}
    pub fn progress(&self,d:f64,l:f64)->f64{
        let available=(l-self.taper_start).max(0.0001);
        let span=if self.taper>0.{self.taper.min(available)}else{available};
        ((d-self.taper_start)/span).clamp(0.,1.)
    }
    pub fn gauge_at(&self,d:f64,l:f64,a:f64,b:f64)->f64{
        if d<a{return self.wa}
        if d>l-b{return self.wb}
        if self.ta>0.&&d<a+self.ta{return lerp(self.wa,self.wall,(d-a)/self.ta)}
        if self.tb>0.&&d>l-b-self.tb{return lerp(self.wb,self.wall,(l-b-d)/self.tb)}
        self.wall
    }
    pub fn gauge(&self,d:f64,l:f64)->f64{self.gauge_at(d,l,self.la,self.lb)}
    pub fn density(&self)->f64{if self.custom_density>0.{return self.custom_density/1000.}match self.material.as_str(){
        "Titanium"=>0.00451,"Aluminium"|"Aluminum"=>0.00270,"Carbon"=>0.00155,"Stainless"=>0.00795,_=>0.00785
    }}
}
fn flat_arm()->String{"flat".into()}
fn boot_span()->f64{40.}
fn unspecified_control()->String{"unknown".into()}
impl Design{
    pub fn validate(&self)->Result<(),String>{
        let g=&self.g;
        crate::weights::validate(&self.weights)?;
        if let Some(assembly)=&self.linkage{assembly.validate()?;}
        crate::arms::validate(g)?;
        crate::extra::validate(self)?;
        crate::mounts::validate(self)?;
        crate::bags::validate(self)?;
        crate::routes::validate(self)?;
        if !matches!(g.shift_control.as_str(),"mechanical"|"wired"|"wireless"|"none"|"unknown")||g.mech_model.chars().count()>100{
            return Err("Check rear shift control and derailleur model.".into())
        }
        crate::relief::validate(self)?;
        crate::slider::validate(self)?;
        crate::hood::validate(self)?;
        crate::connections::validate(self)?;
        let data=serde_json::to_value(g).map_err(|e|e.to_string())?;
        for (key,item) in data.as_object().unwrap(){
            if item.is_null()||item.as_f64().is_some_and(|n|n.abs()>20000.){
                return Err(format!("Check {key}. The value is outside the drawing range."))
            }
        }
        if g.bridge_c_s_drill<=0.||g.bridge_s_s_drill<=0.||g.bridge_c_s<0.||g.bridge_s_s<0. {
            return Err("Bridge stations and drill diameters must be positive.".into())
        }
        for (k,v,allowed) in [
            ("chainstay bridge",g.bridge_c_s_mode.as_str(),&["run","axle","gap","hole"][..]),
            ("seatstay bridge",&g.bridge_s_s_mode,&["run","axle","gap","hole"][..]),
            ("front",g.front_mode.as_str(),&["front","horizontal","triangle","hands","top","actual","wheelbase","bar","stack"][..]),
            ("rear",&g.rear_mode,&["length","gap","horizontal","axle"]),("BB",&g.bb_mode,&["height","drop","pedal"]),
            ("seat",&g.seat_mode,&["ct","cc"]),("extension",&g.ext_mode,&["edge","center"]),
            ("fork arch",&g.fork_arch,&["auto","front","rear"]),
            ("fork",&g.fork_mode,&["direct","axial"]),("saddle",&g.saddle_mode,&["xy","polar"])
        ]{
            if !allowed.contains(&v){return Err(format!("Unknown {k} measurement mode."))}
        }
        if !(0.0..=500.).contains(&g.stem_reach)||!(-500.0..=500.).contains(&g.stem_stack)
            ||g.stem_reach==0.&&g.stem_stack!=0.||g.stem_reach>0.&&(g.stem_angle.abs()>=85.||g.stem<=0.) {
            return Err("Check the stem reach and stack. Enter a positive reach with the stack, or zero both for a conventional stem.".into())
        }
        if !(0.0..=500.).contains(&g.footrest_width)||!(1.0..=500.).contains(&g.footrest_length)||!(1.0..=100.).contains(&g.footrest_depth){
            return Err("Check the footrest dimensions. Set width to zero to omit the platform.".into())
        }
        if g.saddle_limits&&g.saddle_min_slide>g.saddle_max_slide{return Err("Check the marked rail limits.".into())}
        if !(30.0..=500.).contains(&g.saddle_width)||!(0.0..=g.saddle_width).contains(&g.saddle_nose)
            ||!matches!(g.saddle_shape.as_str(),"trail"|"tour"|"race"|"short"|"tri"|"split"){
            return Err("Check the saddle shape, width and nose. Use zero for an estimated nose.".into())
        }
        if g.saddle_rails&&(g.saddle_depth<0.||g.saddle_rail_angle.abs()>90.||g.saddle_shift.abs()>500.||g.saddle_length<=0.){return Err("Check the saddle length, depth, slide and rail angle.".into())}
        if g.front_spokes<1.||g.rear_spokes<1.||g.front_spokes>144.||g.rear_spokes>144.||g.pedal_holes<1.||g.pedal_holes>20.
            ||g.front_hub<30.||g.rear_axle<1.||g.front_axle<1.||g.crank_bolts<0.||g.crank_bolts>24.||g.crank>600.||g.ring>220.||g.sprocket>200.||g.gear_count>24.{
            return Err("Check axle, hub, spoke or crank inputs.".into())
        }
        if !(0.0..=500.).contains(&g.seat_collar_dia)||!(0.0..=500.).contains(&g.seat_clamp)||!(0.0..=500.).contains(&g.seat_collar_lip){
            return Err("Check the seat collar outside diameter, clamp depth and lip.".into())
        }
        if !(30.0..=115.0).contains(&g.head_angle)||!(30.0..=115.0).contains(&g.seat_angle){
            return Err("Head and seat angles must be between 30° and 115°.".into())
        }
        if g.rear_dia<=g.rear_bsd||g.front_dia<=g.front_bsd||g.front_bsd<40.||g.rear_bsd<40.||g.front_tire<1.||g.rear_tire<1.{
            return Err("The outside wheel diameter must exceed the bead seat diameter. Check both wheels.".into())
        }
        if g.fork_length<=0. ||g.fork_mode=="direct"&&g.fork_length<=g.rake.abs(){
            return Err("Axle-to-crown length must exceed the fork offset.".into())
        }
        if [g.ring_dia,g.inner_ring_dia,g.third_ring_dia,g.crank_check_start,g.crank_check_end].iter().any(|&a|!(0.0..=1200.).contains(&a)) ||
            [g.ring2,g.ring3].iter().any(|&a|a!=0.&&!(5.0..=220.).contains(&a)) ||
            g.rear_tire>=g.rear_dia || g.ring_spacing<0. || g.ring_thick<=0. || g.crank_thick<=0. || g.q_factor<=0. {
            return Err("Check the tire width, ring diameters, teeth and crank envelope.".into());
        }
        if g.crank<=0.||g.bb_width<10.||g.hub_width<30.||g.seat_length<15.||g.sprocket<5.||g.ring<5.||g.chain_pitch<=0.||!(0.1..=100.).contains(&g.drive_width){
            return Err("Check shell and hub widths, tube length and drivetrain dimensions.".into())
        }
        if let Some(f)=&self.fork_build{f.validate(self)?;}
        if self.tubes.keys().any(|id|crate::fork::member(id)&&(self.fork_build.is_none()||id.ends_with('L'))){
            return Err("Fork stock needs an active fork build with mirrored blades.".into())
        }
        for id in ["tt","dt","st","ht","cs","ss","bb","brace","csL","ssL","cbr","sbr","fs","fb","fc"]
            .into_iter().chain(self.extra_tubes.iter().map(|t|t.id.as_str())){
            if crate::fork::member(id)&&self.fork_build.is_none(){continue}
            if id.ends_with('L')&&!self.tubes.contains_key(id){continue}
            let t=self.tubes.get(id).ok_or_else(||format!("Missing profile for {id}"))?;
            if matches!(id,"cbr"|"sbr") && (!t.bends.is_empty()||[t.h2,t.w,t.w2].iter().any(|v|(*v-t.h).abs()>1e-7)){
                return Err("A stay bridge needs straight, round, constant-diameter stock.".into());
            }
            t.validate_sections(id)?;
            let small=t.h.min(t.h2).min(t.w).min(t.w2);
            if small<2.||t.h.max(t.h2).max(t.w).max(t.w2)>300.||t.wall<=0.||t.wa<=0.||t.wb<=0.
                ||2.*t.wall>=small||2.*t.wa>=t.h.min(t.w)||2.*t.wb>=t.h2.min(t.w2)
                ||t.la<0.||t.lb<0.||t.loss<0.||t.stock<0.{
                return Err(format!("{} needs positive diameters and a wall thinner than the radius.",t.label))
            }
            if t.ta<0.||t.tb<0.||t.crop<0.||t.taper_start<0.||t.taper<0.||t.custom_density<0.||t.custom_density>40.||t.spec.len()>240||[t.la,t.lb,t.ta,t.tb,t.crop,t.taper_start,t.taper,t.stock,t.loss].iter().any(|n|*n>50000.){return Err(format!("Check stock dimensions and density on {}.",t.label))}
            if !matches!(t.mode.as_str(),""|"points"|"feed"|"seatOffset"){return Err("Choose a bend measurement method.".into());}
            if t.bends.len()>3|| t.bends.iter().any(|b|(t.mode!="feed"&&(b.at<=0.||b.at>=100.))||b.straight<0.||b.straight>2500.||b.angle.abs()>165.||b.rise.abs()>600.||b.side.abs()>600.||b.radius<0.||b.radius>20000.){
                return Err(format!("Check bend positions and radii for {}.",t.label))
            }
        }
        Ok(())
    }
}
#[derive(Debug,Clone,Serialize,Default)]
pub struct Issue{
    #[serde(skip_serializing_if="Option::is_none")]
    pub target:Option<String>,
    pub level:String, pub area:String, pub text:String
}
#[derive(Debug,Clone,Serialize)]
pub struct FormedBend{
    pub corner:V,pub start:V,pub end:V,pub center:V,pub radius:f64,pub turn:f64,pub run:f64,pub arc:f64,pub rotation:f64,
}
#[derive(Debug,Clone,Serialize)]
pub struct Section{
    pub p:V,pub d:f64,pub h:f64,pub w:f64,
    #[serde(rename="flatH",skip_serializing_if="zero_flat")] pub flat_h:f64,
    #[serde(rename="flatW",skip_serializing_if="zero_flat")] pub flat_w:f64,
}
fn zero_flat(n:&f64)->bool{*n==0.}
#[derive(Debug,Clone,Serialize,Default)]
pub struct Member{
    #[serde(rename="stockOrigin",skip_serializing_if="Option::is_none")] pub stock_origin:Option<f64>,
    pub stock_plan:crate::stock::Plan,
    // Small, solved end profiles for the drawing and assembly. Blank,
    // clearance and pattern operations still use their original inputs.
    #[serde(rename="rimA",skip_serializing_if="Option::is_none")]
    pub rim_a:Option<crate::miter::Rim>,
    #[serde(rename="rimB",skip_serializing_if="Option::is_none")]
    pub rim_b:Option<crate::miter::Rim>,
    #[serde(skip)] pub cut_mass:f64,
    #[serde(rename="forkAngle",skip_serializing_if="zero_flat")] pub fork_angle:f64,
    #[serde(rename="forkDies",skip_serializing_if="Vec::is_empty")] pub fork_dies:Vec<String>,
    pub id:String,pub a:V,pub b:V,pub chord:f64,pub length:f64,pub mass:f64,pub angle:f64,
    pub bends:Vec<FormedBend>,pub stations:Vec<Section>,pub outlines:Vec<V>,pub plan:Vec<V>,
    pub overrun:f64,pub trim_a:f64,pub trim_b:f64,pub blank:f64,pub a_angle:f64,pub b_angle:f64,
    pub target_a:String,pub target_b:String,pub form_ok:bool,pub pattern_ok:bool,
}
impl Member{
    pub fn start_dir(&self)->V{
        self.bends.first().map_or_else(||(self.stations[1].p-self.a).norm(),|b|(b.corner-b.start).norm())
    }
    pub fn end_dir(&self)->V{
        self.bends.last().map_or_else(||(self.b-self.stations[self.stations.len()-2].p).norm(),|b|(b.end-b.corner).norm())
    }
}
#[derive(Serialize,Default,Debug)]
pub struct Solved {
    #[serde(skip_serializing_if="Option::is_none")]
    pub motion:Option<serde_json::Value>,
    #[serde(rename="stayJoints",skip_serializing_if="Vec::is_empty")] pub stay_joints:Vec<crate::connections::Fit>,
    pub weights:crate::weights::Estimate,
    pub p:BTreeMap<String,V>, pub m:BTreeMap<String,f64>,pub tubes: BTreeMap<String, Member>,
    pub issues:Vec<Issue>,
    pub gaps:Vec<crate::clearance::Contact>,
    pub mounts:Vec<crate::mounts::Plan>,
    pub bags:Vec<crate::bags::Plan>,
    pub routes:Vec<crate::routes::Placement>,
    pub reliefs:Vec<crate::relief::Layout>,
    pub relief_edges:BTreeMap<String,crate::relief::Edges>,
}
impl Solved{
    pub fn pt(&mut self,k:&str,v:V){self.p.insert(k.into(),v);}
    pub fn set(&mut self,k:&str,v:f64){self.m.insert(k.into(),v);}
    pub fn flag(&mut self,level:&str,area:&str,target:&str,text:impl Into<String>){
        self.issues.push(Issue{target:(!target.is_empty()).then(||target.into()),level:level.into(),area:area.into(),text:text.into()})
    }
    pub fn issue(&mut self,level:&str,area:&str,text:impl Into<String>){self.flag(level,area,"",text)}
    pub fn warn(&mut self,area:&str,text:impl Into<String>){self.issue("warning",area,text)}
    pub fn error(&mut self,area:&str,text:impl Into<String>){self.issue("error",area,text)}
}

