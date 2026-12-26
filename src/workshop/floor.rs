//! Recorded readings and issued QR snapshots are local workshop data.
//! Neither is an approval, calibration factor or input to a frame solve.
use super::{Check, fields, options, ranges, text};
use serde_json::Value;
use std::collections::HashSet;

pub(super) fn validate(book: &Value) -> Check {
    let mut keys = HashSet::new();
    for (k, limit) in [("floor", 10000), ("issued", 2000)] {
        let Some(records) = book.get(k) else { continue };
        let rows = records
            .as_array()
            .filter(|x| x.len() <= limit)
            .ok_or("Check shop floor record count.")?;
        for row in rows {
            fields(
                row,
                "shop floor",
                if k == "issued" {
                    "at project card code"
                } else {
                    "key at project card code label target actual unit note"
                },
            )?;
            text(row, "at", 48, true)?;
            let project = text(row, "project", 16, true)?;
            let code = text(row, "code", 9, true)?;
            let card = text(row, "card", 32, true)?;
            if project.len() != 16
                || !project.bytes().all(|b| b.is_ascii_hexdigit())
                || code.len() != 9
                || !code.bytes().enumerate().all(|(i, c)| {
                    if i == 4 {
                        c == b'-'
                    } else {
                        c.is_ascii_hexdigit()
                    }
                })
                || !card
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-')
            {
                return Err("Invalid shop card reference.".into());
            }
            if k == "floor" {
                if !keys.insert(text(row, "key", 160, true)?) {
                    return Err("Duplicate reading ID.".into());
                }
                text(row, "label", 64, true)?;
                text(row, "note", 280, false)?;
                options(row, "unit", "mm °")?;
                ranges(row, "target actual", -100000., 100000.)?;
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn old_records_and_new_readings() {
        assert!(validate(&json!({})).is_ok());
        let mut data = json!({"floor":[{"key":"e1","at":"2026-07-01","project":"0123456789abcdef","card":"dt.A1","code":"9AB0-B145","label":"Included angle","actual":90.1,"target":90.,"unit":"°","note":"setup"}]});
        assert!(validate(&data).is_ok());
        data["floor"][0]["actual"] = json!("unknown");
        assert!(validate(&data).is_err());
        assert!(validate(&json!({"issued":[{"code":"not a key"}]})).is_err());
    }
}
