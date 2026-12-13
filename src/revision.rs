//! Compact workshop differences for local AI previews. The inputs are two
//! in-memory designs and the same explicit tools. There is no file access.
use crate::{miter::{self,HoleSaw},model::{Design,Solved},shop,project::available};
use serde_json::{json,Value};
use std::collections::BTreeSet;

fn round(n:f64)->f64{(n*1000.).round()/1000.}
fn angle(n:f64)->f64{round(n.rem_euclid(360.)).rem_euclid(360.)}
fn blank(run:&Value)->Value{
    if let Some(e)=run["error"].as_str(){return json!({"hold":e})}
    if run["provisional"]==true{return json!({"hold":"Resolve the contour before laying out stock."})}
    let rows:Vec<Value>=run["rows"].as_array().into_iter().flatten().map(|r|{
        let n=|k:&str|round(r[k].as_f64().unwrap_or_default());
        let turn=n("stockTurn");
        let direction=if turn.abs()<0.0005{"Hold"}else if turn.abs()>=179.9995{"Flip"}else if turn>0.{"CW"}else{"CCW"};
        json!({"bend":r["i"],"start":n("mark"),"finish":n("finish"),"feed":n("feed"),
               "radius":n("radius"),"target":n("turn"),"direction":direction,"rotate":turn.abs(),"stripe":angle(n("stripeClock"))})
    }).collect();
    json!({"from":run["from"],"tail":round(run["remaining"].as_f64().unwrap_or_default()),
        "roughCut":run["cutLength"].as_f64().map(round),"placement":run["placement"]["status"],
        "cropWarning":run["cropWarning"],"stockWarning":run["stockWarning"],"bends":rows})
}
fn end(data:&Design,s:&Solved,id:&str,b:bool,saws:&Value)->Value{
    if !available(s,&data.g,id){return Value::Null}
    let Some(p)=miter::pattern_with_saws(data,s,id,b,720,saws)else{return Value::Null};
    if let Some(issue)=p.issue{return json!({"hold":issue,"rimOutsidePct":p.coverage.map(|c|round((1.-c.fraction)*100.))})}
    let passes=p.setups.iter().map(|t|{
        let (tool,range)=match t.hole_saw{
            Some(HoleSaw::Exact{diameter})=>(Some(round(diameter)),Value::Null),
            Some(HoleSaw::Taper{min,max})=>(p.trial.as_ref().and_then(|r|r.diameter).map(round),json!([round(min),round(max)])),
            _=>(None,Value::Null)
        };
        let mut result=json!({"receiver":t.receiver,"saw":tool,"range":range});
        if tool.is_none(){result["check"]=json!("Profile cut. Refer to the finished contour.");return result}
        result["included"]=json!(round(t.angle.abs()));
        result["offSquare"]=json!(round(t.tilt.abs()));
        result["freeEnd"]=json!(if t.tilt.abs()<0.005{"level"}else if t.rise{"up"}else{"down"});
        result["single"]=json!(angle(t.stripe));result["double"]=json!(angle(t.drive));
        result["axisFromTip"]=json!(round(t.along-p.lo));
        result["towardOperator"]=json!(round(t.offset));
        result
    }).collect::<Vec<_>>();
    json!({"checkProfile":p.approximation,"maxFile":p.trial.as_ref().and_then(|r|r.diameter.map(|_|round(r.max_file))),
           "depth":round(p.hi-p.lo),"passes":passes})
}
fn orientation(a:&Value,b:&Value)->Vec<usize>{
    let mut check=vec![];
    if let (Some(x),Some(y))=(a["passes"].as_array(),b["passes"].as_array()){
        for (i,(l,r)) in x.iter().zip(y).enumerate(){
            if let (Some(lc),Some(rc))=(l["single"].as_f64(),r["single"].as_f64()){
                if l["freeEnd"]!=r["freeEnd"]||((lc-rc+180.).rem_euclid(360.)-180.).abs()>=90.{
                    check.push(i+1)
                }
            }
        }
    }
    check
}
pub fn workshop(before:(&Value,&Solved),after:(&Value,&Solved),tools:&Value,args:&Value)->Result<Value,String>{
    let parse=|v:&Value|serde_json::from_value::<Design>(v["design"].clone()).map_err(|e|e.to_string());
    let (a,sa)=before;let(b,sb)=after;
    let old=parse(a)?;let now=parse(b)?;
    let mut feed=tools["schedule"].clone();
    feed["dieClock"]=tools["dieClock"].clone();
    let original=shop::schedules(&old,sa,&feed);
    let edited=shop::schedules(&now,sb,&feed);
    let ids=sa.tubes.keys().chain(sb.tubes.keys()).filter(|id|available(sa,&old.g,id)||available(sb,&now.g,id))
        .map(String::as_str).collect::<BTreeSet<_>>();
    let only=args["tube"].as_str();
    if only.is_some_and(|k|!ids.contains(k)){return Err("Choose a tube present in either drawing.".into())}
    let saws=&args["saws"];
    let mut stock=json!({});let mut cuts=vec![];let mut recheck=vec![];
    let mut holds=vec![];
    for id in ids{
        if only.is_some_and(|k|k!=id){continue}
        let read=|runs:&Value|if runs[id].is_null(){Value::Null}else{blank(&runs[id])};
        let from=read(&original);let to=read(&edited);
        if let Some(issue)=to["hold"].as_str(){holds.push(json!({"tube":id,"blank":issue}))}
        if from!=to{stock[id]=json!({"before":from,"after":to});}
        for side in [false,true]{
            let key=if side{"B"}else{"A"};
            let l=end(&old,sa,id,side,saws);let r=end(&now,sb,id,side,saws);
            if let Some(issue)=r["hold"].as_str(){holds.push(json!({"tube":id,"end":key,"hold":issue}))}
            if l==r{continue}
            for pass in orientation(&l,&r){recheck.push(json!({"tube":id,"end":key,"pass":pass}))}
            cuts.push(json!({"tube":id,"end":key,"before":l,"after":r}))
        }
    }
    Ok(json!({"source":tools["source"],"schedule":feed,"sawMode":saws["mode"].as_str().unwrap_or("metric"),
        "tubeFilter":only,"blanks":stock,"miters":cuts,"orientationChanges":recheck,"holds":holds,
        "basis":"Nominal comparison in mm and degrees, same feed and saw choice for both designs. No springback correction. Turns look into the feed end. Mill clocks look into the cut end, free stock on the right. Positive axisFromTip is into material. Recheck both stripes and free-end direction. Use preview_die_setup for machine values. Verify current sheets, taper cleanup and all holds."}))
}

