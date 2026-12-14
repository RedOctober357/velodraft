use serde_json::{Value, json};
use std::f64::consts::PI;
use velodraft::{
    linkage::{hardware, motion::Mechanism, plates, *},
    math::{unit, xy},
    project::{new_bike, normalize, solve_doc, update},
};
fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} != {b}")
}
fn trail(layout: &str) -> Value {
    new_bike(&json!({"bike":"trail","layout":layout})).unwrap()
}
fn patch(doc: &Value, value: Value) -> Value {
    update(doc, &json!({"linkage":{"hardware":value}})).unwrap()
}
fn config(doc: &Value) -> Assembly {
    serde_json::from_value(doc["design"]["linkage"].clone()).unwrap()
}
fn report(doc: &Value) -> Vec<plates::Plate> {
    let a = config(doc);
    let p = a.pose(solve_doc(doc).unwrap().p["rear"]).unwrap();
    plates::reports(&a, &p)
}
fn at(r: &plates::Plate, key: usize) -> &plates::Hole {
    r.holes.iter().find(|h| h.id == KEYS[key]).unwrap()
}
fn setup() -> Value {
    patch(&trail("horst"), json!({"plates":{}}))
}
#[test]
fn schema_guard_modes_and_old_projects() {
    let old = trail("horst");
    assert_eq!(old["version"], 2);
    assert!(old["design"]["linkage"]["hardware"].get("plates").is_none());
    assert_eq!(old, normalize(old.clone()).unwrap());
    let on = patch(&old, json!({"plates":{}}));
    assert_eq!(on["version"], 4);
    assert_eq!(on, normalize(on.clone()).unwrap());
    assert_eq!(
        old["design"]["linkage"]["points"],
        on["design"]["linkage"]["points"]
    );
    let off = patch(&on, json!({"plates":{"enabled":false}}));
    let a = config(&off);
    assert!(plates::active(&a).is_none());
    assert_eq!(
        solve_doc(&old).unwrap().motion,
        solve_doc(&off).unwrap().motion
    );
    assert_eq!(patch(&off, json!({"plates":null})), old);
    let mut bad = old.clone();
    bad["version"] = json!(4);
    assert!(normalize(bad).is_err());
    let direct = trail("direct");
    assert!(update(&direct, &json!({"linkage":{"hardware":{"plates":{}}}})).is_err());
    assert_eq!(
        update(&on, &json!({"linkage":{"layout":"direct"}})).unwrap()["version"],
        2
    );
}
#[test]
fn a_known_horst_plate_and_nominal_pockets() {
    let doc = setup();
    let a = config(&doc);
    let p = a.pose(solve_doc(&doc).unwrap().p["rear"]).unwrap();
    let r = &plates::reports(&a, &p)[0];
    assert_eq!(r.key, "DCF");
    close(r.radius, 18.);
    close(r.outer, 92.);
    close(r.gap, 76.);
    let d = at(r, D);
    let c = at(r, C);
    let f = at(r, F);
    assert_eq!(d.world, [-47., 271.]);
    assert_eq!(c.world, [-208., 303.]);
    assert_eq!(f.world, [-28., 359.]);
    close(c.local[0], (161f64 * 161. + 32. * 32.).sqrt());
    close(c.local[1], 0.);
    close(f.local[0], (-161. * 19. + 32. * 88.) / c.local[0]);
    close(f.local[1], (-161. * 88. - 32. * 19.) / c.local[0]);
    assert_eq!(d.local, [0., 0.]);
    close(d.diameter, 28.);
    close(c.diameter, 24.);
    close(f.diameter, 8.);
    close(d.through, 25.);
    close(c.through, 21.);
    close(f.through, 8.);
    close(d.depth, 7.);
    close(d.floor, 1.);
    close(d.edge, 4.);
    close(c.edge, 6.);
    assert_eq!(d.stack.as_ref().unwrap().spacer, [9.; 2]);
    assert_eq!(c.stack.as_ref().unwrap().spacer, [8.5; 2]);
    close(r.eye.as_ref().unwrap().boss, 23.);
    let area = (161. * 88. + 32. * 19.) / 2.
        + 18.
            * ((161f64.powi(2) + 32f64.powi(2)).sqrt()
                + (180f64.powi(2) + 56f64.powi(2)).sqrt()
                + (19f64.powi(2) + 88f64.powi(2)).sqrt())
        + PI * 18. * 18.;
    close(r.area, area);
    let removed = PI / 4. * ((28. * 28. + 24. * 24.) * 7. + 25. * 25. + 21. * 21. + 8. * 8. * 8.);
    close(r.volume.unwrap(), area * 8. - removed);
    close(r.mass.unwrap(), (area * 8. - removed) * 2. * 2.7 / 1000.);
    close(hardware::plate_mass(&a, &p), r.mass.unwrap());
    let data = hardware::report(&a, &p, 148.);
    close(data["eyes"][1]["grip"].as_f64().unwrap(), 92.);
    assert_eq!(data["holds"], json!([]));
    assert_eq!(data["bearings"], 8);
}
#[test]
fn stack_handedness_recess_and_different_widths() {
    let a = setup();
    let b = patch(
        &a,
        json!({"plates":{"seats":{"D":{"shift":2.25,"face":"outside","recess":0.5},"C":{"face":"through"}}},"offsets":{"C":[65,60]}}),
    );
    let r = &report(&b)[0];
    let d = at(r, D).stack.as_ref().unwrap();
    close(d.race_in, 38.5);
    close(d.race_out, 45.5);
    close(d.spacer[0], 7.25);
    close(d.spacer[1], 11.75);
    close(
        d.spacer.iter().sum::<f64>() + d.support_width,
        2. * d.race_in,
    );
    let c = at(r, C);
    let q = c.stack.as_ref().unwrap();
    assert_eq!(q.spacer, [11., 6.]);
    close(c.through, c.diameter);
    close(c.depth, 0.);
    let c = patch(&a, json!({"banks":{"C":{"bearing":"6802"}}}));
    let r = &report(&c)[0];
    let inner = at(r, C);
    close(inner.depth, 5.);
    close(inner.floor, 3.);
    assert_eq!(inner.stack.as_ref().unwrap().spacer, [10.5; 2]);
    let swapped = patch(
        &a,
        json!({"banks":{"D":{"bearing":{"id":14.2,"od":28.3,"width":6.4}},"B":{"bearing":"6901","count":4}}}),
    );
    let a = config(&swapped);
    let p = a.pose(solve_doc(&swapped).unwrap().p["rear"]).unwrap();
    let j = plates::joint(&a, D);
    close(j.bearing.od, 28.3);
    close(j.bearing.id, 14.2);
    assert!(j.code.is_none());
    close(plates::joint(&a, B).bank, 12.);
    assert_eq!(hardware::report(&a, &p, 148.)["bearings"], 10);
    assert_eq!(swapped, normalize(swapped.clone()).unwrap());
}
#[test]
fn never_substitute_unknown_or_extended_bearings() {
    let doc = setup();
    for hw in [
        json!({"banks":{"D":{"bearing":"398"}}}),
        json!({"banks":{"D":{"bearing":"10177"}}}),
        json!({"banks":{"D":{"bearing":"6902-1ZR"}}}),
        json!({"banks":{"D":{"bearing":"missing"}}}),
        json!({"banks":{"D":{"bearing":{"id":22,"od":22,"width":6}}}}),
        json!({"banks":{"D":{"bearing":{"id":12,"od":22,"width":6,"width2":5}}}}),
        json!({"banks":{"D":{"gramsEach":0}}}),
        json!({"banks":{"D":{"gramsEach":5555}}}),
        json!({"banks":{"D":{"count":4}}}),
        json!({"banks":{"F":{"bearing":"6902"}}}),
        json!({"banks":{"H":{"bearing":"6902"}}}),
        json!({"plates":{"gap":0}}),
        json!({"plates":{"density":-1}}),
        json!({"plates":{"seats":{"Z":{"face":"inside"}}}}),
        json!({"plates":{"seats":{"D":{"join":"outboard"}}}}),
        json!({"plates":{"seats":{"C":{"shift":1}}}}),
        json!({"plates":{"seats":{"F":{}}}}),
    ] {
        assert!(
            update(&doc, &json!({"linkage":{"hardware":hw}})).is_err(),
            "{hw}"
        );
    }
    let mut n = 0;
    for b in plates::SOURCES["bearings"].as_array().unwrap() {
        let ok = b["span"] == b["width"] && b["code"] != "608" && b["kind"] != "reference";
        let result = update(
            &doc,
            &json!({"linkage":{"hardware":{"banks":{"D":{"bearing":b["code"]}}}}}),
        );
        assert_eq!(result.is_ok(), ok, "{b}");
        if ok {
            let bank = plates::joint(&config(&result.unwrap()), D);
            close(bank.bearing.od, b["od"].as_f64().unwrap());
            close(bank.bearing.id, b["id"].as_f64().unwrap());
            close(bank.bearing.width, b["width"].as_f64().unwrap());
            close(bank.grams_each, b["gramsEach"].as_f64().unwrap());
            assert_eq!(bank.mass_source, "Enduro");
            n += 1;
        }
    }
    assert_eq!(n, 13);
}

