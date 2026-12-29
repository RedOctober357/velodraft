use super::*;

fn world(part: &Part) -> Member {
    let mut m = part.model.clone();
    m.a = part.tip(false);
    m.b = part.tip(true);
    for s in &mut m.stations {
        s.p = s.p + part.origin;
    }
    for b in &mut m.bends {
        b.start = b.start + part.origin;
        b.end = b.end + part.origin;
        b.center = b.center + part.origin;
        b.corner = b.corner + part.origin;
    }
    m.target_a = code(&m.target_a, part.bay == "Stoker").into();
    m.target_b = code(&m.target_b, part.bay == "Stoker").into();
    m
}

fn crossing(a: V, b: V, c: V, d: V) -> Option<V> {
    let p = intersection(a, b - a, c, d - c)?;
    ((p - a).dot(p - b) < 0. && (p - c).dot(p - d) < 0.).then_some(p)
}
fn gap(a: V, b: V, c: V, d: V) -> f64 {
    let x = b - a;
    let y = d - c;
    let w = a - c;
    let z = x.cross(y);
    let mut value = a
        .distance(a.closest(c, d))
        .min(b.distance(b.closest(c, d)))
        .min(c.distance(c.closest(a, b)))
        .min(d.distance(d.closest(a, b)));
    if z.dot(z) > 1e-10 {
        let t = y.cross(w).dot(z) / z.dot(z);
        let u = x.cross(w).dot(z) / z.dot(z);
        if (0.0..=1.).contains(&t) && (0.0..=1.).contains(&u) {
            value = value.min((a + x * t).distance(c + y * u));
        }
    }
    value
}
fn conflict(p: &Part, other: &Part) -> bool {
    let u = (p.model.b - p.model.a).norm();
    let a = p.model.a + u * p.model.trim_a;
    let b = p.model.b - u * p.model.trim_b;
    other.model.stations.windows(2).any(|w| {
        let r = w[0].cross().bound().max(w[1].cross().bound());
        gap(a, b, w[0].p + other.origin, w[1].p + other.origin) < p.profile.h * 0.5 + r - 1e-5
    })
}

struct Bay<'a> {
    d: &'a Design,
    layout: &'a Layout,
    pieces: &'a mut Vec<Part>,
    saws: &'a Value,
}

impl Bay<'_> {
    #[allow(clippy::too_many_arguments)]
    fn add(
        &mut self,
        id: &str,
        name: &str,
        a: V,
        b: V,
        first: &[&str],
        second: &[&str],
        hold: &str,
    ) -> Result<(), String> {
        let stock = id.trim_end_matches(['1', '2']);
        let size = match stock {
            "K" => 31.8,
            "RT" => 28.6,
            "RD" => 25.4,
            "LT" => 25.4,
            _ => 19.05,
        };
        let t = self.layout.fabrication.profile(self.d, stock, size, 0.9)?;
        let m = form::build(id, a, b, &t, &self.d.g, &mut vec![]);
        let mut part = Part {
            code: id.into(),
            bay: "Between".into(),
            name: name.into(),
            origin: O,
            a: first[0].into(),
            b: second[0].into(),
            model: m,
            profile: t,
            patterns: vec![],
            notes: vec![],
            holds: vec![],
            schedule: None,
            grams: None,
        };
        if !hold.is_empty() {
            part.hold(hold);
        }
        if a.distance(b) < 1. {
            part.hold("Move these joints farther apart.");
        }
        if part.holds.is_empty() {
            for (end_b, hosts) in [(false, first), (true, second)] {
                let active = hosts
                    .iter()
                    .filter_map(|key| self.pieces.iter().find(|x| x.code == *key))
                    .collect::<Vec<_>>();
                if active.first().is_none_or(|p| p.code != hosts[0]) {
                    part.hold(format!("Place receiver {} first.", hosts[0]));
                    continue;
                }
                let bodies = active
                    .iter()
                    .map(|p| (p.code.as_str(), world(p)))
                    .collect::<Vec<_>>();
                let receivers = bodies.iter().map(|(k, m)| (*k, m)).collect::<Vec<_>>();
                match miter::cluster::cut(&part.model, end_b, &receivers, self.saws) {
                    Ok(p) => {
                        let label = p
                            .setups
                            .iter()
                            .map(|x| x.receiver.as_str())
                            .collect::<Vec<_>>()
                            .join(" + ");
                        for setup in &p.setups {
                            if active
                                .iter()
                                .any(|x| x.code == setup.receiver && !x.holds.is_empty())
                            {
                                part.hold(format!("Resolve receiver {} first.", setup.receiver));
                            }
                        }
                        let m = &mut part.model;
                        if end_b {
                            part.b = label;
                            m.trim_b = p.lo;
                            m.stock_plan.deep_b = p.hi;
                            m.target_b = p.into.clone();
                            m.b_angle = p.angle;
                            m.rim_b = miter::Rim::solved(&Some(p.clone()));
                        } else {
                            part.a = label;
                            m.trim_a = p.lo;
                            m.stock_plan.deep_a = p.hi;
                            m.target_a = p.into.clone();
                            m.a_angle = p.angle;
                            m.rim_a = miter::Rim::solved(&Some(p.clone()));
                        }
                        part.patterns.push(p);
                    }
                    Err(e) => part.hold(format!("{} · {e}", if end_b { "B" } else { "A" })),
                }
            }
        }
        let m = &mut part.model;
        m.blank = m.length - m.trim_a - m.trim_b;
        if m.stock_plan.deep_a + m.stock_plan.deep_b >= m.length - 1e-6 {
            part.hold("The cuts overlap. Separate the joints.");
        }
        for prior in self.pieces.iter() {
            if !first.contains(&prior.code.as_str())
                && !second.contains(&prior.code.as_str())
                && conflict(&part, prior)
            {
                part.hold(format!(
                    "Check the crossing with {}. Separate the tubing or define the joint.",
                    prior.code
                ));
            }
        }
        part.model.pattern_ok = part.holds.is_empty();
        self.pieces.push(part);
        Ok(())
    }
}

