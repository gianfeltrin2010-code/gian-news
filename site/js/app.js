import {$,$$,D,S,I,vt,loadAll,load,toast,go,imgFail,ymd} from './core.js';
import * as N from './news.js';import * as R from './reels.js';import * as P from './depot.js';import * as M from './more.js';import * as V from './voice.js';
import * as PU from './planner.js';import * as PL from './plan.js';import * as A from './assist.js';
const main=$('#inhalt'),LIVE=['news','alerts','briefings','reels','market','onthisday','status','ki','shorts'],SLOW=['hist','symbols','push'];
let un=null,cur=null,first=true;const pos={};history.scrollRestoration='manual';
function route(){const h=decodeURIComponent(location.hash.slice(1))||'heute';if(h.startsWith('setup=')){const c=h.slice(6);history.replaceState(null,'','#mehr/geraet');route();$('#ci').value=c;toast('Code eingefügt. Tippe auf «Übernehmen».');return}
 if(h.startsWith('meldung/')){if(!cur)render('heute');if(N.find(h.slice(8)))N.open(h.slice(8));else Promise.all([load('news'),load('alerts')]).then(()=>N.open(h.slice(8)));return}
 const d=$('#sheet');if(d.open)d.close();if($('#chat').open)$('#chat').close();if(h===cur)return V.repaint();if(cur&&h.split('/')[0]!==cur.split('/')[0])vt(()=>render(h));else render(h)}
function render(h){if(cur)pos[cur]=scrollY;const [v,...rest]=h.split('/'),same=cur?.split('/')[0]===v;un?.();un=null;if(cur?.startsWith('depot')&&v!=='depot')P.leave();cur=h;main.onclick=main.oninput=null;
 const views={plan:()=>{un=PU.page(main,rest[0]||'')},heute:()=>{un=N.heute(main)},news:()=>N.news(main,rest[0]||''),reels:()=>{un=R.page(main,rest[0])},depot:()=>P.page(main,rest[0]||'',rest[1]),mehr:()=>M.page(main,rest[0]),hoeren:()=>{un=V.page(main,N.top)}};
 (views[v]||views.heute)();$$('#nav a').forEach(a=>a.dataset.v===({hoeren:'heute',news:'heute',mehr:'heute'}[v]||v)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));V.repaint();const c=$('.chips [aria-current]');c?.scrollIntoView({block:'nearest',inline:'center'});scrollTo(0,h==='heute'||h.startsWith('news')?pos[h]||0:0);if(!first&&!same)main.focus({preventScroll:true});first=false}
const again=()=>{if(!cur||cur.startsWith('reels')||cur.startsWith('mehr')||cur.startsWith('plan')||$('#chat').open||cur==='hoeren'||/depot\/(bestand|rechner|analyse)/.test(cur)||$('#sheet').open||main.contains(document.activeElement)&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;const y=scrollY,h=cur;cur=null;render(h);scrollTo(0,y)};
addEventListener('hashchange',()=>{history.replaceState({in:1},'');route()});
document.addEventListener('click',e=>{const i=e.target.closest('[data-id]');if(i&&!i.closest('#sheet')){go('meldung/'+i.dataset.id);return}const a=e.target.closest('[data-act]')?.dataset.act;if(a==='hoeren'){V.brief(D.briefings[0]);go('hoeren')}if(a==='chat')A.open();if(a==='mic')V.listen(()=>{},t=>{if(t){N.setQuery(t.replace(/^(suche?n?|finde)\s+(nach\s+)?/i,''));cur=null;route()}})});
document.addEventListener('mine',()=>V.say(N.rate(D.news.items).filter(i=>!i.lang||i.lang==='de').slice(0,6).map(i=>({t:i.t,id:i.id,x:i.t+'. '+(i.d||'')})),'Meine Auswahl'));
imgFail();document.addEventListener('error',e=>{const a=e.target.dataset?.alt;if(a){delete e.target.dataset.alt;e.target.style.visibility='';e.target.src=a}},true);
/* YouTube liefert für fehlende Hochformate ein graues 120er-Bild */
document.addEventListener('load',e=>{const t=e.target;if(t.tagName==='IMG'&&t.dataset.alt&&t.naturalWidth<=120){const a=t.dataset.alt;delete t.dataset.alt;t.src=a}},true);
async function lock(){const p=S.get('pin');if(!p)return;const l=$('#lock');l.hidden=false;l.innerHTML='<form><h1>Gian News</h1><label class="field">PIN<input type="password" inputmode="numeric" autocomplete="current-password" maxlength="12" autofocus></label><button class="btn">Öffnen</button><p class="dn" role="alert"></p></form>';$('main').inert=$('#nav').inert=true;$('input',l).focus();
 return new Promise(ok=>$('form',l).onsubmit=async e=>{e.preventDefault();if(await M.hashPin($('input',l).value,p.s)===p.h){l.hidden=true;$('main').inert=$('#nav').inert=false;ok()}else{$('[role=alert]',l).textContent='Diese PIN stimmt nicht.';$('input',l).value=''}})}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.__inst=e;const b=$('#ins');if(b)b.hidden=false});
async function start(){main.innerHTML='<div class="page"><div class="sk" style="height:34px;width:60%"></div><div class="sk" style="height:58vh;margin-top:18px"></div></div>';const l=lock();const slow=loadAll([...SLOW,'lessons','termine']);await loadAll(LIVE);await l;PL.onChange(()=>{if(cur==='heute')again()});if(D.news.items.length===0)await slow;route();slow.then(()=>{if(!cur?.startsWith('reels'))again()});
 if(!D.news.items.length)toast('Keine Verbindung und noch nichts gespeichert.');
 PL.auto();if('serviceWorker'in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.go)go(e.data.go)})}}
const fresh=()=>{if(document.hidden)return;PL.auto();loadAll([...LIVE,...SLOW],{max:3*6e4}).then(c=>c&&again())};document.addEventListener('visibilitychange',fresh);addEventListener('online',fresh);setInterval(fresh,5*6e4);
start();
