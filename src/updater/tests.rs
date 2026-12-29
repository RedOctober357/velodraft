//! Only synthetic packages, disposable keys and isolated directories in unit tests.
//! The explicit release tests use a public, already signed archive and a temporary app.
use super::*;
use base64::{Engine, engine::general_purpose::STANDARD};
use package::{INDEX, TOP};
use ring::{
    rand::SystemRandom,
    signature::{ECDSA_P256_SHA256_FIXED_SIGNING, EcdsaKeyPair, KeyPair},
};
use std::{
    collections::BTreeMap,
    fs,
    io::{Cursor, Write},
    path::Path,
    time::Duration,
};
use tempfile::{TempDir, tempdir};

const OLD: &str = "1.0.0-rc.9";
const NEW: &str = "1.0.0-rc.10";
const PERSONAL: [&str; 5] = [
    "Workshop.velo",
    "settings.json",
    "Samples/My coupon.pdf",
    "Example designs/Client.velo",
    "Old frame.bcad",
];
const EXAMPLE: &str = "Example designs/Pine Ridge 29.velo";
const ADDED: &str = "Samples/New sheet.pdf";
const RETIRED: &str = "Samples/Previous.pdf";

struct Publisher(EcdsaKeyPair);
type Payload = BTreeMap<String, Vec<u8>>;
impl Publisher {
    fn new() -> Self {
        let rng = SystemRandom::new();
        let data = EcdsaKeyPair::generate_pkcs8(&ECDSA_P256_SHA256_FIXED_SIGNING, &rng).unwrap();
        Self(
            EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_FIXED_SIGNING, data.as_ref(), &rng)
                .unwrap(),
        )
    }
    fn key(&self) -> &[u8] {
        self.0.public_key().as_ref()
    }
    fn sign(&self, data: &[u8]) -> Vec<u8> {
        self.0
            .sign(&SystemRandom::new(), data)
            .unwrap()
            .as_ref()
            .to_vec()
    }
    fn inventory(&self, version: &str, items: &mut Payload) {
        let files: Vec<_> = items
            .iter()
            .filter(|(name, _)| name.as_str() != INDEX)
            .map(|(path, data)| {
                json!({
                    "path":path,"size":data.len(),"sha256":package::sha(data)
                })
            })
            .collect();
        let body = json!({"format":"velodraft.windows-x64.v1","version":version,"files":files})
            .to_string();
        let envelope = json!({"payload":STANDARD.encode(&body),"signature":STANDARD.encode(self.sign(body.as_bytes()))});
        items.insert(INDEX.into(), envelope.to_string().into_bytes());
    }
    fn files(&self, version: &str) -> Payload {
        let mut out = Payload::new();
        for path in TOP
            .into_iter()
            .chain([EXAMPLE, if version == OLD { RETIRED } else { ADDED }])
        {
            let value = if path == "START HERE.txt" {
                "Unchanged".to_owned()
            } else {
                format!("{version} {path}")
            };
            out.insert(path.into(), value.into_bytes());
        }
        self.inventory(version, &mut out);
        out
    }
    fn download(&self, version: &str, files: &Payload) -> feed::Download {
        let mut z = zip::ZipWriter::new(Cursor::new(Vec::<u8>::new()));
        for (path, data) in files {
            z.start_file(
                format!("Velodraft/{path}"),
                zip::write::SimpleFileOptions::default()
                    .compression_method(zip::CompressionMethod::Deflated),
            )
            .unwrap();
            z.write_all(data).unwrap();
        }
        let bytes = z.finish().unwrap().into_inner();
        feed::Download {
            version: version.into(),
            sig: self.sign(&bytes),
            bytes,
        }
    }
    fn write_install(&self, root: &Path) {
        package::prepare_dirs(root).unwrap();
        for (path, data) in self.files(OLD) {
            fs::write(root.join(path), data).unwrap()
        }
        for path in PERSONAL {
            fs::write(root.join(path), format!("my {path}")).unwrap();
        }
    }
}
struct Fixture {
    _tmp: TempDir,
    root: PathBuf,
    backups: PathBuf,
    key: Publisher,
}
impl Fixture {
    fn new() -> Self {
        let tmp = tempdir().unwrap();
        let root = tmp.path().join("User’s Vélo app");
        let backups = tmp.path().join("App backups");
        fs::create_dir(&root).unwrap();
        let key = Publisher::new();
        key.write_install(&root);
        Self {
            _tmp: tmp,
            root,
            backups,
            key,
        }
    }
    fn prepare(&self) -> Result<install::Prepared> {
        install::prepare(
            &self.root,
            OLD,
            self.key.download(NEW, &self.key.files(NEW)),
            self.key.key(),
            &Progress::default(),
        )
    }
    fn personal(&self) {
        for p in PERSONAL {
            assert_eq!(
                fs::read_to_string(self.root.join(p)).unwrap(),
                format!("my {p}")
            );
        }
    }
    fn verify(&self, path: &Path, version: &str) {
        let files = package::installed(path, version, self.key.key()).unwrap();
        package::audit(path, &files).unwrap();
    }
}

