//! Component weights in grams. A saved override applies to one installed slot.
//! A missing slot contributes nothing, even when a project remembers an override.
use crate::{
    miter::Pattern,
    model::{Design, Member, Profile, Solved},
    project::{available, CATALOG},
};
use serde::Serialize;
use serde_json::Value;
use std::{collections::BTreeMap, f64::consts::PI};

const TUBES: [(&str, &str); 12] = [
    ("ht", "Head tube"),
    ("tt", "Top tube"),
    ("dt", "Down tube"),
    ("st", "Seat tube"),
    ("bb", "BB shell"),
    ("cs", "Chainstay · drive"),
    ("csL", "Chainstay · non-drive"),
    ("ss", "Seatstay · drive"),
    ("ssL", "Seatstay · non-drive"),
    ("cbr", "Chainstay bridge"),
    ("sbr", "Seatstay bridge"),
    ("brace", "Brace"),
];
pub const SLOTS: &[&str] = &[
    "frame",
    "dropouts",
    "inserts",
    "yoke",
    "fittings",
    "joining",
    "finish",
    "frameExtra",
    "linkStock",
    "rockers",
    "pivotHardware",
    "shock",
    "idler",
    "fork",
    "headset",
    "stem",
    "bar",
    "grips",
    "frontWheel",
    "rearWheel",
    "frontTire",
    "rearTire",
    "air",
    "cranks",
    "rings",
    "bbUnit",
    "pedals",
    "cassette",
    "chain",
    "rearMech",
    "frontMech",
    "shift",
    "brakes",
    "frontRotor",
    "rearRotor",
    "post",
    "remote",
    "clamp",
    "saddle",
    "racks",
    "fenders",
    "cargo",
    "bags",
    "extras",
];
pub fn check_key(k: &str) -> Result<(), String> {
    if SLOTS.contains(&k) || k.strip_prefix("tube.").is_some_and(crate::extra::valid_id)
        || TUBES.iter().any(|(id, _)| k.strip_prefix("tube.") == Some(*id)) {
        Ok(())
    } else {
        Err(format!("Unknown weight item '{k}'. Use a reported item key."))
    }
}
pub fn validate(v: &BTreeMap<String, f64>) -> Result<(), String> {
    for (k, n) in v {
        check_key(k)?;
        if !(0.0..=100_000.).contains(n) || k == "frame" && *n == 0. {
            return Err(format!("Check {k} weight. Use grams up to 100000 and a positive whole frame weight."));
        }
    }
    Ok(())
}

/// Loadout changes the visible equipment and total mass. It must never
/// rewrite physical mounting rows or discard the fit study.
#[derive(Default, Debug, Clone, Copy, PartialEq, Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Loadout {
    Bike,
    Empty,
    #[default]
    Packed,
}
impl Loadout {
    pub fn packed(&self) -> bool { *self == Self::Packed }
}

#[derive(Default, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Packing {
    pub mode: Loadout,
    pub bike: f64,
    pub empty: f64,
    pub packed: f64,
    pub contents: f64,
}

#[derive(Default, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Estimate {
    pub loadout: Packing,
    pub items: Vec<Item>,
    // Preserve physical inventory for shop costs and jobs in Bike only.
    // The original index keeps the bill of materials in a stable order.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub unloaded: Vec<(usize, Item)>,
    pub calculated_frame: f64,
    pub frame: f64,
    pub parts: f64,
    pub complete: f64,
    pub cut_tubes: f64,
    pub held: Vec<String>,
    pub inactive: Vec<String>,
    pub weighed_frame: bool,
}
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    key: String,
    label: String,
    group: &'static str,
    frame: bool,
    basis: &'static str,
    note: String,
    auto: f64,
    grams: f64,
    entered: bool,
    source: Option<&'static str>,
}

