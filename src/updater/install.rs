//! Keep app data completely outside the update transaction. The working
//! directory is unique to this update on the same volume as the application.
//! The permanent backup is a verified, runnable copy of the old package.
use super::{
    Progress, Result, feed,
    package::{self, Entry, Files, INDEX},
};
use std::{
    fs::{self, File},
    io::Write,
    path::{Path, PathBuf},
    process::Command,
    time::{Duration, Instant},
};

pub struct Prepared {
    pub stage: PathBuf,
    pub current: Files,
    pub incoming: Files,
    pub target: String,
    pub changed: Vec<String>,
}

// Only remove verified copies that we created. Do not recursively clean
// the installation, its asset folders, or even a staging folder.
fn discard(root: &Path, files: &Files) {
    if package::require_dir(root).is_err() {
        return;
    }
    for entry in files.values() {
        if let Ok(p) = package::unchanged(root, entry) {
            let _ = fs::remove_file(p);
        }
    }
    for dir in ["Example designs", "Samples"] {
        let sub = root.join(dir);
        if package::require_dir(&sub).is_ok() {
            let _ = fs::remove_dir(sub);
        }
    }
    let _ = fs::remove_dir(root);
}
impl Drop for Prepared {
    fn drop(&mut self) {
        discard(&self.stage, &self.incoming);
    }
}

// Windows can rename a running image but may refuse deletion until the
// final app or MCP process exits. Keep such images beside the verified
// backup instead of leaving executable copies in the app folder. Only
// move known, still-matching files, never a directory or a user file.
fn finish_old(old: &Path, backup: &Path, files: &Files) {
    discard(old, files);
    if package::require_dir(old).is_err() || package::require_dir(backup).is_err() {
        return;
    }
    for name in ["Velodraft.exe", "velodraft-mcp.exe"] {
        let Some(entry) = files.get(name) else {
            continue;
        };
        if let Ok(source) = package::unchanged(old, entry) {
            // A different volume may prevent an atomic move. Leave
            // the locked image in its original rollback directory then.
            let _ = transfer(&source, &backup.join(format!("{name}.previous")));
        }
    }
    let _ = fs::remove_dir(old);
}

pub fn changes(root: &Path, current: &Files, incoming: &Files) -> Result<Vec<String>> {
    package::audit(root, current)?;
    let mut changed = vec![];
    for (name, entry) in incoming {
        let p = package::checked(root, name)?;
        if current.get(name) == Some(entry) {
            continue;
        }
        if !current.contains_key(name) && p.try_exists().map_err(|e| e.to_string())? {
            return Err(format!(
                "A file named {name} already exists and is not part of this version. Keep it safe. Rename it yourself or use a separate installation folder."
            ));
        }
        changed.push(name.clone());
    }
    // Existing files retired from the package simply stay in place.
    // Switch the entry point last to minimize the restart window.
    changed.sort_by_key(|n| match n.as_str() {
        "Velodraft.exe" => 3,
        INDEX => 2,
        "velodraft-mcp.exe" => 1,
        _ => 0,
    });
    Ok(changed)
}
pub fn prepare(
    root: &Path,
    version: &str,
    download: feed::Download,
    key: &[u8],
    progress: &Progress,
) -> Result<Prepared> {
    if !feed::newer(version, &download.version) {
        return Err("Only a newer signed release can be installed.".into());
    }
    progress.phase("verifying");
    progress.continue_work()?;
    let current = package::installed(root, version, key)?;
    let stage = tempfile::Builder::new()
        .prefix(".Velodraft-stage-")
        .tempdir_in(root)
        .map_err(|e| {
            format!("Cannot stage an update here. Extract the app into a writable folder. {e}")
        })?;
    // The unique staging directory is empty and contains only newly
    // extracted, signed entries during unpack. Nothing is live yet.
    let incoming = package::unpack(
        &download.bytes,
        &download.sig,
        key,
        &download.version,
        stage.path(),
        progress,
    )?;
    let mut plan = Prepared {
        stage: stage.keep(),
        current,
        incoming,
        target: download.version,
        changed: vec![],
    };
    plan.changed = changes(root, &plan.current, &plan.incoming)?;
    progress.continue_work()?;
    Ok(plan)
}

pub fn self_test(plan: &Prepared, progress: &Progress) -> Result<()> {
    progress.phase("testing");
    progress.continue_work()?;
    let data = tempfile::Builder::new()
        .prefix("Velodraft-check-")
        .tempdir()
        .map_err(|e| e.to_string())?;
    let exe = package::unchanged(&plan.stage, &plan.incoming["Velodraft.exe"])?;
    let mut cmd = Command::new(exe);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd
        .current_dir(&plan.stage)
        .arg("--self-test")
        .env("VELODRAFT_DATA_DIR", data.path())
        .spawn()
        .map_err(|e| format!("Could not test the downloaded app. Nothing was installed. {e}"))?;
    let started = Instant::now();
    loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            if status.success() {
                break;
            }
            return Err("The new app did not start successfully. Nothing was installed.".into());
        }
        if started.elapsed() > Duration::from_secs(100) || progress.continue_work().is_err() {
            // Only our hidden, isolated test child can be stopped.
            let _ = child.kill();
            let _ = child.wait();
            progress.continue_work()?;
            return Err("The new app took too long to start. Nothing was installed.".into());
        }
        std::thread::sleep(Duration::from_millis(160));
    }
    let result = velodraft::storage::read_json(&data.path().join("self-test.json")).ok();
    if !result.is_some_and(|r| r["result"] == "ready" && r["data"]["version"] == plan.target) {
        return Err(
            "The downloaded app did not pass its startup test. Your existing app is unchanged."
                .into(),
        );
    }
    Ok(())
}

