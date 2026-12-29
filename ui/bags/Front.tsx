import React from 'react'
import type {Scene,V} from '../types'
import {clamp,cos,linePath,mid,off,pt,rot,sin,sub} from '../math'
import {bagTitle} from '../bagModel'
import {BagFace,BagRollFront} from '../BagArtwork'
import {forkLeg,forkBridge,forkArchSide} from '../forkParts'

export function frontLevels(scene:Scene){
 const {g}=scene.doc.design,{p}=scene.s
 const suspension=g.forkType==='suspension'
 const travel=suspension&&!scene.s.motion?g.sag:0
 const crown=p.crown.y-p.bar.y,axle=p.front.y-p.bar.y
 const tire=axle+g.frontDia/2
 return {suspension,crown,axle,travel,tire,bump:suspension?tire+Math.max(0,g.travel-travel)*sin(g.headAngle):tire}
}

function FrontFork({scene,scale}:{scene:Scene,scale:number}){
 const {g,forkBuild}=scene.doc.design,{tubes,p,m}=scene.s
 const {suspension,crown,axle,travel,tire,bump}=frontLevels(scene)
 const hub=(g.forkHub||g.frontHub)*.5+8,half=g.frontTire/2
 const leg=forkLeg(g,m.forkAxial-travel)
 const band=(x:number,a:number,b:number,w:number,c:string)=>
   <path d={linePath([pt(x,a),pt(x,b)])} strokeWidth={w} stroke={c}/>
 const height=(d:number)=>crown+leg.line*cos(g.headAngle)-d*sin(g.headAngle)
 const stanchion=leg.gold?'#c48a37':leg.silver?'#adb6c1':'#46596b'
 const actual=(id:string)=>{
    const stations=tubes[id]?.stations
    if(!stations?.length)return null
    const edge=(side:number)=>stations.map(s=>pt(-s.p.z+side*s.w*.5,s.p.y-p.bar.y))
    return <path key={id} d={linePath([...edge(-1),...edge(1).reverse()],true)} fill="#53667a" stroke="#3a5068" strokeWidth={1.4}/>
 }
 return <g pointerEvents="none">
   <g data-bag-tire="" opacity=".58">
     <rect x={-half} width={g.frontTire} y={axle-g.frontDia/2} height={g.frontDia} rx={half} fill="#8494a6"/>
     {[-1,0,1].map(k=><path key={k} d={linePath([pt(k*half*.54,axle-g.frontDia/2+half),pt(k*half*.54,tire-half*.53)])}
        stroke="#65798d" strokeDasharray="10 6" strokeWidth={Math.min(9,half*.35)}/>)}
   </g>
   <g opacity=".66">
     {band(0,crown,0,Math.max(g.steerer,32),'#61758b')}
     {band(0,p.htBottom.y-p.bar.y,p.htTop.y-p.bar.y,Math.max(38,g.steerer+10),'#7993aa')}
     {forkBuild?<>{['fb','fbL'].map(actual)}
       {['fc','fcL'].map(id=>tubes[id]&&<path key={id} d={linePath(tubes[id].stations.map(s=>pt(-s.p.z,s.p.y-p.bar.y)))} stroke="#496177" strokeWidth={tubes[id].stations[0]?.h??20}/>)}
       {forkBuild.kind==='socket'&&<path d={linePath([pt(-hub,crown-11),pt(hub,crown-11)])} stroke="#495e72" strokeWidth={26}/>}
     </>:suspension?<>
       <path d={linePath([pt(-hub,height(leg.crown*.6)),pt(0,crown-7),pt(hub,height(leg.crown*.6))])} stroke="#384f66" strokeWidth={29}/>
       {[-hub,hub].map(x=><g key={x}>
          {band(x,height(leg.crown),axle,leg.u*2,stanchion)}
          {band(x,height(leg.crown),axle,4,'#ffffff40')}
          {band(x,height(leg.crown-40),height(leg.crown),2*leg.u+8,'#374d63')}
          {band(x,leg.inverse?height(leg.crown):height(leg.wiper),leg.inverse?height(leg.wiper):axle,leg.r*2,'#687e93')}
          {band(x,height(leg.wiper-6),height(leg.wiper+5),leg.r*2+3,'#35465b')}
       </g>)}
       {!leg.inverse&&<path data-fork-arch={forkArchSide(g)} d={linePath(forkBridge(g,m.forkAxial-travel).map(a=>pt(-a.z,height(a.x)+(a.y-leg.line)*cos(g.headAngle))))} stroke="#506679" strokeWidth={18} fill="none"/>}
     </>:<path d={'M'+(-hub)+' '+axle+'V'+(crown-50)+' Q'+(-hub)+' '+crown+' 0 '+crown+' T'+hub+' '+(crown-50)+' V'+axle} stroke="#496177" strokeWidth={23}/>}
   </g>
   {bump>tire+.5&&<g data-bag-compression="" stroke="#8e623f" strokeDasharray="5 4">
     <rect x={-half} width={g.frontTire} y={bump-g.frontDia} height={g.frontDia} rx={half} fill="#cb762510" strokeWidth={1.25} vectorEffect="non-scaling-stroke"/>
     <line x1={0} x2={hub+34} y1={bump} y2={bump} strokeWidth={1.2} vectorEffect="non-scaling-stroke"/>
     <g transform={'translate('+(hub+34)+' '+bump+') scale('+1/scale+' '+(-1/scale)+')'} stroke="none">
       <rect x={0} y={-10} width={116} height={20} rx={4} fill="#fff8efea"/>
       <text x={8} y={3.5} fontSize={11} fontWeight={550} fill="#925221">Full compression</text>
     </g>
   </g>}
 </g>
}

