// Optional independent signed-distance stress check. No example drawings required.
// Run from the repo root with node tests/yoke-surface-check.mjs.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
const contents="export {nearest,meshTree,tolerance} from './ui/yoke/distance';export {status} from './ui/yoke/sweep';export {pt} from './ui/math'"
const out='.test-output/yoke-surface.cjs'
await build({stdin:{contents,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',outfile:out})
const f=createRequire(import.meta.url)('../'+out)
// Reproducible, deliberately broad triangles that put the minimum between vertices.
let seed=1052026
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const random=(u,v)=>u+(v-u)*rng()
let n=0,blocked=0,worst=0,points=0
for(let i=0;i<140;i++){
 const axis=f.pt(random(-100,130),random(-95,30),0)
 const faces=Array.from({length:4},()=>Array.from({length:3},()=>f.pt(random(-120,120),random(-110,220),random(-103,103))))
 const tree=f.meshTree(faces)
 const tire={kind:'tire',low:115,high:165,face:0,side:1}
 const ring={kind:'ring',low:31,high:80,face:50,side:i%2?1:-1}
 const arm={kind:'arm',low:15,high:165,face:54,side:i%2?-1:1,outline:[[15,50],[81,62],[107,62],[107,51],[165,57]]}
 for(const band of [tire,ring,arm]){
    // In a radial cross-section, project directly to line segments and the
    // two end walls. Determine the sign from the local height of the profile.
    function independent(x,y,z){
      const r=Math.hypot(x-axis.x,y-axis.y)
      if(band===tire)return Math.hypot(r-140,z)-25
      const a=band===ring?[[31,50],[80,50]]:band.outline
      z*=band.side
      const edge1=a[0],edge2=a[a.length-1]
      let best=Math.min(Math.hypot(r-edge1[0],Math.max(0,edge1[1]-z)),Math.hypot(r-edge2[0],Math.max(0,edge2[1]-z)))
      let inside=false
      for(let j=1;j<a.length;j++){
        const [u,v]=a[j-1],[s,t]=a[j],dx=s-u,dy=t-v
        const p=Math.min(1,Math.max(0,((r-u)*dx+(z-v)*dy)/(dx*dx+dy*dy)))
        best=Math.min(best,Math.hypot(r-u-dx*p,z-v-dy*p))
        if(dx&&r>=u&&r<=s&&z>=v+dy*(r-u)/dx)inside=true
      }
      return inside?-best:best
    }
    let res=f.nearest(tree,band,axis)
    if(res.limited){
      blocked++
      assert.equal(f.status(res.gap,0,true),'Unresolved')
      console.log('Expected hold on',i,band.kind,'at regular budget')
      res=f.nearest(tree,band,axis,2500000)
      assert.equal(res.limited,false)
    }
    const {x,y,z}=res.surface
    assert.ok(Math.abs(independent(x,y,z)-res.gap)<1e-6)
    // A finite sample can only bound the true minimum from above. An answer
    // higher than that bound plus the declared tolerance would be a failure.
    let trial=Infinity
    for(const [a,b,c] of faces){
      for(let j=0;j<=80;j++){
        for(let k=0;k<=80-j;k++){
          const u=j/80,v=k/80,w=1-u-v
          trial=Math.min(trial,independent(u*a.x+v*b.x+w*c.x,u*a.y+v*b.y+w*c.y,u*a.z+v*b.z+w*c.z));points++
        }
      }
    }
    worst=Math.max(worst,res.gap-trial)
    assert.ok(res.gap-trial<=f.tolerance+1e-7,[band.kind,i,res.gap,trial])
    n++
 }
}
assert.equal(n,420)
console.log('Signed gap cross-check',n,'cases',blocked,'budget holds',points,'independent samples, largest solver reading above sample min',worst,'mm, bound',f.tolerance)
