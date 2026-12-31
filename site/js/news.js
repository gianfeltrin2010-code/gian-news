import {$,$$,esc,url,D,S,I,ago,hm,longday,toast,go,ok,chf,sg,pc,cls,ymd,px} from './core.js';
import {pf,value,info,series} from './pf.js';
import {spark} from './charts.js';
import * as V from './voice.js';
export const CATS=[['schweiz','Schweiz'],['zuerich','Zürich und Aargau'],['welt','Welt'],['wirtschaft','Wirtschaft'],['skandale','Skandale und Leaks'],['sport','Sport']];
const TEAMS=['FC Barcelona','HC Davos','ZSC Lions','EHC Kloten'];
export const prof=()=>({w:{schweiz:4,zuerich:4,welt:4,wirtschaft:4,skandale:4,sport:3},kw:[],teams:[],...S.get('prof',{})});
const tok=t=>[...new Set((t.toLowerCase().match(/[a-zäöüéèà]{5,}/g)||[]).map(w=>w.slice(0,8)))];
export const has=(text,w)=>new RegExp('(^|[^a-zäöüéèà0-9])'+w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(w.length<6?'(?![a-zäöüéèà0-9]|-württ)':'')).test(text);
const words=()=>{const m=new Map();pf().forEach(p=>(info(p.sym)?.kw||[]).forEach(k=>m.has(k)||m.set(k,info(p.sym)?.name||p.name)));return m};
/* Persönliche Reihenfolge, komplett auf dem Gerät */
export function rate(list,now=Date.now()){const p=prof(),L=S.get('learn',{}),pk=words(),rd=S.get('read',{});return list.map(i=>{const tx=(i.t+' '+(i.d||'')).toLowerCase();let s=(i.imp||2)*1.4+Math.min(i.n||1,6)*.3+((p.w[i.cat]??3)-3)*.9-(now-i.at)/36e5*.09-(i.lang&&i.lang!=='de'?.8:0)+(i.img?.3:0),why='';
  if(p.w[i.cat]===0)s-=30;
  const k=p.kw.find(w=>w.length>1&&has(tx,w)),t=(i.teams||[]).find(x=>p.teams.includes(x)),d=i.cat==='wirtschaft'&&[...pk.keys()].find(w=>has(i.t.toLowerCase(),w));let l=0;tok(i.t).forEach(w=>l+=L[w]||0);l=Math.max(-3,Math.min(3,l));s+=l;
  if(d){s+=1.2;why=`Betrifft ${pk.get(d)}`}if(t){s+=2;why=`Dein Team ${t}`}if(k){s+=3;why=`Du folgst ${k}`}if(!why&&l>=1)why='Ähnlich wie Meldungen, die dir wichtig waren';if(!why&&i.n>=4)why=`${i.n} Quellen berichten`;if(rd[i.id])s-=2.5;return {...i,score:s,why}}).sort((a,b)=>b.score-a.score)}
