"""Refresh local MCP schemas and synthetic dimensions. Requires mcp and jsonschema."""
import argparse
import asyncio
import json
import os
import tempfile
from pathlib import Path
from jsonschema import validate
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

root=Path(__file__).resolve().parents[1]
docs=root/'docs'
args=argparse.ArgumentParser()
args.add_argument('exe',type=Path,default=root/'target/release/velodraft-mcp.exe',nargs='?')
args.add_argument('--write',action='store_true',help='Write reference files. Default checks the checked-in copies.')
opts=args.parse_args()

def read(file):
    return json.loads(file.read_text('utf8'))

def store(stem,data):
    file=docs/(stem+'.json')
    if opts.write:
        file.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    else:
        assert read(file)==data,f'{file} needs refreshing'
    print(stem,'verified')

async def run(client):
    hello=await client.initialize()
    assert hello.serverInfo.version==read(root/'package.json')['version']
    tools=(await client.list_tools()).tools
    examples=read(docs/'mcp-examples.json')
    assert {t.name for t in tools}==set(examples)
    for t in tools:
        validate(examples[t.name],t.inputSchema)
    def raw(obj):
        return obj.model_dump(mode='json',exclude_none=True,by_alias=True)
    out=dict(server=raw(hello.serverInfo),protocolVersion=hello.protocolVersion,
             instructions=hello.instructions,tools=[raw(t) for t in tools])
    async def call(tool,**kwargs):
        result=await client.call_tool(tool,kwargs)
        if result.isError:
            raise ValueError(tool,result.content[0].text)
        return json.loads(result.content[0].text)
    fields=await call('describe_inputs')
    standards=await call('list_standards')
    await call('new_bike',bike='trail',choices={'hub':'boost'})
    solved=await call('measurements')
    example=dict(bike='trail',choices={'hub':'boost'},g=(await call('get_design',group='g'))['g'],
                 tubes=(await call('get_design',group='tubes'))['tubes'],measurements=solved['measurements'],
                 points=solved['points'],weights=await call('get_design',group='weights'))
    # Exercise the actual printed Ash example against the shipping MCP tool.
    guide=(docs/'design-inputs.md').read_text('utf8')
    fragment=guide.split('## Workshop data in 1.6',1)[1].split('```json',1)[1].split('```',1)[0]
    request=json.loads(fragment)
    validate(request,next(t.inputSchema for t in tools if t.name=='bend_schedule'))
    recovery=(await call('bend_schedule',**request))['recovery']
    assert recovery['ok'] and not recovery['holds']
    assert recovery['protected']['end']=='B' and abs(recovery['newIndexDelta'])<.00001
    assert abs(recovery['steps'][1]['mark']-339.9361)<.001
    assert recovery['after']['miss']<.00001
    assert (await call('get_design',group='g'))['g']==example['g']
    # Exercise both read-only previews with a synthetic, reversible edit.
    bends=await call('derive_stay_bends',**examples['derive_stay_bends'])
    assert bends['tested']>0 and bends['options']
    rows=[dict(tube='dt',offset=208,count=2,pitch=64,cargo=True,mockup=True,load='brad',rail=2,slide=24,width=65,length=158,base=47,grams=114)]
    await call('patch_design',patch=dict(mounts=rows))
    proposal=await call('preview_bottle_bosses',**examples['preview_bottle_bosses'])
    assert proposal['added']==2 and proposal['reused']==0
    assert not (await call('measurements'))['mounts'][0]['marks']
    await call('undo_change')
    mounts=dict(kind='cage',tube='dt',at=215,count=3,pitch=64,width=65,color='#304050')
    await call('patch_design',patch=dict(mounts=[],bags=[dict(kind='full',attachments=[mounts])]))
    trial=await call('preview_bag_bosses',**examples['preview_bag_bosses'])
    assert trial['added']==3 and not (await call('measurements'))['mounts']
    await call('undo_change')
    # The same test shape is documented in the bag section of design-inputs.
    panel=dict(kind='handlebar',width=100,points=[dict(x=x,y=y) for x,y in
               [(-150,-150),(150,-150),(150,50),(-150,50)]],
               sideProfile=[dict(level=0,back=0,front=0.5),dict(level=1,back=0,front=1)])
    await call('patch_design',patch=dict(bags=[panel]))
    shaped=await call('get_design',group='bags')
    assert shaped['bags'][0]['sideProfile']==panel['sideProfile']
    assert abs(shaped['fit'][0]['liters']-4.5)<1e-6
    await call('undo_change')
    assert not (await call('get_design',group='bags'))['bags']
    # Exercise the same draft-only, reversible hardware workflow as the guide.
    fixed=await call('hardware_fit',**examples['hardware_fit'])
    assert not fixed['fits'] and len(fixed['rows'])==4
    measured=await call('trace_joint',**examples['trace_joint'])
    assert measured['depth']==13 and measured['engagement']==12.75
    assert all(j['draft'] for j in measured['patch']['stayJoints'])
    trace=await call('trace_hood',**examples['trace_hood'])
    assert trace['peakError']<1e-8 and trace['body']['od']==36 and trace['arc']==180
    pad=await call('preview_flange',**examples['preview_flange'])
    await call('patch_design',patch=pad['patch'])
    landing=await call('hardware_fit',landing={'id':'cs','angle':2.5,'out':2,'back':12})
    assert abs(landing['rows']['cs']['hood']['landing']['angle']-2.5)<.0001
    assert landing['patch']['hoods'][0]['draft']
    await call('undo_change')
    assert not (await call('get_design',group='stayJoints'))['hoods']
    await call('compare_build',**examples['compare_build'])
    await call('new_bike',bike='trail',layout='horst')
    study=await call('get_design',group='linkage')
    for name in ['pivot_bearings','shock_fit','rocker_study','arm_study','pivot_board','check_graph','suspension_report','preview_pivot','preview_flip_chip','tune_linkage']:
        result=await call(name,**examples[name])
        if name=='pivot_bearings':
            assert result['families'][0]['family']['code']=='3802'
        if name=='shock_fit':
            assert result['preview'] and len(result['positions'])==4
            study['shockPreview']=result
        if name=='rocker_study':
            assert result['rockers'][0]['key']=='DCF' and not result['holds']
            study['pairedPreview']=result
        if name=='arm_study':
            assert len(result['armTubes'])==2 and not result['holds']
            assert result['armTubes'][0]['wrapReady'] and result['armTubes'][0]['shared']
            study['armPreview']=result
        if name=='pivot_board':
            assert len(result['checks'])==2 and result['board']['fixed']==['A','D','E']
            study['board']=result
        if name=='check_graph':
            assert result['rows'][0]['at']==50 and abs(result['rows'][0]['given']-2.6)<.000001
            study['graph']=result
        if name=='suspension_report':
            study['report']=result
    # Keep the paired and the measured examples distinct. Both must be
    # read-only previews on the exact same Horst baseline.
    hardware=read(root/'packaging/hardware-practice.json')['patch']['linkage']['hardware']
    trial={'hardware':hardware}
    validate(trial,next(t.inputSchema for t in tools if t.name=='rocker_study'))
    sample=await call('rocker_study',**trial)
    assert not sample['holds'] and sample['belowTarget']>=2
    holes={h['id']:h for h in sample['rockers'][0]['holes']}
    assert holes['D']['axle']['paths'][0]['fit']['overlap']==7
    assert len(holes['C']['axle']['paths'])==2 and sample['shockEnds'][1]['grip']==94
    study['hardwareTrial']={'arguments':trial,'result':sample}
    extra=await call('pivot_bearings',extended=True,code='6902')
    parts=extra['extended']['parts']
    assert len(parts)==3 and any(b['code']=='6902-E-BO' and b['span']==10 and b['width']==7 for b in parts)
    assert (await call('get_design',group='linkage'))['linkage']==study['linkage']
    await call('patch_design',patch=study['armPreview']['patch'])
    guide=await call('export_arm_guide',**examples['export_arm_guide'])
    assert len(guide['files'])==2 and guide['raisedId']=='ABD B'
    assert all(Path(file).is_file() for file in guide['files'])
    await call('undo_change')
    assert (await call('get_design',group='linkage'))['linkage']==study['linkage']
    study['create']={'bike':'trail','layout':'horst'}
    ref=dict(server=out['server'],inputs=fields,standards=standards,example=example,horst=study)
    store('mcp-tools',out)
    store('design-reference',ref)
    print(len(tools),'tools,',sum(bool(t.annotations and t.annotations.readOnlyHint) for t in tools),'read-only')

async def main():
    with tempfile.TemporaryDirectory(prefix='velodraft-docs-') as tmp:
        server=StdioServerParameters(command=str(opts.exe.resolve()),args=[],env={**os.environ,'VELODRAFT_DATA_DIR':tmp})
        async with stdio_client(server) as (reader,writer):
            async with ClientSession(reader,writer) as client:
                await run(client)

if __name__=='__main__':
    asyncio.run(main())