#[test]
fn compare_pivot_mass_preserve_legacy_and_clear_stale_scale_readings() {
    fn total(doc: &Value) -> plates::HardwareMass {
        let a = config(doc);
        plates::hardware_mass(&a, &plates::joints(&a))
    }
    fn weight(doc: &Value) -> Value {
        let s = solve_doc(doc).unwrap();
        json!(s.weights.items)
            .as_array()
            .unwrap()
            .iter()
            .find(|v| v["key"] == "pivotHardware")
            .unwrap()
            .clone()
    }
    let old = trail("horst");
    close(total(&old).total, 194.);
    let changed = patch(&old, json!({"bearingCount":4}));
    assert!(total(&changed).legacy);
    close(total(&changed).total, 194.);
    let a = setup();
    let h = total(&a);
    assert_eq!(h.scaled_count, 4);
    close(h.bearings, 2. * (15.85 + 10.51) + 44.);
    close(h.total, 202.72);
    close(weight(&a)["auto"].as_f64().unwrap(), 202.7);
    let b = patch(
        &a,
        json!({"banks":{"A":{"gramsEach":15.},"C":{"gramsEach":10.7}}}),
    );
    assert_eq!(normalize(b.clone()).unwrap(), b);
    assert_eq!(total(&b).scaled_count, 2);
    close(total(&b).total, 211.1);
    let c = patch(&b, json!({"banks":{"A":{"count":4}}}));
    close(total(&c).total, 241.1);
    assert_eq!(plates::joint(&config(&c), A).mass_source, "entered");
    close(
        solve_doc(&c).unwrap().weights.frame - solve_doc(&b).unwrap().weights.frame,
        30.,
    );
    close(
        solve_doc(&c).unwrap().weights.complete - solve_doc(&b).unwrap().weights.complete,
        30.,
    );
    let d = patch(
        &c,
        json!({"bearingWidth":5.,"banks":{"C":{"bearing":"6802"}}}),
    );
    let cc = plates::joint(&config(&d), C);
    assert_eq!(cc.mass_source, "Enduro");
    close(cc.grams_each, 6.83);
    assert_eq!(plates::joint(&config(&d), A).mass_source, "scaled");
    let e = patch(
        &d,
        json!({"banks":{"C":{"bearing":"3802","gramsEach":12.5}}}),
    );
    let cc = plates::joint(&config(&e), C);
    assert_eq!(cc.mass_source, "entered");
    close(cc.grams_each, 12.5);
    let f = patch(&e, json!({"banks":{"C":{"gramsEach":null}}}));
    assert_eq!(plates::joint(&config(&f), C).mass_source, "Enduro");
    let g = patch(&b, json!({"plates":{"enabled":false}}));
    assert_eq!(plates::joint(&config(&g), C).mass_source, "scaled");
    let override_doc = update(&a, &json!({"weights":{"pivotHardware":310.}})).unwrap();
    let w = weight(&override_doc);
    close(w["grams"].as_f64().unwrap(), 310.);
    close(w["auto"].as_f64().unwrap(), 202.7);
    assert_eq!(w["entered"], true);
}
#[test]
fn all_mechanisms_keep_their_xy_motion_and_plate_coordinates() {
    let axle = xy(-455., 12.);
    for layout in [
        Layout::Horst,
        Layout::Driven,
        Layout::High,
        Layout::Twin,
        Layout::Six,
        Layout::Floating,
    ] {
        let old = preset(layout, axle);
        let mut a = old.clone();
        a.hardware.plates = Some(plates::Setup::default());
        let m = Mechanism::new(&a, axle).unwrap();
        let before = Mechanism::new(&old, axle).unwrap();
        let refp = plates::reports(&a, &m.base);
        for step in 0..=100 {
            let v = a.stroke * (step as f64 / 100.);
            let now = m.at(v).unwrap();
            assert_eq!(now.p, before.at(v).unwrap().p);
            let poses = plates::reports(&a, &now.p);
            assert_eq!(poses.len(), if layout == Layout::Six { 2 } else { 1 });
            let bars = hardware::bars(&a, &now.p, 148.);
            for (r, q) in poses.iter().zip(&refp) {
                close(r.area, q.area);
                close(r.perimeter, q.perimeter);
                for (v, hole) in r.holes.iter().zip(&q.holes) {
                    close(v.local[0], hole.local[0]);
                    close(v.local[1], hole.local[1]);
                    let axis = unit(r.axis);
                    let target = xy(r.holes[0].world[0], r.holes[0].world[1])
                        + axis * v.local[0]
                        + axis.perp() * v.local[1];
                    close(target.x, v.world[0]);
                    close(target.y, v.world[1]);
                }
                let edges: Vec<_> = bars
                    .iter()
                    .filter(|b| b.class == "plate" && b.code.chars().all(|ch| r.key.contains(ch)))
                    .collect();
                assert_eq!(edges.len(), 6);
                for b in edges {
                    close(b.start.z, b.end.z);
                    close(b.start.z.abs(), (r.gap + r.thickness) / 2.);
                    close(b.radius, r.radius);
                }
            }
        }
    }
}
#[test]
fn keep_geometry_and_assembly_holds_separate() {
    let s = setup();
    for bad in [
        json!({"rocker":6}),
        json!({"plates":{"minimumWeb":83}}),
        json!({"plates":{"seats":{"D":{"land":7}}}}),
        json!({"plates":{"seats":{"D":{"recess":1}}}}),
        json!({"trunnion":true,"bodyAtF":true}),
    ] {
        let b = patch(&s, bad);
        let h = &report(&b)[0];
        assert!(h.mass.is_none() && !h.cut_holds.is_empty());
        let a = config(&b);
        assert!(hardware::plate_mass(&a, &a.pose(xy(-455., 12.)).unwrap()) > 0.);
    }
    let fail = patch(&s, json!({"plates":{"gap":28}}));
    let r = &report(&fail)[0];
    assert!(
        r.fit_holds.iter().any(|v| v.starts_with("D drive"))
            && r.fit_holds.iter().any(|v| v.starts_with("F mount"))
    );
    assert!(r.mass.is_some() && r.cut_holds.is_empty());
    let six = patch(&trail("six"), json!({"plates":{}}));
    let q = report(&six);
    assert_eq!(at(&q[0], J).stack.as_ref().unwrap().free, [-5.5; 2]);
    assert_eq!(at(&q[1], H).stack.as_ref().unwrap().free, [-12.5; 2]);
    assert!(q.iter().all(|v| v.fit_holds.len() == 2));
    let corrected = patch(
        &six,
        json!({"plates":{"gap":104,"secondGap":40},"offsets":{"C":[72,72],"J":[40,40],"H":[40,40]}}),
    );
    let q = report(&corrected);
    for r in &q {
        assert!(r.fit_holds.is_empty() && r.cut_holds.is_empty(), "{r:?}")
    }
    for (r, k) in [(&q[0], J), (&q[1], H), (&q[0], C)] {
        assert_eq!(at(r, k).stack.as_ref().unwrap().free, [3.5; 2])
    }
}