export function vote(i,v){const o=S.get('votes',{}),L=S.get('learn',{}),old=o[i.id]||0,nv=old===v?0:v;tok(i.t).forEach(w=>{L[w]=Math.max(-1.5,Math.min(1.5,(L[w]||0)+(nv-old)*.35));if(Math.abs(L[w])<.05)delete L[w]});nv?o[i.id]=nv:delete o[i.id];S.set('votes',o);S.set('learn',L);return nv}
export const find=id=>[D.news.items,D.alerts,D.briefings.flatMap(b=>b.cards||[]),S.get('saved',[])].flat().find(i=>i.id===id);
export const img=(u,c='',lz=1)=>url(u)?`<img class="${c}" src="${url(u)}" alt="" ${lz?'loading="lazy"':'fetchpriority="high"'} decoding="async" referrerpolicy="no-referrer">`:'';
const LANG={en:'Englisch',fr:'Französisch'};
const meta=i=>`<span class="meta"><span>${esc(i.s)}</span><span>${esc(ago(i.at))}</span>${i.n>1?`<span>${i.n} Quellen</span>`:''}${LANG[i.lang]?`<span>${LANG[i.lang]}</span>`:''}</span>`;
export const item=(i,o={})=>`<button class="it ${S.get('read',{})[i.id]?'read':''}" data-id="${esc(i.id)}"><span>${meta(i)}<h3>${esc(i.t)}</h3>${o.d!==0&&i.d?`<p class="d">${esc(i.d)}</p>`:''}${o.why&&i.why?`<p class="why">${esc(i.why)}</p>`:''}</span>${o.img===0?'':img(i.img)}</button>`;
const KI={lawine:'<path d="m3 19 6-11 4 6 2-3 6 8zM15 5h.01M18 8h.01M19 4h.01"/>',brand:'<path d="M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1 2 2 2.5C11 9 10.5 6 12 3z"/>',unwetter:'<path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5 3.3 3.3 0 0 1 0 6.5M12 12l-2 4h4l-2 4"/>',unfall:'<path d="M12 4 3 20h18zM12 10v5M12 17.5v.01"/>',verkehr:'<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>',polizei:'<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/>'};
const KN={lawine:'Lawine',brand:'Brand',unwetter:'Unwetter',unfall:'Unfall',verkehr:'Sperrung',polizei:'Polizei'};
export const incRow=i=>`<button class="inc" data-id="${esc(i.id)}"><i><svg viewBox="0 0 24 24">${(KI[i.inc?.kind]||KI.unfall)}</svg></i><span><b>${esc(i.t)}</b><span class="meta"><span>${esc(KN[i.inc?.kind]||'Meldung')}</span>${i.inc?.place?`<span>${esc(i.inc.place)}</span>`:''}${i.inc?.dead?`<span class="dn">${i.inc.dead} ${i.inc.dead>1?'Tote':'Todesopfer'}</span>`:''}${i.inc?.closed?'<span>gesperrt</span>':''}<span>${esc(ago(i.at))}</span></span></span></button>`;
export const incidents=()=>D.news.items.filter(i=>i.inc&&(i.inc.ct||i.inc.dead)&&Date.now()-i.at<36*36e5).map(i=>({i,s:(i.inc.dead?4:0)+(i.inc.closed?2:0)+(['AG','ZH','GR'].includes(i.inc.ct)?2:0)-(Date.now()-i.at)/36e5*.15})).sort((a,b)=>b.s-a.s).map(x=>x.i);
const sec=(t,h,o={})=>h?`<section class="sec ${o.c||''}"><header><h2>${t}</h2>${o.a?`<a href="${o.a[0]}">${o.a[1]}</a>`:''}</header>${o.p?`<p class="intro">${o.p}</p>`:''}${h}</section>`:'';
export const top=(h,p='',r='')=>`<header class="top"><div><h1>${h}</h1>${p?`<p>${p}</p>`:''}</div>${r}</header>`;
export const AK={unglueck:'Unglück',polizei:'Polizei',bank:'Banken',welt:'Welt',markt:'Börse'};
/* ---- Heute ---- */
export function heute(el){const now=Date.now(),R=rate(D.news.items),lead=R.find(i=>i.img&&i.lang!=='fr'&&i.lang!=='en'&&now-i.at<20*36e5&&!i.inc)||R[0],b=D.briefings[0],used=new Set([lead?.id]);
 const h=+hm(now).slice(0,2),hi=h<5?'Gute Nacht':h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend',nm=S.get('name','');
 const take=(l,n)=>{const o=[];for(const i of l){if(o.length>=n)break;if(!used.has(i.id)){used.add(i.id);o.push(i)}}return o};
 const al=D.alerts.filter(a=>now-a.at<20*36e5).slice(0,6);al.forEach(a=>used.add(a.id));
 const cc={},mine=take(R.filter(i=>now-i.at<36*36e5&&(used.has(i.id)||(cc[i.cat]=(cc[i.cat]||0)+1)<=2)),8),inc=incidents().filter(i=>!used.has(i.id)).slice(0,5);inc.forEach(i=>used.add(i.id));
 const p=prof(),tm=p.teams.length?take(R.filter(i=>(i.teams||[]).some(t=>p.teams.includes(t))),4):take(R.filter(i=>i.cat==='sport'),3),wi=take(R.filter(i=>['wirtschaft','skandale'].includes(i.cat)),4),we=take(R.filter(i=>i.cat==='welt'),4);
 const tk=D.briefings.find(x=>x.talk?.length&&ymd(x.at)===ymd()),P=pf(),DV=value(P),rs=S.get('rseen',{}),reels=D.reels.items.filter(r=>!rs[r.id]).slice(0,10);
 const les=D.lessons.length?D.lessons[dayIx()%D.lessons.length]:null,ev=D.onthisday?.events?.[0],sr=P.length?series(P).slice(-66).map(x=>x[1]):[];
 el.innerHTML=`<div class="page">${top(hi+(nm?', '+esc(nm):''),esc(longday(now))+(D.news.at?`, Stand ${esc(hm(D.news.at))}`:''),`<a class="ib" href="#news/suche" aria-label="Suchen">${I.search}</a>`)}
 <div class="split"><div>${lead?`<button class="lead" data-id="${esc(lead.id)}">${img(lead.img,'',0)}${meta(lead)}<h2>${esc(lead.t)}</h2>${lead.d?`<p>${esc(lead.d)}</p>`:''}${lead.why?`<span class="why">${esc(lead.why)}</span>`:''}</button>`:`<div class="sk" style="height:420px"></div>`}
 ${b?`<button class="listen" data-act="hoeren"><i>${I.play}</i><span><b>${esc(b.label)} hören</b><small>${b.audio?`${Math.max(1,Math.round(b.audio.dur/60))} Minuten, `:''}Stand ${esc(hm(b.at))}</small></span></button>`:''}
 ${al.length?`<div class="alerts" aria-label="Eilmeldungen">${al.map(a=>`<button class="al" data-id="${esc(a.id)}"><span class="meta"><b>${esc(AK[a.k]||'Eilmeldung')}</b><span>${esc(ago(a.at))}</span></span><b>${esc(a.t)}</b></button>`).join('')}</div>`:''}
 ${sec('Für dich',`<div class="list">${mine.map(i=>item(i,{why:1})).join('')}</div>`,{a:['#news','Alle News']})}</div>
 <aside>${P.length&&DV.any?`<a class="mini" href="#depot"><span class="mut sm">Dein Depot</span><b class="num">${esc(chf(DV.tot))}</b>${spark(sr,sr.at(-1)>=sr[0])}<span class="sm num ${cls(DV.day)}">${esc(sg(DV.day))} (${esc(pc(DV.day/(DV.tot-DV.day)))}) am letzten Handelstag</span></a>`:`<a class="mini" href="#depot"><b>Depot einrichten</b><span class="sm mut">Titel suchen und Anzahl eintragen</span></a>`}
 ${S.get('prof')?'':`<a class="mini" href="#mehr/interessen"><b>Interessen wählen</b><span class="sm mut">Teams, Themen und Orte, dann passen News und Reels zu dir</span></a>`}
 ${sec('Unglücke und Polizei',inc.map(incRow).join(''),{a:['#news/lage','Alle']})}${sec('Reels',reels.length?`<div class="rail">${reels.map(poster).join('')}</div>`:'',{a:['#reels','Alle ansehen']})}</aside>
 ${tk?`<div class="wide">${sec('Gesprächsstoff für heute',`<div class="talk">${tk.talk.map(t=>`<article><span class="sm mut">${esc(t.l)}</span><h3>${esc(t.t)}</h3>${t.bg?`<p class="sm">${esc(t.bg)}</p>`:''}<q>${esc(t.q)}</q><button class="btn txt" data-id="${esc(t.id)}">Meldung öffnen</button></article>`).join('')}</div>`)}</div>`:''}
 <div class="wide cols3"><div>${sec(p.teams.length?'Deine Teams':'Sport',tm.map(i=>item(i,{d:0})).join(''),{a:['#news/sport','Mehr']})}</div><div>${sec('Wirtschaft',wi.map(i=>item(i,{d:0})).join(''),{a:['#news/wirtschaft','Mehr']})}</div><div>${sec('Welt',we.map(i=>item(i,{d:0})).join(''),{a:['#news/welt','Mehr']})}</div></div>
 <div class="wide">${sec('Wissen',les?`<div class="cols"><a class="row" href="#mehr/wissen"><span><b>${esc(les.title)}</b><small>${esc(les.takeaway||'')}</small></span>${I.go}</a>${ev?`<a class="row" href="#mehr/wissen"><span><b>Heute im Jahr ${esc(ev.y)}</b><small>${esc(ev.t)}</small></span>${I.go}</a>`:''}</div>`:'')}</div></div></div>`}
