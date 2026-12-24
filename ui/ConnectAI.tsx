import React,{useRef,useState} from 'react'
import {Bot,Check,Copy,ExternalLink,Link2} from 'lucide-react'
import {Button,Hint,ModalBox,Select} from './Controls'
import {useV} from './studio'
import {rpc} from './bridge'
import './connectAI.css'

const guide='https://github.com/RedOctober357/velodraft/blob/main/docs/connect-ai.md'
const prompt='Use Velodraft’s list_standards tool for the hub category. What rear hub spacing does Boost use? Leave all drawings unchanged.'
const clients=[['local','ChatGPT desktop / Codex'],['claude','Claude Desktop'],['vscode','VS Code with Copilot'],['cli','Codex CLI'],['other','Other local MCP app']] as const

export function ConnectAI(){
 const v=useV(),path=v.state.mcpPath
 const [client,choose]=useState('local'),[copied,mark]=useState(''),[fallback,manual]=useState('')
 const field=useRef<HTMLTextAreaElement>(null)
 const claude=client==='claude',cli=client==='cli',vs=client==='vscode'
 const body=!path?'':claude?JSON.stringify({mcpServers:{velodraft:{command:path,args:[]}}},null,2)
   :cli?"codex mcp add velodraft -- '"+path.replaceAll("'","''")+"'"
   :vs&&/\s/.test(path)?'"'+path+'"':path
 const copy=async (text:string,key:string)=>{
   manual('');mark('')
   try{await navigator.clipboard.writeText(text);mark(key)}
   catch{
     manual(text)
     window.requestAnimationFrame(()=>{field.current?.focus();field.current?.select()})
   }
 }
 const control=(text:string,key:string,icon=Copy)=><Button icon={copied===key?Check:icon} onClick={()=>copy(text,key)}>{copied===key?'Copied':key}</Button>
 return <ModalBox title="Connect your AI" tag="Windows · Local MCP server" extra="connectDialog" foot={<>
   {control(guide,'Copy setup link',Link2)}
   <Button icon={ExternalLink} onClick={()=>rpc('openAISetup').catch(v.problem)}>Online guide</Button>
   <div className="grow"/><Button icon={Bot} kind="primary" onClick={()=>v.setModal('share')}>AI access</Button>
 </>}>
   <div className="pad connectSteps">
     <section><h3>1. Choose your AI app</h3>
       <Select aria="AI app" value={client} options={clients} set={c=>{choose(c);manual('');mark('')}}/>
       <p>{claude?<>Open <b>Settings → Developer → Edit Config</b>. For an empty file, paste the block below. If you have other servers, add only the <b>velodraft</b> entry inside <b>mcpServers</b>. Save and fully quit Claude.</>
          :cli?<>Run <b>codex mcp list</b> in PowerShell first. If <b>velodraft</b> is missing, run the command below once. Otherwise check the existing path with <b>codex mcp get velodraft</b>.</>
          :vs?<>Press <b>Ctrl+Shift+P</b>, run <b>MCP: Add Server</b> and select <b>Command (stdio)</b>. Paste the command, name it <b>velodraft</b> and save it to a personal configuration on this PC.</>
          :<>{client==='local'?<>Open <b>Settings → MCP servers → Add server</b>.</>:<>Add a local MCP server.</>} Use <b>velodraft</b> as the name and <b>STDIO</b> as the type. Paste the path into <b>Command</b> and save. Leave arguments and environment variables blank.</>}</p>
       {!claude&&!cli&&!vs&&<p>Only see a URL field? Choose a desktop client that supports local commands.</p>}
     </section>
     <section><div className="row"><h3 className="grow">2. {claude?'Configuration':cli?'PowerShell command':'Command'} for this PC</h3>
        {path&&control(body,claude?'Copy JSON':cli||vs?'Copy command':'Copy path')}</div>
        {path?<pre>{body}</pre>:<Hint warning>Couldn’t find velodraft-mcp.exe beside Velodraft.exe. Extract the whole Windows ZIP and open the app from that folder.</Hint>}
     </section>
     <section><div className="row"><h3 className="grow">3. Restart your AI app and test in a new chat</h3>{control(prompt,'Copy prompt')}</div>
       <p className="askAI">{prompt}</p>
       <p>Check for a tool call and <b>148 mm</b>. No drawing is shared by this test.</p>
       <p>To work on a bike, open <b>AI access → Share this design</b>. Your AI app may send data it reads to its provider.</p>
     </section>
     {fallback&&<label>Press Ctrl+C to copy the selected text<textarea className="aiManual" aria-label="Copy manually" ref={field} value={fallback} readOnly onFocus={e=>e.target.select()}/></label>}
   </div>
 </ModalBox>
}
