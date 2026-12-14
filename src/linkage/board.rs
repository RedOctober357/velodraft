//! Card linkage and frame datum board. Group pins by the actual rigid body,
//! not by the visible tubes. A projected idler can share an existing pin.
use super::{motion::Mechanism, *};
use serde_json::{Value, json};

#[derive(Debug, Serialize)]
pub struct Card {
    pub key: String,
    pub name: &'static str,
    pub pins: Vec<&'static str>,
    pub centers: Points,
}
#[derive(Debug, Serialize)]
pub struct Board {
    pub fixed: Vec<&'static str>,
    pub cards: Vec<Card>,
}
impl Board {
    pub fn from(a: &Assembly, p: &Pose) -> Self {
        let mut fixed = vec![A];
        if a.layout != Layout::Direct {
            fixed.push(D)
        }
        if a.layout != Layout::Floating {
            fixed.push(E)
        }
        if a.layout == Layout::Six {
            fixed.push(G)
        }
        if a.chain == Chain::Fixed {
            fixed.push(I)
        }
        if a.brake == Brake::Arm {
            fixed.push(N)
        }
        let mut cards = Vec::new();
        let mut add = |name, mut pins: Vec<usize>, idler: bool| {
            // Keep names and local axes stable when the idler is on a moving body.
            let key: String = pins.iter().map(|&i| KEYS[i]).collect();
            if idler {
                pins.push(I)
            }
            let zero = p[pins[0]];
            let axis = p[pins[1]] - zero;
            // Each baseline is also a checked member in Mechanism::new.
            let u = axis / axis.len();
            let clean = |q: f64| if q.abs() < 1e-9 { 0. } else { q };
            let centers = pins
                .iter()
                .map(|&i| {
                    let q = p[i] - zero;
                    (KEYS[i].to_owned(), [clean(q.dot(u)), clean(cross(u, q))])
                })
                .collect();
            cards.push(Card {
                key,
                name,
                pins: pins.iter().map(|&i| KEYS[i]).collect(),
                centers,
            });
        };
        if a.layout == Layout::Direct {
            add("Swingarm", vec![A, R, F], a.chain == Chain::Arm);
        } else {
            let arm = a.layout.axle_arm();
            let mut lower = vec![A, B];
            if arm {
                lower.push(R)
            }
            if a.layout == Layout::Floating {
                lower.push(E)
            }
            add(
                if arm { "Swingarm" } else { "Lower arm" },
                lower,
                a.chain == Chain::Arm,
            );
            if arm {
                add("Seatstay", vec![B, C], false);
            } else {
                add("Axle carrier", vec![B, C, R], false);
            }
            if a.layout == Layout::Six {
                add("First rocker", vec![D, C, J], a.chain == Chain::Rocker);
                add("Coupler", vec![J, H], false);
                add("Shock rocker", vec![G, H, F], false);
            } else {
                add("Rocker", vec![D, C, F], a.chain == Chain::Rocker);
            }
        }
        if a.brake == Brake::Arm {
            add("Brake arm", vec![R, M], false);
            add("Brake rod", vec![M, N], false);
        }
        Self {
            fixed: fixed.into_iter().map(|k| KEYS[k]).collect(),
            cards,
        }
    }
}

// Only an exact two-decimal stop on a gauge or a CSV can stand in for
// an endpoint outside the stroke. Never round an interior observation.
// Fused subtraction matches positive toFixed(2) even at decimal ties.
fn gauge_reading(x: f64, lo: f64, hi: f64) -> Result<f64> {
    check(
        x.is_finite() && x >= 0.,
        "Enter a nonnegative gauge reading.",
    )?;
    if (lo..=hi).contains(&x) {
        return Ok(x);
    }
    let value = x.clamp(lo, hi);
    let floor = (value * 100.).floor();
    let label = (floor
        + if value.mul_add(100., -floor) >= 0.5 {
            1.
        } else {
            0.
        })
        / 100.;
    check(
        x == label || (x - value).abs() <= 1e-8,
        "Position lies outside the modeled range for this gauge.",
    )?;
    Ok(value)
}

// Supplying readings is optional. Coordinates stay in the frame reference,
// including with paired fork travel or the level-ground force convention.
pub fn study(m: &Mechanism, args: &Value) -> Result<Value> {
    let board = Board::from(m.spec, &m.base);
    let end = m.at(m.stroke)?;
    let targets = [
        ("extended", 0.),
        ("sag", m.stroke * m.spec.sag / 100.),
        ("compressed", m.stroke),
    ];
    let mut poses = vec![];
    for (key, x) in targets {
        let q = m.at(x)?;
        poses.push(json!({"pose":key,"shock":q.compression,"length":q.eye,
            "travel":q.travel,"points":m.spec.points_at(&q.p)}));
    }
    let mut checks = Vec::new();
    if let Some(readings) = args.get("readings") {
        for item in readings
            .as_array()
            .filter(|v| v.len() <= 64)
            .ok_or("Use at most 64 pivot readings.")?
        {
            let n = item["point"].as_str().ok_or("Choose the pivot to check.")?;
            let i = m
                .spec
                .nodes()
                .into_iter()
                .find(|i| KEYS[*i] == n)
                .ok_or("Choose a point on the current linkage.")?;
            let input = item["at"]
                .as_f64()
                .ok_or("Enter the position for the pivot reading.")?;
            let axis = item["axis"]
                .as_str()
                .ok_or("Specify the axis of the pivot reading.")?;
            let (low, high) = match axis {
                "shock" => (0., m.stroke),
                "travel" => (0., end.travel),
                "shockPercent" | "travelPercent" => (0., 100.),
                "eye" => (m.eye - m.stroke, m.eye),
                _ => return Err("Use eye distance, shock compression or vertical travel.".into()),
            };
            let value = gauge_reading(input, low, high)?;
            let q = match axis {
                "shock" => m.at(value)?,
                "travel" => m.by_travel(value)?,
                "shockPercent" => m.at(m.stroke * value / 100.)?,
                "travelPercent" => m.by_travel(end.travel * value / 100.)?,
                "eye" => m.at(m.eye - value)?,
                _ => return Err("Use eye distance, shock compression or vertical travel.".into()),
            };
            let mut result = json!({"axis":axis,"at":input,"point":n,"shock":q.compression,
                "length":q.eye,"travel":q.travel,"expected":pair(q.p[i])});
            if value != input {
                result["usedAt"] = json!(value)
            }
            if let Some(t) = item.get("measured") {
                let xy: Pair = serde_json::from_value(t.clone())
                    .map_err(|_| "Enter a measured pair [X,Y] in mm.")?;
                check(
                    xy.iter().all(|v| v.abs() <= 10000.),
                    "Use measured coordinates within ±10,000 mm.",
                )?;
                let gap = v(xy) - q.p[i];
                result["measured"] = json!(xy);
                result["delta"] = json!(pair(gap));
                result["distance"] = json!(gap.len());
            }
            checks.push(result);
        }
    }
    Ok(
        json!({"layout":m.spec.layout,"board":board,"poses":poses,"checks":checks,
     "basis":"BB at [0,0], X forward, Y up, mm. Keep the front triangle fixed. Sag is percent shock compression. Delta = measured minus expected. At retains the entered gauge setting. When a rounded end label falls just outside stroke, usedAt reports the exact stop.",
     "alignment":"Use the printed side. On each card the first pin is zero and the next is to its right. Keep all other pins on that card rigid. E to F is the variable eye distance.",
     "scope":"Planar paper model only. Check physical clearances, mounting and hardware separately."}),
    )
}
