"use strict";
/* Activation 3 — مكتبة مشتركة (المُصدِر والبرامج). توقيع ECDSA P-256 عبر WebCrypto.
   البرنامج يحمل المفتاح العام فقط. المفتاح الخاص لا يغادر جهاز صاحب Activation 3. */
(function(g){
const AB="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const APPS={CA:"محاسب الكنيسة",SP:"Smart Priest",MC:"Mind Catalog"};
const EPOCH=Date.UTC(2020,0,1),DAY=86400000;
function enc(b){let o="",bits=0,v=0;for(const x of b){v=(v<<8)|x;bits+=8;while(bits>=5){o+=AB[(v>>>(bits-5))&31];bits-=5}v&=(1<<bits)-1}if(bits)o+=AB[(v<<(5-bits))&31];return o}
function dec(s){s=String(s).toUpperCase().replace(/[^0-9A-Z]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1");const o=[];let bits=0,v=0;for(const c of s){const i=AB.indexOf(c);if(i<0)return null;v=(v<<5)|i;bits+=5;if(bits>=8){o.push((v>>>(bits-8))&255);bits-=8;v&=(1<<bits)-1}}return new Uint8Array(o)}
const grp=(s,n)=>s.match(new RegExp(".{1,"+n+"}","g")).join("-");
function chk(app,dev){let h=7;for(const c of app+dev)h=(h*31+AB.indexOf(c)+c.charCodeAt(0))%1024;return AB[h>>5]+AB[h&31]}
const b64u=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64u=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const ascii=s=>Array.from(s).map(c=>c.charCodeAt(0));
const cat=(...a)=>{const n=a.reduce((t,x)=>t+x.length,0),o=new Uint8Array(n);let p=0;for(const x of a){o.set(x,p);p+=x.length}return o};
const ECDSA={name:"ECDSA",namedCurve:"P-256"},SIG={name:"ECDSA",hash:"SHA-256"};
/* ---------- كود الطلب: APP-XXXX-XXXX-XXXX-XXXX-CC ---------- */
function newDevBytes(){const a=new Uint8Array(10);crypto.getRandomValues(a);return a}
function makeRequest(app,devBytes){const d=enc(devBytes);return app+"-"+grp(d,4)+"-"+chk(app,d)}
function parseRequest(s){s=String(s||"").toUpperCase().trim();const app=s.slice(0,2);if(!APPS[app])return{ok:false,reason:"app"};const rest=s.slice(2).replace(/[^0-9A-Z]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1");if(rest.length!==18)return{ok:false,reason:"format"};const d=rest.slice(0,16),c=rest.slice(16);if(chk(app,d)!==c)return{ok:false,reason:"check"};return{ok:true,app:app,dev:dec(d).slice(0,10),code:makeRequest(app,dec(d).slice(0,10))}}
function devOf(app,key){key=key||"tit_a3dev";let s=null;try{s=localStorage.getItem(key)}catch(e){}let b=s?dec(s):null;if(!b||b.length<10){b=newDevBytes();try{localStorage.setItem(key,enc(b))}catch(e){}}return b.slice(0,10)}
function requestCode(app,key){return makeRequest(app,devOf(app,key))}
/* ---------- تواريخ ---------- */
const dayOf=ms=>Math.floor((ms-EPOCH)/DAY);
function expMs(days){if(days===0xFFFF)return 0;const d=new Date(EPOCH+days*DAY);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+1).getTime()}/* صالح حتى نهاية هذا اليوم بتوقيت جهاز المستخدم */
/* ---------- الإصدار (جهة Activation 3) ---------- */
async function genKeys(){const k=await crypto.subtle.generateKey(ECDSA,true,["sign","verify"]);const pub=new Uint8Array(await crypto.subtle.exportKey("raw",k.publicKey));const jwk=await crypto.subtle.exportKey("jwk",k.privateKey);return{pub:b64u(pub),priv:jwk}}
async function privKey(jwk){return crypto.subtle.importKey("jwk",jwk,ECDSA,false,["sign"])}
async function issue(priv,reqCode,serial,expDays){const r=parseRequest(reqCode);if(!r.ok)throw new Error("request:"+r.reason);const p=cat([1],ascii(r.app),r.dev,[(serial>>16)&255,(serial>>8)&255,serial&255],[(expDays>>8)&255,expDays&255]);const sig=new Uint8Array(await crypto.subtle.sign(SIG,priv,cat(ascii("A3A"),p)));return"ACT-"+grp(enc(cat(p,sig)),6)}
async function revoke(priv,app,serial){const p=cat([1],ascii(app),[(serial>>16)&255,(serial>>8)&255,serial&255]);const sig=new Uint8Array(await crypto.subtle.sign(SIG,priv,cat(ascii("A3R"),p)));return"REV-"+grp(enc(cat(p,sig)),6)}
/* ---------- التحقق (جهة البرنامج) ---------- */
async function pubKey(pub){return crypto.subtle.importKey("raw",unb64u(pub),ECDSA,false,["verify"])}
async function verifyActivation(code,app,pub,devBytes){
 try{const s=String(code||"").trim();if(!/^ACT-/i.test(s))return{ok:false,reason:"format"};const b=dec(s.slice(4));if(!b||b.length!==82)return{ok:false,reason:"format"};
  const p=b.slice(0,18),sig=b.slice(18);if(p[0]!==1)return{ok:false,reason:"format"};
  const a=String.fromCharCode(p[1],p[2]);if(a!==app)return{ok:false,reason:"wrongapp",app:a};
  const good=await crypto.subtle.verify(SIG,await pubKey(pub),sig,cat(ascii("A3A"),p));if(!good)return{ok:false,reason:"badsig"};
  const dev=p.slice(3,13);if(enc(dev)!==enc(devBytes))return{ok:false,reason:"wrongdevice"};
  const serial=(p[13]<<16)|(p[14]<<8)|p[15],days=(p[16]<<8)|p[17];
  return{ok:true,serial:serial,exp:expMs(days),days:days}}catch(e){return{ok:false,reason:"format"}}}
async function verifyRevoke(code,app,pub){
 try{const s=String(code||"").trim();if(!/^REV-/i.test(s))return{ok:false,reason:"format"};const b=dec(s.slice(4));if(!b||b.length!==70)return{ok:false,reason:"format"};
  const p=b.slice(0,6),sig=b.slice(6);if(p[0]!==1)return{ok:false,reason:"format"};
  const a=String.fromCharCode(p[1],p[2]);if(a!==app)return{ok:false,reason:"wrongapp"};
  if(!(await crypto.subtle.verify(SIG,await pubKey(pub),sig,cat(ascii("A3R"),p))))return{ok:false,reason:"badsig"};
  return{ok:true,serial:(p[3]<<16)|(p[4]<<8)|p[5]}}catch(e){return{ok:false,reason:"format"}}}
/* فك كود التفعيل بدون تحقق (للعرض في قائمة المُصدِر) */
function peek(code){try{const b=dec(String(code).slice(4));const p=b.slice(0,18);return{app:String.fromCharCode(p[1],p[2]),serial:(p[13]<<16)|(p[14]<<8)|p[15],days:(p[16]<<8)|p[17],exp:expMs((p[16]<<8)|p[17])}}catch(e){return null}}
g.A3={APPS,enc,dec,b64u,unb64u,makeRequest,parseRequest,requestCode,devOf,expMs,dayOf,EPOCH,DAY,genKeys,privKey,issue,revoke,verifyActivation,verifyRevoke,peek}
})(typeof window!=="undefined"?window:globalThis);
