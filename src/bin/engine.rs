//! Local line-delimited development/test harness. Only stdin/stdout, no socket.
use std::io::{self,BufRead,Write};
use serde_json::{Value,json};
fn main(){
    for line in io::stdin().lock().lines().map_while(Result::ok){
        let result=std::panic::catch_unwind(||{
            let v:Value=serde_json::from_str(&line).map_err(|e|e.to_string())?;
            velodraft::request(v["cmd"].as_str().unwrap_or_default(),&v["args"])
        }).unwrap_or_else(|_|Err("Unable to process input.".to_string()));
        let out=match result{Ok(value)=>json!({"value":value}),Err(err)=>json!({"error":err})};
        if writeln!(io::stdout(),"{}",out).is_err(){break}
    }
}
