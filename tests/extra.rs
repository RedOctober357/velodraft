//! Parametric framing, physical holds and shop output for added members.
use serde_json::{Value, json};
use velodraft::{
    collection, extra, form, guide,
    math::unit,
    miter,
    model::Design,
    project::{new_bike, normalize, parse_doc, solve_doc, update},
    setups, shop,
};

#[test]
fn import_confirmed_straight_members_and_keep_matching_mounts() {
    let xml = r#"<properties><entry key="FCD textfield">450</entry><entry key="Head angle">65</entry>
      <entry key="EXTRATUBEDA0">231</entry><entry key="EXTRATUBEDB0">373</entry>
      <entry key="EXTRATUBEENDA0">1</entry><entry key="EXTRATUBEENDB0">0</entry>
      <entry key="Extra tube diameterTNDM0">22.2</entry><entry key="W1EXTRATUBETNDM0">0.84</entry>
      <entry key="EXTRATUBEDA1">490</entry><entry key="EXTRATUBEDB1">325</entry>
      <entry key="EXTRATUBEENDA1">0</entry><entry key="EXTRATUBEENDB1">1</entry>
      <entry key="Extra tube diameterTNDM1">25.4</entry><entry key="W1EXTRATUBETNDM1">0.9</entry>
      <entry key="Display WATERBOTTLES">true</entry><entry key="bottle EXTRATUBETNDM10 X">120</entry>
      <entry key="bottle EXTRATUBETNDM10 show">true</entry>
      <entry key="EXTRATUBEDA2">250</entry><entry key="EXTRATUBEENDA2">7</entry>
      <entry key="EXTRATUBEISBENTTNDM2">true</entry></properties>"#;
    let f = velodraft::interchange::read(xml, None).unwrap();
    let d = f.design;
    assert!(d.g.brace);
    close(d.g.brace_a, 231.);
    close(d.g.brace_b, 373.);
    close(d.tubes["brace"].wall, 0.84);
    assert_eq!(d.extra_tubes.len(), 1);
    assert_eq!(d.extra_tubes[0].a.tube, "dt");
    close(d.extra_tubes[0].b.at, 325.);
    close(d.tubes["x1"].h, 25.4);
    close(d.tubes["x1"].wall, 0.9);
    assert_eq!(d.mounts.len(), 1);
    assert_eq!(d.mounts[0].tube, "x1");
    assert!(d.mounts[0].enabled);
    assert!(f.warnings.iter().any(|w| w.contains("Extra tube 3")));
}

fn trail() -> Value {
    new_bike(&json!({"bike":"trail"})).unwrap()
}
fn data(doc: &Value) -> Design {
    serde_json::from_value(doc["design"].clone()).unwrap()
}
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-5, "{a} != {b}")
}
fn rail() -> Value {
    json!({"id":"x1","a":{"tube":"st","at":260},"b":{"tube":"dt","at":416}})
}
fn end(id: &str, angle: f64) -> Value {
    json!({"id":id,"a":{"tube":"st","at":245},"b":{"tube":"free","angle":angle,"at":190}})
}
fn add(v: &Value, list: Value) -> Value {
    update(v, &json!({"extraTubes":list})).unwrap()
}

