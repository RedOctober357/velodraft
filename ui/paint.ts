import type {Style} from './types'

export function tubePaint(k:Style,key:string){
 const id=key.slice(0,2)==='cs'?'cs':key.slice(0,2)==='ss'?'ss':key
 return k.paintTubes?.[id]||((k.finish==='contrast'&&id==='ht'||k.finish==='rear'&&['cs','ss'].includes(id)||k.finish==='split'&&['tt','ht','ss'].includes(id))?k.accent:k.frame)
}
