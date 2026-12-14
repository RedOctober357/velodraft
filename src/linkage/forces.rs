//! Upper-run chain tangents, virtual work, and whole-bike references.
//! The signs below use X forward, Y up and positive rear compression.
use super::motion::State;
use super::*;
use crate::{math::up, model::Solved};
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug)]
pub struct Bike {
    pub front: V,
    pub rear_radius: f64,
    pub front_radius: f64,
    pub head: f64,
    pub seat: f64,
    pub top: V,
    pub rake: f64,
    pub fork_travel: f64,
    pub fork_sag: f64,
    pub ring: f64,
    pub pitch: f64,
    pub chain_supported: bool,
    pub crank: f64,
    pub pedal_stack: f64,
}
impl Bike {
    pub fn from(d: &Design, s: &Solved) -> Self {
        let g = &d.g;
        let fork = g.fork_type == "suspension";
        Self {
            front: s.p["front"],
            rear_radius: g.rear_dia / 2.,
            front_radius: g.front_dia / 2.,
            head: g.head_angle,
            seat: s.m["seatAngle"],
            top: s.p["htTop"],
            rake: g.rake,
            fork_travel: if fork { g.travel } else { 0. },
            fork_sag: if fork { g.sag } else { 0. },
            ring: g.ring,
            pitch: g.chain_pitch,
            chain_supported: matches!(g.drive.as_str(), "derailleur" | "single"),
            crank: g.crank,
            pedal_stack: g.pedal_stack,
        }
    }
    pub fn fork_at(&self, a: &Assembly, s: f64) -> f64 {
        match a.fork {
            Fork::Extended => 0.,
            Fork::Static => self.fork_sag,
            Fork::Paired => {
                let t = (s / a.stroke).clamp(0., 1.);
                let sag = a.sag / 100.;
                if !(1e-6..=1. - 1e-6).contains(&sag) {
                    return t * self.fork_travel;
                }
                if t <= sag {
                    self.fork_sag * t / sag
                } else {
                    self.fork_sag + (t - sag) / (1. - sag) * (self.fork_travel - self.fork_sag)
                }
            }
        }
    }
    pub fn ground(&self, rear: V, fork: f64) -> Result<Ground> {
        check(
            (0.0..=self.fork_travel + 1e-6).contains(&fork),
            "Check fork travel and sag.",
        )?;
        let front = self.front + up(self.head) * fork;
        let delta = front - rear;
        let (rr, fr) = (self.rear_radius, self.front_radius);
        check(
            delta.x > 0. && rr > 0. && fr > 0. && delta.len() > rr + fr,
            "Wheel envelopes overlap or the wheel order is reversed.",
        )?;
        let tilt = delta.y.atan2(delta.x) - ((fr - rr) / delta.len()).asin();
        let along = crate::math::dir(tilt);
        let vertical = along.perp();
        let pitch = -tilt.to_degrees();
        let head = self.head - pitch;
        let bb = rr - rear.dot(vertical);
        let trail = (fr * head.to_radians().cos() - self.rake) / head.to_radians().sin().max(1e-8);
        Ok(Ground {
            front: pair(front),
            fork,
            pitch,
            wheelbase: delta.dot(along),
            bb,
            head,
            seat: self.seat - pitch,
            reach: self.top.dot(along),
            stack: self.top.dot(vertical),
            pedal: bb - self.crank - self.pedal_stack,
            trail,
            along,
            vertical,
            tilt,
        })
    }
}
#[derive(Debug, Clone, Copy, Serialize)]
pub struct Ground {
    pub front: Pair,
    pub fork: f64,
    pub pitch: f64,
    pub wheelbase: f64,
    pub bb: f64,
    pub head: f64,
    pub seat: f64,
    pub trail: f64,
    pub reach: f64,
    pub stack: f64,
    pub pedal: f64,
    #[serde(skip)]
    pub along: V,
    #[serde(skip)]
    pub vertical: V,
    #[serde(skip)]
    pub tilt: f64,
}
pub fn pitch_radius(teeth: f64, pitch: f64) -> f64 {
    pitch / (2. * (PI / teeth).sin())
}
#[derive(Clone, Copy)]
struct Span {
    start: V,
    end: V,
    u: V,
    length: f64,
    delta: f64,
}
// Signed radii allow the chain to pass under a fixed or moving idler.
fn span(a: V, b: V, r: f64, t: f64) -> Result<Span> {
    let d = b - a;
    check(
        d.len() > r.abs() + t.abs() + 1e-7,
        "Overlapping pitch circles. Check the idler, ring and cog.",
    )?;
    let u = turn(d.norm(), -((r - t) / d.len()).asin());
    let start = a + u.perp() * r;
    let end = b + u.perp() * t;
    Ok(Span {
        start,
        end,
        u,
        length: start.distance(end),
        delta: t - r,
    })
}
fn path(a: &Assembly, p: &Pose, rear: f64, ring: f64, idler: f64) -> Result<Vec<Span>> {
    if !a.idler() {
        return Ok(vec![span(p[R], O, rear, ring)?]);
    }
    let first = span(p[R], p[I], rear, idler)?;
    let second = span(p[I], O, idler, ring)?;
    check(
        angle(first.u, second.u) * idler.signum() <= 1e-7,
        "Chain misses this idler face. Change the wrap side or move the idler.",
    )?;
    check(
        O.closest(first.start, first.end).len() >= ring - 1e-6
            && p[R].closest(second.start, second.end).distance(p[R]) >= rear - 1e-6,
        "The idler span crosses another sprocket.",
    )?;
    Ok(vec![first, second])
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Drive {
    pub squat: Option<f64>,
    pub growth: f64,
    pub tangent: f64,
    pub wrap: f64,
    pub wind: Option<f64>,
    pub kick: Option<f64>,
    pub spans: Vec<[Pair; 2]>,
    pub drive_point: Option<Pair>,
    pub cog_radius: f64,
    pub ring_radius: f64,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Force {
    pub drive: Option<Drive>,
    pub issue: Option<String>,
    pub rise: Option<f64>,
    pub height: f64,
    pub span: f64,
    pub offset: f64,
    pub back: Pair,
    pub ahead: Pair,
    pub target: Pair,
    pub brake_center: Option<Pair>,
    pub ground_lr: f64,
    pub shock_force: f64,
    pub wheel_force: Option<f64>,
}
fn ratio(v: f64, d: f64) -> Option<f64> {
    if d.abs() < 1e-9 {
        return None;
    }
    let n = v / d;
    n.is_finite().then_some(n)
}
fn spring(a: &Assembly, s: f64) -> f64 {
    if a.spring == Spring::Coil {
        return (a.preload + s) * a.rate;
    }
    let w = a
        .curve
        .windows(2)
        .find(|w| w[1][0] >= s)
        .unwrap_or(&a.curve[a.curve.len() - 2..]);
    w[0][1] + (w[1][1] - w[0][1]) * (s - w[0][0]) / (w[1][0] - w[0][0])
}
// Comparison convention documented by NormCalc, full suspension
// kinematics. Keep these values separate from the physical pitch circles,
// front datum and center choices saved with the bike.
#[derive(Debug, Serialize)]
pub struct ReferenceForces {
    pub squat: Option<f64>,
    pub rise: Option<f64>,
}

pub struct Forces<'a> {
    compare_normcalc: bool,
    pub a: &'a Assembly,
    pub bike: Bike,
    pub origin: Ground,
    initial: &'a Pose,
    pub height_origin: f64,
}
impl<'a> Forces<'a> {
    pub fn new(a: &'a Assembly, bike: Bike, initial: &'a Pose) -> Result<Self> {
        let origin = bike.ground(initial[R], bike.fork_at(a, 0.))?;
        Ok(Self {
            a,
            compare_normcalc: false,
            bike,
            origin,
            initial,
            height_origin: bike.rear_radius - initial[R].y,
        })
    }
    pub fn with_normcalc(mut self, enabled: bool) -> Result<Self> {
        if enabled {
            let a = self.a;
            check(
                matches!(
                    a.layout,
                    Layout::Horst | Layout::Direct | Layout::Driven | Layout::Twin
                ),
                "Use Horst, direct, linkage driven or short dual link for this comparison.",
            )?;
            check(
                a.chain == Chain::Direct && self.bike.chain_supported && a.brake == Brake::Carrier,
                "NormCalc comparison needs a direct chain and carrier brake.",
            )?;
            check(
                (self.bike.rear_radius - self.bike.front_radius).abs() < 1e-6
                    && a.fork == Fork::Extended,
                "NormCalc comparison needs equal tire radii and the fork fully extended.",
            )?;
        }
        self.compare_normcalc = enabled;
        Ok(self)
    }
    pub fn comparison(&self, p: &State, ground: &Ground) -> Result<Option<ReferenceForces>> {
        if !self.compare_normcalc {
            return Ok(None);
        }
        check(
            ground.fork.abs() <= 1e-8,
            "Keep the fork extended for this comparison.",
        )?;
        let b = &self.bike;
        let h = self.a.cg_height - p.travel;
        check(
            h > 1.,
            "The comparison height above the rear contact fell below 1 mm.",
        )?;
        let radius = 2.024 * self.a.cog as f64;
        let chain = span(p.p[R], O, radius, 2.024 * b.ring)?.u;
        let vel = p.vel[R];
        let scale = 100. * (b.front.x - p.p[R].x) / h;
        Ok(Some(ReferenceForces {
            squat: ratio(
                scale * (-vel.x - b.rear_radius / radius * vel.dot(chain)),
                vel.y,
            ),
            rise: ratio(scale * (-vel.x - b.rear_radius * p.brake_speed), vel.y),
        }))
    }
    pub fn origin_rear(&self) -> V {
        self.initial[R]
    }
    pub fn compute(&self, row: &State, ground: &Ground, cog: u32) -> Result<Force> {
        let a = self.a;
        let b = self.bike;
        let r = row.p[R];
        let vel = row.vel[R];
        let (u, n) = if a.reference == Reference::Fixed {
            (xy(1., 0.), xy(0., 1.))
        } else {
            (ground.along, ground.vertical)
        };
        let back = r - n * b.rear_radius;
        let ahead = v(ground.front) - n * b.front_radius;
        let span = (ahead - back).dot(u);
        let offset = (ahead - back).dot(n);
        let height = if a.center == Center::Constant {
            a.cg_height
        } else {
            (xy(a.cg_x, a.cg_height - self.height_origin) - ahead).dot(n)
        };
        check(
            height > 1.,
            "The combined center of mass falls below the reference. Check height and longitudinal position.",
        )?;
        let target = ahead + n * height;
        let from_work = |negative_work: f64| {
            ratio(negative_work * span, vel.dot(n)).map(|h| 100. * (h - offset) / height)
        };
        // Velocity of the rear contact on a temporary rigid brake carrier.
        let rise = if a.brake == Brake::None {
            None
        } else {
            from_work(-vel.dot(u) - b.rear_radius * row.brake_speed)
        };
        let brake_center = if a.brake == Brake::None || row.brake_speed.abs() < 1e-12 {
            None
        } else {
            Some(pair(r + vel.perp() / row.brake_speed))
        };
        let drive = || -> Result<Drive> {
            check(
                b.chain_supported,
                "No supported roller-chain drive on this bike.",
            )?;
            check(
                a.chain != Chain::None,
                "Drive force and kickback are turned off.",
            )?;
            check(
                (8..=65).contains(&cog)
                    && b.ring.fract().abs() < 1e-8
                    && (12.0..=90.).contains(&b.ring)
                    && b.pitch > 0.,
                "Check tooth counts and chain pitch.",
            )?;
            let rear = pitch_radius(cog as f64, b.pitch);
            let ring = pitch_radius(b.ring, b.pitch);
            let idler =
                pitch_radius(a.idler_teeth as f64, b.pitch) * if a.under { -1. } else { 1. };
            let current = path(a, &row.p, rear, ring, idler)?;
            let start = path(a, self.initial, rear, ring, idler)?;
            // The wrap change cancels the moving tangent contact's contribution.
            // Thus d(growth) = sum u_ij · (velocity_j - velocity_i).
            let mut tangent = 0.;
            let mut wrap = 0.;
            for (x, y) in current.iter().zip(start) {
                tangent += x.length - y.length;
                wrap += x.delta * angle(y.u, x.u)
            }
            let growth = tangent + wrap;
            let direction = current[0].u;
            let mut gradient = -vel.dot(direction);
            if a.idler() {
                gradient += row.vel[I].dot(direction - current[1].u)
            }
            let squat = from_work(-vel.dot(u) + b.rear_radius / rear * gradient);
            let normal = direction.perp();
            let drive_point = if matches!(a.chain, Chain::Arm | Chain::Rocker) {
                None
            } else {
                ratio(rear, normal.dot(vel.perp())).map(|x| pair(r + vel.perp() * x))
            };
            // No-slip case fixes the front contact longitudinally. Work in
            // the pitching frame, including the rear wheel's relative rotation.
            let wind = match a.hub {
                Hub::Coasting => None,
                Hub::Fixed => Some(0.),
                Hub::Rolling => Some(
                    rear * ((ground.wheelbase - self.origin.wheelbase) / b.rear_radius
                        + ground.tilt
                        - self.origin.tilt),
                ),
            };
            Ok(Drive {
                squat,
                growth,
                tangent,
                wrap,
                wind,
                kick: wind.map(|w| ((growth + w) / ring).to_degrees()),
                spans: current
                    .iter()
                    .map(|s| [pair(s.start), pair(s.end)])
                    .collect(),
                drive_point,
                cog_radius: rear,
                ring_radius: ring,
            })
        };
        let (drive, issue) = match drive() {
            Ok(d) => (Some(d), None),
            Err(why) => (None, Some(why)),
        };
        let shock_force = spring(a, row.compression);
        let ground_lr = vel.dot(ground.vertical);
        Ok(Force {
            drive,
            issue,
            rise,
            height,
            span,
            offset,
            back: pair(back),
            ahead: pair(ahead),
            target: pair(target),
            brake_center,
            ground_lr,
            shock_force,
            wheel_force: ratio(shock_force, vel.dot(n)),
        })
    }
}
