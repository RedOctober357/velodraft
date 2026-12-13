//! Driven revolute chains with analytic velocities. Circle intersections
//! retain the original signed area. A failed closure never swaps branches.
use super::*;

#[derive(Clone, Copy, Debug)]
pub struct State {
    pub p: Pose,
    pub vel: Pose,
    pub travel: f64,
    pub compression: f64,
    pub ic: Option<V>,
    pub eye: f64,
    pub brake_speed: f64,
    pub wheel_speed: f64,
    pub theta: f64,
}
fn closure(d: f64, r: f64, t: f64, name: &str) -> Result<()> {
    if d < 1e-6 || d <= (r - t).abs() + 1e-7 || d >= r + t - 1e-7 {
        return Err(format!(
            "{name} cannot close or reaches a straight-line toggle. Check the pins and shock stroke."
        ));
    }
    Ok(())
}
fn circle(a: V, b: V, r: f64, t: f64, side: f64, name: &str) -> Result<V> {
    let delta = b - a;
    let d = delta.len();
    closure(d, r, t, name)?;
    let x = ((r - t) * (r + t) + d * d) / (2. * d);
    let y = ((r - x) * (r + x)).max(0.).sqrt();
    if y <= 1e-6 || side.abs() < 1e-8 {
        return Err(format!("{name} starts at a toggle. Separate the pivots."));
    }
    Ok(a + (delta * x + delta.perp() * (side.signum() * y)) / d)
}
fn carrier(origin: V, arm: V, point: V, now: V) -> V {
    let u = arm - origin;
    let v = point - origin;
    let w = now - origin;
    origin + (w * u.dot(v) + w.perp() * cross(u, v)) / u.dot(u)
}
fn speed(a: V, b: V, db: V, name: &str) -> Result<f64> {
    let j = cross(a, b);
    if j.abs() < 1e-10 * a.len() * b.len() || j.abs() < 1e-12 {
        return Err(format!("{name} forms a toggle. Check the full motion."));
    }
    Ok(b.dot(db) / j)
}
// AB rotates on A. C is already solved. Resolve B and dB/dθ with
// AC varying, keeping |AB| and |BC| constant.
#[allow(clippy::too_many_arguments)]
fn elbow(
    p: &mut Pose,
    u: &mut Pose,
    base: &Pose,
    a: usize,
    b: usize,
    c: usize,
    label: &str,
) -> Result<f64> {
    p[b] = circle(
        p[a],
        p[c],
        base[a].distance(base[b]),
        base[b].distance(base[c]),
        cross(base[c] - base[a], base[b] - base[a]),
        label,
    )?;
    let w = speed(p[b] - p[a], p[c] - p[b], u[c] - u[a], label)?;
    u[b] = u[a] + (p[b] - p[a]).perp() * w;
    Ok(w)
}

