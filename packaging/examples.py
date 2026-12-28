"""Create only synthetic design examples. Never read a user project folder."""
import sys,subprocess,json,math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
exe=root/'target'/'release'/'engine.exe'
folder=Path(sys.argv[1]) if len(sys.argv)>1 else root/'dist'/'Example designs'
folder.mkdir(exist_ok=True,parents=True)
def call(cmd='solve',**args):
    reply=json.loads(subprocess.check_output([exe],input=(json.dumps(dict(cmd=cmd,args=args))+'\n').encode(),cwd=root))
    if 'error' in reply: raise ValueError(reply['error'])
    return reply['value']
verified=[]
def save(doc,relief=False,held=False):
    result=call(design=doc['design'])
    if doc['design'].get('linkage'):
        assert doc['version']==({'Rocker practice':4,'Hardware practice':6,'Moving arm practice':7}.get(doc['name'],2)) and result['motion']['arms']
        assert all(i['level']=='warning' and i['area']=='linkage' for i in result['issues']),result['issues']
    elif held:
        assert {i['area']for i in result['issues']if i.get('target')=='cut/B'}=={'cs','csL','ss','ssL'}
        assert all(i['area'] in {'cs','csL','ss','ssL'} for i in result['issues'])
    elif relief:
        assert len(result['reliefs'])==3 and all(a['mark'] and not a['holds'] for a in result['reliefs'])
        assert len(result['issues'])==3 and all(q['level']=='warning' and q['target'].startswith('relief/') for q in result['issues'])
    else:
        assert not result['issues'],(doc['name'],result['issues'])
    verified.append(doc['name'])
    path=folder/(doc['name']+'.velo')
    body=json.dumps(doc,ensure_ascii=False,indent=2)
    copy=call('read',text=body,name=path.name)
    assert copy['name']==doc['name']
    assert abs(call(design=copy['design'])['m']['wheelbase']-result['m']['wheelbase'])<1e-6
    if path.exists() and path.read_text(encoding='utf-8')!=body:
        raise FileExistsError(path)
    path.write_text(body,encoding='utf-8')
templates=[["trail","Pine Ridge 29"],["mixed","Switchback MX"],["xc","Cedar XC"],["big","Ridgeline 32"],["enduro","Overlook 160"],["gravel","All-road 700"],["tour","Atlas expedition"],["downcountry","Crest 120"],["big32","Cross-country 32"],["road","Granite"],["city","Shop run"],["track","Track"]]
colors=["#206AAD","#E3571F","#148975","#7559AD","#70AD40","#AB476A","#AA752D","#2B7885","#485569"]
for i,(bike,name) in enumerate(templates):
    file=call('new',bike=bike,name=name)
    file['style']['frame']=colors[i%len(colors)]
    file['notes']='Practice drawing. Save As before editing. Verify every dimension with actual parts before fabrication.'
    if bike=='trail':
        # Keep the worked example in the guide in sync with the actual blank.
        for reverse in [False,True]:
            plan=call('schedules',design=file['design'],options={'reverse':reverse})['cs']
            assert not plan['provisional']
            assert [round(plan[k],2) for k in ['chord','developed','total']]==[417.78,420.12,424.12]
            assert round(plan['lead' if reverse else 'extra'],2)==4.
            assert round(plan['rows'][0]['mark'],2)==(75.98 if reverse else 80.)
            if not reverse:
                assert round(plan['rows'][1]['finish'],2)==348.14 and round(plan['remaining'],2)==75.98
    if bike=='mixed':
        file['design']['tubes']['cs']['bends'][1]['radius']=170
        file['design']['tubes']['ss']['bends'][1]['radius']=130
    save(file)
relief=call('new',bike='trail',name='Relief practice')
relief=call('update',doc=relief,patch={'reliefs':[
    {'tube':'cs','offset':345,'size':76,'depth':3.5},
    {'tube':'cs','offset':92,'fromB':True,'outside':True,'widthMode':True,'size':28,'depth':2.5},
    {'tube':'csL','offset':345,'size':76,'depth':3.5}]})
