use serde_json::{Value, json};
use velodraft::{
    linkage::{motion::Mechanism, *},
    math::xy,
};
fn example() -> Assembly {
    let r = xy(-437., -5.);
    let mut a = preset(Layout::Horst, r);
    let data: Value =
        serde_json::from_str(include_str!("../research/horst/reference/trail-29.json")).unwrap();
    for (id, name) in [
        ("A", "main_pivot"),
        ("B", "horst_pivot"),
        ("C", "seatstay_rocker_pivot"),
        ("D", "rocker_pivot"),
        ("E", "shock_frame_mount"),
        ("F", "shock_rocker_mount"),
    ] {
        a.points.insert(
            id.into(),
            serde_json::from_value(data["hard_points_mm"][name].clone()).unwrap(),
        );
    }
    a.cg_height = 1150.;
    a.reference = Reference::Fixed;
    a
}
const LAYOUTS: [Layout; 7] = [
    Layout::Horst,
    Layout::Direct,
    Layout::Driven,
    Layout::Twin,
    Layout::High,
    Layout::Floating,
    Layout::Six,
];
use velodraft::linkage::forces::{Bike, Forces};
fn benchmark() -> Bike {
    Bike {
        front: xy(793., -5.),
        rear_radius: 370.,
        front_radius: 370.,
        head: 65.,
        seat: 76.,
        top: xy(440., 635.),
        rake: 44.,
        fork_travel: 150.,
        fork_sag: 32.,
        ring: 32.,
        pitch: 12.7,
        chain_supported: true,
        crank: 165.,
        pedal_stack: 12.,
    }
}
#[test]
fn reference_motion() {
    let a = example();
    let m = Mechanism::new(&a, xy(-437., -5.)).unwrap();
    let b = benchmark();
    let f = Forces::new(&a, b, &m.base).unwrap();
    let mut checked = 0;
    let mut errors = [0.0f64; 9];
    for line in include_str!("../research/horst/reference/motion.csv")
        .lines()
        .skip(1)
    {
        let q: Vec<f64> = line.split(',').map(|x| x.trim().parse().unwrap()).collect();
        let row = m.at(q[1]).unwrap();
        let ic = row.ic.unwrap();
        let g = b.ground(row.p[R], 0.).unwrap();
        let force = f.compute(&row, &g, 21).unwrap();
        let expected = [
            row.travel,
            row.compression,
            row.vel[R].y,
            force.drive.unwrap().squat.unwrap(),
            row.p[R].x,
            row.p[R].y,
            row.p[R].len() - m.base[R].len(),
            ic.x,
            ic.y,
        ];
        for i in 0..9 {
            errors[i] = errors[i].max((q[i] - expected[i]).abs());
        }
        checked += 1;
    }
    println!("Maximum deviations {errors:?}");
    for (i, bound) in [
        0.002, 1e-9, 0.00051, 0.0013, 0.0006, 0.002, 0.00068, 0.052, 0.052,
    ]
    .into_iter()
    .enumerate()
    {
        assert!(errors[i] < bound)
    }
    assert_eq!(checked, 201);
}
#[test]
fn rigid_lengths_and_velocities() {
    let mut failed = vec![];
    for layout in LAYOUTS {
        let axle = xy(-445., 12.);
        let a = preset(layout, axle);
        let m = match Mechanism::new(&a, axle) {
            Ok(m) => m,
            Err(e) => {
                failed.push((layout, e));
                continue;
            }
        };
        let rows = match m.positions(401) {
            Ok(t) => t,
            Err(e) => {
                failed.push((layout, e));
                continue;
            }
        };
        println!(
            "{layout:?} travel {:.2} mm / LR {:.3} .. {:.3}",
            rows[400].travel, rows[0].vel[R].y, rows[400].vel[R].y
        );
        for row in rows.iter().rev() {
            for (i, j) in a.edges() {
                assert!((row.p[i].distance(row.p[j]) - m.base[i].distance(m.base[j])).abs() < 1e-6)
            }
            assert!((row.p[E].distance(row.p[F]) + row.compression - m.eye).abs() < 1e-6);
            if row.compression > 0. && row.compression < a.stroke {
                let d = 0.00001;
                let forward = m.at(row.compression + d).unwrap();
                let back = m.at(row.compression - d).unwrap();
                for i in a.nodes() {
                    assert!(((forward.p[i] - back.p[i]) / (2. * d) - row.vel[i]).len() < 1e-5)
                }
            }
        }
        assert_eq!(m.at(0.).unwrap().p, m.base);
        let half = rows[400].travel * 0.5;
        assert!((m.by_travel(half).unwrap().travel - half).abs() < 1e-6);
        assert!(m.arc(a.stroke).unwrap() >= rows[400].travel);
    }
    assert!(failed.is_empty(), "{failed:?}")
}
#[test]
fn reversed_floating_stroke_is_rejected() {
    let mut a = preset(Layout::Floating, xy(-445., 12.));
    for (key, p) in [
        ("A", [-32., 67.]),
        ("C", [-225., 305.]),
        ("D", [-107., 287.]),
    ] {
        a.points.insert(key.into(), p);
    }
    let e = xy(46., 137.);
    let f = xy(-84., 331.);
    a.points.insert("F".into(), pair(f));
    a.points.insert("E".into(), pair(f + (e - f).norm() * 250.));
    let problem = Mechanism::new(&a, xy(-445., 12.)).unwrap_err();
    assert!(
        problem.contains("reverses") || problem.contains("reversal"),
        "{problem}"
    );
}
#[test]
fn leverage_projection_sag_and_gears() {
    let mut a = example();
    a.reference = Reference::Level;
    let b = benchmark();
    let m = Mechanism::new(&a, xy(-437., -5.)).unwrap();
    let force = Forces::new(&a, b, &m.base).unwrap();
    for (p, squat, rise) in [
        (m.at(16.5).unwrap(), 103.690, 62.40),
        (
            m.by_travel(m.at(m.stroke).unwrap().travel * 0.3).unwrap(),
            105.732,
            61.96,
        ),
    ] {
        let y = force
            .compute(&p, &b.ground(p.p[R], 0.).unwrap(), 21)
            .unwrap();
        assert!((y.rise.unwrap() - rise).abs() < 0.01);
        assert!((y.drive.unwrap().squat.unwrap() - squat).abs() < 0.001);
    }
    for gear in [10, 21, 42, 52] {
        for p in m.positions(83).unwrap() {
            let g = b.ground(p.p[R], 0.).unwrap();
            let y = force.compute(&p, &g, gear).unwrap();
            let d = y.drive.unwrap();
            let projection = |point: V| {
                let axis = point - v(y.back);
                100. * y.span * axis.dot(g.vertical) / axis.dot(g.along) / y.height
            };
            assert!((projection(v(d.drive_point.unwrap())) - d.squat.unwrap()).abs() < 1e-7);
            assert!((projection(p.ic.unwrap()) - y.rise.unwrap()).abs() < 1e-7);
        }
    }
}
use velodraft::math::V;
#[test]
fn chain_work_agrees_with_finite_displacement() {
    for path in [Chain::Direct, Chain::Fixed, Chain::Arm, Chain::Rocker] {
        let rear = xy(-444., 12.);
        let mut a = preset(Layout::High, rear);
        a.chain = path;
        a.points.insert("I".into(), [-44., 192.]);
        a.brake = Brake::Arm;
        let mut b = benchmark();
        b.front.y = 39.;
        b.front_radius = 379.;
        b.rear_radius = 352.;
        let m = Mechanism::new(&a, rear).unwrap();
        let forces = Forces::new(&a, b, &m.base).unwrap();
        for cog in [10, 21, 52] {
            for i in 1..54 {
                let row = m.at(i as f64).unwrap();
                let g = b.ground(row.p[R], 0.).unwrap();
                let y = forces.compute(&row, &g, cog).unwrap();
                let drive = y
                    .drive
                    .unwrap_or_else(|| panic!("{path:?} {cog} {i}: {:?}", y.issue));
                let work = |offset: f64| {
                    let q = m.at(row.compression + offset).unwrap();
                    let h = b.ground(q.p[R], 0.).unwrap();
                    let chain = forces.compute(&q, &h, cog).unwrap().drive.unwrap();
                    let tangent = q.p[M] - q.p[R];
                    let old = row.p[M] - row.p[R];
                    let brake = q.p[R]
                        - (g.vertical * (old.dot(tangent))
                            + g.vertical.perp() * old.cross(tangent).z)
                            * (b.rear_radius / old.dot(old));
                    (q.p[R], chain.growth, brake)
                };
                let (right, high, t) = work(0.0001);
                let (left, low, u) = work(-0.0001);
                let delta = right - left;
                let expected = 100.
                    * g.wheelbase
                    * ((high - low) * b.rear_radius / drive.cog_radius - delta.dot(g.along))
                    / (y.height * delta.dot(g.vertical));
                assert!((expected - drive.squat.unwrap()).abs() < 1e-5);
                let braking =
                    -100. * g.wheelbase * (t - u).dot(g.along) / (y.height * delta.dot(g.vertical));
                assert!((braking - y.rise.unwrap()).abs() < 1e-5);
            }
        }
    }
}
#[test]
fn singular_closure_and_dead_center_are_not_extrapolated() {
    for (key, position) in [
        ("B", [-130., 181.5]),
        ("B", [-111., 157.]),
        ("E", [-110., 290.]),
    ] {
        let mut a = example();
        a.points.insert(key.into(), position);
        let attempt = Mechanism::new(&a, xy(-437., -5.)).and_then(|m| m.positions(401));
        assert!(attempt.is_err(), "unexpected {key} {position:?}")
    }
    let mut a = example();
    a.stroke = 165.;
    assert!(Mechanism::new(&a, xy(-437., -5.)).is_err());
}
use velodraft::{
    project::{new_bike, normalize, solve_doc, update},
    request,
};
#[test]
fn project_format_and_physical_ownership() {
    let hard = new_bike(&json!({"bike":"trail"})).unwrap();
    assert_eq!(hard["version"], 1);
    assert!(hard["design"].get("linkage").is_none());
    for layout in LAYOUTS {
        let doc = new_bike(&json!({"bike":"trail","layout":layout}))
            .unwrap_or_else(|e| panic!("{layout:?} {e}"));
        assert_eq!(doc["version"], 2);
        assert_eq!(doc["design"]["linkage"]["layout"], json!(layout));
        assert_eq!(normalize(doc.clone()).unwrap(), doc);
        assert_eq!(
            request("read", &json!({"text":doc.to_string()})).unwrap(),
            doc
        );
        let s = solve_doc(&doc).unwrap();
        assert!(s.m["rearTravel"] > 0.);
        assert!(s.tubes.contains_key("tt") && !s.tubes.contains_key("cs"));
        assert_eq!(s.p["rear"], s.p["linkR"]);
        let off = update(&doc, &json!({"linkage":null})).unwrap();
        assert_eq!(off["version"], 1);
        assert!(solve_doc(&off).unwrap().tubes.contains_key("cs"));
        let cuts = request("shop_miters", &json!({"design":doc["design"]})).unwrap();
        assert!(
            cuts["pats"]
                .as_array()
                .unwrap()
                .iter()
                .all(|p| !stay(p["id"].as_str().unwrap()))
        );
        assert_eq!(cuts["slayer"], json!([]));
        for cmd in [
            "stay_trials",
            "fit_limits",
            "fit_tail",
            "guide",
            "miter_setups",
        ] {
            assert!(request(cmd, &json!({"design":doc["design"],"id":"cs","tube":"cs"})).is_err())
        }
    }
    assert!(normalize(json!({"format":"velodraft","version":2,"design":hard["design"]})).is_err());
    assert!(new_bike(&json!({"layout":"unknown"})).is_err());
}
#[test]
fn coordinate_and_length_locks_survive_adjustment() {
    let doc = new_bike(&json!({"layout":"horst"})).unwrap();
    let s = solve_doc(&doc).unwrap();
    let length = s.p["linkA"].distance(s.p["linkB"]);
    let held = update(
        &doc,
        &json!({"linkage":{"locks":["A","R"],"lengths":{"AB":length}}}),
    )
    .unwrap();
    for change in [
        json!({"g":{"drop":20.}}),
        json!({"linkage":{"points":{"A":[0.,56.]}}}),
        json!({"linkage":{"points":{"B":[-425.,-5.]}}}),
    ] {
        assert!(update(&held, &change).is_err());
    }
    let patch = request(
        "move_pivot",
        &json!({"design":held["design"],"point":"B","to":[-425.,-5.]}),
    )
    .unwrap();
    let trial = update(&held, &patch).unwrap();
    let new = solve_doc(&trial).unwrap();
    assert!((new.p["linkA"].distance(new.p["linkB"]) - length).abs() < 1e-6);
    assert_eq!(s.p["rear"], new.p["rear"]);
    assert_ne!(s.p["linkB"], new.p["linkB"]);
    assert!(
        update(
            &trial,
            &json!({"linkage":{"locks":[],"lengths":{}},"g":{"drop":29.}})
        )
        .is_ok()
    );
}
#[test]
fn offset_sides_and_swept_envelopes() {
    let doc = new_bike(
        &json!({"layout":"horst","patch":{"g":{"frontDia":749.,"rearDia":710.},
     "linkage":{"hardware":{"bridge":true,"bridgeAt":0.8,"piggy":true,"gapF":24.,
       "hose":true,"hoseFree":20.,"canDia":120.,"canOffset":46.,"offsets":{"B":[52.,75.]}}}}}),
    )
    .unwrap();
    let d: velodraft::model::Design = serde_json::from_value(doc["design"].clone()).unwrap();
    let a = setup(&d).unwrap();
    let s = solve_doc(&doc).unwrap();
    let m = Mechanism::new(a, s.p["rear"]).unwrap();
    let gaps = clearance::evaluate(&d, &s, &m).unwrap();
    for r in &gaps {
        println!(
            "{} {} {:.2} at {:.2} / {:.2}",
            r.check, r.side, r.value, r.compression, r.fork
        )
    }
    let get = |name: &str, side: &str| {
        gaps.iter()
            .find(|g| g.check == name && g.side == side)
            .unwrap()
    };
    assert!(get("Hose allowance", "Non-drive").value < 0.);
    assert_ne!(
        get("Tire / links", "Drive").value,
        get("Tire / links", "Non-drive").value
    );
    assert!(
        gaps.iter()
            .any(|g| g.check.contains("Reservoir") && g.value < 0.)
    );
    assert!(get("Front tire / frame", "Center").fork > 0.);
    let report = hardware::report(a, &m.base, d.g.hub_width);
    assert_eq!(report["eyes"][1]["residual"], -6.);
    assert_eq!(report["bearings"], 8);
    assert!(report["tubeMass"].as_f64().unwrap() > 0.);
    assert!(
        report["holds"]
            .as_array()
            .unwrap()
            .iter()
            .any(|x| x.as_str().unwrap().contains("F mount"))
    );
    let gear = project_report(&doc);
    for key in ["linkStock", "rockers", "pivotHardware", "shock"] {
        assert!(
            gear["weights"]["items"]
                .as_array()
                .unwrap()
                .iter()
                .any(|r| r["key"] == key)
        )
    }
    assert!(
        !gear["weights"]["items"]
            .as_array()
            .unwrap()
            .iter()
            .any(|r| r["key"] == "tube.cs")
    );
}
fn project_report(doc: &Value) -> Value {
    request(
        "solve",
        &json!({"design":doc["design"],"choices":doc["hardware"]["choices"]}),
    )
    .unwrap()
}
#[test]
fn chip_preserves_rigid_stock_and_restores_axles() {
    let doc = new_bike(&json!({"layout":"horst"})).unwrap();
    let solved = solve_doc(&doc).unwrap();
    let change = request("flip_chip", &json!({"doc":doc,"offset":[2.,-3.]})).unwrap();
    let applied = update(&doc, &change["patch"]).unwrap();
    let next = solve_doc(&applied).unwrap();
    assert!((solved.m["shockEye"] - next.m["shockEye"]).abs() < 1e-6);
    assert!(solved.p["rear"].distance(next.p["rear"]) > 0.1);
    let restored = request(
        "flip_chip",
        &json!({"doc":applied,"offset":change["reverse"]}),
    )
    .unwrap();
    let original = solve_doc(&update(&applied, &restored["patch"]).unwrap()).unwrap();
    for key in [
        "linkA", "linkB", "linkC", "linkD", "linkE", "linkF", "rear", "front", "stTop", "htTop",
        "dtA", "dtB", "ttA", "ttB",
    ] {
        assert!(original.p[key].distance(solved.p[key]) < 1e-6, "{key}")
    }
    let held = update(&doc, &json!({"linkage":{"locks":["E"]}})).unwrap();
    assert!(request("flip_chip", &json!({"doc":held,"offset":[2.,-3.]})).is_err());
}
#[test]
fn targets_are_bounded_and_never_edit_the_drawing() {
    let doc = new_bike(&json!({"layout":"horst"})).unwrap();
    let before = doc.clone();
    let goal = json!({"travel":{"target":140.,"tolerance":15.},"progression":{"target":21.,"tolerance":10.}});
    let args = json!({"design":doc["design"],"point":"B","steps":2,"radius":5.,"goals":goal});
    let ok = request("tune_linkage", &args).unwrap();
    assert_eq!(ok["attempts"], 25);
    assert_eq!(ok["trials"].as_array().unwrap().len(), 3);
    for trial in ok["trials"].as_array().unwrap() {
        let next = update(&doc, &trial["patch"]).unwrap();
        let s = solve_doc(&next).unwrap();
        assert!((s.m["rearTravel"] - 140.).abs() <= 15.);
        assert!((s.m["rearTravel"] - trial["metrics"]["travel"].as_f64().unwrap()).abs() < 1e-8);
    }
    let mut impossible = args.clone();
    impossible["goals"]["travel"] = json!({"target":700.,"tolerance":0.1});
    let none = request("tune_linkage", &impossible).unwrap();
    assert_eq!(none["trials"], json!([]));
    assert_eq!(none["within"], 0);
    let mut held = args.clone();
    held["design"]["linkage"]["locks"] = json!(["B"]);
    assert!(request("tune_linkage", &held).is_err());
    assert_eq!(doc, before);
}
#[test]
fn report_preserves_positions_and_separates_drive_assumptions() {
    let doc = new_bike(
        &json!({"layout":"horst","patch":{"linkage":{"fork":"paired","hub":"rolling","brake":"arm",
   "spring":"table","curve":[[0.,110.],[22.,1400.],[55.,4200.]]}}}),
    )
    .unwrap();
    let data=request("suspension",&json!({"design":doc["design"],"samples":401,"readings":[{"at":30.,"axis":"shockPercent"},{"axis":"travelPercent","at":30.}]})).unwrap();
    assert_eq!(data["gears"].as_array().unwrap().len(), 12);
    let a = &data["readings"][0];
    let b = &data["readings"][1];
    assert_ne!(a["s"], b["s"]);
    assert_eq!(a["s"], 16.5);
    assert!((b["travel"].as_f64().unwrap() - 0.3 * data["travel"].as_f64().unwrap()).abs() < 1e-6);
    assert_eq!(a["ground"]["fork"], doc["design"]["g"]["sag"]);
    let rows = data["rows"].as_array().unwrap();
    assert_eq!(rows.len(), 401);
    let bot = &rows[400];
    assert!(bot["path"].as_f64().unwrap() > bot["travel"].as_f64().unwrap());
    assert!(bot["rate"].is_number());
    let coarse = request(
        "suspension",
        &json!({"design":doc["design"],"samples":5,"gears":false,"clearance":false}),
    )
    .unwrap();
    for (i, j) in [(0, 0), (1, 100), (2, 200), (3, 300), (4, 400)] {
        let fine = rows[j]["rate"].as_f64().unwrap();
        let few = coarse["rows"][i]["rate"].as_f64().unwrap();
        assert!((fine - few).abs() < 1e-8);
    }
    let rate = a["rate"].as_f64().unwrap();
    assert!((rate - rows[120]["rate"].as_f64().unwrap()).abs() < 1e-8);
    assert_eq!(a["rate"], data["sag"]["rate"]);
    assert_eq!(b["rate"], data["travelSag"]["rate"]);
    assert_eq!(coarse["sag"]["rate"], a["rate"]);
    assert_eq!(bot["force"]["shockForce"], 4200.);
    assert!(bot["force"]["drive"]["wind"].as_f64().unwrap().abs() > 1e-5);
    let off = update(
        &doc,
        &json!({"linkage":{"hub":"coasting","chain":"none","brake":"none"}}),
    )
    .unwrap();
    let light = request(
        "suspension",
        &json!({"design":off["design"],"samples":5,"clearance":false}),
    )
    .unwrap();
    assert!(light["sag"]["force"]["drive"].is_null());
    assert!(light["sag"]["force"]["rise"].is_null());
    assert!(update(&doc, &json!({"linkage":{"chain":"unknown"}})).is_err());
    assert!(update(&doc, &json!({"linkage":{"curve":[[0.,100.],[25.,2500.]]}})).is_err());
    assert!(
        request(
            "suspension",
            &json!({"design":doc["design"],"readings":[{"at":999.}]})
        )
        .is_err()
    )
}
#[test]
fn complete_build_comparison_rotates_topout_and_keeps_link_dimensions() {
    let doc = new_bike(&json!({"layout":"horst"})).unwrap();
    let before = solve_doc(&doc).unwrap();
    let result = request(
        "build_trial",
        &json!({"doc":doc,"choices":{"rear":"mx25","fork":"lyrik150"}}),
    )
    .unwrap();
    let after = solve_doc(&update(&doc, &result["patch"]).unwrap()).unwrap();
    for (i, j) in [("A", "B"), ("B", "R"), ("C", "R"), ("D", "C"), ("E", "F")] {
        let a = format!("link{i}");
        let b = format!("link{j}");
        assert!(
            (before.p[&a].distance(before.p[&b]) - after.p[&a].distance(after.p[&b])).abs() < 1e-6
        )
    }
    assert!(result["after"]["metrics"]["tire"].is_number());
    assert!(result["after"]["metrics"]["arm"].is_number());
    assert_eq!(
        result["after"]["metrics"]["bbHeight"],
        after.m["saggedBbHeight"]
    );
    assert!(result["audit"]["maxDrift"].as_f64().unwrap() < 0.001);
}
#[test]
fn example_sweeps_include_both_sides_and_the_installed_gears() {
    for layout in LAYOUTS {
        let doc = new_bike(&json!({"layout":layout})).unwrap();
        let report = request("suspension", &json!({"design":doc["design"],"rows":false})).unwrap();
        assert_eq!(report["gears"].as_array().unwrap().len(), 12);
        assert_eq!(report["warnings"], json!([]), "{layout:?}");
        assert!(
            report["gaps"][0]["value"].as_f64().unwrap() > 6.,
            "{layout:?}"
        );
        assert_eq!(report["hardware"]["holds"], json!([]));
        for side in ["Drive", "Non-drive"] {
            assert!(
                report["gaps"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .any(|g| g["side"] == side && g["check"] == "Crank / links")
            )
        }
    }
}

#[test]
fn single_pivot_closed_form_compression_and_return() {
    // Independent circular fixture. Rotate by a known angle instead of
    // prescribing shock travel. With equal pitch circles and a concentric
    // main pivot both the free tangent and wrap lengths stay constant.
    let axle = xy(-450., 0.);
    let mut a = preset(Layout::Direct, axle);
    a.points.insert("A".into(), [0., 0.]);
    a.points.insert("E".into(), [150., 250.]);
    a.points.insert("F".into(), [0., 250.]);
    a.reference = Reference::Fixed;
    a.cg_height = 1100.;
    a.cog = 32;
    let distance = |theta: f64| (150. - 250. * theta.sin()).hypot(250. - 250. * theta.cos());
    a.stroke = 150. - distance(16f64.to_radians());
    let m = Mechanism::new(&a, axle).unwrap();
    let b = Bike {
        front: xy(780., 0.),
        ..benchmark()
    };
    let force = Forces::new(&a, b, &m.base).unwrap();
    for i in (0..=80).chain((0..80).rev()) {
        let theta = (i as f64 / 5.).to_radians();
        let (sn, cs) = theta.sin_cos();
        let expected = xy(-450. * cs, 450. * sn);
        let eye = distance(theta);
        let q = m.at(150. - eye).unwrap();
        assert!(q.p[R].distance(expected) < 1e-7);
        assert!(q.ic.unwrap().len() < 1e-7);
        let leverage = 450. * cs * eye / (37500. * cs - 62500. * sn);
        assert!((q.vel[R].y - leverage).abs() < 1e-8);
        let g = b.ground(q.p[R], 0.).unwrap();
        let y = force.compute(&q, &g, 32).unwrap();
        let drive = y.drive.unwrap();
        assert!(drive.growth.abs() < 1e-7 && drive.kick.unwrap().abs() < 1e-7);
        // In a fixed frame with equal tire radii, project both rays to the
        // vertical over the front contact. Subtract that contact's height.
        let rise = 100. * (370. + 780. * (370. - 450. * sn) / (450. * cs)) / 1100.;
        let squat = -100. * 780. * sn / (cs * 1100.);
        assert!((y.rise.unwrap() - rise).abs() < 1e-7);
        assert!((drive.squat.unwrap() - squat).abs() < 1e-7);
    }
    let end = m.at(a.stroke).unwrap();
    assert!((end.travel - 450. * 16f64.to_radians().sin()).abs() < 1e-7);
    assert!((m.arc(a.stroke).unwrap() - 450. * 16f64.to_radians()).abs() < 1e-6);
}

// Independent graphical construction. Read just the pose and the bike
// dimensions. Do not use the solver's velocities, chain tangents, calculated
// contact points or instant centers to construct the reference.
#[test]
fn percentages_match_geometric_construction_on_seven_layouts() {
    use velodraft::math::V;
    let intersection = |a: V, b: V, c: V, d: V| {
        let den = (b - a).cross(d - c).z;
        assert!(den.abs() > 1e-10);
        a + (b - a) * ((c - a).cross(d - c).z / den)
    };
    let mut bike = benchmark();
    let rear = xy(-445., 12.);
    bike.front_radius = 379.;
    bike.rear_radius = 352.;
    bike.front.y = 39.;
    let mut n = 0u32;
    let (mut max_rise, mut max_squat) = (0.0f64, 0.0f64);
    for layout in LAYOUTS {
        for brake in [Brake::Carrier, Brake::Arm] {
            for reference in [Reference::Level, Reference::Fixed] {
                for center in [Center::Constant, Center::Frame] {
                    let mut a = preset(layout, rear);
                    a.brake = brake;
                    a.center = center;
                    a.reference = reference;
                    let m = Mechanism::new(&a, rear).unwrap();
                    let actual = Forces::new(&a, bike, &m.base).unwrap();
                    for k in 0..=100 {
                        let pct = k as f64 / 100.;
                        let row = m.at(a.stroke * pct).unwrap();
                        let points = row.p;
                        let axle = points[R];
                        // IC of a four-bar coupler is the intersection of its
                        // two grounded link lines. An axle on an arm pivots at A.
                        let ic = if matches!(layout, Layout::Direct | Layout::Driven | Layout::High)
                        {
                            points[A]
                        } else {
                            intersection(points[A], points[B], points[D], points[C])
                        };
                        let brake_ic = if brake == Brake::Arm {
                            intersection(axle, ic, points[N], points[M])
                        } else {
                            ic
                        };
                        let fork = 96. * pct;
                        let front = bike.front
                            + xy(-bike.head.to_radians().cos(), bike.head.to_radians().sin())
                                * fork;
                        let g = bike.ground(axle, fork).unwrap();
                        // Find the common lower tangent from the radius difference.
                        let delta = front - axle;
                        let pitch = if reference == Reference::Fixed {
                            0.
                        } else {
                            delta.y.atan2(delta.x)
                                - ((bike.front_radius - bike.rear_radius) / delta.len()).asin()
                        };
                        let y = xy(-pitch.sin(), pitch.cos());
                        let back = axle - y * bike.rear_radius;
                        let ahead = front - y * bike.front_radius;
                        let cg = xy(a.cg_x, rear.y - bike.rear_radius + a.cg_height);
                        let height = if center == Center::Frame {
                            (cg - ahead).dot(y)
                        } else {
                            a.cg_height
                        };
                        let project = |through: V| {
                            let at_front = intersection(back, through, ahead, ahead + y);
                            (at_front - ahead).dot(y) * 100. / height
                        };
                        let expected_rise = project(brake_ic);
                        let radius =
                            |teeth: f64| bike.pitch / 2. / (std::f64::consts::PI / teeth).sin();
                        let (other, other_radius) = if layout == Layout::High {
                            (points[I], radius(a.idler_teeth as f64))
                        } else {
                            (xy(0., 0.), radius(bike.ring))
                        };
                        for cog in [10, 21, 52] {
                            // Common upper tangent using the cog center distance
                            // and the pitch radius difference.
                            let rc = radius(cog as f64);
                            let span = other - axle;
                            let axis = span.norm();
                            let h = (rc - other_radius) / span.len();
                            let normal = axis * h + xy(-axis.y, axis.x) * (1. - h * h).sqrt();
                            let drive = intersection(
                                axle,
                                ic,
                                axle + normal * rc,
                                other + normal * other_radius,
                            );
                            let expected_squat = project(drive);
                            let calc = actual.compute(&row, &g, cog).unwrap();
                            let e_rise = (calc.rise.unwrap() - expected_rise).abs();
                            let e_squat =
                                (calc.drive.unwrap().squat.unwrap() - expected_squat).abs();
                            assert!(e_rise<1e-6&&e_squat<1e-6,"{layout:?} / {brake:?} / {k} / {cog} / rise {e_rise} / squat {e_squat}");
                            max_rise = max_rise.max(e_rise);
                            max_squat = max_squat.max(e_squat);
                            n += 1;
                        }
                    }
                }
            }
        }
    }
    assert_eq!(n, 7 * 2 * 2 * 2 * 101 * 3);
    println!("{n} cases, max error in percentage points: anti-rise {max_rise:e}, anti-squat {max_squat:e}");
}
