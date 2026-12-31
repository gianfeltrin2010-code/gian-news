/* «Dein Tag»: ein einziger animierter Film mit Stimme und Musik. Die Tonspur ist die Uhr, die Bilder laufen dazu.
   Termine und Depot kommen erst hier auf dem Gerät dazu und stehen nie in der öffentlichen Datei. */
import {$,$$,esc,url,D,S,I,ok,nf,chf,sg,pc,hm,longday,ymd,toast,go} from './core.js';
import {pf,value,series} from './pf.js';import * as P from './plan.js';import * as V from './voice.js';
const au=new Audio();au.preload='metadata';
let run=null,wish=false;
const COL={schweiz:['#c40310','#7d0009'],zuerich:['#111','#e30613'],welt:['#111','#333'],wirtschaft:['#00663a','#004527'],skandale:['#a80052','#5e002e'],sport:['#c40310','#fc0'],intro:['#fc0','#fc0'],boerse:['#fff','#2fd07b'],depot:['#2fd07b','#2fd07b'],tag:['#e30613','#b8000b'],ende:['#fc0','#fc0']};
const NAME={schweiz:'Schweiz',zuerich:'Zürich und Aargau',welt:'Welt',wirtschaft:'Wirtschaft',skandale:'Skandale',sport:'Sport'};
/* Film aus den Daten holen. Fehlt er, entsteht ein stummer aus den Kurzfilmen. */
export function film(){const f=D.film;if(f?.scenes?.length)return f;const s=D.shorts.find(x=>x.id.startsWith('tag-'));if(!s)return null;
 return {id:s.id,at:s.at,dur:s.dur,audio:s.audio,bpm:0,scenes:s.lines.map((l,i)=>({k:i?'news':'intro',x:l.x,a:l.a,b:l.b,img:l.img,s:l.s,ref:l.ref,cat:D.news.items.find(n=>n.id===l.ref)?.cat||'schweiz'}))}}
export const seen=()=>S.get('film')===film()?.id;
export const card=()=>{const f=film();if(!f)return '';const im=[...new Set(f.scenes.map(s=>s.img).filter(Boolean))].slice(0,3);
 return `<button class="fcard" data-film aria-label="Dein Tag als Film abspielen"><span class="fim">${im.map(u=>`<img src="${url(u)}" alt="" referrerpolicy="no-referrer" decoding="async">`).join('')}</span><span class="ftx"><b>Dein Tag</b><small>${Math.max(1,Math.round(f.dur/60))} Minute${f.dur>=90?'n':''}, mit Ton${seen()?', schon gesehen':''}</small></span><i>${I.play}</i></button>`};
