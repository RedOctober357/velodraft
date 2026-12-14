"""Publish alongside the Windows ZIP. Bundle exact source archives, without extracting them."""
import argparse
from hashlib import sha256
from pathlib import Path
import tarfile
import urllib.request
import zipfile

root = Path(__file__).resolve().parents[1]
module = root / 'node_modules' / 'occt-wasm'
sources = (
    ('occt-wasm', 'andymai/occt-wasm', '5c017142d5d9e4860b93ee499f501c806501ef7b', 'scripts/fetch-rapidjson.sh'),
    ('OCCT', 'andymai/OCCT', 'a9620f61e167ebaef90a15d61d25ebe00a6a8720', 'LICENSE_LGPL_21.txt'),
    ('RapidJSON', 'Tencent/rapidjson', 'f54b0e47a08782a6131cc3d60f94d038fa6e0a51', 'include/rapidjson/document.h'),
)
expected_wasm = 'b57f8cb0e6c4ff33d69f589c6cae048eeba6283d3107490a4fa759ca185dfc1f'
instructions = """STEP READER    /    occt-wasm 5.27.0

This software uses facilities of the Open CASCADE Technology software.

These archives contain the source of the separately replaceable occt-wasm.wasm
in the Windows ZIP. SOURCE.txt from the module author lists the build tools.
The Velodraft worker source is in ui/stepWorker.ts in the main repository.

For a local build from the supplied source, in a POSIX shell with tar, first
extract this ZIP and enter the directory with README.txt and the three archives.

    mkdir -p src/occt src/3rdparty/rapidjson
    tar xzf occt-wasm.tar.gz -C src --strip-components=1
    tar xzf OCCT.tar.gz -C src/occt --strip-components=1
    tar xzf RapidJSON.tar.gz -C src/3rdparty/rapidjson --strip-components=2 rapidjson-f54b0e47a08782a6131cc3d60f94d038fa6e0a51/include
    cd src

Apply the RapidJSON header correction in scripts/fetch-rapidjson.sh. The
'Patch' section of that script contains the exact commands. Alternatively
run the entire script with internet access to fetch and patch the same
RapidJSON revision. Set up the tools listed in SOURCE.txt, then run

    cargo xtask build-occt
    cargo xtask build --release

To use a compatible replacement, close Velodraft, keep a backup of the
existing module, and copy the rebuilt occt-wasm.wasm next to Velodraft.exe.
The desktop loads this separate file each time you import a STEP part.
The application requires no internet connection to import STEP files.

Archive sources and SHA-256 digests follow.
"""
def build(cache, out):
    cache.mkdir(exist_ok=True, parents=True)
    files = []
    notes = [instructions, expected_wasm+'  occt-wasm.wasm (Windows package)']
    assert sha256((module/'dist'/'occt-wasm.wasm').read_bytes()).hexdigest() == expected_wasm
    for name, repo, commit, required in sources:
        url = 'https://codeload.github.com/'+repo+'/tar.gz/'+commit
        path = cache/(name+'.tar.gz')
        if not path.exists():
            with urllib.request.urlopen(url, timeout=120) as r:
                b = r.read(120_000_001)
                assert len(b) <= 120_000_000
            with path.open('xb') as f:
                f.write(b)
        with tarfile.open(path, 'r:gz') as archive:
            assert archive.pax_headers.get('comment') == commit
            folder = archive.next().name.split('/')[0]
            assert folder.endswith('-'+commit)
            assert archive.getmember(folder+'/'+required).isfile()
        files.append(path)
        notes.extend([url, sha256(path.read_bytes()).hexdigest()+'  '+path.name])
    files.extend(module/name for name in (
        'SOURCE.txt', 'LICENSE-MIT', 'LICENSE-APACHE', 'LICENSE_LGPL_21.txt',
        'OCCT_LGPL_EXCEPTION.txt', 'LICENSE_RAPIDJSON.txt'))
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, 'x', zipfile.ZIP_STORED) as target:
        for path in files:
            target.writestr(zipfile.ZipInfo(path.name), path.read_bytes())
        target.writestr(zipfile.ZipInfo('README.txt'), '\n\n'.join(notes)+'\n')
    with zipfile.ZipFile(out) as target:
        assert target.testzip() is None
    print(sha256(out.read_bytes()).hexdigest(), out.name)

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--cache', type=Path, default=root/'.test-output'/'kernel-source')
    p.add_argument('--out', type=Path, default=root/'dist'/'Velodraft-STEP-source-5.27.0.zip')
    args = p.parse_args()
    build(args.cache, args.out)
