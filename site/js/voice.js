import {$,esc,I,S,D,toast,ago,go} from './core.js';
/* Ein Spieler für alles: fertige Tonspur (Briefing) oder Gerätestimme (einzelne Meldungen) */
const au=new Audio();au.preload='metadata';const syn=window.speechSynthesis;
let seg=[],ix=0,mode='',on=false,title='',marks=[],lang='de',turn=0,key='';
const subs=new Set();export const watch=f=>{subs.add(f);return()=>subs.delete(f)};
export const state=()=>({seg,ix,on,title,mode,key});
const rate=()=>S.get('rate',1);
const RATES=[1,1.15,1.3,1.5,.85];
export const voices=(l='de')=>(syn?.getVoices()||[]).filter(v=>v.lang.toLowerCase().startsWith(l)).sort((a,b)=>sc(b)-sc(a));
const sc=v=>(/premium|enhanced|natural|neural|erweitert/i.test(v.name+v.voiceURI)?4:0)+(/anna|petra|markus|viktor|google/i.test(v.name)?2:0)+(v.lang==='de-CH'?1:0)-(/eloquence|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i.test(v.name)?3:0);
const pick=()=>{const l=voices(lang);return (lang==='de'&&l.find(v=>v.voiceURI===S.get('voice')))||l[0]||null};
const say1=()=>{if(!syn)return;const me=++turn;syn.cancel();if(ix>=seg.length)return stop();
 /* kurze Stücke, weil manche Browser nach etwa 15 Sekunden abbrechen */
 const parts=seg[ix].x.match(/[^.!?]+[.!?]*\s*/g)||[seg[ix].x];let k=0;const nx=()=>{if(me!==turn||!on)return;if(k>=parts.length){if(ix+1<seg.length){ix++;paint();say1()}else stop();return}const u=new SpeechSynthesisUtterance(parts[k++]);const v=pick();if(v){u.voice=v;u.lang=v.lang}else u.lang=lang==='en'?'en-GB':lang==='fr'?'fr-FR':'de-DE';u.rate=rate();u.onend=nx;u.onerror=e=>{if(me===turn&&!['canceled','interrupted'].includes(e.error)){on=false;paint();toast('Vorlesen geht auf diesem Gerät gerade nicht.')}};syn.speak(u)};nx()};
export function brief(b,at=0){if(!b)return;const dev=S.get('bvoice','ton')==='geraet';if(!b.audio||dev)return say(b.seg,b.label,'de',at,b.id);turn++;syn?.cancel();seg=b.seg;marks=b.audio.marks;title=b.label;mode='ton';key=b.id;ix=at;const src='data/'+b.audio.u;if(!au.src.endsWith(src))au.src=src;const set=()=>{au.currentTime=marks[at]||0};au.readyState>0?set():au.addEventListener('loadedmetadata',set,{once:true});au.playbackRate=rate();go2()}
export function say(s,t,l='de',at=0,k=''){au.pause();seg=s.filter(x=>x.x);title=t;lang=l||'de';mode='stimme';key=k;ix=at;on=true;if(!syn){toast('Dieses Gerät hat keine Vorlesestimme.');on=false;return}say1();sess();paint()}
const go2=()=>{on=true;au.play().catch(e=>{on=false;paint();if(e.name!=='AbortError')toast('Die Tonspur lädt nicht. Prüfe die Verbindung.')});sess();paint()};
export function toggle(){if(!seg.length)return;if(mode==='ton'){if(au.paused)go2();else{au.pause()}}else if(on){on=false;turn++;syn.cancel();paint()}else{on=true;say1();paint()}}
export function jump(i){if(i<0||i>=seg.length)return;ix=i;if(mode==='ton'){au.currentTime=marks[i];if(au.paused)go2()}else{on=true;say1()}paint()}
export function skip(s){if(mode==='ton')au.currentTime=Math.max(0,Math.min(au.duration||0,au.currentTime+s));else jump(ix+(s>0?1:-1))}
export function speed(){const r=RATES[(RATES.indexOf(rate())+1)%RATES.length];setRate(r)}
export function setRate(r){S.set('rate',r);au.playbackRate=r;if(mode==='stimme'&&on)say1();paint()}
export function stop(){turn++;on=false;au.pause();syn?.cancel();seg=[];key='';paint();if('mediaSession'in navigator)navigator.mediaSession.playbackState='none'}
au.ontimeupdate=()=>{if(mode!=='ton')return;let i=marks.findLastIndex(m=>m<=au.currentTime+.05);if(i<0)i=0;if(i!==ix){ix=i;paint()}const b=$('#player .bar i');if(b)b.style.width=(au.currentTime/(au.duration||1)*100)+'%'};
au.onpause=()=>{if(mode==='ton'){on=false;paint()}};au.onplay=()=>{on=true;paint()};au.onended=()=>stop();
function sess(){if(!('mediaSession'in navigator))return;const m=navigator.mediaSession;try{m.metadata=new MediaMetadata({title:seg[ix]?.t||title,artist:title,album:'Gian News',artwork:[{src:'icons/icon-512.png',sizes:'512x512',type:'image/png'}]});for(const [a,f] of [['play',()=>on||toggle()],['pause',()=>on&&toggle()],['nexttrack',()=>jump(ix+1)],['previoustrack',()=>jump(ix-1)],['seekforward',()=>skip(15)],['seekbackward',()=>skip(-15)]])m.setActionHandler(a,f)}catch{}}
function paint(){const p=$('#player'),s=seg[ix];document.body.classList.toggle('has-player',!!s);p.hidden=!s||location.hash==='#hoeren'||location.hash.startsWith('#reels');
 if(s){p.innerHTML=`<div class="pr"><button class="ib go" data-p="t" aria-label="${on?'Pause':'Weiter hören'}">${on?I.pause:I.play}</button><button class="ti" data-p="o"><b>${esc(s.t)}</b><small>${esc(title)}, ${ix+1} von ${seg.length}</small></button><button class="ib spd num" data-p="s" aria-label="Tempo">${String(rate()).replace('.',',')}×</button><button class="ib" data-p="n" aria-label="Nächste Meldung">${I.next}</button><button class="ib" data-p="x" aria-label="Vorlesen beenden">${I.x}</button></div><div class="bar"><i style="width:${mode==='ton'?au.currentTime/(au.duration||1)*100:(ix+1)/seg.length*100}%"></i></div>`;if('mediaSession'in navigator&&navigator.mediaSession.metadata){try{navigator.mediaSession.metadata.title=s.t}catch{}navigator.mediaSession.playbackState=on?'playing':'paused'}}subs.forEach(f=>f())}