relief['notes']='Open Stays and choose Stay reliefs. Compare the outside flat chord and edge span on relief 2. The three review reminders are expected. These practice outlines are for comparison only.'
save(relief,True)
wrap=call('new',bike='trail',name='Full wrap practice')
wrap=call('update',doc=wrap,patch={
    'routes':[{'tube':'dt','service':'dropper','kind':'port','offset':135,'clock':133,'length':24,'width':8},
              {'tube':'dt','offset':300,'clock':180},{'tube':'dt','offset':450,'clock':180},
              {'tube':'dt','offset':80,'clock':341}],
    'mounts':[{'tube':'dt','offset':225,'pitch':64,'count':3,'enabled':True,'below':False,'fromB':False,'cargo':False}]})
wrap['notes']='In Notching choose the down tube, Paper wrap and Full-length wrap. Select F1. Match 4:26 from A to 7:34 from B. These are center marks only.'
save(wrap)
demo=call('new',bike='trail',name='Cable practice')
demo=call('update',doc=demo,patch={'routes':[{'tube':'dt','offset':n,'clock':180} for n in [95,280,465,650]]+
     [{'tube':'tt','offset':87,'clock':50,'kind':'port','service':'dropper','length':24,'width':8}]})
demo['notes']='Practice guide layout. Open Components, Cable guides, Edit cable layout. Verify the actual hardware and routing before cutting.'
save(demo)
doc=call('new',bike='trail',name='Slider practice',choices={'gearing':'single','hanger':'sliding'})
d=doc['design'];g=d['g']
g.update(sliderModel='custom',sliderAxis=-4.5,sliderTravel=20,sliderLift=16,sliderPosition=4,dropoutType='slider',csEndX=45,csEndY=2,ssEndX=40,ssEndY=36,csInset=-16,ssInset=-16)
for k in ['cs','ss']:d['tubes'][k].update(taperStart=90)
s=call(design=d)
v=call('slider_range',design=d,position=14)
a=math.radians(g['sliderAxis'])
c=math.cos(a);w=math.sin(a)
d['hoods']=[]
for id in ['cs','csL','ss','ssL']:
 m=s['tubes'][id];ax=m['a']['x']-s['p']['rear']['x'];ay=m['a']['y']-s['p']['rear']['y']
 # orient prototype arc about the first tangent
 t=m['bends'][0]['start']
 theta=math.degrees(math.atan2(t['y']-m['a']['y'],t['x']-m['a']['x'])-a)
 d['hoods'].append(dict(id=id,x=ax*c+ay*w-g['sliderPosition'],y=-ax*w+ay*c-g['sliderLift'],od=34.925,width=24,inner=4,clock=theta,arc=105,thickness=2,draft=False))
for row in call('hood_trial',design=d)['results']:
    assert row['tip'] and not row['pat']['issue'] and not row['pat']['approximation']
doc['notes']='Synthetic exercise with a custom 20 mm slot and four round test pads. These are invented training dimensions. Verify your own part separately. Open Stays, then Joints to try axle positions, surface checks and guides.'
doc['style']['frame']='#247064'
save(doc)
practice=call('new',bike='trail',name='Tracing practice')
model=call(design=practice['design'])
pads=[]
for id in ['cs','csL','ss','ssL']:
    member=model['tubes'][id]
    a=member['a'];b=member['bends'][0]['start']
    pads.append(dict(id=id,x=a['x']-model['p']['rear']['x'],y=a['y']-model['p']['rear']['y'],
        inner=abs(a['z'])-model['m']['hubOLD']/2-22,width=44,od=36,arc=130,thickness=2,
        clock=math.degrees(math.atan2(b['y']-a['y'],b['x']-a['x']))))