#[test]
fn offers_use_numeric_releases_and_require_a_signed_windows_asset() {
    let release = |v: &str| {
        json!({"tag_name":format!("v{v}"),"draft":false,"prerelease":v.contains("-rc."),"assets":[
            {"name":feed::archive(v),"state":"uploaded","size":123,"digest":format!("sha256:{}","ab".repeat(32))},
            {"name":format!("{}.sig",feed::archive(v)),"state":"uploaded","size":64}
        ]})
    };
    let select = |data: Value, current: &str| feed::latest(data.to_string().as_bytes(), current);
    let mut draft = release("5.0.0");
    draft["draft"] = true.into();
    let feed = json!([release(NEW), release(OLD), draft, release("1.0.0-rc.4")]);
    assert_eq!(select(feed.clone(), OLD).unwrap().unwrap().version, NEW);
    assert!(select(feed.clone(), NEW).unwrap().is_none());
    let stable = json!([release("1.2.0-rc.6"), release("1.0.0"), release("1.1.0")]);
    assert_eq!(
        select(stable.clone(), "1.0.0").unwrap().unwrap().version,
        "1.1.0"
    );
    assert!(select(stable.clone(), "1.1.0").unwrap().is_none());
    assert_eq!(select(stable, OLD).unwrap().unwrap().version, "1.2.0-rc.6");
    assert!(feed::newer(NEW, "1.0.0"));
    let mut public = release("1.0.1");
    public["body"] = json!(
        "An intro.\r\n## What’s new in 1.0.1\r\n- **Stems** from [local presets](https://example.org/profile).\r\n* Fix `reach`\u{202e}.\n- ![photo](file.jpg)\n- <img>\n```\n- irrelevant\n```\n## Install\n- Use this link"
    );
    let mut preview = release("1.0.2-rc.1");
    preview["body"] = json!("Unreleased");
    let chosen = select(json!([public, preview]), "1.0.0").unwrap().unwrap();
    assert_eq!(chosen.changes, ["Stems from local presets.", "Fix reach."]);
    let mut updates = Updates {
        offer: Some(chosen),
        ..Updates::default()
    };
    assert_eq!(updates.status()["changes"][1], "Fix reach.");
    assert!(
        select(json!([release("1.0.1")]), "1.0.0")
            .unwrap()
            .unwrap()
            .changes
            .is_empty()
    );
    public["body"] = Value::Null;
    assert!(
        select(json!([public]), "1.0.0")
            .unwrap()
            .unwrap()
            .changes
            .is_empty()
    );
    public["body"] = json!(format!("Faster {}", "二".repeat(500)));
    let note = select(json!([public]), "1.0.0").unwrap().unwrap().changes;
    assert!(note[0].ends_with('…') && note[0].chars().count() <= 240);
    public["body"] = json!("- Excellent change\n".repeat(10));
    assert_eq!(
        select(json!([public]), "1.0.0")
            .unwrap()
            .unwrap()
            .changes
            .len(),
        8
    );
    for rejected in [
        "1.0.0-alpha",
        "1.0.0-rc.010",
        "1.0.0+test",
        "1.0.0-rc.9/x",
        "../foo",
        "v1.0.0",
        "1.0.0-rc.0.1",
    ] {
        assert!(feed::version(rejected).is_none(), "{rejected}");
    }
    for (field, bad) in [
        ("size", json!(0)),
        ("size", json!(package::MAX_ZIP + 1)),
        ("digest", json!("sha256:aaa")),
    ] {
        let mut invalid = feed.clone();
        invalid[0]["assets"][0][field] = bad;
        assert!(select(invalid, OLD).is_err());
    }
    let mut unsigned = feed.clone();
    unsigned[0]["assets"].as_array_mut().unwrap().pop();
    assert!(select(unsigned, OLD).is_err());
    assert!(feed::latest(b"bad", NEW).is_err());
    assert!(feed::latest(b"[]", NEW).is_err());
    assert_eq!(package::public_key().len(), 65);
}

