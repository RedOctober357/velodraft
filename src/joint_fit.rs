//! Non-destructive alternatives for held stay ends. The fast search owns
//! a scratch assembly. Every result shown to the builder is solved again
//! with the complete frame, including the other side, bridges and fittings.
use crate::{clearance,form,miter,model::*,solve};
use serde_json::{Value,json};

fn number(a:&Value,key:&str,default:f64,min:f64,max:f64)->Result<f64,String>{
    let n=match a.get(key){Some(v)=>v.as_f64(),None=>Some(default)};
    n.filter(|v|(min..=max).contains(v)).ok_or_else(||format!("Use {min} to {max} mm for {key}."))
}
fn usable(n:f64)->Option<f64>{(n!=999.&&n.is_finite()).then_some(n)}
fn tail(m:&Member)->f64{
    m.bends.last().map_or(m.length,|b|m.length-b.run-b.arc)
}
fn net(m:&Member)->Option<f64>{
    (m.form_ok&&!m.target_b.is_empty()&&m.pattern_ok).then(||tail(m)-m.stock_plan.deep_b.max(0.))
}
fn edge(m:&Member)->f64{
    // Conservative half-width projection, including the material removed
    // at the joint. Treat it as a screen, never an installed separation.
    let sign=if m.id.ends_with('L'){-1.}else{1.};
    m.stations.iter().map(|s|sign*s.p.z-s.w/2.).fold(f64::INFINITY,f64::min)
}
struct Search<'a>{
    data:&'a Design,base:&'a Solved,ids:[&'static str;2],id:&'static str,key:&'static str,
    cs:bool,independent:bool,tweak:bool,clear:f64,step:f64,limit:usize
}
impl Search<'_>{
    fn attached(&self,d:&Design,id:&str)->bool{
        if self.cs{d.g.bb_present&&!(d.g.yoke&&(!d.g.yoke_ds||id=="cs"))}
        else{d.g.ss_mount!="topTube"||d.g.top_present}
    }
    fn root(&self,d:&Design)->f64{if self.cs{d.g.cs_root}else{d.g.ss_root}}
    fn affected(&self,d:&Design,id:&str,root:bool)->bool{
        if root{self.attached(d,id)}else{!self.independent||id==self.id}
    }
    fn row(&self,d:&Design,s:&Solved,id:&str)->Value{
        let m=&s.tubes[id];
        let ends=[false,true].into_iter().filter_map(|b|miter::pattern(d,s,id,b,720))
            .map(|p|json!({"id":p.id,"end":p.end,"into":p.into,"height":p.height,"breadth":p.breadth,"issue":p.issue,"coverage":p.coverage,
                "straight":m.form_ok.then_some(p.straight),"face":p.face_margin,
                "depth":(m.form_ok&&p.issue.is_none()).then(||p.hi.max(0.)),
                "land":(m.form_ok&&p.issue.is_none()).then(||p.straight-p.hi.max(0.))})).collect::<Vec<_>>();
        let key=if id.ends_with('L')&&!self.independent{&id[..2]}else{id};
        let t=d.tubes.get(key).unwrap_or(&d.tubes[&id[..2]]);
        let linked=self.attached(d,id);
        let clear=if linked{net(m)}else{None};
        let gap=|kind:&str|s.gaps.iter().filter(|c|c.valid&&c.id==id&&c.kind==kind).map(|c|c.gap).reduce(f64::min);
        let mut marks=Vec::new();
        for (i,t) in s.routes.iter().enumerate().filter(|(_,t)|t.spec.tube==id&&t.spec.enabled){
            marks.push(json!({"label":format!("Guide {}",i+1),"at":t.mark.as_ref().map(|m|m.a),
                "point":t.mark.as_ref().map(|m|m.skin),"holds":t.holds}));
        }
        for (i,t) in s.mounts.iter().enumerate().filter(|(_,t)|t.spec.tube==id&&t.spec.installed()){
            for p in &t.marks{marks.push(json!({"label":format!("Boss {}.{}",i+1,p.number),"at":p.a,"point":p.skin,"holds":t.holds}))}
        }
        json!({"id":id,"marks":marks,"axis":m.stations.iter().map(|t|t.p).collect::<Vec<_>>(),
            "tangents":m.bends.iter().flat_map(|t|[t.start,t.end]).collect::<Vec<_>>(),"ends":ends,"attached":linked,"form":m.form_ok,"closed":m.pattern_ok&&linked,
            "ring":gap("ring"),"arm":gap("arm"),"profile":t.mode,"bends":t.bends,"turns":m.bends.iter().map(|b|b.turn).collect::<Vec<_>>(),
            "stock":m.stock_plan.stock_ok,"tail":m.form_ok.then(||tail(m)),"clear":clear,
            "blank":(m.pattern_ok&&linked).then_some(m.blank),"overrun":m.overrun,
            "edge":m.form_ok.then(||edge(m)),"tire":usable(s.m[&format!("{id}Gap")])})
    }
    fn gaps(&self,d:&Design,s:&Solved)->Vec<f64>{
        let mut gaps=self.ids.into_iter().filter_map(|id|usable(s.m[&format!("{id}Gap")])).collect::<Vec<_>>();
        if self.cs&&d.g.bb_present{
            gaps.extend(["ringGap","crankGap"].iter().filter_map(|k|usable(s.m[*k])));
        }
        gaps
    }
    fn report(&self,d:&Design,s:&Solved,kind:&str)->Value{
        let mut patch=json!({});
        let shifted=self.root(d)!=self.root(self.data)||d.g.ss_drop!=self.data.g.ss_drop;
        if self.root(d)!=self.root(self.data){
            patch["g"][if self.cs{"csRoot"}else{"ssRoot"}]=json!(self.root(d));
        }
        if d.g.ss_drop!=self.data.g.ss_drop{patch["g"]["ssDrop"]=json!(d.g.ss_drop)}
        if let (Some(after),Some(before))=(d.tubes.get(self.key),self.data.tubes.get(self.key)){
            if json!(after.bends)!=json!(before.bends){
                patch["tubes"][self.key]=json!({"bends":after.bends});
            }
        }
        let mut blocks:Vec<String>=vec![];
        let mut affected=vec![];
        for id in self.ids{
            let m=&s.tubes[id];
            if !self.affected(d,id,shifted)&&!(patch.get("tubes").is_some()&&self.affected(d,id,false)){continue}
            affected.push(id);
            let side=if id.ends_with('L'){"Non-drive"}else{"Drive"};
            if !self.attached(d,id){
                blocks.push(format!("{side} B has no modeled receiver."));
            }else if !m.pattern_ok{
                blocks.push(format!("{side} bends or end contours need review."));
            }else if net(m).is_none_or(|c|c+1e-5<self.clear){
                blocks.push(format!("{side} has too little straight after trimming."));
            }
            if m.form_ok&&edge(m)< -1e-5{
                blocks.push(format!("{side} stock envelope crosses the center plane."));
            }
        }
        let new_errors=s.issues.iter().any(|i|i.level=="error"&&!self.base.issues.iter().any(|old|
            old.level==i.level&&old.area==i.area&&old.target==i.target&&old.text==i.text));
        if new_errors&&kind!="current"{blocks.push("A new or changed frame error needs review.".into())}
        let min_gap=self.gaps(d,s).into_iter().reduce(f64::min);
        if min_gap.is_none(){blocks.push("No modeled rear clearance is available.".into());}
        if min_gap.is_some_and(|n|n< -1e-6){blocks.push("The estimated clearance is negative.".into());}
        if affected.is_empty(){blocks.push("No modeled B joint moves with this setting.".into())}
        let (bridge_id,clearance)=if self.cs{("cbr","bridgeCSClear")}else{("sbr","bridgeSSClear")};
        let bridge=s.tubes.get(bridge_id).map(|b|{
            let gap=s.m.get(clearance).copied().and_then(usable);
            let valid=b.form_ok&&b.pattern_ok&&gap.is_some_and(|v|v>=0.);
            if !valid&&kind!="current"{blocks.push("Check both bridge ends and the bridge tire gap.".into())}
            json!({"id":bridge_id,"a":b.a,"b":b.b,"gap":gap,"ok":valid,
                "blank":(b.form_ok&&b.pattern_ok).then_some(b.blank)})
        });
        let applicable=kind!="current"&&blocks.is_empty()&&patch!=json!({});
        let issues=s.issues.iter().filter(|issue|self.ids.contains(&issue.area.as_str())||
            issue.area==if self.cs{"cbr"}else{"sbr"}||
            !self.base.issues.iter().any(|old|old.text==issue.text&&old.area==issue.area)).collect::<Vec<_>>();
        json!({"kind":kind,"bridge":bridge,"patch":patch,"affected":affected,"applicable":applicable,"blocks":blocks,"issues":issues,
            "root":self.root(d),"station":(!self.cs).then_some(d.g.ss_drop),
            "ring":self.cs.then(||usable(s.m["ringGap"])).flatten(),"crank":self.cs.then(||usable(s.m["crankGap"])).flatten(),
            "minGap":min_gap,"meetsGap":min_gap.is_some_and(|n|n>=d.g.min_gap),
            "rows":self.ids.map(|id|self.row(d,s,id))})
    }
    fn reset(&self,d:&Design,s:&mut Solved){
        s.issues.clear();s.gaps.clear();
        solve::rebuild_stays(d,s);
    }
    fn fit(&self,d:&mut Design,s:&mut Solved,attempts:usize)->bool{
        if !self.tweak||d.tubes.get(self.key).is_none_or(|t|t.bends.is_empty()){return false}
        let mut requested=self.clear;
        for _ in 0..attempts{
            let m=&s.tubes[self.id];
            let mut need=!m.form_ok;
            if m.form_ok{
                let Some(end)=miter::pattern(d,s,self.id,true,720)else{return false};
                let into=end.hi.max(0.);
                if tail(m)-into+1e-5<self.clear{
                    requested=requested.max(self.clear+into);
                    need=true;
                }
            }
            if !need{return true}
            if requested>2000.{return false}
            // Round the requested pre-cut straight upward on the chosen
            // grid. Re-evaluate after re-aiming the bend changes the notch.
            requested=(requested/self.step-1e-8).ceil().max(1.)*self.step;
            if m.form_ok{requested=requested.max(tail(m)+0.01)}
            let Ok(t)=form::fit_member(d,self.id,m,requested)else{return false};
            d.tubes.insert(self.key.into(),t);
            self.reset(d,s);
        }
        true
    }
    fn fits(&self,d:&Design,s:&Solved,shifted:bool,n:usize)->bool{
        self.ids.iter().copied().all(|id|{
            if !self.affected(d,id,shifted){return true}
            let m=&s.tubes[id];
            if !m.form_ok||edge(m)< -1e-5||!self.attached(d,id){return false}
            if let Some(p)=miter::pattern(d,s,id,false,n){if p.issue.is_some(){return false}}
            let Some(b)=miter::pattern(d,s,id,true,n)else{return false};
            b.issue.is_none()&&b.straight-b.hi.max(0.)+1e-5>=self.clear
        })
    }
    fn candidate(&self,d:&Design,kind:&str,results:&mut Vec<Value>)->bool{
        let Ok(full)=solve::solve(d)else{return false};
        let report=self.report(d,&full,kind);
        let good=report["applicable"]==true&&report["meetsGap"]==true;
        if report["patch"]!=json!({})&&!results.iter().any(|x|x["patch"]==report["patch"]){
            results.push(report)
        }
        good
    }
    fn run(&self,manual:&Value)->Result<Value,String>{
        let current=self.report(self.data,self.base,"current");
        let mut results=vec![];
        let mut scratch=Solved{p:self.base.p.clone(),m:self.base.m.clone(),tubes:self.base.tubes.clone(),..Default::default()};
        let mut d=self.data.clone();
        // Keep the current physical stock placement during the fast sweep.
        // candidate() re-solves both tip datums before reporting any result.
        for (id,m) in &self.base.tubes{
            let Some(origin)=m.stock_origin else{continue};
            let key=if id.ends_with('L')&&!d.g.asymmetric{&id[..2]}else{id};
            if let Some(t)=d.tubes.get_mut(key){t.origins[usize::from(id.ends_with('L'))]=origin;}
        }
        let mut tried=0;
        let attached=self.attached(&d,self.id);
        let already=attached&&self.fits(&d,self.base,true,720)&&current["meetsGap"]==true;
        if !manual.is_null(){
            if !manual.is_object()||!attached{return Err("Choose a stay with a modeled receiver.".into())}
            if manual.as_object().is_some_and(|m|m.keys().any(|k|!matches!(k.as_str(),"root"|"station"))){return Err("Custom preview accepts root and station only.".into())}
            let pos=number(manual,"root",self.root(&d),0.,200.)?;
            if self.cs{d.g.cs_root=pos}else{
                d.g.ss_root=pos;
                d.g.ss_drop=number(manual,"station",d.g.ss_drop,-500.,1000.)?;
            }
            self.reset(&d,&mut scratch);
            if self.tweak{self.fit(&mut d,&mut scratch,6);}
            d.validate()?;
            self.candidate(&d,"custom",&mut results);
            tried=1;
        }else if attached&&!already{
            let mut solved=false;
            let mut changed=false;
            if self.tweak{
                self.fit(&mut d,&mut scratch,6);
                changed=json!(d.tubes.get(self.key).map(|t|&t.bends))!=json!(self.data.tubes.get(self.key).map(|t|&t.bends));
                if changed{
                    tried+=1;
                    solved=self.candidate(&d,"bends",&mut results);
                }
            }
            if !solved{
                let cases:&[&str]=if self.cs{&["inward"]}else{&["inward","farther","nearer"]};
                for &kind in cases{
                    let mut first=false;
                    let mut best:Option<(f64,Design)>=None;
                    for i in 1..=self.limit{
                        let delta=i as f64*self.step;
                        let mut trial=d.clone();
                        match kind{
                            "inward"=>{
                                let pos=self.root(&d)-delta;
                                if pos<0.{break}
                                if self.cs{trial.g.cs_root=pos}else{trial.g.ss_root=pos}
                            }
                            "farther"=>trial.g.ss_drop+=delta,
                            _=>trial.g.ss_drop-=delta,
                        }
                        tried+=1;
                        self.reset(&trial,&mut scratch);
                        if changed{self.fit(&mut trial,&mut scratch,3);}
                        // 90 samples are a strict subset of the production
                        // 720. Never accept on the basis of the coarse pass.
                        if !self.fits(&trial,&scratch,true,90)||!self.fits(&trial,&scratch,true,720){continue}
                        clearance::populate(&trial,&mut scratch);
                        let gap=self.gaps(&trial,&scratch).into_iter().reduce(f64::min).unwrap_or(f64::NEG_INFINITY);
                        if !first{
                            first=true;
                            if self.candidate(&trial,kind,&mut results){break}
                            if gap>=trial.g.min_gap{break}
                            best=Some((gap,trial));
                        }else if gap>=trial.g.min_gap{
                            self.candidate(&trial,"target",&mut results);
                            best=None;
                            break
                        }else if best.as_ref().is_none_or(|(n,_)|gap>*n){best=Some((gap,trial))}
                    }
                    if let Some((_,b))=best{self.candidate(&b,"gap",&mut results);}
                }
            }
        }
        Ok(json!({"tube":self.id,"current":current,"options":results,"tried":tried,"already":already,
            "clear":self.clear,"target":self.data.g.min_gap,"step":self.step,"range":self.step*self.limit as f64,
            "attached":attached,"linked":!self.independent,
            "note":"Comparison only. Check the other side and unmodeled fittings in the actual jig. Unknown ends are not cuts. Clear straight is measured inside the B datum after its deepest cut. Confirm the required die grip separately. A closed contour is not a fabrication approval."}))
    }
}
pub fn preview(d:&Design,args:&Value)->Result<Value,String>{
    let id=["cs","csL","ss","ssL"].into_iter().find(|id|args["tube"]==*id).ok_or("Choose a chainstay or seatstay.")?;
    let cs=id.starts_with("cs");
    let ids=if cs{["cs","csL"]}else{["ss","ssL"]};
    let step=number(args,"step",0.5,0.5,2.)?;
    if ![0.5,1.,2.].contains(&step){return Err("Choose a 0.5, 1 or 2 mm step.".into())}
    let limit=(number(args,"range",32.,0.,50.)?/step).floor() as usize;
    let clear=number(args,"clear",20.,0.,200.)?;
    let tweak=match args.get("bends"){None=>true,Some(v)=>v.as_bool().ok_or("Choose whether to move the bends.")?};
    let base=solve::solve(d)?;
    let key=if d.g.asymmetric{id}else{ids[0]};
    let search=Search{data:d,base:&base,ids,id,key,cs,independent:d.g.asymmetric,tweak,clear,step,limit};
    search.run(&args["manual"])
}
