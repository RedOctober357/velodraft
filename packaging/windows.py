"""Stage a clean Windows release, then verify a fresh extraction. Run from any folder."""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, tempfile, time, zipfile
from update_sign import inventory, sign, INDEX
from pathlib import Path

root=Path(__file__).resolve().parents[1]
py=sys.executable
args=argparse.ArgumentParser()
args.add_argument('--skip-build',action='store_true',help='Use a verified local Release build')
args.add_argument('--sign-update',action='store_true',help='Sign the package inventory and ZIP with the pinned Windows CNG release key')
args.add_argument('--out',type=Path,default=root/'dist'/'Velodraft-Windows-x64.zip')
args.add_argument('--mcp-python',type=Path,help='Interpreter with MCP SDK to verify the extracted server')
args=args.parse_args()

def run(*command,env=None):
    subprocess.run(list(map(str,command)),check=True,cwd=root,env=env)
def verify_examples(folder):
    names=json.loads((root/'packaging/example-files.json').read_text('utf8'))
    assert len(set(names))==len(names) and sorted(p.stem for p in folder.glob('*.velo'))==sorted(names), 'Check the example inventory before capturing the guide.'

def verify(folder):
    for f in folder.rglob('*'):
        if f.is_symlink() or not (f.is_dir() or f.is_file()):
            raise ValueError(f)
        if f.is_dir():continue
        if f==folder/INDEX and args.sign_update:continue
        if f.suffix.lower() not in {'.exe','.pdf','.txt','.velo','.dxf','.stl','.zip'} and f not in (folder/'occt-wasm.wasm',folder/'Samples'/'Practice hood.step',folder/'Samples'/'Practice plug yoke.step',folder/'Samples'/'Practice socket yoke.step',folder/'Samples'/'Crest.svg',folder/'Samples'/'Ridge.svg',folder/'Samples'/'Stock-practice.csv',folder/'Samples'/'Revision-practice.csv',folder/'Samples'/'Horst-reference.csv',folder/'Samples'/'Horst-curves.csv',folder/'Samples'/'Rocker-practice.csv',folder/'Samples'/'Bearing-banks.csv',folder/'Samples'/'Shock-fit.csv',folder/'Samples'/'Pivot-bearings.csv',folder/'Samples'/'Horst-board.csv',folder/'Samples'/'Open-rocker.csv',folder/'Samples'/'Opening-corners.csv',folder/'Samples'/'Axle-stacks.csv',folder/'Samples'/'Moving-arms.csv',folder/'Samples'/'Moving-arm-stock.csv'):
            raise ValueError(f)
        data=f.read_bytes().lower()
        # Rust diagnostic paths should be remapped in release binaries.
        for word in [str(Path.home()).lower(),'my drive\\','fixture-cache\\','file:///c:/users/']:
            if any(word.encode(enc) in data for enc in ['utf-8','utf-16le']):
                raise ValueError(f'Local path embedded in {f.name}. Check release flags.')
        if not data:raise ValueError(f)
    instructions=(folder/'Connect your AI.txt').read_text('utf8')
    assert all(text in instructions for text in ('velodraft-mcp.exe','list_standards','148 mm','read_open_bike','Copy setup link'))
    verify_examples(folder/'Example designs')
    assert len(list((folder/'Samples').glob('*.pdf')))>=7
    assert {f.name for f in folder.rglob('*.exe')}=={'Velodraft.exe','velodraft-mcp.exe'}
    assert (folder/'Quick start.pdf').stat().st_size>1_000_000
    assert (folder/'Third-party notices.txt').stat().st_size>100_000
    assert hashlib.sha256((folder/'occt-wasm.wasm').read_bytes()).hexdigest()=='b57f8cb0e6c4ff33d69f589c6cae048eeba6283d3107490a4fa759ca185dfc1f'
    notice=(folder/'Third-party notices.txt').read_text(encoding='utf-8')
    assert 'Open CASCADE exception (version 1.0)' in notice and 'Velodraft-STEP-source-5.27.0.zip' in notice
    assert (folder/'Samples'/'Round-hood-tracing.dxf').read_bytes()==(root/'packaging'/'Round-hood-tracing.dxf').read_bytes()
    for part in ('Klunker','Bikepacking'):
        assert (folder/'Example designs'/f'{part} practice.velo').is_file()
        for paper in ('A4','Letter'):
            assert (folder/'Samples'/f'{part}-practice-{paper}.pdf').read_bytes().startswith(b'%PDF-')
    assert (folder/'Example designs'/'Bag designer practice.velo').is_file()
    for paper in ('A4','Letter'):
        assert (folder/'Samples'/f'Juniper-{paper}.pdf').read_bytes().startswith(b'%PDF-')
    for part in ('Hood','Socket'):
        for paper in ('A4','Letter'):
            assert (folder/'Samples'/f'{part}-check-{paper}.pdf').read_bytes().startswith(b'%PDF-')
    for name in ('Practice hood','Practice plug yoke','Practice socket yoke'):
        part=(folder/'Samples'/(name+'.step')).read_text(encoding='utf-8')
        assert part.startswith('ISO-10303-21;') and 'END-ISO-10303-21;' in part and 'CYLINDRICAL_SURFACE' in part

