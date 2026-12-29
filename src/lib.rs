pub mod math;
pub mod linkage;
pub mod model;
pub mod solve;
pub mod joint_fit;
pub mod clearance;
pub mod form;
pub mod fork;
pub mod sections;
pub mod bridges;
pub mod mounts;
pub mod bags;
mod bag_store;
pub mod extra;
pub mod arms;
pub mod routes;
pub mod relief;
pub mod stock;
pub mod weights;
pub mod packet_review;
pub mod feedback;
pub mod miter;
pub mod interchange;
mod decal;
pub mod guide;
mod finish;
pub mod project;
pub mod storage;
pub mod history;
pub mod revision;
pub mod shop;
pub mod mtb;
pub mod library;
pub mod collection;
pub mod workshop;
pub mod as_built;
pub mod bend_recovery;
pub mod tandem;
pub mod shop_tools;
pub mod slider;
pub mod slayer;
pub mod saddle;
pub mod swap;
pub mod build_trial;
pub mod setups;
pub mod rear_parts;
pub mod inserts;
pub mod hood;
pub mod derive_stays;
pub mod connections;
pub mod reference_mesh;
use model::Design;
use serde_json::{Value,json};

pub fn request(cmd:&str,args:&Value)->Result<Value,String>{
    // The unoptimized Windows dispatcher otherwise reserves a full
    // Design for every arm of this match, including unused commands.
    let design=||serde_json::from_value::<Box<Design>>(args["design"].clone()).map_err(|e|format!("Invalid project. {e}"));
    let moving=args["design"]["linkage"].is_object()||args["doc"]["design"]["linkage"].is_object();
    if moving&&(matches!(cmd,"trace_hood"|"hardware_fit"|"hood_trial"|"slider_range"|"fit_limits"|"stay_trials"|"derive_stay_bends"|"fit_tail"|"frame_swap"|"travel_curve")
        ||matches!(cmd,"convert"|"miter_setups"|"guide")&&linkage::stay(args.get("id").or_else(||args.get("tube")).and_then(Value::as_str).unwrap_or(""))){
        return Err(linkage::REAR_HOLD.into())
    }
    match cmd {
        "shock_fit"=>{let d=design()?;let s=solve::solve(&d)?;linkage::shocks::compare(&d,&s,true)},
        "check_graph"=>{let d=design()?;let s=solve::solve(&d)?;linkage::graph::compare(&d,&s,&args["graph"])},
        "pivot_board"=>{let d=design()?;let s=solve::solve(&d)?;let m=linkage::motion::Mechanism::new(linkage::setup(&d)?,s.p["rear"])?;linkage::board::study(&m,args)},
        "suspension"=>{let d=design()?;let s=solve::solve(&d)?;linkage::sweep::report(&d,&s,args)},
        "tune_linkage"=>{let d=design()?;let s=solve::solve(&d)?;linkage::targets::search(&d,&s,args)},
        "flip_chip"=>linkage::editing::chip(&args["doc"],args),
        "move_pivot"=>{let d=design()?;let s=solve::solve(&d)?;linkage::editing::move_point(&d,&s,args)},
        "as_built"=>as_built::study(args),
        "check_workshop"=>{workshop::check(args)?;Ok(json!(true))},
        "project_card"=>collection::card(&args["doc"]),
        "library"=>Ok(library::list()),
        "list_bags"|"save_bag"|"load_bag"|"remove_bag"=>bag_store::request(cmd,args),
        "local_frame_parts"=>rear_parts::local(),
        "rear_view_library"=>rear_parts::views(),
        "component"=>library::apply(&args["doc"],args["category"].as_str().ok_or("Pick a category.")?,args["file"].as_str().ok_or("Pick a part.")?),
        "catalog"=>Ok(project::CATALOG.clone()),
        "new"=>project::new_bike(args),
        "import_decal"=>decal::import(args),
        "capture_modes"=>project::constraint_patch(&project::solve_doc(&args["doc"])?,&args["modes"]),
        "update"=>project::update(&args["doc"],&args["patch"]),
        "read"=>project::parse_doc(args["text"].as_str().ok_or("Choose a project.")?,args["name"].as_str().unwrap_or("Imported")),
        "solve"=>{
            let d=design()?;
            let mut s=solve::with_parts(&d,&args["choices"])?;
            linkage::clearance::component_checks(&d,&mut s)?;
            Ok(json!(s))
        },
        "insert_bag_bosses"=>{
            let d=design()?;
            let s=solve::solve(&d)?;
            let number=|key:&str|args[key].as_u64().and_then(|v|usize::try_from(v).ok()).ok_or_else(||format!("Select a {key} number."));
            bags::preview(&d,&s,number("bag")?,number("attachment")?)
        },
        "insert_bottle_bosses"=>{
            let d=design()?;
            let s=solve::solve(&d)?;
            let row=args.get("row").map(|v|v.as_u64().filter(|n|(1..=24).contains(n)).map(|x|x as usize).ok_or("Choose a row from 1 to 24.")).transpose()?;
            mounts::insert(&d,&s,row)
        },
        "boss_layout"|"cargo_pull"=>{
            let d=design()?;
            let s=solve::solve(&d)?;
            let index=args["row"].as_u64().filter(|n|*n>0&&*n<=24).ok_or("Choose a boss row starting at 1.")?-1;
            let target=args["target"].as_f64().unwrap_or(d.g.min_gap);
            if cmd=="cargo_pull"{
                let travel=args["removal"].as_f64().ok_or("Supply the pull distance in mm.")?;
                return mounts::removal(&d,&s,index as usize,travel,target)
            }
            let mut layout=mounts::positions(&d,&s,index as usize,target)?;
            if !args["removal"].is_null(){
                let travel=args["removal"].as_f64().ok_or("Supply the pull distance in mm.")?;
                layout["removal"]=mounts::removal(&d,&s,index as usize,travel,target)?;
            }
            Ok(layout)
        },
        "hardware_fit"=>hood::landing::preview(&*design()?,args,true),
        "trace_hood"=>hood::trace::measure(&design()?.g,&args["trace"]),
        "hood_trial"=>hood::preview(&*design()?),
        "slider_range"=>{let d=design()?;let s=solve::solve(&d)?;slider::preview(&d,&s,args)},
        "fit_limits"=>{let d=design()?;let s=solve::solve(&d)?;clearance::limits(&d,&s,args)},
        "ride_setup"=>setups::action(&args["doc"],args),
        "build_trial"=>build_trial::preview(&args["doc"],args),
        "frame_swap"=>{let d=design()?;let s=solve::solve(&d)?;swap::preview(&d,&s,args)},
        "travel_curve"=>{let d=design()?;let s=solve::solve(&d)?;mtb::travel_curve(&d,&s,args)},
        "saddle_trial"=>saddle::trial(&*design()?,args),
        "compare_posts"=>{let d=design()?;let s=solve::solve(&d)?;mtb::compare_posts(&d,&s,args["diameter"].as_f64().unwrap_or(d.g.post_dia))},
        "derive_stay_bends"=>derive_stays::preview(&args["doc"],args,&shop_tools::shared(&args["shop"])?),
        "stay_trials"=>joint_fit::preview(&*design()?,args),
        "fit_tail"=>Ok(json!(form::fit_tail(&*design()?,args["id"].as_str().ok_or("Pick a stay.")?,args["tail"].as_f64().ok_or("Choose the straight after the last bend.")?)?)),
        "convert"=>Ok(json!(form::convert(&*design()?,args["id"].as_str().ok_or("Pick a tube.")?,args["mode"]=="feed")?)),
        "fork_setup"=>{let d=design()?;let s=solve::solve(&d)?;fork::report(&d,&s,&args["jig"])},
        "recover_bends"=>bend_recovery::preview(args),
        "schedules"=>{let data=design()?;let s=solve::solve(&data)?; Ok(shop::schedules(&data,&s,&args["options"]))},
        "miter_setups"=>{
            let data=design()?;let s=solve::solve(&data)?;
            miter::order::read(&data,&s,args["tube"].as_str().ok_or("Choose a tube.")?,args)
        }
        "shop_miters"=>{
            let data=design()?;let s=solve::solve(&data)?;
            let pats=miter::with_saws(&data,&s,&args["saws"]);
            let options=slayer::read(&args["slayer"])?;
            let fixture=if data.linkage.is_some(){json!([])}else{json!(slayer::both(&data,&s,&pats,&options))};
            Ok(json!({"pats":pats,"slayer":fixture}))
        }
        "tandem_shop"=>tandem::work(&*design()?,args),
        "patterns"=>{let data=design()?;let s=solve::solve(&data)?;Ok(json!(miter::with_saws(&data,&s,&args["saws"])))},
        "arm_guide"=>{let data=design()?;let s=solve::solve(&data)?;linkage::members::collars::make_guide(&data,&s,args)}
        "guide"=>{
            let data=design()?;let s=solve::solve(&data)?;
            let id=args["id"].as_str().ok_or("Pick a tube.")?;
            let pat=miter::pattern(&data,&s,id,args["end"]=="B",720).ok_or("Choose a notched end.")?;
            let opt=serde_json::from_value(args["options"].clone()).map_err(|e|e.to_string())?;
            guide::files(&pat,&opt)
        }
        "bcad"=>{
            let text=args["text"].as_str().ok_or("Missing source file.")?;
            let got=interchange::read(text,if args["design"].is_null(){None}else{Some(*design()?)})?;
            Ok(json!(got))
        }
        "default"=>Ok(json!(Design::default())),
        _=>Err(format!("Unknown request '{cmd}'"))
    }
}
