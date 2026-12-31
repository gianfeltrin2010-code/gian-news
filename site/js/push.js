import {S} from './core.js';import {prof} from './news.js';import {call,hub} from './plan.js';
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ub=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
export const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export const can=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
export const TOPICS=[['unglueck','Unglücke','Lawinen, Unfälle, Brände und Sperrungen in der Schweiz'],['polizei','Polizei','Schwere Fälle in Aargau, Zürich und Graubünden'],['bank','Banken','Skandale, Leaks und Verfahren'],['welt','Weltgeschehen','Wenn mindestens vier Quellen berichten'],['markt','Börse','Wenn SMI, S&P 500 oder Nasdaq um 3 % fallen'],['briefing','Briefing bereit','Morgen, Mittag und Abend']];
export const conf=()=>({topics:{unglueck:true,polizei:true,bank:true,welt:true,markt:true,briefing:true},quiet:[23,6],...S.get('push',{})});
/* Dieses Gerät beim eigenen Google-Script anmelden. test schickt sofort eine Mitteilung. */
async function send(test){const {vapid}=await call('ping');if(!vapid)throw Error('Dein Google-Script ist noch die alte Fassung.');
 const r=await navigator.serviceWorker.ready;let s=await r.pushManager.getSubscription();if(s&&b64(s.options.applicationServerKey||new ArrayBuffer(0))!==vapid){await s.unsubscribe();s=null}
 s||=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub(vapid)});let dev=S.get('dev');if(!dev){dev=b64(crypto.getRandomValues(new Uint8Array(12)));S.set('dev',dev)}
 const c=conf();await call('sub',{dev,sub:s.toJSON(),topics:c.topics,quiet:c.quiet,kw:prof().kw,test:test?1:0});S.set('pushon',Date.now())}
export async function enroll(){if(!can())throw Error('Dieser Browser kann keine Mitteilungen.');if(await Notification.requestPermission()!=='granted')throw Error('Mitteilungen sind für diese App blockiert. Erlaube sie in den Einstellungen deines Geräts und tippe nochmals.');await send(true)}
/* Geänderte Themen gelten von selbst, und einmal am Tag wird die Anmeldung aufgefrischt */
let t;export const changed=()=>{clearTimeout(t);t=setTimeout(()=>refresh(true),1500)};
export const refresh=now=>{if(S.get('pushon')&&hub()&&can()&&Notification.permission==='granted'&&(now||Date.now()-S.get('pushon')>864e5))send(false).catch(()=>{})};
export async function off(){try{await call('unsub',{dev:S.get('dev')})}catch{}const r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();await s?.unsubscribe();S.del('pushon')}