// End depth varies around the cut. Integrate the area of the wall removed along
// each generator, then average by perimeter. Signed depths add back extensions.
// Hold the full modeled tube when a contour is invalid. Unmodeled ends stay square.
pub fn cut_mass(t: &Profile, m: &Member, a: Option<&Pattern>, b: Option<&Pattern>) -> f64 {
    if !m.pattern_ok || m.blank <= 0. {
        return 0.;
    }
    let (za, zb) = crate::stock::zones(t, m);
    let end = |p: &Pattern| {
        let far = p.end == "B";
        let along = |d: f64| if far { m.length - d } else { d };
        let mut bounds = [za, za + t.ta, m.length - zb, m.length - zb - t.tb].map(along);
        bounds.sort_by(f64::total_cmp);
        let rate = p.stock.height_rate + p.stock.width_rate;
        let area = |d: f64| {
            let x = along(d);
            let wall = t.gauge_at(if t.raw_butts { x } else { x.clamp(0., m.length) }, m.length, za, zb);
            if p.stock.formed(){return p.stock.cross(p.height,p.breadth).wall_area(wall)*t.density()}
            let diameter = (p.height + p.breadth) / 2. + rate * d;
            PI * wall * (diameter - wall).max(0.) * t.density()
        };
        // Two-point Gauss integration is exact for each quadratic between
        // successive wall breaks when the outside dimensions vary linearly.
        let slab = |lo: f64, hi: f64| {
            let mid = (lo + hi) / 2.;
            let step = (hi - lo) * 0.28867513459481287;
            (area(mid - step) + area(mid + step)) * (hi - lo) / 2.
        };
        let removed = |depth: f64| {
            let (mut lo, hi) = (depth.min(0.), depth.max(0.));
            let mut grams = 0.;
            for d in bounds {
                if lo < d && d < hi {
                    grams += slab(lo, d);
                    lo = d;
                }
            }
            (grams + slab(lo, hi)) * depth.signum()
        };
        if p.width <= 0. || p.points.len() < 2 {
            return 0.;
        }
        let mut prev = removed(p.points[0][1]);
        let mut sum = 0.;
        for pair in p.points.windows(2) {
            let now = removed(pair[1][1]);
            sum += (prev + now) * (pair[1][0] - pair[0][0]) / 2.;
            prev = now;
        }
        sum / p.width
    };
    a.map_or(0., end) + b.map_or(0., end)
}

struct Entry {
    grams: f64,
    basis: &'static str,
    note: String,
    source: Option<&'static str>,
}
fn guess(grams: f64, note: impl Into<String>) -> Entry {
    Entry { grams, basis: "Estimate", note: note.into(), source: None }
}
fn reference(grams: f64, source: &'static str, note: impl Into<String>) -> Entry {
    Entry { grams, basis: "Reference", note: note.into(), source: Some(source) }
}
fn catalog(g: &Value, choices: &Value, slot: &str, keys: &[&str], source: &'static str) -> Option<Entry> {
    let id = choices.get(slot)?.as_str()?;
    let row = CATALOG[slot].as_array()?.iter().find(|p| p["id"] == id)?;
    let grams = row.get("grams")?.as_f64()?;
    if keys.iter().any(|&k| {
        let target = &row["g"][k];
        if let (Some(a), Some(b)) = (g[k].as_f64(), target.as_f64()) {
            (a - b).abs() > 0.001
        } else {
            g[k] != *target
        }
    }) {
        return None;
    }
    Some(Entry { grams, basis: "Published", note: row["title"].as_str()?.into(), source: Some(source) })
}

fn fork(g: &crate::model::Geometry, mtb: bool) -> Entry {
    if g.fork_type != "suspension" {
        return guess(if mtb { 890. } else { 485. }, "Rigid with axle · check material and steerer");
    }
    match g.fork_model.as_str() {
        "fox32tc" if g.fork_trim == "Factory" => {
            reference(1161., "weightfox32tc", "FOX 32 TC Factory · 700c, 50 mm")
        }
        "fox32sc" if g.fork_trim == "Factory" => reference(1276., "weightfox32sc", "FOX 32 SC Factory · 29″"),
        "fox34sl" if g.fork_trim == "Factory" => {
            reference(1503., "weightfox34sl", "FOX 34 SL Factory · 29″, 130 mm")
        }
        "fox36sl" if g.fork_trim == "Factory" => reference(1755., "weightfox36sl", "FOX 36 SL Factory · 29″"),
        "fox38" if g.fork_trim == "Factory" => reference(2360., "weightfox38", "FOX 38 Factory · 29″, 180 mm"),
        "fox40" if g.fork_trim == "Factory" => reference(2745., "weightfox40", "FOX 40 Factory · 27.5″, 203 mm"),
        "foxpodium" if g.fork_trim == "Factory" => reference(2695., "weightfoxpodium", "FOX Podium Factory"),
        "sidSl" => reference(1326., "weightsidSl", "SID SL Ultimate C1"),
        "sid" => reference(1537., "weightsid", "SID Ultimate C1 · 120 mm"),
        "pike" => reference(1887., "weightpike", "Pike Ultimate C1 · 29″, 140 mm"),
        "lyrik" => reference(2028., "weightlyrik", "Lyrik Ultimate D1 · 29″, 160 mm"),
        "zeb" => reference(2341., "weightzeb", "ZEB Ultimate A3 · 29″, 190 mm"),
        "wren" => guess(2250., "Inverted fork and axle · verify on scale"),
        _ => guess(
            1060. + g.travel * 4.4 + (g.stanchion - 28.).max(0.) * 38.,
            format!("{} mm travel · Ø{} mm · with axle", g.travel, g.stanchion),
        ),
    }
}

