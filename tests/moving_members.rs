use serde_json::{Value, json};
use std::f64::consts::PI;
use velodraft::{
    linkage::{
        Assembly, hardware,
        members::{self, Member},
        motion::Mechanism,
        *,
    },
    math::{Z, xy},
    project::{new_bike, normalize, solve_doc, update},
};

fn close(x: f64, y: f64) {
    assert!((x - y).abs() < 1e-6, "{x} versus {y}")
}
fn baseline() -> Value {
    let mut input: Value =
        serde_json::from_str(include_str!("../packaging/arm-practice.json")).unwrap();
    input["bike"] = json!("trail");
    new_bike(&input).unwrap()
}
fn assembly(q: &Value) -> Assembly {
    serde_json::from_value(q["design"]["linkage"].clone()).unwrap()
}
fn patch(doc: &Value, members: Value) -> Value {
    update(doc, &json!({"linkage":{"hardware":{"members":members}}})).unwrap()
}
fn study(doc: &Value) -> Vec<Member> {
    let a = assembly(doc);
    let p = a.pose(xy(-455., 12.)).unwrap();
    members::study(&a, &p, 148., true)
}

#[test]
fn persistence_and_per_side_inheritance() {
    let q = baseline();
    assert_eq!(q["version"], 7);
    assert_eq!(normalize(q.clone()).unwrap(), q);
    let all = study(&q);
    assert_eq!(all.len(), 4);
    assert!(all.iter().all(|m| m.wrap_ready));
    assert!(!all[0].shared && all[2].shared);
    close(all[0].chord, 381f64.hypot(65.).hypot(23.));
    close(all[1].chord, all[0].chord);
    assert!((all[0].developed.unwrap() - all[1].developed.unwrap()).abs() > 0.05);
    let same = patch(&q, json!({"AB":{"left":null}}));
    let arms = study(&same);
    for (d, l) in arms[0].path.iter().zip(&arms[1].path) {
        close(d.point.x, l.point.x);
        close(d.point.y, l.point.y);
        close(d.point.z, -l.point.z);
        close(d.run, l.run);
    }
    close(
        arms[0].bends[1].geometry.rotation,
        -arms[1].bends[1].geometry.rotation,
    );
    let offset = update(
        &same,
        &json!({"linkage":{"hardware":{"offsets":{"A":[30,35]}}}}),
    )
    .unwrap();
    let arms = study(&offset);
    close(arms[0].path[0].point.z, 30.);
    close(arms[1].path[0].point.z, -35.);
    assert!((arms[0].chord - arms[1].chord).abs() > 0.2);
    let off = patch(&q, json!({"AB":null,"BC":null}));
    assert_eq!(off["version"], 4);
    let clean = update(&off, &json!({"linkage":{"hardware":{"plates":null}}})).unwrap();
    assert_eq!(clean["version"], 2);
    assert!(assembly(&clean).hardware.members.is_empty());
    let changed = update(&q, &json!({"linkage":{"layout":"twin"}})).unwrap();
    assert!(assembly(&changed).hardware.members.is_empty());
    assert!(
        normalize({
            let mut bad = clean.clone();
            bad["version"] = json!(7);
            bad
        })
        .is_err()
    );
}

#[test]
fn developed_length_from_independent_tangent_geometry_and_gross_weight() {
    let q = baseline();
    let a = assembly(&q);
    let p = a.pose(xy(-455., 12.)).unwrap();
    let mut total = 0.;
    for row in study(&q) {
        let mut pts = vec![row.cuts[0].pivot];
        pts.extend(row.controls.clone());
        pts.push(row.cuts[1].pivot);
        let mut length = pts.windows(2).map(|x| x[0].distance(x[1])).sum::<f64>();
        for (index, b) in row.bends.iter().enumerate() {
            let r = b.geometry.radius;
            let before = (pts[index + 1] - pts[index]).norm();
            let after = (pts[index + 2] - pts[index + 1]).norm();
            let turn = before.dot(after).acos();
            let tangent = r * (turn * 0.5).tan();
            close(b.geometry.start.distance(pts[index + 1]), tangent);
            close(b.geometry.end.distance(pts[index + 1]), tangent);
            close(b.geometry.arc, r * turn);
            close((b.geometry.center - b.geometry.start).dot(before), 0.);
            close((b.geometry.center - b.geometry.end).dot(after), 0.);
            length += r * turn - 2. * tangent;
            for s in row.path.iter().filter(|s| {
                s.run >= b.geometry.run - 1e-6 && s.run <= b.geometry.run + b.geometry.arc + 1e-6
            }) {
                close(s.point.distance(b.geometry.center), r)
            }
        }
        close(row.developed.unwrap(), length);
        let grams = PI * row.wall * (row.od - row.wall) * length * row.density / 1000.;
        close(row.grams.unwrap(), grams);
        total += grams;
    }
    close(hardware::tube_mass(&a, &p, 148.), total);
    let weights = json!(solve_doc(&q).unwrap().weights.items);
    let stock = weights
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["key"] == "linkStock")
        .unwrap();
    assert!(stock.to_string().contains("Moving link stock"));
}