#[derive(Debug)]
pub struct Mechanism<'a> {
    pub spec: &'a Assembly,
    pub base: Pose,
    pub eye: f64,
    pub stroke: f64,
    end: f64,
    initial_rate: f64,
}
impl<'a> Mechanism<'a> {
    pub fn new(spec: &'a Assembly, axle: V) -> Result<Self> {
        spec.validate()?;
        let base = spec.pose(axle)?;
        for (mut a, mut b) in spec
            .edges()
            .into_iter()
            .chain([(E, F), (spec.driver(), F), (A, R)])
        {
            if a > b {
                std::mem::swap(&mut a, &mut b)
            }
            if base[a].distance(base[b]) < 0.1 {
                return Err(format!(
                    "{} and {} coincide. Separate these hard points.",
                    KEYS[a], KEYS[b]
                ));
            }
        }
        for (key, t) in &spec.lengths {
            let (a, b) = editing::indices(key)?;
            if (base[a].distance(base[b]) - t).abs() > 1e-5 {
                return Err(format!(
                    "Locked {key} is {t:.3} mm. Release the dimension or restore the two points."
                ));
            }
        }
        let eye = base[E].distance(base[F]);
        let stroke = spec.stroke;
        check(
            stroke < eye,
            "Shock stroke must be shorter than the top-out eye distance.",
        )?;
        let mut m = Self {
            spec,
            base,
            eye,
            stroke,
            end: 0.,
            initial_rate: 1.,
        };
        let (top, rate) = m.rotate_to(0.)?;
        if spec
            .nodes()
            .iter()
            .any(|i| top.p[*i].distance(base[*i]) > 1e-5)
        {
            return Err(
                "The linkage cannot return to its original position. Check the assembly branch."
                    .into(),
            );
        }
        m.initial_rate = rate;
        m.end = m.find_rotation(stroke)?;
        m.verify_arcs()?;
        let end = m.at(stroke)?;
        if end.travel <= 0. {
            return Err("The wheel does not rise as the shock compresses. Check E and F.".into());
        }
        Ok(m)
    }
    fn rotate_to(&self, theta: f64) -> Result<(State, f64)> {
        let a = self.spec;
        let mut p = self.base;
        let mut u = [O; 13];
        let q = &self.base;
        let k = a.driver();
        let orbit = |p: &mut Pose, u: &mut Pose, i: usize| {
            p[i] = q[k] + turn(q[i] - q[k], theta);
            u[i] = (p[i] - q[k]).perp()
        };
        orbit(&mut p, &mut u, F);
        let (arm, rocker, wheel) = if a.layout == Layout::Direct {
            orbit(&mut p, &mut u, R);
            (1., 0., 1.)
        } else {
            let rocker = if a.layout == Layout::Six {
                orbit(&mut p, &mut u, H);
                let spin = elbow(&mut p, &mut u, q, D, J, H, "Six-bar coupler D–J–H")?;
                p[C] = carrier(q[D], q[J], q[C], p[J]);
                u[C] = (p[C] - p[D]).perp() * spin;
                spin
            } else {
                orbit(&mut p, &mut u, C);
                1.
            };
            let arm = elbow(&mut p, &mut u, q, A, B, C, "Four-bar A–B–C")?;
            let bc = p[C] - p[B];
            let carrier_speed = cross(bc, u[C] - u[B]) / bc.dot(bc);
            let wheel = if a.layout.axle_arm() {
                p[R] = carrier(q[A], q[B], q[R], p[B]);
                u[R] = (p[R] - p[A]).perp() * arm;
                arm
            } else {
                p[R] = carrier(q[B], q[C], q[R], q[B] + bc) + p[B] - q[B];
                u[R] = u[B] + (p[R] - p[B]).perp() * carrier_speed;
                carrier_speed
            };
            if a.layout == Layout::Floating {
                p[E] = carrier(q[A], q[B], q[E], p[B]);
                u[E] = (p[E] - p[A]).perp() * arm;
            }
            (arm, rocker, wheel)
        };
        if a.chain == Chain::Arm {
            p[I] = if a.layout == Layout::Direct {
                q[A] + turn(q[I] - q[A], theta)
            } else {
                carrier(q[A], q[B], q[I], p[B])
            };
            u[I] = (p[I] - p[A]).perp() * arm;
        } else if a.chain == Chain::Rocker {
            p[I] = carrier(q[D], q[C], q[I], p[C]);
            u[I] = (p[I] - p[D]).perp() * rocker;
        }
        let brake = if a.brake == Brake::Arm {
            elbow(&mut p, &mut u, q, R, M, N, "Brake arm R–M–N")?
        } else {
            wheel
        };
        let eye = p[E].distance(p[F]);
        let ds = -(p[F] - p[E]).dot(u[F] - u[E]) / eye;
        if !ds.is_finite() || ds.abs() < 1e-7 {
            return Err("Shock line reaches a dead center. Move an eye or reduce stroke.".into());
        }
        for vel in &mut u {
            *vel = *vel / ds
        }
        if !u[R].finite() || u[R].y <= 1e-7 {
            return Err(format!(
                "Vertical axle motion reverses or stalls at {:.3} mm compression. Check the shock line and rocker.",
                self.eye - eye
            ));
        }
        let wheel_speed = wheel / ds;
        let ic = if wheel_speed.abs() < 1e-12 {
            None
        } else {
            Some(p[R] + u[R].perp() / wheel_speed)
        };
        Ok((
            State {
                p,
                vel: u,
                travel: p[R].y - q[R].y,
                compression: self.eye - eye,
                ic,
                eye,
                brake_speed: brake / ds,
                wheel_speed,
                theta,
            },
            ds,
        ))
    }
    fn extended_angle(&self, compression: f64) -> Result<f64> {
        let k = self.spec.driver();
        let q = &self.base;
        let f = circle(
            q[k],
            q[E],
            q[k].distance(q[F]),
            self.eye - compression,
            cross(q[E] - q[k], q[F] - q[k]),
            "Shock E–F and driving arm",
        )?;
        Ok(angle(q[F] - q[k], f - q[k]))
    }
    fn find_rotation(&self, compression: f64) -> Result<f64> {
        if self.spec.layout != Layout::Floating {
            return self.extended_angle(compression);
        }
        if compression.abs() < 1e-11 {
            return Ok(0.);
        }
        // The moving E eye makes angle a better continuation parameter.
        // March on the initial branch, then bracket the eye-length root.
        let direction = (self.initial_rate * compression).signum();
        let mut last = 0.;
        for i in 1..=1800 {
            let phi = (i as f64 * 0.1).to_radians() * direction;
            let (row, rate) = self.rotate_to(phi)?;
            if rate * self.initial_rate <= 0. {
                return Err("Floating shock reaches a reversal. Check both eyes.".into());
            }
            if (row.compression - compression) * compression.signum() >= 0. {
                return self.bisect(last, phi, compression);
            }
            last = phi;
        }
        Err("Floating shock cannot reach that stroke on this assembly branch.".into())
    }
    fn bisect(&self, mut a: f64, mut b: f64, s: f64) -> Result<f64> {
        let mut phi = (a + b) * 0.5;
        for _ in 0..48 {
            let (row, rate) = self.rotate_to(phi)?;
            check(
                rate * self.initial_rate > 0.,
                "The shock crosses a reversal.",
            )?;
            let err = row.compression - s;
            if err.abs() < 1e-10 {
                return Ok(phi);
            }
            if err * s > 0. {
                b = phi
            } else {
                a = phi
            }
            let proposal = phi - err / rate;
            phi = if (proposal - a) * (proposal - b) < 0. {
                proposal
            } else {
                (a + b) * 0.5
            };
        }
        Ok(phi)
    }
    pub fn at(&self, s: f64) -> Result<State> {
        check(
            s.is_finite() && s >= -1e-8 && s <= self.stroke + 1e-8,
            "Position lies outside the modeled shock stroke.",
        )?;
        let s = s.clamp(0., self.stroke);
        let theta = if s == 0. {
            0.
        } else if s == self.stroke {
            self.end
        } else if self.spec.layout == Layout::Floating {
            self.bisect(0., self.end, s)?
        } else {
            self.extended_angle(s)?
        };
        let (mut row, rate) = self
            .rotate_to(theta)
            .map_err(|e| format!("At {s:.2} mm. {e}"))?;
        check(
            rate * self.initial_rate > 0. && (row.compression - s).abs() < 1e-6,
            "Shock motion has reversed or left the selected branch.",
        )?;
        row.compression = s;
        if s == 0. {
            row.p = self.base;
            row.travel = 0.;
        }
        Ok(row)
    }
    pub fn by_travel(&self, travel: f64) -> Result<State> {
        let total = self.at(self.stroke)?.travel;
        check(
            travel.is_finite() && travel >= -1e-7 && travel <= total + 1e-7,
            "Position lies outside the modeled vertical wheel travel.",
        )?;
        if travel <= 0. {
            return self.at(0.);
        }
        if travel >= total {
            return self.at(self.stroke);
        }
        let mut lo = 0.;
        let mut hi = self.stroke;
        let mut s = hi * travel / total;
        for _ in 0..52 {
            let p = self.at(s)?;
            let diff = p.travel - travel;
            if diff.abs() < 1e-9 {
                return Ok(p);
            }
            if diff > 0. {
                hi = s
            } else {
                lo = s
            }
            let next = s - diff / p.vel[R].y;
            s = if next < hi && next > lo {
                next
            } else {
                (hi + lo) * 0.5
            };
        }
        self.at(s)
    }
    pub fn arc(&self, s: f64) -> Result<f64> {
        // Composite 8-point Gauss–Legendre quadrature on axle speed.
        let mut total = 0.;
        for i in 0..8 {
            for (x, w) in [
                (0.1834346424956498, 0.362683783378362),
                (0.525532409916329, 0.3137066458778873),
                (0.7966664774136267, 0.2223810344533745),
                (0.9602898564975363, 0.1012285362903763),
            ] {
                for sign in [-1., 1.] {
                    total += w * self.at(s * (i as f64 + 0.5 + sign * x * 0.5) / 8.)?.vel[R].len();
                }
            }
        }
        Ok(total * s / 16.)
    }
    fn verify_arcs(&self) -> Result<()> {
        if self.spec.layout == Layout::Direct {
            return Ok(());
        }
        let q = &self.base;
        // For a driven point on a circle the distance to a fixed point
        // reaches both possible interior extrema on their line of centers.
        let verify =
            |a: usize, b: usize, c: usize, origin: usize, phi: f64, name: &str| -> Result<()> {
                let u = q[c] - q[origin];
                let axis = q[a] - q[origin];
                for sign in [-1., 1.] {
                    let target = axis.norm() * (u.len() * sign);
                    let t = angle(u, target);
                    if (t > 0. && t < phi) || (t < 0. && t > phi) {
                        closure(
                            (axis - target).len(),
                            q[a].distance(q[b]),
                            q[b].distance(q[c]),
                            name,
                        )?;
                    }
                }
                Ok(())
            };
        if self.spec.layout == Layout::Six {
            verify(D, J, H, G, self.end, "Six-bar D–J–H within travel")?;
            // Split the secondary rocker sweep at each extremum. DJ reverses
            // precisely when GH is collinear with HJ. Include both signs.
            let mut cuts = vec![0., self.end];
            let gh = q[G].distance(q[H]);
            let jh = q[J].distance(q[H]);
            for r in [gh + jh, gh - jh] {
                for sign in [-1., 1.] {
                    if let Ok(j) = circle(
                        q[G],
                        q[D],
                        r.abs(),
                        q[D].distance(q[J]),
                        sign,
                        "Secondary rocker",
                    ) {
                        let t = angle(q[H] - q[G], (j - q[G]) * r.signum());
                        if t * (t - self.end) < 0. {
                            cuts.push(t)
                        }
                    }
                }
            }
            cuts.sort_by(|a, b| a.total_cmp(b));
            let mut last = q[C];
            let mut extent = 0.;
            for w in cuts.windows(2) {
                for i in 0..=32 {
                    let (p, _) = self.rotate_to(w[0] + (w[1] - w[0]) * i as f64 / 32.)?;
                    if self.end < 0. && w[0] == self.end && i == 0 {
                        last = p.p[C];
                        extent = angle(q[C] - q[D], last - q[D])
                    }
                    extent += angle(last - q[D], p.p[C] - q[D]);
                    last = p.p[C];
                    verify(A, B, C, D, extent, "Four-bar A–B–C within six-bar travel")?;
                }
            }
            return Ok(());
        }
        verify(A, B, C, D, self.end, "Four-bar A–B–C within travel")
    }
    pub fn flip(&self, delta: V) -> Result<Pose> {
        check(
            self.spec.layout != Layout::Floating,
            "The lower shock eye moves on this layout. Choose a frame-mounted shock for a chip trial.",
        )?;
        check(
            delta.len() > 0. && delta.len() <= 35.,
            "Enter a nonzero frame-eye offset up to 35 mm.",
        )?;
        let mut q = self.base;
        q[E] = q[E] + delta;
        let k = self.spec.driver();
        let next = circle(
            q[k],
            q[E],
            q[k].distance(q[F]),
            self.eye,
            cross(self.base[E] - q[k], q[F] - q[k]),
            "Flip chip",
        )?;
        let theta = angle(q[F] - q[k], next - q[k]);
        check(
            theta.abs() < 1.2,
            "The chip would rotate the driving arm too far.",
        )?;
        let trial = Self {
            spec: self.spec,
            base: q,
            eye: self.eye,
            stroke: self.stroke,
            end: theta,
            initial_rate: self.initial_rate,
        };
        trial.verify_arcs()?;
        let (r, rate) = trial.rotate_to(theta)?;
        check(
            rate * self.initial_rate > 0. && (r.eye - self.eye).abs() < 1e-6,
            "The new mount crosses a shock reversal.",
        )?;
        Ok(r.p)
    }
    pub fn positions(&self, n: usize) -> Result<Vec<State>> {
        check((2..=4001).contains(&n), "Use 2 to 4,001 positions.")?;
        let mut rows = Vec::<State>::with_capacity(n);
        for i in 0..n {
            let row = self.at(self.stroke * (i as f64 / (n - 1) as f64))?;
            if let Some(prev) = rows.last() {
                if row.travel <= prev.travel {
                    return Err(format!("Axle path reverses at {:.2} mm.", row.compression));
                }
            }
            rows.push(row);
        }
        Ok(rows)
    }
}