#[test]
fn midtube_reaches_both_hosts_and_gets_two_real_wraps_and_stock_lengths() {
    let base = trail();
    assert!(base["design"].get("extraTubes").is_none());
    let doc = add(&base, json!([rail()]));
    assert_eq!(doc["version"], 12);
    assert_eq!(doc["design"]["tubes"]["x1"]["label"], "Extra tube 1");
    let d = data(&doc);
    let before = solve_doc(&base).unwrap();
    let s = solve_doc(&doc).unwrap();
    let m = &s.tubes["x1"];
    close(m.a.distance(form::at_d(&s.tubes["st"], 260.)), 0.);
    close(m.b.distance(form::at_d(&s.tubes["dt"], 416.)), 0.);
    assert_eq!(s.p["x1A"], m.a);
    assert_eq!(s.p["x1B"], m.b);
    close(s.m["x1Length"], m.length);
    assert_eq!(m.target_a, "st");
    assert_eq!(m.target_b, "dt");
    assert!(m.pattern_ok, "{:?}", s.issues);
    assert!(m.trim_a > 0. && m.trim_b > 0. && m.stock_plan.stock_ok);
    close(m.blank, m.length - m.trim_a - m.trim_b);
    close(s.m["frameMass"] - before.m["frameMass"], m.mass);
    assert!(s.m["bareFrameMass"] > before.m["bareFrameMass"]);
    let patterns = miter::all(&d, &s)
        .into_iter()
        .filter(|p| p.id == "x1")
        .collect::<Vec<_>>();
    assert_eq!(patterns.len(), 2);
    for (i, p) in patterns.iter().enumerate() {
        assert!(p.issue.is_none());
        assert_eq!(p.guide_id, if i == 0 { "X1 A" } else { "X1 B" });
        assert_eq!(p.into, if i == 0 { "st" } else { "dt" });
        assert!(p.setups[0].hole_saw.is_some());
        assert!(p.hi > p.lo && p.width > 0.);
    }
    assert!(
        !guide::mesh(&patterns[0], &guide::Options::default(), 0)
            .unwrap()
            .is_empty()
    );
    let cut = shop::schedules(&d, &s, &json!({"fromTips":true}));
    close(cut["x1"]["total"].as_f64().unwrap(), m.blank);
    let card = collection::card(&doc).unwrap();
    assert!(
        card["frame"]
            .as_array()
            .unwrap()
            .iter()
            .any(|p| p["id"] == "x1")
    );
    assert_eq!(parse_doc(&doc.to_string(), "Saved").unwrap(), doc);
}

#[test]
fn free_end_stays_square_and_pitch_follows_a_locked_swap() {
    let doc = add(&trail(), json!([end("x5", -12.)]));
    let d = data(&doc);
    let s = solve_doc(&doc).unwrap();
    let m = &s.tubes["x5"];
    close((m.b - m.a).distance(unit(-12.) * 190.), 0.);
    assert!(m.target_b.is_empty());
    close(m.b_angle, 90.);
    close(m.trim_b, 0.);
    assert!(miter::pattern(&d, &s, "x5", true, 360).is_none());
    assert!(
        miter::pattern(&d, &s, "x5", false, 360)
            .unwrap()
            .issue
            .is_none()
    );
    let locked = setups::action(&doc, &json!({"action":"lock"})).unwrap();
    assert_eq!(locked["version"], 12);
    assert!(update(&locked, &json!({"extraTubes":[end("x5",15.)]})).is_err());
    assert!(update(&locked, &json!({"extraTubes":[]})).is_err());
    assert!(update(&locked, &json!({"tubes":{"x5":{"h":23}}})).is_err());
    let proposal = add(&doc, json!([end("x5", 5.)]));
    assert!(setups::adopt(&locked, &proposal).is_err());
    let swapped = update(
        &locked,
        &json!({"choices":{"fork":"lyrik150"},"g":{"sag":30.}}),
    )
    .unwrap();
    let next = solve_doc(&swapped).unwrap();
    let pitch = s.m["headAngle"] - next.m["headAngle"];
    assert!(pitch.abs() > 0.01);
    close(next.tubes["x5"].angle, m.angle + pitch);
    close(next.tubes["x5"].length, m.length);
    close(next.tubes["x5"].a_angle, m.a_angle);
}

#[test]
fn editable_stock_paint_and_measured_mass_are_keyed_by_id_and_removed_together() {
    let base = update(
        &trail(),
        &json!({"tubes":{"brace":{"label":"Custom brace","h":38.1,"h2":38.1}}}),
    )
    .unwrap();
    let doc = update(
        &base,
        &json!({
            "extraTubes":[rail()],
            "tubes":{"x1":{"label":"Lower rail","wall":0.9,"h":21.7,"h2":21.7}},
            "style":{"paintTubes":{"x1":"#597632"}},
            "weights":{"tube.x1":188}
        }),
    )
    .unwrap();
    assert_eq!(doc["style"]["paintTubes"]["x1"], "#597632");
    let s = solve_doc(&doc).unwrap();
    let report = json!(s.weights);
    let item = report["items"]
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["key"] == "tube.x1")
        .unwrap();
    assert_eq!(item["label"], "Lower rail");
    close(item["grams"].as_f64().unwrap(), 188.);
    assert_eq!(item["frame"], true);
    let again = add(&doc, json!([end("x7", 22.), rail()]));
    assert_eq!(again["design"]["tubes"]["x1"]["label"], "Lower rail");
    let empty = add(&again, json!([]));
    assert!(empty["design"]["tubes"].get("x1").is_none());
    assert!(empty["design"]["weights"].get("tube.x1").is_none());
    assert!(empty["style"]["paintTubes"].get("x1").is_none());
    assert_eq!(empty["version"], base["version"]);
    let new = add(&empty, json!([rail()]));
    assert_eq!(new["design"]["tubes"]["x1"]["label"], "Extra tube 1");
    close(new["design"]["tubes"]["x1"]["h"].as_f64().unwrap(), 25.4);
}