fn check_rim(m: &Member) {
    let r = m.od / 2.;
    let mut tips = 0.;
    let mut roots = 0.;
    for (i, cut) in m.cuts.iter().enumerate() {
        let c = cut.contact.as_ref().unwrap();
        assert!(c.wrap.len() >= 361);
        close(c.wrap.last().unwrap()[0], 2. * PI * r);
        close(c.wrap.first().unwrap()[1], c.wrap.last().unwrap()[1]);
        let mut min = f64::INFINITY;
        let mut max = f64::NEG_INFINITY;
        let mut in_z = f64::INFINITY;
        let mut out_z = f64::NEG_INFINITY;
        let hand = if m.side == "Drive" { 1. } else { -1. };
        let (d, u, v) = (cut.direction, cut.single, cut.double);
        close(d.dot(u), 0.);
        close(d.dot(v), 0.);
        close(u.dot(v), 0.);
        close(d.cross(u).dot(v), if i == 0 { 1. } else { -1. });
        // Reconstruct the 3D wall from the paper coordinate. Every
        // point must lie on both cylinders including on the reverse end.
        for &[arc, t] in &c.wrap {
            let theta = arc / r;
            let offset = u * (r * theta.cos()) + v * (r * theta.sin()) + d * t;
            close(offset.side().len(), c.diameter / 2.);
            close(offset.cross(d).len(), r);
            min = min.min(t);
            max = max.max(t);
            let z = (cut.pivot.z + offset.z) * hand;
            in_z = in_z.min(z);
            out_z = out_z.max(z);
            assert!(z >= c.center - c.width / 2. - 1e-6 && z <= c.center + c.width / 2. + 1e-6);
        }
        close(min, c.tip);
        close(max, c.root);
        close(in_z, c.inner);
        close(out_z, c.outer);
        close(c.inner_room, in_z - (c.center - c.width / 2.));
        close(c.outer_room, c.center + c.width / 2. - out_z);
        // View into the local cut. Both lines are transported material
        // directions. The clock reverses at the other physical end.
        let up = (Z - d * d.z).norm();
        let right = d.cross(up);
        for (mark, angle) in [(u, cut.single_clock), (v, cut.double_clock)] {
            close(mark.dot(up), angle.to_radians().cos());
            close(mark.dot(right), angle.to_radians().sin());
        }
        tips += min;
        roots += max;
    }
    close(m.tip_span.unwrap(), m.developed.unwrap() - tips);
    close(m.root_span.unwrap(), m.developed.unwrap() - roots);
}

#[test]
fn marks_and_fishmouths_follow_the_material_through_both_bends() {
    let q = baseline();
    for m in study(&q) {
        check_rim(&m);
        let mut single = m.cuts[0].single;
        let mut previous = 0.;
        for b in &m.bends {
            let knot = &b.geometry;
            let from = (knot.corner - knot.start).norm();
            let to = (knot.end - knot.corner).norm();
            let toward = (knot.center - knot.start).norm();
            let end_toward = (knot.center - knot.end).norm();
            let normal = from.cross(toward);
            close(normal.dot(to), 0.);
            close(single.dot(toward), b.plane.to_radians().cos());
            close(single.cross(toward).dot(from), b.plane.to_radians().sin());
            if b.ordinal > 1 {
                close((b.plane - previous - knot.rotation).to_radians().cos(), 1.);
            }
            previous = b.plane;
            single = end_toward * single.dot(toward) + normal * single.dot(normal);
        }
        close(single.distance(m.cuts[1].single), 0.);
    }
}

