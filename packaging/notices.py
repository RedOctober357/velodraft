"""Rebuild the third-party attribution file from the exact local dependencies."""
import json, re, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]) if len(sys.argv)>1 else root/'dist'/'Third-party notices.txt'
metadata = json.loads(subprocess.check_output([
    'cargo','metadata','--format-version','1','--locked','--offline',
    '--filter-platform','x86_64-pc-windows-msvc'],cwd=root))
entries={}
def license_texts(path, replacement=None):
    files=sorted(f for f in path.iterdir()
        if f.is_file() and (re.match(r'^(?:licen[cs]e|copying|notices?|copyright|unlicense)',f.name,re.I)
         or path.name=='occt-wasm' and f.name in ('SOURCE.txt','OCCT_LGPL_EXCEPTION.txt')))
    if not files and replacement:
        files=[root/'packaging'/'licenses'/(replacement+'.txt')]
    if not files:
        raise RuntimeError('No notices found for '+path.name)
    return [f.read_text(encoding='utf-8-sig').strip() for f in files]
def add(name, license_id, path, replacement=None):
    texts=license_texts(path,replacement)
    for body in texts:
        if body:
            entries.setdefault(body,[]).append(name+'    ('+license_id+')')

for package in metadata['packages']:
    name=package['name']
    if name=='velodraft':continue
    add('Rust / '+name+' '+package['version'],package['license'],
        Path(package['manifest_path']).parent,
        'webview2' if name.startswith('webview2-com') else None)
for k,value in json.loads((root/'package-lock.json').read_text())['packages'].items():
    if not k or value.get('dev'):continue
    name=k.split('node_modules/')[-1]
    add('UI / '+name+' '+value['version'],value['license'],root/k,
        {'@pdf-lib/fontkit':'fontkit','qrcode-generator':'qrcode-generator'}.get(name))
info=['Velodraft for Windows  /  Third-party notices',
    'Components, fonts and build dependencies for the Windows package.',
    'Identical license texts are grouped. The labels list package versions and declared license identifiers.',
    'These licenses concern their respective components.',
    (root/'dist'/'app.js.LEGAL.txt').read_text(encoding='utf-8')]
step=root/'dist'/'step-worker.js.LEGAL.txt'
if step.exists():
    info.append(step.read_text(encoding='utf-8'))
version=json.loads((root/'package.json').read_text())['version']
info.insert(1,'STEP import    /    This software uses facilities of the Open CASCADE Technology software.\n'
    'occt-wasm.wasm is loaded separately from the application folder. Replace it with a compatible build to use a changed library.\n'
    'The source and build instructions are available with this release at\n'
    'https://github.com/RedOctober357/velodraft/releases/download/v'+version+'/Velodraft-STEP-source-5.27.0.zip')
for body,pkgs in entries.items():
    info.append('='*78+'\n'+'\n'.join(sorted(set(pkgs)))+'\n\n'+body)
output.parent.mkdir(parents=True,exist_ok=True)
output.write_text('\n\n'.join(info)+'\n',encoding='utf-8')
print(len(entries),'notices and bundled headers',output.stat().st_size,'bytes')