pub(super) fn bay(
    d: &Design,
    s: &Solved,
    o: &Layout,
    sb: V,
    pieces: &mut Vec<Part>,
    saws: &Value,
) -> Result<(), String> {
    let mut bay = Bay {
        d,
        layout: o,
        pieces,
        saws,
    };
    let high = sb + up(o.back_seat) * (o.back_tube - o.join_drop);
    let axis = up(s.m["seatAngle"]);
    let link = if o.layout == "low" {
        s.p["stBase"] + axis * (s.m["seatCT"] * 0.54)
    } else if d.g.top_present {
        s.p["ttA"]
    } else {
        s.p["stTop"] - axis * 40.
    };
    let unresolved = if o.layout == "low" && !s.tubes["st"].bends.is_empty() {
        "Low-step landing is projected onto a bent captain seat axis. Choose a straight seat or the top joint."
    } else {
        ""
    };
    bay.add("K", "Keel", sb, O, &["SB", "ST"], &["CB", "CT", "DT"], "")?;
    bay.add(
        "RT",
        "Rear top",
        high,
        link,
        &["ST"],
        &["CT", "TT"],
        unresolved,
    )?;
    if o.layout == "lateral" {
        let a = sb + up(o.back_seat) * (o.back_tube - o.lateral_drop.unwrap_or(o.join_drop));
        let b = if let Some(h) = o.lateral_head {
            s.p["htBottom"] + up(s.m["headAngle"]) * h
        } else if d.g.down_present {
            s.p["dtB"]
        } else {
            s.p["htBottom"]
        };
        let cross = crossing(a, b, s.p["stBase"], s.p["stTop"]);
        let near_top = if (a - high).len() < 1e-6 {
            vec!["ST", "RT"]
        } else {
            vec!["ST"]
        };
        let near_head = if d.g.down_present && b.distance(s.p["dtB"]) < 1e-6 {
            vec!["HT", "DT"]
        } else {
            vec!["HT"]
        };
        if let Some(node) = cross
            && o.fabrication.split_lateral
            && s.tubes["st"].bends.is_empty()
        {
            bay.add("LT1", "Lateral · rear", a, node, &near_top, &["CT"], "")?;
            bay.add(
                "LT2",
                "Lateral · front",
                node,
                b,
                &["CT", "LT1"],
                &near_head,
                "",
            )?;
        } else {
            let hold = if cross.is_none() {
                ""
            } else if !s.tubes["st"].bends.is_empty() {
                "Place the lateral clear of the bent captain seat or use a straight captain seat."
            } else {
                "The lateral crosses the captain seat. Confirm a split into two members or move the landing."
            };
            bay.add("LT", "Lateral", a, b, &near_top, &near_head, hold)?;
        }
    } else {
        bay.add(
            "RD",
            "Rear diagonal",
            sb,
            link,
            &["SB", "ST", "K"],
            &["CT", "RT", "TT"],
            unresolved,
        )?;
    }
    if o.brace {
        let foot = sb.norm() * o.brace_foot;
        let cap = if o.brace_foot == 0. {
            vec!["CB", "CT", "DT", "K"]
        } else {
            vec!["K"]
        };
        if o.layout != "lateral" {
            if let Some(x) = crossing(high, foot, sb, link)
                && o.fabrication.split_brace
            {
                bay.add(
                    "X1",
                    "Cross brace · rear",
                    high,
                    x,
                    &["ST", "RT"],
                    &["RD"],
                    "",
                )?;
                bay.add(
                    "X2",
                    "Cross brace · front",
                    x,
                    foot,
                    &["RD", "X1"],
                    &cap,
                    "",
                )?;
            } else {
                bay.add("X","Cross brace",high,foot,&["ST","RT"],&cap,"Resolve the diagonal crossing. Confirm a split into two pieces at RD or remove the brace.")?;
            }
        } else {
            bay.add(
                "X",
                "Cross brace",
                high,
                foot,
                &["ST", "RT", "LT", "LT1"],
                &cap,
                "",
            )?;
        }
    }
    Ok(())
}
