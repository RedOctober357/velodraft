pub mod math;
pub mod model;
pub mod solve;
pub mod form;
pub mod miter;
pub mod bcad;
pub mod guide;
use model::Design;
use serde_json::{Value,json};

pub fn request(cmd:&str,args:&Value)->Result<Value,String>{
    let design=||serde_json::from_value::<Design>(args["design"].clone()).map_err(|e|format!("Invalid project. {e}"));
    match cmd {
        "solve"=>Ok(json!(solve::solve(&design()?)?)),
        "patterns"=>{let data=design()?;let s=solve::solve(&data)?;Ok(json!(miter::all(&data,&s)))},
        "guide"=>{
            let data=design()?;let s=solve::solve(&data)?;
            let id=args["id"].as_str().ok_or("Pick a tube.")?;
            let pat=miter::pattern(&data,&s,id,args["end"]=="B",720).ok_or("Choose a notched end.")?;
            let opt=serde_json::from_value(args["options"].clone()).map_err(|e|e.to_string())?;
            guide::files(&pat,&opt)
        }
        "bcad"=>{
            let text=args["text"].as_str().ok_or("Missing source file.")?;
            let got=bcad::read(text,if args["design"].is_null(){None}else{Some(design()? )})?;
            Ok(json!(got))
        }
        "default"=>Ok(json!(Design::default())),
        _=>Err(format!("Unknown request '{cmd}'"))
    }
}
