"""Opt-in release test. Exercise two signed Windows builds with the same live WebView2 profile.

Usage: python tests/windows-upgrade/run.py PREVIOUS.zip NEW.zip [--online]
Keep both matching .zip.sig files beside their ZIPs. Only --online requests the public feed.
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
    (profile / "settings.json").write_text('{"checkUpdates":false,"unit":"mm"}', "utf8")
    old, new = archive(previous, extract=True), archive(incoming)
    folder = root / "Velodraft"
    bike = root / "Trail – 29 & 32.velo"
    shutil.copyfile(folder / "Example designs/Pine Ridge 29.velo", bike)
    keep = {bike: bike.read_bytes()}
    for path in (profile / "My shop.txt", folder / "My project.velo", folder / "Samples/My notes.txt"):
        with path.open("xb") as out:
            out.write(b"Personal data")
        keep[path] = path.read_bytes()
    app = subprocess.Popen([folder / "Velodraft.exe", bike], cwd=folder, creationflags=subprocess.CREATE_NO_WINDOW)
    try:
        (window, owner), = desktop.until(desktop.editors)
        assert owner == app.pid
        editor("Save", window)
        desktop.choose(owner, root / "Workshop.pdf")
        paper, = desktop.until(lambda: list(root.glob("*.pdf")))
        keep[paper] = paper.read_bytes()
        assert keep[paper].startswith(b"%PDF-")
        editor("Remember", window)
        if os.environ["VD_ONLINE"] == "1":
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
    parser.add_argument("--online", action="store_true", help="Download via Check for updates and compare to NEW.zip")
    args = parser.parse_args()
    scratch = tempfile.TemporaryDirectory(prefix="VelodraftQA-")
    root = Path(scratch.name).resolve()
    try:
        previous = signed_copy(args.previous, root)
        incoming = signed_copy(args.incoming, root)
        os.environ.update(VD_PREVIOUS=previous.name, VD_INCOMING=incoming.name, VD_ONLINE=str(int(args.online)))
        desktop.launch(root, script)
    finally:
        release_scratch(scratch)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--worker"]:
        worker(sys.argv[2])
    else:
        main()
