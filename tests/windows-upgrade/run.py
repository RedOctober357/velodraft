"""Opt-in release test. Exercise two signed Windows builds with the same live WebView2 profile.

Usage: python tests/windows-upgrade/run.py PREVIOUS.zip NEW.zip [--online | --startup]
Keep both matching .zip.sig files beside their ZIPs. Both flags use the public feed.
"""
import argparse
import io
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile

if sys.platform != "win32" or not __debug__:
    sys.exit("Use Windows and Python without -O for this test.")

import desktop

script = Path(__file__).resolve()
shell = shutil.which("pwsh")
if not shell:
    sys.exit("Install PowerShell 7.2 or later.")


def editor(step, window=0, value=""):
    command = [shell, "-NoProfile", "-NonInteractive", "-File", script.with_name("editor.ps1"),
               "-Step", step, "-Window", str(window), "-Value", str(value)]
    run = subprocess.run(command, capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW, timeout=260)
    output = (run.stdout + run.stderr).decode("utf8", errors="replace").strip()
    if output:
        print(output, flush=True)
    run.check_returncode()


def signed_copy(source, directory):
    match = re.fullmatch(r"Velodraft-(\d+\.\d+\.\d+(?:-rc\.\d+)?)-Windows-x64\.zip", source.name)
    assert match, "Use original ZIP names"
    copy = directory / source.name
    assert not copy.exists()
    shutil.copyfile(source, copy)
    shutil.copyfile(str(source) + ".sig", str(copy) + ".sig")
    editor("Verify", value=copy)
    print("Verified release", match[1])
    return copy


def archive(path, extract=False):
    files = {}
    with zipfile.ZipFile(io.BytesIO(path.read_bytes())) as z:
        for f in z.infolist():
            parts = PurePosixPath(f.filename).parts
            assert 2 <= len(parts) <= 3 and parts[0] == "Velodraft"
            assert all(part not in ("..", ".") and not set(part) & set(":\\") for part in parts)
            assert not f.is_dir() and f.filename == "/".join(parts)
            key = Path(*parts[1:])
            assert key not in files
            files[key] = z.read(f)
            if extract:
                dest = path.parent / f.filename
                dest.parent.mkdir(exist_ok=True, parents=True)
                with dest.open("xb") as out:
                    out.write(files[key])
    assert Path("Velodraft.exe") in files
    return files


def verify(folder, files):
    for name, data in files.items():
        assert (folder / name).read_bytes() == data, f"Unexpected file in {folder}: {name}"
    print(f"Verified {len(files)} files in {folder.name}")


