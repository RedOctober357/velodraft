//! Layout checks. A round-section tire is swept around the front axle.
//! Stock outside the two longest tips is excluded. Material removed between
//! tips is retained in this estimate, so a joint can read conservatively.
use super::*;
pub(super) fn evaluate(d: &Design, f: &Fork, s: &mut Solved) {
    let g = &d.g;
    let check = |s: &mut Solved, label: &str, gap: f64| {
        if gap < g.min_gap || gap < 0. {
            s.flag(
                if gap < 0. { "error" } else { "warning" },
                "fork",
                "fork",
                format!("{label} · {gap:.1} mm. Check the mounted tire and crown."),
            );
        }
    };
    let axle = s.p["front"];
    // The two straight tangents either meet at a virtual shoulder or
    // terminate inside a lug. Report the actual axis angle in 3D, plus
    // the separately projected side and front inclinations of the leg.
    let upper = s.p["fbShoulder"];
    let leg = &s.tubes["fb"];
    let lower = if f.lower && leg.form_ok {
        leg.bends.first().map(|b| b.corner).unwrap_or(leg.a)
    } else {
        leg.a
    };
    let delta = lower - upper;
    let rise = -delta.dot(up(g.head_angle));
    let side = delta.dot(forward(g.head_angle)).atan2(rise).to_degrees();
    let front = delta.z.atan2(rise).to_degrees();
    if leg.form_ok {
        s.set("forkLegSide", side);
        s.set("forkLegSplay", front);
    }
    if f.kind != Kind::Socket {
        let span = (f.span / 2.).hypot(f.lead);
        s.set("forkSteererAngle", span.atan2(f.drop).to_degrees());
        s.set("forkSteererRun", span.hypot(f.drop));
        let key = if f.kind == Kind::Unicrown { "fb" } else { "fc" };
        let stock = &s.tubes[key];
        if stock.form_ok && stock.pattern_ok {
            let room = stock.length
                - stock.stock_plan.deep_b
                - stock
                    .bends
                    .last()
                    .map(|b| b.run + b.arc)
                    .unwrap_or(stock.stock_plan.deep_a);
            s.set("forkJointStraight", room);
        }
    }
    let mut lowest = f64::INFINITY;
    for (id, key) in [
        ("fs", "forkSteererGap"),
        ("fc", "forkSegmentGap"),
        ("fb", "forkBladeGap"),
    ] {
        let Some(t) = s.tubes.get(id) else { continue };
        let c = crate::clearance::front_contact(t, g, axle);
        s.set(key, c.gap);
        s.set(&format!("{key}At"), c.station);
        s.pt(&format!("{key}Tube"), c.surface);
        s.pt(&format!("{key}Tire"), c.target);
        if c.gap < lowest {
            lowest = c.gap;
            s.pt("forkNearest", c.surface);
            s.pt("forkTire", c.target);
        }
    }
    if f.kind == Kind::Socket {
        // Solid underside plane across the entire tread is conservative for
        // socket crowns with an arched opening. Use the actual minimum depth.
        let gap = s.m["forkAxial"] - g.crown_depth - g.front_dia / 2.;
        s.set("forkSocketGap", gap);
        if gap < lowest {
            lowest = gap;
            let tire = axle + up(g.head_angle) * (g.front_dia / 2.);
            s.pt("forkNearest", tire + up(g.head_angle) * gap);
            s.pt("forkTire", tire);
        }
        let end = &s.tubes["fb"];
        let axis = end.end_dir();
        let center = s.p["fbMouth"];
        let span = 2. * center.z;
        let face = (s.p["crown"] - center).dot(up(g.head_angle));
        let seat = end.section_at(end.length);
        let mouth = end.section_at(end.length - f.insertion);
        s.set("forkMouthSpan", span);
        s.set("forkMouthDepth", face);
        s.set("forkSocketSide", axis.side().angle_to(up(g.head_angle)));
        s.set("forkSocketSplay", axis.z.asin().to_degrees());
        if (mouth.w - seat.w).abs() > 0.01 || (mouth.h - seat.h).abs() > 0.01 {
            s.warn(
                "fork",
                "Blade changes size inside the socket. Check both faces against the actual lug.",
            )
        }
        if f.joint > g.crown_depth || f.insertion < 1. {
            s.warn(
                "fork",
                "Check socket depth and insertion against the measured crown.",
            )
        }
    }
    s.set("crownGap", lowest);
    s.set("forkTireGap", lowest);
    check(s, "Front tire to custom fork", lowest);
    let t = &d.tubes["fs"];
    let room = g.lower_stack + s.m["headLength"] - t.taper;
    if (t.h - t.h2).abs() > 1e-6 && room < 0. {
        s.error("fork","Steerer taper reaches the upper bearing. Check the bearing stack and transition length.")
    }
    if t.h > g.crown_race + 0.2 {
        s.warn(
            "fork",
            "Lower steerer body exceeds the race seat diameter. Check the seat and crown hardware.",
        )
    }
    if g.steerer > g.upper_bore || t.h > g.lower_bore {
        s.warn("fork","Steerer OD exceeds the corresponding headset bore. Verify the bearings and any external cups.")
    }
    if f.gap >= g.collar + f.above {
        s.error(
            "fork",
            "Check the steerer cut. The stem clamp has insufficient overlap.",
        )
    }
    if f.gap > f.above && f.gap < g.collar + f.above {
        s.warn("fork","Steerer ends within the stem clamp. Check minimum engagement and top clamp bolt coverage with the stem maker.")
    }
    if f.gap <= 0. {
        s.warn(
            "fork",
            "No preload gap entered. Check the top cap and spacer arrangement.",
        )
    }
    if f.dropout == Tip::Barrel && f.boss_diameter <= g.front_axle {
        s.error(
            "fork",
            "The dropout barrel needs material around the axle bore.",
        )
    }
    if f.kind != Kind::Socket && f.tail <= f.joint {
        s.error(
            "fork",
            "The steerer stops at or before the blade joint. Extend it below the race.",
        )
    }
    let free =
        s.m["steererAboveRace"] - g.lower_stack - s.m["headLength"] - g.upper_stack - g.spacers;
    s.set("forkStemOverlap", free.clamp(0., g.collar.max(0.)));
    let actual = s.tubes["fb"].section_at(s.tubes["fb"].length);
    s.set("forkOpening", f.span - actual.w);
    if s.tubes["fs"].stock_plan.stock_ok && s.tubes["fs"].blank > 0. && t.stock > 0. {
        s.set(
            "forkSteererOffcut",
            t.stock - t.loss - t.crop - s.m["steererCut"],
        )
    }
}
