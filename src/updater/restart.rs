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
// RC22, RC23 and 1.0.0 synchronously wait for the replacement on the
// WebView2 thread. New installers keep dispatching messages. Associate
// the capability with this exact launch so it cannot leak to a later one.
const RESPONSIVE: &str = "VELODRAFT_RESTART_RESPONSIVE";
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
pub fn loaded(boot: &serde_json::Value, reopen: Option<&Path>) -> bool {
    boot.is_object()
        && boot["error"].is_null()
        && reopen.is_none_or(|path| {
            boot["launch"]["doc"].is_object()
                && boot["launch"]["path"]
                    .as_str()
                    .is_some_and(|file| !file.is_empty() && Path::new(file) == path)
        })
}

pub fn acknowledge(path: &Path) -> bool {
    File::create_new(path).is_ok()
}

pub fn legacy_parent() -> bool {
    let token = env::var_os(TICKET);
    token.is_some() && env::var_os(RESPONSIVE) != token
}

pub fn open(exe: &Path, reopen: Option<&Path>, version: &str) -> Result<()> {
    let mut cmd = Command::new(exe);
    cmd.current_dir(exe.parent().ok_or(FAILED)?);
    if let Some(file) = reopen {
        cmd.arg(file);
    }
    start(&mut cmd, version)?;
    Ok(())
}

// The legacy editor owns the normal WebView profile and blocks while
// installing. Once a complete, working editor has acknowledged it, the
// installer removes its ticket and leaves the profile free to use again.
// Keep the working editor alive until the persistent one is also ready.
pub fn resume(signal: &Path, reopen: Option<&Path>) -> Result<()> {
    let since = Instant::now();
    while signal.exists() && since.elapsed() < Duration::from_secs(3) {
        std::thread::sleep(Duration::from_millis(50));
    }
    let exe = env::current_exe().map_err(|e| e.to_string())?;
    open(&exe, reopen, CURRENT)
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
        .env(RESPONSIVE, token)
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
            return Err("The new editor took too long to open. Save your work and close other Velodraft windows before retrying.".into());
        }
        std::thread::sleep(Duration::from_millis(80));
    }
}
