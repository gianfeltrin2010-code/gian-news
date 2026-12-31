/* «Dein Tag»: ein einziger animierter Film mit Stimme und Musik. Die Tonspur ist die Uhr, die Bilder laufen dazu.
   Termine und Depot kommen erst hier auf dem Gerät dazu und stehen nie in der öffentlichen Datei. */
import {$,$$,esc,url,D,S,I,ok,nf,chf,sg,pc,hm,longday,ymd,toast,go} from './core.js';
import {pf,value} from './pf.js';import {scene,plakat} from './cartoon.js';import * as P from './plan.js';import * as V from './voice.js';
const au=new Audio();au.preload='metadata';
let run=null,wish=false;
const NAME={schweiz:'Schweiz',zuerich:'Zürich und Aargau',welt:'Welt',wirtschaft:'Wirtschaft',skandale:'Skandale',sport:'Sport'};
/* Film aus den Daten holen. Fehlt er, entsteht ein stummer aus den Kurzfilmen. */
const alt=l=>l.some(x=>x.ref&&D.news.items.find(n=>n.id===x.ref)?.rb); // erzählt Vergangenes als neu: nicht zeigen
export function film(){const f=D.film;if(f?.scenes?.length&&!alt(f.scenes))return f;const s=D.shorts.find(x=>x.id.startsWith('tag-')&&!alt(x.lines));if(!s)return null;
 return {id:s.id,at:s.at,dur:s.dur,audio:s.audio,bpm:0,scenes:s.lines.map((l,i)=>({k:i?'news':'intro',x:l.x,a:l.a,b:l.b,img:l.img,s:l.s,ref:l.ref,cat:D.news.items.find(n=>n.id===l.ref)?.cat||'schweiz'}))}}