#[test]
fn zip_and_inventory_must_both_verify_and_match_every_file() {
    let k = Publisher::new();
    let check = |d: &feed::Download, key: &[u8], v: &str| {
        let dir = tempdir().unwrap();
        package::unpack(&d.bytes, &d.sig, key, v, dir.path(), &Progress::default())
    };
    let normal = k.files(NEW);
    let mut d = k.download(NEW, &normal);
    assert!(check(&d, k.key(), NEW).is_ok());
    assert!(check(&d, k.key(), OLD).is_err());
    assert!(check(&d, Publisher::new().key(), NEW).is_err());
    d.bytes[3] ^= 1;
    assert!(check(&d, k.key(), NEW).unwrap_err().contains("signature"));
    d.sig = k.sign(&d.bytes);
    assert!(check(&d, k.key(), NEW).is_err());
    let mut files = normal.clone();
    files.get_mut("Velodraft.exe").unwrap()[0] ^= 1;
    assert!(check(&k.download(NEW, &files), k.key(), NEW).is_err());
    let mut files = normal.clone();
    files.insert("Samples/Extra.pdf".into(), vec![1]);
    assert!(check(&k.download(NEW, &files), k.key(), NEW).is_err());
    let mut files = normal.clone();
    files.remove(EXAMPLE);
    assert!(check(&k.download(NEW, &files), k.key(), NEW).is_err());
    let mut files = normal.clone();
    files.remove("velodraft-mcp.exe");
    k.inventory(NEW, &mut files);
    assert!(check(&k.download(NEW, &files), k.key(), NEW).is_err());
    let mut files = normal.clone();
    Publisher::new().inventory(NEW, &mut files);
    assert!(
        check(&k.download(NEW, &files), k.key(), NEW)
            .unwrap_err()
            .contains("signature")
    );
    let mut files = normal;
    files.remove(INDEX);
    assert!(check(&k.download(NEW, &files), k.key(), NEW).is_err());
}

#[test]
fn asset_paths_stay_in_their_two_allowed_folders() {
    let k = Publisher::new();
    for path in [
        "../moved.velo",
        "settings.json",
        "Samples/../edited.pdf",
        "Samples/dir/file.pdf",
        r"Samples/..\outside.pdf",
        "Samples/CON.pdf",
        "Samples/a.pdf:x.pdf",
        "Example designs/Shell.exe",
        "Example designs/.hidden.velo",
        "Samples/new sheet.pdf",
        "Samples/ zero.pdf",
    ] {
        let mut files = k.files(NEW);
        files.insert(path.into(), vec![42]);
        k.inventory(NEW, &mut files);
        let stage = tempdir().unwrap();
        let d = k.download(NEW, &files);
        assert!(
            package::unpack(
                &d.bytes,
                &d.sig,
                k.key(),
                NEW,
                stage.path(),
                &Progress::default()
            )
            .is_err(),
            "{path}"
        );
        assert_eq!(fs::read_dir(stage.path()).unwrap().count(), 0);
    }
}