def check_archive(zip_path,scratch):
    with zipfile.ZipFile(zip_path,'r') as archive:
        assert archive.testzip() is None
        archive.extractall(scratch/'extracted')
    app=scratch/'extracted'/'Velodraft'
    verify(app)
    db=scratch/'data'
    env={**os.environ,'VELODRAFT_DATA_DIR':str(db)}
    process=subprocess.run([app/'Velodraft.exe','--self-test'],check=True,cwd=app,
                            env=env,timeout=90,creationflags=subprocess.CREATE_NO_WINDOW)
    test=json.loads((db/'self-test.json').read_text('utf-8'))
    print('Extracted package',test)
    assert test['result']=='ready' and test['data']['testReach']==454
    assert test['data']['serverPresent'] and test['data']['updateState']=='idle'
    capture=test['data']['feedback']
    assert capture['width']>=400 and capture['colors']>15 and capture['archive']>1000
    assert not list((db/'Feedback'/'Notes').glob('*.json')) and not list((db/'Feedback'/'Sharing').glob('*.json'))
    assert abs(test['data']['stemFitStack']-46.2)<.001
    assert abs(test['data']['motionTravel']-139.865)<0.01 and test['data']['motionPages']>=5
    assert test['data']['hardwarePoints']==4 and test['data']['stepTriangles']>0
    assert test['data']['fittedEnds']>=7 and test['data']['decal'] is True and test['data']['badge'] is True
    assert test['data']['manual'] and test['data']['examples']==20 and test['data']['forkPages']>=20 and test['data']['guideKitBytes']>100000
    history=json.loads((root/'ui'/'releases.json').read_text('utf8'))
    assert test['data']['version']==history[0]['version'] and test['data']['releases']==len(history)
    assert history[0]['version'] in (app/'Changelog.txt').read_text('utf8')
    assert test['data']['laborCents']==21375
    assert test['data']['axlePages']==8 and test['data']['armPages']==16 and test['data']['armGuideParts']==2
    assert test['data']['armWorkPages']==30 and test['data']['armBars']==2
    assert test['data']['paperCodes']==test['data']['pages']
    assert test['data']['previous']=='A' and test['data']['comparison']>1 and test['data']['changes']>0
    assert (app/'Samples'/'Unicrown-practice-Letter.pdf').is_file() and (app/'Samples'/'Unicrown-practice.dxf').is_file()
    assert (app/'Samples'/'Revision-practice.csv').is_file() and (app/'Samples'/'Revision-practice-Letter.pdf').is_file()
    assert test['data']['rockerPages']>=4 and test['data']['shockPositions']==4
    assert test['data']['patternPages']==test['data']['rockerPages']+1 and test['data']['boardPages']>=5
    for name in ('Hood-practice-Letter.pdf','Hood-practice-A4.pdf','Socket-practice-Letter.pdf','Socket-practice-A4.pdf',
                 'Crest.svg','Ridge.svg','Moving-arm-job-Letter.pdf','Moving-arm-job-A4.pdf','Moving-arm-stock.csv','Moving-arms-Letter.pdf','Moving-arms-A4.pdf','Moving-arm-packet-Letter.pdf','Moving-arms.csv','Moving-arms.dxf','Moving-arm-guides.zip','Axle-practice-Letter.pdf','Axle-stacks.csv','Horst-board-Letter.pdf','Horst-board.csv','Open-rocker-Letter.pdf','Open-rocker.dxf','Open-rocker.csv','Opening-corners.csv','Rocker-practice-Letter.pdf','Suspension-bench-Letter.pdf','Rocker-practice.dxf','Rocker-practice.csv','Pivot-bearings.pdf','Pivot-bearings.csv','Shock-fit.csv','Bearing-banks.csv'):
        assert (app/'Samples'/name).is_file(),name
    if args.mcp_python:
        run(args.mcp_python.resolve(),'tests/mcp_smoke.py',app/'velodraft-mcp.exe')

def build():
    run('npm.cmd','run','build')
    env={**os.environ,'CARGO_ENCODED_RUSTFLAGS':'--remap-path-prefix='+str(Path.home())+'=/local'}
    run('cargo','build','--release','--locked','--bin','velodraft','--bin','velodraft-mcp','--bin','engine',env=env)

