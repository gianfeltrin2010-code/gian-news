import {$,$$,esc,url,D,S,I,ago,toast,ymd} from './core.js';
import {rate,prof,open} from './news.js';
import * as V from './voice.js';
const YT='https://www.youtube-nocookie.com';let snd=false,flt='';
const F=[['','Für dich'],['sport','Sport'],['schweiz','Schweiz'],['welt','Welt'],['wirtschaft','Wirtschaft']];
/* Reihenfolge: neu und passend zuerst, nie zweimal dieselbe Quelle nacheinander, jede vierte Karte eine Bildmeldung */
export function build(f,first){const seen=S.get('rseen',{}),now=Date.now(),ok=i=>!f||i.cat===f||(f==='schweiz'&&i.cat==='zuerich');
 const v=rate(D.reels.items.filter(ok).map(r=>({...r,imp:3,v:1})),now).map(r=>({...r,score:r.score+(now-r.at)/36e5*.05})).sort((a,b)=>b.score-a.score);
 const st=rate(D.news.items.filter(i=>ok(i)&&i.img&&i.d&&(!i.lang||i.lang==='de')&&now-i.at<30*36e5),now).slice(0,30);
 const mix=(a,b)=>{const o=[];a=[...a];while(a.length){const l=o.at(-1);let k=a.findIndex(x=>!l||x.s!==l.s);if(k<0)k=0;o.push(a.splice(k,1)[0]);if(o.filter(x=>x.v).length%3===0&&b.length&&o.at(-1).v)o.push(b.shift())}return a.length?o:[...o,...b.slice(0,f?12:0)]};
 const nw=mix(v.filter(r=>!seen[r.id]).slice(0,45),st.filter(r=>!seen[r.id])),old=v.filter(r=>seen[r.id]);
 let out=nw;if(first){const x=[...v].find(r=>r.id===first);if(x)out=[x,...nw.filter(r=>r.id!==first)]}return {out,old}}