practice=call('update',doc=practice,patch={'hoods':pads})
practice['notes']='Practice only. Synthetic 36 mm dropout pads. Press Ctrl+Shift+P and choose Tracing guides. Inspect the ID, guide grip and end-on clock. Use your own measured tube profiles and dropouts for fabrication.'
for row in call('hood_trial',design=practice['design'])['results']:
    p=row['pat']
    assert not p['issue'] and p['stock']['heightRate']>0
    assert bool(p['cone'])==p['id'].startswith('ss')
save(practice)
stock=call('new',bike='trail',name='Stock practice')
t=stock['design']['tubes']
for key in ['cs','ss']:
    t[key].update(la=0,lb=0,ta=0,tb=0,h=19.05,w=19.05,h2=19.05,w2=19.05,wall=0.9,wa=0.9,wb=0.9,spec='CR-19')
t['tt'].update(la=108,lb=116,stock=700,loss=3,rawButts=True,crop=64)
stock['notes']='Practice only. Press Ctrl+K and open Stock planner. Try Balance butts on the top tube. Then select a chainstay, add one 2000 mm bar with 5 mm total unusable and enter 2.1 mm saw kerf. Review Bar layout. Use actual measurements for your jobs.'
stock['style']['frame']='#344f74'
save(stock)
joint=call('new',bike='trail',name='Joint practice',patch={'g':{'csRoot':34,'ssRoot':15}})
joint['style']['frame']='#24746b'
joint['notes']='Intentional holds for practice only. Do not cut from this drawing. Compare the two chainstay options in Stays > Joints. Moving inward can close the contour while leaving very little chainring clearance. Check the seatstay separately.'
trial=call('stay_trials',design=joint['design'],tube='cs')
assert len(trial['options'])==2 and trial['options'][1]['meetsGap'] and not trial['options'][0]['meetsGap']
assert round(trial['options'][1]['minGap'],2)==5.02
save(joint,held=True)
horst=call('new',bike='trail',name='Horst practice',layout='horst')
horst['notes']='Open Suspension. Drag B on the dropout side of the chainstay, inspect the curves in 32 x 21 and review the sweep. Print the Pivot board to try a pin measurement on paper. This synthetic practice frame includes schematic supports and no moving-link cuts.'
hr=call('suspension',design=horst['design'],samples=3,gears=False)
assert not hr['hardware']['holds'] and hr['gaps'][0]['value']>10 and abs(hr['travel']-139.865)<0.01
save(horst)
paired=call('new',bike='trail',name='Rocker practice',layout='horst',patch={'linkage':{'hardware':{
    'plates':{'gap':76},'banks':{'C':{'bearing':'3802'},'D':{'bearing':'6902'}},
    'shockFit':{'reference':'fox-x2-cross'}}}})
paired['notes']='Synthetic mock-up. Open Suspension > Rockers. Compare D and C bearing seats, check both spacers and print the face pair. In Hardware try all four shock positions. Enable Through opening to reproduce Open-rocker. Replace the trial dimensions before relying on any clearance.'
paired['style']['frame']='#f17542'
study=call('suspension',design=paired['design'],samples=5,gears=False)
assert not study['hardware']['holds'] and len(study['hardware']['shockFit']['unknown'])==10
assert len(study['hardware']['rockers'])==1 and study['gaps'][0]['value']>=6
save(paired)
fit=call('new',bike='trail',**json.loads((root/'packaging/hardware-practice.json').read_text('utf8')))
fit['notes']='Illustrative measurements only. In Suspension > Rockers > Axles & shims, compare the 94 mm through grip at D with two 34.5 mm grips at C. The D bearing is a catalog example. Check the 4.40 mm shaft gap at F against the example 6 mm clearance goal. Projection direction, neck OD, spacers, bolts and all readings are invented. Verify your parts.'
fitted=call('suspension',design=fit['design'],samples=7,gears=False)
assert not fitted['hardware']['holds'] and len(fitted['hardware']['rockers'])==1
assert fitted['hardware']['rockers'][0]['holes'][0]['axle']['paths'][0]['grip']==94
# Independently check the C heads against the tire and the F stand-offs
# against the rounded end of the simplified shock shaft, on both sides.
for kind,part,expected in (
    ('Tire / plate hardware','C-head',math.hypot(math.hypot(247,291)-11-341.5,31)-30.5),
    ('Plate hardware / shock','F-stand-off',math.hypot(10-6.5,15)-11)):
    checks=[g for g in fitted['gaps'] if g['check']==kind]
    assert {g['side']for g in checks}=={'Drive','Non-drive'}
    assert all(g['detail'].startswith(part) and abs(g['value']-expected)<1e-6 for g in checks)
    assert all(g['status']==('Review' if part=='F-stand-off' else 'Sampled') for g in checks)