// Face the rider. Screen-right is the bike's left side (-Z). The clamp
// center is the same local origin as the drawing sent to the bag maker.
export function Front({scene,selected,skip,pick,scale}:{scene:Scene,selected:number,skip:boolean,pick:(i:number)=>void,scale:number}){
 const {g}=scene.doc.design,{p}=scene.s
 const width=g.barWidth/2,grip=g.gripWidth,r=g.barClamp/2
 const flat=g.barStyle==='flat'||g.barStyle==='bmx'
 const line=(a:V,b:V,t:number,c:string)=><path d={linePath([a,b])} strokeWidth={t} stroke={c} fill="none"/>
 const bars=scene.s.bags.map((plan,i)=>({plan,i})).filter(({plan,i})=>
   plan.spec.enabled&&plan.outline.length&&(plan.spec.kind==='bar'||plan.spec.kind==='handlebar')&&(!skip||i!==selected))
 return <g data-bag-front="" strokeLinejoin="round" fill="none">
   <FrontFork scene={scene} scale={scale}/>
   <g opacity=".91" pointerEvents="none">
     {[-1,1].map(k=>{
       if(!flat){
          const drop=(x:number,y:number)=>pt(k*width,rot(pt(x,y),g.barAngle).y)
          const hood=drop(g.barReach,0),end=drop(-20,-g.barDrop)
          return <g key={k}>
             <path d={linePath([pt(0,0),pt(k*width*.7,0),drop(13,0),hood,drop(g.barReach,-g.barDrop*.56),end])} stroke="#445970" strokeWidth={24} strokeLinecap="round"/>
             {line(hood,off(hood,0,33),31,'#2a3e54')}
             {g.brakes!=='none'&&line(off(hood,-k*13,3),off(hood,-k*17,-75),10,'#72859c')}
          </g>
       }
       const rise=clamp(g.barStraight,20,width*.6),tip=pt(width,p.barEnd.y-p.bar.y)
       const hand=pt(width-grip/2,p.hands.y-p.bar.y),base=sub(hand,sub(tip,hand))
       const path=[pt(0,0),pt(rise*.67,0),mid(pt(rise,0),hand,.28),base,tip]
       return <g key={k} transform={'scale('+k+' 1)'}>
          <path d={linePath(path)} stroke="#3b5067" strokeWidth={23}/>
          {line(path[0],path[1],r*2,'#3b5067')}
          <path d={linePath(path.map(a=>off(a,0,6)))} stroke="#8294a4" strokeWidth={3}/>
          {line(base,tip,30,'#27394f')}
          {line(mid(tip,base,.04),tip,31,'#687c91')}
          {line(mid(base,tip,.12),mid(base,tip,.93),26,'#536579')}
          <path d={linePath([mid(base,tip,.12),mid(base,tip,.93)])} stroke="#31475a" strokeWidth={25} strokeDasharray="3 3"/>
          {line(off(base,-18,0),off(base,-5,0),32,'#26394b')}
          {g.brakes!=='none'&&<path d={linePath([off(base,-10,0),off(base,-8,-18),off(base,11,-25),off(base,52,-21)])} stroke="#485c75" strokeWidth={8} strokeLinecap="round"/>}
       </g>
     })}
     <rect x={-g.stemFace/2} y={-r-6} width={g.stemFace} height={2*r+12} rx={6} fill="#27394f" stroke="#16283b" strokeWidth={2}/>
     {[-1,1].flatMap(k=>[-1,1].map(n=><circle key={k+'-'+n} cx={k*g.stemFace*.31} cy={n*r*.77} r={3.5} fill="#aec1cf"/>))}
   </g>
   {bars.sort((a,b)=>Number(a.i===selected)-Number(b.i===selected)).map(({plan,i})=>{
      const q=plan.spec
      return <g role="img" aria-label={bagTitle(q)} key={i} data-bag={i+1} data-bag-kind={q.kind}
        opacity={i===selected?1:.55} onClick={()=>pick(i)}>
        {q.kind==='handlebar'?<BagFace scene={scene} plan={plan} ink={false}/>:<g transform={'translate(0 '+(-q.offset)+')'}>
          <BagRollFront scene={scene} plan={plan}/>
        </g>}
      </g>
   })}
 </g>
}