export function page(el,first){document.body.classList.add('reels');if(V.state().on)V.toggle();let {out,old}=build(flt,first),cur=-1,dead=false,again=false,wd;
 const card=(r,i)=>r.v?`<section class="reel" data-i="${i}"><div class="stage"><img class="st" src="https://i.ytimg.com/vi/${esc(r.id)}/oardefault.jpg" data-alt="https://i.ytimg.com/vi/${esc(r.id)}/hqdefault.jpg" alt="" ${i<2?'':'loading="lazy"'}><div class="fr"></div><button class="tap" aria-label="Anhalten oder weiter"></button><div class="shade"></div><div class="cap"><span class="meta"><span>${esc(r.s)}</span><span>${esc(ago(r.at))}</span></span><h2>${esc(r.t)}</h2>${r.why?`<p class="why">${esc(r.why)}</p>`:''}</div>
  <div class="side"><button data-r="snd" aria-label="Ton">${snd?I.snd:I.mute}</button><button data-r="save" aria-label="Merken" aria-pressed="${isSaved(r.id)}">${I.save}</button><button data-r="share" aria-label="Teilen">${I.share}</button><a href="https://www.youtube.com/shorts/${esc(r.id)}" target="_blank" rel="noopener noreferrer" aria-label="Auf YouTube öffnen">${I.read}</a></div></div></section>`
  :`<section class="reel" data-i="${i}"><div class="stage"><img class="st bl" src="${url(r.img)}" alt="" loading="lazy" referrerpolicy="no-referrer"><img class="st" style="height:56%;object-fit:cover" src="${url(r.img)}" alt="" loading="lazy" referrerpolicy="no-referrer"><div class="shade" style="height:70%"></div><div class="cap" style="pointer-events:auto"><span class="meta"><span>${esc(r.s)}</span><span>${esc(ago(r.at))}</span></span><h2>${esc(r.t)}</h2><p class="d">${esc(r.d)}</p>${r.why?`<p class="why">${esc(r.why)}</p>`:''}<button class="btn" data-r="open" style="margin-top:14px">Meldung öffnen</button></div>
  <div class="side"><button data-r="say" aria-label="Vorlesen">${I.snd}</button><button data-r="save" aria-label="Merken" aria-pressed="${isSaved(r.id)}">${I.save}</button><button data-r="share" aria-label="Teilen">${I.share}</button></div></div></section>`;
 el.innerHTML=`<nav class="rtop" aria-label="Reels filtern">${F.map(([k,t])=>`<button class="chip" data-f="${k}" aria-pressed="${flt===k}">${t}</button>`).join('')}</nav><div id="feed" tabindex="0" aria-label="Reels, nach oben wischen für das nächste"></div>`;
 const fd=$('#feed',el),list=()=>again?old:out;const draw=()=>{const l=list();fd.innerHTML=l.map(card).join('')+`<section class="reel end" data-i="${l.length}"><div><h2>${l.length?'Alles gesehen':'Gerade keine neuen Reels'}</h2><p>Mehrmals am Tag kommen neue Videos dazu.</p><div class="btns" style="justify-content:center;margin-top:20px">${old.length||again?'<button class="btn" data-r="again">Nochmals ansehen</button>':''}<a class="btn sec" href="#news">Zu den News</a></div></div></section>`;cur=-1;fd.scrollTop=0;ob.disconnect();$$('.reel',fd).forEach(x=>ob.observe(x))};
 const at=i=>fd.querySelector(`.reel[data-i="${i}"]`),fr=i=>at(i)?.querySelector('iframe'),cmd=(f,fn,a=[])=>f?.contentWindow?.postMessage(JSON.stringify({event:'command',func:fn,args:a}),YT);
 const make=(i,play)=>{const r=list()[i],h=at(i)?.querySelector('.fr');if(!r?.v||!h||h.firstChild)return;const f=document.createElement('iframe');f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.referrerPolicy='strict-origin-when-cross-origin';f.title=r.t;f.dataset.play=play?1:'';f.src=`${YT}/embed/${encodeURIComponent(r.id)}?autoplay=${play?1:0}&mute=1&playsinline=1&controls=0&rel=0&loop=1&playlist=${encodeURIComponent(r.id)}&enablejsapi=1&iv_load_policy=3&cc_load_policy=1&origin=${encodeURIComponent(location.origin)}`;f.style.opacity=0;
  f.onload=()=>{f.contentWindow?.postMessage(JSON.stringify({event:'listening',id:r.id}),YT);setTimeout(()=>{f.style.opacity=1},2500)};h.append(f)};
 const act=i=>{if(i===cur||dead)return;const o=cur;cur=i;const l=list(),r=l[i];cmd(fr(o),'pauseVideo');$$('.fr iframe',fd).forEach(f=>{const k=+f.closest('.reel').dataset.i;if(k!==i&&k!==i+1)f.remove()});if(!r)return;
  if(r.v){fr(i)?play(i):make(i,true);clearTimeout(wd);wd=setTimeout(()=>{if(!dead)make(i+1,false)},1200)}else make(i+1,false);
  setTimeout(()=>{if(cur===i&&!dead){const s=S.get('rseen',{});s[r.id]=Date.now();const k=Object.keys(s);if(k.length>500)k.sort((a,b)=>s[a]-s[b]).slice(0,150).forEach(x=>delete s[x]);S.set('rseen',s)}},1500)};
 const play=i=>{const f=fr(i);cmd(f,'playVideo');if(snd){cmd(f,'unMute');cmd(f,'setVolume',[100])}else cmd(f,'mute')};
 const ob=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)act(+e.target.dataset.i)}),{root:fd,threshold:.6});
 let paused=false;const msg=e=>{if(e.origin!==YT)return;const f=fr(cur);if(!f||e.source!==f.contentWindow)return;let d;try{d=JSON.parse(e.data)}catch{return}if((d.info?.playerState??d.info)===1)f.style.opacity=1;
  if(d.event==='onReady'||d.event==='initialDelivery'){if(!paused)play(cur)}
  if(d.event==='onError'){f.remove();toast('Dieses Video lässt sich nur auf YouTube ansehen.')}
  const st=d.event==='onStateChange'?d.info:d.info?.playerState;if(st===1)paused=false;if(st===2&&snd&&!paused&&f.dataset.tried!=='1'){f.dataset.tried='1';snd=false;icon();play(cur);toast('Dein Handy startet Videos ohne Ton. Tippe auf das Tonsymbol.')}};
 const icon=()=>$$('[data-r=snd]',fd).forEach(b=>b.innerHTML=snd?I.snd:I.mute);
 addEventListener('message',msg);
 const key=e=>{if($('#sheet').open)return;const d={ArrowDown:1,ArrowUp:-1,' ':1}[e.key];if(d&&!/^(BUTTON|A|INPUT)$/.test(e.target.tagName)){e.preventDefault();at(cur+d)?.scrollIntoView({behavior:'smooth'})}};addEventListener('keydown',key);
 const vis=()=>cmd(fr(cur),document.hidden?'pauseVideo':'playVideo');document.addEventListener('visibilitychange',vis);
 el.onclick=e=>{const f=e.target.closest('[data-f]');if(f){flt=f.dataset.f;again=false;({out,old}=build(flt));$$('[data-f]',el).forEach(b=>b.setAttribute('aria-pressed',b===f));draw();return}
  const r=list()[cur];if(e.target.closest('.tap')){paused=!paused;cmd(fr(cur),paused?'pauseVideo':'playVideo');return}const a=e.target.closest('[data-r]')?.dataset.r;if(!a)return;
  if(a==='again'){again=true;old=build(flt).old;draw()}else if(a==='snd'){snd=!snd;paused=false;icon();play(cur)}else if(a==='open')location.hash='#meldung/'+r.id;else if(a==='say')V.say([{t:r.t,x:r.t+'. '+r.d}],r.s);
  else if(a==='share'){const u=r.v?'https://www.youtube.com/shorts/'+r.id:r.u;navigator.share?navigator.share({title:r.t,url:u}).catch(()=>{}):navigator.clipboard?.writeText(u).then(()=>toast('Link kopiert'))}
  else if(a==='save'){const l=S.get('saved',[]),on=isSaved(r.id);S.set('saved',on?l.filter(x=>x.id!==r.id):[{...r,score:undefined,u:r.u||'https://www.youtube.com/shorts/'+r.id,d:r.d||''},...l]);e.target.closest('button').setAttribute('aria-pressed',!on);toast(on?'Nicht mehr gemerkt':'Gemerkt, zu finden unter Mehr')}};
 draw();return()=>{dead=true;clearTimeout(wd);ob.disconnect();removeEventListener('message',msg);removeEventListener('keydown',key);document.removeEventListener('visibilitychange',vis);document.body.classList.remove('reels')}}
const isSaved=id=>S.get('saved',[]).some(x=>x.id===id);
