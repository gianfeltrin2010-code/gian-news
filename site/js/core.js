export const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const url=u=>/^https:\/\//.test(u||'')?esc(u):'';
export const ok=v=>typeof v==='number'&&isFinite(v);
export const S={get(k,d=null){try{const v=JSON.parse(localStorage.getItem('gn.'+k));return v??d}catch{return d}},set(k,v){try{localStorage.setItem('gn.'+k,JSON.stringify(v))}catch{toast('Der Speicher auf diesem Gerät ist voll.')}},del(k){try{localStorage.removeItem('gn.'+k)}catch{}}};
export const REPO='https://github.com/gianfeltrin2010-code/gian-news';
let tt;export function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2800)}
const loc='de-CH',tz='Europe/Zurich';
export const hm=t=>new Date(t).toLocaleTimeString(loc,{hour:'2-digit',minute:'2-digit',timeZone:tz});
export const dm=t=>new Date(t).toLocaleDateString(loc,{day:'numeric',month:'numeric',timeZone:tz});
export const dmy=t=>new Date(t).toLocaleDateString(loc,{day:'numeric',month:'numeric',year:'numeric',timeZone:tz});
export const longday=t=>new Date(t).toLocaleDateString(loc,{weekday:'long',day:'numeric',month:'long',timeZone:tz});
export const ymd=(t=Date.now())=>new Date(t).toLocaleDateString('sv-SE',{timeZone:tz});
export function ago(t){const m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<1?'gerade eben':m<60?`vor ${m} Min.`:m<60*20&&ymd(t)===ymd()?`vor ${Math.round(m/60)} Std.`:ymd(t)===ymd(Date.now()-864e5)?`gestern ${hm(t)}`:ymd(t)===ymd()?hm(t):`${dm(t)} ${hm(t)}`}
export const nf=(v,d=2)=>ok(v)?v.toLocaleString(loc,{minimumFractionDigits:d,maximumFractionDigits:d}).replace(/-/,'−'):'k. A.';
export const chf=(v,d=2)=>ok(v)?'CHF '+nf(v,d):'k. A.';
export const sg=(v,d=2)=>ok(v)?(v>0?'+':'')+nf(v,d):'k. A.';
export const pc=(v,d=2)=>{if(!ok(v))return 'k. A.';const r=+(v*100).toFixed(d)||0;return (r>0?'+':'')+nf(r,d)+' %'};
export const pw=(v,d=1)=>ok(v)?nf(v*100,d)+' %':'k. A.';
export const cls=v=>ok(v)?(v>0?'up':v<0?'dn':''):'';
export const px=v=>nf(v,Math.abs(v)<10?3:2);
export const vt=f=>{if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.hidden){const t=document.startViewTransition(f);t.finished.catch(()=>{});t.ready.catch(()=>{});return t}f()};
export const I={mehr:'<svg viewBox="0 0 24 24"><path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/></svg>',plus:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',go:'<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>',play:'<svg viewBox="0 0 24 24"><path class="fill" d="M8 5.5v13l10.5-6.5z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M8.5 6v12M15.5 6v12" stroke-width="3"/></svg>',next:'<svg viewBox="0 0 24 24"><path class="fill" d="M6 6v12l8.5-6z"/><path d="M18 6v12"/></svg>',
save:'<svg viewBox="0 0 24 24"><path d="M6 4h12v16l-6-4.5L6 20z"/></svg>',share:'<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5 12 4l4 3.5M6 11v9h12v-9"/></svg>',good:'<svg viewBox="0 0 24 24"><path d="M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2.2 2.7L12.7 10H19a1.5 1.5 0 0 1 1.5 1.9l-1.7 6.6A2 2 0 0 1 16.9 20H7"/></svg>',bad:'<svg viewBox="0 0 24 24"><path d="M17 13V4h3v9zM17 13l-4 7c-1.5 0-2.5-1-2.2-2.7L11.3 14H5a1.5 1.5 0 0 1-1.5-1.9l1.7-6.6A2 2 0 0 1 7.1 4H17"/></svg>',
search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',mic:'<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>',snd:'<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>',mute:'<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/></svg>',read:'<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>'};
/* Daten: zuerst Zwischenspeicher, dann frisch */
export const D={news:{items:[]},alerts:[],briefings:[],reels:{items:[]},market:{q:{}},hist:{},symbols:{symbols:[],indices:[],fx:[],holdings:[]},onthisday:null,status:null,push:null,lessons:[],ki:{},shorts:[],film:null,termine:[]};
const EMPTY={...D};const last={},raw={};
/* Übersetzung und Zusammenfassung an die Meldungen hängen */
export function deco(){const K=D.ki||{},f=i=>{const k=K[i.id];if(!k||i.ki)return;if(k.t&&i.lang&&i.lang!=='de'){i.t0=i.t;i.t=k.t;i.d=k.d||'';i.lg=i.lang;i.lang='de'}if(k.s?.length)i.sum=k;i.ki=1};for(const l of [D.news.items,D.alerts,D.reels.items,...D.briefings.map(b=>b.cards||[])])l.forEach(f)}
export async function load(name,{max=0}={}){
 if(max&&last[name]&&Date.now()-last[name]<max)return false;
 try{const r=await fetch(name==='lessons'||name==='termine'?name+'.json':`data/${name}.json`,{cache:'no-cache'});if(!r.ok)throw 0;const x=await r.text(),j=JSON.parse(x);last[name]=Date.now();if(raw[name]===x)return false;raw[name]=x;D[name]=j??EMPTY[name];if(name==='ki')for(const l of [D.news.items,D.alerts,D.reels.items,...D.briefings.map(b=>b.cards||[])])l.forEach(i=>{delete i.ki});deco();return true}
 catch{return false}}
export const loadAll=(names,o)=>Promise.all(names.map(n=>load(n,o))).then(r=>r.some(Boolean));
export const go=h=>{location.hash=h};
export const imgFail=()=>document.addEventListener('error',e=>{if(e.target.tagName==='IMG'){if(e.target.closest('.it'))e.target.remove();else e.target.style.visibility='hidden'}},true);
