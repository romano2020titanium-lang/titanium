/* Per-user Google Drive sync: data lives in the user's own hidden app folder (drive.appdata).
   Permanent connection: authorization-code flow with a refresh token, exchanged by our stateless
   Apps Script helper (the client secret lives only there, never in this file). */
(function(){
const CLIENT_ID="557113059831-qq0alsu1s1olr9e3vl8r4vhvtdgsulqf.apps.googleusercontent.com";
const SCOPE="https://www.googleapis.com/auth/drive.appdata";
const EXEC="https://script.google.com/macros/s/AKfycbx5NzS1qisS3j2lBBljvmy_6aYUwEfBQDlArEiwpFBh8I0nouAgnrKP5BzB8teZDPQY/exec";
const REDIRECT="https://romano2020titanium-lang.github.io/titanium/";
const FLAG="tit_drive", API="https://www.googleapis.com/drive/v3", UP="https://www.googleapis.com/upload/drive/v3";
const TOK="tit_drive_tok", RT="tit_drive_rt", NONCE="tit_drive_nonce", PEND="tit_drive_pending";
let fileId=null, needReconnect=false, refreshing=null;
const on=()=>localStorage.getItem(FLAG)==="1";
window.driveOn=on;
function redirectUri(){ return location.origin+location.pathname.replace(/[^\/]*$/,""); }
function tok(){ try{ const o=JSON.parse(localStorage.getItem(TOK)||"null"); if(o&&o.t&&Date.now()<o.exp-60000) return o.t; }catch(e){} return null; }
function saveTok(t,secs){ localStorage.setItem(TOK,JSON.stringify({t:t,exp:Date.now()+(+secs||3600)*1000})); }
function hasRt(){ return !!localStorage.getItem(RT); }
function stored(){ return tok()||hasRt(); }
async function gauth(body){
  try{
    const r=await fetch(EXEC,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(body)});
    return (await r.json())||{ok:false,error:"bad"};
  }catch(e){ return {ok:false,error:"net"}; }
}
function authUrl(){
  const n=Math.random().toString(36).slice(2)+Date.now().toString(36); localStorage.setItem(NONCE,n);
  return "https://accounts.google.com/o/oauth2/v2/auth?client_id="+encodeURIComponent(CLIENT_ID)
    +"&redirect_uri="+encodeURIComponent(REDIRECT)
    +"&response_type=code&scope="+encodeURIComponent(SCOPE)
    +"&access_type=offline&prompt=consent&include_granted_scopes=true&state="+n;
}
/* full-page hop to Google (works in the home-screen app too, no popup). Local data is always saved before. */
function authGo(){ location.href=authUrl(); }
async function refreshToken(){
  if(refreshing) return refreshing;
  refreshing=(async function(){
    const rt=localStorage.getItem(RT); if(!rt) return null;
    const j=await gauth({action:"gauth",kind:"refresh",refresh_token:rt});
    if(j.ok&&j.access_token){ saveTok(j.access_token,j.expires_in); needReconnect=false; return j.access_token; }
    if(j.error==="invalid_grant"){ localStorage.removeItem(RT); localStorage.removeItem(TOK); }
    needReconnect=true; return null;
  })();
  try{ return await refreshing; } finally { refreshing=null; }
}
async function getToken(){
  const t=tok(); if(t) return t;
  const n=await refreshToken(); if(n) return n;
  needReconnect=true; throw new Error("RECONNECT");
}
/* returning from Google */
(function(){
  const s=location.search||""; if(!/[?&](code|error)=/.test(s)) return;
  const p=new URLSearchParams(s);
  if(p.get("state")!==localStorage.getItem(NONCE)) return;
  const code=p.get("code"), err=p.get("error");
  try{ history.replaceState(null,"",location.pathname); }catch(e){}
  localStorage.removeItem(NONCE);
  if(!code){ needReconnect=true; localStorage.removeItem(PEND); window.__driveErr=err||"cancelled"; return; }
  window.__driveExchanging=true;
  gauth({action:"gauth",kind:"code",code:code,redirect_uri:REDIRECT}).then(function(j){
    window.__driveExchanging=false;
    if(j.ok&&j.access_token){
      saveTok(j.access_token,j.expires_in);
      if(j.refresh_token) localStorage.setItem(RT,j.refresh_token);
      needReconnect=false; localStorage.setItem(FLAG,"1"); localStorage.removeItem(PEND);
      window.__driveJustConnected=true;
    }else{
      localStorage.removeItem(PEND); needReconnect=true; window.__driveErr=j.error||"exchange";
    }
    if(window.__driveAfterConnect) window.__driveAfterConnect();
  });
})();
async function dfetch(url,opt,retry){
  const mk=t=>Object.assign({},opt,{headers:Object.assign({Authorization:"Bearer "+t},(opt&&opt.headers)||{})});
  let r=await fetch(url,mk(await getToken()));
  if(r.status===401&&retry!==false){
    localStorage.removeItem(TOK);
    const n=await refreshToken();
    if(n) r=await fetch(url,mk(n));
  }
  if(r.status===401){ needReconnect=true; throw new Error("RECONNECT"); }
  if(!r.ok){ const x=await r.text().catch(()=>""); throw new Error(r.status===403&&/accessNotConfigured|has not been used/i.test(x)?"خدمة الدرايف غير مفعّلة":"خطأ من الدرايف ("+r.status+")"); }
  return r;
}
async function findFile(name){
  const q=encodeURIComponent("name='"+name+"'");
  const r=await dfetch(API+"/files?spaces=appDataFolder&q="+q+"&fields=files(id,name)&pageSize=5");
  const j=await r.json(); return j.files&&j.files[0]?j.files[0].id:null;
}
async function readFile(id){ const r=await dfetch(API+"/files/"+id+"?alt=media"); const t=await r.text(); try{ return JSON.parse(t); }catch(e){ return null; } }
async function writeFile(id,name,obj){
  const body=JSON.stringify(obj);
  if(id){ await dfetch(UP+"/files/"+id+"?uploadType=media",{method:"PATCH",headers:{"Content-Type":"application/json"},body}); return id; }
  const bd="tit"+Math.random().toString(36).slice(2);
  const mp="--"+bd+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify({name,parents:["appDataFolder"]})+"\r\n--"+bd+"\r\nContent-Type: application/json\r\n\r\n"+body+"\r\n--"+bd+"--";
  const r=await dfetch(UP+"/files?uploadType=multipart&fields=id",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+bd},body:mp});
  return (await r.json()).id;
}
async function dGet(){
  if(!fileId) fileId=await findFile("titanium.json");
  if(!fileId) return {ok:true,rev:0,data:null};
  const o=await readFile(fileId);
  return {ok:true,rev:o&&o.rev||0,data:o&&o.data||null};
}
async function dPost(rev,data){
  if(!fileId) fileId=await findFile("titanium.json");
  if(fileId){ const cur=await readFile(fileId); const cr=cur&&cur.rev||0; if(cr!==rev) return {ok:false,conflict:true}; }
  const nr=(rev||0)+1;
  fileId=await writeFile(fileId,"titanium.json",{rev:nr,data,at:Date.now()});
  snapshot(data).catch(()=>{});
  return {ok:true,rev:nr};
}
async function snapshot(data){
  const day=new Date().toISOString().slice(0,10), name="snap-"+day+".json";
  const ex=await findFile(name); await writeFile(ex,name,{at:Date.now(),data});
  const r=await dfetch(API+"/files?spaces=appDataFolder&q="+encodeURIComponent("name contains 'snap-'")+"&fields=files(id,name)&pageSize=100");
  const fs=((await r.json()).files||[]).sort((a,b)=>a.name<b.name?1:-1);
  for(const f of fs.slice(30)) await dfetch(API+"/files/"+f.id,{method:"DELETE"}).catch(()=>{});
}
const oGet=window.remoteGet, oPost=window.remotePost;
window.remoteGet=function(){ return on()?dGet():oGet(); };
window.remotePost=function(rev,data){ return on()?dPost(rev,data):oPost(rev,data); };
function ensureCfg(){ if(!cfg){ cfg={url:"",token:"",drive:true}; writeJSON(CFG,cfg); } }
window.driveCard=function(){
  if(on()) return '<div class="card"><h2 style="margin-top:0">الدرايف الخاص بك</h2><p>'+ICONS.ok+' مربوط. بياناتك محفوظة في حساب Google الخاص بك (مجلد مخفي لا يراه أحد غيرك)، وتتزامن تلقائيًا بين هاتفك وكمبيوترك.</p><p class="mute" style="font-size:13.5px;line-height:1.8">لربط جهاز جديد: افتح الرابط العام للتطبيق على الجهاز الجديد واضغط "اربط الدرايف بتاعك" بنفس حساب Google. لا تحتاج كودًا.'+(syncErr?"<br>آخر خطأ: "+esc(syncErr):"")+'</p><div class="btns"><button class="btn" data-act="syncnow">مزامنة الآن</button><button class="btn sec" data-act="drivereconnect">إعادة تسجيل الدخول</button><button class="btn sec" data-act="drivedisconnect">فصل الدرايف عن هذا الجهاز</button></div></div>';
  return '<div class="card"><h2 style="margin-top:0">اربط الدرايف بتاعك</h2><p style="line-height:1.9">سجّل الدخول بحساب Google مرة واحدة، فتُحفظ بياناتك في درايفك أنت وتتزامن تلقائيًا بين الهاتف والكمبيوتر. التطبيق لا يرى أي ملف آخر في درايفك.</p><div class="btns"><button class="btn" data-act="driveconnect">اربط الدرايف بتاعك</button></div></div>';
};
ACT.driveconnect=()=>{ if(!navigator.onLine) return toast("يلزم اتصال بالإنترنت"); toast("جارٍ فتح تسجيل الدخول..."); localStorage.setItem(PEND,"1"); setTimeout(authGo,250); };
ACT.drivereconnect=()=>{ needReconnect=false; toast("جارٍ فتح تسجيل الدخول..."); localStorage.setItem(PEND,"1"); setTimeout(authGo,250); };
ACT.drivedisconnect=()=>confirmBox("سيتوقف هذا الجهاز عن المزامنة مع الدرايف. بياناتك تبقى على الجهاز وفي درايفك.","فصل",()=>{ localStorage.removeItem(FLAG); localStorage.removeItem(TOK); localStorage.removeItem(RT); if(cfg&&cfg.drive){ cfg=null; localStorage.removeItem(CFG); } render(); statusIdle(); });
if(on()) ensureCfg();
$("#syncBtn").onclick=()=>{ if(!cfg){ go("settings"); return; } if(on()&&!stored()){ toast("جارٍ فتح تسجيل الدخول..."); localStorage.setItem(PEND,"1"); setTimeout(authGo,250); return; } toast("جارٍ المزامنة..."); sync(); };
const oSync=window.sync;
window.sync=async function(){
  await oSync();
  if(on()&&needReconnect){ syncErr=""; setStatus("off","اضغط لتجديد دخول الدرايف"); }
};
window.__driveAfterConnect=async function(){
  if(window.__driveJustConnected){
    try{ fileId=null; ensureCfg(); await dGet(); meta.dirty=true; save(); toast("تم ربط الدرايف"); render(); sync(); }
    catch(e){ toast(e.message==="RECONNECT"?"لم يكتمل تسجيل الدخول":e.message); }
  }else if(window.__driveErr){ toast("لم يكتمل تسجيل الدخول، جرّب تاني"); }
};
window.__drive={getToken,dGet,dPost,on,stored,refreshToken,snapshot,readFile,writeFile,findFile,dfetch,API,UP};
if(on()) setTimeout(()=>sync(),50);
})();