assert not any(g['value']<0 for g in fitted['gaps'] if 'hardware' in g['check'])
save(fit)
moving=call('new',bike='trail',**json.loads((root/'packaging/arm-practice.json').read_text('utf8')))
moving['style']['frame']='#ef6a30'
moving['notes']='Invented setup for a mock-up. In Suspension > Arms, compare the AB drive and non-drive bends, then the two B joints on different moving bodies. Match the stripes at the saw. Print at actual size. The pivot pieces and stock are examples. Check tooling, through-travel clearances and the real assembly independently.'
report=call('suspension',design=moving['design'])
tubes=report['armTubes']
assert abs(report['travel']-139.864972)<.001 and len(tubes)==4 and all(q['wrapReady'] for q in tubes)
assert sum(len(q['bends']) for q in tubes)==6
assert abs(tubes[0]['developed']-390.040685)<1e-5 and abs(tubes[0]['blank']-429.040685)<1e-5
assert all(g['value']>=0 for g in report['gaps'])
save(moving)
ref=json.loads((root/'research/horst/reference/trail-29.json').read_text('utf8'))
xy=ref['hard_points_mm']
points={key:xy[field] for key,field in zip('ABCDEF',['main_pivot','horst_pivot','seatstay_rocker_pivot','rocker_pivot','shock_frame_mount','shock_rocker_mount'])}
other=call('new',bike='trail',name='Horst reference',layout='horst',patch={
    'g':{'drop':xy['rear_axle'][1],'chainX':-xy['rear_axle'][0],'frontMode':'horizontal','frontX':793,'headAngle':65,'frontDia':740,'rearDia':740},
    'linkage':{'points':points,'reference':'fixed','cgHeight':1150}})