#[test]
fn six_bar_stack_clearance_does_not_replace_a_full_sweep() {
    let doc = trail("six");
    let a = patch(
        &doc,
        json!({"plates":{"gap":104,"secondGap":40},"offsets":{"C":[72,72],"J":[40,40],"H":[40,40]}}),
    );
    let b = patch(
        &doc,
        json!({"plates":{"gap":76,"secondGap":64,"seats":{"J":{"join":"outboard"}}},"offsets":{"J":[62,62],"H":[62,62]}}),
    );
    for (test, should_touch) in [(&a, true), (&b, false)] {
        let s = solve_doc(test).unwrap();
        let spec = config(test);
        let model = Mechanism::new(&spec, s.p["rear"]).unwrap();
        let plates = plates::reports(&spec, &model.base);
        assert!(
            plates
                .iter()
                .all(|p| p.cut_holds.is_empty() && p.fit_holds.is_empty())
        );
        let design = serde_json::from_value(test["design"].clone()).unwrap();
        let gaps = clearance::evaluate(&design, &s, &model).unwrap();
        for side in ["Drive", "Non-drive"] {
            let related: Vec<_> = gaps
                .iter()
                .filter(|g| g.side == side && g.check.to_lowercase().contains("plate"))
                .collect();
            assert!(related.len() >= 6);
            let shock = *related.iter().find(|g| g.check == "Plate / shock").unwrap();
            assert_eq!(shock.value < 0., should_touch);
            assert!(shock.detail.starts_with("GHF"));
            if should_touch {
                assert!(shock.value < -1. && shock.value > -2.)
            } else {
                assert!(related.iter().all(|g| g.value >= g.minimum), "{related:?}")
            }
        }
    }
}

