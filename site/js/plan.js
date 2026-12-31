/* Planer ohne Oberfläche: Aufgaben, Termine, Prüfungen, Lernplan, Abgleich mit dem eigenen Google-Script */
import {S,toast} from './core.js';
export const pad=n=>String(n).padStart(2,'0');
export const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export const pd=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
export const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
export const sod=d=>{const x=new Date(d);x.setHours(0,0,0,0);return x};
export const today=()=>sod(new Date());
export const dd=(a,b)=>Math.round((sod(a)-sod(b))/864e5);
export const hhmm=d=>`${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const dLong=d=>d.toLocaleDateString('de-CH',{weekday:'long',day:'numeric',month:'long'});
export const dShort=d=>d.toLocaleDateString('de-CH',{weekday:'short',day:'numeric',month:'numeric'});
export const dur=m=>m>=60?`${Math.floor(m/60)} Std.${m%60?' '+m%60+' Min.':''}`:`${m} Min.`;
export const inDays=n=>n===0?'heute':n===1?'morgen':n===2?'übermorgen':n<0?`vor ${-n} ${n===-1?'Tag':'Tagen'}`:`in ${n} Tagen`;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* ---- Speicher: jede Änderung trägt ihren Zeitpunkt, die neuste gewinnt ---- */
let B=S.get('bx',{}),EV=S.get('ev',{at:0,list:[]}),ML=S.get('ml',{at:0,list:[]});
const subs=new Set();export const onChange=f=>{subs.add(f);return()=>subs.delete(f)};const ping=()=>subs.forEach(f=>f());
let st;const later=()=>{clearTimeout(st);if(hub())st=setTimeout(()=>sync().catch(()=>{}),1500)};
export function put(id,v,quiet){B[id]={v,u:Math.max(Date.now(),(B[id]?.u||0)+1)};S.set('bx',B);later();if(!quiet)ping()}
export function absorb(o){for(const [k,x] of Object.entries(o||{}))if(/^(td|ex|dn|ml|lv)\//.test(k)&&x&&typeof x.u==='number'&&(!B[k]||x.u>B[k].u))B[k]=x;S.set('bx',B);ping()}
export const val=id=>B[id]?.v??null;
const all=p=>Object.entries(B).filter(([k,x])=>k.startsWith(p+'/')&&x.v!=null).map(([k,x])=>({...x.v,id:k.slice(p.length+1)}));
/* Aufgaben */
export const todos=()=>all('td');
export const openTodos=()=>todos().filter(t=>!t.done).sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:(a.due||'9')>(b.due||'9')?1:(a.prio||2)-(b.prio||2));
export function addTodo(o){const id=uid();put('td/'+id,{t:String(o.t).slice(0,200),due:o.due||null,prio:+o.prio||2,cat:o.cat==='ha'?'ha':'todo',done:0,at:Date.now()});return id}
export const setTodo=(id,o)=>{const t=val('td/'+id);if(t)put('td/'+id,{...t,...o})};
export const doneTodo=(id,on)=>setTodo(id,{done:on?Date.now():0});
export const delTodo=id=>put('td/'+id,null);
/* Termine */
const mk=e=>({...e,s:e.all?pd(e.d1):new Date(e.s),e:e.all?pd(e.d2||iso(addD(pd(e.d1),1))):new Date(e.e)});
export const events=()=>[...EV.list,...all('lv').map(e=>({...e,local:1}))].map(mk);
export const evAt=()=>EV.at;
const ferien=()=>events().filter(e=>e.all&&/ferien/i.test(e.t)).map(e=>[+e.s,+e.e]);
export function visible(){const F=ferien();return events().filter(e=>!(e.rec&&!e.all&&F.some(([a,b])=>+e.s>=a&&+e.s<b)))}
export const onDay=(e,d)=>{const a=+sod(d),b=+addD(sod(d),1);return e.all?(+e.s<b&&+e.e>a):(+e.s<b&&+e.e>a&&+e.s>=a)};
export const dayEvents=d=>visible().filter(e=>onDay(e,d)).sort((a,b)=>(b.all?1:0)-(a.all?1:0)||a.s-b.s);
const span=(date,start,end)=>{if(!start)return {all:true,d1:date,d2:iso(addD(pd(date),1))};const [h,m]=start.split(':').map(Number),s=pd(date);s.setHours(h,m);let e;if(end){const [x,y]=end.split(':').map(Number);e=pd(date);e.setHours(x,y);if(e<=s)e=addD(e,1)}else e=new Date(+s+36e5);return {all:false,s:+s,e:+e}};
export async function addEvent(o){const x={t:String(o.t).slice(0,200),loc:o.loc||'',...span(o.date,o.start,o.end)};
 if(hub()){const r=await call('add',{ev:x});EV.list.push({...x,id:r.id,cid:r.cid});S.set('ev',EV);ping();return {id:r.id}}const id=uid();put('lv/'+id,x);return {id,local:1}}
export async function delEvent(e){if(e.local){put('lv/'+e.id,null);return}await call('del',{id:e.id,cid:e.cid,s:e.all?e.d1:+e.s});EV.list=EV.list.filter(x=>!(x.id===e.id&&(x.all?x.d1===e.d1:x.s===+e.s)));S.set('ev',EV);ping()}
export async function moveEvent(e,date,start){const len=e.all?0:+e.e-+e.s,n=span(date,start||(e.all?null:hhmm(e.s)));if(!n.all&&len)n.e=n.s+len;const raw={t:e.t,loc:e.loc||'',...n};
 if(e.local){put('lv/'+e.id,raw);return}await call('mov',{id:e.id,cid:e.cid,s:e.all?e.d1:+e.s,ev:raw});EV.list=EV.list.map(x=>x.id===e.id&&(x.all?x.d1===e.d1:x.s===+e.s)?{...x,...raw}:x);S.set('ev',EV);ping()}
/* Prüfungen aus dem Kalender */
const SUBJ=[[/^F\.?\s/,'Französisch'],[/^E\s/,'Englisch'],[/^M\s/,'Mathe'],[/^W\+R/,'W+R'],[/^FRW/,'FRW'],[/^T\+U/,'T+U'],[/^Deutsch/i,'Deutsch'],[/^HKB/,'HKB'],[/^\d{3}-[A-Z]/,'ÜK']];
export const EXRE=/(^|[^a-zäöü])(tests?|prüfung(en)?|exam|essay|voc|voci|vokabeln?|literatur|probeprüfung|klausur|abschlussprüfung)(?![a-zäöü])/i;
export const isExam=e=>/^\d{3}-[A-Z]/.test(e.t)||EXRE.test(e.t);
function exOf(e){const m=SUBJ.find(([r])=>r.test(e.t)),subj=m?m[1]:(e.t.split(/\s+/).find(w=>!EXRE.test(w)&&w.length>1)||'Prüfung').replace(/[:,.]$/,'');
 let det=subj==='ÜK'?e.t:e.t.replace(/^\S+\s+LI\s*\d+\s*/,'').trim();if(subj!=='ÜK'&&det.toLowerCase().startsWith(subj.toLowerCase()))det=det.slice(subj.length).trim();det=det.replace(/^(?:F\.?|E|M|W\+R|T\+U|FRW|HKB)(?=\s)/,'').replace(/^[:\-\s]+/,'')||'Prüfung';
 const k=iso(e.s)+'_'+subj.normalize('NFD').replace(/[^A-Za-z0-9]/g,''),def=subj==='ÜK'?180:/literatur/i.test(det)?60:['Mathe','Französisch','W+R','FRW'].includes(subj)?180:150,o=val('ex/'+k)||{};
 return {k,subj,det,name:subj==='ÜK'?det:det.includes(subj)?det:`${subj}: ${det}`,d:sod(e.s),t:e.all?null:e.s,req:+o.min||def,win:subj==='ÜK'?21:14,notes:o.notes||'',topics:Array.isArray(o.topics)?o.topics:[],off:!!o.off,ev:e}}
export function exams(from=today(),days=28){const seen=new Set();return visible().filter(isExam).map(exOf).filter(x=>x.d>=from&&x.d<=addD(today(),days)&&!seen.has(x.k)&&seen.add(x.k)).sort((a,b)=>a.d-b.d)}
export const setExam=(k,o)=>put('ex/'+k,{...val('ex/'+k),...o});
/* Themen aus den Lernzielen, sonst eine bewährte Reihenfolge pro Fach. Ohne KI. */
const TOP={Mathe:['Regeln und Formeln auf ein Blatt','Grundaufgaben ohne Lösung','Textaufgaben','Eigene Fehler nochmals rechnen'],Französisch:['Voci in beide Richtungen','Verben und Zeiten','Grammatik mit Beispielsätzen','Text lesen und zusammenfassen'],Englisch:['Voci in beide Richtungen','Grammatik mit Beispielsätzen','Reading und Listening','Kurzen Text schreiben'],'W+R':['Begriffe in eigenen Worten','Gesetzesartikel finden und anwenden','Fälle lösen','Eigene Fehler nochmals anschauen'],FRW:['Buchungssätze','Konten und Abschluss','Rechnungen mit Kennzahlen','Alte Aufgaben ohne Lösung'],'ÜK':['Leistungsziele durchgehen','Begriffe in eigenen Worten','Fallbeispiele aus der Bank','Schwache Ziele nochmals']};
export function suggest(x,notes){const p=String(notes||'').split(/\n|;|•|,(?=\s*[A-ZÄÖÜ])/).map(s=>s.replace(/^[\s\-*\d.)]+/,'').trim()).filter(s=>s.length>3).map(s=>s.slice(0,80));return [...(p.length>1?p.slice(0,7):[...p,...(TOP[x.subj]||['Zusammenfassung schreiben','Begriffe in eigenen Worten','Aufgaben ohne Lösung','Schwache Themen nochmals'])]),'Probeprüfung unter Zeitdruck']}
/* Lernplan */
const OFF=['12-24','12-25','12-26','12-31','01-01'];
export const conf=()=>({start:null,blocked:[],...S.get('plan',{})});
const setConf=o=>{S.set('plan',{...conf(),...o});later();ping()};
export const replan=()=>setConf({start:iso(today())});
export const block=(date,on)=>{const s=new Set(conf().blocked);on?s.add(date):s.delete(date);setConf({blocked:[...s].filter(x=>x>=iso(addD(today(),-7))).sort()})};
function cap(d,vis,bl){if(bl.includes(iso(d)))return 0;if(OFF.includes(iso(d).slice(5)))return 0;const we=d.getDay()%6===0;let c=we?120:60;if(vis.some(e=>!e.all&&!e.rec&&onDay(e,d)&&e.s.getHours()>=17&&e.s.getHours()<22))c=we?60:0;if(+d===+today()&&new Date().getHours()>=21)c=0;return c}
const done=()=>all('dn');
export const isDone=key=>!!val('dn/'+key);
export const learned=k=>done().filter(v=>v.e===k).reduce((s,v)=>s+(+v.m||0),0);
export function setBlock(b,on){put('dn/'+b.key,on?{e:b.x.k,m:b.m,d:b.key.slice(0,10)}:null)}
export function plan(){const c=conf(),start=c.start?pd(c.start):today(),ex=exams(start).filter(x=>!x.off);if(!ex.length)return {days:[],short:[],ex};
 const vis=visible(),dn=done(),before=iso(start),rem={},n={};ex.forEach(x=>{rem[x.k]=Math.max(0,x.req-dn.filter(v=>v.e===x.k&&v.d<before).reduce((s,v)=>s+(+v.m||0),0));n[x.k]=0});
 const days=[],last=ex.at(-1).d,C=new Map(),cp=d=>{const k=+d;if(!C.has(k))C.set(k,cap(d,vis,c.blocked));return C.get(k)};
 for(let d=new Date(start);d<last;d=addD(d,1)){let c2=cp(d);const bl=[];if(!c2)continue;const act=ex.filter(x=>x.d>d&&rem[x.k]>0&&dd(x.d,d)<=x.win);
  const add=(x,m,lab)=>{m=Math.min(m,rem[x.k],c2);if(m<15)return;const f=1-rem[x.k]/x.req,ph=lab||(f<.34?'Stoff erarbeiten und zusammenfassen':f<.6?'Üben und Aufgaben lösen':'Probeprüfung unter Zeitdruck'),tp=x.topics.length?x.topics[n[x.k]%x.topics.length]:'';n[x.k]++;bl.push({key:`${iso(d)}_${x.k}_${bl.length}`,x,m,ph,tp,d:new Date(d)});rem[x.k]-=m;c2-=m};
  const left=x=>{let k=0;for(let y=new Date(d);y<x.d;y=addD(y,1))if(cp(y))k++;return Math.max(1,k)};let nu=0;
  act.sort((a,b)=>a.d-b.d).forEach(x=>{if(c2<30)return;if(dd(x.d,d)===1){add(x,c2,'Schlusscheck: Fehler und schwache Themen');return}const res=Math.min(30,rem[x.k]),sh=Math.ceil((rem[x.k]-res)/Math.max(1,left(x)-1)/15)*15;if(nu>=2||rem[x.k]-res<15)return;nu++;add(x,Math.min(Math.max(30,sh),rem[x.k]-res))});
  if(bl.length)days.push({d:new Date(d),blocks:bl})}
 return {days,short:ex.filter(x=>rem[x.k]>0).map(x=>({x,m:rem[x.k]})),ex}}
export const dayBlocks=(d,P=plan())=>(P.days.find(x=>+x.d===+sod(d))||{blocks:[]}).blocks;
/* Mails */
export const mails=()=>ML.list.filter(m=>!val('ml/'+m.id)).sort((a,b)=>a.prio-b.prio||b.at-a.at);
export const mailAt=()=>ML.at;export const mailOff=()=>ML.off;
export const readMail=(id,on=true)=>put('ml/'+id,on?{r:1}:null);
export function mailRule(from,yes){const w={yes:[],no:[],...S.get('mw',{})};w.yes=w.yes.filter(x=>x!==from);w.no=w.no.filter(x=>x!==from);w[yes?'yes':'no'].push(from);S.set('mw',w);if(!yes){ML.list=ML.list.filter(m=>m.addr!==from);S.set('ml',ML)}later();ping()}
/* ---- Verbindung zum eigenen Google-Script ---- */
export const hub=()=>S.get('hub');
export const hubErr=()=>err;let err='',busy=null;
export async function call(a,d={},h=hub()){if(!h)throw Error('Google ist noch nicht verbunden.');let r;const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
 try{r=await fetch(h.url,{method:'POST',body:JSON.stringify({k:h.key,a,...d}),credentials:'omit',signal:c.signal})}catch{throw Error(navigator.onLine?'Google antwortet nicht. Prüfe die Adresse und ob «Jeder» Zugriff hat.':'Du bist offline.')}finally{clearTimeout(t)}
 let j;try{j=await r.json()}catch{throw Error('Die Antwort kam nicht vom Script. Stelle es nochmals bereit und kopiere die Adresse neu.')}
 if(j.err)throw Error(j.err==='key'?'Der Schlüssel passt nicht zum Script. Kopiere das Script nochmals.':j.err);return j}
const KV=['pf','prof','saved','links','votes','learn','name','sparen','ziel','plan','mw'],hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=h*33^s.charCodeAt(i);return (h>>>0).toString(36)+s.length};
const kvVal=k=>{const v=S.get(k);return k==='saved'&&v?v.slice(0,60).map(({id,t,d,u,s,at,cat,v,lang,img})=>({id,t,d:(d||'').slice(0,240),u,s,at,cat,v,lang,img})):v};
export function sync(){return busy||=(async()=>{try{const M=S.get('kvm',{}),items={...B},now=Date.now();
  for(const k of KV){const v=kvVal(k);if(v==null)continue;const h=hash(JSON.stringify(v));if(!M[k])M[k]={h,u:1};else if(M[k].h!==h)M[k]={h,u:now};items['kv/'+k]={v,u:M[k].u}}
  const r=await call('all',{items,from:iso(addD(today(),-14)),to:iso(addD(today(),120))});let kv=false;
  for(const [id,x] of Object.entries(r.items||{})){if(id.startsWith('kv/')){const k=id.slice(3);if(KV.includes(k)&&x.v!=null&&x.u>(M[k]?.u||0)){const mine=S.get(k);if(k==='pf'&&!(Array.isArray(x.v)&&x.v.every(p=>p&&typeof p.sym==='string'&&p.qty>0)))continue;if(JSON.stringify(mine)!==JSON.stringify(x.v)){S.set(k,x.v);kv=true}M[k]={h:hash(JSON.stringify(kvVal(k))),u:x.u}}}else if(!B[id]||x.u>B[id].u)B[id]=x}
  const old=now-60*864e5;for(const k in B)if((B[k].v==null&&B[k].u<old)||(k.startsWith('ml/')&&B[k].u<old))delete B[k];
  S.set('bx',B);S.set('kvm',M);if(r.ev)S.set('ev',EV={at:now,list:r.ev});S.set('ml',ML={at:now,list:r.ml||[],off:!!r.mlOff});err='';
  for(const e of all('lv')){const {id,...x}=e;await call('add',{ev:x}).then(g=>{EV.list.push({...x,id:g.id,cid:g.cid});put('lv/'+id,null,1)})}
  S.set('ev',EV);ping();return kv}catch(e){err=e.message;ping();throw e}finally{busy=null}})()}
let lastS=0;export const auto=()=>{if(hub()&&!document.hidden&&Date.now()-lastS>12e4){lastS=Date.now();sync().catch(()=>{})}};
/* ---- Eingabe verstehen ---- */
const WD=['sonntag','montag','dienstag','mittwoch','donnerstag','freitag','samstag'],WS=['So','Mo','Di','Mi','Do','Fr','Sa'],MO=['januar','februar','märz','april','mai','juni','juli','august','september','oktober','november','dezember'],NUM={ein:1,eine:1,einem:1,einer:1,zwei:2,drei:3,vier:4,fünf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10,elf:11,zwölf:12};
const L='(^|[^a-zäöüA-ZÄÖÜ])',R='(?![a-zäöüA-ZÄÖÜ])';
export function when(text){let t=' '+text+' ',date=null,start=null,end=null,m;const t0=today();const cut=x=>{t=t.replace(x,' ')},rx=(s,f='i')=>t.match(new RegExp(L+s+R,f));
 const next=i=>{let n=(i-t0.getDay()+7)%7;return addD(t0,n||7)};
 /* Datum */
 if(m=rx('(?:am\\s+|bis\\s+(?:zum\\s+)?|vom\\s+|den\\s+)*(\\d{1,2})\\.\\s?(\\d{1,2})\\.(\\d{4}|\\d{2}(?!\\s*uhr))?')){if(+m[3]<=12&&+m[2]<=31){let y=m[4]?+m[4]:t0.getFullYear();if(y<100)y+=2000;let d=new Date(y,+m[3]-1,+m[2]);if(!m[4]&&d<t0)d=new Date(y+1,+m[3]-1,+m[2]);date=d;cut(m[0])}}
 if(!date&&(m=rx(`(?:am\\s+|bis\\s+(?:zum\\s+)?|den\\s+)*(\\d{1,2})\\.?\\s*(${MO.join('|')}|jan|feb|mär|apr|jun|jul|aug|sept?|okt|nov|dez)\\.?(?:\\s+(\\d{4}))?`))){const i=MO.findIndex(x=>x.startsWith(m[3].toLowerCase().slice(0,3)));let y=m[4]?+m[4]:t0.getFullYear(),d=new Date(y,i,+m[2]);if(!m[4]&&d<t0)d=new Date(y+1,i,+m[2]);date=d;cut(m[0])}
 if(!date&&(m=rx('(?:bis\\s+)?(übermorgen|heute|morgen(?!\\s+früh\\s+morgen))'))){date=addD(t0,{heute:0,morgen:1,übermorgen:2}[m[2].toLowerCase()]);cut(m[0])}
 if(!date&&(m=rx('in\\s+(\\d+|'+Object.keys(NUM).join('|')+')\\s+(tag(?:en)?|wochen?|monat(?:en)?)'))){const n=+m[2]||NUM[m[2].toLowerCase()];date=/^t/i.test(m[3])?addD(t0,n):/^w/i.test(m[3])?addD(t0,7*n):new Date(t0.getFullYear(),t0.getMonth()+n,t0.getDate());cut(m[0])}
 const pre='(?:(?:am|bis|ab|vom|zum|auf|nächsten?|nächster|kommenden?|kommender|diesen?|dieser|den)\\s+)*';
 if(!date&&(m=t.match(new RegExp(L+'('+pre+')('+WD.join('|')+')(?:s)?(?:\\s*(?:nächste[r]?|kommende[r]?)\\s+woche)?'+R,'i')))){date=next(WD.indexOf(m[3].toLowerCase()));if(/nächste[r]?\s+woche/i.test(m[0])){const mo=next(1);date=addD(mo,(WD.indexOf(m[3].toLowerCase())+6)%7)}cut(m[0])}
 if(!date&&(m=t.match(new RegExp(L+'((?:(?:am|bis|nächsten?|kommenden?)\\s+)*)('+WS.join('|')+')\\.?(?=\\s*(?:$|[,;]|\\d|um|ab|von))')))&&(m[2]||!/^\s*(So|Do|Mi)\s+[a-zäöü]/.test(t))){date=next(WS.indexOf(m[3]));cut(m[0])}
 if(!date&&(m=rx('(?:am\\s+)?wochenende'))){date=next(6);cut(m[0])}
 if(!date&&(m=rx('nächste\\s+woche'))){date=next(1);cut(m[0])}
 /* Zeit */
 const pm=/abends|nachmittags|am (?:abend|nachmittag)|heute abend|abend(?![a-zäöü])|nachmittag(?![a-zäöü])/i.test(t),am=/morgens|vormittags|in der früh|früh(?![a-zäöü])/i.test(t),H=(h,mi=0)=>{h=+h;if(pm&&h<12||(!am&&h>=1&&h<=5))h+=12;return h<24&&+mi<60?`${pad(h)}:${pad(+mi||0)}`:null};
 if(m=t.match(/(?:von\s+|ab\s+|um\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr\s*)?(?:bis|[-–])\s*(\d{1,2})(?:[:.](\d{2}))?\s*(uhr)?(?![\d.])/i)){if(m[5]||m[2]||m[4]||/von\s/i.test(m[0])){start=H(m[1],m[2]);end=H(m[3],m[4]);if(start&&end)cut(m[0]);else start=end=null}}
 if(!start&&(m=t.match(/(?:um\s+|ab\s+|gegen\s+)?halb\s+(\d{1,2}|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|eins)(?:\s*uhr)?(?![\wäöü])/i))){const h=(+m[1]||NUM[m[1].toLowerCase()]||1);const z=H(h);if(z){const [a]=z.split(':');start=`${pad((+a+23)%24)}:30`;cut(m[0])}}
 if(!start&&(m=t.match(/(?:um\s+|ab\s+)?viertel\s+(vor|nach)\s+(\d{1,2}|[a-zäöü]+)(?:\s*uhr)?/i))){const h=+m[2]||NUM[m[2].toLowerCase()];const z=h&&H(h);if(z){const a=+z.split(':')[0];start=m[1].toLowerCase()==='nach'?`${pad(a)}:15`:`${pad((a+23)%24)}:45`;cut(m[0])}}
 if(!start&&(m=t.match(/(?:um\s+|ab\s+|gegen\s+)?(?<![\d.])(\d{1,2})(?:[:.](\d{2}))?\s*uhr(?:\s*(\d{2}))?(?![a-zäöü])/i)||t.match(/(?:um\s+|ab\s+|gegen\s+)?(?<![\d.])(\d{1,2}):(\d{2})(?!\d)/)||t.match(/um\s+(\d{1,2})(?:\.(\d{2}))?(?![\d.])/i))){start=H(m[1],m[2]||m[3]);if(start)cut(m[0])}
 if(!start&&(m=t.match(new RegExp(L+'(?:um|ab|gegen)\\s+('+Object.keys(NUM).filter(x=>x.length>3||x==='elf').join('|')+')(?:\\s+uhr)?'+R,'i')))){start=H(NUM[m[2].toLowerCase()]);if(start)cut(m[0])}
 if(start||pm)t=t.replace(new RegExp(L+'(?:am\\s+)?(?:abends?|nachmittags?|morgens|vormittags|früh)'+R,'gi'),' ');
 return {date:date?iso(date):null,start,end,rest:t.replace(/\s+/g,' ').trim()}}
export const tidy=s=>{let t=' '+s.replace(/\s+/g,' ').trim()+' ';t=t.replace(/^\s*(?:(?:bitte|ok|okay|hey|und|ich|kannst du|könntest du)[, ]+)*/i,' ').replace(/^\s*(?:erinner[en]?\s+mich\s*(?:bitte\s*)?(?:daran\s*)?,?\s*(?:dass\s+ich\s+|an\s+(?:das\s+|die\s+|den\s+)?)?|ich\s+muss\s+(?:noch\s+)?|muss\s+(?:noch\s+)?|(?:trag|trage|füge?|mach|mache|erstelle?|notiere?|schreib|speichere?|neuer?|neues)\s+(?:mir\s+)?(?:bitte\s+)?(?:(?:einen?|eine|neue[nrs]?|das|den|die)\s+)*(?:termin|aufgabe|to-?dos?|hausaufgabe|prüfung(?=\s*:)|eintrag|event)?\s*(?::|ein(?=\s)|für\s+|mit\s+dem\s+titel\s+)?\s*|(?:termin|aufgabe|to-?do|hausaufgaben?|ha)\s*:?\s+)/i,' ').replace(/[\s,;:.]*(?:eintragen|hinzufügen|notieren|erstellen|ein|hinzu|auf(?=\s*$)|bitte)[\s.!]*$/i,' ').replace(/^\s*(?:an|am|um|bis|für|:|,|dass|zu)\s+/i,' ').replace(/\s+(?:am|um|bis|ab|für|von|den|zum)\s*$/i,' ').replace(/\s+([,.;])/g,'$1').replace(/^[\s,:;.\-]+|[\s,:;.\-]+$/g,'').trim();t=t.replace(/^(?:ein\s*:\s*|(?:das|die|den|dem|einen?)\s+(?=\S+\s+\S))/i,'');if(/^mit\s/i.test(t))t='Termin '+t;return t?t[0].toUpperCase()+t.slice(1):''};
export function parse(text){const w=when(text),imp=/(^|\s)(wichtig|dringend|unbedingt)(?=[\s:!,.]|$)/i.test(text),irg=/irgendwann|wenn zeit/i.test(text);let title=tidy(w.rest.replace(/(^|\s)(wichtig|dringend|unbedingt|irgendwann)(?=[\s:!,.]|$)[:!]?/gi,' '));
 const ha=/(^|[^a-zäöü])(ha|hausaufgaben?|seiten?\s*\d|s\.\s?\d|voci lernen|arbeitsblatt|zusammenfassung|präsentation|vortrag|dossier)(?![a-zäöü])/i.test(text),todo=/erinner|muss|aufgabe|to-?do|(^|\s)bis\s/i.test(text);
 const kind=EXRE.test(text)&&!/lernen|korrigieren|unterschreiben/i.test(text)?'exam':w.start&&!/erinner|(^|\s)bis\s+(?:\w+\s+)?um/i.test(text)?'event':ha?'ha':todo?'todo':/termin|treffen|party|arzt|zahnarzt|coiffeur|training|match|essen mit|geburtstag|fest|ferien|sitzung|konzert|ausflug|reise|meeting|abgemacht/i.test(text)&&w.date?'event':'todo';
 return {kind,t:title||text.trim(),date:w.date,start:w.start,end:w.end,prio:imp?1:irg?3:2}}