export const repaint=()=>paint();
$('#player').addEventListener('click',e=>{const a=e.target.closest('[data-p]')?.dataset.p;({t:toggle,o:()=>go('hoeren'),s:speed,n:()=>jump(ix+1),x:stop})[a]?.()});
/* Seite «Hören» */
export function page(el,top){const draw=()=>{if(!el.isConnected||location.hash!=='#hoeren')return un();const s=state(),bs=D.briefings.slice(0,6),cur=s.seg.length?null:bs[0],list=s.seg.length?s.seg:(cur?.seg||[]),ty=scrollY,was=el.querySelector('[aria-current=true]')?.dataset.i;
 el.innerHTML=`<div class="page">${top(esc(s.title||cur?.label||'Hören'),cur?esc(ago(cur.at)):s.seg.length?`Abschnitt ${s.ix+1} von ${s.seg.length}`:'',`<a class="ib" href="#mehr/stimme" aria-label="Stimme und Tempo"><svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg></a>`)}
 <div class="btns" style="margin-bottom:18px"><button class="btn" data-h="t">${s.on?I.pause+'Pause':I.play+(s.seg.length?'Weiter hören':'Abspielen')}</button><button class="btn sec" data-h="b">15 Sek. zurück</button><button class="btn sec" data-h="f">15 Sek. vor</button><button class="btn sec num" data-h="s">Tempo ${String(rate()).replace('.',',')}×</button></div>
 <div class="script">${list.map((x,i)=>`<button data-i="${i}" ${s.seg.length&&i===s.ix?'aria-current="true"':''}>${esc(x.x)}</button>`).join('')||'<p class="empty">Das erste Briefing erscheint nach dem nächsten Lauf.</p>'}</div>
 <section class="sec"><header><h2>Weitere Ausgaben</h2></header>${bs.map(b=>`<button class="row" data-b="${esc(b.id)}"><span><b>${esc(b.label)}</b><small>${esc(ago(b.at))}</small></span>${I.play}</button>`).join('')}<button class="row" data-h="mine"><span><b>Meine Auswahl vorlesen</b><small>Die sechs Meldungen, die am besten zu dir passen</small></span>${I.play}</button></section></div>`;
 scrollTo(0,ty);if(String(s.ix)!==was&&s.on)el.querySelector('[aria-current=true]')?.scrollIntoView({block:'center',behavior:'smooth'});
 el.onclick=e=>{const a=e.target.closest('[data-h]')?.dataset.h,i=e.target.closest('[data-i]')?.dataset.i,b=e.target.closest('[data-b]')?.dataset.b;if(a==='mine')return document.dispatchEvent(new CustomEvent('mine'));if(b)return brief(D.briefings.find(x=>x.id===b));if(i!=null)return s.seg.length?jump(+i):brief(cur,+i);({t:()=>s.seg.length?toggle():brief(cur),b:()=>skip(-15),f:()=>skip(15),s:speed})[a]?.()}};const un=watch(draw);draw();return un}
/* kurze Antwort des Assistenten sprechen */
export const speakNow=t=>say([{t:'Antwort',x:t}],'Assistent');
/* Zuhören, falls der Browser das kann */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;export const canListen=!!SR;let hear=null;
export function listen(part,end){if(!SR)return;if(hear){hear.stop();return}const r=hear=new SR();r.lang='de-CH';r.interimResults=true;r.maxAlternatives=1;let t='';
 r.onresult=e=>{t=[...e.results].map(x=>x[0].transcript).join(' ').trim();part(t)};
 r.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')toast('Das Mikrofon ist hier nicht freigegeben. Nimm das Mikrofon auf deiner Tastatur.')};
 r.onend=()=>{hear=null;end(t)};try{if(on)toggle();r.start()}catch{hear=null;end('')}}