#[test]
fn mirrored_extensions_change_contact_planes_never_the_pockets() {
    let base = setup();
    let outside = patch(
        &base,
        json!({"banks":{
          "D":{"bearing":"6902-E-BO","extension":{"inside":0,"outside":3},"gramsEach":18.2},
          "C":{"bearing":{"id":15,"od":24,"width":7},"extension":{"inside":0,"outside":3,"diameter":17}}
        }}),
    );
    assert_eq!(outside["version"], 6);
    assert_eq!(outside, normalize(outside.clone()).unwrap());
    let p = &report(&outside)[0];
    let d = at(p, D);
    let z = d.stack.as_ref().unwrap();
    close(d.depth, 7.);
    close(d.floor, 1.);
    close(z.reach_out, -2.);
    close(z.race_out, 48.);
    close(z.race_in, 38.);
    assert_eq!(z.spacer, [9.; 2]);
    close(d.bearing.as_ref().unwrap().outer, 96.);
    assert_eq!(at(p, C).stack.as_ref().unwrap().spacer, [5.5; 2]);
    assert_eq!(p.fit_holds.len(), 1);
    assert!(p.fit_holds[0].contains("Measure"));
    let flip = patch(
        &outside,
        json!({"banks":{"D":{"extension":{"outside":0,"inside":3}}}}),
    );
    let other = &report(&flip)[0];
    let j = at(other, D).bearing.as_ref().unwrap();
    close(j.grams_each, 18.2);
    assert_eq!(j.mass_source, "entered");
    close(j.inner, 70.);
    close(j.outer, 90.);
    close(j.drive, 41.5);
    let v = at(other, D).stack.as_ref().unwrap();
    assert_eq!(v.spacer, [6.; 2]);
    assert_eq!(v.free, [9.; 2]);
    close(v.reach_in, -3.);
    assert!(other.fit_holds.is_empty());
    close(other.volume.unwrap(), report(&base)[0].volume.unwrap());
    let outside_seat = patch(
        &flip,
        json!({"plates":{"seats":{"D":{"face":"outside","shift":1}}},"banks":{"D":{"extension":{"diameter":25}}}}),
    );
    assert!(report(&outside_seat)[0].fit_holds[0].contains("relief"));
    let ok = patch(
        &outside_seat,
        json!({"banks":{"D":{"extension":{"diameter":18}}}}),
    );
    let plate = &report(&ok)[0];
    assert!(plate.fit_holds.is_empty());
    assert_eq!(at(plate, D).stack.as_ref().unwrap().spacer, [6., 8.]);
    let too_wide = patch(&ok, json!({"plates":{"seats":{"D":{"supportWidth":71}}}}));
    assert!(
        report(&too_wide)[0]
            .fit_holds
            .iter()
            .any(|x| x.contains("negative spacer"))
    );
    let reset = patch(
        &flip,
        json!({"banks":{"D":{"bearing":"6902"},"C":{"bearing":null}}}),
    );
    assert_eq!(reset["version"], 4);
    let plain = plates::joint(&config(&reset), D);
    assert_eq!(plain.mass_source, "Enduro");
    assert!(plain.extension.is_none());
    assert_eq!(
        at(&report(&reset)[0], D).stack.as_ref().unwrap().spacer,
        [9.; 2]
    );
}

