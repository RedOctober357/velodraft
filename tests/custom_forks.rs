use serde_json::{json, Value};
use velodraft::{
    fork, guide,
    math::*,
    miter,
    model::Design,
    project::{new_bike, normalize, solve_doc, update},
    shop, shop_tools,
};
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-5, "{a} != {b}")
}
fn data(doc: &Value) -> Design {
    serde_json::from_value(doc["design"].clone()).unwrap()
}
fn frame() -> Value {
    new_bike(&json!({"bike":"trail"})).unwrap()
}
fn build(kind: &str, tip: &str) -> Value {
    update(&frame(), &json!({"forkBuild":{"kind":kind,"dropout":tip}})).unwrap()
}
#[test]
fn preserves_installed_pose_and_toggles() {
    for layout in [None, Some("horst"), Some("six")] {
        let mut args = json!({"bike":"trail"});
        if let Some(tag) = layout {
            args["layout"] = json!(tag)
        }
        let a = new_bike(&args).unwrap();
        let s = solve_doc(&a).unwrap();
        let b = update(&a, &json!({"forkBuild":{}})).unwrap();
        assert_eq!(b["version"], 3);
        assert!(b["hardware"]["choices"].get("fork").is_none());
        assert_eq!(b, normalize(b.clone()).unwrap());
        let q = solve_doc(&b).unwrap();
        let g = &data(&b).g;
        assert_eq!(g.fork_type, "rigid");
        assert_eq!(g.fork_mode, "axial");
        close(g.sag, 0.);
        close(g.travel, 0.);
        for k in ["front", "crown", "htBottom", "bar", "hands", "steerTop"] {
            close(s.p[k].distance(q.p[k]), 0.)
        }
        close(q.m["frameMass"], s.m["frameMass"]);
        close(q.m["forkAxial"], s.m["forkSagged"]);
        close(q.m["forkAC"], q.m["forkAxial"].hypot(g.rake));
        close(
            q.m["steererCut"],
            q.m["headLength"] + g.lower_stack + g.upper_stack + g.collar + g.spacers + 52.,
        );
        close(q.tubes["fs"].length, q.m["steererCut"]);
        close(q.m["forkBuildMass"], q.m["forkTubeMass"] + 110.);
        let direct = update(&b, &json!({"g":{"forkMode":"direct"}})).unwrap();
        close(solve_doc(&direct).unwrap().m["forkAxial"], q.m["forkAxial"]);
        let switched = update(&a, &json!({"forkBuild":{},"g":{"forkMode":"direct"}})).unwrap();
        close(
            solve_doc(&switched).unwrap().m["forkAxial"],
            q.m["forkAxial"],
        );
        let removed = update(&b, &json!({"forkBuild":null})).unwrap();
        assert_eq!(a["version"], removed["version"]);
        assert!(removed["design"]["tubes"].get("fb").is_none());
        let catalog = update(
            &b,
            &json!({"choices":{"fork":a["hardware"]["choices"]["fork"]}}),
        )
        .unwrap();
        assert!(catalog["design"].get("forkBuild").is_none());
        assert_eq!(catalog["design"]["g"]["forkType"], "suspension");
    }
}

