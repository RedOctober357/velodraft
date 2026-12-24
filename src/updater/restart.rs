//! A freshly installed editor starts hidden. Keep the old editor open
//! until the new WebView has loaded a design and reported its own version.
use super::{CURRENT, Result, package};
use std::{
    env,
    fs::File,
    path::{Path, PathBuf},
    process::{Child, Command},
    time::{Duration, Instant},
};

const TICKET: &str = "VELODRAFT_RESTART_TOKEN";
const PREFIX: &str = "Velodraft-restart-";
const FAILED: &str = "The new editor could not open. Restart canceled.";

fn marker(directory: &Path, pid: u32, version: &str) -> PathBuf {
    directory.join(format!("ready-{pid}-{version}"))
}

// Only an alphanumeric suffix crosses the process boundary. The location,
// PID, filename and version all come from the app itself.
pub fn pending() -> Option<PathBuf> {
    if !env::args_os().any(|arg| arg == "--after-update") {
        return None;
    }
    let token = env::var(TICKET).ok()?;
    if token.len() != 20 || !token.bytes().all(|b| b.is_ascii_alphanumeric()) {
        return None;
    }
    let directory = env::temp_dir().join(format!("{PREFIX}{token}"));
    package::require_dir(&directory).ok()?;
    Some(marker(&directory, std::process::id(), CURRENT))
}
pub fn acknowledge(path: &Path) -> bool {
    File::create_new(path).is_ok()
}

pub(super) fn start(cmd: &mut Command, version: &str) -> Result<Child> {
    let ticket = tempfile::Builder::new()
        .prefix(PREFIX)
        .rand_bytes(20)
        .tempdir()
        .map_err(|e| format!("Cannot prepare a restart. {e}"))?;
    let token = ticket
        .path()
        .file_name()
        .and_then(|n| n.to_str())
        .and_then(|name| name.strip_prefix(PREFIX))
        .ok_or(FAILED)?;
    let mut child = cmd
        .arg("--after-update")
        .env(TICKET, token)
        .spawn()
        .map_err(|e| format!("Could not restart Velodraft. {e}"))?;
    let signal = marker(ticket.path(), child.id(), version);
    let started = Instant::now();
    loop {
        if signal.is_file() {
            return Ok(child);
        }
        if child.try_wait().map_err(|e| e.to_string())?.is_some() {
            if signal.is_file() {
                return Ok(child);
            }
            return Err(FAILED.into());
        }
        if started.elapsed() > Duration::from_secs(55) {
            if signal.is_file() {
                return Ok(child);
            }
            // Only the just-created, still-hidden replacement can time out.
            let _ = child.kill();
            let _ = child.wait();
            return Err("The new editor did not finish starting in time.".into());
        }
        std::thread::sleep(Duration::from_millis(80));
    }
}
