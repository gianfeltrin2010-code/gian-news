import {$,$$,esc,url,D,S,I,ago,hm,longday,toast,go,ok,chf,sg,pc,cls,ymd,px} from './core.js';
import {pf,value,info} from './pf.js';
import * as V from './voice.js';
import {film,seen} from './film.js';import {plakat} from './cartoon.js';
import * as PL from './plan.js';
export const CATS=[['schweiz','Schweiz'],['zuerich','Zürich und Aargau'],['welt','Welt'],['wirtschaft','Wirtschaft'],['skandale','Skandale und Leaks'],['sport','Sport']];
const TEAMS=['FC Barcelona','HC Davos','ZSC Lions','EHC Kloten'];
export const prof=()=>({w:{schweiz:4,zuerich:4,welt:4,wirtschaft:4,skandale:4,sport:3},kw:[],teams:[],...S.get('prof',{})});
const tok=t=>[...new Set((t.toLowerCase().match(/[a-zäöüéèà]{5,}/g)||[]).map(w=>w.slice(0,8)))];
export const has=(text,w)=>new RegExp('(^|[^a-zäöüéèà0-9])'+w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(w.length<6?'(?![a-zäöüéèà0-9]|-württ)':'')).test(text);
const words=()=>{const m=new Map();pf().forEach(p=>(info(p.sym)?.kw||[]).forEach(k=>m.has(k)||m.set(k,info(p.sym)?.name||p.name)));return m};
/* Persönliche Reihenfolge, komplett auf dem Gerät */
export function rate(list,now=Date.now()){const p=prof(),L=S.get('learn',{}),pk=words(),rd=S.get('read',{});return list.map(i=>{const tx=(i.t+' '+(i.d||'')).toLowerCase();let s=(i.rb?-4:0)+(i.imp||2)*1.4+Math.min(i.n||1,6)*.3+((p.w[i.cat]??3)-3)*.9-(now-i.at)/36e5*.09-(i.lang&&i.lang!=='de'?.8:0)+(i.img?.3:0),why='';
  if(p.w[i.cat]===0)s-=30;
  const k=p.kw.find(w=>w.length>1&&has(tx,w)),t=(i.teams||[]).find(x=>p.teams.includes(x)),d=i.cat==='wirtschaft'&&[...pk.keys()].find(w=>has(i.t.toLowerCase(),w));let l=0;tok(i.t).forEach(w=>l+=L[w]||0);l=Math.max(-3,Math.min(3,l));s+=l;
  if(d){s+=1.2;why=`Betrifft ${pk.get(d)}`}if(t){s+=2;why=`Dein Team ${t}`}if(k){s+=3;why=`Du folgst ${k}`}if(!why&&l>=1)why='Ähnlich wie Meldungen, die dir wichtig waren';if(!why&&i.n>=4)why=`${i.n} Quellen berichten`;if(rd[i.id])s-=2.5;return {...i,score:s,why}}).sort((a,b)=>b.score-a.score)}