#[test]
fn finite_end_faces_and_conflicting_supports_hold_only_affected_hands() {
    let q = baseline();
    let short = patch(
        &q,
        json!({"AB":{"drive":{"start":{"target":{"width":18}}}}}),
    );
    let test = study(&short);
    assert!(test[0].holds.join(" ").contains("outer target face"));
    assert!(!test[0].wrap_ready && test[1].wrap_ready);
    assert!(test[0].cuts[1].contact.as_ref().unwrap().wrap.is_empty());
    let shared = patch(&q, json!({"AB":{"drive":{"finish":{"shift":0}}}}));
    let test = study(&shared);
    for index in [0usize, 2] {
        assert!(test[index].holds.join(" ").contains("two moving bodies"));
        assert!(!test[index].wrap_ready)
    }
    assert!(test[1].wrap_ready && test[3].wrap_ready);
    for (change, why) in [
        (json!({"start":{"target":{"diameter":15}}}), "smaller than"),
        (json!({"start":{"shift":-55}}), "center plane"),
        (
            json!({"bends":[{"at":20,"radius":7,"outward":3}]}),
            "inside radius",
        ),
        (json!({"bends":[{"at":22,"radius":85}]}), "is straight"),
        (
            json!({"bends":[{"at":10,"radius":1000,"outward":40}]}),
            "overlaps a tangent",
        ),
    ] {
        let d = patch(&q, json!({"AB":{"drive":change}}));
        let test = study(&d);
        let m = &test[0];
        assert!(
            !m.wrap_ready && m.holds.join(" ").contains(why),
            "{why} {:?}",
            m.holds
        );
        assert!(test[1].wrap_ready);
        for end in &m.cuts {
            assert!(end.contact.as_ref().is_none_or(|c| c.wrap.is_empty()))
        }
    }
    let d = patch(
        &q,
        json!({"BC":{"drive":{"finish":{"target":{"width":30}}}}}),
    );
    assert!(study(&d)[2].holds.join(" ").contains("rocker lug"));
    let incomplete = patch(&q, json!({"AB":{"drive":{"finish":{"target":null}}}}));
    let rows = study(&incomplete);
    assert_eq!(rows[0].missing, vec!["B"]);
    assert!(!rows[0].wrap_ready && rows[0].holds.is_empty() && rows[0].developed.is_some());
}

#[test]
fn invalid_input_never_replaces_solved_positions() {
    let q = baseline();
    for bad in [
        json!({"BF":{}}),
        json!({"AR":null}),
        json!({"AB":{"diam":25}}),
        json!({"AB":{"drive":{"wall":10}}}),
        json!({"AB":{"drive":{"od":2}}}),
        json!({"AB":{"left":{"start":{"target":{"width":0}}}}}),
        json!({"BC":{"drive":{"bends":[{"at":65,"radius":10},{"at":12,"radius":30}]}}}),
        json!({"AB":{"drive":{"bends":vec![json!({"at":3,"radius":100});7]}}}),
        json!({"AB":{"drive":{"bends":[{"at":22,"radius":100,"die":"a\nb"}]}}}),
    ] {
        assert!(
            update(&q, &json!({"linkage":{"hardware":{"members":bad}}})).is_err(),
            "{bad}"
        );
    }
}

