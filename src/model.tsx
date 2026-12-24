import { useEffect, useRef, useState } from "react";
type P=[number,number,number];
type Edge={a:P;b:P;c?:string;dash?:boolean;width?:number};
type Face={p:P[];c:string};
type Label={p:P;t:string;c?:string};
type Scene={edges:Edge[];faces:Face[];labels:Label[]};
const blue="#6656dc",pink="#ec6889",teal="#0aaba1",orange="#f59e42",gray="#677c9b";
const p=(x:number,y:number,z:number):P=>[x,y,z];
const scene=(type:string):Scene=>{
 const edges:Edge[]=[],faces:Face[]=[],labels:Label[]=[];
 const edge=(a:P,b:P,c=blue,dash=false,width=2)=>edges.push({a,b,c,dash,width});
 const face=(pts:P[],c="rgba(102,86,220,.13)",outline=true)=>{faces.push({p:pts,c});if(outline)pts.forEach((a,i)=>edge(a,pts[(i+1)%pts.length]));};
 const label=(pt:P,t:string,c=gray)=>labels.push({p:pt,t,c});
 const plane=(z=0,c="rgba(24,181,174,.18)")=>{face([p(-1.65,-1.35,z),p(1.65,-1.35,z),p(1.65,1.35,z),p(-1.65,1.35,z)],c);};
 const box=(sx=1,sy=.8,sz=.9,showDiag=false)=>{
 const v:P[]=[p(-sx,-sy,-sz),p(sx,-sy,-sz),p(sx,sy,-sz),p(-sx,sy,-sz),p(-sx,-sy,sz),p(sx,-sy,sz),p(sx,sy,sz),p(-sx,sy,sz)];
 [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]].forEach((f,i)=>face(f.map(j=>v[j]),["rgba(102,86,220,.10)","rgba(16,185,173,.17)","rgba(102,86,220,.14)"][i%3]));
 if(showDiag){edge(v[0],v[6],pink,false,3);label(v[0],"A");label(v[6],"C₁");}
 return v;};
 const round=(r:number,z:number,n=48)=>Array.from({length:n},(_,i)=>p(r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n),z));
 const ring=(pts:P[],c=blue,dash=false)=>pts.forEach((a,i)=>edge(a,pts[(i+1)%pts.length],c,dash,1.8));
 const solid=(r1:number,r2:number,h:number,n=40)=>{
 const a=round(r1,-h/2,n),b=round(r2,h/2,n);
 if(r1>0)face(a,"rgba(102,86,220,.19)",false);
 if(r2>0)face(b,"rgba(10,171,161,.18)",false);
 for(let i=0;i<n;i++){const j=(i+1)%n;faces.push({p:[a[i],a[j],b[j],b[i]],c:"rgba(102,86,220,.075)"});if(i%5===0)edge(a[i],b[i],blue,false,1);}
 if(r1>0)ring(a);if(r2>0)ring(b,teal);
 edge(p(0,0,-h/2),p(0,0,h/2),pink,true,2.5);label(p(0,0,0),"h",pink);
 edge(p(0,0,-h/2),p(r1,0,-h/2),orange,false,2.5);label(p(r1*.55,0,-h/2),"r",orange);
 if(r1!==r2){edge(p(r1,0,-h/2),p(r2,0,h/2),teal,false,2.5);label(p((r1+r2)/2,0,0),"l",teal);}
 };
 const sphere=(r=1.25,cut=false)=>{
 const n=60;for(let i=-3;i<=3;i++){const a=i*Math.PI/8;ring(round(r*Math.cos(a),r*Math.sin(a),n),i===0?teal:"#8b9ce8",i!==0);}
 for(let j=0;j<8;j++){const b=j*Math.PI/8;ring(Array.from({length:n},(_,i)=>{let a=i*2*Math.PI/n;return p(r*Math.cos(a)*Math.cos(b),r*Math.cos(a)*Math.sin(b),r*Math.sin(a))}),"#8b9ce8",false);}
 const eq=round(r,0);face(eq,"rgba(10,171,161,.08)",false);
 edge(p(0,0,0),p(r,0,0),orange,false,2.5);label(p(0,0,0),"O");label(p(r*.55,0,0),"r",orange);
 if(cut){const z=.64; const q=Math.sqrt(r*r-z*z);const pts=round(q,z);face(pts,"rgba(236,104,137,.24)",false);ring(pts,pink);edge(p(0,0,0),p(0,0,z),pink,true,2.5);label(p(0,0,z),"H",pink);edge(p(0,0,z),p(q,0,z),teal,false,2.5);label(p(q*.6,0,z),"ρ",teal);}
 };
 switch(type){
 case "triangle":{const a=p(-1.35,-.85,0),b=p(1.3,-.85,0),c=p(-1.35,1.05,0);face([a,b,c],"rgba(102,86,220,.17)");label(a,"A");label(b,"B");label(c,"C");edge(p(-1.15,-.85,0),p(-1.15,-.65,0),teal);edge(p(-1.15,-.65,0),p(-1.35,-.65,0),teal);break;}
 case "plane":{plane();[p(-1,-.6,0),p(1,-.4,0),p(.1,.9,0)].forEach((pt,i)=>label(pt,["A","B","C"][i],blue));label(p(-1.4,1.25,0),"α",teal);break;}
 case "skew":{const v=box(1,1,1);edge(v[0],v[1],pink,false,4);edge(v[3],v[7],teal,false,4);label(v[0],"A");label(v[1],"B");label(v[3],"D");label(v[7],"D₁");break;}
 case "tetra":{const v=[p(-1.2,-.8,-.7),p(1.2,-.8,-.7),p(0,1.25,-.7),p(0,0,1.25)];[[0,1,2],[0,1,3],[0,2,3],[1,2,3]].forEach((f,i)=>face(f.map(j=>v[j]),i===0?"rgba(10,171,161,.18)":"rgba(102,86,220,.15)"));v.forEach((a,i)=>label(a,["A","B","C","D"][i]));break;}
 case "parallel":{plane(-.85);plane(.85,"rgba(102,86,220,.2)");edge(p(-1.3,0,-.85),p(1.3,0,-.85),teal,false,3);edge(p(-1.3,0,.85),p(1.3,0,.85),pink,false,3);label(p(-1.5,1.2,-.85),"α");label(p(-1.5,1.2,.85),"β");break;}
 case "perp":case "projection":case "threeperp":{plane(-.75);const H=p(-.5,0,-.75),A=p(-.5,0,1.25),B=p(1.15,0,-.75);edge(H,A,pink,false,3);edge(H,B,teal,false,3);edge(A,B,blue,false,3);label(A,"A",pink);label(H,"H");label(B,"B");edge(p(-.28,0,-.75),p(-.28,0,-.53),gray);edge(p(-.28,0,-.53),p(-.5,0,-.53),gray);if(type==="threeperp"){edge(p(1.15,-1.2,-.75),p(1.15,1.2,-.75),orange,false,3);label(p(1.15,1.2,-.75),"l",orange);}if(type==="perp"){edge(p(-.5,-1.2,-.75),p(-.5,1.2,-.75),orange,false,3);}break;}
 case "dihedral":{const a=p(-1.4,0,0),b=p(1.4,0,0);face([a,b,p(1.4,1.25,0),p(-1.4,1.25,0)],"rgba(10,171,161,.18)");face([a,b,p(1.4,.55,1.15),p(-1.4,.55,1.15)],"rgba(102,86,220,.2)");edge(a,b,pink,false,3);edge(p(0,0,0),p(0,1.1,0),teal,false,3);edge(p(0,0,0),p(0,.48,1),orange,false,3);label(p(0,0,0),"O");break;}
 case "axes":case "vectors":case "coordplane":case "line":{const O=p(0,0,0);[[p(1.55,0,0),"x",pink],[p(0,1.55,0),"y",teal],[p(0,0,1.55),"z",blue]].forEach(([v,t,c])=>{edge(O,v as P,c as string);label(v as P,t as string,c as string)});label(O,"O");
 if(type==="axes"){const a=p(1,.75,1.05);edge(O,a,orange,false,3);edge(a,p(1,.75,0),gray,true);edge(p(1,.75,0),p(1,0,0),gray,true);edge(p(1,.75,0),p(0,.75,0),gray,true);label(a,"A(x,y,z)",orange);}
 if(type==="vectors"){const a=p(1,-.45,.7),b=p(-.4,1,.4),s=p(.6,.55,1.1);edge(O,a,pink,false,3);edge(O,b,teal,false,3);edge(a,s,teal,true);edge(b,s,pink,true);edge(O,s,blue,false,3);label(a,"a",pink);label(b,"b",teal);label(s,"a+b",blue);}
 if(type==="coordplane"){face([p(-1.3,-1.2,0),p(1.3,-1.2,0),p(1.3,1.2,0),p(-1.3,1.2,0)],"rgba(10,171,161,.2)");edge(O,p(0,0,1.25),orange,false,4);label(p(0,0,1.25),"n",orange);}
 if(type==="line"){const a=p(-1.1,-.8,-.65),b=p(1.3,1.1,1.2);edge(a,b,blue,false,3);label(a,"A");label(b,"v",blue);}
 break;}
 case "diagonal":{box(1,1,1,true);break;}
 case "prism":{const a=[p(-1,-.8,-.95),p(1,-.8,-.95),p(-.1,1.1,-.95)],b=a.map(([x,y])=>p(x,y,.95));face(a);face(b,"rgba(10,171,161,.2)");for(let i=0;i<3;i++){face([a[i],a[(i+1)%3],b[(i+1)%3],b[i]]);}edge(p(0,0,-.95),p(0,0,.95),pink,true,3);label(p(0,0,0),"h",pink);break;}
 case "pyramid":case "frustum":{const a=[p(-1,-1,-.9),p(1,-1,-.9),p(1,1,-.9),p(-1,1,-.9)],r=type==="pyramid"?0:.48,b=a.map(([x,y])=>p(x*r,y*r,1.05));face(a);if(r)face(b,"rgba(10,171,161,.2)");for(let i=0;i<4;i++)face(r?[a[i],a[(i+1)%4],b[(i+1)%4],b[i]]:[a[i],a[(i+1)%4],b[0]]);edge(p(0,0,-.9),p(0,0,1.05),pink,true,3);label(p(0,0,0),"h",pink);if(!r)label(b[0],"S");break;}
 case "section":{box(1,1,1);const f=[p(-1,-1,.25),p(1,-1,.25),p(1,1,.25),p(-1,1,.25)];face(f,"rgba(236,104,137,.32)",false);ring(f,pink);label(p(1,1,.25),"α",pink);break;}
 case "octa":{const a=[p(-1,0,0),p(0,-1,0),p(1,0,0),p(0,1,0)];for(let i=0;i<4;i++){face([a[i],a[(i+1)%4],p(0,0,1.25)]);face([a[i],a[(i+1)%4],p(0,0,-1.25)],"rgba(10,171,161,.2)");}break;}
 case "cylinder":solid(1,1,2.2);break;
 case "cone":solid(1.2,0,2.3);break;
 case "truncatedcone":solid(1.25,.6,1.95);break;
 case "sphere":sphere();break;
 case "spherecut":sphere(1.25,true);break;
 case "inscribed":box(1,1,1);sphere(1);break;
 default:box();
 }
 return {edges,faces,labels};
};
export function Model({type,compact=false}:{type:string;compact?:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),holder=useRef<HTMLDivElement>(null);
 const [rotation,setRotation]=useState({yaw:-.65,pitch:.5,zoom:1});const drag=useRef<{x:number;y:number;yaw:number;pitch:number}|null>(null);
 useEffect(()=>{setRotation({yaw:-.65,pitch:.5,zoom:1})},[type]);
 useEffect(()=>{
 const el=canvas.current,host=holder.current;if(!el||!host)return;
 const render=()=>{
 const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const d=Math.min(devicePixelRatio||1,2);el.width=w*d;el.height=h*d;
 const ctx=el.getContext("2d");if(!ctx)return;ctx.scale(d,d);ctx.clearRect(0,0,w,h);
 const sc=scene(type);const {yaw,pitch,zoom}=rotation;
 const s=Math.min(w,h)*.26*zoom;
 const project=([x,y,z]:P)=>{const X=x*Math.cos(yaw)-y*Math.sin(yaw),Y=x*Math.sin(yaw)+y*Math.cos(yaw);return {x:w/2+X*s,y:h/2-(z*Math.cos(pitch)-Y*Math.sin(pitch))*s,depth:Y*Math.cos(pitch)+z*Math.sin(pitch)};};
 // translucent faces sorted from far to near, then highlighted edges
 sc.faces.map(f=>({f,depth:f.p.reduce((t,v)=>t+project(v).depth,0)/f.p.length})).sort((a,b)=>a.depth-b.depth).forEach(({f})=>{ctx.beginPath();f.p.forEach((a,i)=>{const q=project(a);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});ctx.closePath();ctx.fillStyle=f.c;ctx.fill();});
 sc.edges.forEach(e=>{const a=project(e.a),b=project(e.b);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=e.c||blue;ctx.setLineDash(e.dash?[5,5]:[]);ctx.lineWidth=e.width||2;ctx.lineCap="round";ctx.stroke();});
 ctx.setLineDash([]);if(!compact)sc.labels.forEach(l=>{const a=project(l.p);ctx.beginPath();ctx.arc(a.x,a.y,3.5,0,Math.PI*2);ctx.fillStyle=l.c||blue;ctx.fill();ctx.font="600 13px Arial";ctx.strokeStyle="#ffffff";ctx.lineWidth=4;ctx.strokeText(l.t,a.x+6,a.y-6);ctx.fillText(l.t,a.x+6,a.y-6);});
 };
 render();const ro=new ResizeObserver(render);ro.observe(host);return()=>ro.disconnect();
 },[type,rotation,compact]);
 return <div className={"model "+(compact?"compact":"")}><div className="model-stage" ref={holder} onPointerDown={e=>{if(compact)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,yaw:rotation.yaw,pitch:rotation.pitch}}} onPointerMove={e=>{if(drag.current){const v=drag.current;setRotation(r=>({...r,yaw:v.yaw+(e.clientX-v.x)*.009,pitch:Math.max(-1.35,Math.min(1.35,v.pitch+(e.clientY-v.y)*.009))}))}}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}><canvas ref={canvas} role="img" aria-label="Айналдыруға болатын кеңістік фигурасының моделі"/></div>{!compact&&<div className="model-controls"><span>Модельді сүйреп айналдыр</span><div><button title="Солға бұру" onClick={()=>setRotation(r=>({...r,yaw:r.yaw-.3}))}>↶</button><button title="Оңға бұру" onClick={()=>setRotation(r=>({...r,yaw:r.yaw+.3}))}>↷</button><button title="Кішірейту" onClick={()=>setRotation(r=>({...r,zoom:Math.max(.65,r.zoom-.15)}))}>−</button><button title="Үлкейту" onClick={()=>setRotation(r=>({...r,zoom:Math.min(1.35,r.zoom+.15)}))}>+</button><button onClick={()=>setRotation({yaw:-.65,pitch:.5,zoom:1})}>Қалпына келтіру</button></div></div>}</div>
}
