/* Depot-Rechnung ohne Oberfläche, damit sie sich einzeln testen lässt */
import {D,S,ok,pw,chf,nf} from './core.js';
export const KINDS={
 world:{l:'Welt',reg:{USA:.62,Europa:.13,Schweiz:.02,Japan:.05,'Schwellenländer':.11,'Übrige':.07},mu:.07,sg:.15},
 ch:{l:'Schweiz',reg:{Schweiz:1},mu:.06,sg:.13},usa:{l:'USA',reg:{USA:1},mu:.075,sg:.17},
 tech:{l:'Nasdaq und Tech',reg:{USA:.95,'Übrige':.05},mu:.08,sg:.23,conc:true},
 em:{l:'Schwellenländer',reg:{'Schwellenländer':1},mu:.075,sg:.2},
 small:{l:'Small Caps Welt',reg:{USA:.6,Europa:.15,Japan:.1,'Übrige':.15},mu:.075,sg:.19},
 europe:{l:'Europa',reg:{Europa:1},mu:.065,sg:.16},
 theme:{l:'Thema',reg:{USA:.55,Europa:.35,'Übrige':.1},mu:.07,sg:.22,conc:true},
 stock:{l:'Einzelaktie',reg:null,mu:.07,sg:.3,conc:true,single:true},
 other:{l:'Unklar',reg:{Unklar:1},mu:.07,sg:.18}};
export const REG=['USA','Schweiz','Europa','Japan','Schwellenländer','Übrige','Unklar'];
export const pf=()=>S.get('pf',[]);
export const info=sym=>D.symbols.symbols.find(s=>s.sym===sym)||null;
export const quote=sym=>D.market.q?.[sym]||null;
export const fx=c=>!c?null:c==='CHF'?1:(quote(c+'CHF=X')?.price??null);
export const hist=sym=>{const h=D.hist[sym];return h?h[0].map((d,i)=>[d,h[1][i]]):[]};
export function stats(sym){const h=hist(sym);if(h.length<20)return {};const r=[];for(let i=1;i<h.length;i++)r.push(Math.log(h[i][1]/h[i-1][1]));
 const m=r.reduce((a,b)=>a+b,0)/r.length,v=r.reduce((a,b)=>a+(b-m)**2,0)/(r.length-1);return {ret1y:h.at(-1)[1]/h[0][1]-1,vol:Math.sqrt(v*252)}}
const kindOf=p=>KINDS[p.kind]||KINDS.other;
export const regOf=p=>kindOf(p).reg||{[p.region||info(p.sym)?.region||'Unklar']:1};
const sigOf=p=>{const v=stats(p.sym).vol;return ['stock','other','theme','tech'].includes(p.kind)&&v>.03?v:kindOf(p).sg};
export function value(P){
 const rows=P.map(p=>{const q=quote(p.sym),f=q?fx(q.ccy):null,on=q&&ok(q.price)&&ok(f),val=on?p.qty*q.price*f:null,cost=p.qty*p.cost*(p.costFx||1);
  return {p,q,fx:f,val,cost,day:on&&ok(q.prev)?p.qty*(q.price-q.prev)*f:null,gl:on?val-cost:null}});
 const sum=(k,c)=>rows.reduce((s,r)=>s+(ok(r[k])&&(!c||ok(r.val))?r[k]:0),0),tot=sum('val'),priced=rows.every(r=>ok(r.val));
 const base=rows.reduce((s,r)=>s+(ok(r.val)?r.val:r.cost),0);rows.forEach(r=>r.w=base>0?(ok(r.val)?r.val:r.cost)/base:0);
 return {rows,tot,cost:sum('cost',1),day:sum('day'),priced,any:rows.some(r=>ok(r.val))}}
export function metrics(V){const reg={};let mu=0,conc=0,maxSingle=0,ter=0,v=0;
 V.rows.forEach(r=>{const g=regOf(r.p),K=kindOf(r.p);for(const k in g)reg[k]=(reg[k]||0)+r.w*g[k];mu+=r.w*K.mu;ter+=r.w*(info(r.p.sym)?.ter||0)/100;if(K.conc)conc+=r.w;if(K.single)maxSingle=Math.max(maxSingle,r.w)});
 V.rows.forEach((a,i)=>V.rows.forEach((b,j)=>{v+=a.w*b.w*sigOf(a.p)*sigOf(b.p)*(i===j?1:.75)}));
 return {reg,mu,ter,sig:Math.sqrt(v),conc,maxSingle,n:V.rows.filter(r=>r.w>.005).length}}