other['notes']='Numerical reference only. Deliberate physical conflicts with the example frame. Do not build. Points and readings by Oscar García Alonso (MIT), see Samples / Horst-reference-NOTICE.txt. In Suspension > Check data use Shock in mm and BB to axle change for growth. Paste Samples / Horst-reference.csv including headers.'
other['style']['frame']='#1e766f'
rr=call('suspension',design=other['design'],samples=3,gears=False)
assert abs(rr['setup']['front'][0]-793)<.000001 and abs(rr['travel']-139.29)<.01 and rr['gaps'][0]['value']<0
save(other)
profile={
  "spec": "Shop sample · 460",
  "stock": 460,
  "loss": 0,
  "crop": 10,
  "taper": 0,
  "taperStart": 0,
  "wall": 0.8,
  "rawButts": True,
  "wa": 0.8,
  "wb": 0.8,
  "la": 0,
  "lb": 0,
  "sections": [
    {
      "at": 0,
      "shape": "box",
      "h": 16,
      "w": 16,
      "radius": 2.5
    },
    {
      "at": 36,
      "shape": "box",
      "h": 16,
      "w": 16,
      "radius": 2.5
    },
    {
      "at": 155,
      "shape": "oval",
      "h": 23,
      "w": 15
    },
    {
      "at": 320,
      "shape": "oval",
      "h": 23,
      "w": 15
    },
    {
      "at": 376,
      "shape": "round",
      "h": 22.2,
      "w": 22.2
    },
    {
      "at": 460,
      "shape": "round",
      "h": 22.2,
      "w": 22.2
    }
  ]
}
sections=call('new',bike='trail',name='Section practice',patch={'tubes':{'cs':profile},'g':{'csRoot':18}})
sections['notes']='Synthetic stock exercise. Open Frame > Tubes > Chainstay > Edit 6 sections. The dropout end is 16 mm square with 2.5 mm corners. It changes into a 23 x 15 oval and a round 22.2 mm end. Test the crop and swap the oval axes. Compare the results with Samples / Section-practice-Letter.pdf. Use measured stock for your own bike.'
sections['style']['frame']='#326458'
assert sections['version']==3
save(sections)
fork=call('new',bike='trail',name='Unicrown practice',patch={'forkBuild':{'kind':'unicrown','lower':True,'dropout':'barrel'},'style':{'fork':'#dd5b25'}})
fork['notes']='Synthetic practice fork. Open Fork builder. Compare the parallel and direct lengths. Check the marks, both blade rolls and the steerer miter. Use the Fork packet and check the 100 mm square before using any 1:1 drawing. Verify stock, brake mounts, workholding, joints and structural design independently.'
assert fork['version']==3
report=call('fork_setup',design=fork['design'])
assert report['custom'] and report['lengthReading'] is None and len(report['members']['fb']['bends'])==2
save(fork)
# The sample parts share one shoulder/mouth datum and a bent seatstay.
# Start from the ordinary trail bike and solve both landings on the actual tubes.
def practice_fit():
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['node',str(root/'packaging/practice-fit.mjs'),tmp],cwd=root,check=True)
        refs=json.loads((Path(tmp)/'references.json').read_text('utf8'))
    for plug in [True,False]:
        kind='plug' if plug else 'socket'
        name='Hood practice' if plug else 'Socket practice'
        p={'h':19,'w':19,'h2':19,'w2':19,'taper':0,'taperStart':0,
           'wall':.9,'wa':.9,'wb':.9,'la':0,'lb':0}
        g={'yoke':True,'yokeFixed':True,'yokeLength':96,'yokeRise':12,'yokeWidth':48}
        axis={'elevation':7.499259358,'splay':4.747745181}
        joint={'end':'B','kind':kind,'datum':'part','diameter':17.04 if plug else 19.2,
            'depth':18 if plug else 14,'axis':axis,'wall':0 if plug else 1.9,'draft':False}
        hood={'x':36,'y':0,'od':36,'inner':-14,'width':25,'clock':0,'arc':180,'thickness':2,'draft':False}
        patch={'g':g,'tubes':{'cs':dict(p,bends=[]),'ss':dict(p,h=15.9,h2=15.9,w=15.9,w2=15.9)},
            'stayJoints':[dict(joint,id=a) for a in ['cs','csL']],
            'hoods':[dict(hood,id=a) for a in ['cs','csL','ss','ssL']]}
        bike=call('new',bike='trail',name=name,patch=patch)
        for goal in [{'id':'cs','matchYoke':True},{'id':'ss','center':True}]:
            trial=call('hardware_fit',design=bike['design'],landing=goal)
            # Confirm these synthetic surfaces only. Real imported parts remain drafts.
            patch['g'].update(trial['patch']['g'])
            bike=call('new',bike='trail',name=name,patch=patch)
        report=call('hardware_fit',design=bike['design'])
        assert len(report['fits'])==2 and all(not f['holds'] for f in report['fits'])
        assert all(row['hood']['fit']['complete'] and row['hood']['fit']['neighbor']['gap']>0
            for row in report['rows'].values())
        assert bike['version']==9 and len(bike['design']['tubes']['ss']['bends'])==2
        bike['drawing']['models']=[refs['Practice '+kind+' yoke'],refs['Practice hood']]
        bike['notes']='Synthetic '+kind+' and hood example. Open Stays, then Joints and Hardware fit. Move the seatstay on the shared hood in 3D. Compare the footprints, then check the yoke in section and print the six hardware sheets. Try the STEP parts in Samples. Educational geometry only. Do not cut or build from this example.'
        save(bike)
