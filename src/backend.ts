import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {lessons, type Lesson} from "./course";
import {TASK_BUCKET,extension,validateTaskFile,type Attachment} from "./attachment";
declare global { interface Window { STEREOLAB_CONFIG?: {supabaseUrl?:string;supabasePublishableKey?:string} } }
const cfg=window.STEREOLAB_CONFIG||{};
function getClient():SupabaseClient|null{
  try{
    const url=new URL(cfg.supabaseUrl||""); const key=cfg.supabasePublishableKey||"";
    if(url.protocol!=="https:"||url.username||url.password||!key||key.startsWith("sb_secret_"))return null;
    if(!key.startsWith("sb_publishable_")){
      const parts=key.split("."); if(parts.length!==3)return null;
      const claims=JSON.parse(atob(parts[1].replace(/-/g,"+").replace(/_/g,"/")));
      if(claims.role!=="anon")return null;
    }
    return createClient(url.origin,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  }catch{return null;}
}
export const supabase=getClient();
export type Resource={id:string;lessonId:string;title:string;url:string;body:string;kind:"task"|"presentation";attachment:Attachment|null};
export const HTML_LIMIT=2*1024*1024;
export type LessonHtml={html:string;filename:string;version:string};
export type CourseState={owner:boolean;progress:{lessonId:string;slide:number;done:number}[];resources:Resource[];resourceProgress:{resourceId:string;done:number}[];overrides:Record<string,Lesson>;htmlLessons:Record<string,string>;filesReady:boolean;warning?:string};
export const emptyState:CourseState={owner:false,progress:[],resources:[],resourceProgress:[],overrides:{},htmlLessons:{},filesReady:false};
function requireClient(){if(!supabase)throw Error("Supabase әлі қосылмаған.");return supabase;}
function validUrl(raw:string){
  const u=new URL(raw);
  if(u.protocol!=="https:"||u.username||u.password||u.origin===location.origin||u.href.length>4000)throw Error("Сыртқы HTTPS сілтемесі қажет.");
  return u.href;
}
const validLesson=(l:Lesson)=>lessons.some(x=>x.id===l.id)&&l.title.trim().length>0&&l.title.length<=180&&l.short.length<=300&&l.slides.length>=1&&l.slides.length<=200&&l.slides.every(s=>s.title.trim().length>0&&s.title.length<=180&&s.text.trim().length>0&&s.text.length<=12000&&(s.formula||"").length<=1000);
function attachmentFrom(x:{file_path?:string|null;file_name?:string|null;file_size?:number|null;file_mime?:string|null}):Attachment|null{
 return x.file_path&&x.file_name&&x.file_size&&x.file_mime?{path:x.file_path,name:x.file_name,size:x.file_size,mime:x.file_mime}:null;
}
const resourceFields="id,lesson_id,title,url,body,kind,file_path,file_name,file_size,file_mime";
export async function downloadAttachment(path:string):Promise<Blob>{const result=await requireClient().storage.from(TASK_BUCKET).download(path);if(result.error)throw Error(result.error.message);return result.data;}
async function removeAttachment(db:SupabaseClient,path:string):Promise<string>{
 try{const r=await db.storage.from(TASK_BUCKET).remove([path]);return r.error?`Файлды қоймадан өшіру мүмкін болмады: ${r.error.message}`:r.data?.length?'':'Файлды қоймадан өшіру расталмады.';}catch(e){return e instanceof Error?e.message:'Файлды қоймадан өшіру мүмкін болмады.';}
}
function assertOk(...rs:{error:{message:string}|null}[]){for(const r of rs)if(r.error)throw Error(r.error.message);}
export async function loadState(userId?:string):Promise<CourseState>{
 const db=requireClient();
 const [c,h]=await Promise.all([db.from("course_lesson_content").select("lesson_id,title,short,model,slides"),db.from("course_lesson_html").select("lesson_id,updated_at")]);
 assertOk(c,h);
 const base:CourseState={...emptyState,overrides:{},htmlLessons:{}};
 for(const x of h.data||[])base.htmlLessons[x.lesson_id]=x.updated_at;
 for(const x of c.data||[]){const l:Lesson={id:x.lesson_id,title:x.title,short:x.short,model:x.model,slides:x.slides};if(validLesson(l))base.overrides[l.id]=l;}
 if(!userId)return base;
 const [a,p,rp,fileRows]=await Promise.all([db.from("course_authors").select("user_id").eq("user_id",userId).limit(1),db.from("lesson_progress").select("lesson_id,slide,done").eq("user_id",userId),db.from("resource_progress").select("resource_id,done").eq("user_id",userId),db.from("course_resources").select(resourceFields).order("created_at",{ascending:false})]);
 let r=fileRows;let filesReady=true;
 // A stale schema or not-yet-installed file migration must not hide old tasks or the author cabinet.
 if(r.error&&(r.error.code==='42703'||r.error.code==='PGRST204'||/file_(path|name|size|mime)/i.test(r.error.message))){
  const legacy=await db.from("course_resources").select("id,lesson_id,title,url,body,kind").order("created_at",{ascending:false});assertOk(legacy);r=legacy as typeof r;filesReady=false;
 }
 assertOk(a,p,rp,r);
 return {...base,filesReady,resources:(r.data||[]).map(x=>({id:x.id,lessonId:x.lesson_id,title:x.title,url:x.url||"",body:x.body||"",kind:x.kind,attachment:attachmentFrom(x)})),owner:!!a.data?.length,progress:(p.data||[]).map(x=>({lessonId:x.lesson_id,slide:x.slide,done:x.done?1:0})),resourceProgress:(rp.data||[]).map(x=>({resourceId:x.resource_id,done:x.done?1:0}))};
}
export async function loadLessonHtml(lessonId:string):Promise<LessonHtml|null>{
 const db=requireClient();const result=await db.from("course_lesson_html").select("html,filename,updated_at").eq("lesson_id",lessonId).maybeSingle();assertOk(result);return result.data?{html:result.data.html,filename:result.data.filename,version:result.data.updated_at}:null;
}
type Action=
 | {action:"progress";lessonId:string;slide:number;done:boolean}
 | {action:"resourceDone";id:string;done:boolean}
 | {action:"saveResource";id?:string;lessonId:string;title:string;url:string;body:string;kind:Resource["kind"];file?:File;removeFile?:boolean;filesReady?:boolean}
 | {action:"deleteResource";id:string;filesReady?:boolean}
 | {action:"saveLesson";lesson:Lesson}
 | {action:"resetLesson";lessonId:string}
 | {action:"saveHtml";lessonId:string;html:string;filename:string}
 | {action:"resetHtml";lessonId:string};
export async function saveAction(userId:string, body:Action):Promise<CourseState>{
 const db=requireClient(); const lesson="lessonId" in body?lessons.find(l=>l.id===body.lessonId):null; let result;let warning="";
 switch(body.action){
  case "progress":
   if(!lesson||!Number.isInteger(body.slide)||body.slide<0||body.slide>=200)throw Error("Қате слайд.");
   result=await db.from("lesson_progress").upsert({user_id:userId,lesson_id:lesson.id,slide:body.slide,done:body.done,updated_at:new Date().toISOString()},{onConflict:"user_id,lesson_id"});break;
  case "resourceDone":
   result=await db.from("resource_progress").upsert({user_id:userId,resource_id:body.id,done:body.done},{onConflict:"user_id,resource_id"});break;
  case "saveResource":{
   if(!lesson||!body.title.trim()||body.title.trim().length>120||body.body.length>12000)throw Error("Атауды және мәтінді тексеріңіз.");
   const dest=body.url.trim()?validUrl(body.url.trim()):null;
   if(body.filesReady===false){
    if(body.file||body.removeFile)throw Error("Файл қоймасы әлі бапталмаған.");
    if(!dest&&!body.body.trim()||body.kind==='presentation'&&!dest)throw Error("Мәтін немесе сілтемені қосыңыз.");
    const legacy={lesson_id:lesson.id,title:body.title.trim(),url:dest,body:body.body.trim(),kind:body.kind};
    if(body.id){result=await db.from("course_resources").update(legacy).eq("id",body.id).select("id");if(!result.error&&!result.data?.length)throw Error("Материал табылмады немесе рұқсат жоқ.");}
    else result=await db.from("course_resources").insert({...legacy,created_by:userId});break;
   }
   let previous:Attachment|null=null;
   if(body.id){const old=await db.from("course_resources").select("file_path,file_name,file_size,file_mime").eq("id",body.id).maybeSingle();assertOk(old);if(!old.data)throw Error("Материал табылмады.");previous=attachmentFrom(old.data);}
   let attachment=body.removeFile?null:previous;let uploadedPath:string|null=null;
   if(!dest&&!body.body.trim()&&!body.file&&!attachment)throw Error("Мәтінді, файлды немесе сілтемені қосыңыз.");
   if(body.kind==='presentation'&&!dest&&!body.file&&!attachment)throw Error("Презентацияның файлын немесе сілтемесін қосыңыз.");
   if(body.file){
    const type=validateTaskFile(body.file);const path=crypto.randomUUID()+'.'+extension(body.file.name);
    const uploaded=await db.storage.from(TASK_BUCKET).upload(path,body.file,{contentType:type.mime,upsert:false});
    if(uploaded.error)throw Error(`Файл жүктелмеді: ${uploaded.error.message}`);
    uploadedPath=path;attachment={path,name:body.file.name.replace(/[\\/\x00-\x1f]/g,'_'),size:body.file.size,mime:type.mime};
   }
   const payload={lesson_id:lesson.id,title:body.title.trim(),url:dest,body:body.body.trim(),kind:body.kind,file_path:attachment?.path||null,file_name:attachment?.name||null,file_size:attachment?.size||null,file_mime:attachment?.mime||null};
   try{
    if(body.id){result=await db.from("course_resources").update(payload).eq("id",body.id).select("id");if(!result.error&&!result.data?.length)throw Error("Материал табылмады немесе рұқсат жоқ.");}
    else result=await db.from("course_resources").insert({...payload,created_by:userId});
    // Explicit database rejections are safe to clean up; connection failures may
    // have committed the metadata. Keep the upload on uncertain outcomes.
    if(result.error){if(uploadedPath&&result.error.code)await removeAttachment(db,uploadedPath);throw Error(result.error.message);}
   }catch(e){if(uploadedPath&&result&&!result.error&&!result.data?.length&&body.id)await removeAttachment(db,uploadedPath);throw e;}
   if(previous&&previous.path!==attachment?.path)warning=await removeAttachment(db,previous.path);
   break;
  }
  case "deleteResource":{
   let oldPath:string|null=null;
   if(body.filesReady!==false){const old=await db.from("course_resources").select("file_path").eq("id",body.id).maybeSingle();assertOk(old);if(!old.data)throw Error("Материал табылмады.");oldPath=old.data.file_path;}
   result=await db.from("course_resources").delete().eq("id",body.id).select("id");if(!result.error&&!result.data?.length)throw Error("Материал табылмады немесе рұқсат жоқ.");assertOk(result);
   if(oldPath)warning=await removeAttachment(db,oldPath);break;
  }
  case "saveLesson":{
   const l=body.lesson;if(!validLesson(l))throw Error("Сабақ атауын және барлық слайдтарды толтырыңыз (1–200 слайд).");
   result=await db.from("course_lesson_content").upsert({lesson_id:l.id,title:l.title.trim(),short:l.short,model:l.model,slides:l.slides,updated_at:new Date().toISOString()},{onConflict:"lesson_id"});break;
  }
  case "saveHtml":
   if(!lesson||!body.html.trim()||new TextEncoder().encode(body.html).length>HTML_LIMIT||!body.filename.trim()||body.filename.length>180)throw Error("HTML коды бос немесе көлемі 2 МБ-тан асады.");
   result=await db.from("course_lesson_html").upsert({lesson_id:lesson.id,html:body.html,filename:body.filename,updated_at:new Date().toISOString()},{onConflict:"lesson_id"});break;
  case "resetHtml":
   if(!lesson)throw Error("Тақырып табылмады.");result=await db.from("course_lesson_html").delete().eq("lesson_id",lesson.id).select("lesson_id");if(!result.error&&!result.data?.length)throw Error("HTML нұсқасы табылмады немесе рұқсат жоқ.");break;
  case "resetLesson":
   if(!lesson)throw Error("Тақырып табылмады.");result=await db.from("course_lesson_content").delete().eq("lesson_id",lesson.id).select("lesson_id");if(!result.error&&!result.data?.length)throw Error("Өзгеріс табылмады немесе рұқсат жоқ.");break;
 }
 assertOk(result!);const state=await loadState(userId);return warning?{...state,warning}:state;
}
