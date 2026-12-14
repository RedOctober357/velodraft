//! Read a linear plot from numeric marks. Both the desktop and MCP call
//! this calculation. A chart image never crosses this interface.
use super::{
    forces::{Bike, Forces},
    motion::Mechanism,
    sweep::Row,
    *,
};
use crate::model::Solved;
use serde_json::{Value, json};

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum Axis {
    Shock,
    Travel,
    ShockPercent,
    TravelPercent,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum Channel {
    Shock,
    Travel,
    Dx,
    Lr,
    Squat,
    Rise,
    Growth,
    Kick,
    X,
    Y,
    Cx,
    Cy,
    Path,
    Center,
    PathLr,
}
impl Channel {
    fn threshold(self) -> (&'static str, f64) {
        use Channel::*;
        match self {
            Lr | PathLr => ("×", 0.01),
            Squat | Rise => ("pp", 0.5),
            Kick => ("°", 0.1),
            Cx | Cy => ("mm", 0.5),
            _ => ("mm", 0.1),
        }
    }
    fn read(self, q: &Row) -> Option<f64> {
        use Channel::*;
        let drive = q.force.drive.as_ref();
        Some(match self {
            Shock => q.s,
            Travel => q.travel,
            Dx => q.dx,
            Lr => q.lr,
            Squat => {
                if let Some(n) = &q.normcalc {
                    n.squat?
                } else {
                    drive?.squat?
                }
            }
            Rise => {
                if let Some(n) = &q.normcalc {
                    n.rise?
                } else {
                    q.force.rise?
                }
            }
            Growth => drive?.growth,
            Kick => drive?.kick?,
            X => q.points["R"][0],
            Y => q.points["R"][1],
            Cx => q.ic?[0],
            Cy => q.ic?[1],
            Path => q.path,
            Center => q.length_change,
            PathLr => q.path_lr,
        })
        .filter(|n| n.is_finite())
    }
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
struct Scale([Pair; 2]);
impl Scale {
    fn validate(self) -> Result<()> {
        let [[a, x], [b, y]] = self.0;
        check(
            valid_pixel(a) && valid_pixel(b) && (a - b).abs() >= 24.,
            "Use ticks at least 24 pixels apart on a single linear scale.",
        )?;
        check(
            x.abs() <= 1e7 && y.abs() <= 1e7 && (x - y).abs() >= 1e-9,
            "Choose distinct, finite tick values.",
        )
    }
    fn contains(self, n: f64) -> bool {
        let [[a, _], [b, _]] = self.0;
        n >= a.min(b) && n <= a.max(b)
    }
    fn read(self, n: f64) -> f64 {
        let [[a, x], [b, y]] = self.0;
        x + (y - x) * ((n - a) / (b - a))
    }
    // The two tick positions and one sample can each move by ±pixels.
    // Their denominator cannot change sign, so the extrema of this
    // linear-fractional expression occur at corners of the box.
    fn span(self, n: f64, pixels: f64) -> Pair {
        let [[a, x], [b, y]] = self.0;
        let (mut low, mut high) = (f64::INFINITY, f64::NEG_INFINITY);
        for u in [a - pixels, a + pixels] {
            for v in [b - pixels, b + pixels] {
                for q in [n - pixels, n + pixels] {
                    let t = Scale([[u, x], [v, y]]).read(q);
                    low = low.min(t);
                    high = high.max(t);
                }
            }
        }
        [low, high]
    }
}
fn valid_pixel(n: f64) -> bool {
    (0.0..=100000.).contains(&n)
}
fn default_pixels() -> f64 {
    1.
}
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Input {
    axis: Axis,
    channel: Channel,
    x_ticks: Scale,
    y_ticks: Scale,
    points: Vec<Pair>,
    #[serde(default = "default_pixels")]
    pixels: f64,
    #[serde(default)]
    normcalc: bool,
}
pub fn compare(d: &Design, s: &Solved, args: &Value) -> Result<Value> {
    let input: Input = serde_json::from_value(args.clone())
        .map_err(|e| format!("Check the linear graph settings. {e}"))?;
    let Input {
        axis,
        channel,
        x_ticks: x,
        y_ticks: y,
        pixels,
        normcalc,
        points,
    } = input;
    x.validate()?;
    y.validate()?;
    check(
        (0.5..=5.).contains(&pixels),
        "Allow 0.5 to 5 pixels at each tick and marked point.",
    )?;
    check(
        (1..=128).contains(&points.len()),
        "Supply 1 to 128 points from one curve.",
    )?;
    check(
        !matches!(
            (axis, channel),
            (Axis::Shock, Channel::Shock) | (Axis::Travel, Channel::Travel)
        ),
        "Choose a different channel from the horizontal scale.",
    )?;
    let a = setup(d)?;
    let m = Mechanism::new(a, s.p["rear"])?;
    let f = Forces::new(a, Bike::from(d, s), &m.base)?.with_normcalc(normcalc)?;
    let travel = m.at(m.stroke)?.travel;
    let max = match axis {
        Axis::Shock => m.stroke,
        Axis::Travel => travel,
        _ => 100.,
    };
    let (unit, tol) = channel.threshold();
    let sample = |n: f64| -> Result<Option<f64>> {
        let n = n.clamp(0., max);
        let q = match axis {
            Axis::Shock => m.at(n)?,
            Axis::Travel => m.by_travel(n)?,
            Axis::ShockPercent => m.at(m.stroke * n / 100.)?,
            Axis::TravelPercent => m.by_travel(travel * n / 100.)?,
        };
        let arc = if matches!(channel, Channel::Path) {
            m.arc(q.compression)?
        } else {
            0.
        };
        Ok(channel.read(&Row::at(&q, arc, &f, None)?))
    };
    let mut rows = vec![];
    for [px, py] in points {
        check(
            valid_pixel(px) && valid_pixel(py),
            "Use nonnegative image coordinates in pixels.",
        )?;
        let at = x.read(px);
        let given = y.read(py);
        let horizontal = x.span(px, pixels);
        let vertical = y.span(py, pixels);
        let edge = horizontal[0] < 0. || horizontal[1] > max;
        let issue = if !x.contains(px) || !y.contains(py) {
            Some("Outside ticks")
        } else if at < -1e-8 || at > max + 1e-8 {
            Some("Outside model")
        } else {
            None
        };
        let mut range = None;
        let calc = if issue.is_none() { sample(at)? } else { None };
        let delta = calc.map(|c| c - given);
        let mut status = issue.unwrap_or("Unavailable");
        if let Some(c) = calc {
            // A sampled envelope for reading sensitivity. A turning point can
            // occur between probes. These are not structural or fit tolerances.
            if let (Some(l), Some(h)) = (sample(horizontal[0])?, sample(horizontal[1])?) {
                let lo = l.min(c).min(h) - vertical[1];
                let hi = l.max(c).max(h) - vertical[0];
                range = Some([lo, hi]);
                status = if (c - given).abs() <= tol + 1e-8 {
                    "Close"
                } else if lo > tol + 1e-8 || hi < -tol - 1e-8 {
                    "Review"
                } else {
                    "Pixel limit"
                };
            }
        }
        rows.push(
            json!({"x":px,"y":py,"at":at,"given":given,"horizontal":horizontal,"vertical":vertical,
       "edge":edge,"issue":issue,"status":status,"calc":calc,"delta":delta,"range":range}),
        );
    }
    Ok(
        json!({"axis":axis,"channel":channel,"normcalc":normcalc,"limit":max,"pixels":pixels,"threshold":tol,"differenceUnit":unit,
    "xTicks":x,"yTicks":y,"rows":rows,
    "method":"Model minus image. Pixel allowance varies both ticks and each mark. Range samples the model at the center and two X limits. Edge means the span reaches beyond travel, where sampling stops. Use numeric data to confirm.",
    "readout":"Close refers to the center threshold. Pixel limit means the sampled interval reaches the threshold. Review means it remains outside. No comparison beyond the marked axes or travel."}),
    )
}