/* Verlauf mit heutigem Bestand, in CHF */
export function series(P){const S0=P.filter(p=>p.qty>0).map(p=>{const q=quote(p.sym);return {p,h:hist(p.sym),f:q?.ccy==='CHF'?null:hist(q?.ccy+'CHF=X'),q}});
 if(!S0.length||S0.some(s=>s.h.length<2||(s.f&&s.f.length<2)))return [];
 const days=[...new Set(S0.flatMap(s=>s.h.map(x=>x[0])))].sort((a,b)=>a-b);
 const ff=a=>{const m=new Map(a);let l=null;return days.map(d=>l=m.get(d)??l)},C=S0.map(s=>({n:s.p.qty,h:ff(s.h),f:s.f?ff(s.f):null})),out=[];
 days.forEach((d,i)=>{let v=0;for(const c of C){const a=c.h[i],b=c.f?c.f[i]:1;if(a==null||b==null)return;v+=c.n*a*b}out.push([d*864e5,v])});
 const V=value(P),t=Math.floor(Date.now()/864e5)*864e5,lq=Math.max(...S0.map(s=>s.q.time*1000)),ld=Math.floor(lq/864e5)*864e5;
 if(V.priced&&out.length){if(out.at(-1)[0]>=ld)out.at(-1)[1]=V.tot;else out.push([Math.min(ld,t),V.tot])}return out}
export const holdFor=sym=>D.symbols.holdings.find(h=>h.syms.includes(sym))||null;
/* Durchblick: welche Firmen stecken im Depot */
export function through(V){const m=new Map();V.rows.forEach(r=>{const h=holdFor(r.p.sym),l=h?h.list:r.p.kind==='stock'?[[r.p.sym,r.p.name,100]]:[];
 l.forEach(([s,n,w])=>{const x=m.get(s)||{sym:s,name:n,w:0,via:[]};x.w+=r.w*w/100;x.via.push(r.p.sym);m.set(s,x)})});
 return [...m.values()].map(x=>{const q=quote(x.sym),d=q?.prev?q.price/q.prev-1:null;return {...x,d,c:ok(d)?x.w*d:null}}).sort((a,b)=>b.w-a.w)}
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function simulate(V,{years=20,save=0,paths=2000,seed=7}={}){const R=rng(seed),nrm=()=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(2*Math.PI*R());
 const A=V.rows.filter(r=>r.w>0).map(r=>{const K=kindOf(r.p),s=sigOf(r.p),m=K.mu-(info(r.p.sym)?.ter||0)/100;return {w:r.w,g:Math.log(1+m)-s*s/2,s}}),at=Array.from({length:years+1},()=>new Float64Array(paths)),a=Math.sqrt(.75),b=.5;
 for(let i=0;i<paths;i++){const x=A.map(k=>k.w*V.tot);at[0][i]=V.tot;for(let y=1;y<=years;y++){const z=nrm();let t=0;A.forEach((k,j)=>{const f=Math.exp(k.g+k.s*(a*z+b*nrm()));x[j]=x[j]*f+save*12*k.w*(1+f)/2;t+=x[j]});at[y][i]=t}}
 at.forEach(x=>x.sort());const q=(y,p)=>at[y][Math.min(paths-1,Math.floor(p*paths))];
 return {p10:at.map((_,y)=>[y,q(y,.1)]),p50:at.map((_,y)=>[y,q(y,.5)]),p90:at.map((_,y)=>[y,q(y,.9)]),chance:(y,goal)=>{let n=0;for(const v of at[y])if(v>=goal)n++;return n/paths}}}
export function trade(P,{sym,side,qty}){const q=quote(sym),f=q?fx(q.ccy):null;if(!q||!ok(f))return null;const N=P.map(p=>({...p}));let p=N.find(x=>x.sym===sym);
 if(side==='sell'){if(!p)return {err:'Diesen Titel hast du nicht im Depot.'};qty=Math.min(qty,p.qty);const gain=qty*(q.price*f-p.cost*(p.costFx||1));p.qty-=qty;return {P:N.filter(x=>x.qty>0),qty,vol:qty*q.price*f,gain}}
 const i=info(sym);if(!p)N.push(p={sym,name:i?.name||sym,qty:0,cost:q.price,costCcy:q.ccy,costFx:f,kind:i?.kind||'other',region:i?.region});
 const c0=p.qty*p.cost,c1=qty*q.price,fx0=c0*(p.costFx||1);if(p.qty+qty>0&&p.costCcy===q.ccy){p.cost=(c0+c1)/(p.qty+qty);p.costFx=(fx0+c1*f)/(c0+c1)}else if(p.qty+qty>0){const chfCost=fx0+c1*f;p.cost=chfCost/(p.qty+qty);p.costCcy='CHF';p.costFx=1}p.qty+=qty;
 return {P:N,qty,vol:qty*q.price*f}}