#[test]
fn local_packages_require_original_name_newer_version_and_signature() {
    let temp = tempdir().unwrap();
    let path = temp.path().join(feed::archive(NEW));
    let key = Publisher::new();
    let d = key.download(NEW, &key.files(NEW));
    fs::write(&path, &d.bytes).unwrap();
    assert!(
        feed::from_disk(&path, OLD)
            .err()
            .unwrap()
            .contains(".zip.sig")
    );
    fs::write(path.with_extension("zip.sig"), &d.sig).unwrap();
    let local = feed::from_disk(&path, OLD).unwrap();
    assert_eq!(local.version, NEW);
    assert_eq!(local.bytes, d.bytes);
    assert_eq!(local.sig, d.sig);
    assert!(feed::from_disk(&path, NEW).is_err());
    assert!(feed::from_disk(&path, "1.0.0").is_err());
    assert!(feed::from_disk(&temp.path().join("renamed.zip"), OLD).is_err());
}

#[test]
fn saved_projects_and_user_files_survive_and_backup_contains_only_original_files() {
    let raw = Fixture::new();
    let plan = raw.prepare().unwrap();
    assert!(!plan.changed.iter().any(|s| s == "START HERE.txt"));
    assert_eq!(plan.changed.last().unwrap(), "Velodraft.exe");
    let backup = install::apply(&plan, &raw.root, &raw.backups, OLD, |exe| {
        assert_eq!(exe, raw.root.join("Velodraft.exe"));
        raw.verify(&raw.root, NEW);
        Ok(())
    })
    .unwrap();
    raw.verify(&backup, OLD);
    raw.verify(&raw.root, NEW);
    raw.personal();
    for p in PERSONAL {
        assert!(!backup.join(p).exists());
    }
    assert!(raw.root.join(RETIRED).is_file());
    assert!(raw.root.join(ADDED).is_file());
    assert!(!backup.join(ADDED).exists());
    assert!(!raw.backups.join("settings.json").exists());
    let stage = plan.stage.clone();
    drop(plan);
    assert!(!stage.exists());
}

#[test]
fn all_interrupted_file_swaps_and_restart_failure_restore_the_old_app() {
    let raw = Fixture::new();
    let plan = raw.prepare().unwrap();
    for stop in &plan.changed {
        let err = install::apply_with(
            &plan,
            &raw.root,
            &raw.backups,
            OLD,
            |_| panic!("early launch"),
            |name| {
                if name == stop {
                    Err("test failure".into())
                } else {
                    Ok(())
                }
            },
        )
        .unwrap_err();
        assert!(err.contains("restored"), "{stop} {err}");
        raw.verify(&raw.root, OLD);
        raw.personal();
        assert!(!raw.root.join(ADDED).exists());
    }
    let err = install::apply(&plan, &raw.root, &raw.backups, OLD, |_| {
        Err("restart failed".into())
    })
    .unwrap_err();
    assert!(err.contains("restored"));
    raw.verify(&raw.root, OLD);
    raw.personal();
    assert!(!raw.root.join(ADDED).exists());
    raw.verify(&plan.stage, NEW);
}

#[test]
fn locally_edited_or_missing_package_files_stop_before_install() {
    for modified in [EXAMPLE, "Quick start.pdf", INDEX, ADDED] {
        let raw = Fixture::new();
        fs::write(raw.root.join(modified), b"Keep mine").unwrap();
        assert!(raw.prepare().is_err());
        assert_eq!(fs::read(raw.root.join(modified)).unwrap(), b"Keep mine");
        raw.personal();
    }
    let raw = Fixture::new();
    fs::remove_file(raw.root.join(INDEX)).unwrap();
    assert!(raw.prepare().is_err());
    raw.personal();
}

#[test]
fn recheck_live_and_staged_copies_before_swapping() {
    for stage in [false, true] {
        let raw = Fixture::new();
        let plan = raw.prepare().unwrap();
        let dest = if stage { &plan.stage } else { &raw.root };
        fs::write(dest.join(EXAMPLE), b"last-minute edit").unwrap();
        let err = install::apply(&plan, &raw.root, &raw.backups, OLD, |_| {
            panic!("unexpected launch")
        })
        .unwrap_err();
        assert!(err.contains(EXAMPLE), "{err}");
        assert_eq!(fs::read(dest.join(EXAMPLE)).unwrap(), b"last-minute edit");
        if stage {
            raw.verify(&raw.root, OLD);
        }
        raw.personal();
        let name = dest.join(EXAMPLE);
        drop(plan);
        assert_eq!(fs::read(name).unwrap(), b"last-minute edit");
    }
}

