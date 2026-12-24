//! The same public key authenticates a release ZIP before parsing and
//! the installed inventory before deciding which files we are allowed to touch.
use super::{Progress, Result};
use base64::{Engine, engine::general_purpose::STANDARD};
use ring::{digest, signature};
use serde::Deserialize;
use std::{
    collections::{BTreeMap, HashSet},
    fs::{self, File},
    io::{Cursor, Read, Write},
    path::{Path, PathBuf},
};

pub const INDEX: &str = "Velodraft.update.json";
pub const MAX_ZIP: u64 = 192 * 1024 * 1024;
const MAX_INDEX: u64 = 512 * 1024;
const MAX_FILE: u64 = 160 * 1024 * 1024;
const MAX_TOTAL: u64 = 512 * 1024 * 1024;
const PIN: &str = include_str!("../../packaging/update-public-key.txt");
pub(super) const TOP: [&str; 8] = [
    "Velodraft.exe",
    "velodraft-mcp.exe",
    "occt-wasm.wasm",
    "Changelog.txt",
    "Connect your AI.txt",
    "START HERE.txt",
    "Third-party notices.txt",
    "Quick start.pdf",
];
const INVALID: &str = "The Velodraft package inventory is invalid. Extract a fresh official ZIP to a separate folder.";
const WRONG: &str = "The update signature did not match this publisher. Nothing was installed.";
const BAD_ARCHIVE: &str = "This Windows update is incomplete or damaged. Download it again.";

pub fn public_key() -> Vec<u8> {
    STANDARD.decode(PIN.trim()).expect("valid release key")
}
pub fn sha(data: &[u8]) -> String {
    hex(digest::digest(&digest::SHA256, data).as_ref())
}
fn hex(bytes: &[u8]) -> String {
    use std::fmt::Write;
    bytes.iter().fold(String::with_capacity(64), |mut s, b| {
        write!(s, "{b:02x}").unwrap();
        s
    })
}
pub fn verify(key: &[u8], message: &[u8], sig: &[u8]) -> Result<()> {
    signature::UnparsedPublicKey::new(&signature::ECDSA_P256_SHA256_FIXED, key)
        .verify(message, sig)
        .map_err(|_| WRONG.to_string())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope {
    payload: String,
    signature: String,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    format: String,
    version: String,
    files: Vec<Entry>,
}
#[derive(Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Entry {
    pub path: String,
    pub size: u64,
    pub sha256: String,
}
pub type Files = BTreeMap<String, Entry>;

// There is no arbitrary path in the API. Root files and the two asset
// directories are the only possible destinations, even for signed inputs.
fn allowed(path: &str) -> bool {
    if TOP.contains(&path) {
        return true;
    }
    let Some((dir, name)) = path.split_once('/') else {
        return false;
    };
    if name.len() > 138
        || name.starts_with(' ')
        || name.contains("..")
        || !name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b" ._-()".contains(&b))
        || velodraft::storage::ensure_name(name).is_err()
    {
        return false;
    }
    let Some((_, ext)) = name.rsplit_once('.') else {
        return false;
    };
    match dir {
        "Example designs" => ext == "velo",
        "Samples" => matches!(
            ext,
            "pdf" | "csv" | "step" | "dxf" | "zip" | "svg" | "stl" | "txt"
        ),
        _ => false,
    }
}
fn inventory(data: &[u8], version: &str, key: &[u8]) -> Result<Files> {
    if data.len() as u64 > MAX_INDEX {
        return Err(INVALID.into());
    }
    let wrapper: Envelope = serde_json::from_slice(data).map_err(|_| INVALID)?;
    let body = STANDARD.decode(wrapper.payload).map_err(|_| INVALID)?;
    let sig = STANDARD.decode(wrapper.signature).map_err(|_| INVALID)?;
    verify(key, &body, &sig)?;
    let list: Manifest = serde_json::from_slice(&body).map_err(|_| INVALID)?;
    if list.format != "velodraft.windows-x64.v1"
        || list.version != version
        || list.files.len() > 1024
    {
        return Err(INVALID.into());
    }
    let mut names = HashSet::new();
    let mut files = Files::new();
    let mut total = 0;
    for entry in list.files {
        if !allowed(&entry.path)
            || entry.size == 0
            || entry.size > MAX_FILE
            || entry.sha256.len() != 64
            || !entry.sha256.bytes().all(|b| b.is_ascii_hexdigit())
            || !names.insert(entry.path.to_ascii_lowercase())
        {
            return Err(INVALID.into());
        }
        total += entry.size;
        if total > MAX_TOTAL {
            return Err(INVALID.into());
        }
        files.insert(entry.path.clone(), entry);
    }
    if !TOP.iter().all(|n| files.contains_key(*n)) {
        return Err(INVALID.into());
    }
    files.insert(
        INDEX.into(),
        Entry {
            path: INDEX.into(),
            size: data.len() as u64,
            sha256: sha(data),
        },
    );
    Ok(files)
}

