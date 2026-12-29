//! Straight, round stock fitted over an ordered set of already installed
//! tubes. The envelope is evaluated on the actual finite receiver spans.
//! A relief on the far extension of a cutter must never remove good metal.
use super::*;

const N: usize = 720;

fn infinite_exit(origin: V, axis: V, radius: f64, p: V, dir: V) -> Option<f64> {
    let d = dir - axis * dir.dot(axis);
    let q = (p - origin).cross(axis);
    let a = d.dot(d);
    let b = (p - origin).dot(d);
    let radial = b * b - a * (q.dot(q) - radius * radius);
    (a > 1e-10 && radial >= -1e-8).then(|| (radial.max(0.).sqrt() - b) / a)
}

/// The first host is the continuous receiver. Later hosts can remove an
/// additional part of its rim. All points are measured from the same datum.
pub(crate) fn cut(
    stock: &Member,
    end_b: bool,
    hosts: &[(&str, &Member)],
    saws: &Value,
) -> Result<Pattern, String> {
    let end = if end_b { stock.b } else { stock.a };
    let tube = (stock.b - stock.a).norm();
    let dir = if end_b { -tube } else { tube };
    let mark = tube.perp().norm();
    let side = tube.cross(mark);
    let diameter = stock.stations[0].h;
    let radius = diameter * 0.5;
    let perimeter = TAU * radius;
    let surface: Vec<_> = hosts.iter().map(|(_, t)| Receiver::new(t, end)).collect();
    let primary = hosts[0].0;
    if surface[0].local.axis.cross(dir).len() < 1e-6 {
        return Err(format!(
            "The stock runs parallel to {primary}. Choose a different landing."
        ));
    }
    let mut contacted: Vec<_> = hosts.iter().map(|_| Contacted::default()).collect();
    let mut margin = f64::INFINITY;
    let (mut lo, mut hi) = (f64::INFINITY, f64::NEG_INFINITY);
    let (mut longest, mut shortest) = (0., 0.);
    let (mut source, mut points) = (Vec::with_capacity(N + 1), Vec::with_capacity(N + 1));
    let mut edges = [0.; 2];
    let generator = |a: f64| end + (mark * a.cos() + side * a.sin()) * radius;
    let contact = |a: f64| -> Result<(usize, Hit), String> {
        let p = generator(a);
        let mut best = surface[0].hit(p, dir).ok_or_else(|| {
            if surface[0].misses_face(p, dir) {
                format!("The rim passes a face of {primary}. Move the landing or check its width.")
            } else {
                format!(
                    "{primary} does not cover the full rim. Check the receiver and stock diameters."
                )
            }
        })?;
        let mut index = 0;
        for (i, s) in surface.iter().enumerate().skip(1) {
            if let Some(other) = s.hit(p, dir)
                && other.d > best.d + 1e-8
            {
                best = other;
                index = i;
            }
        }
        Ok((index, best))
    };
    let mut previous = 0;
    for i in 0..=N {
        let a = i as f64 * TAU / N as f64;
        let (index, hit) = contact(a)?;
        // An exit that jumps straight off the open end of a neighboring
        // member makes an impossible paper contour. Refine every change
        // of host so a short step cannot be joined with a false straight.
        if i > 0 && index != previous {
            let (mut left, mut right) = (a - TAU / N as f64, a);
            for _ in 0..34 {
                let mid = (left + right) * 0.5;
                if contact(mid)?.0 == previous {
                    left = mid
                } else {
                    right = mid
                }
            }
            if (contact(left)?.1.d - contact(right)?.1.d).abs() > 0.001 {
                return Err(format!(
                    "The rim jumps between {} and {}. Move the landing or separate the joints.",
                    hosts[previous].0, hosts[index].0
                ));
            }
        }
        previous = index;
        let m = hosts[index].1;
        let a_cut = m.stock_plan.deep_a;
        let b_cut = m.stock_plan.deep_b;
        // A secondary surface may be trimmed by the primary receiver at
        // the shared node. The primary exit already bounds that material.
        let free = if index == 0 {
            (hit.station - a_cut).min(m.length - b_cut - hit.station)
        } else {
            let da = if m.target_a == primary { 0. } else { a_cut };
            let db = if m.target_b == primary { 0. } else { b_cut };
            (hit.station - da).min(m.length - db - hit.station)
        };
        if free < -1e-5 {
            return Err(format!(
                "The rim reaches an existing cut in {}. Separate the landings.",
                hosts[index].0
            ));
        }
        if index == 0 {
            margin = margin.min(free);
        }
        if i == 0 || i == N / 2 {
            edges[i * 2 / N] = 2. * hit.frame.r
        }
        contacted[index].add(hit);
        if hit.d < lo - 1e-9 {
            lo = hit.d;
            longest = a.to_degrees().rem_euclid(360.)
        }
        if hit.d > hi + 1e-9 {
            hi = hit.d;
            shortest = a.to_degrees().rem_euclid(360.)
        }
        source.push(index as u8);
        points.push([a * radius, hit.d]);
    }
    if contacted[0].first.is_none() {
        return Err(format!(
            "The joint never reaches {primary}. Move the landing farther along the receiving tube."
        ));
    }
    let mut setups = vec![];
    let mut pass = vec![0; hosts.len()];
    for (i, host) in contacted.iter().enumerate() {
        if host.first.is_none() {
            continue;
        }
        if !hosts[i].1.form_ok || !hosts[i].1.pattern_ok {
            return Err(format!("Resolve the receiving tube {} first.", hosts[i].0));
        }
        let mut s = host.setting(surface[i].local, dir, mark, side, end, hosts[i].0);
        if let Some(HoleSaw::Exact { diameter }) = s.hole_saw {
            let f = host.first.unwrap();
            if points.iter().any(|[w, d]| {
                infinite_exit(f.origin, f.axis, diameter * 0.5, generator(w / radius), dir)
                    .is_some_and(|x| x > *d + 1e-5)
            }) {
                s.hole_saw = Some(HoleSaw::Profile);
                s.shaped = true;
            }
        }
        pass[i] = setups.len() as u8;
        setups.push(s);
    }
    for value in &mut source {
        *value = pass[*value as usize];
    }
    let letter = if end_b { "B" } else { "A" };
    let mut p = Pattern {
        id: stock.id.clone(),
        end: letter.into(),
        into: primary.into(),
        angle: setups[0].angle,
        coverage: None,
        face_margin: margin.is_finite().then_some(margin),
        stock: EndStock::new(stock, end_b, stock.length),
        guide_id: format!("{}-{letter}", stock.id),
        trial: None,
        hood: None,
        width: perimeter,
        lo,
        hi,
        points,
        source,
        setups,
        longest,
        shortest,
        issue: None,
        height: diameter,
        breadth: diameter,
        approximation: false,
        straight: stock.length,
        taper: 0.,
        parallel: stock.length,
        cone: 0.,
    };
    saw::fit(&mut p, edges, saws);
    Ok(p)
}