#[test]
fn a_new_file_never_replaces_something_created_during_install() {
    let raw = Fixture::new();
    let plan = raw.prepare().unwrap();
    let err = install::apply_with(
        &plan,
        &raw.root,
        &raw.backups,
        OLD,
        |_| panic!("unexpected launch"),
        |name| {
            if name == ADDED {
                fs::write(raw.root.join(ADDED), b"Personal project").unwrap();
            }
            Ok(())
        },
    )
    .unwrap_err();
    assert!(err.contains("restored"));
    assert_eq!(fs::read(raw.root.join(ADDED)).unwrap(), b"Personal project");
    raw.verify(&raw.root, OLD);
    raw.personal();
}

#[test]
fn a_collision_during_rollback_never_overwrites_personal_files() {
    let raw = Fixture::new();
    let plan = raw.prepare().unwrap();
    let err = install::apply_with(
        &plan,
        &raw.root,
        &raw.backups,
        OLD,
        |_| panic!("unexpected launch"),
        |name| {
            if name == EXAMPLE {
                fs::write(raw.root.join(EXAMPLE), b"Personal project").unwrap();
            }
            Ok(())
        },
    )
    .unwrap_err();
    assert!(err.contains("verified previous copy"), "{err}");
    assert_eq!(
        fs::read(raw.root.join(EXAMPLE)).unwrap(),
        b"Personal project"
    );
    let backup = fs::read_dir(&raw.backups)
        .unwrap()
        .flatten()
        .find(|e| e.path().is_dir())
        .unwrap()
        .path();
    raw.verify(&backup, OLD);
    raw.personal();
}

#[test]
fn a_second_installer_cannot_share_a_lock() {
    let raw = Fixture::new();
    let plan = raw.prepare().unwrap();
    let mut tried = false;
    install::apply_with(
        &plan,
        &raw.root,
        &raw.backups,
        OLD,
        |_| Ok(()),
        |_| {
            if !tried {
                let err = install::apply(&plan, &raw.root, &raw.backups, OLD, |_| {
                    panic!("unexpected launch")
                })
                .unwrap_err();
                assert!(err.contains("Another window"), "{err}");
                tried = true;
            }
            Ok(())
        },
    )
    .unwrap();
    assert!(tried);
    raw.verify(&raw.root, NEW);
    raw.personal();
}

#[test]
fn canceled_work_cannot_produce_an_offer_or_installable_update() {
    let mut worker = Updates::default();
    assert_eq!(worker.status()["state"], "idle");
    assert!(worker.download().is_err());
    let (tx, rx) = mpsc::channel();
    worker
        .start("checking", move |p| {
            rx.recv().unwrap();
            p.continue_work()?;
            Ok(Complete::Checked(None))
        })
        .unwrap();
    assert!(worker.running());
    assert!(worker.start("checking", |_| unreachable!()).is_err());
    assert_eq!(worker.cancel()["state"], "canceling");
    tx.send(()).unwrap();
    for _ in 0..100 {
        if worker.status()["state"] == "idle" {
            break;
        }
        std::thread::sleep(Duration::from_millis(10));
    }
    assert!(!worker.running());
    assert_eq!(worker.status()["state"], "idle");
    assert!(worker.plan.is_none() && worker.offer.is_none());
    let raw = Fixture::new();
    let stage = tempdir().unwrap();
    let d = raw.key.download(NEW, &raw.key.files(NEW));
    assert!(
        package::unpack(
            &d.bytes,
            &d.sig,
            raw.key.key(),
            NEW,
            stage.path(),
            &worker.progress
        )
        .is_err()
    );
    raw.verify(&raw.root, OLD);
}

