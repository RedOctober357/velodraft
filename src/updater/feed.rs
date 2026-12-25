//! Public release metadata only. Do not send paths, project data, settings,
//! credentials or a machine identifier. All URLs are constructed here.
use super::{
    Progress, Result,
    package::{MAX_ZIP, read_limited, sha},
};
use semver::Version;
use serde::Deserialize;
use std::{ffi::OsString, io::Read, path::Path, time::Duration};
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};

const RELEASES: &str = "https://api.github.com/repos/RedOctober357/velodraft/releases?per_page=40";
const ASSETS: &str = "https://github.com/RedOctober357/velodraft/releases/download";
const OFFLINE: &str = "GitHub could not be reached. Check your connection or use a downloaded Windows ZIP with its .sig file.";
const INVALID: &str =
    "Unable to verify the Windows release details. Check GitHub releases and try again.";
pub const CANCELED: &str = "Update canceled. Your installation is unchanged.";

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<Asset>,
    #[serde(default)]
    body: Option<String>,
}
#[derive(Deserialize)]
struct Asset {
    name: String,
    size: u64,
    state: String,
    digest: Option<String>,
}
#[derive(Clone, Debug)]
pub struct Offer {
    pub version: String,
    pub bytes: u64,
    pub changes: Vec<String>,
    hash: String,
}

pub fn version(input: &str) -> Option<Version> {
    if input.len() > 52 {
        return None;
    }
    let v = Version::parse(input).ok()?;
    if !v.build.is_empty() {
        return None;
    }
    if !v.pre.is_empty() {
        let n = v.pre.as_str().strip_prefix("rc.")?;
        n.parse::<u32>().ok()?;
    }
    (v.to_string() == input).then_some(v)
}
pub fn newer(current: &str, target: &str) -> bool {
    let (Some(a), Some(b)) = (version(current), version(target)) else {
        return false;
    };
    b > a && (!a.pre.is_empty() || b.pre.is_empty())
}
pub fn archive(v: &str) -> String {
    format!("Velodraft-{v}-Windows-x64.zip")
}

// Only return bounded plain text for display. Release descriptions may
// also contain installation instructions, images or hosted downloads.
fn highlights(body: &str) -> Vec<String> {
    fn clean(line: &str) -> Option<String> {
        let line = line.trim();
        if line.is_empty()
            || line.contains(['<', '>'])
            || line.contains("![")
            || line.starts_with('|')
        {
            return None;
        }
        let mut text = String::new();
        let mut rest = line;
        while let Some((start, link)) = rest.split_once("](") {
            let (before, label) = start.rsplit_once('[')?;
            text.push_str(before);
            text.push_str(label);
            rest = link.split_once(')')?.1;
        }
        text.push_str(rest);
        let text = text.replace("**", "").replace("__", "").replace('`', "");
        let mut words = text
            .split_whitespace()
            .filter(|w| !w.contains("://"))
            .collect::<Vec<_>>()
            .join(" ");
        words.retain(|c| !c.is_control() && !matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}' | '\u{200b}'..='\u{200f}'));
        if let Some((limit, _)) = words.char_indices().nth(237) {
            words.truncate(limit);
            words.push('…');
        }
        words.chars().any(char::is_alphanumeric).then_some(words)
    }
    let mut plain = Vec::new();
    let mut bullets = Vec::new();
    let mut preferred = false;
    let mut fenced = false;
    for line in body.lines().take(240).map(str::trim) {
        if line.starts_with("```") || line.starts_with("~~~") {
            fenced = !fenced;
            continue;
        }
        if fenced || line.is_empty() {
            continue;
        }
        if line.starts_with('#') {
            if preferred && (!bullets.is_empty() || !plain.is_empty()) {
                break;
            }
            let title = line.trim_start_matches('#').trim().to_lowercase();
            if [
                "what's new",
                "what’s new",
                "highlights",
                "changes",
                "changelog",
                "release highlights",
            ]
            .iter()
            .any(|s| title.starts_with(s))
            {
                preferred = true;
                bullets.clear();
                plain.clear();
            } else if !bullets.is_empty()
                || ["download", "install", "update from", "assets", "checksums"]
                    .iter()
                    .any(|s| title.starts_with(s))
            {
                break;
            }
            continue;
        }
        if let Some(item) = line
            .strip_prefix("- ")
            .or_else(|| line.strip_prefix("* "))
            .or_else(|| line.strip_prefix("+ "))
        {
            if let Some(change) = clean(item) {
                bullets.push(change);
                if bullets.len() == 8 {
                    break;
                }
            }
        } else if plain.len() < 3
            && let Some(sentence) = clean(line)
        {
            plain.push(sentence);
        }
    }
    if bullets.is_empty() { plain } else { bullets }
}

