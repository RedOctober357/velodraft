//! Optional price and time observations live in a private workshop backup.
//! Never infer a price from a missing value or pair a duration with material.
use super::{fields, minor, options, text, Check};
use serde_json::Value;
use std::collections::HashSet;

pub(super) fn spec(row: &Value) -> Check {
    let value = text(row, "match", 16, true)?;
    if value.len() != 16 || !value.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Invalid price specification key.".into());
    }
    Ok(())
}

fn valid_day(date: &str) -> bool {
    let bytes = date.as_bytes();
    if bytes.len() != 10
        || bytes[4] != b'-'
        || bytes[7] != b'-'
        || bytes
            .iter()
            .enumerate()
            .any(|(i, c)| !matches!(i, 4 | 7) && !c.is_ascii_digit())
    {
        return false;
    }
    let year = date[..4].parse::<u32>().unwrap_or(0);
    let month = date[5..7].parse::<u32>().unwrap_or(0);
    let day = date[8..].parse::<u32>().unwrap_or(0);
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let last = match month {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        _ => 0,
    };
    year >= 1900 && (1..=last).contains(&day)
}

pub(super) fn timestamp(v: &Value, k: &str) -> Check {
    let s = text(v, k, 24, true)?;
    let b = s.as_bytes();
    if !matches!(b.len(), 20 | 24)
        || !s.is_ascii()
        || !valid_day(&s[..10])
        || b[10] != b'T'
        || b[13] != b':'
        || b[16] != b':'
        || b.last() != Some(&b'Z')
        || b.len() == 24 && (b[19] != b'.' || !b[20..23].iter().all(u8::is_ascii_digit))
        || ![&b[11..13], &b[14..16], &b[17..19]]
            .iter()
            .all(|part| part.iter().all(u8::is_ascii_digit))
        || &s[11..13] > "23"
        || &s[14..16] > "59"
        || &s[17..19] > "59"
    {
        return Err(format!("Invalid timestamp for {k}."));
    }
    Ok(())
}

pub(super) fn validate(v: &Value) -> Check {
    let mut keys = HashSet::new();
    for p in v.as_array().ok_or("Check the rate book.")? {
        fields(
            p,
            "saved rate",
            "key match at date group label unit money ref source note kind rate hours retired",
        )?;
        spec(p)?;
        if !keys.insert(text(p, "key", 160, true)?) {
            return Err("Repeated price record.".into());
        }
        timestamp(p, "at")?;
        text(p, "label", 1000, true)?;
        text(p, "source", 1000, true)?;
        text(p, "ref", 1000, false)?;
        text(p, "note", 240, false)?;
        if !valid_day(text(p, "date", 10, true)?)
            || p.get("retired").is_some() && !valid_day(text(p, "retired", 10, true)?)
        {
            return Err("Check the price date.".into());
        }
        options(p, "group", "Stock Frame Components Labor Services Overhead")?;
        options(p, "unit", "each m h lot pair")?;
        options(p, "money", "USD CAD EUR GBP AUD NZD")?;
        options(p, "kind", "estimate actual manual")?;
        if ["hours", "rate", "note", "ref"]
            .iter()
            .any(|k| p.get(*k).is_none())
            || p["rate"].is_null() && p["hours"].is_null()
        {
            return Err("Incomplete rate record.".into());
        }
        if !p["hours"].is_null() {
            if p["unit"] != "h" || p["group"] != "Labor" {
                return Err("A saved duration needs an hourly labor line.".into());
            }
            minor(p, "hours", 1_000_000_000)?;
        }
        if !p["rate"].is_null() {
            minor(p, "rate", 1_000_000_000)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn dates_and_independent_amounts() {
        assert!(valid_day("2000-02-29"));
        assert!(valid_day("2028-02-29"));
        for d in [
            "1900-02-29",
            "2026-02-29",
            "2026-04-31",
            "2026-13-01",
            "2026-01-00",
            "2026-É-31",
            "2026-1-4",
        ] {
            assert!(!valid_day(d));
        }
        let mut s = json!({"key":"k","match":"19fc3a276898726e","date":"2026-12-10","at":"2026-12-14T00:00:00Z",
            "group":"Labor","label":"Notching","unit":"h","money":"USD","ref":"","source":"Shop","note":"",
            "kind":"actual","rate":null,"hours":1250});
        assert!(validate(&json!([s])).is_ok());
        assert!(validate(&json!([s, s])).is_err());
        for (k, a) in [
            ("rate", json!(-1)),
            ("rate", json!(0.3)),
            ("hours", Value::Null),
            ("hours", json!(1000000001u64)),
            ("match", json!("bad")),
            ("unknown", json!(false)),
            ("money", json!("?")),
            ("group", json!("Frame")),
            ("retired", json!("")),
        ] {
            let mut bad = s.clone();
            bad[k] = a;
            assert!(validate(&json!([bad])).is_err(), "field {k}");
        }
        s["rate"] = json!(0);
        s["hours"] = Value::Null;
        assert!(validate(&json!([s])).is_ok());
    }
}
