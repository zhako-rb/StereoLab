import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {lessons} from "./course";

declare global { interface Window { STEREOLAB_CONFIG?: {supabaseUrl?:string;supabasePublishableKey?:string} } }
const cfg=window.STEREOLAB_CONFIG||{};
function getClient():SupabaseClient|null{
  try{
    const url=new URL(cfg.supabaseUrl||"");
    const key=cfg.supabasePublishableKey||"";
    // Explicitly reject secret keys and obvious service_role JWTs.
    if(url.protocol!=="https:"||url.username||url.password||!key||key.startsWith("sb_secret_"))return null;
    if(!key.startsWith("sb_publishable_")){
      const parts=key.split(".");
      if(parts.length!==3)return null;
      const claims=JSON.parse(atob(parts[1].replace(/-/g,"+").replace(/_/g,"/")));
      if(claims.role!=="anon")return null;
    }
    return createClient(url.origin,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  }catch{return null;}
}
export const supabase=getClient();
export type Resource={id:string;lessonId:string;title:string;url:string};
export type CourseState={owner:boolean;progress:{lessonId:string;slide:number;done:number}[];resources:Resource[];resourceProgress:{resourceId:string;done:number}[]};
export const emptyState:CourseState={owner:false,progress:[],resources:[],resourceProgress:[]};
function requireClient(){if(!supabase)throw Error("Supabase әлі қосылмаған.");return supabase;}
function validUrl(raw:string){
  const u=new URL(raw);
  if(u.protocol!=="https:"||u.username||u.password||u.origin===location.origin||u.href.length>4000)throw Error("Сыртқы HTTPS сілтемесі қажет.");
  return u.href;
}
export async function loadState(userId:string):Promise<CourseState>{
  const db=requireClient();
  const [a,p,r,rp]=await Promise.all([
    db.from("course_authors").select("user_id").eq("user_id",userId).limit(1),
    db.from("lesson_progress").select("lesson_id,slide,done").eq("user_id",userId),
    db.from("course_resources").select("id,lesson_id,title,url").order("created_at",{ascending:false}),
    db.from("resource_progress").select("resource_id,done").eq("user_id",userId)
  ]);
  for(const result of [a,p,r,rp]) if(result.error) throw Error(result.error.message);
  return {owner:!!a.data?.length,
    progress:(p.data||[]).map(x=>({lessonId:x.lesson_id,slide:x.slide,done:x.done?1:0})),
    resources:(r.data||[]).map(x=>({id:x.id,lessonId:x.lesson_id,title:x.title,url:x.url})),
    resourceProgress:(rp.data||[]).map(x=>({resourceId:x.resource_id,done:x.done?1:0}))};
}
type Action=
 | {action:"progress";lessonId:string;slide:number;done:boolean}
 | {action:"resourceDone";id:string;done:boolean}
 | {action:"addResource";lessonId:string;title:string;url:string}
 | {action:"deleteResource";id:string};
export async function saveAction(userId:string, body:Action):Promise<CourseState>{
  const db=requireClient();
  const lesson="lessonId" in body?lessons.find(l=>l.id===body.lessonId):null;
  let result;
  switch(body.action){
    case "progress":
      if(!lesson||!Number.isInteger(body.slide)||body.slide<0||body.slide>=lesson.slides.length)throw Error("Қате слайд.");
      result=await db.from("lesson_progress").upsert({user_id:userId,lesson_id:lesson.id,slide:body.slide,done:body.done,updated_at:new Date().toISOString()},{onConflict:"user_id,lesson_id"});
      break;
    case "resourceDone":
      result=await db.from("resource_progress").upsert({user_id:userId,resource_id:body.id,done:body.done},{onConflict:"user_id,resource_id"});
      break;
    case "addResource":
      if(!lesson||!body.title.trim()||body.title.trim().length>120)throw Error("Тақырып пен атауды тексеріңіз.");
      result=await db.from("course_resources").insert({lesson_id:lesson.id,title:body.title.trim(),url:validUrl(body.url),created_by:userId});
      break;
    case "deleteResource":
      result=await db.from("course_resources").delete().eq("id",body.id).select("id");
      if(!result.error&&!result.data?.length)throw Error("Материал табылмады немесе рұқсат жоқ.");
      break;
  }
  if(result.error)throw Error(result.error.message);
  return loadState(userId);
}