#[test]
fn mirrors_both_physical_blades_and_matches_the_cylinders() {
    for kind in ["unicrown", "segmented", "socket"] {
        for tip in ["socket", "barrel"] {
            let doc = update(
                &build(kind, tip),
                &json!({"forkBuild":{"lower":true,"bendOut":3.,"lead":2.5}}),
            )
            .unwrap();
            let d = data(&doc);
            let q = solve_doc(&doc).unwrap();
            let g = &d.g;
            let f = d.fork_build.as_ref().unwrap();
            assert_eq!(q.m["forkHeld"], 0., "{kind} {tip} {:?}", q.issues);
            let a = &q.tubes["fb"];
            let b = &q.tubes["fbL"];
            close(a.a.z - b.a.z, g.front_hub + f.outset * 2.);
            close(q.m["forkAC"], q.p["front"].distance(q.p["crown"]));
            close(a.length, b.length);
            assert_eq!(a.bends.len(), if kind == "unicrown" { 2 } else { 1 });
            close(a.blank, b.blank);
            for (x, y) in a.stations.iter().zip(&b.stations) {
                close(x.p.z, -y.p.z);
                close(x.p.side().distance(y.p.side()), 0.)
            }
            let report = fork::report(&d, &q, &Value::Null).unwrap();
            assert!(report["lengthReading"].is_null());
            close(
                report["members"]["fb"]["a"]["forward"].as_f64().unwrap(),
                g.rake,
            );
            let alt=fork::report(&d,&q,&json!({"system":"cobra","reference":"direct","lengthZero":1.2,"offsetZero":-0.75,"checked":true})).unwrap();
            close(alt["lengthReading"].as_f64().unwrap(), q.m["forkAC"] + 1.2);
            close(alt["offsetReading"].as_f64().unwrap(), g.rake - 0.75);
            let mut count = 0;
            for id in ["fb", "fbL", "fc", "fcL"] {
                for end in [false, true] {
                    let Some(p) = miter::pattern(&d, &q, id, end, 720) else {
                        continue;
                    };
                    count += 1;
                    assert!(p.issue.is_none(), "{id} {:?}", p.issue);
                    assert_eq!(p.setups.len(), 1);
                    assert!(p.guide_id.starts_with('F'));
                    let m = &q.tubes[id];
                    let tool = &p.setups[0];
                    let dir = if end { m.end_dir() } else { m.start_dir() };
                    let joint = if end { m.b } else { m.a };
                    let (target, axis, od) = match p.into.as_str() {
                        "fs" => (q.p["crown"], up(g.head_angle), d.tubes["fs"].h),
                        "forkBoss" => (q.p["front"], Z, f.boss_diameter),
                        name => {
                            let t = &q.tubes[name];
                            (t.b, t.end_dir(), d.tubes["fb"].h2)
                        }
                    };
                    close(tool.diameter, od);
                    close(tool.angle, dir.angle_to(axis).min(dir.angle_to(-axis)));
                    let normal = if id.starts_with("fc") {
                        let u = up(g.head_angle);
                        (u - dir * u.dot(dir)).norm()
                    } else {
                        dir.perp().norm()
                    };
                    for (i, pt) in p.points.iter().enumerate() {
                        let theta = i as f64 * 0.5;
                        let w = joint
                            + dir * (pt[1] * if end { -1. } else { 1. })
                            + normal * (p.height / 2. * cos(theta))
                            + dir.cross(normal) * (p.breadth / 2. * sin(theta));
                        close((w - target).cross(axis).len(), od / 2.);
                    }
                }
            }
            assert_eq!(
                count,
                match kind {
                    "unicrown" => 2,
                    "segmented" => 4,
                    _ => 0,
                } + if tip == "barrel" { 2 } else { 0 }
            );
            for reverse in [false, true] {
                let runs = shop::schedules(
                    &d,
                    &q,
                    &json!({"fromTips":true,"reverse":reverse,"lead":11.,"extra":9.}),
                );
                for id in ["fb", "fbL"] {
                    let t = &runs[id];
                    close(t["total"].as_f64().unwrap(), a.blank + 20.);
                    let rows = t["rows"].as_array().unwrap();
                    assert_eq!(rows.len(), a.bends.len());
                    let total = rows
                        .iter()
                        .map(|row| row["feed"].as_f64().unwrap() + row["arc"].as_f64().unwrap())
                        .sum::<f64>()
                        + t["remaining"].as_f64().unwrap();
                    close(total, a.blank + 20.);
                }
            }
        }
    }
}

#[test]
fn refuses_invalid_joints_and_preserves_changing_stock() {
    let doc = build("unicrown", "barrel");
    let ok = solve_doc(&doc).unwrap();
    let blade = &ok.tubes["fb"];
    assert!(blade.pattern_ok && blade.form_ok);
    let p = miter::pattern(&data(&doc), &ok, "fb", true, 720).unwrap();
    assert!(guide::mesh(
        &p,
        &guide::Options {
            body: 6.,
            ..Default::default()
        },
        0
    )
    .is_ok());
    for (change, side) in [
        (json!({"tail":28}), true),
        (json!({"joint":8}), true),
        (json!({"radius":80}), true),
        (json!({"outset":1}), false),
        (json!({"bossDiameter":14}), false),
    ] {
        let held = update(&doc, &json!({"forkBuild":change})).unwrap();
        let s = solve_doc(&held).unwrap();
        let cut = miter::pattern(&data(&held), &s, "fb", side, 720).unwrap();
        assert!(cut.issue.is_some(), "{change:?} missing hold");
        assert!(!s.tubes["fb"].pattern_ok);
        assert!(cut.setups[0].hole_saw.is_none());
        assert!(guide::mesh(
            &cut,
            &guide::Options {
                body: 6.,
                ..Default::default()
            },
            0
        )
        .is_err());
    }
    let tight = update(&doc, &json!({"g":{"frontTire":119}})).unwrap();
    let s = solve_doc(&tight).unwrap();
    assert!(s.m["forkBladeGap"] < 0.);
    assert!(s
        .issues
        .iter()
        .any(|v| v.area == "fork" && v.level == "error"));
    for patch in [
        json!({"forkBuild":{"spna":-40}}),
        json!({"forkBuild":{"lower":true,"bendHeight":600}}),
        json!({"forkBuild":{"radius":-30}}),
        json!({"tubes":{"fbL":{"h":30}}}),
        json!({"tubes":{"fs":{"h2":24}}}),
        json!({"forkBuild":{},"choices":{"fork":"pike130"}}),
    ] {
        assert!(update(&doc, &patch).is_err(), "{patch:?}")
    }
    let tapered = update(
        &doc,
        &json!({"g":{"asymmetric":true},"tubes":{"fb":{"taperStart":0,"taper":0,"sections":[
  {"at":0,"shape":"oval","h":23,"w":19},{"at":90,"shape":"oval","h":23,"w":19},
  {"at":270,"shape":"round","h":28.6,"w":28.6},{"at":650,"shape":"round","h":28.6,"w":28.6}]}}}),
    )
    .unwrap();
    let s = solve_doc(&tapered).unwrap();
    for id in ["fb", "fbL"] {
        assert!(s.tubes[id].pattern_ok);
        let t = &s.tubes[id];
        close(t.stations[0].h, 23.);
        close(t.stations[0].w, 19.);
        close(t.stock_origin.unwrap(), 20. - t.trim_a);
    }
}
#[test]
fn transverse_crowns_and_die_links() {
    let doc = update(
        &build("segmented", "socket"),
        &json!({"forkBuild":{"drop":0,"lead":0,"cap":20}}),
    )
    .unwrap();
    let q = solve_doc(&doc).unwrap();
    for id in ["fc", "fcL"] {
        let p = miter::pattern(&data(&doc), &q, id, false, 720).unwrap();
        close(p.angle, 90.);
        assert!(p.issue.is_none(), "{:?}", p.issue);
        close(p.lo, (19.05f64.powi(2) - 11.1f64.powi(2)).sqrt());
        close(p.hi, 19.05);
    }
    let doc = update(
        &build("unicrown", "socket"),
        &json!({"forkBuild":{"lower":true,"drop":0}}),
    )
    .unwrap();
    let mut setting = shop_tools::source(None).unwrap();
    let die = setting["dies"][0]["id"].clone();
    setting["dies"][0]["radius"] = json!(155.);
    let trial =
        shop_tools::preview(&doc, &setting, &json!({"tube":"fbL","dies":[die,""]})).unwrap();
    assert_eq!(trial["patch"]["forkBuild"]["bendRadius"], 155.);
    assert_eq!(trial["schedule"]["rows"][0]["machine"]["die"], die);
    assert!(trial["schedule"]["rows"][1]["stockTurn"].is_number());
    assert_eq!(doc["design"]["forkBuild"]["bendRadius"], 152.4);
}