def worker(name):
    desktop.verify(name)
    root = Path.cwd()
    sys.stdout = sys.stderr = (root / "result.log").open("x", encoding="utf8", buffering=1)
    previous, incoming = (root / os.environ[key] for key in ("VD_PREVIOUS", "VD_INCOMING"))
    version = incoming.name.removeprefix("Velodraft-").removesuffix("-Windows-x64.zip")
    for key in list(os.environ):
        if key.startswith(("VELODRAFT_", "WEBVIEW2_")):
            del os.environ[key]
    profile = root / "Profile"
    profile.mkdir()
    # Keep both versions' restart tickets and WebView caches inside this test.
    temporary = root / "Temp"
    temporary.mkdir()
    os.environ.update(TEMP=str(temporary), TMP=str(temporary), VELODRAFT_DATA_DIR=str(profile))
    os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--force-renderer-accessibility"
    startup = os.environ["VD_STARTUP"] == "1"
    # Use the actual default for the automatic prompt. All other test paths
    # disable background checks so they can exercise manual installation.
    settings = '{"unit":"mm"}' if startup else '{"checkUpdates":false,"unit":"mm"}'
    (profile / "settings.json").write_text(settings, "utf8")
    old, new = archive(previous, extract=True), archive(incoming)
    folder = root / "Velodraft"
    bike = root / "Trail – 29 & 32.velo"
    shutil.copyfile(folder / "Example designs/Pine Ridge 29.velo", bike)
    keep = {bike: bike.read_bytes()}
    for path in (profile / "My shop.txt", folder / "My project.velo", folder / "Samples/My notes.txt"):
        with path.open("xb") as out:
            out.write(b"Personal data")
        keep[path] = path.read_bytes()
    def launch():
        return subprocess.Popen([folder / "Velodraft.exe", bike], cwd=folder, creationflags=subprocess.CREATE_NO_WINDOW)

    app = launch()
    try:
        (window, owner), = desktop.until(desktop.editors)
        assert owner == app.pid
        if startup:
            editor("Later", window, version)
        editor("Save", window)
        desktop.choose(owner, root / "Workshop.pdf")
        # The file dialog can close before the export finishes writing.
        # Only pin the original bytes once the editor has closed a complete PDF.
        def saved_packet():
            papers = list(root.glob("*.pdf"))
            if not papers:
                return None
            paper, = papers
            try:
                data = paper.read_bytes()
            except (PermissionError, FileNotFoundError):
                return None
            if data.rstrip().endswith(b"%%EOF"):
                return paper, data
            return None

        paper, keep_paper = desktop.until(saved_packet)
        assert keep_paper.startswith(b"%PDF-")
        keep[paper] = keep_paper
        editor("Remember", window)
        if startup:
            desktop.close()
            assert app.wait(15) == 0
            verify(folder, old)
            assert not (profile / "App backups").exists() or not any((profile / "App backups").iterdir())
            app = launch()
            (window, owner), = desktop.until(desktop.editors)
            assert owner == app.pid
            editor("Startup", window, version)
        elif os.environ["VD_ONLINE"] == "1":
            editor("Online", window, version)
        else:
            editor("Select", window)
            desktop.choose(owner, incoming)
            editor("Install", window, version)
        started = time.monotonic()
        try:
            assert app.wait(90) == 0
        except subprocess.TimeoutExpired:
            editor("Error", window)
            verify(folder, old)
            raise AssertionError("Update paused and the previous package was restored") from None
        (replacement, pid), = desktop.until(desktop.editors, 75)
        assert pid != owner
        print(f"Saved bike visible in replacement editor. {time.monotonic()-started:.2f}s after install click returned")
        editor("Check", replacement, version)
        assert desktop.editors() == [(replacement, pid)]
        verify(folder, new)
        backup, = (profile / "App backups").glob("Velodraft-*")
        verify(backup, old)
    finally:
        desktop.close()
        if app.poll() is None:
            app.wait(10)
        for path, data in keep.items():
            assert path.read_bytes() == data, path
    print("PASS updated editor, saved bike, settings, packet history, personal files and backup")


def release_scratch(scratch):
    # The browser process may hold files briefly after WM_CLOSE. On Windows,
    # TemporaryDirectory may wrap a sharing violation in NotADirectoryError
    # when its cleanup fallback tries to scan a locked file as a directory.
    for attempt in range(25):
        try:
            scratch.cleanup()
            return
        except OSError as exc:
            cause = exc
            while getattr(cause, "winerror", None) == 267 and cause.__context__ is not None:
                cause = cause.__context__
            if getattr(cause, "winerror", None) not in (5, 32, 145) or attempt == 24:
                raise
            time.sleep(.4)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous", type=Path)
    parser.add_argument("incoming", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--online", action="store_true", help="Download via Check for updates and compare to NEW.zip")
    mode.add_argument("--startup", action="store_true", help="Dismiss an automatic offer, reopen and update from the next prompt (1.0.0 or later)")
    args = parser.parse_args()
    scratch = tempfile.TemporaryDirectory(prefix="VelodraftQA-")
    root = Path(scratch.name).resolve()
    try:
        previous = signed_copy(args.previous, root)
        incoming = signed_copy(args.incoming, root)
        if args.startup and "-rc." in previous.name:
            parser.error("Use a stable release with startup checks for --startup.")
        os.environ.update(VD_PREVIOUS=previous.name, VD_INCOMING=incoming.name,
                          VD_ONLINE=str(int(args.online)), VD_STARTUP=str(int(args.startup)))
        desktop.launch(root, script)
    finally:
        release_scratch(scratch)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--worker"]:
        worker(sys.argv[2])
    else:
        main()