def release(scratch,dest):
    folder=scratch/'Velodraft'
    examples=folder/'Example designs'
    folder.mkdir()
    for name in ('Velodraft.exe','velodraft-mcp.exe'):
        shutil.copyfile(root/'target'/'release'/name,folder/name)
    shutil.copyfile(root/'dist'/'occt-wasm.wasm',folder/'occt-wasm.wasm')
    shutil.copyfile(root/'packaging'/'start.txt',folder/'START HERE.txt')
    guide=(root/'docs'/'connect-ai.md').read_text('utf8')
    guide=re.sub(r'^!\[.*?\]\(.*?\)\n\n|^\| ---.*?\n|^#{1,2} ', '',guide,flags=re.M)
    guide=re.sub(r'\[([^\]]+)\]\((https://[^)]+)\)', r'\1 (\2)',guide)
    with (folder/'Connect your AI.txt').open('x',encoding='utf8',newline='\r\n') as out:
        out.write('Online guide to share with other builders\nhttps://github.com/RedOctober357/velodraft/blob/main/docs/connect-ai.md\n\n')
        out.write(guide.replace('```powershell\n','').replace('```json\n','').replace('```','').replace('`','').replace('**',''))
    run('node','packaging/history.mjs','--portable',folder/'Changelog.txt')
    run(py,'packaging/examples.py',examples)
    verify_examples(examples)
    run(py,'packaging/notices.py',folder/'Third-party notices.txt')
    run('node','packaging/samples.mjs',examples,folder/'Samples')
    run('node','packaging/hardware-models.mjs',folder/'Samples')
    for sample in ('Crest.svg','Ridge.svg','Round-hood-tracing.dxf'):
        shutil.copyfile(root/'packaging'/sample,folder/'Samples'/sample)
    run('node','research/pivots/study.mjs',folder/'Samples'/'Pivot-bearings.pdf')
    shutil.copyfile(root/'research'/'pivots'/'survey.csv',folder/'Samples'/'Pivot-bearings.csv')
    ref=root/'research'/'horst'/'reference'
    shutil.copyfile(ref/'motion.csv',folder/'Samples'/'Horst-reference.csv')
    shutil.copyfile(ref/'NOTICE.txt',folder/'Samples'/'Horst-reference-NOTICE.txt')
    with (folder/'Third-party notices.txt').open('a',encoding='utf8') as handle:
        handle.write('\nHorst reference.velo and Horst-reference.csv\n'+(ref/'NOTICE.txt').read_text('utf8'))
    run('node','packaging/pictures.mjs',examples)
    run('node','packaging/manual.mjs',folder/'Quick start.pdf')
    verify(folder)
    if args.sign_update:
        inventory(folder, json.loads((root/'package.json').read_text('utf8'))['version'])
    temp=scratch/'Velodraft.zip'
    with zipfile.ZipFile(temp,'x',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
        for f in sorted(folder.rglob('*')):
            if f.is_file():z.write(f,f.relative_to(scratch).as_posix())
    check_archive(temp,scratch)
    dest.parent.mkdir(parents=True,exist_ok=True)
    if dest.exists() or dest.is_symlink():raise FileExistsError(dest)
    with dest.open('xb') as stream:stream.write(temp.read_bytes())
    checksum=hashlib.sha256(dest.read_bytes()).hexdigest()
    print(checksum,dest.name)
    dest.with_suffix('.sha256').write_text(checksum+'  '+dest.name+'\n',encoding='ascii')
    if args.sign_update:
        sign(dest, dest.with_suffix('.zip.sig'))

if __name__=='__main__':
    if sys.platform!='win32':sys.exit('Run this builder from a Windows x64 machine.')
    if args.out.suffix.lower()!='.zip':sys.exit('Use a .zip output path.')
    if args.out.exists():raise FileExistsError(args.out)
    if args.out.with_suffix('.sha256').exists():raise FileExistsError(args.out.with_suffix('.sha256'))
    if args.sign_update and args.out.with_suffix('.zip.sig').exists():raise FileExistsError(args.out.with_suffix('.zip.sig'))
    if not args.skip_build:build()
    tmp=root/'.test-output'
    tmp.mkdir(exist_ok=True)
    scratch=tempfile.TemporaryDirectory(prefix='package-',dir=tmp)
    try:
        release(Path(scratch.name),args.out.resolve())
    finally:
        # WebView2 may still be writing to this isolated profile just
        # after the tested process exits, including on a failed test.
        for attempt in range(12):
            try:
                scratch.cleanup()
                break
            except OSError as error:
                if getattr(error,'winerror',None) not in (5,32,145) or attempt==11:
                    raise
                time.sleep(.25)
