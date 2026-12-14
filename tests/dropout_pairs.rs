use serde_json::{Value, json};
use velodraft::project::{new_bike, solve_doc, update};

fn pair(offset: f64, mixed: bool) -> Value {
    let tube = |od: f64| json!({"bends":[],"h":od,"w":od,"h2":od,"w2":od,"wall":0.9,"wa":0.9,"wb":0.9,"la":0.,"lb":0.});
    let parts=["cs","csL","ss","ssL"].map(|id|{
        let cs=id.starts_with("cs");
        let socket=mixed&&!cs;
        json!({"id":id,"end":"A","kind":if socket{"socket"}else{"plug"},"diameter":if cs{17.}else if socket{16.3}else{14.},"depth":14.,"gap":0.25,"wall":if socket{1.8}else{0.},"datum":"cut","draft":false,"name":"Test"})
    });
    new_bike(
        &json!({"bike":"trail","patch":{"g":{"csEndX":24.,"csEndY":-7.,"csInset":4.,
    "ssEndX":23.,"ssEndY":-12.,"ssInset":offset,"sliderModel":"fixed","asymmetric":false},
    "tubes":{"cs":tube(19.),"ss":tube(16.)},"stayJoints":parts}}),
    )
    .unwrap()
}

#[test]
fn oblique_crossing_has_common_point_in_both_tube_walls_and_holds_both_hands() {
    for mixed in [true, false] {
        let d = pair(4., mixed);
        let s = solve_doc(&d).unwrap();
        assert_eq!(s.stay_joints.len(), 4);
        for f in &s.stay_joints {
            let id = &f.spec.id;
            let pair = f.pair.as_ref().unwrap();
            let p = pair.point.expect("physical wall crossing");
            let center = p - f.cut;
            let along = center.dot(f.tangent);
            let radial = (center - f.tangent * along).len();
            let other = s.stay_joints.iter().find(|g| g.spec.id == pair.id).unwrap();
            assert_eq!(id.ends_with('L'), pair.id.ends_with('L'));
            assert!(p.distance(other.pair.as_ref().unwrap().point.unwrap()) < 1e-8);
            assert!(f.tube_od / 2. - f.gauge < radial && radial < f.tube_od / 2.);
            assert!(along > 0. && along < pair.span);
            assert!(pair.gap_bound.is_none());
            assert!(f.holds[0].contains("Tube walls overlap"));
            assert!(!s.tubes[id].stock_plan.stock_ok && !s.tubes[id].pattern_ok);
        }
    }
}

#[test]
fn same_side_projection_different_depth_is_not_a_collision() {
    let d = pair(40., true);
    let s = solve_doc(&d).unwrap();
    let reference = solve_doc(&pair(4., true)).unwrap();
    for f in &s.stay_joints {
        let pair = f.pair.as_ref().unwrap();
        assert!(pair.point.is_none());
        let gap = pair.gap_bound.unwrap();
        assert!(gap > 5. && gap <= 36.);
        assert!(!f.holds.iter().any(|h| h.contains("Tube walls")));
        assert!((f.cut.side() - reference.tubes[&f.spec.id].a.side()).len() < 0.00001);
    }
}

#[test]
fn an_oval_bound_is_not_a_proven_clash_and_the_other_side_stays_independent() {
    let base = pair(4., true);
    let d=update(&base,&json!({"g":{"asymmetric":true,"leftCsX":24.,"leftCsY":-10.,"leftCsInset":2.,"leftSsX":19.,"leftSsY":32.,"leftSsInset":5.},
        "tubes":{"ss":{"h":18.,"w":16.,"h2":17.,"w2":15.}}})).unwrap();
    let s = solve_doc(&d).unwrap();
    for f in &s.stay_joints {
        let pair = f.pair.as_ref().unwrap();
        assert!(pair.point.is_none());
        assert_eq!(pair.gap_bound.is_some(), f.spec.id.ends_with('L'));
        if pair.gap_bound.is_none() {
            assert!(f.notes.iter().any(|t| t.contains("could not be separated")));
        }
    }
}
