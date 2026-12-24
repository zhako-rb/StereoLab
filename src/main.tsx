import { useEffect,useRef,useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import { CourseApp } from "./course-app";
import { supabase } from "./backend";
import "./globals.css";

type Mode="signin"|"signup"|"reset"|"update";
function AuthDialog({mode,setMode,onClose}:{mode:Mode;setMode:(m:Mode)=>void;onClose:()=>void}){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const focusRef=useRef<HTMLInputElement>(null);
 const dialogRef=useRef<HTMLElement>(null);
 useEffect(()=>{focusRef.current?.focus()},[mode]);
 useEffect(()=>{const listener=(e:KeyboardEvent)=>{if(e.key==="Escape"&&mode!=="update")onClose();if(e.key==="Tab"&&dialogRef.current){const els=Array.from(dialogRef.current.querySelectorAll<HTMLElement>('input:not([disabled]),button:not([disabled])'));const first=els[0],last=els[els.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}};window.addEventListener("keydown",listener);return()=>window.removeEventListener("keydown",listener)},[mode,onClose]);
 const heading={signin:"Аккаунтқа кіру",signup:"Тіркелу",reset:"Құпиясөзді қалпына келтіру",update:"Жаңа құпиясөз"}[mode];
 async function submit(e:React.FormEvent){
  e.preventDefault();setMessage("");
  if(!supabase){setMessage("Алдымен Supabase жобасын қосу керек. Курс әзірше демо режимінде.");return}
  setBusy(true);
  try{
   const redirect=location.origin+location.pathname;
   if(mode==="signin"){const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;onClose();}
   if(mode==="signup"){const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:redirect}});if(error)throw error;if(data.session)onClose();else setMessage("Растау сілтемесі поштаңызға жіберілді. Поштаңызды тексеріңіз.");}
   if(mode==="reset"){const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:redirect});if(error)throw error;setMessage("Егер аккаунт бар болса, қалпына келтіру сілтемесі жіберіледі.");}
   if(mode==="update"){const {error}=await supabase.auth.updateUser({password});if(error)throw error;setMode("signin");onClose();}
  }catch(err){setMessage(err instanceof Error?err.message:"Қате орын алды. Қайта көріңіз.");}finally{setBusy(false)}
 }
 return <div className="auth-backdrop"><section ref={dialogRef} role="dialog" aria-modal="true" aria-label={heading} className="auth-card"><div className="auth-head"><span className="logo"><span>◇</span></span>{mode!=="update"&&<button className="auth-close" onClick={onClose} aria-label="Жабу">×</button>}</div><h2>{heading}</h2><p>Прогрессіңізді сақтап, оқуды кез келген құрылғыда жалғастырыңыз.</p>
 {!supabase&&<div className="auth-note">Демо режимі: Supabase конфигурациясы қажет. Сабақтарды тіркелмей оқи аласыз.</div>}
 <form onSubmit={submit}>
 {mode!=="update"&&<label>Электрондық пошта<input ref={focusRef} required type="email" autoComplete="email" placeholder="example@mail.com" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
 {mode!=="reset"&&<label>Құпиясөз<input ref={mode==="update"?focusRef:undefined} type="password" required minLength={mode==="signin"?1:8} maxLength={128} autoComplete={mode==="signin"?"current-password":"new-password"} placeholder={mode==="signin"?"Құпиясөз":"Кемінде 8 таңба"} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
 {message&&<div role="status" className="auth-note">{message}</div>}
 <button type="submit" className="primary auth-submit" disabled={busy||!supabase}>{busy?"Күтіңіз…":heading}</button>
 </form>
 {mode==="signin"&&<div className="auth-links"><button onClick={()=>{setMode("signup");setPassword("");setMessage("")}}>Жаңа аккаунт ашу</button><button onClick={()=>{setMode("reset");setPassword("");setMessage("")}}>Құпиясөзді ұмыттыңыз ба?</button></div>}
 {(mode==="signup"||mode==="reset")&&<button className="auth-return" onClick={()=>{setMode("signin");setPassword("");setMessage("")}}>Кіру бетіне оралу</button>}
 </section></div>
}
function Root(){
 const [session,setSession]=useState<Session|null>(null),[ready,setReady]=useState(!supabase),[dialog,setDialog]=useState<Mode|null>(null),[mode,setMode]=useState<Mode>("signin"),[signOutError,setSignOutError]=useState("");
 useEffect(()=>{
  if(!supabase)return;
  let live=true;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,s)=>{if(!live)return;setSession(s);setReady(true);if(event==="PASSWORD_RECOVERY"){setMode("update");setDialog("update")}else if(event==="SIGNED_OUT")setDialog(null)});
  supabase.auth.getSession().then(({data})=>{if(live){setSession(data.session);setReady(true)}}).catch(()=>{if(live)setReady(true)});
  return()=>{live=false;subscription.unsubscribe()};
 },[]);
 function show(){setMode("signin");setDialog("signin")}
 async function signOut(){if(supabase){const {error}=await supabase.auth.signOut();if(error)setSignOutError(error.message);else setSignOutError("")}}
 if(!ready)return <div className="initial-load"><div className="logo"><span>◇</span></div><h2>StereoLab</h2><p>Жүктелуде…</p></div>;
 const user=session?{id:session.user.id,name:session.user.email?.split("@")[0]||"Оқушы"}:null;
 return <>
  {signOutError&&<div role="alert" className="setup-banner">{signOutError}<button onClick={()=>setSignOutError("")}>×</button></div>}
  <CourseApp key={user?.id||"guest"} user={user} onSignIn={show} onSignOut={signOut}/>
  {dialog&&<AuthDialog mode={mode} setMode={m=>{setMode(m);setDialog(m)}} onClose={()=>setDialog(null)}/>}
 </>;
}
createRoot(document.getElementById("root")!).render(<Root/>);