pub fn estimate(d: &Design, s: &Solved, choices: &Value) -> Estimate {
    let g = &d.g;
    let mut r = Estimate::default();
    let mut add = |key: &str, label: &str, group, entry: Entry| {
        let frame = matches!(group, "Tubing" | "Frame hardware");
        let auto = (entry.grams.max(0.) * 10.).round() / 10.;
        let entered = d.weights.get(key);
        let grams = entered.copied().unwrap_or(auto);
        r.items.push(Item {
            key: key.into(),
            label: label.to_owned(),
            group,
            frame,
            basis: entry.basis,
            note: entry.note,
            auto,
            grams,
            entered: entered.is_some(),
            source: entry.source,
        });
        if group == "Tubing" {
            r.cut_tubes += auto;
        }
        if frame {
            r.calculated_frame += grams
        } else {
            r.parts += grams
        }
    };
    for (id, name) in TUBES.into_iter().chain(d.extra_tubes.iter().map(|t| {
        (t.id.as_str(), d.tubes[&t.id].label.as_str())
    })) {
        if !available(s, g, id) {
            continue;
        }
        let m = &s.tubes[id];
        let p = if id.ends_with('L') && (!g.asymmetric || !d.tubes.contains_key(id)) {
            &d.tubes[&id[..2]]
        } else {
            &d.tubes[id]
        };
        let held = !m.form_ok || !m.pattern_ok || m.blank <= 0. || m.cut_mass >= m.mass;
        let grams = if held { m.mass } else { m.mass - m.cut_mass };
        if held {
            r.held.push(name.into())
        }
        let detail = if held {
            "uncut estimate · check layout".to_string()
        } else if m.cut_mass.abs() < 0.05 {
            "square ends".to_string()
        } else if m.cut_mass < 0. {
            format!("{:.1} g to joint · {:.1} g tip extension", m.mass, -m.cut_mass)
        } else {
            format!("{:.1} g to joint · {:.1} g removed", m.mass, m.cut_mass)
        };
        add(
            &format!("tube.{id}"),
            name,
            "Tubing",
            Entry {
                grams,
                basis: if held { "Provisional" } else { "Calculated" },
                note: format!("{} · {}", p.material, detail),
                source: None,
            },
        );
    }
    let hardware = "Frame hardware";
    let mtb = g.front_tire.max(g.rear_tire) >= 50. || g.travel >= 80. && g.fork_type == "suspension";
    let slider = g.dropout_type == "slider" || g.slider_model != "fixed";
    let part_mass=|key:&str|->Option<Entry>{
        let row=crate::rear_parts::builtin(key,choices[key].as_str()?)?;
        Some(Entry{grams:row["grams"].as_f64()?,basis:"Reference",
            note:format!("{} {} · supplier estimate",row["brand"].as_str()?,row["title"].as_str()?),source:None})
    };
    let drops = if g.slider_model == "dso22" {
        reference(190., "dso22", "DSO-22 · assumes pair without inserts")
    } else if let Some(entry)=part_mass("dropout"){entry
    } else if slider {
        guess(200., "Sliding bodies, pair")
    } else if g.dropout_type == "track" {
        guess(130., "Fixed ends, pair")
    } else {
        guess(if mtb { 155. } else { 125. }, "Pair with any hanger, excludes axle")
    };
    add("dropouts", "Dropouts", hardware, drops);
    if slider {
        let mass=choices["insert"].as_str().and_then(|code|{
            let (right,left)=crate::inserts::pair(code)?;
            Some(Entry{grams:right["grams"].as_f64()?+left["grams"].as_f64()?,basis:"Reference",
                note:format!("{code} · published pair weights. Verify extra fasteners."),source:None})
        }).unwrap_or_else(||guess(110., "Pair with adjusters and hanger"));
        add("inserts", "Inserts & bolts", hardware, mass)
    }
    if let Some(link) = &d.linkage {
        use crate::linkage::{hardware::{tube_mass,plate_mass},plates};
        if let Ok(p) = link.pose(s.p["rear"]) {
            add("linkStock","Moving link stock",hardware,guess(tube_mass(link,&p,g.hub_width),
                "Round sections between pivot centers · before coping or machining"));
            let plates=plate_mass(link,&p);
            if plates>0.{
                let note=if let Some(spec)=crate::linkage::plates::active(link){
                    let held=crate::linkage::plates::reports(link,&p).iter().any(|q|q.mass.is_none());
                    if held{r.held.push("Rocker plates".into())}
                    format!("Matched plates · {:.2} g/cm³ · {}",spec.density,
                        if held{"solid outline for any held pair"}else if spec.window.is_some()||spec.second_window.is_some(){"nominal stepped seats, bolt holes and openings"}else{"nominal stepped seats and bolt holes"})
                }else{"Paired aluminum plate envelopes with nominal bores".into()};
                add("rockers","Rocker plates",hardware,guess(plates,note))
            }
            let banks=plates::joints(link);
            let mass=plates::hardware_mass(link,&banks);
            let note=if mass.legacy {
                "Legacy allowance · set a pivot bearing in Rockers for a size-based estimate".into()
            }else{
                let scaled=if mass.scaled_count>0{format!(" ({} scaled)",mass.scaled_count)}else{String::new()};
                let count=plates::active(link).map_or(0,|s|s.axles.values().filter(|t|t.grams.is_some()).count());
                let individual=if count>0{format!(" · {count} measured hardware set(s)")}else{String::new()};
                format!("{:.1} g bearings{} + {:.1} g axles and spacers + {:.1} g shock mounts{}",mass.bearings,scaled,mass.pivots,mass.eyes,individual)
            };
            add("pivotHardware","Pivots & shock hardware",hardware,guess(mass.total,note));
            add("shock","Rear shock","Suspension",guess(if link.hardware.piggy || link.hardware.shock_fit.is_some(){580.}else{385.},
                "Generic allowance · enter actual damper and spring together"));
            if link.idler(){add("idler","Idler & mount","Drivetrain",guess(75.,"Generic allowance"))}
        }
    }
    if g.yoke && d.linkage.is_none() {
        add(
            "yoke",
            "Chainstay yoke",
            hardware,
            part_mass("yoke").unwrap_or_else(||guess(if g.yoke_ds { 95. } else { 175. }, "Replace with your machined weight")),
        )
    }
    let bosses = s
        .mounts
        .iter()
        .filter(|row| row.spec.installed() && available(s, g, &row.spec.tube))
        .map(|row| row.spec.count as usize)
        .sum::<usize>();
    let guides = s.routes.iter().filter(|row| row.spec.enabled && available(s, g, &row.spec.tube)).count();
    let tabs = if g.brakes == "disc" && g.rear_rotor>0. { 28. } else { 0. };
    add(
        "fittings",
        "Bosses, guides & tabs",
        hardware,
        guess(
            4. * bosses as f64 + 5. * guides as f64 + tabs,
            format!("{bosses} bosses · {guides} fittings · {tabs} g brake tab"),
        ),
    );
    add("joining", "Welds or filler", hardware, guess(35., "Allowance for joining material"));
    add("finish", "Paint & finish", hardware, guess(100., "Set to zero for a bare finish"));
    add("frameExtra", "Other frame items", hardware, guess(0., "Gussets, sleeves or other hardware"));

    let settings = serde_json::to_value(g).unwrap_or_default();
    let steering = "Steering";
    if let Some(grams)=s.m.get("forkBuildMass"){
        add("fork","Custom rigid fork",steering,guess(*grams, if s.m["forkHeld"]>0.{"Some cuts held · uncut stock and entered hardware"}else{"Cut tubing + entered dropout pair and socket crown"}));
    }else{ add("fork", "Fork", steering, fork(g, mtb)); }
    add(
        "headset",
        "Headset & spacers",
        steering,
        guess(103. + g.spacers * 0.8, "Bearings, races, spacers and top cap"),
    );
    add(
        "stem",
        "Stem",
        steering,
        match choices["stem"].as_str(){
            Some(id) if id.starts_with("enve-")=>catalog(&settings,choices,"stem",
                &["stem","stemAngle","stemClamp","stemFace","stemReach","stemStack","stemOffset"],
                if id.starts_with("enve-aero-"){"enveAero"}else{"enveHigh"}),
            _=>catalog(&settings, choices, "stem", &["stem", "stemAngle", "stemClamp", "collar", "stemFace"], "onestem")
        }
            .unwrap_or_else(|| {
                guess(if mtb { 160. } else { 135. }, format!("{} mm extension with bolts", g.stem))
            }),
    );
    let bar_source = match choices["bar"].as_str() {
        Some(v) if v.starts_with("alu-") => "onebaralu",
        Some("e-800-35") => "onebars",
        _ => "onebar",
    };
    let mut bar = catalog(
        &settings,
        choices,
        "bar",
        &["barStyle", "barClamp", "barStock", "barRise", "barSweep", "barUpsweep"],
        bar_source,
    )
    .unwrap_or_else(|| {
        guess(if g.bar_style == "drop" { 270. } else { g.bar_stock * 0.4 }, "Generic bar at stock width")
    });
    if g.bar_width < g.bar_stock && g.bar_stock > 0. && g.bar_style != "drop" {
        bar.grams *= g.bar_width / g.bar_stock;
        bar.note = format!("{} · scaled to {} mm", bar.note, g.bar_width);
        bar.basis = "Estimate";
    }
    add("bar", "Handlebar", steering, bar);
    add(
        "grips",
        "Grips or tape",
        steering,
        guess(if g.bar_style == "drop" { 80. } else { 110. }, "Includes bar ends"),
    );

    let wheels = "Wheels & tires";
    for front in [true, false] {
        let (bsd, width, spokes, rim, hub, pattern) = if front {
            (g.front_bsd, g.front_tire, g.front_spokes, g.front_rim_width, g.front_hub, &g.front_pattern)
        } else {
            (g.rear_bsd, g.rear_tire, g.rear_spokes, g.rear_rim_width, g.hub_width, &g.rear_pattern)
        };
        let scale = bsd / 622.;
        let rim_mass = (255. + rim * 8.5) * scale;
        let spoke_mass = if pattern == "spokes" { spokes * 6.9 * scale.sqrt() } else { 240. * scale };
        let hub_mass = if front {
            if hub >= 110. {
                180.
            } else {
                145.
            }
        } else if hub >= 148. {
            360.
        } else {
            315.
        };
        let detail = if pattern == "spokes" { format!("{spokes} spokes") } else { "generic wheel".into() };
        add(
            if front { "frontWheel" } else { "rearWheel" },
            if front { "Front wheel" } else { "Rear wheel" },
            wheels,
            guess(
                rim_mass + spoke_mass + hub_mass + if front { 0. } else { 45. },
                format!("{bsd} BSD · {detail} · hub{}", if front { "" } else { " & rear axle" }),
            ),
        );
        let tire = if width <= 32. {
            width * 9.8
        } else if width <= 47. {
            314. + (width - 32.) * 16.
        } else {
            554. + (width - 47.) * 27.
        };
        add(
            if front { "frontTire" } else { "rearTire" },
            if front { "Front tire" } else { "Rear tire" },
            wheels,
            guess(tire * scale, format!("{width}–{bsd} · check tire casing")),
        );
    }
    add("air", "Tubes or sealant", wheels, guess(if mtb { 250. } else { 165. }, "Pair with tape and valves"));

    if g.bb_present {
        let group = "Drivetrain";
        let belt = g.drive == "belt";
        let multi = g.drive == "derailleur";
        let n = 1 + (g.ring2 > 0.) as i32 + (g.ring3 > 0.) as i32;
        add(
            "cranks",
            "Crank arms & spindle",
            group,
            guess(if mtb { 590. } else { 535. }, format!("{} mm pair without rings", g.crank)),
        );
        add(
            "rings",
            if belt { "Front sprocket" } else { "Chainrings" },
            group,
            guess(28. + g.ring * 1.45 + 55. * (n - 1) as f64, format!("{n} fitted · includes bolts or lockring")),
        );
        add("bbUnit", "Bottom bracket", group, guess(92., format!("{} · bearings and cups only", g.bb_standard)));
        add("pedals", "Pedals", group, guess(if mtb { 370. } else { 285. }, "Pair · set to zero to exclude"));
        if multi {
            add(
                "cassette",
                "Cassette",
                group,
                guess(
                    145. + (g.big_cog - 24.).max(0.) * 10. + g.gear_count * 3.,
                    format!("{} speeds · {}–{}T", g.gear_count, g.small_cog, g.big_cog),
                ),
            );
            let wireless = g.shift_control == "wireless";
            let electronic = wireless || g.shift_control == "wired";
            if g.derailleur != "None" {
                add(
                    "rearMech",
                    "Rear derailleur",
                    group,
                    guess(
                        (if mtb { 310. } else { 235. })
                            + if electronic {
                                if mtb {
                                    140.
                                } else {
                                    65.
                                }
                            } else {
                                0.
                            },
                        if g.mech_model.is_empty() { g.derailleur.as_str() } else { g.mech_model.as_str() },
                    ),
                );
            }
            if n > 1 {
                add(
                    "frontMech",
                    "Front derailleur",
                    group,
                    guess(if electronic { 150. } else { 100. }, "Includes mounting hardware"),
                )
            }
            let grams = if wireless { 75. } else { 145. };
            add(
                "shift",
                "Shift controls",
                group,
                guess(
                    grams * if n > 1 { 2. } else { 1. },
                    if wireless { "Remote and batteries" } else { "Controls and cables or wiring" },
                ),
            );
        } else {
            add(
                "cassette",
                "Rear sprocket",
                group,
                guess(if belt { 85. } else { 65. }, "Single sprocket and hardware"),
            )
        }
        add(
            "chain",
            if belt { "Belt" } else { "Chain" },
            group,
            if belt {
                guess(90., "Single drive belt")
            } else {
                let links = s.m.get("links").copied().unwrap_or(112.);
                guess(links * 2.2, format!("{links:.0} modeled links · 2.2 g each"))
            },
        );
    }
    if g.brakes != "none" && (g.brakes != "disc" || g.front_rotor > 0. || g.rear_rotor > 0.) {
        let disc = g.brakes == "disc";
        let single = disc && (g.front_rotor <= 0. || g.rear_rotor <= 0.);
        add(
            "brakes",
            if single { "Single brake" } else { "Brake set" },
            "Brakes",
            guess(
                if single {
                    if mtb { 310. } else { 292.5 }
                } else if disc {
                    if mtb {
                        620.
                    } else {
                        585.
                    }
                } else {
                    455.
                },
                if single { "One lever, line, caliper and hardware" } else { "Levers, lines, calipers and hardware" },
            ),
        );
        if disc {
            let rotor = |dia: f64| {
                guess(
                    126. * (dia / 160.).powf(1.7) * g.rotor_thick / 1.8,
                    format!("Ø{dia} mm with mounting hardware"),
                )
            };
            if g.front_rotor > 0. {
                add("frontRotor", "Front rotor", "Brakes", rotor(g.front_rotor))
            }
            if g.rear_rotor > 0. {
                add("rearRotor", "Rear rotor", "Brakes", rotor(g.rear_rotor))
            }
        }
    }
    let seat = "Seating";
    let dropper = g.post_type == "dropper";
    add(
        "post",
        "Seatpost",
        seat,
        catalog(
            &settings,
            choices,
            "post",
            &["postType", "postDia", "postTravel", "postLength", "postStack"],
            "oneup",
        )
        .unwrap_or_else(|| {
            if dropper {
                guess(220. + g.post_travel * 1.8, format!("{} mm dropper without remote", g.post_travel))
            } else {
                guess(115. + g.post_length * 0.4, "Fixed post with saddle head")
            }
        }),
    );
    if dropper {
        add("remote", "Dropper control", seat, guess(95., "Remote, cable and housing"))
    }
    if g.seat_clamp + g.seat_collar_lip > 0. {
        add("clamp", "Seat collar", seat, guess(25., "Separate clamp with bolt"))
    }
    let saddle = CATALOG["saddle"].as_array().and_then(|rows| {
        let row=rows.iter().find(|r| r["id"]==choices["saddle"])?;
        catalog(&settings,choices,"saddle",&["saddleLength","saddleWidth","saddleShape","saddleNose"],row["source"].as_str()?)
    });
    add("saddle", "Saddle", seat, saddle.unwrap_or_else(||guess(245., "Includes rails · check on scale")));
    let other = "Accessories";
    let racks = (g.front_rack as u8) + (g.rear_rack as u8);
    if racks > 0 {
        add("racks", "Racks", other, guess(520. * racks as f64, format!("{racks} racks including fasteners")))
    }
    if g.fenders {
        add("fenders", "Fenders", other, guess(465., "Pair with stays"))
    }
    let load=s.mounts.iter().filter(|r|available(s,g,&r.spec.tube)).map(|r|r.spec.load_grams()).sum::<f64>();
    if s.mounts.iter().any(|r|r.spec.installed()&&r.spec.cargo&&available(s,g,&r.spec.tube)){
        add("cargo","Mounted cargo",other,guess(load,"Entered base weights plus selected B-RAD hardware or stock pump. Contents are counted separately."))
    }
    let bags=s.bags.iter().map(|b|b.total_grams).sum::<f64>();
    if d.bags.iter().any(|b|b.enabled) {
        add("bags","Bags",other,guess(bags,"Entered weight per bag or fabric estimate from panels, gusset and reinforcement. Includes both fork bags when paired. Excludes unweighed hardware and contents."))
    }
    let extras = if !g.bb_present && g.footrest_width>0. {
        guess(0., "Enter measured footrest and other extras here. The layout omits their mass.")
    } else { guess(0., "Cages, inserts, tools or other extras") };
    add("extras", "Other components", other, extras);

    // Keep the same 0.001 g reporting precision as the project summary.
    let report = |n: f64| (n * 1000.).round() / 1000.;
    r.cut_tubes = report(r.cut_tubes);
    r.calculated_frame = report(r.calculated_frame);
    r.parts = report(r.parts);
    r.weighed_frame = d.weights.contains_key("frame");
    r.frame = d.weights.get("frame").copied().unwrap_or(r.calculated_frame);
    // Compare against the same masses used in the breakdown, including a
    // builder's aggregate override for bags or cargo. Never double that row
    // when the user has already weighed both bags on a fork.
    let empty = report(r.frame + r.parts);
    let removable = r.items.iter()
        .filter(|row| matches!(row.key.as_str(), "bags" | "cargo"))
        .map(|row| row.grams).sum::<f64>();
    let bags = d.bags.iter().filter(|b| b.enabled)
        .map(|b| b.contents_grams * b.quantity() as f64).sum::<f64>();
    let loads = s.mounts.iter()
        .filter(|r| r.spec.installed() && r.spec.cargo && available(s, g, &r.spec.tube))
        .map(|r| r.spec.contents_grams).sum::<f64>();
    let contents = report(bags + loads);
    r.loadout = Packing {
        mode: d.loadout,
        bike: report(empty - removable),
        empty,
        packed: report(empty + contents),
        contents,
    };
    match d.loadout {
        Loadout::Bike => {
            for (index, row) in std::mem::take(&mut r.items).into_iter().enumerate() {
                if matches!(row.key.as_str(), "bags" | "cargo") {
                    r.unloaded.push((index, row));
                } else {
                    r.items.push(row);
                }
            }
            r.parts = report(r.parts - removable);
        }
        Loadout::Packed if contents > 0. => {
            r.items.push(Item {
                key: "contents".into(),
                label: "Packed contents".into(),
                group: other,
                frame: false,
                basis: "Calculated",
                note: "Contents in active bags and installed cargo. Edit in Cargo or Frame Bags.".into(),
                auto: contents,
                grams: contents,
                entered: false,
                source: None,
            });
            r.parts = report(r.parts + contents);
        }
        _ => {}
    }
    r.complete = report(r.frame + r.parts);
    r.inactive = d
        .weights
        .keys()
        .filter(|key| *key != "frame" && !r.items.iter().any(|a| &a.key == *key))
        .cloned()
        .collect();
    r
}