export function judge(m0,m1,side){const red=[],yel=[],good=[],inf=[],g=k=>m1.reg[k]||0,h=k=>m0.reg[k]||0;
 if(m1.conc>.3)red.push(`Themen, Tech und Einzelaktien machen ${pw(m1.conc)} aus. Bei hohem Risiko ist bis etwa 25 % vertretbar.`);else if(m1.conc>.2)yel.push(`Themen, Tech und Einzelaktien machen ${pw(m1.conc)} aus. Das ist am oberen Rand.`);
 if(m1.maxSingle>.15)red.push(`Eine einzelne Aktie wäre ${pw(m1.maxSingle)} des Depots.`);else if(m1.maxSingle>.1)yel.push(`Eine einzelne Aktie wäre ${pw(m1.maxSingle)} des Depots.`);
 if(g('Schweiz')>.4)yel.push(`Die Schweiz wäre ${pw(g('Schweiz'))}. Das ist stark heimatlastig.`);
 if(g('Schwellenländer')>.25)yel.push(`Schwellenländer wären ${pw(g('Schwellenländer'))}. Üblich sind etwa 10 bis 20 %.`);
 if(g('Unklar')>.1)inf.push(`${pw(g('Unklar'))} des Depots lassen sich keiner Region zuordnen.`);
 if(m1.conc<m0.conc-.005)good.push('Senkt die Konzentration auf Themen und Einzelaktien.');if(m1.n>m0.n)good.push('Bringt einen neuen Baustein und verteilt das Risiko breiter.');
 if(g('Schwellenländer')>h('Schwellenländer')+.005)good.push('Erhöht den Anteil Schwellenländer.');if(m1.mu>m0.mu+.0005&&!red.length)good.push('Hebt die angenommene Rendite leicht an.');
 if(m1.sig>m0.sig+.01)inf.push(`Das Depot schwankt danach stärker: ${pw(m1.sig)} statt ${pw(m0.sig)} pro Jahr.`);if(side==='sell'&&m1.conc>m0.conc+.005)yel.push('Der Verkauf erhöht die Konzentration im Rest des Depots.');
 return {v:red.length?'Passt eher nicht':yel.length?'Passt mit Vorbehalt':'Passt zu deinem Profil',c:red.length?'dn':yel.length?'':'up',list:[...red,...yel,...good,...inf]}}
export function ideas(P,m){const has=new Set(P.map(p=>p.sym)),kinds=new Set(P.map(p=>p.kind)),r=k=>m.reg[k]||0,out=[];
 for(const [sym,kind] of [['EIMI.L','em'],['WSML.L','small'],['CSNDX.SW','tech'],['CSSPX.SW','usa'],['MEUD.PA','europe'],['CHSPI.SW','ch']]){if(has.has(sym)||!info(sym))continue;
  const [s,why]={em:[r('Schwellenländer')<.1?3:1,`Schwellenländer sind bei dir ${pw(r('Schwellenländer'))}. Für langen Horizont und hohes Risiko sind 10 bis 15 % üblich.`],small:[kinds.has('small')?.5:2.6,'Kleinere Firmen fehlen dir fast ganz. Sie schwanken stärker, brachten langfristig aber oft etwas mehr Rendite.'],
   tech:[m.conc>.25?.6:1.8,`Mehr Wachstum über die grössten US-Techfirmen. Erhöht aber die Konzentration, die heute bei ${pw(m.conc)} liegt.`],usa:[r('USA')<.5?1.6:.7,`Die USA sind bei dir ${pw(r('USA'))}. Günstig und breit, überschneidet sich aber mit einem Welt-ETF.`],
   europe:[r('Europa')<.15?1.5:.6,`Europa ist bei dir ${pw(r('Europa'))}. Ein Gegengewicht zu den USA.`],ch:[r('Schweiz')<.2?1.2:.2,`Die Schweiz ist bei dir ${pw(r('Schweiz'))}.`]}[kind];out.push({sym,kind,s,why})}
 return out.sort((a,b)=>b.s-a.s).slice(0,3)}