pub fn latest(data: &[u8], current: &str) -> Result<Option<Offer>> {
    let releases: Vec<Release> = serde_json::from_slice(data).map_err(|_| INVALID)?;
    let stable = version(current).ok_or(INVALID)?.pre.is_empty();
    let mut best: Option<(Version, u64, Option<String>, Option<String>)> = None;
    let mut recognized = false;
    for r in releases {
        if r.draft || stable && r.prerelease {
            continue;
        }
        let Some(v) = r.tag_name.strip_prefix('v').and_then(version) else {
            continue;
        };
        if stable && !v.pre.is_empty() {
            continue;
        }
        recognized = true;
        if !newer(current, &v.to_string()) {
            continue;
        }
        let zip = archive(&v.to_string());
        let Some(a) = r
            .assets
            .iter()
            .find(|a| a.name == zip && a.state == "uploaded")
        else {
            continue;
        };
        if best.as_ref().is_none_or(|(old, ..)| v > *old) {
            let signed = r
                .assets
                .iter()
                .any(|s| s.name == format!("{zip}.sig") && s.state == "uploaded" && s.size == 64);
            let hash = a
                .digest
                .as_deref()
                .and_then(|s| s.strip_prefix("sha256:"))
                .filter(|s| s.len() == 64 && s.bytes().all(|q| q.is_ascii_hexdigit()));
            let valid = signed && (1..=MAX_ZIP).contains(&a.size);
            best = Some((
                v,
                a.size,
                hash.filter(|_| valid).map(str::to_ascii_lowercase),
                r.body,
            ));
        }
    }
    match best {
        Some((v, bytes, Some(hash), body)) => Ok(Some(Offer {
            version: v.to_string(),
            bytes,
            changes: highlights(body.as_deref().unwrap_or_default()),
            hash,
        })),
        Some((v, _, None, _)) => Err(format!(
            "Version {v} is listed but its signed update is unavailable. Check again later. Nothing was installed."
        )),
        None if recognized => Ok(None),
        None => Err(INVALID.into()),
    }
}

