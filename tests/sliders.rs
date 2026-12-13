use velodraft::{project::*,request};
use serde_json::json;
fn near(a:f64,b:f64){assert!((a-b).abs()<0.00001,"{a} vs {b}")}
#[test]
fn repeated_slider_moves_preserve_the_whole_frame(){
    for bike in ["trail","mixed","xc"]{
        let start=new_bike(&json!({"bike":bike})).unwrap();
        let start=update(&start,&json!({"g":{"enableCSBridge":true,"enableSSBridge":true,"asymmetric":true,
            "frontMode":"wheelbase","leftCsY":-9,"leftSsX":26,"sliderTravel":20.3,"sliderLift":22.28,
            "sliderAxis":-4.31602,"sliderPosition":4,"sliderModel":"ds0001"}})).unwrap();
        let first=solve_doc(&start).unwrap();
        let mut next=start;
        for t in [20.3,0.,13.25,4.]{
            let v=request("slider_range",&json!({"design":next["design"],"position":t,"steps":4})).unwrap();
            assert!(v["hold"].is_null(),"{bike} {}",v["hold"]);
            assert!(v["maxDrift"].as_f64().unwrap()<1e-6);
            for k in ["cs","ss","csL","ssL"]{
                for axis in ["x","y","z"]{
                    near(v["base"]["joints"][k][axis].as_f64().unwrap(),v["trial"]["joints"][k][axis].as_f64().unwrap());
                }
            }
            next=update(&next,&v["patch"]).unwrap();
            let s=solve_doc(&next).unwrap();
            for (id,m) in &first.tubes{
                near(s.tubes[id].length,m.length);
                near(s.tubes[id].chord,m.chord);
            }
            for key in ["bbHeight","wheelbase","headAngle","chainstay","drop"]{
                near(s.m[key],v["trial"][key].as_f64().unwrap());
            }
            let check=request("slider_range",&json!({"design":next["design"],"steps":1})).unwrap();
            for (key,value) in v["trial"]["gaps"].as_object().unwrap(){
                near(check["base"]["gaps"][key].as_f64().unwrap(),value.as_f64().unwrap());
            }
        }
        let last=solve_doc(&next).unwrap();
        for key in ["reach","stack","seatAngle","headAngle","chainstay","wheelbase","htx","hty","dax","day"]{
            near(last.m[key],first.m[key])
        }
    }
}
#[test]
fn direct_drive_link_estimates_are_in_range(){
    let start=new_bike(&json!({"bike":"trail"})).unwrap();
    let doc=update(&start,&json!({"g":{"drive":"single","sprocket":19,"chainPitch":12.7}})).unwrap();
    let v=request("slider_range",&json!({"design":doc["design"],"model":"custom","travel":40,"position":8})).unwrap();
    assert!(v["chains"].as_array().unwrap().len()>=3);
    for row in v["chains"].as_array().unwrap(){
        let value=row["position"].as_f64().unwrap();
        let num=row["links"].as_u64().unwrap();
        assert!((0.0..40.).contains(&value)&&num%2==0);
        let trial=request("slider_range",&json!({"design":doc["design"],"model":"custom","travel":40,"steps":1,"position":value})).unwrap();
        let changed=update(&doc,&trial["patch"]).unwrap();
        near(solve_doc(&changed).unwrap().m["linkCount"],num as f64);
    }
    assert!(request("slider_range",&json!({"design":doc["design"],"model":"custom","position":40.1,"travel":40})).is_err());
}