#[test]
fn each_moving_tube_and_bridge_follow_all_seven_assemblies() {
    for layout in [
        Layout::Direct,
        Layout::Horst,
        Layout::Driven,
        Layout::Twin,
        Layout::High,
        Layout::Six,
        Layout::Floating,
    ] {
        let rear = xy(-455., 12.);
        let plain = preset(layout, rear);
        let mut a = plain.clone();
        let codes = members::codes(layout);
        for &code in codes {
            a.hardware.members.insert(
                code.into(),
                serde_json::from_value(
                    json!({"drive":{"bends":[{"at":45,"radius":25,"rise":1.3,"outward":3.1}]}}),
                )
                .unwrap(),
            );
        }
        a.hardware.bridge = true;
        a.hardware.bridge_at = if layout == Layout::Twin { 0.55 } else { 0.45 };
        a.validate().unwrap();
        let m = Mechanism::new(&a, rear).unwrap();
        let m0 = Mechanism::new(&plain, rear).unwrap();
        let rows = members::study(&a, &m.base, 148., false);
        assert_eq!(rows.len(), codes.len() * 2);
        let top = hardware::bars(&a, &m.base, 148.);
        let mass = hardware::tube_mass(&a, &m.base, 148.);
        let bridge = top.iter().find(|b| b.code == "BRG").unwrap();
        let upper = if layout == Layout::Direct {
            "RF"
        } else if layout == Layout::Twin {
            "CR"
        } else {
            "BC"
        };
        let c = rows.iter().find(|r| r.code == upper).unwrap();
        assert!(c.developed.is_some());
        close(bridge.start.distance(c.bends[0].geometry.center), 25.);
        close(bridge.end.side().distance(bridge.start.side()), 0.);
        for step in 0..=50 {
            let stroke = m.stroke * step as f64 / 50.;
            let p = m.at(stroke).unwrap().p;
            assert_eq!(p, m0.at(stroke).unwrap().p);
            let now = hardware::bars(&a, &p, 148.);
            assert_eq!(now.len(), top.len());
            close(hardware::tube_mass(&a, &p, 148.), mass);
            for (old, b) in top.iter().zip(&now) {
                assert_eq!(old.code, b.code);
                close(old.length, b.length);
                close(old.start.z, b.start.z);
                close(old.end.z, b.end.z);
                if codes.contains(&b.code.as_str()) {
                    let (i, j) = editing::indices(&b.code).unwrap();
                    for (from, to) in [(old.start, b.start), (old.end, b.end)] {
                        for k in [i, j] {
                            close(from.distance(m.base[k]), to.distance(p[k]));
                        }
                    }
                }
            }
        }
    }
}

#[test]
fn transverse_and_oblique_contacts_include_equal_diameters_and_extreme_tips() {
    let p = xy(-455., 12.);
    let mut a = preset(Layout::Horst, p);
    let original = a.pose(p).unwrap();
    let mut count = 0;
    for angle in [-28f64, -14., -4., 0., 3., 13., 26.] {
        for diameter in [18., 18.000001, 25.4, 38., 75., 110.] {
            let mut pose = original;
            pose[B] = pose[A] + xy(-300., 0.);
            let z = 170. + 300. * angle.to_radians().tan();
            a.hardware.offsets.insert("A".into(), [170., 170.]);
            a.hardware.offsets.insert("B".into(), [z, z]);
            let end = json!({"target":{"diameter":diameter,"width":500,"center":0}});
            a.hardware.members.insert(
                "AB".into(),
                serde_json::from_value(json!({"drive":{"od":18,"start":end,"finish":end}}))
                    .unwrap(),
            );
            for m in members::study(&a, &pose, 148., true) {
                for c in &m.cuts {
                    close(c.tilt, angle.abs());
                    close(c.included, 90. - angle.abs());
                    let contact = c.contact.as_ref().unwrap();
                    if angle == 0. {
                        close(contact.root, diameter / 2.);
                        close(contact.tip, ((diameter / 2.).powi(2) - 81.).sqrt());
                    }
                }
                if m.wrap_ready {
                    check_rim(&m);
                    count += 1;
                } else {
                    assert!(m.holds.join(" ").contains("target face"))
                }
            }
        }
    }
    assert!(count > 60);
}

#[test]
fn cylinder_reach_and_support_clearance_are_sensitive_to_the_entered_side() {
    fn gaps(d: &Value) -> Vec<clearance::Gap> {
        let s = solve_doc(d).unwrap();
        let a = assembly(d);
        let m = Mechanism::new(&a, s.p["rear"]).unwrap();
        clearance::evaluate(
            &serde_json::from_value(d["design"].clone()).unwrap(),
            &s,
            &m,
        )
        .unwrap()
    }
    let q = baseline();
    let old = gaps(&q);
    let altered = patch(
        &q,
        json!({"AB":{"left":{"start":{"target":{"center":30,"diameter":36,"width":34}}}}}),
    );
    let new = gaps(&altered);
    for hand in ["Drive", "Non-drive"] {
        let get = |list: &[clearance::Gap]| {
            let gap = list
                .iter()
                .find(|g| g.check == "Arm target / frame" && g.side == hand)
                .unwrap();
            assert_eq!(gap.detail, "AB-A · Seat tube");
            close(gap.start.distance(gap.end), gap.value.abs());
            gap.value
        };
        assert!(get(&old) > 7.);
        if hand == "Drive" {
            close(get(&new), get(&old))
        } else {
            assert!(get(&new) < -0.8)
        }
    }
    let worst = old
        .iter()
        .find(|g| g.check == "Ring / arm targets")
        .unwrap();
    assert_eq!(worst.detail, "AB-A · ring 1");
    close(worst.value, 7.);
}

