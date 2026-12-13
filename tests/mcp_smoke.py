"""Exercise the actual executable with the Python MCP SDK in an isolated folder.
Optional developer dependency: mcp. No customer files are used or changed.
"""
import asyncio, json, os, sys, tempfile
from pathlib import Path
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def run(exe):
    with tempfile.TemporaryDirectory(prefix="velodraft-test-") as data:
        root=Path(data)
        params=StdioServerParameters(command=str(exe), args=[],
                                     env={**os.environ,"VELODRAFT_DATA_DIR":data})
        async with stdio_client(params) as (read,write):
            async with ClientSession(read,write) as m:
                info=await m.initialize()
                listed=await m.list_tools()
                print(info.serverInfo.name,info.serverInfo.version,info.protocolVersion,len(listed.tools),"tools")
                used=set()
                async def call(name,/,fail=False,**args):
                    result=await m.call_tool(name,args)
                    used.add(name)
                    assert bool(result.isError)==fail,(name,result.content[0].text[:200])
                    if fail:return result.content[0].text
                    return json.loads(result.content[0].text)
                assert (await call('list_projects'))['files']==[]
                assert (await call('list_open_bikes'))['windows']==[]
                await call("read_open_bike",fail=True)
                await call("describe_inputs")
                presets=await call('list_standards')
                print(len(presets['bikes']),"templates",sum(len(rows)for k,rows in presets.items()if k!='bikes'),"presets")
                start=await call('new_bike',name="Test bike",bike="trail")
                base=start["measurements"]["reach"]
                g=(await call('get_design',group='g'))["g"]
                assert g['hubWidth']==148 and g['frontHub']==110 and g['postTravel']==180
                assert not start['issues']
                await call('patch_design',patch={'mounts':[{'tube':'dt','offset':20,'cargo':False}]})
                assert len((await call('get_design',group='mounts'))['mounts'])==1
                assert len((await call('measurements'))['mounts'][0]['marks'])==2
                assert (await call('boss_layout',row=1))['ranges']
                await call('boss_layout',row=2,fail=True)
                await call('patch_design',patch={'mounts':[]})
                fit=await call("fit_limits",width=66,diameter=754,target=5)
                assert len(fit["contacts"])==7 and fit["maxWidth"]>0 and fit["fixedFrame"]
                await call("fit_limits",width=-5,fail=True)
                curve=await call("travel_curve",rearDia=714,steps=5)
                assert len(curve["rows"])==6 and curve["bottom"]["headAngle"]>curve["extended"]["headAngle"]
                options=await call("compare_posts",diameter=31.6)
                assert len(options['rows'])==18 and options['travel']>=180
                trial=await call("preview_stay_tail",tube="cs",tail=35)
                assert trial["mirrored"] and "cs" in trial["patch"]["tubes"]
                patch=dict(g={'reach':base+7.5})
                preview=await call('preview_changes',patch=patch)
                assert preview["changed"]["reach"]["delta"]==7.5
                assert (await call('measurements',keys=['reach']))['values']['reach']==base
                await call('patch_design',patch=patch)
                assert (await call('compare_design'))['changed']['reach']['delta']==7.5
                await call('patch_design',fail=True,patch={'g':{'stack':34}})
                assert (await call('measurements',keys=['reach']))['values']['reach']==base+7.5
                await call('undo_change')
                assert (await call('measurements',keys=['reach']))['values']['reach']==base
                form=await call('bend_schedule',tube='cs',reverse=True,dieClock=270,extra=25)
                assert len(form["rows"])==2 and form['reverse'] and form['from']=='B'
                position=0
                for item in form["rows"]:
                    position+=item["stockTurn"]
                    assert abs((position-item['stripeClock']+180)%360-180)<1e-5
                    assert abs((position+item['blankClock']-270+180)%360-180)<1e-5
                setups=(await call('miter_setups',tube='tt'))['ends']
                assert len(setups)==2 and all(p['issue'] is None for p in setups)
                guide=await call("export_guide",tube="tt",end="B",split=True)
                assert len(guide['files'])==2
                for q in guide["files"]:assert Path(q).stat().st_size>10000
                await call("propose_changes",fail=True,summary="Unattached")
                path=Path((await call('save_copy',file='Test bike'))['saved'])
                assert path.is_file()
                await call('save_copy',fail=True,file='Test bike.velo')
                await call('save_copy',fail=True,file='../elsewhere')
                await call('load_project',fail=True,file='../elsewhere.velo')
                await call('load_project',file='Test bike.velo')
                parts=(await call('find_components',category="STEM"))['parts']
                if parts:await call('apply_component',category="STEM",file=parts[0]['file'])
                else:await call('apply_component',fail=True,category='STEM',file='no-file.bcad')
                doc=json.loads(path.read_text(encoding="utf-8"))
                shared=root/'Sessions'
                shared.mkdir(exist_ok=True)
                (shared/'a-1.heartbeat').write_text('')
                def publish(token):
                    (shared/'a-1.json').write_text(json.dumps(dict(window='a-1',doc=doc,token=token)))
                publish('old')
                assert len((await call("list_open_bikes"))['windows'])==1
                await call("read_open_bike")
                await call("patch_design",patch=patch)
                publish('new')
                await call('propose_changes',fail=True,summary='Reject stale revision')
                await call("read_open_bike")
                await call("patch_design",patch=patch)
                await call("propose_changes",summary='Longer cockpit')
                await call("propose_changes",fail=True,summary='Reject duplicate proposal')
                suggestion=json.loads((shared/'a-1.proposal').read_text(encoding="utf-8"))
                assert suggestion['doc']['design']['g']['reach']==base+7.5
                assert json.loads(path.read_text(encoding="utf-8"))==doc
                assert used=={t.name for t in listed.tools},(used,{t.name for t in listed.tools})
                print('All tools tested. Save copy, geometry, undo, stale revision, duplicate and overwrite checks passed.')


if __name__=='__main__':
    exe=Path(sys.argv[1] if len(sys.argv)>1 else 'target/debug/velodraft-mcp.exe').resolve()
    asyncio.run(run(exe))

