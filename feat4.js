/* Per-user Google Drive sync: data lives in the user's own hidden app folder (drive.appdata). */
(function(){
const CLIENT_ID="557113059831-qq0alsu1s1olr9e3vl8r4vhvtdgsulqf.apps.googleusercontent.com";
const SCOPE="https://www.googleapis.com/auth/drive.appdata";
const FLAG="tit_drive", API="https://www.googleapis.com/drive/v3", UP="https://www.googleapis.com/upload/drive/v3";
let tok=null, tokExp=0, fileId=null, tc=null, needReconnect=false;
const on=()=>localStorage.getItem(FLAG)==="1";
window.driveOn=on;
function loadGsi(){ return new Promise((res,rej)=>{ if(window.google&&google.accounts&&google.accounts.oauth2) return res(); const s=document.createElement("script"); s.src="https://accounts.google.com/gsi/client"; s.async=true; s.onload=()=>res(); s.onerror=()=>rej(new Error("تعذر تحميل تسجيل الدخول من Google. تأكد من الإنترنت")); document.head.appendChild(s); }); }
async function getToken(interactive){
  if(tok&&Date.now()<tokExp-60000) return tok;
  if(!interactive&&needReconnect) throw new Error("RECONNECT");
  await loadGsi();
  return new Promise((res,rej)=>{
    tc=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:SCOPE,
      callback:r=>{ if(r&&r.access_token){ tok=r.access_token; tokExp=Date.now()+(+r.expires_in||3600)*1000; needReconnect=false; res(tok); } else { needReconnect=true; rej(new Error(r&&r.error==="access_denied"?"لم يتم السماح بالوصول للدرايف":"RECONNECT")); } },
      error_callback:e=>{ needReconnect=true; rej(new Error(e&&e.type==="popup_closed"?"تم إغلاق نافذة تسجيل الدخول":"RECONNECT")); }});
    tc.requestAccessToken({prompt:interactive?"select_account":""});
  });
}
async function dfetch(url,opt,retry){
  const t=await getToken(false);
  const r=await fetch(url,Object.assign({},opt,{headers:Object.assign({Authorization:"Bearer "+t},(opt&&opt.headers)||{})}));
  if(r.status===401&&!retry){ tok=null; return dfetch(url,opt,true); }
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
ACT.driveconnect=async()=>{
  try{ toast("جارٍ فتح تسجيل الدخول..."); await getToken(true); }catch(e){ toast(e.message==="RECONNECT"?"لم يكتمل تسجيل الدخول":e.message); return; }
  try{
    const r=await dGet(); const had=L.organization||L.accounts.length;
    if(r.data&&had){ /* both sides have data: merge, never overwrite */ }
    localStorage.setItem(FLAG,"1"); ensureCfg(); fileId=null; meta.dirty=true; save();
    toast("تم ربط الدرايف"); render(); sync();
  }catch(e){ toast(e.message); }
};
ACT.drivereconnect=async()=>{ try{ await getToken(true); toast("تم"); sync(); }catch(e){ toast(e.message==="RECONNECT"?"لم يكتمل تسجيل الدخول":e.message); } };
ACT.drivedisconnect=()=>confirmBox("سيتوقف هذا الجهاز عن المزامنة مع الدرايف. بياناتك تبقى على الجهاز وفي درايفك.","فصل",()=>{ localStorage.removeItem(FLAG); tok=null; if(cfg&&cfg.drive){ cfg=null; localStorage.removeItem(CFG); } render(); statusIdle(); });
if(on()) ensureCfg();
$("#syncBtn").onclick=()=>{ if(!cfg){ go("settings"); return; } if(on()&&(needReconnect||!tok)){ getToken(true).then(()=>{ toast("جارٍ المزامنة..."); sync(); }).catch(e=>toast(e.message==="RECONNECT"?"لم يكتمل تسجيل الدخول":e.message)); return; } toast("جارٍ المزامنة..."); sync(); };
const oSync=window.sync;
window.sync=async function(){ await oSync(); if(on()&&needReconnect){ syncErr=""; setStatus("off","اضغط لإعادة ربط الدرايف"); } };
window.__drive={getToken,dGet,dPost,on};
if(on()) setTimeout(()=>sync(),50);
})();