#[test]
fn extended_catalog_is_distinct_from_frame_survey_and_requires_orientation() {
    let base = setup();
    let all = &*plates::races::PRODUCTS;
    assert_eq!(all.len(), 13);
    let mut names = std::collections::BTreeSet::new();
    for b in all {
        assert!(names.insert(&b.code));
        assert!(plates::approved_url(&b.source));
        assert!(!plates::approved_url(&format!("{}?other", b.source)));
        assert!(!plates::can_apply(&b.code));
        assert!(b.id < b.od && b.width < b.span && b.grams_each > 0.);
        let n = b.span - b.width;
        for inside in [0., 0.3 * n, n] {
            let doc = patch(
                &base,
                json!({"rocker":12,"banks":{"D":{"bearing":b.code,"count":2,
                "extension":{"inside":inside,"outside":n-inside,"diameter":b.id+1.}}}}),
            );
            let p = &report(&doc)[0];
            let j = at(p, D).bearing.as_ref().unwrap();
            assert_eq!(p.fit_holds.is_empty(), b.inner_confirmed, "{}", b.code);
            close(j.grams_each, b.grams_each);
            close(j.bearing.width, b.width);
            close(j.outer - j.inner, 2. * b.span);
            close(at(p, D).depth, b.width);
            assert_eq!(j.mass_source, "Enduro");
        }
    }
    for bad in [
        json!({"bearing":"6902-E"}),
        json!({"bearing":"6902-E","extension":{"inside":3}}),
        json!({"bearing":"6902-E","extension":{"inside":-1,"outside":4}}),
        json!({"bearing":"6902-E","extension":{"inside":0,"outside":2}}),
        json!({"bearing":"6902-E","extension":{"inside":0,"outside":3,"diameter":28}}),
        json!({"bearing":"6902-E","extension":{"inside":0,"outside":3,"diameter":15}}),
        json!({"bearing":"6902-E","extension":{"inside":0,"outside":3},"count":4}),
        json!({"bearing":"6902","extension":{"inside":1,"outside":0}}),
        json!({"bearing":{"id":15,"od":28,"width":7},"extension":{"inside":0,"outside":0}}),
        json!({"extension":{"inside":1,"outside":0}}),
    ] {
        assert!(
            update(&base, &json!({"linkage":{"hardware":{"banks":{"D":bad}}}})).is_err(),
            "{bad}"
        );
    }
    let mut stray = base.clone();
    stray["version"] = json!(6);
    assert!(normalize(stray).is_err());
}