export const dayIx=()=>Math.floor(Date.parse(ymd()+'T12:00:00Z')/864e5);
export const poster=r=>`<a class="poster" href="#reels/${esc(r.id)}"><img src="https://i.ytimg.com/vi/${esc(r.id)}/oar2.jpg" alt="" loading="lazy" data-alt="https://i.ytimg.com/vi/${esc(r.id)}/hqdefault.jpg"><span>${esc(r.t)}</span></a>`;
/* ---- News ---- */
let q='',sort='dich',shown=30,cat='';
export function news(el,sub){if(sub!==cat){cat=sub;shown=30}const lage=sub==='lage',all=!sub||sub==='suche';
 let l=lage?incidents():D.news.items.filter(i=>all||i.cat===sub);if(!lage)l=sort==='dich'?rate(l):[...l].sort((a,b)=>b.at-a.at);
 const flt=()=>{const w=q.toLowerCase().split(/\s+/).filter(Boolean);return w.length?l.filter(i=>{const t=(i.t+' '+i.d+' '+i.s+' '+(i.inc?.place||'')).toLowerCase();return w.every(x=>t.includes(x))}):l};
 el.innerHTML=`<div class="page">${top('News',D.news.at?`${D.news.items.length} Meldungen, Stand ${esc(hm(D.news.at))}`:'',V.canListen?`<button class="ib" data-act="mic" aria-label="Sprachbefehl">${I.mic}</button>`:'')}
 <div class="search">${I.search}<input id="q" type="search" placeholder="Meldungen durchsuchen" aria-label="Meldungen durchsuchen" value="${esc(q)}" enterkeyhint="search"></div>
 <nav class="chips" aria-label="Rubriken">${[['','Alle'],['lage','Unglücke und Polizei'],...CATS].map(([k,t])=>`<a class="chip" href="#news${k?'/'+k:''}" ${(all?'':sub)===k?'aria-current="page"':''}>${t}</a>`).join('')}</nav>
 ${lage?'':`<div class="seg" id="sort"><button data-s="dich" aria-pressed="${sort==='dich'}">Für dich</button><button data-s="neu" aria-pressed="${sort==='neu'}">Neuste</button></div>`}<div id="res"></div></div>`;
 const res=$('#res',el);let io;const draw=()=>{const f=flt();res.innerHTML=f.length?`<div class="${lage?'cols':'cols list'}">${f.slice(0,shown).map(i=>lage?incRow(i):item(i,{why:sort==='dich'})).join('')}</div><div id="more" style="height:1px"></div>`:`<p class="empty">${q?`Zu «${esc(q)}» gibt es gerade keine Meldung.`:'In dieser Rubrik gibt es gerade nichts Neues.'}</p>`;
  io?.disconnect();if(f.length>shown){io=new IntersectionObserver(e=>{if(e[0].isIntersecting){shown+=30;draw()}},{rootMargin:'600px'});io.observe($('#more',res))}};draw();
 $('#q',el).oninput=e=>{q=e.target.value;shown=30;draw()};if(sub==='suche')$('#q',el).focus();$('#sort',el)?.addEventListener('click',e=>{const b=e.target.closest('button');if(b){sort=b.dataset.s;news(el,sub)}})}