practice_fit()

# New layouts are synthetic so the stations in the guide can be reproduced.
extra=dict(extraTubes=[
    dict(id='x1',a=dict(tube='st',at=260),b=dict(tube='dt',at=416)),
    dict(id='x2',a=dict(tube='x1',at=176.1),b=dict(tube='tt',at=300.8))
],tubes={'x2':dict(h=16,w=16,h2=16,w2=16)},style={'frame':'#BA552A'})
bike=call('new',bike='trail',name='Klunker practice',patch=extra)
bike['notes']='Synthetic layout for extra tube practice. Open Extra tubes and move X1. Watch the connector X2, then review both pages of the cut list. Verify actual stock, tooling, welds and joint design independently.'
result=call(design=bike['design'])
assert bike['version']==12 and all(result['tubes'][id]['pattern_ok'] for id in ['x1','x2'])
save(bike)

pump=dict(tube='dt',offset=198,count=2,pitch=64,cargo=True,load='pockethv',width=30,length=145,
          base=40.5,lift=8,below=True,rail=2,slide=18)
bottle=dict(tube='dt',offset=149,count=2,pitch=64,cargo=True,mockup=True,load='bottle',
            width=74,length=180,base=15,lift=14,extract=16)
luggage=dict(mounts=[pump,bottle],bags=[
    dict(kind='partial',depth=70,length=305,gap=10,offset=48,grams=205),
    dict(kind='bar',grams=163)
])
bike=call('new',bike='trail',name='Bikepacking practice',patch=luggage)
bike['notes']='Synthetic example with two bags and a pump on a relocation base below the down tube. The bottle above is a mock-up. Compare the placement sheet before and after Insert Bottle Bosses. Undo to restore the preview.'
result=call(design=bike['design'])
assert bike['version']==12 and result['m']['bossCount']==2 and not result['mounts'][1]['marks']
assert all(not row['holds'] for row in result['mounts'])
assert all(not bag['warnings'] for bag in result['bags'])
proposal=call('insert_bottle_bosses',design=bike['design'],row=2)
after=call('update',doc=bike,patch=proposal['patch'])
placed=call(design=after['design'])
assert placed['m']['bossCount']==4 and not placed['issues']
save(bike)
practice=json.loads(subprocess.check_output(['node',root/'packaging'/'bag-example.mjs'],cwd=root))
bags=call('new',bike='trail',name='Bag designer practice',patch={'forkBuild':{},'bags':practice['bags']})
bags['drawing']['bagAssets']=practice['bagAssets']
bags['style']['frame']='#D16C36'
bags['notes']='Synthetic practice. Open Frame Bags below Fork builder. Juniper has two openings per face and a small graphic. Select Divide and use Side profile to shape its lid. Headwater is mirrored on a rigid fork. Try My bags, then choose Export to make a drawing or paper fit check. Verify the actual bike and materials before making anything.'
bags=call('read',text=json.dumps(bags))
check=call(design=bags['design'])
assert bags['version']==14 and len(bags['drawing']['bagAssets'])==1
assert len(bags['design']['bags'][1]['sideProfile'])==3 and bags['design']['bags'][1]['finish']['piping']['diameter']==4
assert [len(q['zippers']) for q in check['bags']]==[4,2,1]
assert [len(q['poses']) for q in check['bags']]==[1,1,2]
assert not any(q['warnings'] for q in check['bags'])
save(bags)
print(len(verified),'synthetic examples reopened and verified')