"""Exercise the actual executable with the Python MCP SDK in an isolated folder.
Optional developer dependency: mcp. No customer files are used or changed.
"""
import argparse, asyncio, base64, json, os, tempfile, time
from pathlib import Path
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def release_14(call, tools, root):
    """Run on synthetic files before the live-sharing exercises."""
    by_name={t.name:t for t in tools}
    schema=lambda name:by_name[name].inputSchema['properties']
    for name in ('fixture_setup','bend_schedule','boss_layout','preview_changes'):
        assert by_name[name].annotations.readOnlyHint
    assert {'measurements','stage','levelDatum','freeRear','tolerance','angleTolerance'}<=schema('fixture_setup').keys()
    assert {'actual','blank','refine','protected','grip'}<=schema('bend_schedule').keys()
    assert 'removal' in schema('boss_layout')
    for name in ('new_bike','patch_design','preview_changes'):
        groups=schema(name)['patch']['properties']
        assert set(groups['loadout']['enum'])=={'bike','empty','packed'}
        assert 'contentsGrams' in groups['mounts']['items']['properties']
        bag=groups['bags']['items']['properties']
        assert {'contentsGrams','attachmentGap'}<=bag.keys()
        assert 'mirrored' in bag['attachments']['items']['properties']
        line=groups['cables']['properties']['frontBrake']['properties']
        assert {'serviceLoop','available'}<=line.keys()
        assert {'z','lower'}<=line['pins']['items']['properties'].keys()
        assert 'paintMasks' in groups['style']['description']

    start=await call('new_bike',bike='trail',name='Combined study')
    initial=await call('get_design',group='all')
    for system in ('creator','anvil'):
        options=dict(system=system,face='middle',extension=12,normal=-8)
        jig=await call('fixture_setup',**options)
        actual={r['code']:r['reading'] for r in jig['readings']
                if r['code'] in ('H1','H2','H3','S1','S2','R1','R2')}
        assert ('H3' in actual)==(system=='anvil')
        for stage in ('front','complete'):
            values={k:v for k,v in actual.items() if stage=='complete' or not k.startswith('R')}
            study=(await call('fixture_setup',**options,measurements=values,stage=stage,
                              levelDatum=system=='anvil',freeRear=False,tolerance=.3,angleTolerance=.1))['study']
            trial=study['trials'][0]
            assert study['stage']==stage and trial['ok'] and not trial['holds']
            assert abs(trial['values']['reach']-start['measurements']['reach'])<.001
            assert max(abs(trial['residuals'][k]) for k in values)<.001
        loose=(await call('fixture_setup',**options,stage='loose',freeRear=True,measurements={'reach':442}))['study']
        assert loose['freeRear'] and abs(loose['trials'][0]['values']['reach']-442)<.001
    await call('fixture_setup',system='creator',stage='front',measurements={'reach':440},fail=True)
    step=dict(mark=80.84,turn=3.7,stockTurn=-90,radius=115)
    recovery=(await call('bend_schedule',tube='cs',actual=[step],blank=456,refine=True))['recovery']
    assert recovery['ok'] and recovery['completed']==1 and recovery['blank']==456 and not recovery['holds']
    await call('bend_schedule',tube='cs',actual=[dict(step,radius=0)],blank=456,fail=True)
    b_options=dict(tube='cs',reverse=True,fromTips=True,lead=0,extra=25,dieClock=90)
    b=await call('bend_schedule',**b_options)
    first={k:b['rows'][0][k] for k in ('turn','mark','radius','stockTurn')}
    first['mark']+=.31
    measured=dict(actual=[first],blank=b['cutLength'],refine=True)
    keep=(await call('bend_schedule',**b_options,**measured,protected='B',grip=10))['recovery']
    assert keep['ok'] and keep['protected']['end']=='B' and keep['tilt']==0
    assert keep['protected']['profileDelta']<1e-6 and keep['after']['miss']<1e-6
    held=(await call('bend_schedule',**b_options,**measured,protected='B'))['recovery']
    assert not held['ok'] and 'grip' in str(held['holds'])
    await call('bend_schedule',**b_options,**measured,protected='A',grip=10,fail=True)
    assert await call('get_design',group='all')==initial

    pair=dict(kind='wrap',tube='bar',at=-110,count=2,pitch=220,width=16,offset=9,color='#314867',mirrored=True)
    bag=dict(kind='bar',grams=169,contentsGrams=488,attachmentGap=8,attachments=[pair])
    row=dict(tube='dt',offset=224,base=15,grams=87,contentsGrams=420)
    pin=dict(target='fork',at=.65,z=-72,lower=True)
    line=dict(manual=True,pins=[pin],serviceLoop=35,available=930)
    mask={'tube':'dt','kind':'fade','from':'B','toward':'B','at':32,'width':40,'color':'#2458aa'}
    change=dict(loadout='empty',mounts=[row],bags=[bag],cables={'frontBrake':line},style={'paintMasks':[mask]})
    preview=await call('preview_changes',patch=change)
    assert preview['paintMasks']['layers']==[mask] and preview['paintMasks']['beforeCount']==0
    assert preview['changed']['bossCount']['delta']==2
    for invalid in [
        dict(loadout='unknown'),dict(mounts=[dict(row,contentsGrams=-1)]),
        dict(bags=[dict(bag,attachments=[dict(pair,pitch=200)])]),
        dict(bags=[dict(bag,attachmentGap=-1)]),
        dict(cables={'frontBrake':dict(line,pins=[dict(pin,target='dt')])}),
        dict(cables={'frontBrake':dict(line,pins=[dict(pin,z=2001)])}),
        dict(cables={'frontBrake':dict(line,serviceLoop=501)}),
        dict(cables={'frontBrake':dict(line,available=10001)}),
        dict(bags=[dict(bag,contentsGrams=-1)]),
        dict(style={'paintMasks':[dict(mask,toward='unknown')]})
    ]:
        await call('patch_design',patch=invalid,fail=True)
    assert await call('get_design',group='all')==initial
    await call('patch_design',patch=change)
    current=await call('get_design',group='all')
    front=(await call('get_design',group='cables'))['cables']['frontBrake']
    assert front['serviceLoop']==35 and front['available']==930
    assert front['pins'][0]['lower'] and front['pins'][0]['z']==-72
    gear=(await call('get_design',group='bags'))['fit'][0]
    assert [t['station'] for t in gear['ties']]==[-110,110]
    assert gear['ties'][0]['at']['z']==-gear['ties'][1]['at']['z']
    weight=(await call('get_design',group='weights'))['estimate']
    totals=weight['loadout']
    assert totals['mode']=='empty' and totals['empty']==weight['complete']
    assert abs(totals['packed']-totals['empty']-908)<.001
    assert abs(totals['empty']-totals['bike']-256)<.001
    removal=(await call('boss_layout',row=1,removal=145,target=5))['removal']
    assert removal['travel']==145 and removal['target']==5 and not removal['incomplete']
    assert await call('get_design',group='all')==current
    await call('patch_design',patch={'loadout':'packed'})
    assert (await call('get_design',group='weights'))['estimate']['complete']==totals['packed']
    await call('undo_change')
    assert await call('get_design',group='all')==current

    file=Path((await call('save_copy',file='Version 15'))['saved'])
    assert file.resolve().is_relative_to(root.resolve())
    source=json.loads(file.read_text(encoding='utf-8-sig'))
    assert source['version']==15
    assert source['style']['paintMasks']==[mask]
    # The optional family and tandem studies belong to the drawing. Simulate
    # opening a desktop-authored file, then save a separate edited AI copy.
    source['drawing']['family']={'source':2,'step':{'reach':21},
        'rows':[dict(label=s,enabled=True,overrides={}) for s in ('XS','S','M','L','XL')]}
    source['drawing']['tandem']=dict(layout='low',span=742,rise=-16,timing='right')
    desktop=file.with_name('Desktop study.velo')
    desktop.write_text(json.dumps(source),encoding='utf8')
    await call('load_project',file=desktop.name)
    assert (await call('get_design',group='cables'))['cables']['frontBrake']==front
    await call('patch_design',patch={'loadout':'bike'})
    saved=Path((await call('save_copy',file='Bike alone'))['saved'])
    result=json.loads(saved.read_text(encoding='utf-8-sig'))
    assert result['version']==15 and result['drawing']==source['drawing']
    assert result['style']==source['style']
    assert result['design']==dict(source['design'],loadout='bike')
    assert json.loads(desktop.read_text(encoding='utf8'))==source
    print('1.4 fixture, recovery, packing, motion pins, paint and project round trips passed.')

    # Keep all v16 drawing data on a private copy, including a hidden pick
    # and an inactive attachment preserved while the bike is a hardtail.
    pin=dict(part='Frame / BB shell',b=.2,c=.4,face=[0,0,0,0,0,1,0,1,0])
    study=dict(source,version=16)
    study['drawing']=dict(source['drawing'],
        dimensions3d=[dict(id='gauge',label='Cup',hidden=True,dx=17,dy=-40,a=pin,b=dict(pin,c=.3))],
        suspensionYoke=dict(choice='strato-mtb-bsa',layout='horst',on='link',
                            pair='lower',atEnd=False,x=-14.3,y=6.7,turn=8),
        tandem=dict(source['drawing']['tandem'],braceFoot=120,
                    fabrication=dict(squareDrops=True,width=83,stock={'SB':dict(od=50.8)})))
    fixture=file.with_name('Workshop master.velo')
    fixture.write_text(json.dumps(study),encoding='utf8')
    await call('load_project',file=fixture.name)
    patch={'revision':'Fit B'}
    await call('preview_changes',patch=patch)
    await call('patch_design',patch=patch)
    saved=Path((await call('save_copy',file='Workshop revision'))['saved'])
    assert saved.resolve().is_relative_to(root.resolve()) and saved!=fixture
    revision=json.loads(saved.read_text(encoding='utf-8-sig'))
    assert revision['version']==16 and revision['revision']=='Fit B'
    assert revision['drawing']==study['drawing'] and revision['design']==study['design']
    assert json.loads(fixture.read_text(encoding='utf8'))==study
    await call('load_project',file=saved.name)
    print('1.6 hidden dimensions, inactive yoke, tandem stock and private revision verified.')