#[test]
fn reconstruct_every_bend_from_the_stock_turns_and_straight_feeds() {
    use velodraft::math::{cos, sin};
    let q = baseline();
    for angle in [0., 16.2, 90., 180., 270., 356.7, 360.] {
        let s = json!({"dieClock":angle,"lead":24.5,"tail":8.38});
        let q = patch(&q, json!({"AB":{"drive":s,"left":s},"BC":{"drive":s}}));
        for m in study(&q) {
            close(m.die_clock, angle);
            let a = &m.cuts[0];
            let mut t = a.direction;
            let mut u = a.single;
            let mut v = a.double;
            let mut head = a.pivot - t * m.lead;
            let mut stripe = 0.;
            let mut mm = 0.;
            for b in m.bends.iter() {
                stripe += b.stock_turn;
                assert!(b.stock_turn.abs() <= 180.);
                close(cos(stripe - b.stripe_clock), 1.);
                let d = angle - stripe;
                let r = u * cos(d) + v * sin(d);
                let arc = &b.geometry;
                head = head + t * b.feed;
                mm += b.feed;
                close(mm, b.mark);
                close(head.distance(arc.start), 0.);
                let center = head + r * arc.radius;
                close(center.distance(arc.center), 0.);
                let radial = r * cos(arc.turn) - t * sin(arc.turn);
                t = t * cos(arc.turn) + r * sin(arc.turn);
                u = u + (radial - r) * cos(d);
                v = v + (radial - r) * sin(d);
                head = center - radial * arc.radius;
                close(head.distance(arc.end), 0.);
                mm += arc.radius * arc.turn.to_radians();
                close(mm, b.end_mark);
            }
            let remaining = m.remaining.unwrap();
            close(mm + remaining, m.blank.unwrap());
            close(
                (head + t * (remaining - m.tail)).distance(m.cuts[1].pivot),
                0.,
            );
            close(u.distance(m.cuts[1].single), 0.);
            close(v.distance(m.cuts[1].double), 0.);
            close(t.dot(m.cuts[1].direction), -1.);
        }
    }
    for input in [
        json!({"lead":-1}),
        json!({"tail":2200}),
        json!({"dieClock":361}),
        json!({"material":"bad\nfield"}),
    ] {
        assert!(
            update(
                &q,
                &json!({"linkage":{"hardware":{"members":{"AB":{"drive":input}}}}})
            )
            .is_err()
        )
    }
}

#[test]
fn non_drive_sketch_pin_survives_releasing_custom_bends() {
    let p = patch(&baseline(), json!({"AB":null,"BC":null}));
    let u = |target: &str| {
        update(
            &p,
            &json!({"cables":{"brake":{"pins":[{"target":target,"at":0.34}]}}}),
        )
    };
    for target in [
        "ABL", "ARL", "AFL", "AEL", "RFL", "BCL", "BRL", "CRL", "JHL",
    ] {
        let q = u(target).unwrap();
        assert_eq!(q["version"], 7);
        assert_eq!(normalize(q.clone()).unwrap(), q);
    }
    assert!(u("CDL").is_err());
    assert_eq!(u("AB").unwrap()["version"], 4);
}

