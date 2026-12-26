//! Paired-stay fixture. In the level fixture +x points toward joint B.
//! y is frame-up in the side plane, z is drive. All X readings are
//! projections onto that datum. They are not bent-stock lengths.
use crate::{math::*,model::{Design,Solved},miter::{Pattern,HoleSaw},relief};
use serde::{Deserialize,Serialize};
use serde_json::Value;

#[derive(Serialize,Deserialize,Clone,Debug)]
#[serde(default,deny_unknown_fields,rename_all="camelCase")]
pub struct Options{
    pub rod:bool,
    pub pinned:bool,
    pub left:bool,
    pub flip:bool,
    pub drive_down:bool,
    pub confirmed:bool,
    pub rod_od:f64,
    pub post:f64,
    pub inset:f64,
    pub forward:f64,
    pub plate:f64,
    pub station:f64,
}
impl Default for Options{
    fn default()->Self{
        Self{rod:false,pinned:true,left:false,flip:false,drive_down:false,confirmed:false,
            rod_od:8.,post:33.,inset:5.,forward:40.,plate:66.,station:90.}
    }
}
pub fn read(v:&Value)->Result<Options,String>{
    if v.is_null(){return Ok(Options::default())}
    let p:Options=serde_json::from_value(v.clone()).map_err(|e|format!("Check Stay Slayer settings. {e}"))?;
    for (x,lo,hi,name) in [(p.rod_od,1.,100.,"tip rod diameter"),(p.post,1.,300.,"post height"),
        (p.inset,0.,150.,"pointer inset"),(p.forward,-400.,400.,"pivot run"),(p.plate,0.,400.,"pivot height"),
        (p.station,1.,1000.,"spacer station")]{
        if !(lo..=hi).contains(&x){return Err(format!("Check {name}. Use {lo} to {hi} mm."))}
    }
    Ok(p)
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Pivot {
    pub level_height:f64,
    pub tilted_height:f64,
    pub toward_b:f64,
    pub screen_x:f64,
}
pub fn pivot(opt:&Options,raise:f64)->Pivot{
    let h=opt.plate+opt.post;
    // Positive raise lifts A. In this local view that rotates +x downward.
    let toward_b=opt.forward*(cos(raise)-1.)+h*sin(raise);
    let tilted_height=h*cos(raise)-opt.forward*sin(raise);
    Pivot{level_height:h,tilted_height,toward_b,screen_x:if opt.left{-toward_b}else{toward_b}}
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Side{
    pub id:String,pub a:V,pub joint:V,pub direction:V,
    pub scale:f64,pub axle:f64,pub axle_rise:f64,pub axle_height:f64,
    pub a_to_joint:f64,pub b_to_joint:f64,pub cutter_rise:f64,pub above:f64,pub below:f64,
    pub raise:f64,pub angle:f64,pub inside:Option<f64>,pub at_height:Option<f64>,
    pub saw:Option<f64>,pub tip:Option<Tip>,pub approx:bool,
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Tip {
    pub from_b:f64,pub rise:f64,pub od:f64,pub draft:bool,pub issue:Option<String>,
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Spacer{
    pub gap:f64,pub drive:f64,pub other:f64,pub shift:f64,
    pub stock:Option<f64>,pub extra_drive:Option<f64>,pub extra_other:Option<f64>,
}
#[derive(Serialize,Clone,Debug)]
#[serde(rename_all="camelCase")]
pub struct Plan{
    pub pair:String,pub receiver:String,pub sides:Vec<Side>,pub pivot:Option<Pivot>,pub spacer:Option<Spacer>,
    pub holds:Vec<String>,pub notes:Vec<String>,pub tip_holds:Vec<String>,pub preview:bool,
}
fn crossing(line:&[V],x:f64)->Option<f64>{
    let mut answer=None;
    for p in line.windows(2){
        let d=p[1]-p[0];
        if d.x.abs()<1e-9{continue}
        let t=(x-p[0].x)/d.x;
        if (-1e-8..=1.00000001).contains(&t){
            let y=p[0].y+t*d.y;
            if answer.is_some_and(|a:f64|(y-a).abs()>0.001){return None}
            answer=Some(y)
        }
    }
    answer
}
fn spacer(a:f64,b:f64)->Spacer{
    let centered=2.*a.min(b);
    let stock=((centered+1e-8)/2.).floor()*2.;
    let stock=(stock>=32.).then_some(stock.min(100.));
    Spacer{gap:a+b,drive:a,other:b,shift:(a-b)/2.,stock,
        extra_drive:stock.map(|d|(a-d/2.).max(0.)),extra_other:stock.map(|d|(b-d/2.).max(0.))}
}
pub fn plan(d:&Design,s:&Solved,pats:&[Pattern],o:&Options,pair:&str)->Plan{
    let ss=pair=="ss";
    let mut holds=vec![];
    let mut notes=vec![];
    let mut tip_holds=vec![];
    let mut sides:Vec<Side>=vec![];
    let rear=s.p["rear"];
    let mut invalid=false;
    let top=ss&&d.g.ss_mount=="topTube";
    let receiver=if top{"tt"}else if ss{"st"}else{"bb"};
    if top{
        if !d.g.top_present{holds.push("The receiving top tube is absent.".into());invalid=true}
        notes.push("The pointer refers to the top tube. Check tilt travel and fixture clearance.".into())
    }
    if !ss{
        if d.g.yoke{holds.push("A yoke replaces a direct BB joint. Do not use a paired shell setup.".into());invalid=true}
        if !d.g.bb_present{holds.push("No bottom bracket shell is present.".into());invalid=true}
    }
    let up_sign=if ss&& !o.flip{-1.}else{1.};
    for (index,id) in (if ss{["ss","ssL"]}else{["cs","csL"]}).into_iter().enumerate(){
        let Some(m)=s.tubes.get(id) else{
            holds.push("One stay is absent.".into());continue
        };
        let label=if index==0{"Drive"}else{"Non-drive"};
        let a=m.a.side();
        let e=(m.b-m.a).side().norm();
        let n=e.perp();
        if e.len()<0.99||e.x<=0.{
            holds.push(format!("{label} has no forward side-view datum."));continue
        }
        let pat=pats.iter().find(|p|p.id==id&&p.end=="B");
        let setup=pat.and_then(|p|p.setups.first());
        let saw=setup.and_then(|q|match q.hole_saw{Some(HoleSaw::Exact{diameter})=>Some(diameter),_=>None});
        if !m.form_ok {holds.push(format!("{label} bend geometry is unresolved."))}
        if s.stay_joints.iter().any(|f|f.spec.id==id&&!f.holds.is_empty()){
            holds.push(format!("{label} plug or socket is on hold. Check Hardware fit."));
        }
        if !invalid{
            if let Some(reason)=pat.and_then(|p|p.issue.as_ref()){holds.push(format!("{label} B · {reason}"))}
            else if saw.is_none()||pat.is_some_and(|p|p.approximation){
                holds.push(format!("{label} B needs a shaped contour. Check an individual wrap."))
            }
        }
        let (joint,raise)=if ss{
            let mut origin=if top{s.p["ttA"]}else{s.p["seatOrigin"]};
            let mut u=(if top{s.p["ttB"]}else{s.p["stTop"]}-origin).norm();
            if let Some(q)=setup.filter(|q|q.receiver==receiver&& !q.shaped&&q.axis.z.abs()<1e-7){
                let face=q.direction.cross(q.axis).norm();
                origin=(m.b+q.direction*q.along+face*q.offset).side();
                u=q.axis.side().norm();
                if u.y<0.{u= -u}
            }
            let Some(j)=intersection(a,e,origin,u) else{
                holds.push(format!("{label} stay is parallel to the receiver."));continue
            };
            let theta=u.dot(e).atan2(u.dot(n)).to_degrees();
            let acute=(theta+90.).rem_euclid(180.)-90.;
            (j,-up_sign*acute)
        }else{(O,0.)};
        let run=(joint-a).dot(e);
        let axle=(joint-rear).dot(e);
        let axle_rise=(rear-a).dot(n);
        let axle_height=o.post+up_sign*axle_rise;
        let scale=if o.rod{run+o.rod_od/2.}else{axle};
        let cutter_rise=(joint-a).dot(n);
        if scale<=0.||run<=0.||run>4000.{holds.push(format!("{label} datum lies outside the stay."))}
        if !o.rod&&axle_height<=0.{holds.push(format!("{label} axle center falls below the plate."))}
        let elevations=m.stations.iter().map(|p|xy((p.p-a).dot(e),(p.p-a).dot(n))).collect::<Vec<_>>();
        let above=elevations.iter().map(|p|p.y).fold(0.,f64::max);
        let below=elevations.iter().map(|p|-p.y).fold(0.,f64::max);
        if above.max(below)>0.1{
            notes.push(format!("{label} needs custom support. Out of plane by up to {:.2} mm.",above.max(below)))
        }
        let at=run-o.station;
        let at_height=crossing(&elevations,at);
        let rim=relief::edges(m);
        let inside=crossing(&rim.inside,at).map(|v|if index==0{v}else{-v});
        let tip=pats.iter().find(|p|p.id==id&&p.end=="A").and_then(|p|{
            let h=p.hood.as_ref()?;
            Some(Tip{from_b:(joint-h.center).dot(e),rise:(h.center-a).dot(n),od:h.spec.od,draft:h.spec.draft,issue:p.issue.clone()})
        });
        if let Some(h)=&tip{
            if let Some(reason)=&h.issue{tip_holds.push(format!("{label} A · {reason}"))}
        }else{tip_holds.push(format!("{label} A has no measured cylindrical dropout flange."))}
        sides.push(Side{id:id.into(),a,joint,direction:e,scale,axle,axle_rise,axle_height,a_to_joint:run,
            b_to_joint:(joint-m.b).dot(e),cutter_rise,above,below,raise,angle:90.-raise.abs(),inside,at_height,saw,tip,approx:rim.approximate})
    }
    let mut adjustment=None;
    let mut gap=None;
    if let [a,b]=sides.as_slice(){
        if (a.scale-b.scale).abs()>0.05||(a.cutter_rise-b.cutter_rise).abs()>0.05||
            (!o.rod&&(a.axle_height-b.axle_height).abs()>0.05)||a.direction.angle_to(b.direction)>0.02||
            (a.raise-b.raise).abs()>0.02{
            holds.push("The two stays need different fixture datums. Use separate setups. Do not average the readings.".into())
        }
        if let (Some(j),Some(k))=(&a.tip,&b.tip){
            if (j.od-k.od).abs()>0.001||(j.from_b-k.from_b).abs()>0.05||(j.rise-k.rise).abs()>0.05{
                tip_holds.push("Dropout axes or diameters differ. Use individual flange setups.".into())
            }
        }
        if let (Some(x),Some(y))=(a.saw,b.saw){
            if (x-y).abs()>0.001{holds.push("The two ends require different saws.".into())}
        }
        if !ss&&!invalid{
            if let (Some(x),Some(y))=(a.inside,b.inside){
                if x>0.&&y>0.{
                    gap=Some(spacer(x,y));
                    if a.approx||b.approx{notes.push("Check spacer contact on the actual profiles. The plan view is a projection.".into())}
                    if d.reliefs.iter().any(|r|r.enabled&&r.tube.starts_with("cs")){
                        notes.push("The station uses unrelieved stock. Check the spacer before making any reliefs.".into())
                    }
                }
            }
            if gap.is_none(){notes.push("No usable inside gap at this station. Check both edges manually.".into())}
        }
        if ss&&o.pinned&&holds.is_empty(){
            adjustment=Some(pivot(o,a.raise));
        }
    }
    if d.g.slider_model!="fixed"{
        notes.push(format!("Axle {:.2} mm aft of the pair’s stop ({:.2} mm from body zero).",d.g.slider_position,d.g.slider_position+d.g.slider_offset))
    }
    if !holds.is_empty(){gap=None}
    Plan{pair:pair.into(),receiver:receiver.into(),sides,pivot:adjustment,spacer:gap,holds,notes,tip_holds,preview:!o.confirmed}
}
pub fn both(d:&Design,s:&Solved,pats:&[Pattern],o:&Options)->[Plan;2]{
    [plan(d,s,pats,o,"cs"),plan(d,s,pats,o,"ss")]
}