#[test]
#[ignore = "uses the public GitHub releases feed"]
fn live_release_feed() {
    let offer = feed::check(CURRENT, &Progress::default()).unwrap();
    if let Some(offer) = offer {
        assert!(feed::newer(CURRENT, &offer.version));
    }
}

// Run the packaged editor without showing a window or opening a live user profile.
fn check_installed_editor(root: &Path, exe: &Path) -> Result<()> {
    assert_eq!(exe, root.join("Velodraft.exe"));
    let installed = package::installed(root, CURRENT, &package::public_key())?;
    package::audit(root, &installed)?;
    let profile = tempdir().unwrap();
    let mut cmd = Command::new(exe);
    cmd.arg("--self-test")
        .current_dir(root)
        .env("VELODRAFT_DATA_DIR", profile.path());
    let mut child = restart::start(&mut cmd, CURRENT)?;
    let status = child.wait().map_err(|e| e.to_string())?;
    assert!(status.success());
    let info = velodraft::storage::read_json(&profile.path().join("self-test.json"))?;
    assert_eq!(info["result"], "ready");
    assert_eq!(info["data"]["version"], CURRENT);
    Ok(())
}

#[test]
#[ignore = "requires VELODRAFT_PREVIOUS_ZIP and VELODRAFT_TEST_ZIP with their signatures"]
fn signed_previous_update() {
    let scratch = tempdir().unwrap();
    let root = scratch.path().join("Shop’s Vélo app");
    let backups = scratch.path().join("App backups");
    fs::create_dir(&root).unwrap();
    let key = package::public_key();
    let progress = Progress::default();
    let previous_path = PathBuf::from(std::env::var_os("VELODRAFT_PREVIOUS_ZIP").unwrap());
    let current_path = PathBuf::from(std::env::var_os("VELODRAFT_TEST_ZIP").unwrap());
    // Set up a clean temporary installation of any signed predecessor.
    // A stable seed would reject an RC before the upgrade even starts.
    // The second archive is checked against the real installed version.
    let previous = feed::from_disk(&previous_path, "0.0.0-rc.1").unwrap();
    let version = &previous.version;
    let original = package::unpack(
        &previous.bytes,
        &previous.sig,
        &key,
        version,
        &root,
        &progress,
    )
    .unwrap();
    for name in PERSONAL {
        assert!(!original.contains_key(name));
        fs::write(root.join(name), format!("customer copy of {name}")).unwrap();
    }
    let check_drawings = || {
        for name in PERSONAL {
            assert_eq!(
                fs::read_to_string(root.join(name)).unwrap(),
                format!("customer copy of {name}")
            );
        }
    };
    let next = feed::from_disk(&current_path, version).unwrap();
    assert_eq!(next.version, CURRENT);
    let plan = install::prepare(&root, version, next, &key, &progress).unwrap();
    println!(
        "{version} to {CURRENT}, {} managed files to {}, {} replaced or added",
        original.len(),
        plan.incoming.len(),
        plan.changed.len()
    );
    install::self_test(&plan, &progress).unwrap();

    // Force a failure at the last step, after the real files have been swapped.
    let failure = install::apply(&plan, &root, &backups, version, |_| {
        Err("Simulated restart failure.".into())
    })
    .unwrap_err();
    assert!(
        failure.contains("The previous app was restored."),
        "{failure}"
    );
    package::audit(&root, &original).unwrap();
    for name in plan.incoming.keys().filter(|n| !original.contains_key(*n)) {
        assert!(!root.join(name).try_exists().unwrap());
    }
    check_drawings();

    // Retry the same verified package and exercise the readiness handshake.
    let backup = install::apply(&plan, &root, &backups, version, |exe| {
        check_installed_editor(&root, exe)
    })
    .unwrap();
    package::audit(&backup, &original).unwrap();
    for name in PERSONAL {
        assert!(!backup.join(name).try_exists().unwrap());
    }
    check_drawings();
}

