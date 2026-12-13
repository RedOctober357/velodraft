// One source for the in-app history, repository changelog and portable copy.
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const file=name=>fileURLToPath(new URL('../'+name,import.meta.url))
const read=async name=>(await readFile(file(name),'utf8')).replaceAll('\r\n','\n')
const rows=JSON.parse(await read('ui/releases.json'))
const url='https://github.com/RedOctober357/velodraft'
const warning='RC1 through RC4 could leave a blank too short when a miter tip projected beyond a joint. Replace old cut lists, bender records and marking strips, including those in setup packets, with RC5 or later. Check both tips and add workholding and finishing stock.'
const intro='Dates use UTC. Each version links to the Windows download and its release notes. The source comparison shows every file changed since the preceding version.'
const lines=['# Velodraft changelog','',intro,'','> [!WARNING]','> '+warning,'']
const text=['VELODRAFT   /   What changed','',warning,'']
const version=rows[0].version
assert.equal(JSON.parse(await read('package.json')).version,version)
const lock=JSON.parse(await read('package-lock.json'))
assert.equal(lock.version,version)
assert.equal(lock.packages[''].version,version)
assert.equal((await read('Cargo.toml')).match(/^version = "([^"]+)"/m)?.[1],version)
assert.ok((await read('Cargo.lock')).includes('name = "velodraft"\nversion = "'+version+'"'))
const seen=new Set()
for(const [i,row] of rows.entries()){
 const {version,title,changes,print,date}=row,prev=rows[i+1]
 assert.match(version,/^\d+\.\d+\.\d+(-rc\.\d+)?$/)
 assert.match(date,/^\d{4}-\d{2}-\d{2}$/)
 assert.ok(!seen.has(version)&&(!prev||date>=prev.date)&&title&&print&&changes.length)
 if(prev&&version.includes('-rc.')&&version.split('-')[0]===prev.version.split('-')[0]&&prev.version.includes('-rc.')){
   assert.equal(+version.split('.').at(-1),+prev.version.split('.').at(-1)+1)
 }
 seen.add(version)
 const heading='v'+version+' · '+title
 const link=url+'/releases/tag/v'+version
 const diff=prev?' · [Source changes from v'+prev.version+']('+url+'/compare/v'+prev.version+'...v'+version+')':''
 const bullets=changes.map(t=>'- '+t)
 lines.push('## '+heading,'',date+' · [Windows release]('+link+')'+diff,'',...bullets,'','**At the bench**', '',print,'')
 text.push(heading+'   /   '+date+' UTC',...bullets,'At the bench — '+print,link,'')
}
const page=lines.join('\n')
if(process.argv.includes('--write'))await writeFile(file('CHANGELOG.md'),page)
else assert.equal(await read('CHANGELOG.md'),page,'Run node packaging/history.mjs --write after updating the release history.')
if(process.argv.includes('--portable')){
 const path=process.argv[process.argv.indexOf('--portable')+1]
 assert.ok(path)
 await writeFile(resolve(path),text.join('\r\n'),{flag:'wx'})
}
console.log(rows.length,'release entries, newest',rows[0].version)