/* ---- feat5: subscriptions linked to the people list + guarded logo picker ---- */
/* Titanium feat5: subscriptions linked to the people list, and a guarded logo picker */
(function(){
  const P = () => L.people || [];
  const norm = s => String(s||"").trim().toLowerCase();
  const personById = id => String(id||"").indexOf("n:") === 0
    ? (typeof peopleList === "function" ? peopleList().find(e => norm(e.name) === norm(String(id).slice(2))) : null)
    : P().find(p => p.id === id);
  const subForPerson = p => L.subscribers.find(s => s.personId === p.id || norm(s.name) === norm(p.name));
  const byName = (a,b) => a.name.localeCompare(b.name,"ar");
  const personOpts = () => [["","— إدخال يدوي (بدون ربط بشخص) —"]]
    .concat((typeof peopleList === "function" ? peopleList() : P().map(p => ({name:p.name, phone:p.phone, person:p}))).slice()
      .sort((a,b) => a.name.localeCompare(b.name,"ar"))
      .map(e => [(e.person && e.person.id) || ("n:" + e.name), e.name + (e.phone ? " — " + e.phone : "")]));

  /* ---- add / edit a subscriber, with a person picker on top ---- */
  function subForm2(s){
    s = s || {};
    const edit = !!s.id;
    const linked = s.personId || (function(){ const m = L.subscribers.find(x => norm(x.name) === norm(s.name)); return (m && m.personId) || ""; })();
    form({title: edit ? "تعديل مشترك" : "إضافة مشترك", fields: [
      {k:"personId", label:"اختر من الأشخاص (يعبّي الاسم والتليفون)", type:"select", opts: personOpts(), val: linked || ""},
      {k:"name", label:"الاسم", val: s.name || ""},
      {k:"category", label:"بند الاشتراك", val: s.category || "اشتراك شهري", list: catList()},
      {k:"amount", label:"المبلغ الشهري", type:"money", val: edit ? money2input(s.amount, s.currency) : "", half:true},
      {k:"currency", label:"العملة", type:"select", opts: curOpts(), val: s.currency || orgCur(), half:true},
      {k:"period", label:"دورية الاشتراك", type:"select", opts:[["monthly","شهري"],["quarterly","ربع سنوي"],["yearly","سنوي"]], val: s.period || "monthly", half:true},
      {k:"startMonth", label:"أول شهر استحقاق", type:"month", val: s.startMonth || thisMonth(), half:true, show:v => v.period !== "monthly"},
      {k:"phone", label:"رقم الهاتف / واتساب", val: s.phone || "", half:true},
      {k:"family", label:"الأسرة", val: s.family || "", half:true},
      {k:"notes", label:"ملاحظات", val: s.notes || ""},
      {k:"active", label:"مشترك نشط", type:"check", val: edit ? s.active : true}
    ], submit: v => {
      const c = cur(v.currency).code;
      const nl = opSaveSubscriber(L, {id:s.id, name:v.name, category:v.category, amount:parseMoney(v.amount,c), currency:c,
        active:v.active, period:v.period, startMonth:v.period === "monthly" ? "" : v.startMonth,
        phone:v.phone.trim(), family:v.family.trim(), notes:v.notes.trim(), personId:v.personId || ""});
      closeModal(); commit(nl, "تم حفظ المشترك");
    }});
    const sel = document.getElementById("f_personId");
    if(sel) sel.addEventListener("change", () => {
      const p = personById(sel.value); if(!p) return;
      const set = (id, val) => { const e = document.getElementById(id); if(e && val) e.value = val; };
      set("f_name", p.name); set("f_phone", p.phone); set("f_family", p.family);
    });
  }
  ACT.addsub = () => subForm2({currency: V.mcur});
  ACT.editsub = d => subForm2(L.subscribers.find(s => s.id === d.id) || {});

  /* ---- add several subscribers by picking from the people list ---- */
  const amtBox = 'max-width:118px;background:var(--card2);border:1px solid var(--line);border-radius:10px;padding:9px 10px;color:var(--text);font:inherit;text-align:center';
  const peopleAll = () => (typeof peopleList === "function" ? peopleList() : (L.people || []).map(p => ({name:p.name, phone:p.phone, family:p.family, person:p})))
    .slice().sort((a,b) => a.name.localeCompare(b.name,"ar"));
  const subOf = e => e.sub || L.subscribers.find(s => norm(s.name) === norm(e.name)) || null;
  ACT.addfrompeople = () => {
    const c = V.mcur || orgCur();
    const list = peopleAll();
    if(!list.length) return toast("لا يوجد أشخاص بعد. أضف الأشخاص أولًا من شاشة الأشخاص.");
    const monthLbl = MONTHS[+V.month.slice(5)-1] + " " + AR(V.month.slice(0,4));
    const have = list.filter(e => subOf(e)).length;
    let h = '<div class="card" style="box-shadow:none"><div class="field"><label>مبلغ شهري افتراضي للمحددين</label><input id="bulkAll" inputmode="decimal" placeholder="مثال ١٠٠" style="' + amtBox + ';max-width:none;width:100%"></div><small class="mute">اكتب المبلغ ثم عدّله لكل شخص أمام اسمه. من عنده اشتراك يظهر بمبلغه الحالي، وتغيير المبلغ هنا يعدّله.</small></div>';
    h += '<div class="card"><div class="row"><input type="checkbox" class="chk" id="bulkSelAll"><div class="main"><b>تحديد الكل</b><small>' + AR(list.length - have) + ' جديد · ' + AR(have) + ' مسجل بالفعل</small></div></div>' +
      list.map((e,i) => { const sb = subOf(e); return '<div class="row"><input type="checkbox" class="chk" id="pk_' + i + '"><div class="main"><b>' + esc(e.name) + '</b><small>' +
        esc([sb ? "مسجل · " + money(sb.amount, sb.currency) : "جديد", e.family ? "أسرة " + e.family : "", e.phone].filter(Boolean).join(" · ")) + '</small></div>' +
        '<input class="bulkAmt" id="pa_' + i + '" inputmode="decimal" placeholder="المبلغ" value="' + (sb ? money2input(sb.amount, sb.currency) : "") + '" style="' + amtBox + '"></div>'; }).join("") + '</div>';
    modal("إضافة مشتركين من الأشخاص — " + monthLbl, h, [
      {label:"حفظ المحدد", fn: async () => {
        const picked = list.filter((e,i) => { const cb = document.getElementById("pk_" + i); return cb && cb.checked; });
        if(!picked.length) throw new Error("حدد شخصًا واحدًا على الأقل");
        let nl = L, nNew = 0, nUpd = 0;
        for(const e of picked){
          const i = list.indexOf(e), el = document.getElementById("pa_" + i), sb = subOf(e);
          if(sb){
            const cc = sb.currency, amt = parseMoney((el && el.value) || "", cc);
            nl = opSaveSubscriber(nl, {id:sb.id, name:sb.name, category:sb.category, amount:amt, currency:cc, active:sb.active,
              period:sb.period, startMonth:sb.startMonth, phone:sb.phone, family:sb.family, notes:sb.notes, personId:sb.personId || ""});
            nUpd++;
          } else {
            const amt = parseMoney((el && el.value) || "", c);
            nl = opSaveSubscriber(nl, {name:e.name, category:"اشتراك شهري", amount:amt, currency:c, active:true,
              phone:e.phone || "", family:e.family || "", personId:(e.person && e.person.id) || ""});
            nNew++;
          }
        }
        closeModal();
        commit(nl, "تم: " + AR(nNew) + " جديد، " + AR(nUpd) + " معدّل");
      }},
      {label:"إلغاء", cls:"sec", fn: closeModal}
    ]);
    const allIn = document.getElementById("bulkAll");
    if(allIn) allIn.addEventListener("input", () => { const v = allIn.value; list.forEach((e,i) => { const el = document.getElementById("pa_" + i); if(el) el.value = v; }); });
    const sa = document.getElementById("bulkSelAll");
    if(sa) sa.addEventListener("change", () => { list.forEach((e,i) => { const cb = document.getElementById("pk_" + i); if(cb) cb.checked = sa.checked; }); });
  };

  /* ---- deleted movements leave the list and live in the trash only ---- */
  const origMovRows = window.movRows;
  if(typeof origMovRows === "function"){
    window.movRows = function(list){ return origMovRows((list || []).filter(t => t && !t.voided)); };
  }
  const origMenu = ACT.movmenu;
  if(typeof origMenu === "function"){
    ACT.movmenu = function(d, el){
      const r = origMenu.call(ACT, d, el);
      try{
        const t = L.transactions.find(x => x.id === d.id);
        const btns = [...document.querySelectorAll("#mBtns button")];
        const del = btns.find(b => /إلغاء الحركة|حذف الحركة/.test(b.textContent || ""));
        if(del && t && !t.voided){
          del.textContent = "حذف الحركة";
          del.onclick = function(){
            confirmBox("حذف هذه الحركة؟ تنتقل إلى سلة المهملات ويمكن استعادتها من هناك، ويُعاد حساب الرصيد.", "حذف", function(){
              commit(opVoidMovement(L, t.id), "تم حذف الحركة");
            });
          };
        }
      }catch(e){}
      return r;
    };
  }

  /* ---- feat6: restore straight from the Drive backups ---- */
  const oSettings = window.featSettings;
  window.featSettings = function(){
    let h = oSettings ? oSettings.apply(this, arguments) : "";
    h += '<div class="card"><h2 style="margin-top:0">استعادة من Google Drive</h2>'
      + '<p class="mute" style="font-size:13.5px;line-height:1.8">النسخ اليومية محفوظة في حساب Google الخاص بك. من هنا ترجع لنسخة يوم معين لو حصل خطأ. قبل الرجوع نحفظ نسخة من بياناتك الحالية، والحركات اللي اتسجلت بعد النسخة مش بتتمسح، بتتلغي وتلاقيها في سلة المهملات.</p>'
      + '<div class="btns"><button class="btn sec" data-act="restoredrive">استعادة من Drive</button></div></div>';
    h += '<div class="card"><h2 style="margin-top:0">عن البرنامج</h2>'
      + '<p dir="ltr" style="direction:ltr;text-align:center;font-weight:700;letter-spacing:.3px;margin:6px 0 4px">Fr.Charbel Sameer</p>'
      + '<p class="mute" style="font-size:13.5px;text-align:center;margin:0 0 4px">هو اللي عمل البرنامج</p></div>';
    return h;
  };
  ACT.restoredrive = async () => {
    if(!requirePriest("settings")) return;
    const d = window.__drive;
    if(!d || !d.on()) return toast("اربط الدرايف الأول من الإعدادات");
    toast("جارٍ قراءة النسخ من Drive...");
    let files = [];
    try{
      const r = await d.dfetch(d.API + "/files?spaces=appDataFolder&q=" + encodeURIComponent("name contains 'snap-'") + "&fields=files(id,name,modifiedTime,size)&pageSize=100&orderBy=name desc");
      files = ((await r.json()).files || []).filter(f => /^snap-\d{4}-\d{2}-\d{2}\.json$/.test(f.name));
    }catch(e){ return toast("تعذر قراءة النسخ من Drive. جرّب تاني"); }
    if(!files.length) return toast("لا توجد نسخ في Drive بعد");
    const label = f => {
      const day = f.name.slice(5, 15);
      let t = "";
      try{ t = new Date(f.modifiedTime).toLocaleTimeString("ar-EG", {hour:"2-digit", minute:"2-digit"}); }catch(e){}
      return dshow(day) + (t ? " — الساعة " + t : "");
    };
    modal("استعادة من Google Drive",
      '<p class="mute" style="font-size:13.5px;line-height:1.8">اختر النسخة اللي تحب ترجع لها. البيانات الحالية بتتحفظ الأول في نسخة أمان، فلو اخترت غلط تقدر ترجع.</p>'
      + '<div class="field"><label>النسخة</label><select id="drSel">' + files.map(f => '<option value="' + f.id + '">' + label(f) + '</option>').join("") + '</select></div>',
      [{label:"استعادة هذه النسخة", cls:"bad", fn: async () => {
        const id = ($("#drSel") || {}).value; const f = files.find(x => x.id === id);
        if(!f) return;
        closeModal(); toast("جارٍ الاستعادة...");
        try{
          const obj = await d.readFile(id);
          const snap = obj && (obj.data ? obj.data : obj);
          if(!snap || !Array.isArray(snap.accounts) || !Array.isArray(snap.transactions)) return toast("هذه النسخة غير صالحة");
          const stampName = "snap-before-restore-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".json";
          await d.writeFile(null, stampName, {at: Date.now(), data: L});
          const N = restoreFromSnapshot(L, snap);
          commit(N, "تم الرجوع لنسخة Drive بتاريخ " + dshow(f.name.slice(5, 15)));
          toast("تمت الاستعادة، والنسخة القديمة محفوظة في Drive");
        }catch(e){ toast("تعذرت الاستعادة. جرّب تاني"); }
      }},{label:"إغلاق", cls:"sec", fn: closeModal}]); 
  };

  /* ---- footer: the two lines he wrote, in Latin, LTR ---- */
  window.sign = function(){
    return '<div class="sign" dir="ltr" style="direction:ltr;unicode-bidi:isolate;text-align:center;font-size:12px;line-height:1.75;letter-spacing:.2px;color:var(--mute);padding:18px 0 8px">'
      + '<span style="display:block">Fr.Charbel Sameer</span>'
      + '<span style="display:block">Titanium</span>'
      + '<span style="display:block">Church Accountant</span></div>';
  };

  /* ---- extra button on the subscriptions screen ---- */
  const origMonthly = window.monthlyView;
  if(typeof origMonthly === "function"){
    window.monthlyView = function(){
      let h = origMonthly();
      const btn = '<button class="btn sec" data-act="addfrompeople">إضافة من الأشخاص</button>';
      const anchor = '<button class="btn" data-act="addsub">+ مشترك</button>';
      return h.indexOf(anchor) >= 0 ? h.replace(anchor, anchor + btn) : h;
    };
  }

  /* ---- guarded logo picker: never fails silently ---- */
  window.logoFromFile = async function(f){
    try{
      if(!f) throw new Error("nofile");
      if(f.size > 12 * 1024 * 1024) throw new Error("big");
      const url = await imgToPng(f);
      if(!url || url.indexOf("data:image") !== 0) throw new Error("bad");
      setLogo(url, "تم تغيير الشعار");
    }catch(e){
      toast(e && e.message === "big" ? "الصورة كبيرة جدًا. اختر صورة أصغر من ١٢ ميجابايت" : "تعذر قراءة الصورة. جرّب صورة JPG أو PNG أخرى");
    }
  };

  if(typeof render === "function") render();
})();