export function vote(i,v){const o=S.get('votes',{}),L=S.get('learn',{}),old=o[i.id]||0,nv=old===v?0:v;tok(i.t).forEach(w=>{L[w]=Math.max(-1.5,Math.min(1.5,(L[w]||0)+(nv-old)*.35));if(Math.abs(L[w])<.05)delete L[w]});nv?o[i.id]=nv:delete o[i.id];S.set('votes',o);S.set('learn',L);S.set('vt',[...(nv?[{id:i.id,t:tt(i.t).t,v:nv}]:[]),...S.get('vt',[]).filter(x=>x.id!==i.id)].slice(0,40));return nv}
export const find=id=>[D.news.items,D.alerts,D.briefings.flatMap(b=>b.cards||[]),S.get('saved',[])].flat().find(i=>i.id===id);
export const img=(u,c='',lz=1)=>url(u)?`<img class="${c}" src="${url(u)}" alt="" ${lz?'loading="lazy"':'fetchpriority="high"'} decoding="async" referrerpolicy="no-referrer">`:'';
/* Kleine Listenbilder: kleine Fassung laden, das spart Daten und hält die Liste flüssig */
const klein=u=>(u||'').replace(/(nzz\.ch\/.*width=)1000(&height=)1000/,'$1300$2300').replace('/1280ws/','/320ws/').replace('/standard/976/','/standard/240/').replace(/(kxcdn\.com\/photos\/[\w-]+\/)large$/,'$1medium');
const LANG={en:'Englisch',fr:'Französisch'};
const meta=i=>`<span class="meta">${i.rb?`<span class="rb">${esc(i.rb)}</span>`:''}<span>${esc(i.s)}</span><span>${esc(ago(i.at))}</span>${i.n>1?`<span>${i.n} Quellen</span>`:''}${LANG[i.lg]?`<span>übersetzt</span>`:LANG[i.lang]?`<span>${LANG[i.lang]}</span>`:''}</span>`;
export const item=(i,o={})=>`<button class="it ${S.get('read',{})[i.id]?'read':''}" data-id="${esc(i.id)}"><span>${meta(i)}<h3>${esc(tt(i.t).t)}</h3>${o.why&&i.why?`<p class="why">${esc(i.why)}</p>`:''}</span>${o.img===0?'':img(klein(i.img))}</button>`;
const KI={lawine:'<path d="m3 19 6-11 4 6 2-3 6 8zM15 5h.01M18 8h.01M19 4h.01"/>',brand:'<path d="M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1 2 2 2.5C11 9 10.5 6 12 3z"/>',unwetter:'<path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5 3.3 3.3 0 0 1 0 6.5M12 12l-2 4h4l-2 4"/>',unfall:'<path d="M12 4 3 20h18zM12 10v5M12 17.5v.01"/>',verkehr:'<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>',polizei:'<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/>'};
const KI_UNFALL=`<svg viewBox="0 0 24 24">${KI.unfall}</svg>`;
const KN={lawine:'Lawine',brand:'Brand',unwetter:'Unwetter',unfall:'Unfall',verkehr:'Sperrung',polizei:'Polizei'};
export const incRow=i=>`<button class="inc" data-id="${esc(i.id)}"><i><svg viewBox="0 0 24 24">${(KI[i.inc?.kind]||KI.unfall)}</svg></i><span><b>${esc(tt(i.t).t)}</b><span class="meta"><span>${esc(KN[i.inc?.kind]||'Meldung')}</span>${i.inc?.place?`<span>${esc(i.inc.place)}</span>`:''}${i.inc?.dead?`<span class="dn">${i.inc.dead} ${i.inc.dead>1?'Tote':'Todesopfer'}</span>`:''}${i.inc?.closed?'<span>gesperrt</span>':''}<span>${esc(ago(i.at))}</span></span></span></button>`;
export const incidents=()=>D.news.items.filter(i=>i.inc&&(i.inc.ct||i.inc.dead)&&Date.now()-i.at<36*36e5).map(i=>({i,s:(i.inc.dead?4:0)+(i.inc.closed?2:0)+(['AG','ZH','GR'].includes(i.inc.ct)?2:0)-(Date.now()-i.at)/36e5*.15})).sort((a,b)=>b.s-a.s).map(x=>x.i);
const sec=(t,h,o={})=>h?`<section class="sec ${o.c||''}"><header><h2>${t}</h2>${o.a?`<a href="${o.a[0]}">${o.a[1]}</a>`:''}</header>${o.p?`<p class="intro">${o.p}</p>`:''}${h}</section>`:'';
export const top=(h,p='',r='')=>`<header class="top ${p||r?'':'leer'}"><h1 class="vh">${h}</h1><p>${p}</p>${r}</header>`;
/* Reiter unter der Kopfleiste: überall gleich */
export const reiter=(base,l,cur)=>`<nav class="reiter" aria-label="Unterseiten"><div>${l.map(([k,t,x])=>`<a href="#${base}${k?'/'+k:''}" ${k===cur?'aria-current="page"':''}>${t}${x?`<i>${x}</i>`:''}</a>`).join('')}</div></nav>`;
export const kachel=(h,i,t,v='',s='',a='')=>`<${h?`a href="#${h}"`:'button'} class="tile" ${a}><i>${i}</i><small>${t}</small>${v!==''?`<b class="num">${v}</b>`:''}${s?`<span>${s}</span>`:''}</${h?'a':'button'}>`;
export const AK={unglueck:'Unglück',polizei:'Polizei',bank:'Banken',welt:'Welt',markt:'Börse'};
/* ---- Heute ---- */
/* Ein Punkt im Briefing: Schlagzeile und ein Satz, Antippen zeigt den Rest */
const first=t=>{const m=String(t||'').match(/^.{25,}?[.!?](?=\s+[A-ZÄÖÜ«]|$)(?<!\d\.)/);return m&&m[0].length<=230?m[0]:''};
const bul=i=>{const s=i.sum?.s||[],a=s[0]||first(i.d),r=s.length?s.slice(1):[(i.d||'').slice(a.length).trim()].filter(x=>x.length>30);return {a,r,f:i.sum?.f||''}};
export const point=(i,open,ld)=>{const b=bul(i),im=url(i.img);return `<details class="pt ${ld&&im?'lead':''}" ${open?'open':''}><summary><span><span class="k">${esc(tt(i.t).k||i.inc?.place||SH[i.cat]||'')}</span><b>${esc(tt(i.t).t)}</b></span><i>${img(i.img,'',ld?0:1)}${I.go}</i></summary><div>${b.a?`<p>${esc(b.a)}</p>`:''}${b.r.map(x=>`<p>${esc(x)}</p>`).join('')}${b.f?`<p><b>Wie weiter:</b> ${esc(b.f)}</p>`:''}${b.a||b.r.length?'':'<p class="mut">Diese Quelle liefert nur die Schlagzeile.</p>'}<div class="btns"><button class="btn sec" data-id="${esc(i.id)}">Ganze Meldung</button><span class="sm mut">${esc(i.s)}${i.n>1?` und ${i.n-1} weitere`:''}, ${esc(ago(i.at))}</span></div></div></details>`};
/* «Krieg in der Ukraine – Neuer Austausch»: vorne das Stichwort, dahinter der Titel */
export const tt=t=>{const m=String(t).match(/^([^–]{3,34})\s[–-]\s(.{18,})$/);return m?{k:m[1],t:m[2][0].toUpperCase()+m[2].slice(1)}:{k:'',t:String(t)}};
const SH={schweiz:'Schweiz',zuerich:'Zürich und Aargau',welt:'Welt',wirtschaft:'Wirtschaft',skandale:'Skandale',sport:'Sport'};
/* Die fünf Punkte eines Briefings: von jedem Thema höchstens zwei, Sport höchstens einer */
export function points(b,n=5){const C=new Map((b.cards||[]).map(c=>[c.id,c])),p=prof();if(b.top?.length)return b.top.map(i=>C.get(i)).filter(Boolean).slice(0,n);const c={},o=[];
 const z=i=>(i.rb?-9:0)+i.imp*3+Math.min(3,i.n||1)+(p.w[i.cat]??3)*.4-(i.lang&&i.lang!=='de'?3:0)-(i.inc&&!i.inc.dead&&!i.inc.closed||/einbruch|gestohlen|zeugen|festgenommen|verhaftet|beschädigt/i.test(i.t)?4:0);
 for(const i of [...C.values()].sort((x,y)=>z(y)-z(x))){if((c[i.cat]||0)>=(i.cat==='sport'?1:2))continue;c[i.cat]=(c[i.cat]||0)+1;o.push(i);if(o.length>=n)break}return o}