async def run(exe, release_only=False):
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
                if release_only:
                    await release_14(call,listed.tools,root)
                    return
                for tool in ('list_feedback','read_feedback'):
                    assert next(t for t in listed.tools if t.name==tool).annotations.readOnlyHint
                assert (await call('list_feedback'))['reports']==[]
                key='0'*32
                await call('read_feedback', ticket='missing',id=key,fail=True)
                folder=root/'Feedback'/'Sharing'
                folder.mkdir(parents=True,exist_ok=True)
                now=int(time.time()*1000)
                lease='01-aabb'
                sample=folder/(lease+'.json')
                # The checked-in image contains only the synthetic mill exercise.
                image=(Path(__file__).resolve().parents[1]/'docs/images/feedback.png').read_bytes()
                assert image.startswith(b'\x89PNG\r\n\x1a\n') and len(image)>5000
                crop=base64.b64encode(image).decode('ascii')
                record=dict(id=key,created=now,state='Local',payload=dict(kind='Idea',note='Keep setup visible',expected='',priority=True,ai=True,version=info.serverInfo.version,context=None,image=crop))
                data=dict(ticket=lease,expires=now+120000,items=[record])
                sample.write_text(json.dumps(data))
                shared=(await call('list_feedback'))['reports']
                assert len(shared)==1 and shared[0]['id']==key and shared[0]['hasImage'] and crop not in json.dumps(shared)
                await call('read_feedback', ticket=lease,id='a'*32,fail=True)
                info_out=await call('read_feedback', ticket=lease,id=key)
                assert info_out['report']['payload']['note']=='Keep setup visible' and crop not in json.dumps(info_out)
                pic=await m.call_tool('read_feedback',dict(id=key,ticket=lease,includeImage=True))
                assert len(pic.content)==2 and pic.content[1].type=='image' and pic.content[1].mimeType=='image/png'
                assert base64.b64decode(pic.content[1].data,validate=True)==image
                for consent,expires in [(False,now+120000),(True,now-1),(True,now+3600000)]:
                    record['payload']['ai']=consent
                    sample.write_text(json.dumps(dict(data,expires=expires)))
                    assert (await call('list_feedback'))['reports']==[]
                    await call('read_feedback',ticket=lease,id=key,fail=True)
                sample.unlink()
                await call('read_feedback',ticket=lease,id=key,fail=True)
                assert next(t for t in listed.tools if t.name=='pivot_board').annotations.readOnlyHint
                await call('pivot_board',fail=True)
                assert next(t for t in listed.tools if t.name=='check_graph').annotations.readOnlyHint
                plot=dict(axis='shockPercent',channel='lr',xTicks=[[110,0],[1110,100]],yTicks=[[455,2],[65,3.2]],points=[[610,260]])
                await call('check_graph',**plot,fail=True)
                # No project is loaded. Verify that the packet-only exchange is
                # independent from live design sharing and rejects free text.
                assert next(t for t in listed.tools if t.name=='packet_review').annotations.readOnlyHint
                await call('packet_review',fail=True)
                previews=root/'Packet checks'
                previews.mkdir(exist_ok=True)
                ticket='1234-123456789012abcd'
                f=previews/(ticket+'.review')
                fixture=dict(version=1,mode='partial',paper='Letter',scope='stays',
                      portrait='recorded',landscape='different',
                      checks=[dict(page=1,status='HOLD',topic='contour',part='ssL',end='B')],
                      blocks=[dict(first=1,last=1,section='contents',scale='reference',orientation='portrait',included=True),
                              dict(first=2,last=2,section='printer',scale='gauge',orientation='portrait',included=True),
                              dict(first=3,last=5,section='wrap',part='cs',scale='actual',orientation='portrait',included=False),
                              dict(first=6,last=8,section='strip',part='ssL',scale='actual',orientation='landscape',included=True)])
                f.write_text(json.dumps(fixture),encoding='utf8')
                assert (await call('list_open_bikes'))['windows']==[]
                v=await call('packet_review')
                assert v['previewSheets']==8 and v['outputSheets']==5 and v['status']=='HOLD'
                assert v['checks'][0]['part']=='Non-drive seatstay' and v['ticket']==ticket
                assert v['sections'][2]['output'] is None and v['sections'][3]['output']==[3,5]
                assert v['printer']['landscape']=='different' and v['printer']['actualSizeSheets']==3
                assert v['printer']['missingTestOrientations']==['landscape']
                vs=await call('packet_review',ticket=ticket,limit=1,offset=1)
                assert vs['nextOffset']==2 and len(vs['sections'])==1 and not vs['checks']
                for args in ({'ticket':'../other'},{'limit':0},{'offset':-1}):
                    await call('packet_review',fail=True,**args)
                from mcp.shared.exceptions import McpError
                for args in ({'complete':True},{'file':'test.velo'}):
                    try:
                        await call('packet_review',**args)
                        raise AssertionError('packet checks must never accept paths or completion')
                    except McpError as e:
                        assert 'property names' in str(e)
                f.write_text(json.dumps({**fixture,'private':'Confidential 377'}),encoding='utf8')
                assert 'Confidential' not in await call('packet_review',ticket=ticket,fail=True)
                f.unlink()
                await call('packet_review',fail=True)
                sources=await call('shock_fit')
                assert len(sources['references'])==10 and len(sources['rockShoxSizes'])==4
                assert next(t for t in listed.tools if t.name=='shock_fit').annotations.readOnlyHint
                assert sources['references'][0]['widths']==[32.7,35.2]
                await call('shock_fit',fail=True,reference='current')
                await call('shock_fit',fail=True,reference='fox-x2-cross')
                await call('shock_fit',fail=True,measures={'shaft':12})
                catalog=await call('pivot_bearings')
                assert catalog['scope']=={'builds':29,'inventories':15}
                assert len(catalog['families'])==17 and sum(x['preset'] for x in catalog['families'])==13
                assert [x['family']['code'] for x in catalog['families'][:2]]==['6902','3802']
                assert [x['family']['gramsEach'] for x in catalog['families'][:2]]==[15.85,10.51]
                upper=await call('pivot_bearings',zone='upper',code='3802')
                assert upper['scope']=={'builds':25,'inventories':12}
                assert upper['families'][0]['builds']==11 and upper['families'][0]['inventories']==4
                santa=await call('pivot_bearings',zone='upper',brand='Santa Cruz')
                assert {v['family']['code'] for v in santa['families']}=={'6900','6902'}
                assert all(s['brand']=='Santa Cruz' for s in santa['sources'])
                assert (await call('pivot_bearings',brand='Santa Cruz',model='SB140'))['families']==[]
                assert (await call('pivot_bearings',model='sb140',code='398'))['families'][0]['preset'] is False
                assert (await call('pivot_bearings',model='steezl'))['sources'][0]['frames'][0]['evidence']=='part'
                assert len((await call('pivot_bearings',id=15,od=24,width=5))['families'])==1
                assert 'extended' not in catalog
                extended=await call('pivot_bearings',extended=True)
                assert len(extended['extended']['parts'])==13 and extended['families']==catalog['families']
                variants=await call('pivot_bearings',extended=True,code='6902',width=10)
                assert len(variants['extended']['parts'])==3
                bo=(await call('pivot_bearings',extended=True,code='6902-E-BO'))['extended']['parts']
                assert len(bo)==1 and bo[0]['span']==10 and bo[0]['width']==7 and bo[0]['innerConfirmed']
                for args in [{'od':-7},{'brand':True},{'zone':'hub'},{'sources':'yes'},{'extended':'yes'}]:
                    await call('pivot_bearings',fail=True,**args)
                await call('rocker_study',fail=True)
                await call('arm_study',fail=True)
                assert (await call('list_projects'))['files']==[]
                assert (await call('list_open_bikes'))['windows']==[]
                await call("read_open_bike",fail=True)
                fields=await call("describe_inputs")
                assert '38.1' in fields['g']['yokeFollowBb']
                assert 'footrestLength' in fields['g']['footrestWidth']
                assert 'Manitou' in fields['g']['forkArch']
                presets=await call('list_standards')
                print(len(presets['bikes']),"templates",sum(len(rows)for k,rows in presets.items()if k!='bikes'),"presets")
                dropouts=(await call('list_standards',category='dropout'))['options']
                assert any(r['id']=='dso22' and r['inserts']=='conventional' for r in dropouts)
                yokes=(await call('list_standards',category='yoke'))['options']
                assert any(r['id']=='cobra-v19' for r in yokes)
                inserts=(await call('list_standards',category='insert'))['options']
                assert sum(len(r['allowed']) for r in inserts['drive'])==29
                await release_14(call,listed.tools,root)
                kids=(await call('list_standards',category='bikes'))['options']
                for bike,bsd,wb in [('balance12',203,612),('charger16',305,778.6)]:
                    assert any(b['id']==bike for b in kids)
                    await call('new_bike',bike=bike)
                    kid=(await call('get_design',group='g'))['g']
                    assert kid['frontBsd']==kid['rearBsd']==bsd
                    assert kid['bbPresent']==(bike=='charger16')
                    assert abs((await call('measurements'))['measurements']['wheelbase']-wb)<.06
                    if bike=='charger16':
                        assert kid['forkModel']=='rstF1rst16' and kid['forkArch']=='auto'
                        assert (kid['forkLength'],kid['stanchion'],kid['travel'])==(325,30,60)
                        await call('patch_design',patch={'g':{'forkArch':'front'}})
                        assert (await call('get_design',group='g'))['g']['forkArch']=='front'
                        assert abs((await call('measurements'))['measurements']['wheelbase']-wb)<.06
                        await call('patch_design',patch={'g':{'forkArch':'up'}},fail=True)
                        assert (await call('get_design',group='g'))['g']['forkArch']=='front'
                await call('new_bike',bike='trail',name='Sliding dropout')
                await call('patch_design',patch={'framePart':dict(slot='dropout',id='dso22',insert='DR4137/DR4027')})
                await call('patch_design',patch={'framePart':dict(slot='insert',id='DR4137/DR4146')},fail=True)
                assert (await call('get_design',group='hardware'))['hardware']['choices']['insert']=='DR4137/DR4027'
                await call('patch_design',patch={'framePart':dict(slot='insert',id='DR4145/DR4146',keep='frame')})
                assert (await call('get_design',group='g'))['g']['sliderTravel']==4
                assert next(y for y in yokes if y['id']=='strato-mtb-t47')['bbReferenceOd']==38.1
                await call('patch_design',patch={'framePart':dict(slot='yoke',id='strato-mtb-t47')})
                assert (await call('get_design',group='g'))['g']['yokeOffset']==0.95
                await call('patch_design',patch={'choices':{'shell':'t4773'}})
                assert (await call('get_design',group='g'))['g']['yokeOffset']==6.35
                await call('patch_design',patch={'choices':{'shell':'bsa73'}})
                for offset in [6.35, 0, -2.5, 6.35]:
                    before_yoke=(await call('get_design',group='g'))['g']
                    offset_patch={'g':{'yokeOffset':offset}}
                    await call('preview_changes',patch=offset_patch)
                    assert (await call('get_design',group='g'))['g']==before_yoke
                    await call('patch_design',patch=offset_patch)
                    yoke_g=(await call('get_design',group='g'))['g']
                    assert abs(yoke_g['yokeLength']-95.583-offset)<1e-6
                    assert yoke_g['yokeOffset']==offset and yoke_g['yokeWidth']==48
                    ends=[f for f in (await call('hardware_fit'))['fits'] if f['spec']['end']=='B']
                    assert {f['spec']['id'] for f in ends}=={'cs','csL'}
                    for f in ends:
                        ref=f['reference']
                        assert abs((ref['x']**2+ref['y']**2)**.5-yoke_g['yokeLength'])<1e-6
                        assert abs(ref['z'])==48
                await call('patch_design',patch={'framePart':dict(slot='yoke',id='cobra-v9',bothSides=True)})
                joint_set=(await call('get_design',group='stayJoints'))['stayJoints']
                ends=[j for j in joint_set if j['end']=='B']
                assert {j['id'] for j in ends}=={'cs','csL'} and all(j['draft'] for j in ends)
                fitted=[f for f in (await call('hardware_fit'))['fits'] if f.get('yokeAxis')]
                assert len(fitted)==2 and all(f['axis']['z']==0 and f['axis']==f['yokeAxis'] for f in fitted)
                next(j for j in ends if j['id']=='cs')['bbMiterOd']=42.0
                await call('patch_design',patch={'stayJoints':joint_set})
                fitted=[f for f in (await call('hardware_fit'))['fits'] if f.get('yokeAxis')]
                drive=next(f for f in fitted if f['spec']['id']=='cs')
                assert drive['spec']['bbMiterOd']==42 and any('Measured miter' in msg for msg in drive['holds'])
                assert 'bbMiterOd' not in next(f for f in fitted if f['spec']['id']=='csL')['spec']
                await call('patch_design',patch={'framePart':dict(slot='yoke',id='cobra-v19',bothSides=True)},fail=True)
                assert len([f for f in (await call('hardware_fit'))['fits'] if f.get('yokeAxis')])==2
                await call('patch_design',patch={'framePart':dict(slot='yoke',id='cobra-v19')})
                await call('riding_setup',action='duplicate',name='Softer fork')
                setups=await call('get_design',group='setups')
                assert setups['active']=='Softer fork' and setups['locked']
                await call('patch_design',patch={'g':{'reach':610}},fail=True)
                await call('riding_setup',action='switch',name='Original')
                await call('riding_setup',action='remove',name='Softer fork')
                await call('riding_setup',action='unlock')
                assert not (await call('get_design',group='setups'))['locked']
                hubs=(await call('list_standards',category='hub'))['options']
                assert next(row for row in hubs if row['id']=='boost')['g']['hubWidth']==148
                stems=(await call('list_standards',category='stem'))['options']
                sizes={row['id']:row['g'] for row in stems if row['id'].startswith('enve-')}
                assert set(sizes)=={f'enve-{family}-{size}' for family in ['aero','high'] for size in range(80,131,10)}
                aero=await call('new_bike',name='Fit check',bike='road',choices={'stem':'enve-aero-100'})
                assert aero['measurements']['stemFitStack']==8.2
                trial=await call('preview_changes',patch={'choices':{'stem':'enve-high-100'}})
                assert trial['result']['measurements']['stemFitReach']==97.3
                assert trial['result']['measurements']['stemFitStack']==46.2
                assert trial['result']['measurements']['barY']>aero['measurements']['barY']
                assert (await call('get_design',group='g'))['g']['stemStack']==8.2
                spec=dict(group='stem',name='Test rise',basis='measured',source='Bench sample')
                for bad in [dict(stemReach=91),dict(stemStack=35),dict(stemReach=91,stemStack=35)]:
                    await call('preview_custom_component',**spec,values=bad,fail=True)
                conventional=await call('preview_custom_component',**spec,values=dict(stem=90,stemAngle=6))
                assert conventional['component']['patch']['g']['stemReach']==0
                assert conventional['component']['patch']['g']['stemStack']==0
                exact=await call('preview_custom_component',**spec,values=dict(stem=90,stemAngle=6,stemReach=91,stemStack=35))
                assert exact['component']['patch']['g']['stemReach']==91 and not exact['saved']
                await call('new_bike',bike='trail',name='Accessory and extra tube study')
                for tool in ('derive_stay_bends','preview_bottle_bosses','preview_bag_bosses'):
                    assert next(t for t in listed.tools if t.name==tool).annotations.readOnlyHint
                before=await call('get_design',group='tubes',tube='cs')
                dies=(await call('list_tooling'))['dies']
                bends=await call('derive_stay_bends',tube='cs',dieIds=[dies[0]['id']],count=1)
                assert bends['tested']>0 and bends['options'] and len(bends['options'][0]['hands'])==2
                assert before==await call('get_design',group='tubes',tube='cs')
                await call('derive_stay_bends',tube='cs',dieIds=['missing'],fail=True)
                extra=[dict(id='x1',a=dict(tube='st',at=260),b=dict(tube='dt',at=416))]
                mounts=[dict(tube='dt',offset=125,mockup=True,load='brad',width=62,length=150,base=43,rail=2,slide=16)]
                await call('patch_design',patch=dict(extraTubes=extra,mounts=mounts,bags=[dict(kind='bar',grams=208)]))
                assert (await call('get_design',group='extraTubes'))['extraTubes']==extra
                assert (await call('get_design',group='bags'))['bags'][0]['grams']==208
                values=await call('measurements')
                assert values['tubes']['x1']['receiverA']=='st' and values['tubes']['x1']['receiverB']=='dt'
                assert values['bags'][0]['liters']>0
                assert values['mounts'][0]['marks']==[] and len(values['mounts'][0]['proposed'])==2
                await call('preview_bottle_bosses',row=2,fail=True)
                draft=await call('preview_bottle_bosses',row=1)
                assert draft['added']==2 and (await call('get_design',group='mounts'))['mounts'][0]['mockup']
                await call('patch_design',patch=draft['patch'])
                assert len((await call('measurements'))['mounts'][0]['marks'])==2
                await call('preview_bottle_bosses',fail=True)
                await call('patch_design',patch={'extraTubes':[],'mounts':[],'bags':[]})
                assert 'x1' not in (await call('get_design',group='tubes'))['tubes']
                custom=dict(kind='custom',width=55,points=[dict(x=x,y=y,r=9) for x,y in ((65,260),(145,260),(155,355),(55,355))],
                    attachments=[dict(kind='bolts',tube='dt',at=275,count=2,width=26,color='#223344',pitch=64)])
                await call('patch_design',patch={'bags':[custom]})
                bag=(await call('get_design',group='bags'))['fit'][0]
                assert len(bag['ties'])==2 and bag['area']>0 and len(bag['path'])==8
                # A wrap between bolt centers contacts the continuous rail.
                # Preserve the supplied stations and surface both conflicts.
                wrap=dict(kind='wrap',tube='dt',at=307,count=1,pitch=64,width=16,below=True,color='#203040')
                other=dict(kind='partial',attachments=[wrap])
                await call('patch_design',patch={'bags':[custom,other]})
                plate,strap=(await call('get_design',group='bags'))['fit']
                assert [t['station'] for t in plate['ties']]==[275,339]
                assert [t['station'] for t in strap['ties']]==[307]
                assert all(any('Overlaps bag' in w for w in p['warnings']) for p in [plate,strap])
                error=await call('preview_bag_bosses',bag=1,attachment=1,fail=True)
                assert 'overlaps this mounting plate' in error
                assert not (await call('get_design',group='mounts'))['mounts']
                await call('patch_design',patch={'bags':[custom]})
                print('PASS overlapping bag contacts keep their stations and block the boss proposal')
                proposal=await call('preview_bag_bosses',bag=1,attachment=1)
                assert proposal['added']==2 and not (await call('get_design',group='mounts'))['mounts']
                await call('patch_design',patch=proposal['patch'])
                assert (await call('preview_bag_bosses',bag=1,attachment=1))['reused']==1
                await call('preview_bag_bosses',bag=1,attachment=2,fail=True)
                print('PASS AI stay proposals, extra members, bag shape, cargo mock-ups and insertion')
                start=await call('new_bike',name="Test bike",bike="trail")
                base=start["measurements"]["reach"]
                g=(await call('get_design',group='g'))["g"]
                assert (await call('get_design',group='hoods'))['hoods']==[]
                style=(await call('get_design',group='style'))['style']
                stamp={'style':{'decalSvg':'<svg viewBox="0 0 80 8"><path d="M0 0L1 3L4 3Z"/></svg>','decalHeight':23,'decalOffset':52}}
                proof=(await call('preview_changes',patch=stamp))['downTubeDecal']
                assert proof['artChanged'] and proof['widthMm']==230 and proof['fromBbPercent']==52
                assert (await call('get_design',group='style'))['style']==style
                await call('patch_design',patch=stamp)
                art=(await call('get_design',group='style'))['style']
                assert art['decalArt']['root']['children'][0]['tag']=='path' and art['decalMode']=='original' and 'decalSvg' not in art
                await call('patch_design',patch={'style':{'decalSvg':'<svg viewBox="0 0 1 1"><script/></svg>'}},fail=True)
                assert (await call('get_design',group='style'))['style']==art
                assert (await call('preview_changes',patch={'style':{'decalSvg':None}}))['downTubeDecal']['widthMm'] is None
                await call('patch_design',patch={'style':{'decalSvg':'<svg viewBox="0 0 80 8"><path d="M11"/></svg>'}},fail=True)
                dims={'decalSvg':'<svg width="240mm" height="20mm" viewBox="0 0 120 10"><path font-size="13" d="M0 0L50 0L50 10Z"/></svg>'}
                proof=(await call('preview_changes',patch={'style':dims}))['downTubeDecal']
                assert abs(proof['widthMm']-240)<1e-7 and abs(proof['fileHeightMm']-20)<1e-7
                scaled=(await call('preview_changes',patch={'style':{**dims, 'decalHeight':15}}))['downTubeDecal']
                assert abs(scaled['widthMm']-180)<1e-7 and abs(scaled['fileHeightMm']-20)<1e-7
                badge={'badgeSvg':'<svg width="34mm" height="44mm" viewBox="0 0 17 22"><rect width="17" height="22"/></svg>','badgeAt':42}
                stamp=(await call('preview_changes',patch={'style':badge}))['headBadge']
                assert abs(stamp['widthMm']-34)<1e-7 and stamp['fromTopPercent']==42 and stamp['face']=='front'
                await call('patch_design',patch={'style':badge})
                applied=(await call('get_design',group='style'))['style']
                assert applied['decalArt']==art['decalArt'] and applied['badgeArt']['name']=='Badge.svg'
                assert (await call('preview_changes',patch={'style':{'badgeSvg':None}}))['headBadge']['mode']=='off'
                await call('undo_change')
                assert (await call('get_design',group='style'))['style']==art
                await call('undo_change')
                assert (await call('get_design',group='style'))['style']==style
                weights=await call('get_design',group='weights')
                estimate=weights['estimate']
                assert weights['weights']=={} and weights['unit']=='g'
                assert abs(estimate['frame']+estimate['parts']-start['measurements']['completeBikeMass'])<.01
                assert next(r for r in estimate['items'] if r['key']=='post')['grams']==498
                trial=await call('preview_changes',patch={'weights':{'frame':2140,'pedals':0}})
                assert trial['changed']['componentMass']['delta']==-370
                assert (await call('get_design',group='weights'))==weights
                await call('patch_design',patch={'weights':{'frame':2140,'pedals':0}})
                assert (await call('measurements',keys=['bareFrameMass']))['values']['bareFrameMass']==2140
                await call('patch_design',patch={'weights':{'frame':None,'pedals':None}})
                assert (await call('get_design',group='weights'))==weights
                lengths=(await call('measurements'))['tubes']
                dt=lengths['dt']
                assert dt['miterToMiter']<dt['tipToTip']<=dt['developed']
                assert abs(dt['tipToTip']-dt['miterToMiter']-dt['cutDepthA']-dt['cutDepthB'])<1e-6
                assert lengths['cs']['miterToMiter'] is None and lengths['cs']['rootToEnd'] is not None
                assert lengths['bb']['tipToTip']==73 and lengths['bb']['miterToMiter'] is None
                mill=(await call('miter_setups',tube='dt'))['passOrder']
                assert not mill['holds'] and [r['code'] for r in mill['steps']]==['A1','A2','B']
                bb,relief,head=mill['steps']
                assert bb['roll'] is None and bb['tilt']=='level'
                assert relief['roll']=={'direction':'CW','degrees':90,'beforeSingle':'9:00','beforeDouble':'12:00'}
                assert head['move']=='swap' and head['roll']['direction']=='none' and head['roll']['degrees']==0
                assert head['tiltReverses'] and head['single']=='12:00' and head['double']=='9:00'
                assert head['holeSaw']==57 and abs(head['included']+head['offSquare']-90)<1e-5
                reverse=(await call('miter_setups',tube='dt',firstEnd='B'))['passOrder']
                assert [r['code'] for r in reverse['steps']]==['B','A1','A2']
                assert [r['roll']['direction'] for r in reverse['steps'][1:]]==['CCW','CW']
                await call('miter_setups',tube='tt',firstEnd='C',fail=True)
                contour=await call('miter_setups',tube='tt',saws={'mode':'rack','rack':[20]})
                hand=contour['passOrder']['steps'][-1]
                assert not contour['ends'][-1]['instructions']
                nominal=contour['ends'][-1]['setups'][0]
                assert nominal['profileOnly'] and nominal['holeSaw']['kind']=='taper'
                assert not set(nominal)&{'tilt','angle','stripe','rise','offset','axis','drive'}
                assert hand['manual'] and hand['roll'] is None and not set(hand)&{'tilt','single','double','included','holeSaw'}
                assert (await call('miter_setups',tube='ss'))['passOrder']['firstEnd']=='B'
                angle=await call('preview_changes',patch={'g':{'seatLength':425}},workshop=True,tube='tt')
                assert angle["workshop"]["orientationChanges"]==[{'tube':'tt','end':'B','pass':1}]
                assert angle['workshop']['sawMode']=='metric'
                assert (await call('get_design',group='g'))['g']['seatLength']==g['seatLength']
                await call('patch_design',patch={'g':{'csRoot':34}})
                diff=(await call('compare_design',workshop=True,tube='cs'))['workshop']
                assert diff['blanks']['cs']['after']['hold'] and 'bends' not in diff['blanks']['cs']['after']
                assert 'passes' not in diff['miters'][0]['after'] and diff['miters'][0]['after']['hold']
                held=await call('miter_setups',tube='cs')
                assert held['passOrder']['holds'] and not held['passOrder']['steps']
                failed=held['ends'][0]
                assert failed['issue'] and not failed['setups'] and not failed['instructions']
                assert failed['longestTip'] is None and failed['maxGrip'] is None and failed['deepestCut'] is None
                assert failed['coverage']['sectors'][0]['cause']=='face'
                proposals=await call('preview_stay_joint',tube='cs',clear=20,range=32,step=0.5,bends=True)
                assert proposals['current']['root']==34
                assert any(t['applicable'] and t['meetsGap'] for t in proposals['options'])
                assert (await call('get_design',group='g'))['g']['csRoot']==34
                await call('preview_stay_joint',tube='tt',fail=True)
                await call('undo_change')
                assert (await call('get_design',group='g'))['g']['csRoot']==g['csRoot']
                pad=dict(id='cs',od=38.1,width=40,inner=-12,x=g['csEndX'],y=g['csEndY'],clock=0,arc=150,thickness=2)
                assert next(t for t in listed.tools if t.name=='trace_hood').annotations.readOnlyHint
                assert next(t for t in listed.tools if t.name=='trace_joint').annotations.readOnlyHint
                centers=dict(id='cs',end='B',kind='plug',face=[-96,12,48],limit=[-108,16,51],diameter=17.04,gap=.25)
                c=await call('trace_joint',**centers)
                assert c['depth']==13 and c['engagement']==12.75 and c['affected']==['cs','csL']
                assert len(c['fits'])==2 and all(j['draft'] for j in c['patch']['stayJoints'])
                socket=await call('trace_joint',**{**centers,'kind':'socket','limit':[-84,8,45],'diameter':19.2,'wall':1.9})
                assert socket['axis']==c['axis'] and socket['sideChange']==-3
                await call('trace_joint',**{**centers,'id':'ss'},fail=True)
                await call('trace_joint',**{**centers,'limit':[-87,8]},fail=True)
                assert not (await call('hardware_fit'))['fits']
                marks=[[22,-18],[40,0],[22,18],[32.8,14.4]]
                fit=await call('trace_hood',points=marks,diameter=36)
                assert fit['peakError']<1e-7 and fit['body']['od']==36 and fit['arc']==180
                assert fit['center']['x']==22 and fit['center']['y']==0
                await call('trace_hood',points=marks,diameter=30,fail=True)
                await call('trace_hood',points=[[1,3],[1,5],[1,7]],fail=True)
                assert (await call('get_design',group='hoods'))['hoods']==[]
                view=await call('preview_flange',pad=pad,mirror=True)
                assert len(view['preview'])==2 and view['patch']['hoods'][0]['draft']
                await call('patch_design',patch=view['patch'])
                assert not (await call('miter_setups',tube='cs'))['ends'][0]['instructions']
                trial=await call('hardware_fit',landing=dict(id='cs',angle=2.5,out=2,back=12))
                center=trial['rows']['cs']['hood']['landing']
                assert abs(center['angle']-2.5)<1e-4 and abs(center['out']-2)<1e-4
                assert trial['patch']['hoods'][0]['draft']
                assert (await call('get_design',group='g'))['g']==g
                await call('undo_change')
                joint=dict(id='cs',end='A',kind='socket',datum='part',depth=8,gap=.1,diameter=17,wall=1,draft=True)
                before=await call('hardware_fit')
                preview=await call('preview_changes',patch={'stayJoints':[joint]})
                f=preview['hardwareFit']['fits'][0]
                assert f['holds'] and abs(f['shift']+7.9)<1e-6 and f['face']==before['rows']['cs']['a']
                assert (await call('hardware_fit'))['fits']==[]
                await call('patch_design',patch={'stayJoints':[joint]})
                assert (await call('get_design',group='stayJoints'))['stayJoints'][0]['kind']=='socket'
                assert (await call('hardware_fit'))['rows']['cs']['tipSpan'] is None
                await call('hardware_fit',landing=dict(id='cs',angle=0),fail=True)
                await call('undo_change')
                assert g['hubWidth']==148 and g['frontHub']==110 and g['postTravel']==180
                assert not start['issues']
                await call('slider_range',fail=True)
                slider=await call('slider_range',model='custom',angle=-6,at=0,travel=20,position=17)
                assert slider['maxDrift']<1e-6 and slider['trial']['chainstay']>slider['base']['chainstay']+15
                assert slider['patch']['g']['sliderPosition']==17
                tools=await call('list_tooling')
                assert tools['source'].startswith('Built-in') and len(tools['dies'])>=9
                fixture=await call('fixture_setup')
                assert abs(fixture['axle']['span']-148)<1e-7 and len(fixture['readings'])==6
                trial=await call('preview_die_setup',tube='csL',dies=['R110','R115 · nominal'],reverse=True,lead=20)
                assert trial['patch']['tubes']['cs']['bends'][0]['radius']==110
                assert trial['schedule']['rows'][0]['machine']['die']=='R115 · nominal'
                assert (await call('get_design',group='tubes',tube='cs'))['profile']['bends'][0]['radius']==115
                await call('preview_die_setup',tube='ss',dies=['bad',''],fail=True)
                await call('patch_design',patch={'mounts':[{'tube':'dt','offset':20,'cargo':False}]})
                assert len((await call('get_design',group='mounts'))['mounts'])==1
                assert len((await call('measurements'))['mounts'][0]['marks'])==2
                assert (await call('boss_layout',row=1))['ranges']
                await call('boss_layout',row=2,fail=True)
                await call('patch_design',patch={'mounts':[]})
                fittings=await call('preview_fittings',add=[{'kind':'port','tube':'dt','offset':90,'clock':90,'length':25,'width':8}])
                row=fittings['placements'][0]
                assert row['mark']['clockB']==270 and row['band']>0
                assert (await call('get_design',group='routes'))['routes']==[]
                await call('patch_design',patch=fittings['patch'])
                assert abs((await call('measurements'))['routes'][0]['mark']['b']-90)<1e-6
                await call('preview_fittings',add=[{'tube':'bad'}],fail=True)
                await call('patch_design',patch={'routes':[]})
                relief=await call('preview_reliefs',add=[{'tube':'csL','offset':135,'fromB':True,'outside':True,'widthMode':True,'size':32,'depth':4}])
                row=relief['placements'][0]
                assert row['mark']['edgeB']==135 and row['diameter']==68
                assert (await call('get_design',group='reliefs'))['reliefs']==[]
                await call('patch_design',patch=relief['patch'])
                assert (await call('measurements'))['reliefs']==relief['placements']
                await call('preview_reliefs',add=[{'tube':'tt'}],fail=True)
                await call('patch_design',patch={'reliefs':[]})
                fit=await call("fit_limits",width=66,diameter=754,target=5)
                assert len(fit["contacts"])==7 and fit["maxWidth"]>0 and fit["fixedFrame"]
                await call("fit_limits",width=-5,fail=True)
                curve=await call("travel_curve",rearDia=714,steps=5)
                assert len(curve["rows"])==6 and curve["bottom"]["headAngle"]>curve["extended"]["headAngle"]
                assembly=await call("compare_build",choices={"post":"v3-31.6-150","fork":"lyrik150","rear":"mx25"})
                assert assembly["fixed"] and assembly["audit"]["maxDrift"]<.001
                assert assembly["parts"]["post"]=="v3-31.6-150" and assembly["after"]["metrics"]["complete"]>0
                await call("compare_build",choices={"hub":"boost"},fail=True)
                swap=await call("frame_swap",choices={"fork":"lyrik150","rear":"mx25"})
                assert swap['checks']['maxDrift']<.001 and swap['patch']['g']['frontMode']=='stack'
                assert abs(swap['changes']['headLength']['delta'])<.001
                await call("frame_swap",choices={"hub":"boost"},fail=True)
                saddle=await call("saddle_trial",postSetback=0,saddleTilt=2,holdContact=True,minimum=-60,maximum=60)
                assert saddle['withinLimits'] and saddle['marked'] and abs(saddle['change']['saddleX'])<1e-6
                await call("saddle_trial",minimum=4,maximum=-4,fail=True)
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
                assert form['cutLength']>=form['total']-1e-7 and form['cutLength']<form['total']+.0100001
                test=await call('bend_schedule',tube='tt',reserve=10)
                assert test['placement']['margin']==10 and test['placement']['balance'] is None
                await call('bend_schedule',tube='tt',reserve=-1,fail=True)
                position=0
                for item in form["rows"]:
                    position+=item["stockTurn"]
                    assert abs((position-item['stripeClock']+180)%360-180)<1e-5
                    assert abs((position+item['blankClock']-270+180)%360-180)<1e-5
                layout=await call('stay_slayer')
                assert len(layout['pairs'])==2 and not layout['settings']['rod'] and layout['settings']['pinned']
                bars=await call('stay_slayer',rod=True,rodOd=10)
                for pair in bars['pairs']:
                    a=pair['sides'][0]
                    assert abs(a['scale']-a['aToJoint']-5)<.00001
                setups=(await call('miter_setups',tube='tt'))['ends']
                assert setups[0]['setups'][0]['holeSaw']['kind']=='exact'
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
                shop={k:v for k,v in tools.items() if k!='source'}
                shop['dies'][0].update(comp=1,percent=10,adjust=-3,note='private')
                shop['chosen']['cs']=shop['dies'][0]['id']
                shop['jig'].update(mirror=True,htx=5,raw=73.5,adapter=74,bare=True,range={'htx':{'hi':5}})
                def publish(token):
                    (shared/'a-1.json').write_text(json.dumps(dict(window='a-1',doc=doc,token=token,shop=shop)))
                publish('old')
                assert len((await call("list_open_bikes"))['windows'])==1
                await call("read_open_bike")
                fields=await call('component_fields',group='headset')
                assert fields['current']['lowerStack']==doc['design']['g']['lowerStack']
                assert set(fields['current'])=={'steerer','crownRace','upperStack','lowerStack','upperBore','lowerBore'}
                part={"group":"headset","name":"Cane Creek Hellbender 70 Slam","partNumber":"BAA2160K","basis":"manufacturer","source":"https://www.canecreek.com/products/hellbender-70-slam","notes":"ZS44/28.6 | ZS56/40. Confirm lower stack separately.","values":{"upperStack":2,"upperBore":44,"lowerBore":56,"steerer":28.6,"crownRace":40}}
                for bad in [{'values':{'reach':1}}, {'values':{'lowerBore':-7}}, {'values':{'upperStack':None}}, {'source':'javascript:alert(1)'}, {'name':''}, {'grams':-2}]:
                    await call('preview_custom_component',fail=True,**(part|bad))
                for group in json.loads(Path('src/component_fields.json').read_text(encoding='utf-8')):
                    info=await call('component_fields',group=group)
                    assert all(v is not None for v in info['current'].values()),group
                    await call('preview_custom_component',group=group,name='Bench test',source='Sample',basis='measured',values=info['current'])
                trial=await call('preview_custom_component',**part,grams=99)
                assert trial['component']['patch']['weights']=={'headset':99}
                fresh=await call('preview_custom_component',**part)
                assert fresh['retained']=={'lowerStack':fields['current']['lowerStack']}
                assert not fresh['applied'] and not fresh['saved'] and not fresh['tubeProfilesChanged']
                assert 'lowerStack' not in fresh['component']['patch']['g']
                assert (await call('get_design',group='g'))['g']==doc['design']['g']
                await call('propose_custom_component',previewId=trial['previewId'],fail=True)
                publish('stale')
                await call('propose_custom_component',previewId=fresh['previewId'],fail=True)
                publish('old')
                await call('read_open_bike')
                trial=await call('preview_custom_component',**part)
                await call('patch_design',patch=patch)
                await call('undo_change')
                await call('propose_custom_component',previewId=trial['previewId'],fail=True)
                trial=await call('preview_custom_component',**part)
                answer=await call('propose_custom_component',previewId=trial['previewId'])
                assert answer['status']=='waiting for review' and not answer['saved']
                offer=shared/'a-1.proposal'
                suggestion=json.loads(offer.read_text(encoding='utf-8'))
                assert suggestion['component']==trial['component']==suggestion['doc']['hardware']['components']['headset']
                assert suggestion['doc']['design']['tubes']==doc['design']['tubes']
                assert suggestion['doc']['design']['g']['upperStack']==2
                await call('propose_custom_component',previewId=trial['previewId'],fail=True)
                offer.unlink()
                tube=json.loads(Path('docs/mcp-examples.json').read_text(encoding='utf-8'))['preview_tube_profile']
                partial=tube|{'partNumber':'ZONI14OV410','missing':['Position and orientation of the 17 × 26 oval']}
                blocked=await call('preview_tube_profile',**partial)
                assert not blocked['ready'] and 'previewId' not in blocked and blocked['missing']==partial['missing']
                incomplete=tube|{'sections':[tube['sections'][0],{'at':410,'shape':'box','h':18,'w':15}]}
                assert 'radius' in (await call('preview_tube_profile',**incomplete))['missing'][0]
                for change in [dict(units='in'),dict(stock=360),dict(basis='manufacturer',source='file:///tmp/anything'),
                              dict(sections=tube['sections'][::-1]),dict(tube='bb')]:
                    await call('preview_tube_profile',fail=True,**(tube|change))
                try:
                    await call('preview_tube_profile',**tube,bends=[])
                    raise AssertionError('profile proposals must never accept bend changes')
                except McpError as e:
                    assert 'property names' in str(e)
                test=tube|dict(wallType='butted',startButt=dict(length=70,transition=22,wall=1),endButt=dict(length=44,transition=16,wall=.9))
                rev=await call('preview_tube_profile',**test)
                dims=rev['tubeProfile']['patch']['tubes']['cs']
                assert [dims[k] for k in ['la','lb','ta','tb','wa','wb']]==[44,70,16,22,.9,1]
                await call('preview_tube_profile',**partial)
                await call('propose_tube_profile',previewId=rev['previewId'],fail=True)
                preview=await call('preview_tube_profile',**tube)
                assert not preview['applied'] and preview['reversedFromSource']
                assert preview['ready'] and not preview['saved'] and preview['cropDefaulted']
                assert not offer.exists() and (await call('get_design',group='tubes'))['tubes']==doc['design']['tubes']
                await call('propose_custom_component',previewId=preview['previewId'],fail=True)
                publish('stale')
                await call('propose_tube_profile',previewId=preview['previewId'],fail=True)
                publish('old')
                answer=await call('propose_tube_profile',previewId=preview['previewId'])
                assert answer['status']=='waiting for review' and not answer['saved']
                proposal=json.loads(offer.read_text(encoding='utf-8'))
                assert proposal['tubeProfile']==preview['tubeProfile'] and 'component' not in proposal
                installed=proposal['doc']['design']['tubes']['cs']
                assert [r['at'] for r in installed['sections']]==[0,300,410]
                assert installed['h']==12.5 and installed['w2']==22.2 and installed['sectionRef']['from']=='B'
                assert installed['bends']==doc['design']['tubes']['cs']['bends']
                assert proposal['doc']['version']==3
                offer.unlink()
                await call('propose_tube_profile',previewId=preview['previewId'],fail=True)
                exposed=await call('list_tooling')
                assert exposed['source']=='Shared workshop' and 'note' not in exposed['dies'][0]
                linked=await call('preview_die_setup',tube='cs',useDefaults=True)
                row=linked['schedule']['rows'][0]
                assert abs(row['machine']['scale']-row['turn']*1.1-1)<1e-7
                assert abs(row['machine']['pointer']-row['mark']+3)<1e-7
                active=await call('fixture_setup')
                assert active['orientation']=='Drive side in' and active['shell']['shimsPerSide']==1
                assert active['warnings'][0].startswith('H1')
                assert active['system']=='creator'
                for family in ('arctos','anvil','pithy','level','sputnik','engin','benchmark'):
                    rig=await call('fixture_setup',system=family)
                    assert rig['axes']=='Level X/Y' and rig['readings'][0]['correction']==0
                    assert rig['readings'][3]['reading']==-rig['points']['rear'][0]
                    assert rig['readings'][4]['reference']==rig['points']['rear'][1]
                arm=await call('fixture_setup',system='anvil2',normal=3,extension=7)
                assert arm['readings'][4]['unit']=='deg'
                assert (await call('fixture_setup'))==active
                assert abs(active['readings'][0]['reading']-active['readings'][0]['reference']-5)<1e-7
                await call("patch_design",patch=patch)
                publish('new')
                await call('list_tooling',fail=True)
                await call('propose_changes',fail=True,summary='Reject stale revision')
                await call("read_open_bike")
                await call("patch_design",patch=patch)
                await call("propose_changes",summary='Longer cockpit')
                await call("propose_changes",fail=True,summary='Reject duplicate proposal')
                suggestion=json.loads((shared/'a-1.proposal').read_text(encoding="utf-8"))
                assert suggestion['doc']['design']['g']['reach']==base+7.5
                assert json.loads(path.read_text(encoding="utf-8"))==doc
                await call('suspension_report',fail=True)
                await call('rocker_study',hardware={'plates':{}},fail=True)
                await call('arm_study',members={'AB':{}},fail=True)
                # Private fixture study. Never modify the shared workshop.
                await call('new_bike',bike='trail',name='Fork study')
                base_fork=await call('fork_setup')
                assert not base_fork['custom'] and base_fork['lengthReading'] is None
                fork_patch={'forkBuild':{'kind':'unicrown','lower':True,'dropout':'barrel'}}
                await call('preview_changes',patch=fork_patch)
                assert (await call('get_design',group='forkBuild'))['forkBuild'] is None
                await call('patch_design',patch=fork_patch)
                info=await call('fork_setup')
                assert set(info['members'])=={'fs','fb','fbL'}
                assert abs(info['direct']**2-info['offset']**2-info['axial']**2)<1e-5
                assert info['members']['fb']['bReceiver']=='fs'
                assert info['members']['fb']['aReceiver']=='forkBoss'
                assert abs(info['members']['fb']['a']['drive']+info['members']['fbL']['a']['drive'])<1e-5
                diagonal=await call('fork_setup',reference='direct')
                assert diagonal['jig']['reference']=='direct' and diagonal['lengthReading'] is None
                assert (await call('fork_setup'))==info
                assert (await call('get_design',group='forkBuild'))['stock']['fb']['h']==22.2
                for side in ['fb','fbL']:
                    assert len((await call('miter_setups',tube=side))['ends'])==2
                    plan=await call('bend_schedule',tube=side,reverse=True)
                    assert len(plan['rows'])==2 and plan['from']=='B'
                await call('patch_design',patch={'forkBuild':{'kind':'segmented'}})
                assert (await call('fork_setup'))['members']['fcL']['bReceiver']=='fbL'
                await call('patch_design',patch={'forkBuild':None})
                assert not (await call('fork_setup'))['custom']
                await call('undo_change')
                assert (await call('fork_setup'))['custom']
                born=await call('new_bike',layout='horst',bike='trail',name='Private linkage test')
                assert 139<born['measurements']['rearTravel']<141
                spec=await call('get_design',group='linkage')
                b=spec['linkage']['points']['B']
                assert 'R' not in spec['linkage']['points']
                graph=await call('check_graph',**plot)
                trial=graph['rows'][0]
                assert trial['at']==50 and abs(trial['given']-2.6)<1e-7 and abs(trial['calc']-2.526)<.002
                assert trial['status']=='Review' and graph['pixels']==1
                for bad in [{'channel':'other'},{'xTicks':[[0,0],[17,100]]},{'pixels':0},{'points':[[-1,4]]},{'points':[[100,200]]*129}]:
                    await call('check_graph',**(plot|bad),fail=True)
                basis=await call('suspension_report',samples=3,normcalc=True,readings=[dict(at=27.5)])
                for channel,expected in [('squat',90.4453312826669),('rise',51.49838114487701)]:
                    assert abs(basis['readings'][0]['normcalc'][channel]-expected)<1e-7
                    value=await call('check_graph',**(plot|dict(channel=channel,normcalc=True,yTicks=[[450,0],[50,150]])))
                    assert value['normcalc'] and abs(value['rows'][0]['calc']-expected)<1e-7
                normal=await call('suspension_report',samples=3,readings=[dict(at=27.5)])
                assert 'normcalc' not in normal['readings'][0]
                assert {k:v for k,v in basis['readings'][0].items() if k!='normcalc'}==normal['readings'][0]
                await call('suspension_report',samples=2,normcalc=True,readings=[dict(at=10,fork=3)],fail=True)
                paper=await call('pivot_board',readings=[
                  {'point':'R','axis':'shockPercent','at':30},
                  {'point':'F','axis':'eye','at':210,'measured':[-27,358]}])
                assert paper['board']['fixed']==['A','D','E']
                assert [q['key'] for q in paper['board']['cards']]==['AB','BCR','DCF']
                assert paper['checks'][0]['expected']==paper['poses'][1]['points']['R']
                assert abs(paper['checks'][0]['travel']-45.621)<0.001
                assert abs(paper['checks'][1]['distance']-2**0.5)<1e-5
                assert paper['checks'][1]['delta'][1]<0
                for row in [{'point':'J','axis':'eye','at':170},{'point':'C','axis':'shock','at':56}]:
                    await call('pivot_board',readings=[row],fail=True)
                assert (await call('get_design',group='linkage'))==spec
                setup={'plates':{'enabled':True,'seats':{'D':{'shift':2}}},'banks':{'C':{'bearing':'6802'}}}
                await call('shock_fit',fail=True,reference='current')
                await call('shock_fit',fail=True,reference='fox-x2-cross',measures={'collar':22})
                comparison=await call('shock_fit',reference='fox-x2-cross',measures={'drive':32.7,'other':35.2})
                assert comparison['preview'] and not comparison['saved'] and len(comparison['positions'])==4
                assert 'drive' not in comparison['fit']['unknown'] and 'length' in comparison['fit']['unknown']
                assert comparison['positions'][3]['reservoir']['status']=='Overlap'
                assert await call('get_design',group='linkage')==spec
                candidate=comparison['positions'][1]['patch']
                await call('preview_changes',patch=candidate)
                await call('patch_design',patch=candidate)
                again=await call('shock_fit',reference='current',measures={'drive':None})
                assert again['current']['flipped'] and 'drive' in again['fit']['unknown']
                assert not (await call('shock_fit',reference='rs-coil-trunnion'))['fit']['listed']
                active=await call('suspension_report',samples=3)
                assert active['assumptions']['hardware']=='fox-x2-cross'
                assert active['hardware']['shockFit']['values']['drive']==32.7
                await call('undo_change')
                assert await call('get_design',group='linkage')==spec
                assert next(t for t in listed.tools if t.name=='arm_study').annotations.readOnlyHint
                assert not next(t for t in listed.tools if t.name=='export_arm_guide').annotations.readOnlyHint
                arms=await call('arm_study')
                assert arms['available']==['AB','BC'] and arms['armTubes']==[]
                request=json.loads((Path(__file__).resolve().parents[1]/'packaging/arm-practice.json').read_text('utf8'))
                sample_arms=request['patch']['linkage']['hardware']['members']
                for bad in [{'members':{}},{'members':{'JH':{}}},{'arm':'X'},{'side':'left'},{'detail':'no'},{'detail':True},
                            {'members':{'AB':{'drive':{'bends':[{'at':20,'radius':0}]}}}},{'members':{'AB':{'x':2}}},
                            {'arm':'AB','joint':'C','side':'non-drive'}]:
                    await call('arm_study',fail=True,**bad)
                preview=await call('arm_study',members=sample_arms)
                assert not preview['saved'] and preview['preview'] and len(preview['armTubes'])==4
                assert not preview['holds'] and all(m['wrapReady'] for m in preview['armTubes'])
                assert (await call('measurements'))['movingTubes']=={}
                custom=await call('arm_study',members={'AB':{'drive':{'spec':'Trial A'}}})
                assert custom['armTubes'][0]['spec']=='Trial A' and custom['armTubes'][0]['roughCut'] is None
                d,n=preview['armTubes'][:2]
                assert 'path' not in d and 'wrap' not in n['cuts'][0]['contact']
                assert abs(d['blank']-429.040685)<1e-5 and abs(d['bends'][1]['stockTurn']-88.48177)<1e-4
                assert d['bends'][1]['turnDirection']=='Clockwise' and n['bends'][1]['turnDirection']=='Counterclockwise'
                assert d['cuts'][0]['localStraight']=='Rises to the right' and d['cuts'][0]['contact']['diameter']==34
                detail=dict(arm='BC',side='non-drive',joint='C')
                one=(await call('arm_study',members=sample_arms,detail=True,**detail))['armTubes']
                assert len(one)==1 and len(one[0]['path'])>2 and 'wrap' not in one[0]['cuts'][0]['contact']
                assert len(one[0]['cuts'][1]['contact']['wrap'])>=361
                await call('export_arm_guide',fail=True,**detail)
                assert await call('get_design',group='linkage')==spec
                await call('preview_changes',patch=preview['patch'])
                await call('patch_design',patch=preview['patch'])
                assert (await call('suspension_report',samples=3))['armTubes']==preview['armTubes']
                lengths=(await call('measurements'))['movingTubes']
                assert sorted(lengths)==['AB-D','AB-N','BC-D','BC-N']
                assert lengths['BC-N']['feedFrom']=='B' and lengths['BC-N']['finishAt']=='C'
                assert lengths['AB-D']['roughCut']==429.05 and lengths['AB-N']['roughCut']==428.98
                assert lengths['AB-D']['tipToTip']==d['tipSpan'] and lengths['AB-D']['miterToMiter']==d['rootSpan']
                assert len((await call('arm_study',members={'AB':None}))['armTubes'])==2
                held=await call('arm_study',members={'AB':{'drive':{'start':{'target':{'width':2}}}}})
                assert held['holds'] and not held['armTubes'][0]['wrapReady'] and held['armTubes'][0]['roughCut'] is None
                for bad in [dict(arm='../AB'),dict(side='None'),dict(joint='A'),dict(body=180),dict(wall=.5),dict(split='yes')]:
                    await call('export_arm_guide',fail=True,**(detail|bad))
                split=await call('export_arm_guide',split=True,**detail)
                second=await call('export_arm_guide',split=True,**detail)
                assert len(split['files'])==2 and split['raisedId']=='BCN C' and split['bands']==2 and split['bore']==16.5
                assert set(split['files']).isdisjoint(second['files'])
                for file in split['files']:
                    out=Path(file)
                    assert out.is_relative_to(root) and out.suffix=='.stl' and 'BC-Non-drive-Finish-C' in out.name
                    mesh=out.read_bytes()
                    assert len(mesh)==84+50*int.from_bytes(mesh[80:84],'little')
                ring=await call('export_arm_guide',**detail,ring=True)
                assert len(ring['files'])==1 and ring['backFromRawStart'] is None and ring['height']==9
                await call('undo_change')
                assert await call('get_design',group='linkage')==spec
                assert not (await call('rocker_study'))['rockers']
                for hw in [{'plates':{'seats':{'F':{}}}},{'banks':{'A':{'bearing':'398'}}},{'other':{}},
                           {'banks':{'A':{'bearing':{'id':15,'od':12,'width':6}}}},{'plates':{'bad':1}}]:
                    await call('rocker_study',hardware=hw,fail=True)
                trial=await call('rocker_study',hardware=setup)
                assert trial['preview'] and not trial['saved'] and trial['patch']=={'linkage':{'hardware':setup}}
                assert trial['bearingCount']==8 and not trial['holds'] and len(trial['plateGaps'])>=8
                assert abs(trial['hardwareMass']['total']-195.36)<.0001
                assert trial['hardwareMass']['scaledCount']==4
                prepared={'plates':{'axles':{'D':{'drive':{'spacer':8.5,'shims':[0.5],'cap':2,'capOd':18},'bolt':{"diameter":15,"headOd":22,"headHeight":5,"length":104,"start":89,"end":102,"nutOd":21,"nutHeight":11,"inset":1,"depth":8,"bottom":10.5,"target":6}}}}}
                fit=await call('rocker_study',hardware=prepared)
                axle=fit['rockers'][0]['holes'][0]['axle']
                assert axle['paths'][0]['grip']==94 and axle['paths'][0]['fit']['overlap']==7
                assert axle['paths'][0]['measuredGrip']==94 and not axle['holds']
                assert any(g['check']=='Tire / plate hardware' for g in fit['plateGaps'])
                assert (await call('get_design',group='linkage'))==spec
                await call('rocker_study',hardware={'plates':{'axles':{'D':{'drive':{'shims':[0.3]}}}}},fail=True)
                ext={'plates':{},'banks':{'D':{'bearing':'6902-E-BO','count':2,'extension':{'inside':3,'outside':0}}}}
                variant=await call('rocker_study',hardware=ext)
                assert not variant['holds'] and variant['rockers'][0]['views'][0]['centers'][0]['pivotSpacer']==6
                assert variant['pivots'][3]['extension']['inside']==3 and variant['pivots'][3]['outer']==90
                assert (await call('get_design',group='linkage'))==spec
                await call('rocker_study',hardware={'banks':{'D':{'bearing':'6902-E-BO'}}},fail=True)
                weighed=await call('rocker_study',hardware={'plates':{},'banks':{'D':{'gramsEach':16.2}}})
                assert abs(weighed['hardwareMass']['bearings']-97.42)<.0001
                assert weighed['pivots'][3]['massSource']=='entered'
                await call('rocker_study',hardware={'banks':{'C':{'gramsEach':0}}},fail=True)
                rocker=trial['rockers'][0]
                assert rocker['key']=='DCF' and len(rocker['views'])==4
                a1,a2,b1,b2=[v['centers'] for v in rocker['views']]
                assert a1[0]['pivotSpacer']==7 and b1[0]['pivotSpacer']==11
                assert a1[1]['pivotSpacer']==10.5 and a1[2]['pivotSpacer'] is None
                assert a1[2]['y']>90 and a1[2]['y']==b2[2]['y']==-b1[2]['y']==-a2[2]['y']
                assert a1[0]['seat']=='opens here' and a2[0]['seat']=='reverse'
                for bad in [{'window':{'radius':0}}, {'secondWindow':{}}]:
                    await call('rocker_study',hardware={'plates':bad},fail=True)
                light=await call('rocker_study',hardware={**setup,'plates':{**setup['plates'],'window':{}}})
                assert light['plateGaps']==trial['plateGaps'] and not light['holds']
                lp=light['rockers'][0]
                assert abs(rocker['mass']-lp['mass']-lp['window']['saved'])<1e-6
                assert len(lp['window']['centers'])==6
                for view,sign in zip(lp['views'],[-1,1,1,-1]):
                    assert len(view['windowCenters'])==6
                    for i,((x,y),c) in enumerate(zip(lp['window']['centers'],view['windowCenters'])):
                        assert c=={'id':'W'+str(i+1),'x':x,'y':y*sign}
                blocked=await call('rocker_study',hardware={'plates':{'window':{'rim':200}}})
                assert blocked['holds'] and blocked['rockers'][0]['templateStatus']=='Hold'
                assert 'windowCenters' not in blocked['rockers'][0]['views'][0]
                await call('preview_changes',patch=light['patch'])
                await call('patch_design',patch=light['patch'])
                assert (await call('rocker_study'))['rockers']==light['rockers']
                await call('save_copy',file='rocker-window.velo')
                await call('undo_change')
                held=await call('rocker_study',hardware={'plates':{},'rocker':4})
                assert held['holds'] and held['rockers'][0]['templateStatus']=='Hold'
                assert (await call('get_design',group='linkage'))==spec
                await call('preview_changes',patch=trial['patch'])
                await call('patch_design',patch=trial['patch'])
                real=await call('rocker_study')
                assert real['rockers']==trial['rockers'] and not real['preview'] and real['patch'] is None
                await call('save_copy',file='plate-pair.velo')
                await call('undo_change')
                assert (await call('get_design',group='linkage'))==spec
                report=await call('suspension_report',samples=5,gears=True,readings=[{'at':16.5},{'axis':'travelPercent','at':30}])
                assert len(report['gears'])==12 and len(report['rows'])==5
                assert abs(report['readings'][0]['squat']-107.552)<0.01
                assert 0 < report['sag']['springRateAtWheel'] == report['readings'][0]['springRateAtWheel']
                assert abs(report['readings'][1]['travel']-report['travel']*0.3)<1e-6
                assert report['gaps'][0]['value']>6
                mm=(await call('measurements',keys=['crankGap','ringGap','chainstayGap','csLArmGap']))['values']
                assert mm['chainstayGap'] is None
                for field,pair in [('crankGap','Crank / links'),('ringGap','Ring / links')]:
                    smallest=min(x['value'] for x in report['gaps'] if x['check']==pair)
                    assert abs(mm[field]-smallest)<1e-7 and abs(born['measurements'][field]-smallest)<.00051
                assert abs(mm['csLArmGap']-next(q['value'] for q in report['gaps'] if q['check']=='Crank / links' and q['side']=='Non-drive'))<1e-7
                assert {'book','estimates','jobs','supplier'}.isdisjoint(report)
                for tool,args in [('stay_slayer',{}),('fit_limits',{}),('miter_setups',{'tube':'cs'}),('travel_curve',{}),('preview_stay_tail',{'tube':'cs','tail':15})]:
                    await call(tool,fail=True,**args)
                pivot=await call('preview_pivot',point='B',to=[b[0]+3,b[1]])
                chip=await call('preview_flip_chip',offset=[1.5,-3])
                assert chip['checks']['maxDrift']<0.001
                grid=await call('tune_linkage',point='B',goals={'travel':{'target':140,'tolerance':4}},steps=1,radius=3)
                assert grid['attempts']==9 and grid['trials']
                assert (await call('get_design',group='linkage'))==spec
                preview=await call('preview_changes',patch=pivot['patch'],workshop=True)
                assert preview['result']['measurements']['rearTravel']==pivot['after']['measurements']['rearTravel']
                await call('patch_design',patch=pivot['patch'])
                assert (await call('get_design',group='linkage'))['linkage']['points']['B'][0]==b[0]+3
                await call('undo_change')
                assert (await call('get_design',group='linkage'))==spec
                await call('save_copy',file='suspension.velo')
                await call('load_project',file='suspension.velo')
                assert (await call('get_design',group='linkage'))==spec
                await call('patch_design',patch={'linkage':None})
                assert (await call('get_design',group='linkage'))['linkage'] is None
                await call('undo_change')
                assert (await call('get_design',group='linkage'))==spec
                await call('load_project',file='plate-pair.velo')
                assert (await call('rocker_study'))['rockers']==trial['rockers']
                await call('new_bike',layout='six',bike='trail')
                pair=await call('rocker_study',hardware={'plates':{}})
                assert [p['key'] for p in pair['rockers']]==['DCJ','GHF'] and pair['holds']
                await call('new_bike',layout='direct',bike='trail')
                single=await call('shock_fit',reference='rs-coil-standard')
                assert single['layout']=='direct' and single['fit']['listed'] and len(single['positions'])==4
                assert not (await call('rocker_study'))['rockers']
                await call('rocker_study',hardware={'plates':{}},fail=True)
                assert used=={t.name for t in listed.tools},(used,{t.name for t in listed.tools})
                print('All tools tested. Save copy, geometry, undo, stale revision, duplicate and overwrite checks passed.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('exe',nargs='?',type=Path,default=Path('target/debug/velodraft-mcp.exe'))
    parser.add_argument('--release-14',action='store_true',help='Run only the 1.4 compatibility cases.')
    args=parser.parse_args()
    asyncio.run(run(args.exe.resolve(),args.release_14))

