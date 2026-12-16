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
/* ---------- كود المالك OWN-: يفتح الجهاز كجهاز صاحب البرنامج بدون كلمة سر ---------- */
async function issueOwner(priv,reqCode,serial){const r=parseRequest(reqCode);if(!r.ok)throw new Error("request:"+r.reason);const p=cat([2],ascii(r.app),r.dev,[(serial>>16)&255,(serial>>8)&255,serial&255],[0xFF,0xFF]);const sig=new Uint8Array(await crypto.subtle.sign(SIG,priv,cat(ascii("A3O"),p)));return"OWN-"+grp(enc(cat(p,sig)),6)}
async function verifyOwner(code,app,pub,devBytes){
 try{const s=String(code||"").trim();if(!/^OWN-/i.test(s))return{ok:false,reason:"format"};const b=dec(s.slice(4));if(!b||b.length!==82)return{ok:false,reason:"format"};
  const p=b.slice(0,18),sig=b.slice(18);if(p[0]!==2)return{ok:false,reason:"format"};
  const a=String.fromCharCode(p[1],p[2]);if(a!==app)return{ok:false,reason:"wrongapp",app:a};
  if(!(await crypto.subtle.verify(SIG,await pubKey(pub),sig,cat(ascii("A3O"),p))))return{ok:false,reason:"badsig"};
  const dev=p.slice(3,13);if(enc(dev)!==enc(devBytes))return{ok:false,reason:"wrongdevice"};
  return{ok:true,owner:true,serial:(p[13]<<16)|(p[14]<<8)|p[15]}}catch(e){return{ok:false,reason:"format"}}}
/* فك كود التفعيل بدون تحقق (للعرض في قائمة المُصدِر) */
function peek(code){try{const b=dec(String(code).slice(4));const p=b.slice(0,18);return{app:String.fromCharCode(p[1],p[2]),serial:(p[13]<<16)|(p[14]<<8)|p[15],days:(p[16]<<8)|p[17],exp:expMs((p[16]<<8)|p[17])}}catch(e){return null}}
g.A3={APPS,enc,dec,b64u,unb64u,makeRequest,parseRequest,requestCode,devOf,expMs,dayOf,EPOCH,DAY,genKeys,privKey,issue,revoke,verifyActivation,verifyRevoke,verifyOwner,peek,issueOwner}
})(typeof window!=="undefined"?window:globalThis);

/* ============================================================
   طبقة التفعيل والتجربة — نفس نظام «كرم الرب»
   التطبيق: CA   (محاسب الكنيسة)
   التجربة: ٣ أيام ← بعدها شاشة تفعيل فيها كود الطلب ورقم أبونا شربل على واتساب.
   جهاز صاحب البرنامج بيفتح على طول، وفيه كلمة سر احتياطية.
   لو مكتبة التفعيل مش متحمّلة: البرنامج بيفضل مفتوح (fail-open).
   ============================================================ */