pub fn backup_root() -> PathBuf {
    velodraft::storage::data_dir().join("App backups")
}
fn make_backup(root: &Path, dest: &Path, current: &Files, version: &str) -> Result<PathBuf> {
    package::create_dir(dest)?;
    let out = dest.join(format!(
        "Velodraft-{version}-{}",
        velodraft::storage::unique()
    ));
    fs::create_dir(&out).map_err(|e| format!("Cannot create the app backup. {e}"))?;
    package::prepare_dirs(&out)?;
    for entry in current.values() {
        let source = package::unchanged(root, entry)?;
        let path = package::checked(&out, &entry.path)?;
        let save = || -> std::io::Result<()> {
            let mut input = File::open(source)?;
            let mut file = File::create_new(&path)?;
            std::io::copy(&mut input, &mut file)?;
            file.flush()?;
            file.sync_all()
        };
        save().map_err(|e| format!("Could not back up {}. {e}", entry.path))?;
        package::unchanged(&out, entry)?;
    }
    Ok(out)
}

// MoveFileEx without REPLACE_EXISTING never clobbers a last-second
// collision. Both paths are in the same installation tree.
#[cfg(windows)]
fn transfer(from: &Path, to: &Path) -> std::io::Result<()> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::{MOVEFILE_WRITE_THROUGH, MoveFileExW};
    let source: Vec<u16> = from.as_os_str().encode_wide().chain([0]).collect();
    let target: Vec<u16> = to.as_os_str().encode_wide().chain([0]).collect();
    // SAFETY: both nul-terminated buffers live through the synchronous call.
    if unsafe { MoveFileExW(source.as_ptr(), target.as_ptr(), MOVEFILE_WRITE_THROUGH) } == 0 {
        return Err(std::io::Error::last_os_error());
    }
    Ok(())
}
#[cfg(not(windows))]
fn transfer(from: &Path, to: &Path) -> std::io::Result<()> {
    fs::hard_link(from, to)?;
    fs::remove_file(from)
}
fn relocate(from: &Path, to: &Path, entry: &Entry) -> Result<()> {
    let source = package::unchanged(from, entry)?;
    let destination = package::checked(to, &entry.path)?;
    transfer(&source,&destination).map_err(|e|format!("Could not move {}. Close other copies, PDFs and tools using the app folder, then retry. {e}",entry.path))
}

pub fn apply<F>(
    plan: &Prepared,
    root: &Path,
    backups: &Path,
    version: &str,
    restart: F,
) -> Result<PathBuf>
where
    F: FnOnce(&Path) -> Result<()>,
{
    apply_with(plan, root, backups, version, restart, |_| Ok(()))
}
pub(super) fn apply_with<F, H>(
    plan: &Prepared,
    root: &Path,
    backups: &Path,
    version: &str,
    restart: F,
    mut before_place: H,
) -> Result<PathBuf>
where
    F: FnOnce(&Path) -> Result<()>,
    H: FnMut(&str) -> Result<()>,
{
    if !feed::newer(version, &plan.target) {
        return Err("The download is not newer than this app.".into());
    }
    // Lock the actual installation, independent of which window is active.
    // A separate lock file avoids locking the bytes we need to verify/copy.
    package::create_dir(backups)?;
    let lock_name = package::sha(root.as_os_str().to_string_lossy().to_lowercase().as_bytes());
    let permit = File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .read(true)
        .open(backups.join(format!("install-{lock_name}.lock")))
        .map_err(|e| e.to_string())?;
    permit
        .try_lock()
        .map_err(|_| "Another window is installing an update. Wait for it to finish.")?;
    if changes(root, &plan.current, &plan.incoming)? != plan.changed {
        return Err("The installation has changed. Check for updates again.".into());
    }
    package::audit(&plan.stage, &plan.incoming)?;
    let backup = make_backup(root, backups, &plan.current, version)?;
    let old = tempfile::Builder::new()
        .prefix(".Velodraft-old-")
        .tempdir_in(root)
        .map_err(|e| e.to_string())?
        .keep();
    package::prepare_dirs(&old)?;
    let mut removed = Vec::new();
    let mut placed = Vec::new();
    let install = (|| -> Result<()> {
        for name in &plan.changed {
            if let Some(entry) = plan.current.get(name) {
                relocate(root, &old, entry)?;
                removed.push(name);
                package::unchanged(&old, entry)?;
            }
            before_place(name)?;
            relocate(&plan.stage, root, &plan.incoming[name])?;
            placed.push(name);
        }
        package::audit(root, &plan.incoming)?;
        restart(&root.join("Velodraft.exe"))
    })();
    if let Err(message) = install {
        let mut restored = true;
        for name in placed.into_iter().rev() {
            if relocate(root, &plan.stage, &plan.incoming[name]).is_err() {
                restored = false;
            }
        }
        for name in removed.into_iter().rev() {
            if relocate(&old, root, &plan.current[name]).is_err() {
                restored = false;
            }
        }
        if !restored || package::audit(root, &plan.current).is_err() {
            return Err(format!(
                "{message} Automatic restoration could not finish. The verified previous copy is in {}.",
                backup.display()
            ));
        }
        discard(&old, &plan.current);
        return Err(format!("{message} The previous app was restored."));
    }
    finish_old(&old, &backup, &plan.current);
    Ok(backup)
}