#[test]
fn earlier_bent_host_uses_developed_distance_from_either_end() {
    let mut root = rail();
    root["id"] = json!("x7");
    let first = update(
        &trail(),
        &json!({
            "extraTubes":[root],
            "tubes":{"x7":{"mode":"points","bends":[{"at":50,"rise":35,"radius":85}]}}
        }),
    )
    .unwrap();
    let s = solve_doc(&first).unwrap();
    let host = &s.tubes["x7"];
    let bend = &host.bends[0];
    let station = bend.run + 0.5 * bend.arc;
    let child = json!({"id":"x1","a":{"tube":"x7","at":host.length-station,"fromB":true},"b":{"tube":"tt","at":200,"fromB":true}});
    let doc = add(&first, json!([root, child]));
    let with_child = solve_doc(&doc).unwrap();
    let x = &with_child.tubes["x1"];
    close(x.a.distance(form::at_d(host, station)), 0.);
    close(
        x.b.distance(form::at_d(&s.tubes["tt"], s.tubes["tt"].length - 200.)),
        0.,
    );
    assert!(x.a.distance(host.a.lerp(host.b, 0.5)) > 20.);
    assert_eq!(x.target_a, "x7");
    assert!(update(&doc, &json!({"extraTubes":[child]})).is_err());
    assert!(update(&doc, &json!({"extraTubes":[child,root]})).is_err());
    let run = shop::schedules(&data(&doc), &with_child, &json!({}));
    assert_eq!(run["x7"]["rows"].as_array().unwrap().len(), 1);
}

#[test]
fn graph_and_station_errors_never_silently_snap_to_an_end() {
    let base = trail();
    for bad in [
        json!({"id":"x0","a":{"tube":"st","at":11},"b":{"tube":"dt","at":90}}),
        json!({"id":"x9","a":{"tube":"st","at":11},"b":{"tube":"dt","at":90}}),
        json!({"id":"x1","a":{"tube":"x1","at":20},"b":{"tube":"dt","at":40}}),
        json!({"id":"x1","a":{"tube":"brace","at":20},"b":{"tube":"dt","at":40}}),
        json!({"id":"x1","a":{"tube":"st","at":4000},"b":{"tube":"dt","at":40}}),
        json!({"id":"x1","a":{"tube":"st","at":120},"b":{"tube":"st","at":120}}),
        json!({"id":"x1","a":{"tube":"free","at":30,"angle":55},"b":{"tube":"dt","at":40}}),
        json!({"id":"x1","a":{"tube":"st","at":30},"b":{"tube":"free","at":100}}),
        json!({"id":"x1","a":{"tube":"st","at":30},"b":{"tube":"free","angle":22,"at":-1}}),
        json!({"id":"x1","a":{"tube":"st","at":30,"fromA":false},"b":{"tube":"dt","at":40}}),
    ] {
        assert!(
            update(&base, &json!({"extraTubes":[bad]})).is_err(),
            "accepted {bad}"
        )
    }
    assert!(update(&base, &json!({"extraTubes":[rail(),rail()]})).is_err());
    assert!(
        update(
            &base,
            &json!({"extraTubes":[rail()],"g":{"downPresent":false}})
        )
        .is_err()
    );
    assert!(update(&base, &json!({"tubes":{"x1":{"h":21}}})).is_err());
    assert!(
        update(
            &base,
            &json!({"extraTubes":[rail()],"tubes":{"x1":{"wall":25}}})
        )
        .is_err()
    );
    let mut raw = base.clone();
    raw["design"]["tubes"]["x1"] = json!(extra::default_profile("x1"));
    assert!(normalize(raw).is_err());
}

