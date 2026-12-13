export type Cell=number|string|undefined|null
export type DataTable={title:string,columns:string[],rows:Cell[][]}
export function csv(t:DataTable,digits=6){
 const cell=(a:Cell)=>{
   if(a==null)return ''
   if(typeof a==='number')return Number.isFinite(a)?String(Number(a.toFixed(digits))):''
   let s=a.replace(/\0/g,'')
   // Protect user-entered cells when CSVs open in spreadsheet software.
   if(/^\s*[=+@-]|^[\t\r\n]/.test(s))s="'"+s
   return '"'+s.replaceAll('"','""')+'"'
 }
 return '\uFEFF'+[t.columns,...t.rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
}
