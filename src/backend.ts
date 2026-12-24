import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {lessons, type Lesson} from "./course";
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
export type Resource={id:string;lessonId:string;title:string;url:string;body:string;kind:"task"|"presentation"};
export const HTML_LIMIT=2*1024*1024;
export type LessonHtml={html:string;filename:string;version:string};
export type CourseState={owner:boolean;progress:{lessonId:string;slide:number;done:number}[];resources:Resource[];resourceProgress:{resourceId:string;done:number}[];overrides:Record<string,Lesson>;htmlLessons:Record<string,string>};
export const emptyState:CourseState={owner:false,progress:[],resources:[],resourceProgress:[],overrides:{},htmlLessons:{}};
function requireClient(){if(!supabase)throw Error("Supabase әлі қосылмаған.");return supabase;}
function validUrl(raw:string){
  const u=new URL(raw);
  if(u.protocol!=="https:"||u.username||u.password||u.origin===location.origin||u.href.length>4000)throw Error("Сыртқы HTTPS сілтемесі қажет.");
  return u.href;
}
const validLesson=(l:Lesson)=>lessons.some(x=>x.id===l.id)&&l.title.trim().length>0&&l.title.length<=180&&l.short.length<=300&&l.slides.length>=1&&l.slides.length<=200&&l.slides.every(s=>s.title.trim().length>0&&s.title.length<=180&&s.text.trim().length>0&&s.text.length<=12000&&(s.formula||"").length<=1000);
function assertOk(...rs:{error:{message:string}|null}[]){for(const r of rs)if(r.error)throw Error(r.error.message);}
export async function loadState(userId?:string):Promise<CourseState>{
 const db=requireClient();
 const [c,h]=await Promise.all([db.from("course_lesson_content").select("lesson_id,title,short,model,slides"),db.from("course_lesson_html").select("lesson_id,updated_at")]);
 assertOk(c,h);
 const base:CourseState={...emptyState,overrides:{},htmlLessons:{}};
 for(const x of h.data||[])base.htmlLessons[x.lesson_id]=x.updated_at;
 for(const x of c.data||[]){const l:Lesson={id:x.lesson_id,title:x.title,short:x.short,model:x.model,slides:x.slides};if(validLesson(l))base.overrides[l.id]=l;}
 if(!userId)return base;
 const [a,p,rp,r]=await Promise.all([db.from("course_authors").select("user_id").eq("user_id",userId).limit(1),db.from("lesson_progress").select("lesson_id,slide,done").eq("user_id",userId),db.from("resource_progress").select("resource_id,done").eq("user_id",userId),db.from("course_resources").select("id,lesson_id,title,url,body,kind").order("created_at",{ascending:false})]);
 assertOk(a,p,rp,r);
 return {...base,resources:(r.data||[]).map(x=>({id:x.id,lessonId:x.lesson_id,title:x.title,url:x.url||"",body:x.body||"",kind:x.kind})),owner:!!a.data?.length,progress:(p.data||[]).map(x=>({lessonId:x.lesson_id,slide:x.slide,done:x.done?1:0})),resourceProgress:(rp.data||[]).map(x=>({resourceId:x.resource_id,done:x.done?1:0}))};
}
export async function loadLessonHtml(lessonId:string):Promise<LessonHtml|null>{
 const db=requireClient();const result=await db.from("course_lesson_html").select("html,filename,updated_at").eq("lesson_id",lessonId).maybeSingle();assertOk(result);return result.data?{html:result.data.html,filename:result.data.filename,version:result.data.updated_at}:null;
}
type Action=
 | {action:"progress";lessonId:string;slide:number;done:boolean}
 | {action:"resourceDone";id:string;done:boolean}
 | {action:"saveResource";id?:string;lessonId:string;title:string;url:string;body:string;kind:Resource["kind"]}
 | {action:"deleteResource";id:string}
 | {action:"saveLesson";lesson:Lesson}
 | {action:"resetLesson";lessonId:string}
 | {action:"saveHtml";lessonId:string;html:string;filename:string}
 | {action:"resetHtml";lessonId:string};
export async function saveAction(userId:string, body:Action):Promise<CourseState>{
 const db=requireClient(); const lesson="lessonId" in body?lessons.find(l=>l.id===body.lessonId):null; let result;
 switch(body.action){
  case "progress":
   if(!lesson||!Number.isInteger(body.slide)||body.slide<0||body.slide>=200)throw Error("Қате слайд.");
   result=await db.from("lesson_progress").upsert({user_id:userId,lesson_id:lesson.id,slide:body.slide,done:body.done,updated_at:new Date().toISOString()},{onConflict:"user_id,lesson_id"});break;
  case "resourceDone":
   result=await db.from("resource_progress").upsert({user_id:userId,resource_id:body.id,done:body.done},{onConflict:"user_id,resource_id"});break;
  case "saveResource":{
   if(!lesson||!body.title.trim()||body.title.trim().length>120||body.body.length>12000||(!body.url.trim()&&!body.body.trim())||(body.kind==="presentation"&&!body.url.trim()))throw Error("Атауды, мәтінді және сілтемені тексеріңіз.");
   const payload={lesson_id:lesson.id,title:body.title.trim(),url:body.url.trim()?validUrl(body.url.trim()):null,body:body.body.trim(),kind:body.kind};
   if(body.id){result=await db.from("course_resources").update(payload).eq("id",body.id).select("id");if(!result.error&&!result.data?.length)throw Error("Материал табылмады немесе рұқсат жоқ.");}
   else result=await db.from("course_resources").insert({...payload,created_by:userId});break;
  }
  case "deleteResource":
   result=await db.from("course_resources").delete().eq("id",body.id).select("id");if(!result.error&&!result.data?.length)throw Error("Материал табылмады немесе рұқсат жоқ.");break;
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
 assertOk(result);return loadState(userId);
}