#[test]
fn fork_stock_covers_datums_and_flags_a_misplaced_blank() {
    for kind in ["unicrown", "segmented", "socket"] {
        let doc = build(kind, "barrel");
        let d = data(&doc);
        let s = solve_doc(&doc).unwrap();
        for (id, t) in s.tubes.iter().filter(|(id, _)| fork::member(id)) {
            let stock = &d.tubes[id.trim_end_matches('L')];
            for reverse in [true, false] {
                let plan = shop::schedule(t, stock, &json!({"reverse":reverse})).unwrap();
                let pos = &plan["placement"];
                assert!(
                    pos["status"] == "ready" || pos["status"] == "taper",
                    "{kind} {id} {pos}"
                );
                assert!(
                    pos["roughA"].as_f64().unwrap() >= 0. && pos["roughB"].as_f64().unwrap() >= 0.
                );
            }
        }
        for (patch, expected) in [(json!({"crop":0}), "move"), (json!({"stock":255}), "short")] {
            let alt = update(&doc, &json!({"tubes":{"fb":patch}})).unwrap();
            let q = solve_doc(&alt).unwrap();
            for id in ["fb", "fbL"] {
                let plan =
                    shop::schedule(&q.tubes[id], &data(&alt).tubes["fb"], &json!({})).unwrap();
                assert_eq!(plan["placement"]["status"], expected, "{kind} {id}");
            }
        }
    }
}

#[test]
fn steerer_angles_and_actual_remaining_stock_use_spatial_tangents() {
    for kind in ["unicrown", "segmented"] {
        for lead in [-7., 0., 6.] {
            let d = update(
                &build(kind, "socket"),
                &json!({"forkBuild":{"lead":lead,"drop":14,"lower":true}}),
            )
            .unwrap();
            let s = solve_doc(&d).unwrap();
            let leg = &s.tubes[if kind == "unicrown" { "fb" } else { "fc" }];
            let up = up(data(&d).g.head_angle);
            let v = s.p["forkSeat"] - s.p["fbShoulder"];
            close(s.m["forkSteererAngle"], v.angle_to(up));
            close(s.m["forkSteererRun"], v.len());
            assert!(s.m["forkJointStraight"] > 0.);
            let available = if kind == "unicrown" {
                let last = leg.bends.last().unwrap();
                leg.b.distance(last.end) - leg.stock_plan.deep_b
            } else {
                leg.length - leg.stock_plan.deep_a - leg.stock_plan.deep_b
            };
            close(available, s.m["forkJointStraight"]);
            let plain = fork::report(&data(&d), &s, &Value::Null).unwrap();
            assert_eq!(
                plain["measurements"]["forkSteererAngle"],
                s.m["forkSteererAngle"]
            );
        }
    }
}