pub fn plain(meta: &fs::Metadata) -> bool {
    if meta.is_symlink() {
        return false;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return false;
        }
    }
    true
}
pub fn require_dir(path: &Path) -> Result<()> {
    if !path
        .symlink_metadata()
        .is_ok_and(|m| m.is_dir() && plain(&m))
    {
        return Err(format!(
            "Use a regular local folder without links or junctions. Check {}.",
            path.file_name().unwrap_or_default().to_string_lossy()
        ));
    }
    Ok(())
}
pub fn create_dir(path: &Path) -> Result<()> {
    match fs::create_dir(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => require_dir(path),
        Err(e) => Err(format!("Cannot prepare the update folder. {e}")),
    }
}
pub fn prepare_dirs(path: &Path) -> Result<()> {
    require_dir(path)?;
    for sub in ["Samples", "Example designs"] {
        create_dir(&path.join(sub))?
    }
    Ok(())
}
pub fn checked(root: &Path, name: &str) -> Result<PathBuf> {
    if name != INDEX && !allowed(name) {
        return Err(INVALID.into());
    }
    require_dir(root)?;
    let path = root.join(name);
    if let Some((dir, _)) = name.split_once('/') {
        require_dir(&root.join(dir))?
    }
    match path.symlink_metadata() {
        Ok(m) if m.is_file() && plain(&m) => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        _ => {
            return Err(format!(
                "Check {name}. The updater skips links, folders and unavailable files."
            ));
        }
    }
    Ok(path)
}
pub fn read_limited(path: &Path, limit: u64) -> Result<Vec<u8>> {
    let meta = path
        .symlink_metadata()
        .map_err(|_| "A required file is missing. Keep the entire release folder together.")?;
    if !meta.is_file() || !plain(&meta) || meta.len() == 0 || meta.len() > limit {
        return Err(BAD_ARCHIVE.into());
    }
    let mut buf = Vec::with_capacity(meta.len() as usize);
    File::open(path)
        .and_then(|f| f.take(limit + 1).read_to_end(&mut buf))
        .map_err(|_| BAD_ARCHIVE)?;
    if buf.len() as u64 != meta.len() {
        return Err(BAD_ARCHIVE.into());
    }
    Ok(buf)
}
pub fn installed(root: &Path, version: &str, key: &[u8]) -> Result<Files> {
    let path = checked(root, INDEX)?;
    let data=read_limited(&path,MAX_INDEX).map_err(|_|"The signed app inventory is missing. Extract a fresh release to a separate folder. Your designs and settings stay where they are.")?;
    inventory(&data, version, key)
}
pub fn matches(path: &Path, entry: &Entry) -> bool {
    if !path
        .symlink_metadata()
        .is_ok_and(|m| m.is_file() && plain(&m) && m.len() == entry.size)
    {
        return false;
    }
    let Ok(f) = File::open(path) else {
        return false;
    };
    let mut file = f.take(entry.size + 1);
    let mut hash = digest::Context::new(&digest::SHA256);
    let mut block = [0u8; 65536];
    let mut count = 0;
    loop {
        let Ok(n) = file.read(&mut block) else {
            return false;
        };
        if n == 0 {
            break;
        }
        count += n as u64;
        hash.update(&block[..n]);
    }
    count == entry.size && hex(hash.finish().as_ref()) == entry.sha256
}
pub fn unchanged(root: &Path, entry: &Entry) -> Result<PathBuf> {
    let path = checked(root, &entry.path)?;
    if !matches(&path, entry) {
        return Err(format!(
            "{} is missing, in use or different from the shipped file. Close it and try again. Keep any edits and install in a separate folder if needed.",
            entry.path
        ));
    }
    Ok(path)
}
pub fn audit(root: &Path, files: &Files) -> Result<()> {
    for entry in files.values() {
        unchanged(root, entry)?;
    }
    Ok(())
}

// Authentication happens before the ZIP reader is constructed. Never
// extract into the installation itself or use an archive-supplied path.
pub fn unpack(
    bytes: &[u8],
    sig: &[u8],
    key: &[u8],
    version: &str,
    stage: &Path,
    progress: &Progress,
) -> Result<Files> {
    if bytes.len() as u64 > MAX_ZIP {
        return Err(BAD_ARCHIVE.into());
    }
    verify(key, bytes, sig)?;
    let mut z = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|_| BAD_ARCHIVE)?;
    if z.len() > 1025 || z.has_overlapping_entries().map_err(|_| BAD_ARCHIVE)? {
        return Err(BAD_ARCHIVE.into());
    }
    let mut data = Vec::new();
    let index = format!("Velodraft/{INDEX}");
    z.by_name(&index)
        .map_err(|_| INVALID)?
        .take(MAX_INDEX + 1)
        .read_to_end(&mut data)
        .map_err(|_| INVALID)?;
    let files = inventory(&data, version, key)?;
    if files.len() != z.len() {
        return Err(BAD_ARCHIVE.into());
    }
    prepare_dirs(stage)?;
    let mut seen = HashSet::new();
    for i in 0..z.len() {
        progress.continue_work()?;
        let mut f = z.by_index(i).map_err(|_| BAD_ARCHIVE)?;
        let item = f.name().map_err(|_| BAD_ARCHIVE)?;
        let name = item.strip_prefix("Velodraft/").ok_or(BAD_ARCHIVE)?;
        let entry = files.get(name).ok_or(BAD_ARCHIVE)?;
        if !f.is_file()
            || f.is_symlink()
            || item.as_bytes() != f.name_raw()
            || f.size() != entry.size
            || !seen.insert(entry.path.as_str())
        {
            return Err(BAD_ARCHIVE.into());
        }
        let dest = checked(stage, &entry.path)?;
        let mut out =
            File::create_new(&dest).map_err(|e| format!("Cannot stage {}. {e}", entry.path))?;
        let n =
            std::io::copy(&mut (&mut f).take(entry.size + 1), &mut out).map_err(|_| BAD_ARCHIVE)?;
        out.flush()
            .and_then(|_| out.sync_all())
            .map_err(|e| e.to_string())?;
        drop(out);
        if n != entry.size || !matches(&dest, entry) {
            return Err(BAD_ARCHIVE.into());
        }
    }
    Ok(files)
}