fn production_archive(download: feed::Download) {
    assert_eq!(download.version, CURRENT);
    let raw = Fixture::new();
    let stage = tempdir().unwrap();
    let p = Progress::default();
    let incoming = package::unpack(
        &download.bytes,
        &download.sig,
        &package::public_key(),
        CURRENT,
        stage.path(),
        &p,
    )
    .unwrap();
    let current = package::installed(&raw.root, OLD, raw.key.key()).unwrap();
    let changed = install::changes(&raw.root, &current, &incoming).unwrap();
    println!(
        "{} signed files, {} changes in temporary app folder",
        incoming.len(),
        changed.len()
    );
    let plan = install::Prepared {
        stage: stage.keep(),
        current,
        incoming,
        target: CURRENT.into(),
        changed,
    };
    install::self_test(&plan, &p).unwrap();
    let backup = install::apply(&plan, &raw.root, &raw.backups, OLD, |exe| {
        check_installed_editor(&raw.root, exe)
    })
    .unwrap();
    raw.verify(&backup, OLD);
    raw.personal()
}
#[test]
#[ignore = "requires VELODRAFT_TEST_ZIP pointing at the official Windows package"]
fn packaged_update() {
    let zip = PathBuf::from(std::env::var_os("VELODRAFT_TEST_ZIP").unwrap());
    production_archive(feed::from_disk(&zip, OLD).unwrap());
}
#[test]
#[ignore = "uses the public release feed and downloads a signed package"]
fn published_update() {
    let p = Progress::default();
    let offer = feed::check(OLD, &p).unwrap().unwrap();
    assert_eq!(offer.version, CURRENT);
    assert!(
        !offer.changes.is_empty(),
        "Add release highlights for the update prompt"
    );
    println!("{} release highlights for {}", offer.changes.len(), CURRENT);
    let download = feed::download(&offer, &p).unwrap();
    assert_eq!(offer.bytes, p.bytes.load(Ordering::Relaxed));
    production_archive(download);
}

// The child is another copy of this test binary in a temporary app folder.
// It has no open window and writes only its readiness marker.
#[test]
#[cfg(windows)]
fn running_image_wait() {
    let Some(ticket) = std::env::var_os("VELODRAFT_TEST_IMAGE") else {
        return;
    };
    let ticket = PathBuf::from(ticket);
    fs::write(ticket.with_extension("started"), b"test").unwrap();
    for _ in 0..500 {
        if ticket.exists() {
            return;
        }
        std::thread::sleep(Duration::from_millis(80));
    }
    panic!("timed out waiting for the test installer");
}

