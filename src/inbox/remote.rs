//! Only the release's fixed feedback service can receive a reviewed report.
//! No public GitHub credentials, no redirects, no paths in network errors.
use super::{Local, Payload, Receipt, Result};
use base64::{Engine, engine::general_purpose::STANDARD};
use ring::rand::{SecureRandom, SystemRandom};
use serde_json::{Value, json};
use std::{io::Read, path::PathBuf, time::Duration};
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
use velodraft::{
    feedback::{known, valid_id, valid_version},
    storage::data_dir,
};
const BASE: &str = "https://velodraft-feedback.balmyboot65536.chatgpt.site/v1/";
const NETWORK: &str = "No confirmation from Velodraft. Check your connection and retry from My feedback. Your local copy stays on this PC.";
const INVALID: &str = "The feedback service returned an unexpected reply. Refresh the inbox.";
const KEY: &str = "This receipt belongs to another Windows account or can’t be read on this PC.";
pub fn random<const N: usize>() -> Result<[u8; N]> {
    let mut bytes = [0; N];
    SystemRandom::new()
        .fill(&mut bytes)
        .map_err(|_| "Windows could not create a receipt.")?;
    Ok(bytes)
}
pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|v| format!("{v:02x}")).collect()
}
#[cfg(windows)]
fn protect(data: &[u8], seal: bool) -> Result<Vec<u8>> {
    use std::ptr::{null, null_mut};
    use windows_sys::Win32::{Foundation::LocalFree, Security::Cryptography::*};
    if data.len() > 4096 || data.is_empty() {
        return Err(KEY.into());
    }
    let input = CRYPT_INTEGER_BLOB {
        cbData: data.len() as u32,
        pbData: data.as_ptr() as *mut u8,
    };
    let mut out = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: null_mut(),
    };
    // DPAPI allocates the output. The input stays borrowed until the Windows call completes.
    unsafe {
        let ok = if seal {
            CryptProtectData(
                &input,
                null(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out,
            )
        } else {
            CryptUnprotectData(
                &input,
                null_mut(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out,
            )
        };
        if ok == 0 || out.pbData.is_null() {
            return Err(KEY.into());
        }
        let buf = std::slice::from_raw_parts_mut(out.pbData, out.cbData as usize);
        let copy = buf.to_vec();
        buf.fill(0);
        LocalFree(out.pbData.cast());
        Ok(copy)
    }
}
#[cfg(not(windows))]
fn protect(_: &[u8], _: bool) -> Result<Vec<u8>> {
    Err("Private delivery currently requires Windows.".into())
}
pub fn new_receipt() -> Result<String> {
    Ok(STANDARD.encode(protect(&random::<32>()?, true)?))
}
fn key(sealed: &[u8]) -> Result<String> {
    let mut secret = protect(sealed, false)?;
    if secret.len() != 32 {
        return Err(KEY.into());
    }
    let value = hex(&secret);
    secret.fill(0);
    Ok(value)
}
fn owner_path() -> PathBuf {
    data_dir().join("Maintainer").join("feedback-v1.dpapi")
}
pub fn configured() -> bool {
    owner_path()
        .symlink_metadata()
        .is_ok_and(|m| m.is_file() && m.len() <= 4096)
}
fn user_key(record: &Local) -> Result<String> {
    let sealed = record.sealed.as_deref().ok_or("Send the draft first.")?;
    key(&STANDARD.decode(sealed).map_err(|_| KEY)?)
}
fn call(path: &str, data: &Value, owner: bool, token: &str, permit: Option<&str>) -> Result<Value> {
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .tls_config(
            TlsConfig::builder()
                .provider(TlsProvider::NativeTls)
                .root_certs(RootCerts::PlatformVerifier)
                .build(),
        )
        .user_agent("Velodraft-Windows-Feedback/1")
        .https_only(true)
        .http_status_as_error(false)
        .max_redirects(0)
        .max_redirects_will_error(false)
        .timeout_global(Some(Duration::from_secs(32)))
        .timeout_connect(Some(Duration::from_secs(9)))
        .timeout_per_read(Some(Duration::from_secs(20)))
        .build()
        .into();
    let mut req = agent
        .post(format!("{BASE}{path}"))
        .header("Content-Type", "application/json")
        .header("X-VD-Protocol", "1")
        .header(if owner { "X-VD-Owner" } else { "X-VD-Receipt" }, token);
    if let Some(p) = permit {
        req = req.header("X-VD-Permit", p)
    }
    let mut res = req
        .send(serde_json::to_vec(data).map_err(|_| INVALID)?)
        .map_err(|_| NETWORK)?;
    match res.status().as_u16() {
        200 | 201 => {}
        400 | 413 | 422 => {
            return Err(
                "The service couldn’t accept this report. Check the text and crop a smaller image."
                    .into(),
            );
        }
        403 if owner => {
            return Err("Reviewer access is unavailable for this Windows account.".into());
        }
        404 => {
            return Err(
                "No report matches this receipt. Retry delivery if it was interrupted.".into(),
            );
        }
        409 => {
            return Err(
                "The report changed or this action is unavailable. Refresh before trying again."
                    .into(),
            );
        }
        410 => return Err("The hosted note and screenshot are no longer available.".into()),
        429 => return Err("Too many requests. Leave the note saved and try again later.".into()),
        _ => return Err(NETWORK.into()),
    }
    let mut bytes = Vec::new();
    res.body_mut()
        .as_reader()
        .take(2_500_001)
        .read_to_end(&mut bytes)
        .map_err(|_| NETWORK)?;
    if bytes.len() > 2_500_000 {
        return Err(INVALID.into());
    }
    serde_json::from_slice(&bytes).map_err(|_| INVALID.into())
}
fn receipt(record: &Local, v: Value) -> Result<Receipt> {
    let r: Receipt = serde_json::from_value(v).map_err(|_| INVALID)?;
    if r.id != record.id
        || !known("states", &r.state)
        || r.release.as_ref().is_some_and(|v| !valid_version(v))
        || (r.state == "Released") != r.release.is_some()
    {
        return Err(INVALID.into());
    }
    Ok(r)
}
pub fn send(record: &Local) -> Result<Receipt> {
    let key = user_key(record)?;
    let permit = call("permit", &json!({"id":record.id}), false, &key, None)?;
    if let Some(v) = permit.get("received") {
        return receipt(record, v.clone());
    }
    let grant = permit["permit"]
        .as_str()
        .filter(|x| x.len() == 64 && x.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or(INVALID)?;
    let reply = call(
        "submit",
        &json!({"id":record.id,"payload":record.payload}),
        false,
        &key,
        Some(grant),
    )?;
    receipt(record, reply)
}
pub fn update(record: &Local, action: &str) -> Result<Receipt> {
    if !matches!(action, "status" | "remove" | "reopen") {
        return Err(INVALID.into());
    }
    receipt(
        record,
        call(
            action,
            &json!({"id":record.id}),
            false,
            &user_key(record)?,
            None,
        )?,
    )
}
pub fn owner(action: &str, args: &Value) -> Result<Value> {
    if !matches!(
        action,
        "read" | "list" | "set" | "link" | "erase" | "claim" | "defer" | "ack"
    ) || !configured()
    {
        return Err("This PC has no maintainer access.".into());
    }
    let secret = key(&std::fs::read(owner_path()).map_err(|_| KEY)?)?;
    call(&format!("owner/{action}"), args, true, &secret, None)
}
pub fn read_owner(id: &str) -> Result<(Value, Payload)> {
    if !valid_id(id) {
        return Err(INVALID.into());
    }
    let mut v = owner("read", &json!({"id":id}))?;
    let mut p: Payload = serde_json::from_value(v["payload"].take()).map_err(|_| INVALID)?;
    // The service keeps names out of the strict v1 payload for older clients.
    p.sender = v["report"]["sender"]
        .as_str()
        .unwrap_or_default()
        .to_owned();
    if v["report"]["id"] != id || v["report"]["ai"] != p.ai {
        return Err(INVALID.into());
    }
    super::picture::normalize(&mut p)?;
    Ok((v["report"].take(), p))
}
#[cfg(test)]
mod tests {
    #[cfg(windows)]
    #[test]
    fn protected_receipt_round_trip() {
        let receipt = super::new_receipt().unwrap();
        let data = super::STANDARD.decode(receipt).unwrap();
        let key = super::key(&data).unwrap();
        assert_eq!(key.len(), 64);
        assert_ne!(super::hex(&data), key)
    }
    use base64::Engine;
}