export const setQuery=t=>{q=t;shown=30};
/* ---- Meldung ---- */
let back='';
export function open(id,push=true){const i=find(id),d=$('#sheet');if(!i){toast('Diese Meldung ist nicht mehr da.');return}
 const r=S.get('read',{});r[id]=Date.now();const ks=Object.keys(r);if(ks.length>600)ks.sort((a,b)=>r[a]-r[b]).slice(0,200).forEach(k=>delete r[k]);S.set('read',r);$$(`.it[data-id="${CSS.escape(id)}"]`).forEach(x=>x.classList.add('read'));
 const w=rate([i])[0].why,sv=()=>S.get('saved',[]).some(x=>x.id===id),rel=rate(D.news.items.filter(x=>x.id!==id&&x.cat===i.cat&&(i.inc?!!x.inc:true))).slice(0,3),tl=encodeURIComponent(i.u);
 const draw=()=>{const v=S.get('votes',{})[id]||0;d.innerHTML=`<article class="art"><button class="ib x" data-x aria-label="Schliessen">${I.x}</button>${img(i.img,'big',0)}<div class="in">${meta(i)}<h2>${esc(i.t)}</h2>${i.d?`<p class="tx">${esc(i.d)}</p>`:'<p class="tx mut">Diese Quelle liefert nur die Schlagzeile. Der ganze Text steht im Original.</p>'}${w?`<p class="why">${esc(w)}</p>`:''}
 ${i.inc?.place||i.inc?.dead||i.inc?.closed?`<p class="sm mut" style="margin-top:10px">${[i.inc.place&&'Ort: '+i.inc.place,i.inc.dead&&'Todesopfer: '+i.inc.dead,i.inc.closed&&'Verkehr oder Strecke gesperrt'].filter(Boolean).map(esc).join('. ')}</p>`:''}
 <div class="btns">${url(i.u)?`<a class="btn" href="${url(i.u)}" target="_blank" rel="noopener noreferrer">${I.read}Original lesen</a>`:''}<button class="btn sec" data-a="say">${I.snd}Vorlesen</button>${LANG[i.lang]&&url(i.u)?`<a class="btn sec" href="https://translate.google.com/translate?sl=auto&tl=de&u=${tl}" target="_blank" rel="noopener noreferrer">Auf Deutsch lesen</a>`:''}</div>
 <div class="btns"><button class="btn sec" data-a="save" aria-pressed="${sv()}">${I.save}${sv()?'Gemerkt':'Merken'}</button><button class="btn sec" data-a="1" aria-pressed="${v===1}">${I.good}${v===1?'Mehr davon, ist notiert':'Mehr davon'}</button><button class="btn sec" data-a="-1" aria-pressed="${v===-1}">${I.bad}${v===-1?'Weniger davon, ist notiert':'Weniger davon'}</button><button class="btn sec" data-a="share">${I.share}Teilen</button></div>
 ${i.also?.length?`<div class="also"><h3>Auch berichtet von</h3>${i.also.map(a=>url(a.u)?`<a href="${url(a.u)}" target="_blank" rel="noopener noreferrer">${esc(a.s)}</a>`:'').join('')}</div>`:''}${rel.length?`<div class="also"><h3>Passt dazu</h3>${rel.map(x=>item(x,{d:0})).join('')}</div>`:''}</div></article>`};draw();
 d.onclick=e=>{const n=e.target.closest('[data-id]');if(e.target===d||e.target.closest('[data-x]'))return close();if(n){location.replace('#meldung/'+n.dataset.id);return}const a=e.target.closest('[data-a]')?.dataset.a;if(!a)return;
  if(a==='say')V.say([{t:i.t,x:i.t+'. '+(i.d||''),id:i.id}],i.s,i.lang);else if(a==='share'){navigator.share?navigator.share({title:i.t,url:i.u}).catch(()=>{}):navigator.clipboard?.writeText(i.u).then(()=>toast('Link kopiert'))}
  else if(a==='save'){const l=S.get('saved',[]);S.set('saved',sv()?l.filter(x=>x.id!==id):[{...i,score:undefined},...l].slice(0,200));draw()}else{vote(i,+a);draw()}};
 if(!d.open)d.showModal();d.scrollTop=0}
export function close(){const d=$('#sheet');if(d.open)d.close();if(location.hash.startsWith('#meldung/')){if(history.state?.in)history.back();else go('heute')}}
