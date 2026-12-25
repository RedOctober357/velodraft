//! Windows update checks and user-confirmed installs. Only native code can choose the release,
//! installation directory, signing key or relaunch executable.
mod feed;
mod install;
mod package;
pub(crate) mod restart;
#[cfg(test)]
mod tests;

use serde_json::{Value, json};
use std::{
    path::{Path, PathBuf},
    process::Command,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicU64, Ordering},
        mpsc,
    },
};

type Result<T> = std::result::Result<T, String>;
const CURRENT: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone, Default)]
struct Progress {
    bytes: Arc<AtomicU64>,
    canceled: Arc<AtomicBool>,
    state: Arc<Mutex<&'static str>>,
}
impl Progress {
    fn phase(&self, state: &'static str) {
        *self.state.lock().unwrap() = state;
    }
    fn received(&self, n: u64) {
        self.bytes.store(n, Ordering::Relaxed)
    }
    fn continue_work(&self) -> Result<()> {
        if self.canceled.load(Ordering::Relaxed) {
            Err(feed::CANCELED.into())
        } else {
            Ok(())
        }
    }
}
enum Complete {
    Checked(Option<feed::Offer>),
    Ready(install::Prepared),
}
type Worker = mpsc::Receiver<Result<Complete>>;
#[derive(Default)]
pub struct Updates {
    activity: Option<Worker>,
    progress: Progress,
    offer: Option<feed::Offer>,
    plan: Option<install::Prepared>,
    message: Option<String>,
    checked: bool,
}
fn root() -> Result<PathBuf> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    if !exe
        .file_name()
        .is_some_and(|f| f.eq_ignore_ascii_case("Velodraft.exe"))
    {
        return Err("Use the original Velodraft.exe filename to install an update.".into());
    }
    let dir = exe.parent().ok_or("Open the extracted Velodraft folder.")?;
    package::require_dir(dir)?;
    Ok(dir.to_path_buf())
}
fn prepare(download: feed::Download, p: &Progress) -> Result<Complete> {
    let next = install::prepare(&root()?, CURRENT, download, &package::public_key(), p)?;
    install::self_test(&next, p)?;
    p.continue_work()?;
    Ok(Complete::Ready(next))
}
impl Updates {
    pub fn running(&self) -> bool {
        self.activity.is_some()
    }
    fn start(
        &mut self,
        state: &'static str,
        work: impl FnOnce(&Progress) -> Result<Complete> + Send + 'static,
    ) -> Result<Value> {
        if self.running() {
            return Err("An update check is already running.".into());
        }
        self.plan = None;
        self.checked = false;
        self.message = None;
        self.progress = Progress::default();
        self.progress.phase(state);
        let monitor = self.progress.clone();
        let (tx, rx) = mpsc::channel();
        std::thread::Builder::new()
            .name("velodraft-update".into())
            .spawn(move || {
                let _ = tx.send(work(&monitor));
            })
            .map_err(|e| e.to_string())?;
        self.activity = Some(rx);
        Ok(self.status())
    }
    pub fn check(&mut self) -> Result<Value> {
        if self.running() {
            return Ok(self.status());
        }
        self.offer = None;
        self.start("checking", |p| {
            Ok(Complete::Checked(feed::check(CURRENT, p)?))
        })
    }
    pub fn download(&mut self) -> Result<Value> {
        let offer = self
            .offer
            .clone()
            .ok_or("Check for a newer release first.")?;
        self.start("downloading", move |p| {
            prepare(feed::download(&offer, p)?, p)
        })
    }
    pub fn local(&mut self, file: PathBuf) -> Result<Value> {
        if self.running() {
            return Ok(self.status());
        }
        self.offer = None;
        self.start("verifying", move |p| {
            prepare(feed::from_disk(&file, CURRENT)?, p)
        })
    }
    pub fn cancel(&mut self) -> Value {
        self.progress.canceled.store(true, Ordering::Relaxed);
        self.plan = None;
        self.offer = None;
        self.checked = false;
        self.message = None;
        self.status()
    }
    pub fn shutdown(&mut self) {
        self.progress.canceled.store(true, Ordering::Relaxed);
        self.plan = None;
        // An early exit during a network request has no files to tidy.
        // Allow an active extractor or isolated startup test to release
        // its private working directory before the event loop exits.
        if let Some(rx) = self.activity.take() {
            let phase = *self.progress.state.lock().unwrap();
            if matches!(phase, "verifying" | "testing") {
                let _ = rx.recv_timeout(std::time::Duration::from_secs(3));
            }
        }
    }
    pub fn status(&mut self) -> Value {
        if let Some(rx) = &self.activity {
            let event = match rx.try_recv() {
                Ok(value) => Some(value),
                Err(mpsc::TryRecvError::Empty) => None,
                Err(mpsc::TryRecvError::Disconnected) => {
                    Some(Err("Update check interrupted. Try again.".into()))
                }
            };
            if let Some(result) = event {
                self.activity = None;
                if self.progress.continue_work().is_ok() {
                    match result {
                        Ok(Complete::Checked(offer)) => {
                            self.offer = offer;
                            self.checked = true
                        }
                        Ok(Complete::Ready(plan)) => self.plan = Some(plan),
                        Err(error) => self.message = Some(error),
                    }
                }
            }
        }
        let version = self
            .plan
            .as_ref()
            .map(|p| &p.target)
            .or_else(|| self.offer.as_ref().map(|o| &o.version));
        let state = if self.running() {
            if self.progress.continue_work().is_err() {
                "canceling"
            } else {
                *self.progress.state.lock().unwrap()
            }
        } else if self.message.is_some() {
            "error"
        } else if self.plan.is_some() {
            "ready"
        } else if self.offer.is_some() {
            "available"
        } else if self.checked {
            "current"
        } else {
            "idle"
        };
        json!({"state":state,"message":self.message,"version":version,
            "changes":self.offer.as_ref().map(|o| &o.changes),
            "size":self.offer.as_ref().map(|o|o.bytes),"bytes":self.progress.bytes.load(Ordering::Relaxed),
            "files":self.plan.as_ref().map(|p|p.changed.len()),
            "backup":install::backup_root(),"channel":if feed::version(CURRENT).is_some_and(|v|v.pre.is_empty()){"Stable"}else{"Preview and stable"}})
    }
    pub fn install(&mut self, requested: &str, reopen: Option<&Path>) -> Result<()> {
        let root = root()?;
        let next = self
            .plan
            .as_ref()
            .filter(|p| p.target == requested)
            .ok_or("Verify the update first.")?;
        let result = install::apply(next, &root, &install::backup_root(), CURRENT, |exe| {
            let mut cmd = Command::new(exe);
            cmd.current_dir(&root);
            if let Some(file) = reopen {
                cmd.arg(file);
            }
            restart::start(&mut cmd, requested)?;
            Ok(())
        });
        self.plan = None;
        if let Err(error) = result {
            self.message = Some(error.clone());
            return Err(error);
        }
        Ok(())
    }
    pub fn backups(&self) -> Result<()> {
        let path = install::backup_root();
        package::create_dir(&path)?;
        Command::new("explorer.exe")
            .arg(path)
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
}