#[test]
fn workshop_backups_keep_die_presets_first_ends_scopes_and_job_operations() {
    use velodraft::{shop_tools, workshop};
    let mut backup = workshop::BASE.clone();
    backup["shop"]["chosen"] = json!({"x1":"skip","x12":"skip","x13":"skip","x83":"skip"});
    backup["packets"] = json!({"selected":{"scope":"x1","wraps":true},"presets":[{"name":"Guide","sections":{"scope":"x8","guides":true}}]});
    let hash = "f".repeat(64);
    let record = json!({
        "version":1,"name":"Workshop test","scope":"Full","at":1,"mode":"full",
        "sheets":[hash,hash],"pages":2,"id":hash,
        "layout":{"scope":"all","sections":["cut","wraps"],"byTube":true,"longWraps":false,
                  "paper":"Letter","margin":10,"overlap":10}
    });
    let edition = json!({
        "key":"revision-a","at":"2026-01-01","signature":hash,"shop":backup["shop"],"print":backup["print"],"record":record,
        "hardware":[],"orders":{"x1":"B","x8":"A"},"paired":false,
        "ops":[{"id":"x1.cut","tube":"x1","title":"Rail","details":["A into seat tube"],"hash":hash}]
    });
    backup["book"] = json!({
        "version":1,"bends":[],"scale":[],"calibrations":[],
        "jobs":[{"key":"test","ref":"01","project":"test","date":"2026-01-01","editions":[edition],"entries":[]}]
    });
    workshop::check(&backup).unwrap();
    let shared = shop_tools::shared(&backup["shop"]).unwrap();
    assert_eq!(shared["chosen"]["x83"], "skip");
    let mut bad = backup.clone();
    bad["shop"]["chosen"]["x84"] = json!("skip");
    assert!(workshop::check(&bad).is_err());
    bad = backup.clone();
    bad["packets"]["selected"]["scope"] = json!("x9");
    assert!(workshop::check(&bad).is_err());
    bad = backup;
    bad["book"]["jobs"][0]["editions"][0]["orders"]["x9"] = json!("B");
    assert!(workshop::check(&bad).is_err())
}

#[test]
fn eight_slots_have_distinct_guide_marks_and_keep_their_own_profile() {
    let specs = (1..=8)
        .map(|i| {
            let mut row = end(&format!("x{i}"), 14.);
            row["a"]["at"] = json!(60 + i * 34);
            row["b"]["at"] = json!(80);
            row
        })
        .collect::<Vec<_>>();
    let doc = add(&trail(), json!(specs));
    let s = solve_doc(&doc).unwrap();
    let d = data(&doc);
    for i in 1..=8 {
        let id = format!("x{i}");
        assert!(extra::active(&d, &id));
        close(s.tubes[&id].length, 80.);
        assert_eq!(guide::code(&id, false), format!("X{i} A"));
        assert_eq!(guide::code(&id, true), format!("X{i} B"));
        assert_eq!(d.tubes[&id].label, format!("Extra tube {i}"));
    }
    assert!(!extra::valid_id("x01") && !extra::valid_id("x9"));
    let mut ninth = specs;
    ninth.push(end("x9", 0.));
    assert!(update(&doc, &json!({"extraTubes":ninth})).is_err())
}

#[test]
fn a_curved_host_reports_real_face_room_and_holds_a_cut_near_its_end() {
    let mut support = rail();
    support["id"] = json!("x4");
    let base = update(
        &trail(),
        &json!({
            "extraTubes":[support],
            "tubes":{"x4":{"mode":"points","bends":[{"at":50,"rise":28,"radius":125}]}}
        }),
    )
    .unwrap();
    let s = solve_doc(&base).unwrap();
    let host = &s.tubes["x4"];
    assert!(host.pattern_ok, "{:?}", s.issues);
    let bend = &host.bends[0];
    let mid = bend.run + bend.arc / 2.;
    let make = |station: f64| {
        update(&base,&json!({
        "extraTubes":[support,{"id":"x1","a":{"tube":"x4","at":station},"b":{"tube":"free","at":105,"angle":90}}],
        "tubes":{"x1":{"h":12.7,"w":12.7,"h2":12.7,"w2":12.7}}
    })).unwrap()
    };
    let middle = make(mid);
    let pattern = miter::pattern(
        &data(&middle),
        &solve_doc(&middle).unwrap(),
        "x1",
        false,
        720,
    )
    .unwrap();
    assert!(pattern.issue.is_none(), "{:?}", pattern.issue);
    assert!(pattern.face_margin.unwrap() > 100.);
    let near = make(host.stock_plan.deep_a);
    let cut = miter::pattern(&data(&near), &solve_doc(&near).unwrap(), "x1", false, 720).unwrap();
    assert!(cut.issue.is_some());
    assert!(guide::mesh(&cut, &guide::Options::default(), 0).is_err());
}