(function () {
  "use strict";
  var APP = "CA";
  var APP_NAME = "محاسب الكنيسة";
  var APP_EN = "Church Accountant";
  var PUB = "BBFOAvu1hpWAI7FM-U4h02RpqxPp9va_4NNV2uZxlOi3qggWUjY3HLlc9DATTJW8s2BaiGspksXMIh7VWGpokek";
  var WA = "201556252525", WA_SHOW = "01556252525";
  var TRIAL_DAYS = 3;
  var OWN_UI = false;   /* CA: شاشة القفل بتاعته feat8 هي اللي بتظهر، إحنا بنحسب التجربة بس */
  var OWNER_REQ = "";          /* كود طلب جهاز صاحب البرنامج (فاضي = مش متسجل بعد) */
  var OWNER_SALT = "464b3aa283576bc5bfc7c22223c70d4b";
  var OWNER_ITER = 200000;
  var OWNER_HASH = "700c7505801d024a42b4cda473840c4abc3a6b441a7188a7882487614cbceaaf";
  var DEVKEY = "tit_a3dev_CA";
  var DAY = 86400000;

  function ge(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function se(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function rm(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function gj(k) { try { return JSON.parse(ge(k) || "null"); } catch (e) { return null; } }
  function K(s) { return "lic_" + APP + "_" + s; }
  function now() { return Date.now(); }

  /* ---------- المكتبة متاحة؟ (لو لأ: مفيش قفل خالص) ---------- */
  function libOk() {
    try { return typeof A3 !== "undefined" && A3 && typeof A3.verifyActivation === "function" && typeof A3.requestCode === "function" && !!PUB; }
    catch (e) { return false; }
  }
  function devBytes() { try { return A3.devOf(APP, DEVKEY); } catch (e) { return null; } }
  function reqCode() { try { return A3.requestCode(APP, DEVKEY); } catch (e) { return ""; } }

  /* ---------- جهاز صاحب البرنامج ---------- */
  function ownerByReq() {
    try {
      if (!OWNER_REQ) return false;
      var body = String(OWNER_REQ).replace(/[^0-9A-Za-z]/g, "").replace(/^[A-Za-z]{2}/, "").slice(0, 16);
      var want = A3.dec(body); if (!want || want.length < 10) return false;
      var mine = devBytes(); if (!mine) return false;
      for (var i = 0; i < 10; i++) { if (want[i] !== mine[i]) return false; }
      return true;
    } catch (e) { return false; }
  }
  function isOwner() { return ge(K("own")) === "1" || ownerByReq(); }

  /* ---------- هل الجهاز ده كان فيه بيانات قبل التحديث؟ ---------- */
  function hasAppData() {
    try {
      if (APP === "SP") {
        var st = ge("priest-assistant-v1");
        if (st && st.length > 200) return true;
        var ks = Object.keys(localStorage);
        for (var i = 0; i < ks.length; i++) {
          var k = ks[i];
          if (/^priest-/.test(k) && !/^priest-(readings-cache|guide-seen|lang)$/.test(k)) return true;
        }
        return false;
      }
      if (APP === "CA") {
        var dd = ge("tit_data_v1");
        if (dd && dd.length > 100) return true;
        return false;
      }
      if (APP === "MC") {
        var known = /^(priest-|tit_|lic_|mc$|mc-|__mc)/;
        var kk = Object.keys(localStorage);
        for (var j = 0; j < kk.length; j++) {
          if (!known.test(kk[j]) && kk[j].length > 3) return true;
        }
        return false;
      }
      return false;
    } catch (e) { return false; }
  }

  /* ---------- التجربة ---------- */
  function ensure() {
    var t0 = Number(ge(K("t0")) || 0);
    if (!t0) {
      se(K("t0"), String(now()));
      if (hasAppData()) se(K("own"), "1");     /* جهاز صاحب البرنامج: فيه بيانات قبل التحديث */
    }
    var seen = Number(ge(K("seen")) || 0);
    if (!seen || now() > seen) se(K("seen"), String(now()));
  }
  function clockBack() { return now() < (Number(ge(K("seen")) || 0) - DAY); }
  function trialLeft() {
    try {
      ensure();
      if (clockBack()) return 0;
      var end = Number(ge(K("t0")) || 0) + TRIAL_DAYS * DAY;
      var left = end - now();
      return left > 0 ? Math.ceil(left / DAY) : 0;
    } catch (e) { return TRIAL_DAYS; }
  }
  function actRec() { return gj(K("act")); }
  function active() {
    if (isOwner()) return true;
    var a = actRec();
    return !!(a && Number(a.exp) > now());
  }
  function locked() {
    try {
      if (!libOk()) return false;               /* fail-open */
      if (active()) return false;
      return trialLeft() <= 0;
    } catch (e) { return false; }
  }
  function fmt(ms) {
    try { return new Date(ms).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }); }
    catch (e) { return String(ms); }
  }
  function statusText() {
    if (isOwner()) return "مفعّل — جهاز صاحب البرنامج";
    var a = actRec();
    if (a && Number(a.exp) > now()) return "مفعّل لحد " + fmt(Number(a.exp));
    var d = trialLeft();
    return d > 0 ? ("تجربة — فاضل " + d + " يوم") : "مش مفعّل";
  }

  /* ---------- كلمة سر صاحب البرنامج ---------- */
  function ownerTry(txt) {
    txt = String(txt || "");
    if (!txt) return Promise.resolve(false);
    var t = now(), rec = gj(K("otry")) || { t: t, n: 0 };
    if (!rec.t || (t - rec.t) > 600000) rec = { t: t, n: 0 };
    if (rec.n >= 5) return Promise.resolve("limit");
    rec.n++; se(K("otry"), JSON.stringify(rec));
    if (typeof crypto === "undefined" || !crypto.subtle) return Promise.resolve(false);
    var salt = new Uint8Array(OWNER_SALT.match(/../g).map(function (h) { return parseInt(h, 16); }));
    return crypto.subtle.importKey("raw", new TextEncoder().encode(txt), "PBKDF2", false, ["deriveBits"])
      .then(function (k) { return crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: OWNER_ITER, hash: "SHA-256" }, k, 256); })
      .then(function (bits) {
        var b = new Uint8Array(bits), hex = "";
        for (var i = 0; i < b.length; i++) hex += ("0" + b[i].toString(16)).slice(-2);
        if (hex === OWNER_HASH) { se(K("own"), "1"); rm(K("otry")); return true; }
        return false;
      }).catch(function () { return false; });
  }

  /* ---------- التفعيل ---------- */
  function applyCode(code) {
    return A3.verifyActivation(String(code || "").trim(), APP, PUB, devBytes()).then(function (r) {
      if (!r.ok) {
        return {
          format: "الكود مش مظبوط. اتأكد إنه متلصق كامل ويبدأ بـ ACT-.",
          wrongapp: "الكود ده لتطبيق تاني، مش لـ" + APP_NAME + ".",
          badsig: "الكود مش صالح (التوقيع غلط).",
          wrongdevice: "الكود ده لجهاز تاني. لازم يتعمل كود للجهاز ده بكود الطلب بتاعه.",
          crypto: "المتصفح مش بيدعم التحقق. جرّب Chrome أو Safari حديث."
        }[r.reason] || "الكود مش صالح.";
      }
      var exp = r.exp || Date.UTC(2099, 0, 1);
      if (exp <= now()) return "الكود ده منتهي. اطلب كود جديد من أبونا شربل.";
      se(K("act"), JSON.stringify({ code: String(code).trim().toUpperCase(), serial: r.serial, exp: exp }));
      return "";
    }).catch(function () { return "مقدرناش نتحقق من الكود. جرّب تاني."; });
  }

  /* ---------- الواجهة ---------- */
  var CSS = ""
    + "#licOv{position:fixed;inset:0;z-index:2147483000;background:#0f1424;color:#f2eef6;direction:rtl;overflow:auto;padding:18px;font-family:inherit;line-height:1.8}"
    + "#licOv .c{max-width:430px;margin:6vh auto 0;background:#1a2138;border:1px solid rgba(255,255,255,.10);border-radius:18px;padding:20px}"
    + "#licOv h2{margin:0 0 4px;font-size:20px}"
    + "#licOv .sub{opacity:.75;font-size:13.5px;margin-bottom:12px}"
    + "#licOv .code{direction:ltr;text-align:center;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:15px;letter-spacing:.5px;background:rgba(0,0,0,.30);padding:10px;border-radius:10px;user-select:all;word-break:break-all;margin:6px 0}"
    + "#licOv .wa{display:block;text-align:center;background:#25d366;color:#062a14;font-weight:800;text-decoration:none;padding:12px;border-radius:12px;margin:10px 0 4px}"
    + "#licOv input{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.20);color:inherit;font:inherit;direction:ltr;text-align:center;margin:8px 0}"
    + "#licOv button{width:100%;padding:12px;border-radius:12px;border:0;font:inherit;font-weight:800;background:#e8b64c;color:#241a00;margin-top:6px;cursor:pointer}"
    + "#licOv button.s{background:transparent;color:#f2eef6;border:1px solid rgba(255,255,255,.22);font-weight:500}"
    + "#licOv .msg{min-height:22px;font-size:13.5px;margin-top:6px}"
    + "#licOv .msg.ok{color:#7fd8a0}#licOv .msg.bad{color:#ff9d8f}"
    + "#licOv .l{display:block;text-align:center;margin-top:14px;background:none;border:0;color:#f2eef6;opacity:.72;text-decoration:underline;font-weight:400;font-size:13px;cursor:pointer}"
    + "#licChip{position:fixed;bottom:14px;left:14px;z-index:2147482000;background:#e8b64c;color:#241a00;font-weight:800;font-size:12.5px;padding:8px 12px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer;direction:rtl;font-family:inherit;border:0}"
    + "body.licLocked{overflow:hidden!important}";

  function css() {
    try {
      if (document.getElementById("licCss")) return;
      var s = document.createElement("style"); s.id = "licCss"; s.textContent = CSS;
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {}
  }
  function waUrl() {
    var c = reqCode();
    var msg = "عايز أفعّل برنامج " + APP_EN + (c ? (" — كود الطلب: " + c) : "");
    return "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

  function showLock() {
    try {
      css();
      document.body.classList.add("licLocked");
      if (document.getElementById("licOv")) return;
      var code = reqCode();
      var d = document.createElement("div");
      d.id = "licOv";
      d.innerHTML = '<div class="c">'
        + '<h2>' + esc(APP_NAME) + '</h2>'
        + '<div class="sub">التطبيق محتاج تفعيل — خلصت مدة التجربة (' + TRIAL_DAYS + ' أيام).</div>'
        + '<div><b>كود الطلب</b> — ابعته لأبونا شربل على واتساب وهيوصلك كود التفعيل:</div>'
        + '<div class="code" id="licReq">' + esc(code || "—") + '</div>'
        + '<button class="s" id="licCopy" type="button">انسخ كود الطلب</button>'
        + '<a class="wa" id="licWa" href="' + esc(waUrl()) + '" target="_blank" rel="noopener">افتح واتساب وابعت كود الطلب</a>'
        + '<div class="sub" style="margin:8px 0 0">الرقم: <b dir="ltr" style="display:inline-block">' + WA_SHOW + '</b></div>'
        + '<input id="licIn" placeholder="كود التفعيل (ACT-...)" autocomplete="off" autocapitalize="off" spellcheck="false">'
        + '<div class="msg" id="licMsg"></div>'
        + '<button id="licGo" type="button">فعّل</button>'
        + '<button class="l" id="licOwn" type="button">أنا صاحب البرنامج</button>'
        + '<div id="licOwnBox" hidden><div class="sub">كلمة سر صاحب البرنامج بتفتح الجهاز ده على طول.</div>'
        + '<input id="licPw" type="password" placeholder="كلمة السر" autocomplete="off">'
        + '<div class="msg" id="licPwMsg"></div><button id="licPwGo" type="button">افتح</button></div>'
        + '</div>';
      (document.body || document.documentElement).appendChild(d);
      var msg = function (t, ok) { var m = document.getElementById("licMsg"); if (m) { m.className = "msg " + (ok ? "ok" : "bad"); m.textContent = t || ""; } };
      var cp = document.getElementById("licCopy");
      if (cp) cp.onclick = function () { try { navigator.clipboard.writeText(reqCode()); msg("اتنسخ. الصقه في واتساب.", true); } catch (e) { msg("انسخه بإيدك: " + reqCode(), true); } };
      var go = document.getElementById("licGo");
      if (go) go.onclick = function () {
        var v = (document.getElementById("licIn") || {}).value || "";
        if (!v.trim()) { msg("الصق كود التفعيل الأول.", false); return; }
        msg("بنتأكد من الكود…", true);
        applyCode(v).then(function (err) {
          if (err) { msg(err, false); return; }
          msg("تم التفعيل ✓", true);
          setTimeout(function () { hideLock(); }, 900);
        });
      };
      var ow = document.getElementById("licOwn");
      if (ow) ow.onclick = function () { var b = document.getElementById("licOwnBox"); if (b) b.hidden = !b.hidden; };
      var pg = document.getElementById("licPwGo");
      if (pg) pg.onclick = function () {
        var pm = document.getElementById("licPwMsg");
        var v = (document.getElementById("licPw") || {}).value || "";
        var setm = function (t, ok) { if (pm) { pm.className = "msg " + (ok ? "ok" : "bad"); pm.textContent = t; } };
        setm("بنتأكد…", true);
        ownerTry(v).then(function (r) {
          if (r === true) { setm("تم ✓ الجهاز ده بقى جهاز صاحب البرنامج.", true); setTimeout(function () { hideLock(); }, 900); }
          else if (r === "limit") setm("محاولات كتير. استنى ١٠ دقايق وجرب تاني.", false);
          else setm("كلمة السر مش مظبوطة.", false);
        });
      };
    } catch (e) { hideLock(); }
  }
  function hideLock() {
    try {
      var d = document.getElementById("licOv"); if (d) d.remove();
      document.body.classList.remove("licLocked");
      render();
    } catch (e) {}
  }
  function showChip() {
    try {
      css();
      if (document.getElementById("licChip") || document.getElementById("licOv")) return;
      var b = document.createElement("button");
      b.id = "licChip"; b.type = "button";
      b.textContent = "نسخة تجربة · فاضل " + trialLeft() + " يوم · فعّل";
      b.onclick = function () { showActivate(); };
      (document.body || document.documentElement).appendChild(b);
    } catch (e) {}
  }
  function showActivate() {
    try {
      css();
      var code = reqCode();
      if (document.getElementById("licAct")) return;
      var d = document.createElement("div");
      d.id = "licAct";
      d.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(6,8,16,.72);display:flex;align-items:flex-start;justify-content:center;padding:18px;overflow:auto;direction:rtl";
      d.innerHTML = '<div class="c" style="background:#1a2138;border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:20px;max-width:430px;width:100%;margin-top:6vh;color:#f2eef6;font-family:inherit;line-height:1.8">'
        + '<h2 style="margin:0 0 6px;font-size:19px">تفعيل ' + esc(APP_NAME) + '</h2>'
        + '<div class="sub" style="opacity:.75;font-size:13.5px">' + esc(statusText()) + '</div>'
        + '<div style="margin-top:8px"><b>كود الطلب</b></div>'
        + '<div class="code" style="direction:ltr;text-align:center;font-family:ui-monospace,Menlo,Consolas,monospace;background:rgba(0,0,0,.3);padding:10px;border-radius:10px;user-select:all;margin:6px 0">' + esc(code || "—") + '</div>'
        + '<a class="wa" style="display:block;text-align:center;background:#25d366;color:#062a14;font-weight:800;text-decoration:none;padding:12px;border-radius:12px;margin:10px 0" href="' + esc(waUrl()) + '" target="_blank" rel="noopener">افتح واتساب وابعت كود الطلب</a>'
        + '<input id="licActIn" placeholder="كود التفعيل (ACT-...)" autocomplete="off" style="width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.2);color:inherit;font:inherit;direction:ltr;text-align:center;margin:8px 0">'
        + '<div id="licActMsg" style="min-height:22px;font-size:13.5px"></div>'
        + '<button id="licActGo" type="button" style="width:100%;padding:12px;border-radius:12px;border:0;font:inherit;font-weight:800;background:#e8b64c;color:#241a00">فعّل الكود</button>'
        + '<button id="licActClose" type="button" style="width:100%;margin-top:8px;padding:10px;border-radius:12px;background:transparent;color:#f2eef6;border:1px solid rgba(255,255,255,.22);font:inherit">رجوع للتطبيق</button>'
        + '</div>';
      (document.body || document.documentElement).appendChild(d);
      var setm = function (t, ok) { var m = document.getElementById("licActMsg"); if (m) { m.style.color = ok ? "#7fd8a0" : "#ff9d8f"; m.textContent = t || ""; } };
      document.getElementById("licActClose").onclick = function () { d.remove(); };
      document.getElementById("licActGo").onclick = function () {
        var v = (document.getElementById("licActIn") || {}).value || "";
        if (!v.trim()) { setm("الصق كود التفعيل الأول.", false); return; }
        setm("بنتأكد من الكود…", true);
        applyCode(v).then(function (err) {
          if (err) { setm(err, false); return; }
          setm("تم التفعيل ✓", true);
          setTimeout(function () { d.remove(); render(); }, 900);
        });
      };
    } catch (e) {}
  }

  function render() {
    try {
      if (!libOk()) { hideAll(); return; }
      if (locked()) { var c = document.getElementById("licChip"); if (c) c.remove(); if (OWN_UI) showLock(); return; }
      var ov = document.getElementById("licOv"); if (ov) ov.remove();
      document.body.classList.remove("licLocked");
      if (!active() && trialLeft() > 0) showChip();
      else { var ch = document.getElementById("licChip"); if (ch) ch.remove(); }
    } catch (e) {}
  }
  function hideAll() {
    try {
      var a = document.getElementById("licOv"); if (a) a.remove();
      var b = document.getElementById("licChip"); if (b) b.remove();
      document.body.classList.remove("licLocked");
    } catch (e) {}
  }

  function boot() {
    try {
      ensure();
      render();
      if (OWN_UI) setInterval(function () { if (libOk() && locked()) { if (!document.getElementById("licOv")) showLock(); } }, 1500);
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  window.__LIC__ = { status: statusText, locked: locked, left: trialLeft, owner: isOwner, activate: applyCode, req: reqCode };
})();