#[cfg(test)]
mod tests{
    use super::*;
    use crate::{project::{new_bike,update,solve_doc},shop_tools};
    #[test]
    fn preview_rechecks_a_nearly_identical_angle_in_the_opposite_direction(){
        let a=new_bike(&json!({"bike":"trail"})).unwrap();
        let b=update(&a,&json!({"g":{"seatLength":425}})).unwrap();
        let first=solve_doc(&a).unwrap();
        let second=solve_doc(&b).unwrap();
        let tools=shop_tools::source(None).unwrap();
        let c=workshop((&a,&first),(&b,&second),&tools,&json!({"tube":"tt"})).unwrap();
        assert_eq!(c["orientationChanges"],json!([{"tube":"tt","end":"B","pass":1}]));
        let x=&c["miters"][1];
        assert_eq!(x["before"]["passes"][0]["freeEnd"],"down");
        assert_eq!(x["after"]["passes"][0]["freeEnd"],"up");
        for state in ["before","after"]{
            let pass=&x[state]["passes"][0];
            assert!((pass["included"].as_f64().unwrap()-88.).abs()<0.2);
            assert!(pass["offSquare"].as_f64().unwrap()>0.);
        }
        assert!(workshop((&a,&first),(&b,&second),&tools,&json!({"tube":"missing"})).is_err());
        let same=workshop((&a,&first),(&a,&first),&tools,&json!({})).unwrap();
        assert_eq!(same["blanks"],json!({}));
        assert_eq!(same["miters"],json!([]));
    }
    #[test]
    fn failed_cuts_return_a_hold_without_stale_settings(){
        let a=new_bike(&json!({"bike":"trail"})).unwrap();
        let b=update(&a,&json!({"g":{"csRoot":34}})).unwrap();
        let first=solve_doc(&a).unwrap();let second=solve_doc(&b).unwrap();
        let mut tools=shop_tools::source(None).unwrap();
        tools["schedule"]["reverse"]=json!(true);
        let c=workshop((&a,&first),(&b,&second),&tools,&json!({"tube":"cs"})).unwrap();
        assert_eq!(c["blanks"]["cs"]["before"]["from"],"B");
        assert!(c["blanks"]["cs"]["after"]["hold"].is_string());
        assert!(c["blanks"]["cs"]["after"]["bends"].is_null());
        assert!(c["miters"][0]["after"]["passes"].is_null());
        assert!((c["miters"][0]["after"]["rimOutsidePct"].as_f64().unwrap()-38.3).abs()<0.1);
    }
}