fn client() -> ureq::Agent {
    ureq::Agent::config_builder()
        .tls_config(
            TlsConfig::builder()
                .provider(TlsProvider::NativeTls)
                .root_certs(RootCerts::PlatformVerifier)
                .build(),
        )
        .user_agent("Velodraft-Windows-Updater/1")
        .https_only(true)
        .http_status_as_error(false)
        .max_redirects(0)
        .max_redirects_will_error(false)
        .timeout_global(Some(Duration::from_secs(300)))
        .timeout_connect(Some(Duration::from_secs(14)))
        .timeout_recv_response(Some(Duration::from_secs(32)))
        .timeout_per_read(Some(Duration::from_secs(35)))
        .build()
        .into()
}
fn asset_redirect(s: &str) -> bool {
    [
        "https://release-assets.githubusercontent.com/",
        "https://objects.githubusercontent.com/",
        "https://github-releases.githubusercontent.com/",
    ]
    .iter()
    .any(|prefix| s.starts_with(prefix))
}
fn fetch(
    agent: &ureq::Agent,
    url: &str,
    cap: u64,
    progress: &Progress,
    track: bool,
) -> Result<Vec<u8>> {
    let mut target = url.to_string();
    for _ in 0..4 {
        progress.continue_work()?;
        let mut response = agent
            .get(&target)
            .header(
                "Accept",
                if url == RELEASES {
                    "application/vnd.github+json"
                } else {
                    "application/octet-stream"
                },
            )
            .call()
            .map_err(|_| OFFLINE)?;
        match response.status().as_u16(){
            301|302|303|307|308 if url!=RELEASES=>{
                let redirect=response.headers().get("location").and_then(|s|s.to_str().ok()).filter(|s|asset_redirect(s)).ok_or(INVALID)?;
                target=redirect.to_owned();
                continue
            }
            200=>{},
            403|429=>return Err("GitHub temporarily limited update checks. Try again later or use a downloaded package.".into()),
            404=>return Err("This release is no longer available. Check again for the newest version.".into()),
            _=>return Err(OFFLINE.into())
        }
        if response
            .headers()
            .get("content-length")
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<u64>().ok())
            .is_some_and(|n| n > cap)
        {
            return Err(INVALID.into());
        }
        let mut stream = response.body_mut().as_reader();
        let mut bytes = Vec::new();
        let mut buf = [0u8; 65536];
        loop {
            progress.continue_work()?;
            let n = stream.read(&mut buf).map_err(|_| OFFLINE)?;
            if n == 0 {
                break;
            }
            if (bytes.len() + n) as u64 > cap {
                return Err(INVALID.into());
            }
            bytes.extend_from_slice(&buf[..n]);
            if track {
                progress.received(bytes.len() as u64)
            }
        }
        return Ok(bytes);
    }
    Err(INVALID.into())
}
pub fn check(current: &str, p: &Progress) -> Result<Option<Offer>> {
    latest(
        &fetch(&client(), RELEASES, 6 * 1024 * 1024, p, false)?,
        current,
    )
}
pub struct Download {
    pub version: String,
    pub bytes: Vec<u8>,
    pub sig: Vec<u8>,
}
pub fn download(offer: &Offer, p: &Progress) -> Result<Download> {
    let agent = client();
    let version = offer.version.clone();
    if self::version(&version).is_none() {
        return Err(INVALID.into());
    }
    let url = format!("{ASSETS}/v{version}/{}", archive(&version));
    let sig = fetch(&agent, &format!("{url}.sig"), 64, p, false)?;
    let bytes = fetch(&agent, &url, offer.bytes, p, true)?;
    if bytes.len() as u64 != offer.bytes || sha(&bytes) != offer.hash {
        return Err(
            "The download differs from the published SHA-256 checksum. Nothing was installed."
                .into(),
        );
    }
    Ok(Download {
        version,
        bytes,
        sig,
    })
}
pub fn from_disk(path: &Path, current: &str) -> Result<Download> {
    let version = path
        .file_name()
        .and_then(|f| f.to_str())
        .and_then(|s| s.strip_prefix("Velodraft-"))
        .and_then(|s| s.strip_suffix("-Windows-x64.zip"))
        .ok_or("Choose the original Velodraft Windows ZIP without renaming it.")?
        .to_owned();
    if !newer(current, &version) {
        return Err(
            "Choose a newer Velodraft release for this channel. Downgrades are blocked.".into(),
        );
    }
    let mut sig_path = OsString::from(path);
    sig_path.push(".sig");
    let sig = read_limited(Path::new(&sig_path), 64).map_err(|_| {
        format!(
            "Download {}.sig and keep it beside the ZIP.",
            archive(&version)
        )
    })?;
    let bytes = read_limited(path, MAX_ZIP)?;
    Ok(Download {
        version,
        bytes,
        sig,
    })
}