/* Direkt im Fingertipp starten, sonst sperrt das iPhone den Ton */
export function start(){const f=film();if(!f)return;V.state().on&&V.toggle();if(f.audio){const s='data/'+f.audio;if(!au.src.endsWith(s))au.src=s;au.muted=false;try{au.currentTime=0}catch{}au.play().catch(()=>{})}wish=true;if(run)run.begin();else go('reels')}
const words=(t,c='')=>`<p class="fw ${c} ${t.length>130?'l3':t.length>84?'l2':''}">${t.split(' ').map(w=>`<span>${esc(w)}</span>`).join(' ')}</p>`;
const letters=t=>{let i=0;return t.split(' ').map(w=>`<span class="nw">${[...w].map(c=>`<span style="--i:${i++}">${esc(c)}</span>`).join('')}</span>`).join(' ')};
const pic=(s,c='')=>url(s.img)?`<img class="${c}" src="${url(s.img)}" alt="" referrerpolicy="no-referrer">`:'';
const kick=s=>`<span class="fk">${esc(NAME[s.cat]||'')}</span>`;
/* Szenen */
const SC={
 intro:(s,f)=>`<div class="ring3"><i></i><i></i><i></i></div><div class="col">${[...new Set(f.scenes.map(x=>x.img).filter(Boolean))].slice(0,4).map((u,i)=>`<img src="${url(u)}" alt="" style="--i:${i}" referrerpolicy="no-referrer">`).join('')}</div><div class="ft"><h2>${letters('Dein Tag')}</h2><p class="fd">${esc(longday(f.at))}</p></div>`,
 news:(s,f,i)=>s.num?`<div class="fph dim">${pic(s)}</div><div class="fb">${kick(s)}<b class="fn" data-n="${+s.num.n}">0</b><em>${esc(s.num.u)}</em>${words(s.x,'sm2')}</div>`
  :i%2?`<div class="fph">${pic(s)}</div><div class="fsh"></div><div class="fb">${kick(s)}${words(s.x)}</div>`:`<div class="fph dim">${pic(s)}</div><div class="fcd">${pic(s)}${kick(s)}</div><div class="fb">${words(s.x)}</div>`,
 sport:s=>`<div class="fph">${pic(s)}</div><div class="fsh"></div><div class="str"><i></i><i></i><i></i></div><div class="fb">${kick(s)}${words(s.x)}</div>`,
 boerse:s=>`<div class="fb mid"><span class="fk">Börse</span><div class="mk">${(s.m||[]).map((m,i)=>`<div style="--i:${i}" class="${m.c>=0?'up':'dn'}"><span>${esc(m.n)}</span><b data-n="${m.c}" data-f="pc">0 %</b><i><s style="--w:${Math.min(1,Math.abs(m.c)/2)}"></s></i></div>`).join('')}</div></div>`,
 depot:()=>{const L=pf(),W=value(L);if(!L.length||!W.any)return `<div class="fb mid"><span class="fk">Dein Depot</span><p class="fw on"><span class="on">Trag dein Depot ein, dann steht es ab morgen hier.</span></p></div>`;const p=series(L).slice(-66).map(x=>x[1]),mn=Math.min(...p),mx=Math.max(...p),d=p.map((v,i)=>`${(i/(p.length-1)*300).toFixed(1)},${(110-(v-mn)/((mx-mn)||1)*100).toFixed(1)}`).join(' L'),b=W.tot-W.day;
  return `<div class="fb mid"><span class="fk">Dein Depot</span><b class="fn chf" data-n="${W.tot}" data-f="chf">CHF 0</b><span class="fp ${W.day>=0?'up':'dn'}">${esc(sg(W.day))} am letzten Handelstag</span>${p.length>5?`<svg viewBox="0 0 300 120" class="fl"><path pathLength="1" d="M${d}"/></svg>`:''}</div>`},
 tag:()=>{const t0=P.today(),n=Date.now(),ev=P.dayEvents(t0).filter(e=>e.all||+e.e>n).map(e=>[e.all?'Heute':P.hhmm(e.s),e.t]),td=P.openTodos().filter(t=>t.due&&t.due<=P.iso(t0)).map(t=>['Fällig',t.t]),mo=P.addD(t0,1),em=P.dayEvents(mo).map(e=>['Morgen',(e.all?'':P.hhmm(e.s)+' ')+e.t]),op=P.openTodos().filter(t=>!t.due).map(t=>['Offen',t.t]),l=[...ev,...td,...em,...op].slice(0,4);
  return `<div class="fb mid"><span class="fk">Bei dir</span>${l.length?`<div class="fli">${l.map(([a,b],i)=>`<div style="--i:${i}"><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('')}</div>`:`<h2 class="big">${letters('Alles frei')}</h2><p class="fd">Keine Termine und nichts fällig.</p>`}</div>`},
 ende:s=>`<div class="ring3"><i></i><i></i><i></i></div><div class="ft"><h2 class="big">${letters(s.t||'Bis später')}</h2></div>`};
const FM={pc:v=>(v>0?'+':v<0?'−':'')+nf(Math.abs(v),1)+' %',chf:v=>chf(v,0)};
export function page(el){document.body.classList.add('reels');const f=film();let dead=false;
 if(!f){el.innerHTML=`<div id="feed" class="film"><div class="fpo"><h2>Dein Tag</h2><p>Der erste Film entsteht beim nächsten Lauf.</p><a class="btn" href="#reels/alle">Andere Kurzvideos</a></div></div>`;return()=>document.body.classList.remove('reels')}
 el.innerHTML=`<div id="feed" class="film"><div class="fst"><div class="fbl"><i></i><i></i><i></i></div><div class="fsc"></div><div class="fbar">${f.scenes.map(()=>'<i></i>').join('')}</div><button class="ftap" aria-label="Anhalten oder weiter"></button><div class="fct"><button class="ib" data-f="b" aria-label="Eine Szene zurück" style="transform:scaleX(-1)">${I.next}</button><button class="btn" data-f="r">Mehr lesen</button><button class="ib" data-f="n" aria-label="Eine Szene weiter">${I.next}</button></div>
  <div class="fpo"><div class="fim">${[...new Set(f.scenes.map(s=>s.img).filter(Boolean))].slice(0,3).map(u=>`<img src="${url(u)}" alt="" referrerpolicy="no-referrer">`).join('')}</div><div class="pin"><p>${esc(longday(f.at))}, ${esc(hm(f.at))}</p><h2>Dein Tag</h2><button class="fgo" data-f="go">${I.play}<span>Abspielen</span></button><small>${Math.round(f.dur)} Sekunden, mit Ton</small><a href="#reels/alle">Andere Kurzvideos ansehen</a></div></div></div></div>`;
 const st=$('.fst',el),box=$('.fsc',el),po=$('.fpo',el),bars=$$('.fbar i',el);let cur=-1,on=false,raf=0,base=0,t0=0,useAu=false,sp=[],ws=[],nm=[],last=-1,done=false;
 const clock=()=>useAu?au.currentTime:base+(on?(performance.now()-t0)/1000:0);
 const mount=k=>{const s=f.scenes[k],o=box.lastElementChild,c=COL[SC[s.k]&&s.k!=='news'&&s.k!=='sport'?s.k:s.cat]||COL.schweiz;cur=k;last=-1;const e=document.createElement('section');e.className=`fs k-${s.k} t${k%4}`;e.innerHTML=(SC[s.k]||SC.news)(s,f,k);
  st.classList.toggle('hell',['intro','ende','boerse','depot'].includes(s.k));st.style.setProperty('--fa',c[0]);st.style.setProperty('--fb',c[1]);if(o){o.classList.add('out');setTimeout(()=>o.remove(),620)}box.append(e);
  sp=$$('.fw span',e);const tot=sp.reduce((a,x)=>a+x.textContent.length+2,0);let n=0;ws=sp.map(x=>{const r=s.a+.12+(s.b-s.a-.5)*.96*n/tot;n+=x.textContent.length+2;return r});
  nm=$$('[data-n]',e).map(x=>({x,n:+x.dataset.n,f:FM[x.dataset.f]||(v=>nf(v,0))}));const im=f.scenes[k+1]?.img;if(im)new Image().src=im;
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