export const mline=b=>b.markets?.length?`<div class="mline">${b.markets.slice(0,3).map(m=>`<span><small>${esc(m.n)}</small><b class="${Math.abs(m.ch)<.0005?'':cls(m.ch)}">${esc(pc(m.ch,1))}</b></span>`).join('')}</div>`:'';
const gross=i=>`<button class="gross" data-id="${esc(i.id)}">${img(i.img)}<span><small>${esc(SH[i.cat]||'')}</small><b>${esc(tt(i.t).t)}</b></span></button>`;
let hb='';
export const hbrief=()=>D.briefings.find(x=>x.id===hb&&ymd(x.at)===ymd())||D.briefings[0];
export function heute(el){const now=Date.now(),R=rate(D.news.items),bs=D.briefings.filter(x=>ymd(x.at)===ymd()).sort((x,y)=>x.at-y.at),b=bs.find(x=>x.id===hb)||D.briefings[0],used=new Set();
 const h=+hm(now).slice(0,2),hi=h<5?'Gute Nacht':h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend',nm=S.get('name','');
 const take=(l,n)=>{const o=[];for(const i of l){if(o.length>=n)break;if(!used.has(i.id)){used.add(i.id);o.push(i)}}return o};
 const al=D.alerts.filter(a=>now-a.at<14*36e5).slice(0,2);al.forEach(a=>used.add(a.id));const pts=b?points(b).filter(i=>!used.has(i.id)):[];pts.forEach(i=>used.add(i.id));
 const de=R.filter(i=>(!i.lang||i.lang==='de')&&now-i.at<30*36e5&&!i.inc),cc={},big=take(de.filter(i=>i.img&&(cc[i.cat]=(cc[i.cat]||0)+1)<=(i.cat==='sport'?1:2)),6);
 const p=prof(),tm=p.teams.length?take(R.filter(i=>(i.teams||[]).some(t=>p.teams.includes(t))),3):take(R.filter(i=>i.cat==='sport'),3);
 const tk=D.briefings.find(x=>x.talk?.length&&ymd(x.at)===ymd()),W=value(pf()),td=PL.today(),ev=PL.dayEvents(td).filter(e=>e.all||+e.e>now),op=PL.openTodos(),due=op.filter(t=>t.due&&t.due<=PL.iso(td)),nx=PL.plan().ex.find(x=>x.d>=td&&!x.off),nd=nx?PL.dd(nx.d,td):0,ml=PL.mails(),dc=W.any?W.day/(W.tot-W.day):0;
 const les=D.lessons.length?D.lessons[dayIx()%D.lessons.length]:null,ah=D.termine.filter(t=>t.d>=ymd()&&(Date.parse(t.d)-Date.parse(ymd()))/864e5<=21).slice(0,4),fi=film();
 const im=new Set(),pic=c=>{const i=R.find(x=>x.cat===c&&x.img&&!im.has(x.img)&&now-x.at<48*36e5);if(i)im.add(i.img);return i};
 el.innerHTML=`<header class="gruss"><div><h1>${hi}${nm?', '+esc(nm):''}</h1><p>${esc(longday(now))}</p><button data-act="chat">${I.search}<span>Fragen oder eintragen</span>${I.mic}</button></div></header><div class="page">
 ${S.get('pf')||S.get('hint0')?'':`<a class="hint" href="#depot"><b>App einrichten</b>${I.go}</a>`}
 ${al.length?`<div class="als">${al.map(a=>`<button class="al" data-id="${esc(a.id)}">${I.bell}<b>${esc(tt(a.t).t)}</b>${I.go}</button>`).join('')}</div>`:''}
 <div class="tiles">
 ${kachel('depot',I.depot,'Depot',W.any?esc(chf(W.tot,0)):'Einrichten',W.any?`<em class="${cls(dc)}">${esc(pc(dc))}</em>`:'')}
 ${kachel('plan',I.cal,'Termine',ev[0]?ev[0].all?'Heute':esc(PL.hhmm(ev[0].s)):'Keine',ev[0]?esc(ev[0].t):'heute')}
 ${kachel('plan/aufgaben',I.todo,'To-dos',op.length?op.length+' offen':'Keine',due.length?`<em class="dn">${due.length} heute fällig</em>`:op[0]?esc(op[0].t):'alles erledigt')}
 ${kachel('plan/pruefungen',I.exam,'Prüfungen',nx?nd===0?'Heute':nd===1?'Morgen':`in ${nd} Tagen`:'Keine',nx?esc(nx.subj):'geplant')}
 ${kachel('plan/mails',I.mail,'Mails',PL.hub()?ml.length?ml.length+' wichtig':'Keine neuen':'Verbinden',ml[0]?esc(ml[0].from):'')}
 ${kachel('wissen',I.know,'Wissen','Lektion',les?esc(les.title):'')}</div>
 <div class="split"><div>
 ${b?`<section class="sec"><header><h2>${esc(b.label)}</h2><button class="hoer" data-act="hoeren">${I.play}Hören</button></header>${bs.length>1?`<nav class="chips" aria-label="Briefing wählen">${bs.map(x=>`<button class="chip" data-hb="${esc(x.id)}" aria-pressed="${x.id===b.id}">${esc({morgen:'Morgen',mittag:'Mittag',abend:'Abend'}[x.slot]||x.label)}</button>`).join('')}</nav>`:''}<div class="kasten pts">${pts.map(i=>point(i)).join('')}</div></section>`:''}</div>
 <aside>${fi?`<section class="sec"><header><h2>Dein Tag</h2></header><button class="tagfilm" data-film>${plakat()}<i>${I.play}</i><span>${seen()?'Nochmals ansehen':'Als Film ansehen'}<small>${Math.round(fi.dur)} Sekunden, mit Ton</small></span></button></section>`:''}${gesch()?`<section class="sec"><header><h2>Finanzgeschichte</h2><a href="#wissen">Alle</a></header>${geschKarte()}</section>`:''}</aside></div>
 ${sec('News nach Thema',`<div class="themen">${CATS.map(([k,t])=>{const i=pic(k);return `<a href="#news/${k}">${i?img(i.img):''}<b>${t}</b></a>`}).join('')}<a href="#news/lage" class="ohne">${KI_UNFALL}<b>Unglücke und Polizei</b></a><a href="#news/depot" class="ohne">${I.depot}<b>Zu deinem Depot</b></a></div>`)}
 ${sec('Für dich',big.length?`<div class="rail">${big.map(gross).join('')}</div>`:'',{a:['#news/alle','Alle']})}
 <div class="cols"><div>${sec(p.teams.length?'Deine Teams':'Sport',tm.length?`<div class="kasten">${tm.map(i=>item(i)).join('')}</div>`:'',{a:['#news/sport','Alle']})}</div>
 <div>${tk||ah.length?sec('Gut zu wissen',`<div class="kasten">${tk?tk.talk.map(t=>`<details class="pt"><summary><span><span class="k">Gesprächsthema</span><b>${esc(t.t)}</b></span><i class="o">${I.go}</i></summary><div>${t.bg?`<p>${esc(t.bg)}</p>`:''}<p><b>Frag mal:</b> ${esc(D.ki[t.id]?.q||t.q)}</p></div></details>`).join(''):''}${ah.length?`<details class="pt"><summary><span><span class="k">Nächste Wochen</span><b>Was bald ansteht</b></span><i class="o">${I.go}</i></summary><div>${ah.map(t=>`<div class="line"><time>${esc(PL.pd(t.d).toLocaleDateString('de-CH',{day:'numeric',month:'short'}))}</time><span><b>${esc(t.t)}</b></span></div>`).join('')}</div></details>`:''}</div>`):''}</div></div></div>`;
 el.onclick=e=>{const x=e.target.closest('[data-hb]')?.dataset.hb;if(x){hb=x;const y=scrollY;heute(el);scrollTo(0,y)}}}
