import {useEffect,useMemo,useRef,useState} from "react";
import {HTML_LIMIT,loadLessonHtml,saveAction,type LessonHtml} from "./backend";
import {type Lesson} from "./course";
// The uploaded code is never inserted into the application DOM. It runs in an
// opaque-origin sandbox with no access to the site's authentication/storage.
// Offline/self-contained presentations are supported; remote scripts and network
// requests are disabled by the first CSP in the framed HTML document.
const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
export function sandboxDocument(html:string){return '<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="'+policy+'">'+html.replace(/^\uFEFF?\s*<!doctype[^>]*>/i,'');}
export function HtmlFrame({html,title}:{html:string;title:string}){
 const frame=useRef<HTMLIFrameElement>(null);const [error,setError]=useState("");
 const doc=useMemo(()=>sandboxDocument(html),[html]);
 async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await frame.current?.requestFullscreen()}catch{setError('Браузер толық экранға рұқсат бермеді.');}}
 return <div className="html-frame-card"><div className="html-frame-bar"><strong>{title}</strong><button className="secondary" onClick={fullscreen}>⛶ Толық экран</button></div>{error&&<p role="status" className="html-notice">{error}</p>}<iframe ref={frame} title={title} srcDoc={doc} sandbox="allow-scripts" referrerPolicy="no-referrer" allowFullScreen className="html-theory-frame"/></div>;
}
function useHtml(lessonId:string,version?:string){
 const [value,setValue]=useState<LessonHtml|null>(null),[loading,setLoading]=useState(!!version),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;setValue(null);setError('');setLoading(!!version);if(!version)return;loadLessonHtml(lessonId).then(r=>{if(!live)return;if(r)setValue(r);else setError('HTML презентациясы табылмады. Бетті жаңартыңыз.');}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Презентация жүктелмеді.');}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[lessonId,version,attempt]);
 return {value,loading,error,retry:()=>setAttempt(x=>x+1)};
}
export function HtmlLesson({lesson,version,busy,done,onComplete}:{lesson:Lesson;version:string;busy:boolean;done:boolean;onComplete:()=>void}){
 const {value,loading,error,retry}=useHtml(lesson.id,version);
 if(loading)return <div className="panel" role="status">HTML презентациясы жүктелуде…</div>;
 if(error||!value)return <div className="panel" role="alert"><p>{error||'Презентация табылмады.'}</p><button className="secondary" onClick={retry}>Қайта жүктеу</button></div>;
 return <><HtmlFrame html={value.html} title={lesson.title}/><div className="html-lesson-footer"><button disabled={busy} className="primary" onClick={onComplete}>{done?'Қайта ашу':'✓ Сабақты аяқтау'}</button></div></>;
}
type Save=(action:Parameters<typeof saveAction>[1])=>Promise<boolean>;
export function HtmlEditor({lesson,version,busy,save,onOpen,onDirtyChange}:{lesson:Lesson;version?:string;busy:boolean;save:Save;onOpen:()=>void;onDirtyChange:(v:boolean)=>void}){
 const {value,loading,error,retry}=useHtml(lesson.id,version);
 const [draft,setDraft]=useState(''),[filename,setFilename]=useState(lesson.id+'.html'),[preview,setPreview]=useState(''),[message,setMessage]=useState(''),[reading,setReading]=useState(false);
 useEffect(()=>{if(value){setDraft(value.html);setFilename(value.filename);setPreview('');}},[value]);
 const bytes=useMemo(()=>new TextEncoder().encode(draft).length,[draft]);
 const dirty=!loading&&(draft!==(value?.html||'')||filename!==(value?.filename||lesson.id+'.html'));
 const valid=!!draft.trim()&&bytes<=HTML_LIMIT&&filename.trim().length>0&&filename.length<=180;
 useEffect(()=>{onDirtyChange(dirty);return()=>onDirtyChange(false)},[dirty,onDirtyChange]);
 async function readFile(file:File){
  setMessage('');if(!/\.html?$/i.test(file.name)||file.size>HTML_LIMIT){setMessage('2 МБ-қа дейінгі HTML файлын таңдаңыз.');return;}
  setReading(true);try{const code=await file.text();if(!code.trim())throw new Error('Файл бос.');setDraft(code);setFilename(file.name.slice(0,180));setPreview('');}catch(e){setMessage(e instanceof Error?e.message:'Файл оқылмады.');}finally{setReading(false)}
 }
 if(loading)return <div className="panel" role="status">HTML коды жүктелуде…</div>;
 if(error)return <div className="panel"><p role="alert">{error}</p><button className="secondary" onClick={retry}>Қайта жүктеу</button></div>;
 return <><div className="panel author-form"><div className="editor-heading"><div><h2>HTML теориясы</h2><p>{version?'HTML нұсқасы жарияланған':'Қазір кірістірілген презентация қолданылады'}</p></div><span className={dirty?'editor-unsaved':'editor-saved'}>{dirty?'Сақталмаған өзгерістер':version?'Жарияланған':'Бастапқы нұсқа'}</span></div><div className="editor-fields"><label className="upload-html"><span>HTML файлды жүктеу</span><input type="file" accept=".html,.htm,text/html" disabled={busy||reading} onChange={e=>{const file=e.target.files?.[0];if(file)void readFile(file);e.currentTarget.value='';}}/><small>Бір файл, 2 МБ-қа дейін. CSS пен JavaScript сол файл ішінде болуы керек.</small></label><label>Файл атауы<input value={filename} maxLength={180} onChange={e=>setFilename(e.target.value)} disabled={busy||reading}/></label><label>HTML коды (бірден қоюға немесе өзгертуге болады)<textarea className="html-code-editor" spellCheck={false} value={draft} onChange={e=>{setDraft(e.target.value);setMessage('')}} disabled={busy||reading} placeholder={'<!DOCTYPE html>\n<html>\n  <head>...</head>\n  <body>...</body>\n</html>'}/></label><small>{(bytes/1024).toFixed(1)} КБ / 2048 КБ. Код оқшауланған терезеде орындалады. Сыртқы кітапханалар мен желілік сұраныстар бұғатталады.</small>{message&&<div role="status" className="html-notice">{message}</div>}<div className="editor-actions"><button className="secondary" disabled={!valid||busy||reading} onClick={()=>setPreview(draft)}>Алдын ала қарау</button><button className="primary" disabled={!valid||!dirty||busy||reading} onClick={()=>save({action:'saveHtml',lessonId:lesson.id,html:draft,filename})}>HTML теориясын жариялау</button>{version&&<button className="danger" disabled={busy||reading} onClick={()=>{if(confirm('HTML нұсқасын өшіріп, кәдімгі презентацияны қайтару керек пе?'))void save({action:'resetHtml',lessonId:lesson.id})}}>HTML нұсқасын алып тастау</button>}</div>{version&&!dirty&&<button className="secondary" onClick={onOpen}>Сабақты ашу</button>}</div></div>{preview&&<div className="panel html-preview"><h2>Алдын ала қарау</h2>{preview!==draft&&<p className="html-notice">Код өзгертілді. Алдын ала қарауды қайта басыңыз.</p>}<HtmlFrame html={preview} title={'Алдын ала қарау · '+lesson.title}/></div>}</>;
}