#[test]
fn short_receivers_hidden_hosts_and_bad_brace_positions_are_held() {
    let spec = json!({"id":"x4","a":{"tube":"brace","at":130},"b":{"tube":"tt","at":230}});
    let doc = update(
        &trail(),
        &json!({
            "g":{"brace":true,"braceA":175,"braceB":247},
            "extraTubes":[spec]
        }),
    )
    .unwrap();
    let s = solve_doc(&doc).unwrap();
    close(
        s.tubes["x4"]
            .a
            .distance(form::at_d(&s.tubes["brace"], 130.)),
        0.,
    );
    assert!(update(&doc, &json!({"g":{"topPresent":false}})).is_err());
    assert!(update(&doc, &json!({"g":{"brace":false}})).is_err());
    assert!(update(&doc, &json!({"g":{"braceA":1900}})).is_err());
    let small = add(
        &trail(),
        json!([
            end("x1",0.),
            {"id":"x2","a":{"tube":"x1","at":3,"fromB":true},"b":{"tube":"free","at":100,"angle":90}}
        ]),
    );
    let x = solve_doc(&small).unwrap();
    assert!(!x.tubes["x2"].pattern_ok);
    assert!(x.tubes["x2"].rim_a.is_none())
}

#[test]
fn measured_sections_follow_the_same_crop_and_mass_model() {
    let doc = update(
        &trail(),
        &json!({
            "extraTubes":[rail()],
            "tubes":{"x1":{"stock":650,"loss":0,"crop":52,"rawButts":true,
                "sections":[
                    {"at":0,"shape":"oval","h":24,"w":20},
                    {"at":145,"shape":"oval","h":24,"w":20},
                    {"at":238,"shape":"round","h":21,"w":21},
                    {"at":650,"shape":"round","h":21,"w":21}
                ]}}
        }),
    )
    .unwrap();
    let s = solve_doc(&doc).unwrap();
    let m = &s.tubes["x1"];
    assert!(m.form_ok && m.pattern_ok, "{:?}", s.issues);
    close(m.stock_origin.unwrap() + m.trim_a, 52.);
    close(m.section_at(0.).h, 24.);
    close(m.section_at(0.).w, 20.);
    close(m.section_at(m.length).h, 21.);
    assert!(m.mass > m.cut_mass && m.cut_mass > 0.);
    assert!(m.rim_a.is_some() && m.rim_b.is_some());
    assert!(update(&doc, &json!({"tubes":{"x1":{"h":30}}})).is_err())
}

#[test]
fn hosts_for_cables_and_frame_bags_share_the_solved_member() {
    let doc = update(
        &trail(),
        &json!({
            "extraTubes":[rail()],
            "bags":[{"kind":"full"}],
            "routes":[{"tube":"x1","offset":145,"fromB":false}],
            "cables":{"power":{"pins":[{"target":"x1","at":0.4}]}}
        }),
    )
    .unwrap();
    let s = solve_doc(&doc).unwrap();
    assert!(s.bags[0].warnings.iter().any(|w| w.contains("x1")));
    assert!(s.routes[0].mark.is_some());
    assert!(update(&doc, &json!({"extraTubes":[]})).is_err());
    assert!(update(&doc, &json!({"extraTubes":[],"routes":[]})).is_err());
    assert!(
        update(
            &doc,
            &json!({"extraTubes":[],"routes":[],"cables":{"power":null}})
        )
        .is_ok()
    )
}

#[test]
fn free_member_cannot_output_a_wrap_through_the_far_end() {
    let mut short = end("x1", 0.);
    short["b"]["at"] = json!(8);
    let doc = add(&trail(), json!([short]));
    let s = solve_doc(&doc).unwrap();
    let m = &s.tubes["x1"];
    assert!(!m.pattern_ok && !m.stock_plan.stock_ok);
    assert!(m.rim_a.is_none());
    let pat = miter::pattern(&data(&doc), &s, "x1", false, 720).unwrap();
    assert!(pat.issue.is_some());
    assert!(guide::mesh(&pat, &guide::Options::default(), 0).is_err());
}

