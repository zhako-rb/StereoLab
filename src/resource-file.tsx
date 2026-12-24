import {useEffect,useState} from "react";
import {downloadAttachment} from "./backend";
import {fileSize,fileType,type Attachment} from "./attachment";
import {HtmlFrame} from "./html-theory";
// Files are downloaded by authenticated request, never via a public bucket URL.
// Only known passive MIME types get an inline blob preview. HTML executes in
// HtmlFrame's opaque sandbox; document files are download-only.
export function ResourceFile({file}:{file:Attachment}){
 const [state,setState]=useState<{loading:boolean;error:string;url:string;text:string}>({loading:true,error:'',url:'',text:''}),[attempt,setAttempt]=useState(0);
 const type=fileType(file.path);const preview=type?.preview||'download';
 useEffect(()=>{let active=true;let url='';setState({loading:true,error:'',url:'',text:''});
 downloadAttachment(file.path).then(async raw=>{
  if(!active)return;
  const mime=preview==='pdf'?'application/pdf':preview==='image'?(type?.mime||'application/octet-stream'):'application/octet-stream';
  const blob=new Blob([raw],{type:mime});url=URL.createObjectURL(blob);
  const text=preview==='html'||preview==='text'?await raw.text():'';
  if(active)setState({loading:false,error:'',url,text:preview==='text'?text.slice(0,120000):text});
 }).catch(e=>{if(active)setState({loading:false,error:e instanceof Error?e.message:'Файл жүктелмеді.',url:'',text:''})});
 return()=>{active=false;if(url)URL.revokeObjectURL(url)};
 },[file.path,preview,type?.mime,attempt]);
 return <div className="attachment-card"><div className="attachment-head"><div className="file-icon">{(file.path.split('.').pop()||'FILE').toUpperCase()}</div><div className="attachment-meta"><strong>{file.name}</strong><small>{fileSize(file.size)}</small></div>{state.url&&<a className="secondary" href={state.url} download={file.name}>↓ Жүктеп алу</a>}</div>
 {state.loading?<p role="status">Файл жүктелуде…</p>:state.error?<div role="alert"><p>{state.error}</p><button className="secondary" onClick={()=>setAttempt(x=>x+1)}>Қайта жүктеу</button></div>:<>
 {preview==='html'&&<HtmlFrame html={state.text} title={file.name}/>}
 {preview==='image'&&<img className="attachment-image" src={state.url} alt={file.name}/>}
 {preview==='pdf'&&<div><object className="attachment-pdf" type="application/pdf" data={state.url}><p>PDF файлын браузер аша алмады. Жүктеп алып көріңіз.</p></object><p className="attachment-hint">PDF ашылмаса, «Жүктеп алу» батырмасын басыңыз.</p></div>}
 {preview==='text'&&<pre className="attachment-text">{state.text}</pre>}
 {preview==='download'&&<p className="attachment-hint">Файлды жүктеп алып, тиісті бағдарламада ашыңыз.</p>}
 </>}
 </div>;
}