#[test]
#[cfg(windows)]
fn replace_a_running_windows_app_and_mcp_without_terminating_either() {
    use std::os::windows::process::CommandExt;
    use std::process::Stdio;
    let raw = Fixture::new();
    let mut old = raw.key.files(OLD);
    let test_bin = std::env::current_exe().unwrap();
    let names = ["Velodraft.exe", "velodraft-mcp.exe"];
    for name in names {
        old.insert(name.into(), fs::read(&test_bin).unwrap());
    }
    raw.key.inventory(OLD, &mut old);
    for (path, data) in old {
        fs::write(raw.root.join(path), data).unwrap();
    }
    let plan = raw.prepare().unwrap();
    let mut children: Vec<_> = names
        .into_iter()
        .map(|name| {
            let file = raw.root.join(name);
            let ticket = raw._tmp.path().join(name);
            let child = Command::new(file)
                .arg("--exact")
                .arg("updater::tests::running_image_wait")
                .env("VELODRAFT_TEST_IMAGE", &ticket)
                .stdout(Stdio::null())
                .creation_flags(0x08000000)
                .spawn()
                .unwrap();
            (child, ticket)
        })
        .collect();
    for _ in 0..160 {
        if children
            .iter()
            .all(|(_, t)| t.with_extension("started").exists())
        {
            break;
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    assert!(
        children
            .iter()
            .all(|(_, t)| t.with_extension("started").exists())
    );
    let installed = install::apply(&plan, &raw.root, &raw.backups, OLD, |_| Ok(()));
    let running = children
        .iter_mut()
        .all(|(c, _)| c.try_wait().unwrap().is_none());
    for (mut c, t) in children {
        fs::write(t, b"done").unwrap();
        assert!(c.wait().unwrap().success())
    }
    assert!(running);
    let backup = installed.unwrap();
    raw.verify(&backup, OLD);
    raw.verify(&raw.root, NEW);
    raw.personal();
    let left: Vec<_> = fs::read_dir(&raw.root)
        .unwrap()
        .flatten()
        .filter(|e| {
            e.file_name()
                .to_string_lossy()
                .starts_with(".Velodraft-old-")
        })
        .map(|e| e.path())
        .collect();
    assert!(
        left.is_empty(),
        "An old image folder was left after switching a running app."
    );
}

#[test]
fn simulate_new_editor() {
    if let Some(path) = restart::pending() {
        assert_eq!(
            restart::legacy_parent(),
            std::env::var_os("VELODRAFT_TEST_LEGACY").is_some()
        );
        assert!(restart::acknowledge(&path));
        assert!(!restart::acknowledge(&path));
    }
}

#[test]
fn startup_confirmation_requires_a_new_ready_editor() {
    use std::process::Stdio;
    let mut good = Command::new(std::env::current_exe().unwrap());
    good.args(["--exact", "updater::tests::simulate_new_editor", "--"])
        .stdout(Stdio::null());
    // libtest treats an argument after -- as a filter, so the app flag
    // must appear alongside the exact case name, with no extra option.
    let mut child = restart::start(&mut good, CURRENT).unwrap();
    assert!(child.wait().unwrap().success());
    let mut stopped = Command::new(std::env::current_exe().unwrap());
    stopped
        .args(["--exact", "updater::tests::unavailable", "--"])
        .stdout(Stdio::null());
    assert!(restart::start(&mut stopped, CURRENT).is_err());
}

#[test]
fn a_restart_must_load_the_requested_bike_before_signaling() {
    let file = Path::new("Frame projects").join("Trial 29 – 445.velo");
    let saved = json!({"error":null,"launch":{"doc":{"name":"Trial 29"},"path":file}});
    let starter = json!({"error":null,"launch":null});
    assert!(restart::loaded(&starter, None));
    assert!(restart::loaded(&saved, Some(&file)));
    assert!(!restart::loaded(&starter, Some(&file)));
    assert!(!restart::loaded(
        &saved,
        Some(Path::new("Another bike.velo"))
    ));
    assert!(!restart::loaded(
        &json!({"launch":{"path":file}}),
        Some(&file)
    ));
    assert!(!restart::loaded(&json!({"error":"Cannot open file"}), None));
}

#[test]
fn legacy_restart_with_shared_profile_uses_a_one_time_bridge() {
    for inherited in [None, Some("token-from-another-updater")] {
        let ticket = tempfile::Builder::new()
            .prefix("Velodraft-restart-")
            .rand_bytes(20)
            .tempdir()
            .unwrap();
        let token = ticket
            .path()
            .file_name()
            .unwrap()
            .to_str()
            .unwrap()
            .strip_prefix("Velodraft-restart-")
            .unwrap();
        let mut command = Command::new(std::env::current_exe().unwrap());
        command
            .args([
                "--exact",
                "updater::tests::simulate_new_editor",
                "--",
                "--after-update",
            ])
            .env("VELODRAFT_RESTART_TOKEN", token)
            .env("VELODRAFT_TEST_LEGACY", "1")
            .env_remove("VELODRAFT_RESTART_RESPONSIVE")
            .stdout(std::process::Stdio::null());
        if let Some(prior) = inherited {
            command.env("VELODRAFT_RESTART_RESPONSIVE", prior);
        }
        let mut probe = command.spawn().unwrap();
        assert!(probe.wait().unwrap().success());
        assert!(
            ticket
                .path()
                .join(format!("ready-{}-{CURRENT}", probe.id()))
                .is_file()
        );
    }
}

#[test]
fn installer_failure_can_be_retried_without_exiting() {
    let mut updates = Updates::default();
    updates.install_failed("The previous app was restored.");
    assert!(!updates.running());
    let status = updates.status();
    assert_eq!(status["state"], "error");
    assert_eq!(status["message"], "The previous app was restored.");
    assert_eq!(updates.cancel()["state"], "idle");
}
