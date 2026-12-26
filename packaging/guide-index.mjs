// Keep the GitHub guide, editor help and Quick start.pdf on the same lesson order.
import {readFile,writeFile,access} from 'node:fs/promises'
import assert from 'node:assert/strict'
const chapters=JSON.parse(await readFile('ui/lessons.json','utf8'))
const {version}=JSON.parse(await readFile('package.json','utf8'))
const release=version.includes('-rc.')?'RC'+version.split('.').at(-1):version
const dest='docs/framebuilders-guide.md'
const ids=new Set()
const shots=new Set(('rideSettings frameHardware frameYoke floor phoneCards feedback feedbackInbox stemFit connectAI updates revisions forks drivePicker cs ss joints installed slayer wrap guide pairs offcuts repeats scaleLog finishes assemblies costs rates traveler jobCosts jobCompare bend mill-a passes raised checklist weights '+
 'linkage pivotBoard pivotMeasure traceGraph rockerWindow response movingGaps shockKit shockFit rockerPair rockerStack raceFit axleFit threadFit movingArms armBends armEnds armGuides armRehearse armLengths armStock armJob familiar decal badge hardwarePoints hardwareFit hardwareEnds traceHood traceJoint hardwareTop bearingStudy packetCheck tuning checkData frontFit routeSketch forkBuild forkJig forkBends forkMarks tubeTable tubeSections operator levelXY partReview tubeReview').split(' '))
const pictures={overview:'home',saws:'heldRim'}
const format=s=>s.replaceAll('hub=148 reach>=440','`hub=148 reach>=440`')
const topic=key=>'topic-'+key.toLowerCase()
const count=chapters.reduce((n,[,rows])=>n+rows.length,0)
const header=`# Framebuilder’s guide

[Documentation](README.md) · [Illustrated PDF](https://github.com/RedOctober357/velodraft/releases/download/v${version}/Velodraft-Quick-Start-${release}.pdf) · [AI workflows](ai-start.md) · [Limits](coverage.md)

These ${count} lessons follow the Windows ${release} guide. Page numbers refer to **Quick start.pdf**. Open **Pine Ridge 29** with **Ctrl+K** and save a working copy with **Ctrl+Shift+S**. Use the named practice bikes where indicated. The figures and readings below belong to the examples. Measure your own parts and tooling.

## Contents

| Chapter | Lessons | PDF pages |
| --- | --- | --- |`
const toc=[],body=[]
let page=2
for(const [i,[chapter,rows]] of chapters.entries()){
 const start=page+1,c=i+1
 const links=rows.map(([k,title])=>'['+title+'](#'+topic(k)+')')
 toc.push('| ['+chapter+'](#chapter-'+c+') | '+links.join(' · ')+' | '+start+'–'+(page+rows.length)+' |')
 body.push('<a name="chapter-'+c+'"></a>','## '+c+'. '+chapter)
 for(const [k,title,route,lead,a,b,d,note] of rows){
  const id=topic(k)
  assert.ok(!ids.has(id),'Duplicate topic '+id)
  ids.add(id)
  body.push('<a name="'+id+'"></a>','### '+title,'**'+route.replace(/\s+\/\s+/g,' → ')+'** · PDF p. '+(++page)+' · [Contents](#contents)',lead,
   [a,b,d].map(([heading,desc],j)=>(j+1)+'. **'+heading+'** — '+format(desc)).join('\n'))
  const image=pictures[k]||(shots.has(k)?k:null)
  if(image){
   if(!process.argv.includes('--write'))await access('docs/images/'+image+'.png')
   body.push('!['+title+'](images/'+image+'.png)')
  }
  body.push('> **'+(i>=2&&i<=7?'Bench check':'Remember')+'** — '+note)
 }
}
const warning='> [!WARNING]\n> If your shop sheets came from RC1–RC4, regenerate blank lists, bend records, marking strips and related packets. [Read the reprint note](../CHANGELOG.md). Check any hold before relying on an output.'
const out=[header+'\n'+toc.join('\n'),warning,...body,'Continue with [connecting your AI](connect-ai.md), [tested practice tasks](ai-start.md) or the [tool directory](mcp-tools.md).'].join('\n\n')+'\n'
if(process.argv.includes('--write'))await writeFile(dest,out)
else assert.ok(out===(await readFile(dest,'utf8')).replaceAll('\r',''),'Run node packaging/guide-index.mjs --write')
console.log(count+' lessons, '+page+' PDF pages, '+ids.size+' unique anchors')
