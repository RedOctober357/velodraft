"""Create the portable package inventory and release signature on the release PC."""
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

PIN_SCRIPT = Path(__file__).resolve().with_name('sign-update.ps1')
INDEX = 'Velodraft.update.json'

def sign(path, signature):
    subprocess.run(['pwsh.exe', '-NoProfile', '-NonInteractive', '-File', str(PIN_SCRIPT),
                    '-InputFile', str(path.resolve()), '-SignatureFile', str(signature.resolve())],
                   creationflags=subprocess.CREATE_NO_WINDOW, check=True)
    if signature.stat().st_size != 64:
        raise ValueError('Expected a P-256 signature')

def inventory(folder, version):
    files = []
    for path in sorted(folder.rglob('*')):
        if path.is_symlink():
            raise ValueError('No links in package')
        if path.is_file():
            files.append(dict(path=path.relative_to(folder).as_posix(), size=path.stat().st_size,
                              sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    body = dict(format='velodraft.windows-x64.v1', version=version, files=files)
    payload = json.dumps(body, separators=(',', ':'), sort_keys=True).encode('utf8')
    with tempfile.TemporaryDirectory(prefix='velodraft-sign-') as scratch:
        raw, sig = Path(scratch)/'inventory', Path(scratch)/'inventory.sig'
        raw.write_bytes(payload)
        sign(raw, sig)
        envelope = dict(payload=base64.b64encode(payload).decode('ascii'),
                        signature=base64.b64encode(sig.read_bytes()).decode('ascii'))
        with (folder/INDEX).open('x', encoding='ascii', newline='\n') as output:
            output.write(json.dumps(envelope, separators=(',', ':'))+'\n')
    print('Signed package inventory', version, len(files), 'files')