#[test]
fn crossing_members_and_tire_reach_produce_reviewable_warnings() {
    let mut long = end("x2", 0.);
    long["b"]["at"] = json!(900);
    let doc = add(&trail(), json!([rail(), long]));
    let s = solve_doc(&doc).unwrap();
    let alerts = s
        .issues
        .iter()
        .filter(|i| i.area == "x2")
        .map(|i| i.text.as_str())
        .collect::<Vec<_>>()
        .join(" ");
    assert!(alerts.contains("Down tube"), "{alerts}");
    assert!(alerts.contains("front tire"), "{alerts}");
}

#[test]
fn suspension_clearance_includes_the_extra_frame_members() {
    use velodraft::linkage::{clearance, motion::Mechanism};
    let base = new_bike(&json!({"bike":"trail","layout":"horst"})).unwrap();
    let d0 = data(&base);
    let s0 = solve_doc(&base).unwrap();
    let p = &d0.linkage.as_ref().unwrap().points;
    let shock = velodraft::linkage::v(p["E"]).lerp(velodraft::linkage::v(p["F"]), 0.5);
    let a = form::at_d(&s0.tubes["st"], 215.);
    let mut cross = end("x1", (shock - a).angle());
    cross["a"]["at"] = json!(215);
    let doc = add(&base, json!([cross]));
    let s = solve_doc(&doc).unwrap();
    let d = data(&doc);
    let mech = Mechanism::new(d.linkage.as_ref().unwrap(), s.p["rear"]).unwrap();
    let gaps = clearance::evaluate(&d, &s, &mech).unwrap();
    assert!(
        gaps.iter().any(|g| g.check.contains("Shock / frame")
            && g.detail.contains("Extra tube 1")
            && g.value <= 0.),
        "{:?}",
        gaps.iter()
            .filter(|g| g.check.contains("Shock / frame"))
            .collect::<Vec<_>>()
    );
}

#[test]
fn mounted_boss_rows_and_accessory_mockups_use_real_x_tube_stations() {
    let base = add(&trail(), json!([rail()]));
    let spec = json!({"tube":"x1","offset":92,"width":60,"length":145,"base":35,"load":"brad","rail":3,"slide":15});
    let built = update(&base, &json!({"mounts":[spec]})).unwrap();
    let s = solve_doc(&built).unwrap();
    let row = &s.mounts[0];
    assert_eq!(row.marks.len(), 2);
    close(row.marks[0].a, 92.);
    close(row.marks[1].a, 156.);
    close(
        row.marks[0].skin.distance(form::at_d(&s.tubes["x1"], 92.)),
        12.7,
    );
    close(s.m["bossCount"], 2.);
    assert!(row.envelope.is_some());
    let trial = update(
        &base,
        &json!({"mounts":[{"tube":"dt","mockup":true,"offset":205,"length":235}]}),
    )
    .unwrap();
    let x = solve_doc(&trial).unwrap();
    assert!(x.mounts[0].marks.is_empty() && x.mounts[0].proposed.len() == 2);
    assert_eq!(x.mounts[0].gap, Some(0.));
    assert_eq!(x.mounts[0].nearest, "x1");
}

#[test]
fn disabled_rows_fittings_and_pins_still_protect_their_host() {
    let doc = add(&trail(), json!([rail()]));
    let remove = json!({"extraTubes":[]});
    for hold in [
        json!({"mounts":[{"tube":"x1","enabled":false}]}),
        json!({"mounts":[{"tube":"x1","enabled":false,"mockup":true}]}),
        json!({"routes":[{"tube":"x1","enabled":false}]}),
        json!({"cables":{"power":{"hidden":true,"pins":[{"target":"x1","at":0.4}]}}}),
    ] {
        let placed = update(&doc, &hold).unwrap();
        let message = update(&placed, &remove).unwrap_err();
        assert!(
            message.contains("X1") && message.contains("before removing"),
            "{message}"
        );
        assert!(
            update(
                &placed,
                &json!({"extraTubes":[],"mounts":[],"routes":[],"cables":{"power":null}})
            )
            .is_ok()
        );
    }
}