/* Finanzgeschichte des Tages: zuerst ein Ereignis mit heutigem Datum, sonst der Reihe nach */
export const gesch=(d=new Date())=>{const l=D.geschichte;if(!l?.length)return null;const k=`${d.getDate()}.${d.getMonth()+1}.`;return l.find(g=>g.d===k)||l[dayIx(d)%l.length]};
export const geschKarte=(g=gesch())=>g?`<details class="gesch"><summary><b class="num">${g.y}</b><span><small>${esc(g.d?`${g.d.split('.')[0]}. ${['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][g.d.split('.')[1]-1]} ${g.y}`:'Im Jahr '+g.y)}</small><strong>${esc(g.t)}</strong></span><i class="o">${I.go}</i></summary><div><p>${esc(g.x)}</p><p>${esc(g.m)}</p><p><b>${esc(g.w)}</b></p>${url(g.u)?`<p class="sm"><a href="${url(g.u)}" target="_blank" rel="noopener noreferrer">Mehr auf Wikipedia</a></p>`:''}</div></details>`:'';
export const dayIx=(d=Date.now())=>Math.floor(Date.parse(ymd(d)+'T12:00:00Z')/864e5);
export const poster=r=>r.own?`<a class="poster" href="#reels/${esc(r.id)}"><i class="no" style="position:absolute;inset:0;background:radial-gradient(circle at 70% 15%,#ffae3d,#ff4d2e 22%,#a3195b 52%,#2a0b38 84%)"></i>${img(r.lines?.[0]?.img||r.img)}<span>${esc(r.t)}</span></a>`:`<a class="poster" href="#reels/${esc(r.id)}"><img src="https://i.ytimg.com/vi/${esc(r.id)}/oar2.jpg" alt="" loading="lazy" data-alt="https://i.ytimg.com/vi/${esc(r.id)}/hqdefault.jpg"><span>${esc(r.t)}</span></a>`;
/* ---- News ---- */
let dsym='',dall=false,q='',sort='dich',shown=30,cat='',bid='',full=false;
const SUB=s=>reiter('news',[['','Briefing'],['alle','Alle News'],['depot','Zum Depot']],s);
/* Briefing: kurz lesen oder ausführlich */
function brief(el){const l=D.briefings,b=l.find(x=>x.id===bid)||l[0];if(!b){el.innerHTML=`${SUB('')}<div class="page">${top('News')}<p class="empty">Das erste Briefing entsteht beim nächsten Lauf.</p></div>`;return}
 const C=new Map(b.cards.map(c=>[c.id,c])),td=l.filter(x=>ymd(x.at)===ymd(b.at)).sort((x,y)=>x.at-y.at),old=l.filter(x=>ymd(x.at)!==ymd(b.at)).slice(0,14),pts=points(b),lg=(b.lage||[]).map(i=>C.get(i)).filter(Boolean);
 el.innerHTML=`${SUB('')}<div class="page">${top('News')}
 ${td.length>1?`<nav class="chips" aria-label="Tageszeit">${td.map(x=>`<button class="chip" data-b="${esc(x.id)}" aria-pressed="${x.id===b.id}">${esc({morgen:'Morgen',mittag:'Mittag',abend:'Abend'}[x.slot]||x.label)}</button>`).join('')}</nav>`:''}
 <section class="sec first"><header><h2>${esc(b.label)}</h2><button class="hoer" data-h="1">${I.play}Hören</button></header>
 ${full?'':`<div class="kasten pts">${pts.map(i=>point(i)).join('')}</div>${mline(b)}`}<button class="btn sec big" data-f="${full?0:1}">${full?'Nur das Wichtigste':'Alle Themen zeigen'}</button></section>
 ${full?`${lg.length?sec('Unglücke und Polizei',`<div class="kasten pts">${lg.map(i=>point(i)).join('')}</div>`):''}${b.sections.map(s=>sec(esc(s.title),`<div class="kasten pts">${s.ids.map(i=>C.get(i)).filter(i=>i&&!lg.includes(i)).map((i,k)=>point(i)).join('')}</div>`)).join('')}${sec('Börse',mline({markets:b.markets.slice(0,3)})+mline({markets:b.markets.slice(3)}))}`:''}
 <div class="kasten" style="margin-top:26px">${old.length?`<details class="more"><summary>Frühere Briefings</summary>${old.map(x=>`<button class="row" data-b="${esc(x.id)}"><span><b>${esc(x.label)}</b><small>${esc(longday(x.at))}</small></span>${I.go}</button>`).join('')}</details>`:''}${D.alerts.length?`<details class="more"><summary>Frühere Eilmeldungen</summary>${D.alerts.slice(0,25).map(a=>`<button class="row" data-id="${esc(a.id)}"><span><b>${esc(tt(a.t).t)}</b><small>${esc([AK[a.k],ago(a.at)].filter(Boolean).join(', '))}</small></span>${I.go}</button>`).join('')}</details>`:''}</div></div>`;
 el.onclick=e=>{const f=e.target.closest('[data-f]')?.dataset.f,x=e.target.closest('[data-b]')?.dataset.b;if(f!=null){full=f==='1';brief(el);if(full)$('.sec.first',el)?.scrollIntoView({behavior:'smooth',block:'start'})}else if(x){bid=x;brief(el);scrollTo(0,0)}else if(e.target.closest('[data-h]')){V.brief(b);go('hoeren')}}}
export function news(el,sub){if(!sub)return brief(el);if(sub!==cat){cat=sub;shown=30}const lage=sub==='lage',dep=sub==='depot',all=sub==='suche'||sub==='alle';
 let l;if(lage)l=incidents();else if(dep){const kw=words();l=D.news.items.map(i=>{const k=['wirtschaft','skandale','welt'].includes(i.cat)&&[...kw.keys()].find(w=>has(i.t.toLowerCase(),w));return k?{...i,why:`Betrifft ${kw.get(k)}`,sy:kw.get(k)}:null}).filter(Boolean).sort((a,b)=>b.imp-a.imp||(a.lang==='de'?0:1)-(b.lang==='de'?0:1)||b.at-a.at)}else{l=D.news.items.filter(i=>all||i.cat===sub);l=sort==='dich'?rate(l):[...l].sort((a,b)=>b.at-a.at)}
 const syms=dep?[...new Set(l.map(i=>i.sy))]:[];if(dep){if(dsym&&!syms.includes(dsym))dsym='';const w=l.filter(i=>(i.imp||0)>=3);if(!w.length)dall=true;l=(dall?l:w).filter(i=>!dsym||i.sy===dsym)}
 const flt=()=>{const w=q.toLowerCase().split(/\s+/).filter(Boolean);return w.length&&!dep?l.filter(i=>{const t=(i.t+' '+i.d+' '+i.s+' '+(i.inc?.place||'')).toLowerCase();return w.every(x=>t.includes(x))}):l};
 el.innerHTML=`${SUB(dep?'depot':'alle')}<div class="page">${top('News')}
 ${dep&&syms.length?`<nav class="chips" aria-label="Auswahl"><button class="chip" data-da="0" aria-pressed="${!dall}">Nur Wichtiges</button><button class="chip" data-da="1" aria-pressed="${dall}">Alles</button>${syms.length>1?syms.map(x=>`<button class="chip" data-dy="${esc(x)}" aria-pressed="${x===dsym}">${esc(x)}</button>`).join(''):''}</nav>`:''}${dep?'':`<div class="search">${I.search}<input id="q" type="search" placeholder="Meldungen durchsuchen" aria-label="Meldungen durchsuchen" value="${esc(q)}" enterkeyhint="search"></div>
 <nav class="chips" aria-label="Rubriken">${[['alle','Alle'],['lage','Unglücke und Polizei'],...CATS].map(([k,t])=>`<a class="chip" href="#news/${k}" ${(all?'alle':sub)===k?'aria-current="page"':''}>${t}</a>`).join('')}</nav>`}
 ${lage||dep?'':`<div class="seg" id="sort"><button data-s="dich" aria-pressed="${sort==='dich'}">Für dich</button><button data-s="neu" aria-pressed="${sort==='neu'}">Neuste</button></div>`}<div id="res"></div></div>`;
 el.onclick=e=>{const t=e.target.closest('.chip')?.dataset;if(!dep||!t)return;if(t.da!=null)dall=t.da==='1';if(t.dy)dsym=dsym===t.dy?'':t.dy;news(el,sub)};
 const res=$('#res',el);let io;const draw=()=>{const f=flt();res.innerHTML=f.length?`<div class="kasten ${lage?'':'list'}">${f.slice(0,shown).map(i=>lage?incRow(i):item(i,{why:dep})).join('')}</div><div id="more" style="height:1px"></div>`:`<p class="empty">${dep?pf().length?'Gerade betrifft keine wichtige Meldung deine Titel direkt.':'Trag zuerst dein Depot ein, dann erscheinen hier die passenden Meldungen.':q?`Zu «${esc(q)}» gibt es gerade keine Meldung.`:'In dieser Rubrik gibt es gerade nichts Neues.'}</p>`;
  io?.disconnect();if(f.length>shown){io=new IntersectionObserver(e=>{if(e[0].isIntersecting){shown+=30;draw()}},{rootMargin:'600px'});io.observe($('#more',res))}};draw();
 if(!dep)$('#q',el).oninput=e=>{q=e.target.value;shown=30;draw()};if(sub==='suche')$('#q',el).focus();$('#sort',el)?.addEventListener('click',e=>{const b=e.target.closest('button');if(b){sort=b.dataset.s;news(el,sub)}})}
export const setQuery=t=>{q=t;shown=30};
/* ---- Meldung ---- */
let back='';
export function open(id,push=true){const i=find(id),d=$('#sheet');if(!i){toast('Diese Meldung ist nicht mehr da.');return}
 const r=S.get('read',{});r[id]=Date.now();const ks=Object.keys(r);if(ks.length>600)ks.sort((a,b)=>r[a]-r[b]).slice(0,200).forEach(k=>delete r[k]);S.set('read',r);$$(`.it[data-id="${CSS.escape(id)}"]`).forEach(x=>x.classList.add('read'));
 const w=rate([i])[0].why,sv=()=>S.get('saved',[]).some(x=>x.id===id),rel=rate(D.news.items.filter(x=>x.id!==id&&x.cat===i.cat&&(i.inc?!!x.inc:true))).slice(0,3),tl=encodeURIComponent(i.u);
 const draw=()=>{const v=S.get('votes',{})[id]||0;d.innerHTML=`<div class="grab"></div><article class="art"><button class="ib x" data-x aria-label="Schliessen">${I.x}</button>${img(i.img,'big',0)}<div class="in">${meta(i)}<h2>${esc(i.t)}</h2>${i.sum?`<ul class="sum">${i.sum.s.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${i.sum.f?`<p class="tx" style="margin-bottom:12px"><b>Wie weiter:</b> ${esc(i.sum.f)}</p>`:''}<p class="tag">Automatisch zusammengefasst, das Original gilt.</p>`:i.d?`<p class="tx">${esc(i.d)}</p>`:'<p class="tx mut">Diese Quelle liefert nur die Schlagzeile. Der ganze Text steht im Original.</p>'}${i.t0?`<p class="tag" style="margin-top:10px">Maschinell übersetzt. Original: ${esc(i.t0)}</p>`:''}${w?`<p class="why">${esc(w)}</p>`:''}${i.sum?.q?`<p class="tx" style="margin-top:12px"><b>Zum Diskutieren:</b> ${esc(i.sum.q)}</p>`:''}
 ${i.inc?.place||i.inc?.dead||i.inc?.closed?`<p class="sm mut" style="margin-top:10px">${[i.inc.place&&'Ort: '+i.inc.place,i.inc.dead&&'Todesopfer: '+i.inc.dead,i.inc.closed&&'Verkehr oder Strecke gesperrt'].filter(Boolean).map(esc).join('. ')}</p>`:''}
 <div class="btns">${url(i.u)?`<a class="btn" href="${url(i.u)}" target="_blank" rel="noopener noreferrer">${I.read}Original lesen</a>`:''}<button class="btn sec" data-a="say">${I.snd}Vorlesen</button>${LANG[i.lg||i.lang]&&url(i.u)?`<a class="btn sec" href="https://translate.google.com/translate?sl=auto&tl=de&u=${tl}" target="_blank" rel="noopener noreferrer">Auf Deutsch lesen</a>`:''}</div>
 <div class="akt"><button data-a="save" aria-pressed="${sv()}">${I.save}${sv()?'Gemerkt':'Merken'}</button><button data-a="1" aria-pressed="${v===1}">${I.good}${'Mehr davon'}</button><button data-a="-1" aria-pressed="${v===-1}">${I.bad}${'Weniger'}</button><button data-a="share">${I.share}Teilen</button></div>
 ${i.also?.length?`<div class="also"><h3>Auch berichtet von</h3>${i.also.map(a=>url(a.u)?`<a href="${url(a.u)}" target="_blank" rel="noopener noreferrer">${esc(a.s)}</a>`:'').join('')}</div>`:''}${rel.length?`<div class="also"><h3>Passt dazu</h3>${rel.map(x=>item(x,{d:0})).join('')}</div>`:''}</div></article>`};draw();
 d.onclick=e=>{const n=e.target.closest('[data-id]');if(e.target===d||e.target.closest('[data-x]'))return close();if(n){location.replace('#meldung/'+n.dataset.id);return}const a=e.target.closest('[data-a]')?.dataset.a;if(!a)return;
  if(a==='say')V.say([{t:i.t,x:i.t+'. '+(i.sum?i.sum.s.join(' ')+' '+(i.sum.f||''):i.d||''),id:i.id}],i.s,i.lang);else if(a==='share'){navigator.share?navigator.share({title:i.t,url:i.u}).catch(()=>{}):navigator.clipboard?.writeText(i.u).then(()=>toast('Link kopiert'))}
  else if(a==='save'){const l=S.get('saved',[]);S.set('saved',sv()?l.filter(x=>x.id!==id):[{...i,score:undefined},...l].slice(0,200));draw()}else{vote(i,+a);draw()}};
 if(!d.open)d.showModal();d.scrollTop=0;drag(d,close)}
/* Blatt nach unten ziehen, um es zu schliessen */
export function drag(d,cl){let y0=null,dy=0;d.ontouchstart=e=>{const s=e.target.closest('.msgs')||d;y0=s.scrollTop<=0?e.touches[0].clientY:null;dy=0};d.ontouchmove=e=>{if(y0==null)return;dy=e.touches[0].clientY-y0;if(dy<=0){if(dy<-6)y0=null;d.style.transform='';return}if(e.cancelable)e.preventDefault();d.style.transition='none';d.style.transform=`translate3d(0,${dy*.9}px,0)`};d.ontouchend=()=>{if(y0==null)return;y0=null;d.style.transition='transform .28s cubic-bezier(.2,.85,.2,1)';if(dy>110){d.style.transform='translate3d(0,100%,0)';setTimeout(()=>{d.style.transition=d.style.transform='';cl()},190)}else{d.style.transform='';setTimeout(()=>d.style.transition='',300)}}}
export function close(){const d=$('#sheet');if(d.open)d.close();if(location.hash.startsWith('#meldung/')){if(history.state?.in)history.back();else go('heute')}}