#[test]
fn collars_are_handed_printable_and_follow_the_same_material_stripes() {
    use std::collections::HashSet;
    use velodraft::{guide, math::V};
    let q = baseline();
    let a = assembly(&q);
    let p = a.pose(xy(-455., 12.)).unwrap();
    for (index, m) in members::study(&a, &p, 148., true).iter().enumerate() {
        for i in [0, 1] {
            let c = &m.cuts[i];
            let d = c.contact.as_ref().unwrap();
            let band = members::collars::collar(m, i == 1, &guide::Options::default()).unwrap();
            let want = [
                ["ABD A", "ABD B"],
                ["ABN A", "ABN B"],
                ["BCD B", "BCD C"],
                ["BCN B", "BCN C"],
            ];
            assert_eq!(band.guide_id, want[index][i]);
            let long = guide::Options {
                body: d.before_bend + 1.,
                ..Default::default()
            };
            assert!(members::collars::collar(m, i == 1, &long).is_err());
            let radius = m.od / 2.;
            for &[u, x] in &d.wrap {
                let sample = u / radius * 360. / PI;
                if (sample - sample.round()).abs() < 1e-6 {
                    close(x, band.points[sample.round() as usize][1])
                }
            }
            for split in [false, true] {
                let o = guide::Options {
                    split,
                    ..Default::default()
                };
                let mut samples = vec![false; 720];
                for part in 0..if split { 2 } else { 1 } {
                    let mesh = guide::mesh(&band, &o, part).unwrap();
                    let bytes = guide::stl(&mesh, &band.guide_id);
                    let mut edges = HashSet::new();
                    let mut volume = 0.;
                    for record in bytes[84..].chunks_exact(50) {
                        let vertex = |i: usize| {
                            let [x, y, z] = [12, 16, 20].map(|k| {
                                let j = k + 12 * i;
                                f32::from_le_bytes(record[j..j + 4].try_into().unwrap()) as f64
                            });
                            V { x, y, z }
                        };
                        let [a, b, c] = [0, 1, 2].map(vertex);
                        volume += a.dot(b.cross(c)) / 6.;
                        let key =
                            |p: V| [p.x, p.y, p.z].map(|v| if v == 0. { 0 } else { v.to_bits() });
                        for (u, v) in [(a, b), (b, c), (c, a)] {
                            assert!(u.z >= 0. && u.z.is_finite());
                            assert_ne!(key(u), key(v));
                            assert!(edges.insert((key(u), key(v))));
                            if (u.x.hypot(u.y) - (radius + o.clearance)).abs() < 1e-5
                                && u.z >= o.body - 0.0001
                            {
                                let t = (if i == 1 { -u.x } else { u.x }).atan2(u.y);
                                let j = (t * 360. / PI).round() as i32;
                                let k = j.rem_euclid(720) as usize;
                                let expected = o.body + band.hi - band.points[k][1];
                                assert!(u.z <= expected + 0.00001);
                                if (u.z - expected).abs() < 0.00001 {
                                    samples[k] = true
                                }
                            }
                        }
                    }
                    assert!(volume > 0.);
                    assert!(edges.iter().all(|(x, y)| edges.contains(&(*y, *x))));
                }
                assert!(samples.into_iter().all(|v| v));
            }
        }
    }
    let trial = patch(&q, json!({"AB":{"drive":{"finish":{"target":null}}}}));
    let member = study(&trial);
    assert!(members::collars::collar(&member[0], false, &guide::Options::default()).is_err());
    let opt = guide::Options {
        ring: true,
        ..Default::default()
    };
    let ring = members::collars::collar(&member[0], true, &opt).unwrap();
    assert!(guide::mesh(&ring, &opt, 0).is_ok());
}