export const seen=()=>S.get('film')===film()?.id;
/* Direkt im Fingertipp starten, sonst sperrt das iPhone den Ton */
export function start(){const f=film();if(!f)return;V.state().on&&V.toggle();if(f.audio){const s='data/'+f.audio;if(!au.src.endsWith(s))au.src=s;au.muted=false;try{au.currentTime=0}catch{}au.play().catch(()=>{})}wish=true;if(run)run.begin();else go('reels')}
const words=t=>`<p class="fw ${t.length>120?'l3':t.length>70?'l2':''}">${t.split(' ').map(w=>`<span>${esc(w)}</span>`).join(' ')}</p>`;
const letters=t=>{let i=0;return t.split(' ').map(w=>`<span class="nw">${[...w].map(c=>`<span style="--i:${i++}">${esc(c)}</span>`).join('')}</span>`).join(' ')};
const sub=(s,k='')=>`<div class="sub">${k?`<span class="fk">${esc(k)}</span>`:''}${words(s.x)}</div>`;
/* Szenen: gezeichnetes Bild, dazu Untertitel. Termine und Depot kommen erst hier auf dem Gerät dazu. */
const SC={
 intro:(s,f)=>`${scene(s)}<div class="tit"><h2>${letters('Dein Tag')}</h2><p>${esc(longday(f.at))}</p></div>`,
 news:s=>`${scene(s)}${s.num&&!s.still?`<div class="stk"><b data-n="${+s.num.n}">0</b><em>${esc(s.num.u)}</em></div>`:''}${sub(s,NAME[s.cat]||'')}`,
 boerse:s=>`${scene(s)}<div class="tafel mk">${(s.m||[]).map(m=>`<div class="${m.c>=0?'up':'dn'}"><span>${esc(m.n)}</span><b data-n="${m.c}" data-f="pc">0 %</b></div>`).join('')}</div>${sub(s,'Börse')}`,
 geschichte:s=>`${scene(s)}<div class="tit jahr"><h2 data-n="${new Date().getFullYear()-s.y}" data-f="jahr">${new Date().getFullYear()}</h2><p>${esc(s.t||'')}</p></div>${sub(s,'Finanzgeschichte')}`,
 depot:s=>{const L=pf(),W=value(L);if(!L.length||!W.any)return `${scene(s)}<div class="tafel"><span>Dein Depot</span><b class="klein">Noch nicht eingetragen</b></div>${sub(s)}`;
  return `${scene({...s,up:W.day>=0})}<div class="tafel"><span>Dein Depot</span><b data-n="${W.tot}" data-f="chf">CHF 0</b><em class="${W.day>=0?'up':'dn'}">${esc(sg(W.day))} am letzten Handelstag</em></div>${sub(s)}`},
 tag:s=>{const t0=P.today(),n=Date.now(),ev=P.dayEvents(t0).filter(e=>e.all||+e.e>n).map(e=>[e.all?'Heute':P.hhmm(e.s),e.t]),td=P.openTodos().filter(t=>t.due&&t.due<=P.iso(t0)).map(t=>['Fällig',t.t]),mo=P.addD(t0,1),em=P.dayEvents(mo).map(e=>['Morgen',(e.all?'':P.hhmm(e.s)+' ')+e.t]),op=P.openTodos().filter(t=>!t.due).map(t=>['Offen',t.t]),l=[...ev,...td,...em,...op].slice(0,3);
  return `${scene(s)}<div class="fli">${(l.length?l:[['Bei dir','Alles frei. Keine Termine und nichts fällig.']]).map(([a,b],i)=>`<div style="--i:${i}"><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('')}</div>${sub(s)}`},
 ende:s=>`${scene(s)}<div class="tit"><h2 class="k">${letters(s.t||'Bis später')}</h2></div>`};
const FM={jahr:v=>String(new Date().getFullYear()-Math.round(v)),pc:v=>(v>0?'+':v<0?'−':'')+nf(Math.abs(v),1)+' %',chf:v=>chf(v,0)};
export function page(el){document.body.classList.add('reels');const f=film();let dead=false;
 if(!f){el.innerHTML=`<div id="feed" class="film"><div class="fpo"><h2>Dein Tag</h2><p>Der erste Film entsteht beim nächsten Lauf.</p><a class="btn" href="#reels/alle">Andere Kurzvideos</a></div></div>`;return()=>document.body.classList.remove('reels')}
 el.innerHTML=`<div id="feed" class="film"><div class="fst"><div class="fbl">${plakat()}</div><div class="fsc"></div><div class="fbar">${f.scenes.map(()=>'<i></i>').join('')}</div><button class="ftap" aria-label="Anhalten oder weiter"></button><div class="fct"><button class="ib" data-f="b" aria-label="Eine Szene zurück" style="transform:scaleX(-1)">${I.next}</button><button class="btn" data-f="r">Mehr lesen</button><button class="ib" data-f="n" aria-label="Eine Szene weiter">${I.next}</button></div>
  <div class="fpo"><div class="pin"><p>${esc(longday(f.at))}, ${esc(hm(f.at))}</p><h2>Dein Tag</h2><button class="fgo" data-f="go">${I.play}<span>Abspielen</span></button><small>${Math.round(f.dur)} Sekunden, mit Ton</small><a href="#reels/alle">Andere Kurzvideos ansehen</a></div></div></div></div>`;
 const st=$('.fst',el),box=$('.fsc',el),po=$('.fpo',el),bars=$$('.fbar i',el);let cur=-1,on=false,raf=0,base=0,t0=0,useAu=false,sp=[],ws=[],nm=[],last=-1,done=false;
 const clock=()=>useAu?au.currentTime:base+(on?(performance.now()-t0)/1000:0);
 const mount=k=>{const s=f.scenes[k],o=box.lastElementChild;cur=k;last=-1;const e=document.createElement('section');e.className=`fs k-${s.k} t${k%4}`;e.innerHTML=(SC[s.k]||SC.news)(s,f,k);
  if(o){o.classList.add('out');setTimeout(()=>o.remove(),700)}box.append(e);
  sp=$$('.fw span',e);const tot=sp.reduce((a,x)=>a+x.textContent.length+2,0);let n=0;ws=sp.map(x=>{const r=s.a+.12+(s.b-s.a-.5)*.96*n/tot;n+=x.textContent.length+2;return r});
  nm=$$('[data-n]',e).map(x=>({x,n:+x.dataset.n,f:FM[x.dataset.f]||(v=>nf(v,0))}));
  $('[data-f=r]',el).hidden=!s.ref;bars.forEach((b,i)=>b.style.setProperty('--p',i<k?1:0))};
 const tick=()=>{if(dead||!on)return;const t=clock(),k=f.scenes.findLastIndex(s=>t>=s.a);if(t>=f.dur-.08||(useAu&&au.ended))return end();if(k!==cur&&k>=0)mount(k);const s=f.scenes[cur];
  if(s){bars[cur].style.setProperty('--p',Math.min(1,(t-s.a)/(s.b-s.a)).toFixed(3));const w=ws.findLastIndex(x=>t>=x);if(w!==last){sp.forEach((x,j)=>{x.classList.toggle('on',j<=w);x.classList.toggle('now',j===w)});last=w}
   const q=Math.min(1,Math.max(0,(t-s.a-.25)/1.3)),z=1-Math.pow(1-q,4);nm.forEach(v=>{const y=v.f(v.n*z);if(v.y!==y)v.x.textContent=v.y=y})}
  if(f.bpm)st.style.setProperty('--be',Math.pow(1-(t*f.bpm/60)%1,3).toFixed(2));raf=requestAnimationFrame(tick)};
 const play=()=>{on=true;done=false;st.classList.remove('hold');po.classList.add('off');cancelAnimationFrame(raf);if(f.audio){useAu=false;t0=performance.now();const me=()=>{useAu=true};au.play().then(()=>{if(!dead){if(Math.abs(au.currentTime-base)>.6&&base)au.currentTime=base;me()}}).catch(()=>{toast('Tippe nochmals für den Ton.')})}else t0=performance.now();tick()};
 const stop=()=>{base=clock();on=false;au.pause();useAu=false;st.classList.add('hold');cancelAnimationFrame(raf)};
 const end=()=>{on=false;done=true;cancelAnimationFrame(raf);au.pause();useAu=false;base=0;cur=-1;S.set('film',f.id);$('.fgo span',po).textContent='Nochmals';po.classList.remove('off')};
 const to=k=>{k=Math.max(0,Math.min(f.scenes.length-1,k));const w=on;base=f.scenes[k].a;if(f.audio)try{au.currentTime=base+.01}catch{}t0=performance.now();mount(k);if(!w)play()};
 if(f.audio){const s='data/'+f.audio;if(!au.src.endsWith(s))au.src=s}
 run={begin(){wish=false;base=0;cur=-1;box.innerHTML='';play()}};if(wish)run.begin();
 el.onclick=e=>{const a=e.target.closest('[data-f]')?.dataset.f;if(a==='go')return start();if(a==='b')return to(cur-(clock()-f.scenes[Math.max(0,cur)].a>1.5?0:1));if(a==='n')return cur+1>=f.scenes.length?end():to(cur+1);if(a==='r'){const r=f.scenes[cur]?.ref;if(r){stop();go('meldung/'+r)}return}if(e.target.closest('.ftap')){on?stop():play()}};
 const vis=()=>{if(document.hidden&&on)stop()};document.addEventListener('visibilitychange',vis);const key=e=>{if($('#sheet').open)return;if(e.key==='ArrowRight')to(cur+1);if(e.key==='ArrowLeft')to(cur-1);if(e.key===' '&&!/BUTTON|A/.test(e.target.tagName)){e.preventDefault();on?stop():play()}};addEventListener('keydown',key);
 return()=>{dead=true;on=false;run=null;au.pause();cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',vis);removeEventListener('keydown',key);document.body.classList.remove('reels')}}
