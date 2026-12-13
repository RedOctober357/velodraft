import {renderer} from './renderer.mjs'
let r=await renderer({dir:'../qa/tmp',width:Number(process.env.WIDTH)||1536,height:Number(process.env.HEIGHT)||960,engine:'target/release/engine.exe'})
try{
 if(process.argv[2])r.memory.launch={doc:await r.call('new',{bike:process.argv[2],name:process.argv[2]==='mixed'?'Mixed wheel':'Strato 29'})}
 await r.load()
 if(process.argv[3])await r.page.getByLabel('Front end method').selectOption(process.argv[3])
 await r.shot(process.argv[4]||'editor')
}finally{await r.close()}
