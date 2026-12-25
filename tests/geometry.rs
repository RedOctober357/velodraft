use velodraft::{model::Design,solve::solve,math::*,miter,guide,interchange};
fn close(v:f64,target:f64){assert!((v-target).abs()<1e-6,"{v} vs {target}")}
#[test]
fn built_in_frame_has_no_conflicts(){
    let s=solve(&Design::default()).unwrap();
    assert!(s.issues.is_empty(),"{:?}",s.issues);
    close(s.m["reach"],385.);
    close(s.m["stack"],575.);
    close(s.m["bbHeight"],278.);
    close(s.p["front"].x-s.p["rear"].x,s.m["wheelbase"]);
    close(s.p["rear"].len(),430.);
    assert!(s.m["frameMass"]>1200. && s.m["frameMass"]<3000.);
}
#[test]
fn front_end_constraints_close_without_motion(){
    let mut d=Design::default();let s=solve(&d).unwrap();
    let v=&s.m;
    for method in ["front","horizontal","bar","triangle","hands","top","actual","wheelbase","stack"]{
        let g=&mut d.g;
        g.front_mode=method.to_owned();
        g.front_center=v[if method=="wheelbase"{"wheelbase"}else{"frontCenter"}];
        g.front_x=v["frontX"];g.head_length=v["headLength"];
        g.top_angle=v["topAngle"];g.top_length=v[if method=="actual"{"actualTop"}else{"topLength"}];
        g.hand_angle=v["handAngle"];g.hand_distance=v["handDistance"];
        g.bar_x=v["barX"];g.bar_y=v["barY"];g.compartment=v["compartment"];g.bar_distance=v["barDistance"];
        let a=solve(&d).unwrap();
        for name in ["reach","stack","headLength","topLength","wheelbase","trail","barY"]{
            close(a.m[name],v[name]);
        }
    }
}
#[test]
fn mixed_wheels_share_ground(){
    let mut d=Design::default();
    d.g.rear_dia=696.;d.g.rear_bsd=584.;d.g.front_dia=758.;
    let s=solve(&d).unwrap();
    close(s.p["rear"].y-348.,s.p["front"].y-379.);
    close(s.m["bbHeight"],275.);
}
#[test]
fn rear_constraints_preserve_wheelbase(){
    let mut d=Design::default(); let s=solve(&d).unwrap();
    for mode in ["gap","axle","horizontal"]{
        d.g.rear_mode=mode.into();
        d.g.wheel_gap=s.m["wheelGap"];d.g.axle_to_seat=s.m["axleToSeat"];d.g.chain_x=s.m["chainX"];
        let b=solve(&d).unwrap();
        close(b.m["wheelbase"],s.m["wheelbase"]);close(b.m["seatOffset"],s.m["seatOffset"]);
    }
}
#[test]
fn mirrored_stays_retain_developed_marks(){
    let d=Design::default();let s=solve(&d).unwrap();
    let a=&s.tubes["cs"];let b=&s.tubes["csL"];
    close(a.length,b.length);
    for (u,w) in a.stations.iter().zip(&b.stations){
        close(u.p.x,w.p.x);close(u.p.y,w.p.y);close(u.p.z,-w.p.z);
    }
    let first=&a.bends[0];let second=&a.bends[1];
    close(first.run,95.);
    close(first.arc,114.3*6_f64.to_radians());
    close(second.run,first.run+first.arc+155.);
    close(second.rotation.abs(),180.);
    close(second.turn,8.);
    close(first.start.distance(first.center),first.radius);
    close(first.end.distance(first.center),first.radius);
}
#[test]
fn clock_and_contour_are_in_the_same_frame(){
    let mut d=Design::default();
    let t=d.tubes.get_mut("ht").unwrap();t.h=50.;t.h2=50.;t.w=50.;t.w2=50.;
    let s=solve(&d).unwrap();
    for b in [false,true]{
        let pattern=miter::pattern(&d,&s,"tt",b,720).unwrap();
        assert!(pattern.issue.is_none());
        let setup=&pattern.setups[0];
        close(setup.angle+setup.tilt,90.);
        close(pattern.width,31.8*std::f64::consts::PI);
        close(pattern.points[0][1],pattern.points[720][1]);
        close(setup.stripe,0.);
        close(setup.drive,if b{270.}else{90.});
        let tt=&s.tubes["tt"];let into=&s.tubes[&pattern.into];
        let p=if b{tt.b}else{tt.a};
        let dir=(tt.b-tt.a).norm();
        let axis=(into.b-into.a).norm();
        for (i,[_,v]) in pattern.points.iter().enumerate(){
            let angle=(i as f64/2.).to_radians();
            let point=p+dir.perp()*(15.9*angle.cos())+Z*(15.9*angle.sin())+setup.direction* *v;
            let u=point-into.a;
            close((u-axis*u.dot(axis)).len(),setup.diameter/2.);
        }
    }
}
#[test]
fn guides_have_oppositely_paired_edges_and_print_flat(){
    use std::collections::HashMap;
    let d=Design::default();let s=solve(&d).unwrap();
    for end in [false,true]{
        let pattern=miter::pattern(&d,&s,"tt",end,720).unwrap();
        for split in [true,false]{
            let o=guide::Options{split,..Default::default()};
            for part in 0..if split{2}else{1}{
                let mesh=guide::mesh(&pattern,&o,part).unwrap();
                let mut edges=HashMap::new();
                let mut vol=0.;
                for &[a,b,c] in &mesh {
                    let key=|p:V|[p.x,p.y,p.z].map(|v|(v*1e6).round() as i64);
                    for (p,q) in [(a,b),(b,c),(c,a)]{
                        assert!(p.z>=0.);
                        assert!(edges.insert((key(p),key(q)),1).is_none());
                    }
                    vol+=a.dot(b.cross(c))/6.;
                }
                assert!(vol>0.);
                for (a,b) in edges.keys(){assert!(edges.contains_key(&(*b,*a)));}
                let binary=guide::stl(&mesh,"test");
                assert_eq!(binary.len(),84+50*mesh.len());
                // Slicers see f32 coordinates. Check the serialized part,
                // including the raised ID on each half, for edge collapse.
                let mut directed=std::collections::HashSet::new();
                for tri in binary[84..].chunks_exact(50){
                    let get=|k:usize|-> [u32;3]{
                        [0,4,8].map(|j|{
                            let i=12+k*12+j;
                            let v=f32::from_le_bytes(tri[i..i+4].try_into().unwrap());
                            assert!(v.is_finite());
                            if v==0.{0}else{v.to_bits()}
                        })
                    };
                    let (a,b,c)=(get(0),get(1),get(2));
                    for (x,y) in [(a,b),(b,c),(c,a)]{
                        assert_ne!(x,y);
                        assert!(directed.insert((x,y)));
                    }
                }
                for (x,y) in &directed{assert!(directed.contains(&(*y,*x)));}
                let mut without_id=pattern.clone();
                without_id.guide_id.clear();
                assert!(guide::mesh(&without_id,&o,part).unwrap().len()<mesh.len());
                for small in [guide::Options{body:19.99,..o.clone()},guide::Options{ring:true,..o.clone()}]{
                    assert_eq!(guide::mesh(&without_id,&small,part).unwrap().len(),guide::mesh(&pattern,&small,part).unwrap().len());
                }
            }
        }
    }
}
#[test]
fn malformed_input_is_rejected(){
    assert!(interchange::properties(r#"<!DOCTYPE properties [<!ENTITY test "x">]><properties/>"#).is_err());
    let mut d=Design::default();d.g.stack=100.;
    assert!(solve(&d).is_err());
    d.g.stack=610.;d.g.chainstay=30.;
    assert!(solve(&d).is_err());
}



#[test]
fn rear_gap_tracks_the_shell_and_inverse_size_uses_the_same_limit(){
    let mut d=Design::default();
    let b=d.tubes.get_mut("bb").unwrap();
    b.h=55.;b.w=55.;b.h2=55.;b.w2=55.;
    d.g.seat_angle=90.;
    let s=solve(&d).unwrap();
    assert!(s.m["seatTireGap"]>s.m["bbTireGap"]);
    close(s.m["wheelGap"],s.m["chainstay"]-27.5-d.g.rear_dia/2.);
    close(s.p["gapFrame"].len(),27.5);
    d.g.rear_mode="gap".to_string();
    d.g.wheel_gap=s.m["wheelGap"]+6.;
    let t=solve(&d).unwrap();
    close(t.m["chainstay"],s.m["chainstay"]+6.);
    close(t.m["wheelGap"],d.g.wheel_gap);
    d.g.bb_present=false;
    let u=solve(&d).unwrap();
    close(u.m["gapAtBB"],0.);
    close(u.m["seatTireGap"],d.g.wheel_gap);
    assert!(u.m["chainstay"]<t.m["chainstay"]);
}