#[test]
fn across_the_bike_and_between_links_with_interior_stroke_witness() {
    fn gaps(d: &Value) -> Vec<clearance::Gap> {
        let s = solve_doc(d).unwrap();
        let a = assembly(d);
        let m = Mechanism::new(&a, s.p["rear"]).unwrap();
        clearance::evaluate(
            &serde_json::from_value(d["design"].clone()).unwrap(),
            &s,
            &m,
        )
        .unwrap()
    }
    let q = baseline();
    let initial = gaps(&q);
    let locate = |list: &[clearance::Gap], name: &str, side: &str| {
        list.iter()
            .find(|g| g.check == name && g.side == side)
            .unwrap()
            .clone()
    };
    let one = locate(&initial, "Arm / arm", "Non-drive");
    assert!(one.value > 11.);
    assert!(locate(&initial, "Between arm sides", "Both").value > 47.);
    // The two centerlines stay on their own sides, but the stock touches.
    let close_lanes = patch(
        &q,
        json!({"AB":{"drive":{"bends":[{"at":35,"outward":-30,"radius":32}]},"left":null}}),
    );
    for row in study(&close_lanes).iter().take(2) {
        assert!(row.path.iter().all(|k| k.point.z.abs() > 0.1));
    }
    let hit = locate(&gaps(&close_lanes), "Between arm sides", "Both");
    assert!(hit.value < -1.9 && hit.value > -2.2);
    assert_eq!(hit.status, "Overlap");
    close(hit.compression, 0.);
    close(hit.start.distance(hit.end), -hit.value);
    let collide = patch(
        &q,
        json!({"AB":{"drive":{"bends":[{"at":72,"rise":-125,"outward":36,"radius":28}]}}}),
    );
    let found = gaps(&collide);
    close(one.value, locate(&found, "Arm / arm", "Non-drive").value);
    let hit = locate(&found, "Arm / arm", "Drive");
    assert!(hit.compression > 18. && hit.compression < 24. && hit.value < -17.48);
    assert_eq!(hit.detail, "AB · BC");
    // Confirm independently at the reported stroke using dense point
    // samples on the two polylines at the crossover, not the gap routine.
    let a = assembly(&collide);
    let s = solve_doc(&collide).unwrap();
    let m = Mechanism::new(&a, s.p["rear"]).unwrap();
    let check_at = |x| {
        let bars = hardware::bars(&a, &m.at(x).unwrap().p, 148.);
        let mut gap = f64::INFINITY;
        for ab in bars.iter().filter(|b| b.side == "Drive" && b.code == "AB") {
            for bc in bars.iter().filter(|b| b.side == "Drive" && b.code == "BC") {
                for i in 0..=2000 {
                    let v = ab.start.lerp(ab.end, i as f64 / 2000.);
                    gap = gap.min(v.distance(v.closest(bc.start, bc.end)) - ab.radius - bc.radius);
                }
            }
        }
        gap
    };
    assert!((hit.value - check_at(hit.compression)).abs() < 0.11);
    assert!(check_at(0.) > hit.value + 1.);
    assert!(check_at(m.stroke) > hit.value + 1.);
    let bridge = update(
        &q,
        &json!({"linkage":{"hardware":{"bridge":true,"bridgeAt":0.2}}}),
    )
    .unwrap();
    let under = locate(&gaps(&bridge), "Bridge / arm", "Drive");
    assert_eq!(under.detail, "AB · BRG");
    assert!(under.value > 39. && under.value < 40.);
}
#[test]
fn agree_on_centered_and_shared_lugs() {
    let q = baseline();
    let t = json!({"target":{"center":0,"diameter":34,"width":100}});
    let both = patch(&q, json!({"AB":{"drive":{"start":t},"left":{"start":t}}}));
    assert!(study(&both).iter().all(|q| q.wrap_ready));
    let mismatch = patch(
        &both,
        json!({"AB":{"drive":{"start":{"target":{"diameter":33}}}}}),
    );
    for m in &study(&mismatch)[0..2] {
        assert!(!m.wrap_ready && m.holds.join(" ").contains("common centered"));
    }
    let d = new_bike(&json!({"bike":"trail","layout":"direct"})).unwrap();
    let s = patch(
        &d,
        json!({"AR":{"drive":{"start":{"target":{"diameter":34,"width":25}}}},
                          "AF":{"drive":{"start":{"target":{"diameter":34,"width":29}}}}}),
    );
    for m in study(&s)
        .iter()
        .filter(|m| m.code == "AR" || m.code == "AF")
    {
        assert!(m.holds.join(" ").contains("overlapping supports"));
    }
    let same = patch(
        &s,
        json!({"AR":{"drive":{"start":{"target":{"width":29}}}}}),
    );
    assert!(
        study(&same)
            .iter()
            .all(|m| !m.holds.join(" ").contains("overlapping supports"))
    );
}

#[test]
fn moving_stock_numbers_are_specific_to_the_hand_and_require_version_eight() {
    let q = baseline();
    let numbered = patch(&q, json!({"AB":{"left":{"spec":"Test · Ø19-090"}}, "BC":{"drive":{"spec":"Set 2"}}}));
    assert_eq!(numbered["version"], 8);
    assert_eq!(normalize(numbered.clone()).unwrap(), numbered);
    let rows = study(&numbered);
    assert!(rows[0].spec.is_empty());
    assert_eq!(rows[1].spec, "Test · Ø19-090");
    assert_eq!(rows[2].spec, "Set 2");
    assert_eq!(rows[3].spec, "Set 2");
    let c = patch(&numbered, json!({"BC":{"drive":{"spec":""}}}));
    assert_eq!(c["version"], 8);
    let reset = patch(&c, json!({"AB":{"left":{"spec":""}}}));
    assert_eq!(reset, q);
    let mut bad = q.clone();
    bad["version"] = json!(8);
    assert!(normalize(bad).unwrap_err().contains("stock number"));
    for spec in ["Ø".repeat(121), "bad\nrow".to_string()] {
        let data = json!({"linkage":{"hardware":{"members":{"AB":{"drive":{"spec":spec}}}}}});
        assert!(update(&q, &data).unwrap_err().contains("stock number"));
    }
}
