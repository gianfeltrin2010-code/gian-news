import {D,S,REPO} from './core.js';
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ub=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
export const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export const can=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
export const TOPICS=[['unglueck','Unglücke','Lawinen, Unfälle, Brände und Sperrungen in der Schweiz'],['polizei','Polizei','Schwere Fälle in Aargau, Zürich und Graubünden'],['bank','Banken','Skandale, Leaks und Verfahren'],['welt','Weltgeschehen','Wenn mindestens vier Quellen berichten'],['markt','Börse','Wenn SMI, S&P 500 oder Nasdaq um 3 % fallen'],['briefing','Briefing bereit','Morgen, Mittag und Abend']];
export const conf=()=>({topics:{unglueck:true,polizei:true,bank:true,welt:true,markt:true,briefing:true},quiet:[23,6],...S.get('push',{})});
export async function makeKeys(){const one=async()=>(await crypto.subtle.exportKey('jwk',(await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits'])).privateKey)).d;return JSON.stringify({box:await one(),vapid:await one()})}
export async function seal(data,box,dev){const e=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),pub=await crypto.subtle.importKey('raw',ub(box),{name:'ECDH',namedCurve:'P-256'},false,[]),bits=await crypto.subtle.deriveBits({name:'ECDH',public:pub},e.privateKey,256),hk=await crypto.subtle.importKey('raw',bits,'HKDF',false,['deriveKey']),t=new TextEncoder(),key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(),info:t.encode('gian-news-push')},hk,{name:'AES-GCM',length:256},false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:t.encode(dev)},key,t.encode(JSON.stringify(data)));
 return `GN1.${dev}.${b64(await crypto.subtle.exportKey('raw',e.publicKey))}.${b64(iv)}.${b64(ct)}`}
/* Anmelden: Adresse holen, verschlüsseln, Link zum Absenden zurückgeben */
export async function enroll(kw,hub){if(!can())throw Error('Dieser Browser kann keine Mitteilungen.');if(await Notification.requestPermission()!=='granted')throw Error('Mitteilungen sind für diese App blockiert. Erlaube sie in den Einstellungen deines Geräts und tippe nochmals.');
 const r=await navigator.serviceWorker.ready,k=ub(D.push.vapid);let s=await r.pushManager.getSubscription();if(s&&b64(s.options.applicationServerKey||new ArrayBuffer(0))!==D.push.vapid){await s.unsubscribe();s=null}
 s||=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});let dev=S.get('dev');if(!dev){dev=b64(crypto.getRandomValues(new Uint8Array(12)));S.set('dev',dev)}
 const c=conf(),code=await seal({sub:s.toJSON(),topics:c.topics,kw,quiet:c.quiet,...(hub?.push?{hub:{url:hub.url,key:hub.push}}:{})},D.push.box,dev);return {code,url:`${REPO}/issues/new?title=${encodeURIComponent('push anmelden')}&body=${encodeURIComponent(code)}`}}
export async function off(){const r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();await s?.unsubscribe();S.del('pushon')}
