const SV=(p)=>'<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const ICONS={home:SV('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),moves:SV('<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 12l4 4-4 4"/><path d="M21 16H7"/>'),monthly:SV('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/><path d="M8.5 15.5l2.2 2.2 4.3-4.4"/>'),invoices:SV('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),accounts:SV('<path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>'),reports:SV('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),settings:SV('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),more:SV('<path d="M4 6h16M4 12h16M4 18h16"/>'),down:SV('<path d="M12 4v14"/><path d="M6 13l6 6 6-6"/>'),up:SV('<path d="M12 20V6"/><path d="M6 11l6-6 6 6"/>'),swap:SV('<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 12l4 4-4 4"/><path d="M21 16H7"/>'),cash:SV('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/>'),bank:SV('<path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>'),wallet:SV('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>'),edit:SV('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),warn:SV('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'),ok:SV('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>')};
'use strict';
/* Titanium web UI + sync */
const EXEC_URL="https://script.google.com/macros/s/AKfycbx5NzS1qisS3j2lBBljvmy_6aYUwEfBQDlArEiwpFBh8I0nouAgnrKP5BzB8teZDPQY/exec";
const KEY="tit_data_v1", META="tit_meta_v1", CFG="tit_sync_cfg_v1", THEME="tit_theme";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
let L=normalize(readJSON(KEY)), meta=readJSON(META)||{rev:0,dirty:false}, cfg=readJSON(CFG);
let V={page:"home",mvF:{q:"",type:"",acc:"",from:"",to:""},invF:{kind:"",status:""},month:thisMonth(),mcur:null,sel:new Set(),rep:null,repKind:"cash",repQ:null};
function readJSON(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } }
function writeJSON(k,v){ localStorage.setItem(k,JSON.stringify(v)); }
function save(){ try{ writeJSON(KEY,L); writeJSON(META,meta); }catch(e){ toast("تعذر الحفظ على الجهاز: المساحة ممتلئة"); } }

/* ---- link provisioning: #k=base64(url|token) ---- */
(function(){
  const m=location.hash.match(/[#&]k=([^&]+)/);
  if(m){ try{ const s=decodeURIComponent(escape(atob(decodeURIComponent(m[1])))); const [url,token]=s.split("|"); if(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)&&token){ cfg={url,token}; writeJSON(CFG,cfg); } }catch(e){} history.replaceState(null,"",location.pathname+location.search); }
})();

/* ---- toast / modal ---- */
let toastT; function toast(m){ const t=$("#toast"); t.textContent=m; t.hidden=false; document.body.classList.add("toasting"); setTimeout(()=>window.scrollBy({top:80,behavior:"smooth"}),30); clearTimeout(toastT); toastT=setTimeout(()=>{t.hidden=true;document.body.classList.remove("toasting");},2600); }
function closeModal(){ $("#modalRoot").innerHTML=""; }
function modal(title,body,buttons){
  const root=$("#modalRoot"); root.innerHTML='<div class="back"><div class="sheet"><h3>'+esc(title)+'</h3><div id="mBody">'+body+'</div><div class="err" id="mErr"></div><div class="btns" id="mBtns"></div></div></div>';
  const bt=$("#mBtns"); for(const b of buttons){ const e=document.createElement("button"); e.className="btn "+(b.cls||""); e.textContent=b.label; e.type="button"; e.onclick=async()=>{ $("#mErr").textContent=""; try{ await b.fn(); }catch(err){ $("#mErr").textContent=err.message||String(err); } }; bt.appendChild(e); }
  $(".back",root).addEventListener("mousedown",ev=>{ if(ev.target.classList.contains("back")) closeModal(); });
}
const dIn=v=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?AR(v.slice(8,10)+"/"+v.slice(5,7)+"/"+v.slice(0,4)):(v||"");
const dNorm=t=>String(t).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).trim();
function dOutSoft(t){ t=dNorm(t); if(!t) return ""; if(/^\d{4}-\d{2}-\d{2}$/.test(t)) return t; const m=t.match(/^(\d{1,2})[\/\-.\s]+(\d{1,2})[\/\-.\s]+(\d{4})$/); if(!m) return ""; const r=m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"); const d=new Date(r+"T00:00:00"); return isNaN(d)||d.getDate()!==+m[1]?"":r; }
function dOut(t){ const r=dOutSoft(t); if(!r&&dNorm(t)) throw new Error("اكتب التاريخ بهذا الشكل: يوم/شهر/سنة مثل ٢٥/١٢/٢٠٢٦"); return r; }
function fieldHtml(f){
  const id="f_"+f.k, v=f.val==null?"":f.val; let inp;
  if(f.type==="select") inp='<select id="'+id+'">'+f.opts.map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===String(v)?" selected":"")+'>'+esc(o[1])+'</option>').join("")+'</select>';
  else if(f.type==="textarea") inp='<textarea id="'+id+'">'+esc(v)+'</textarea>';
  else if(f.type==="check") return '<div class="field" id="w_'+f.k+'"><label><input type="checkbox" class="chk" id="'+id+'"'+(v?" checked":"")+'> '+esc(f.label)+'</label></div>';
  else inp='<input id="'+id+'" type="'+(f.type==="month"?"month":"text")+'" value="'+esc(f.type==="date"?dIn(v):v)+'"'+(f.type==="date"?' inputmode="numeric" dir="ltr" class="dateIn"':"")+(f.type==="date"&&!f.ph?' placeholder="يوم/شهر/سنة"':"")+''+(f.type==="money"?' inputmode="decimal"':"")+(f.list?' list="dl_'+f.k+'"':"")+(f.ph?' placeholder="'+esc(f.ph)+'"':"")+' autocomplete="off">'+(f.list?'<datalist id="dl_'+f.k+'">'+f.list.map(x=>'<option value="'+esc(x)+'">').join("")+'</datalist>':"");
  return '<div class="field" id="w_'+f.k+'"><label for="'+id+'">'+esc(f.label)+'</label>'+inp+'</div>';
}
function form({title,fields,submit,submitLabel,extra}){
  const vals=()=>{ const o={}; for(const f of fields){ const e=$("#f_"+f.k); if(e) o[f.k]=f.type==="check"?e.checked:f.type==="date"?dOut(e.value):e.value; } return o; };
  const upd=()=>{ const v=vals(); for(const f of fields){ if(f.show){ const w=$("#w_"+f.k); if(w) w.style.display=f.show(v)?"":"none"; } } };
  let html=""; let i=0; while(i<fields.length){ const f=fields[i], g=fields[i+1]; if(f.half&&g&&g.half){ html+='<div class="two">'+fieldHtml(f)+fieldHtml(g)+'</div>'; i+=2; } else { html+=fieldHtml(f); i++; } }
  const btns=[{label:submitLabel||"حفظ",fn:async()=>{ upd(); await submit(vals()); }},{label:"إلغاء",cls:"sec",fn:closeModal}].concat(extra||[]);
  modal(title,html,btns);
  $("#mBody").addEventListener("input",upd); $("#mBody").addEventListener("change",upd); upd();
  const first=$("#mBody input:not([type=checkbox]),#mBody select"); if(first&&!/Android|iPhone|iPad/i.test(navigator.userAgent)) first.focus();
}
function confirmBox(msg,okLabel,fn,cls){ modal("تأكيد",'<p style="line-height:1.8">'+esc(msg)+'</p>',[{label:okLabel||"تأكيد",cls:cls||"bad",fn:async()=>{ await fn(); closeModal(); }},{label:"إلغاء",cls:"sec",fn:closeModal}]); }

/* ---- state commit ---- */
function commit(next,msg){ L=normalize(next); L._u=Date.now(); meta.dirty=true; save(); scheduleSync(); render(); if(msg) toast(msg); }
function mutate(fn,msg){ commit(fn(L),msg); }

/* ---- sync ---- */
let syncing=false, again=false, syncT=null, lastOk=null, syncErr="", inboxMeta=null;
function setStatus(s,txt){ const b=$("#syncBtn"); b.className="sync "+s; $("#syncTxt").textContent=txt; }
function statusIdle(){ if(!cfg){ setStatus("off","غير مربوط"); return; } if(!navigator.onLine){ setStatus("off",meta.dirty?"غير متصل — بانتظار المزامنة":"غير متصل"); return; } if(meta.dirty) setStatus("busy","بانتظار المزامنة"); else setStatus("ok",lastOk?"تمت المزامنة":"متزامن"); }
function scheduleSync(){ clearTimeout(syncT); syncT=setTimeout(()=>sync(),1200); statusIdle(); }
async function remoteGet(){ const r=await fetch(cfg.url+"?token="+encodeURIComponent(cfg.token),{redirect:"follow"}); const j=await r.json(); if(!j.ok) throw new Error(j.error==="auth"?"رابط الربط غير صحيح":"خطأ من الخادم"); return j; }
async function remotePost(rev,data){ const r=await fetch(cfg.url,{method:"POST",redirect:"follow",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({token:cfg.token,baseRev:rev,data})}); const j=await r.json(); if(!j.ok&&!j.conflict) throw new Error(j.error==="auth"?"رابط الربط غير صحيح":"خطأ من الخادم"); return j; }
async function sync(){
  if(!cfg) return statusIdle();
  if(cfg.drive&&!window.__drive) return;
  if(syncing){ again=true; return; }
  if(!navigator.onLine) return statusIdle();
  syncing=true; setStatus("busy","جارٍ المزامنة...");
  try{
    for(let i=0;i<5;i++){
      const r=await remoteGet(); const rd=r.data?normalize(r.data):null;
      { const had=!!inboxMeta; inboxMeta=r.inbox||null; if(had!==!!inboxMeta) render(); }
      const merged=rd?mergeLedgers(L,rd):L;
      if(!sameLedger(merged,L)){ L=normalize(merged); save(); render(); }
      const hasContent=!!L.organization||L.accounts.length>0;
      const push=hasContent&&(!rd||!sameLedger(merged,rd));
      if(!push){ meta.rev=r.rev; meta.dirty=false; save(); break; }
      const p=await remotePost(r.rev,L);
      if(p.ok){ meta.rev=p.rev; meta.dirty=false; save(); break; }
      if(i===4) throw new Error("تعارض متكرر، سيُعاد المحاولة");
    }
    lastOk=Date.now(); syncErr=""; statusIdle(); setStatus("ok","تمت المزامنة");
  }catch(e){ syncErr=e.message||String(e); setStatus("off",/Failed to fetch|NetworkError|Load failed/i.test(syncErr)?"غير متصل — سيُزامَن لاحقًا":"خطأ مزامنة"); }
  finally{ syncing=false; if(again){ again=false; scheduleSync(); } }
}
window.addEventListener("online",()=>sync()); window.addEventListener("offline",statusIdle);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) sync(); });
setInterval(()=>{ if(!document.hidden&&!$("#modalRoot").innerHTML) sync(); },30000);
$("#syncBtn").onclick=()=>{ if(!cfg){ go("settings"); } else { toast("جارٍ المزامنة..."); sync(); } };
function privateLink(){ return location.origin+location.pathname+"#k="+encodeURIComponent(btoa(unescape(encodeURIComponent(cfg.url+"|"+cfg.token)))); }

/* ---- nav ---- */
const PAGES=[["home","الرئيسية",ICONS.home],["moves","الحركات",ICONS.moves],["monthly","الاشتراكات",ICONS.monthly],["invoices","المستحقات",ICONS.invoices],["accounts","الحسابات",ICONS.accounts],["reports","التقارير",ICONS.reports],["settings","الإعدادات",ICONS.settings]];
function go(p){ V.page=p; V.sel=new Set(); closeModal(); render(); scrollTo(0,0); }
function renderNav(){
  $("#side").innerHTML=PAGES.map(p=>'<button data-go="'+p[0]+'" class="'+(V.page===p[0]?"on":"")+'"><i>'+p[2]+'</i>'+p[1]+'</button>').join("");
  const t=[["home","الرئيسية",ICONS.home],["moves","الحركات",ICONS.moves],["monthly","الاشتراكات",ICONS.monthly],["reports","التقارير",ICONS.reports],["more","المزيد",ICONS.more]];
  $("#tabs").innerHTML=t.map(p=>'<button data-go="'+p[0]+'" class="'+((V.page===p[0]||(p[0]==="more"&&!["home","moves","monthly","reports"].includes(V.page)))?"on":"")+'"><i>'+p[2]+'</i>'+p[1]+'</button>').join("");
}
document.addEventListener("click",e=>{
  const g=e.target.closest("[data-go]"); if(g){ const p=g.dataset.go; if(p==="more"){ modal("المزيد",'<div class="btns" style="flex-direction:column">'+PAGES.filter(x=>!["home","moves","monthly","reports"].includes(x[0])).map(x=>'<button class="btn sec" data-go="'+x[0]+'">'+x[2]+" "+x[1]+'</button>').join("")+'</div>',[{label:"إغلاق",cls:"sec",fn:closeModal}]); } else go(p); return; }
  const a=e.target.closest("[data-act]"); if(a){ ACT[a.dataset.act]&&ACT[a.dataset.act](a.dataset,a,e); }
});
const ACT={};

/* ---- theme ---- */
function applyTheme(){ const l=localStorage.getItem(THEME)==="light"; document.body.classList.toggle("light",l); $('meta[name=theme-color]').content=l?"#f0eade":"#16203a"; }
$("#themeBtn").onclick=()=>{ localStorage.setItem(THEME,localStorage.getItem(THEME)==="light"?"dark":"light"); applyTheme(); };
applyTheme();

/* ---- helpers ---- */
const accOpts=(cc)=>L.accounts.filter(a=>!cc||accCur(a)===cc).map(a=>[a.id,a.name+" — "+accCur(a)]);
const uniq=(arr)=>[...new Set(arr.filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ar"));
const catList=()=>uniq(L.transactions.map(t=>t.category).concat(L.invoices.map(i=>i.category),L.subscribers.map(s=>s.category)));
const partyList=()=>uniq(L.transactions.map(t=>t.party).concat(L.invoices.map(i=>i.party)));
const curOpts=()=>CURRENCIES.map(c=>[c.code,c.name+" — "+c.code]);
const orgCur=()=>(L.organization&&L.organization.currency)||"EGP";
function usedCurrencies(){ const s=new Set(L.accounts.map(accCur)); if(!s.size) s.add(orgCur()); return [...s]; }
function sign(){ return '<div class="sign">الأب شربل سمير · محاسب الكنيسة</div>'; }
const typeIcon={income:ICONS.down,expense:ICONS.up,transfer:ICONS.swap};

/* ---- render ---- */
function render(){
  renderNav(); $("#orgName").textContent=(L.organization&&L.organization.name)||"الإدارة المالية";
  try{ const bi=document.querySelector(".brand img"); if(bi){ const lg=L.organization&&L.organization.imageBase64; bi.src=lg?("data:image/png;base64,"+lg):"logo.png"; } }catch(e){}
  const v=$("#view");
  const bn=$("#banner");
  if(!cfg){ bn.hidden=false; bn.innerHTML=ICONS.warn+" هذا الجهاز غير مربوط بالمزامنة. اضغط <b>اربط الدرايف بتاعك</b> وسجّل الدخول بحساب Google مرة واحدة لتتزامن بياناتك مع كل أجهزتك. (أو افتح رابطك الخاص القديم، أو اربط بكود.)<div class=\"btns\" style=\"margin-top:10px\"><button class=\"btn sm\" data-act=\"driveconnect\">اربط الدرايف بتاعك</button><button class=\"btn sm sec\" data-act=\"pairenter\">ربط بكود من ٦ أرقام</button></div>"; } else if(inboxMeta&&!L.organization&&!L.accounts.length){ bn.hidden=false; bn.innerHTML=ICONS.ok+" وصلت بيانات من برنامج الكمبيوتر. استيراد بيانات الكمبيوتر؟<div class=\"btns\" style=\"margin-top:10px\"><button class=\"btn sm\" data-act=\"inboximport\">استيراد بيانات الكمبيوتر</button></div>"; } else bn.hidden=true;
  if(!L.organization){ v.innerHTML=setupView(); return; }
  v.innerHTML=({home:homeView,moves:movesView,accounts:accountsView,invoices:invoicesView,monthly:monthlyView,reports:reportsView,settings:settingsView,...(window.EXTRA_VIEWS||{})}[V.page]||homeView)()+sign();
  if(V.page==="reports") bindReports();
  if(window.afterRender) afterRender();
}

/* ---- setup ---- */
function setupView(){
  return '<h1>أهلاً بك في محاسب الكنيسة</h1><div class="card"><p>ابدأ بإدخال بيانات المنشأة وأول حساب مالي، أو استورد بياناتك من برنامج الويندوز.</p><div class="btns"><button class="btn" data-act="driveconnect">اربط الدرايف بتاعك</button><button class="btn sec" data-act="setup">إعداد جديد</button><button class="btn sec" data-act="import">استيراد من برنامج الويندوز</button></div></div><div class="card"><p style="margin-top:0">هل عندك بيانات على جهاز آخر مربوط؟ اربط هذا الجهاز بكود من ٦ أرقام.</p><div class="btns"><button class="btn sec" data-act="pairenter">ربط بكود</button></div></div><div class="card mute" style="font-size:14px">إذا كانت هذه بياناتك موجودة على جهاز آخر ومربوط، افتح رابطك الخاص هنا وستظهر البيانات تلقائيًا.</div>';
}
ACT.setup=()=>form({title:"إعداد المنشأة",fields:[
  {k:"name",label:"اسم المنشأة",val:""},{k:"activity",label:"النشاط",val:""},{k:"currency",label:"العملة الافتراضية",type:"select",opts:curOpts(),val:"EGP"},
  {k:"an",label:"اسم أول حساب مالي (مثل: الخزنة)",val:"الخزنة"},{k:"at",label:"نوع الحساب",type:"select",opts:Object.entries(ACC_TYPES),val:"cash"},
  {k:"op",label:"الرصيد الافتتاحي",type:"money",val:"0"},{k:"od",label:"تاريخ الافتتاح",type:"date",val:today()}],
  submit:v=>{ const c=cur(v.currency).code; let N=emptyLedger(); N.organization={name:need(v.name,"اسم المنشأة"),activity:need(v.activity,"النشاط"),currency:c,fiscalStartMonth:1,_u:Date.now()};
    N=opSaveAccount(N,{name:v.an,type:v.at,currency:c,opening:parseMoney(v.op,c,true),openingDate:v.od}); closeModal(); commit(N,"تم الإعداد"); }});

/* ---- home ---- */
function homeViewBase(){
  const b=balances(L), cs=usedCurrencies(), m=thisMonth(), td=today();
  let h='<h1>الرئيسية</h1><div class="btns"><button class="btn" data-act="addmov" data-t="income">+ أموال واردة</button><button class="btn sec" data-act="addmov" data-t="expense">− دفع أموال</button><button class="btn sec" data-act="addmov" data-t="transfer">⇄ تحويل</button></div>';
  for(const c of cs){
    const tot=L.accounts.filter(a=>accCur(a)===c).reduce((s,a)=>s+b[a.id],0);
    const mm=L.transactions.filter(t=>!t.voided&&t.date.slice(0,7)===m&&movCur(L,t)===c);
    const inc=mm.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0), exp=mm.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
    h+='<div class="grid g3"><div class="stat"><small>إجمالي الرصيد — '+c+'</small><b class="'+(tot<0?"neg":"")+'">'+fmt(tot,c)+'</b></div><div class="stat"><small>وارد هذا الشهر</small><b class="pos">'+fmt(inc,c)+'</b></div><div class="stat"><small>مدفوع هذا الشهر</small><b class="neg">'+fmt(exp,c)+'</b></div></div><div style="height:10px"></div>';
  }
  const late=L.invoices.filter(i=>!i.voided&&invStatus(L,i,td)==="متأخر");
  const subs=L.subscribers.filter(s=>s.active&&isDue(s,m)&&!monthlyMov(L,s.id,m));
  h+='<div class="grid">'+
   '<div class="stat" data-go="invoices" style="cursor:pointer"><small>مستحقات متأخرة</small><b class="'+(late.length?"warn":"")+'">'+AR(late.length)+'</b></div>'+
   '<div class="stat" data-go="monthly" style="cursor:pointer"><small>لم يدفعوا اشتراك '+MONTHS[+m.slice(5)-1]+'</small><b>'+AR(subs.length)+'</b></div></div>';
  h+='<h2>الحسابات</h2><div class="card">'+(L.accounts.map(a=>'<div class="row" data-act="statement" data-id="'+a.id+'"><div class="dot">'+({cash:ICONS.cash,bank:ICONS.bank,wallet:ICONS.wallet}[a.type])+'</div><div class="main"><b>'+esc(a.name)+'</b><small>'+esc(ACC_TYPES[a.type])+(a.department?" · "+esc(a.department):"")+'</small></div><div class="amt '+(b[a.id]<0?"neg":"")+'">'+money(b[a.id],accCur(a))+'</div></div>').join("")||'<div class="empty">لا توجد حسابات</div>')+'</div>';
  h+='<h2>آخر الحركات</h2><div class="card">'+movRows(L.transactions.filter(t=>!t.voided).sort(cmpMov).slice(0,8))+'</div>';
  return h;
}
function cmpMov(a,b){ return a.date!==b.date?(a.date<b.date?1:-1):((b.createdAt||"")<(a.createdAt||"")?-1:1); }
function movRows(list){
  if(!list.length) return '<div class="empty">لا توجد حركات</div>';
  const cards=list.map(t=>{ const c=movCur(L,t), an=(accOf(L,t.accountId)||{}).name||"", bn=(accOf(L,t.toAccountId)||{}).name||"";
    return '<div class="row'+(t.voided?" void":"")+'" data-act="movmenu" data-id="'+t.id+'"><div class="dot">'+typeIcon[t.type]+'</div><div class="main"><b>'+esc(t.type==="transfer"?an+" ← "+bn:t.party)+'</b><small>'+esc(t.category)+" · "+dshow(t.date)+(t.voided?" · ملغاة":"")+(t.subscriptionId?" · اشتراك":"")+(t.invoiceId?" · سداد":"")+'</small></div><div class="amt '+(t.type==="income"?"pos":t.type==="expense"?"neg":"")+'">'+(t.type==="income"?"+":t.type==="expense"?"−":"")+fmt(t.amount,c)+' <small class="mute">'+curLabel(c)+'</small></div></div>'; }).join("");
  const rows=list.map(t=>{ const c=movCur(L,t), an=(accOf(L,t.accountId)||{}).name||"", bn=(accOf(L,t.toAccountId)||{}).name||"";
    const cls=t.type==="income"?"pos":t.type==="expense"?"neg":"";
    return '<tr class="'+(t.voided?"void":"")+'" data-act="movmenu" data-id="'+t.id+'"><td>'+dshow(t.date)+'</td><td>'+esc(t.type==="transfer"?an+" ← "+bn:(t.party||"—"))+'</td><td>'+esc(t.category||"—")+(t.voided?' <span class="chip no">ملغاة</span>':"")+(t.subscriptionId?' <span class="chip">اشتراك</span>':"")+(t.invoiceId?' <span class="chip">سداد</span>':"")+'</td><td>'+esc(an||"—")+'</td><td class="n '+cls+'">'+(t.type==="income"?"+":t.type==="expense"?"−":"")+fmt(t.amount,c)+' '+curLabel(c)+'</td></tr>'; }).join("");
  return '<div class="mcards">'+cards+'</div><div class="mtbl tbl"><table><thead><tr><th>التاريخ</th><th>الطرف</th><th>البند</th><th>الحساب</th><th class="n">المبلغ</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}
ACT.statement=d=>{ V.page="reports"; V.repKind="cash"; V.repQ={from:"2000-01-01",to:today(),accountId:d.id,grouping:"detail"}; V.rep=null; render(); scrollTo(0,0); setTimeout(()=>{ const b=$("#repRun"); if(b) b.click(); },30); };

/* ---- movements ---- */
function movesView(){
  const F=V.mvF; let list=L.transactions.slice().sort(cmpMov);
  const q=F.q.trim().toLowerCase();
  list=list.filter(t=>(!F.type||t.type===F.type)&&(!F.acc||t.accountId===F.acc||t.toAccountId===F.acc)&&(!F.from||t.date>=F.from)&&(!F.to||t.date<=F.to)&&(!q||((t.party||"")+" "+t.category+" "+(t.note||"")).toLowerCase().includes(q)));
  const shown=list.slice(0,200);
  return '<h1>الحركات المالية</h1><div class="btns"><button class="btn" data-act="addmov" data-t="income">+ أموال واردة</button><button class="btn sec" data-act="addmov" data-t="expense">− دفع أموال</button><button class="btn sec" data-act="addmov" data-t="transfer">⇄ تحويل</button></div>'+
  '<div class="bar"><input id="mvq" placeholder="بحث بالاسم أو البند" value="'+esc(F.q)+'"><select id="mvt"><option value="">كل الأنواع</option>'+Object.entries(TYPE_NAME).map(([k,n])=>'<option value="'+k+'"'+(F.type===k?" selected":"")+'>'+n+'</option>').join("")+'</select><select id="mva"><option value="">كل الحسابات</option>'+accOpts().map(o=>'<option value="'+o[0]+'"'+(F.acc===o[0]?" selected":"")+'>'+esc(o[1])+'</option>').join("")+'</select></div>'+
  '<div class="bar"><input id="mvf" class="dateIn" dir="ltr" inputmode="numeric" placeholder="من: يوم/شهر/سنة" value="'+dIn(F.from)+'"><input id="mvto" class="dateIn" dir="ltr" inputmode="numeric" placeholder="إلى: يوم/شهر/سنة" value="'+dIn(F.to)+'"></div>'+
  '<div class="card">'+movRows(shown)+(list.length>shown.length?'<div class="empty">يظهر أحدث ٢٠٠ حركة من '+AR(list.length)+' — استخدم البحث أو التقارير</div>':"")+'</div>';
}
document.addEventListener("input",e=>{ const id=e.target.id; const F=V.mvF; if(id==="mvq"){ F.q=e.target.value; refreshMoves(); } });
document.addEventListener("change",e=>{ const id=e.target.id, F=V.mvF; if(id==="mvt"){F.type=e.target.value;render();} if(id==="mva"){F.acc=e.target.value;render();} if(id==="mvf"){F.from=dOutSoft(e.target.value);render();} if(id==="mvto"){F.to=dOutSoft(e.target.value);render();} });
function refreshMoves(){ const pos=$("#mvq").selectionStart; render(); const q=$("#mvq"); q.focus(); q.setSelectionRange(pos,pos); }
ACT.addmov=d=>movForm({type:d.t});
var homeView=function(){ return homeViewBase(); };
function movForm(t){ if(window.featMovForm) return featMovForm(t); return movFormBase(t); }
function movFormBase(t){
  const edit=!!t.id, isT=()=>false;
  const accs=accOpts(); if(!accs.length) return toast("أضف حسابًا ماليًا أولًا");
  form({title:(edit?"تعديل ":"")+TYPE_NAME[t.type],fields:[
    {k:"type",label:"نوع الحركة",type:"select",opts:Object.entries(TYPE_NAME),val:t.type},
    {k:"date",label:"التاريخ",type:"date",val:t.date||today(),half:true},
    {k:"amount",label:"المبلغ",type:"money",val:t.amount!=null?money2input(t.amount,movCur(L,t)):"",ph:"0.00",half:true},
    {k:"accountId",label:"الحساب المالي",type:"select",opts:accs,val:t.accountId||(V.mvF.acc||accs[0][0])},
    {k:"toAccountId",label:"إلى الحساب",type:"select",opts:accs,val:t.toAccountId||(accs[1]?accs[1][0]:accs[0][0]),show:v=>v.type==="transfer"},
    {k:"party",label:"الطرف (الاسم)",val:t.party||"",list:partyList(),show:v=>v.type!=="transfer"},
    {k:"category",label:"البند",val:t.category||"",list:catList()},
    {k:"method",label:"طريقة الدفع",type:"select",opts:METHODS.map(m=>[m,m]),val:t.method||"كاش"},
    {k:"note",label:"التفاصيل (اختياري)",type:"textarea",val:t.note||""}],
    submit:v=>{ const a=accOf(L,v.accountId); const c=accCur(a); const nl=opSaveMovement(L,{id:t.id,type:v.type,date:v.date,accountId:v.accountId,toAccountId:v.toAccountId,amount:parseMoney(v.amount,c),category:v.category,party:v.party,method:v.method,note:v.note}); closeModal(); commit(nl,edit?"تم تعديل الحركة":"تم حفظ الحركة"); }});
}
ACT.movmenu=d=>{
  const t=L.transactions.find(x=>x.id===d.id); if(!t) return; const c=movCur(L,t);
  const info='<div class="card" style="box-shadow:none"><b>'+TYPE_NAME[t.type]+" — "+money(t.amount,c)+'</b><br><span class="mute">'+dshow(t.date)+" · "+esc((accOf(L,t.accountId)||{}).name||"")+(t.type==="transfer"?" ← "+esc((accOf(L,t.toAccountId)||{}).name||""):" · "+esc(t.party))+"<br>"+esc(t.category)+" · "+esc(t.method)+(t.note?"<br>"+esc(t.note):"")+(t.voided?"<br><b class='neg'>ملغاة</b>":"")+'</span></div>';
  const b=[]; if(!t.voided){ b.push({label:"تعديل",fn:()=>{ closeModal(); movForm(t); }}); b.push({label:"إلغاء الحركة",cls:"bad",fn:()=>{ confirmBox("إلغاء هذه الحركة؟ سيعاد حساب الرصيد وتبقى في السجل كملغاة.","إلغاء الحركة",()=>commit(opVoidMovement(L,t.id),"تم إلغاء الحركة")); }}); }
  if(window.featMovMenu) featMovMenu(t,b); b.push({label:"إغلاق",cls:"sec",fn:closeModal}); modal("تفاصيل الحركة",info,b);
};

/* ---- accounts ---- */
function accountsView(){
  const b=balances(L);
  return '<h1>الحسابات المالية</h1><div class="btns"><button class="btn" data-act="addacc">+ إضافة حساب مالي</button></div><div class="card">'+(L.accounts.map(a=>'<div class="row" data-act="accmenu" data-id="'+a.id+'"><div class="dot">'+({cash:ICONS.cash,bank:ICONS.bank,wallet:ICONS.wallet}[a.type])+'</div><div class="main"><b>'+esc(a.name)+'</b><small>'+esc(ACC_TYPES[a.type])+(a.department?" · "+esc(a.department):"")+" · افتتاح "+dshow(a.openingDate)+'</small></div><div class="amt '+(b[a.id]<0?"neg":"")+'">'+money(b[a.id],accCur(a))+'</div></div>').join("")||'<div class="empty">لا توجد حسابات</div>')+'</div>';
}
ACT.addacc=()=>accForm({});
function accForm(a){
  const edit=!!a.id, hasMov=edit&&L.transactions.some(t=>t.accountId===a.id||t.toAccountId===a.id);
  form({title:edit?"تعديل الحساب":"إضافة حساب مالي",fields:[
    {k:"name",label:"اسم الحساب",val:a.name||""},{k:"type",label:"النوع",type:"select",opts:Object.entries(ACC_TYPES),val:a.type||"cash",half:true},
    {k:"currency",label:"العملة",type:"select",opts:curOpts(),val:a.currency||orgCur(),half:true},
    {k:"department",label:"القسم (اختياري)",val:a.department||""},
    {k:"opening",label:"الرصيد الافتتاحي",type:"money",val:edit?money2input(a.opening,a.currency):"0",half:true},{k:"openingDate",label:"تاريخ الافتتاح",type:"date",val:a.openingDate||today(),half:true}],
    submit:v=>{ const c=cur(v.currency).code; const nl=opSaveAccount(L,{id:a.id,name:v.name,type:v.type,currency:c,department:v.department,opening:parseMoney(v.opening,c,true),openingDate:v.openingDate}); closeModal(); commit(nl,"تم حفظ الحساب"); }});
  if(hasMov) $("#f_currency").disabled=true;
}
ACT.accmenu=d=>{ const a=accOf(L,d.id); const n=L.transactions.filter(t=>t.accountId===a.id||t.toAccountId===a.id).length;
  modal(a.name,'<p class="mute">'+AR(n)+' حركة على هذا الحساب</p>',[{label:"تعديل",fn:()=>{closeModal();accForm(a);}},{label:"كشف حساب",cls:"sec",fn:()=>{closeModal();ACT.statement({id:a.id});}},{label:"حذف الحساب",cls:"bad",fn:()=>{ confirmBox(n?"سيُحذف الحساب و"+AR(n)+" حركة مرتبطة به نهائيًا. هل أنت متأكد؟ (يُنصح بتصدير نسخة احتياطية أولًا)":"حذف الحساب؟","حذف نهائي",()=>commit(opDeleteAccount(L,a.id,n>0),"تم حذف الحساب")); }},{label:"إغلاق",cls:"sec",fn:closeModal}]); };

/* ---- invoices ---- */
function invoicesView(){
  const F=V.invF, td=today(); let list=L.invoices.filter(i=>!i.voided&&(!F.kind||i.kind===F.kind)&&(!F.status||invStatus(L,i,td)===F.status)).sort((a,b)=>a.dueDate<b.dueDate?-1:1);
  const by={}; for(const i of L.invoices.filter(i=>!i.voided)){ const c=cur(i.currency).code; by[c]=by[c]||{r:0,p:0}; by[c][i.kind==="receivable"?"r":"p"]+=remaining(L,i); }
  return '<h1>الفواتير والمستحقات</h1><div class="btns"><button class="btn" data-act="addinv" data-k="receivable">+ مستحق للمنشأة</button><button class="btn sec" data-act="addinv" data-k="payable">+ مستحق على المنشأة</button></div>'+
  '<div class="sum">'+Object.keys(by).map(c=>'<span>للمنشأة: '+money(by[c].r,c)+'</span><span>على المنشأة: '+money(by[c].p,c)+'</span>').join("")+'</div>'+
  '<div class="bar"><select id="ivk"><option value="">الكل</option><option value="receivable"'+(F.kind==="receivable"?" selected":"")+'>للمنشأة</option><option value="payable"'+(F.kind==="payable"?" selected":"")+'>على المنشأة</option></select><select id="ivs"><option value="">كل الحالات</option>'+["غير مسدد","مسدد جزئيًا","متأخر","مسدد"].map(s=>'<option'+(F.status===s?" selected":"")+'>'+s+'</option>').join("")+'</select></div>'+
  '<div class="card">'+(list.map(i=>{ const c=cur(i.currency).code,st=invStatus(L,i,td); return '<div class="row" data-act="invmenu" data-id="'+i.id+'"><div class="dot">'+(i.kind==="receivable"?ICONS.down:ICONS.up)+'</div><div class="main"><b>'+esc(i.party)+" — "+esc(i.title)+'</b><small>'+esc(i.number)+" · استحقاق "+dshow(i.dueDate)+" · متبقي "+money(remaining(L,i),c)+'</small></div><div><span class="chip '+(st==="مسدد"?"ok":st==="متأخر"?"no":"wa")+'">'+st+'</span><div class="amt" style="text-align:left;margin-top:3px">'+money(i.amount,c)+'</div></div></div>'; }).join("")||'<div class="empty">لا توجد مستحقات</div>')+'</div>';
}
document.addEventListener("change",e=>{ if(e.target.id==="ivk"){V.invF.kind=e.target.value;render();} if(e.target.id==="ivs"){V.invF.status=e.target.value;render();} });
ACT.addinv=d=>invForm({kind:d.k});
function invForm(i){
  const edit=!!i.id;
  form({title:edit?"تعديل المستحق":(i.kind==="receivable"?"مستحق للمنشأة":"مستحق على المنشأة"),fields:[
    {k:"kind",label:"النوع",type:"select",opts:[["receivable","للمنشأة (نحصّله)"],["payable","على المنشأة (ندفعه)"]],val:i.kind},
    {k:"party",label:"الطرف",val:i.party||"",list:partyList()},{k:"title",label:"وصف المستحق",val:i.title||""},
    {k:"amount",label:"القيمة",type:"money",val:edit?money2input(i.amount,i.currency):"",half:true},{k:"currency",label:"العملة",type:"select",opts:curOpts(),val:i.currency||orgCur(),half:true},
    {k:"issueDate",label:"تاريخ التسجيل",type:"date",val:i.issueDate||today(),half:true},{k:"dueDate",label:"تاريخ الاستحقاق",type:"date",val:i.dueDate||today(),half:true},
    {k:"category",label:"البند",val:i.category||"",list:catList()},{k:"number",label:"رقم الفاتورة (اتركه فارغًا للترقيم التلقائي)",val:i.number||""},{k:"note",label:"ملاحظات",type:"textarea",val:i.note||""}],
    submit:v=>{ const c=cur(v.currency).code; const nl=opSaveInvoice(L,{id:i.id,kind:v.kind,party:v.party,title:v.title,amount:parseMoney(v.amount,c),currency:c,issueDate:v.issueDate,dueDate:v.dueDate,category:v.category,number:v.number,note:v.note}); closeModal(); commit(nl,"تم حفظ المستحق"); }});
  if(edit) $("#f_currency").disabled=true;
}
ACT.invmenu=d=>{ const i=L.invoices.find(x=>x.id===d.id), c=cur(i.currency).code, rem=remaining(L,i);
  const pays=L.transactions.filter(t=>!t.voided&&t.invoiceId===i.id).sort(cmpMov);
  const info='<div class="card" style="box-shadow:none"><b>'+esc(i.number)+" — "+esc(i.party)+'</b><br><span class="mute">'+esc(i.title)+"<br>القيمة "+money(i.amount,c)+" · المسدد "+money(i.amount-rem,c)+" · المتبقي "+money(rem,c)+"<br>"+dshow(i.issueDate)+" ← "+dshow(i.dueDate)+(i.note?"<br>"+esc(i.note):"")+'</span></div>'+(pays.length?'<div class="card" style="box-shadow:none">'+pays.map(t=>'<div class="row" data-act="movmenu" data-id="'+t.id+'"><div class="main"><b>'+dshow(t.date)+'</b><small>'+esc(t.method)+'</small></div><div class="amt">'+money(t.amount,c)+'</div></div>').join("")+'</div>':"");
  const b=[]; if(rem>0) b.push({label:"تسجيل سداد",fn:()=>{closeModal();settleForm(i);}}); b.push({label:"تعديل",cls:"sec",fn:()=>{closeModal();invForm(i);}});
  b.push({label:"إلغاء المستحق",cls:"bad",fn:()=>confirmBox("إلغاء هذا المستحق؟","إلغاء",()=>commit(opVoidInvoice(L,i.id),"تم إلغاء المستحق"))}); b.push({label:"إغلاق",cls:"sec",fn:closeModal});
  modal("المستحق",info,b); };
function settleForm(i){
  const c=cur(i.currency).code, accs=accOpts(c); if(!accs.length) return toast("لا يوجد حساب بعملة "+c);
  form({title:"تسجيل سداد — "+i.number,fields:[{k:"amount",label:"المبلغ (المتبقي "+money(remaining(L,i),c)+")",type:"money",val:money2input(remaining(L,i),c),half:true},{k:"date",label:"تاريخ السداد الفعلي",type:"date",val:today(),half:true},{k:"acc",label:"الحساب المالي",type:"select",opts:accs,val:accs[0][0]},{k:"method",label:"طريقة الدفع",type:"select",opts:METHODS.map(m=>[m,m]),val:"كاش"},{k:"note",label:"ملاحظة",val:""}],
    submit:v=>{ const nl=opSettle(L,i.id,parseMoney(v.amount,c),v.date,v.acc,v.method,v.note); closeModal(); commit(nl,"تم تسجيل السداد"); }});
}

/* ---- monthly ---- */
function monthlyView(){
  const cs=[...new Set(L.subscribers.map(s=>s.currency).concat(usedCurrencies()))]; if(!V.mcur||!cs.includes(V.mcur)) V.mcur=cs[0];
  const c=V.mcur, m=V.month, subs=L.subscribers.filter(s=>s.currency===c).sort((a,b)=>a.name.localeCompare(b.name,"ar"));
  let coll=0,exp=0,np=0; const rows=subs.filter(s=>(s.active&&isDue(s,m))||monthlyMov(L,s.id,m)).map(s=>{ const mv=monthlyMov(L,s.id,m); if(s.active) exp+=s.amount; if(mv) coll+=mv.amount; else if(s.active) np++; return {s,mv}; });
  const [y,mo]=m.split("-").map(Number), isNow=m>=thisMonth();
  let h='<h1>الاشتراكات الشهرية</h1><div class="monthnav"><button class="btn sec sm" data-act="mprev">›</button><b>'+MONTHS[mo-1]+" "+AR(y)+'</b><button class="btn sec sm" data-act="mnext"'+(isNow?" disabled":"")+'>‹</button></div>';
  if(cs.length>1) h+='<div class="bar"><select id="mcur">'+cs.map(x=>'<option'+(x===c?" selected":"")+'>'+x+'</option>').join("")+'</select></div>';
  h+='<div class="grid g3"><div class="stat"><small>المحصل</small><b class="pos">'+fmt(coll,c)+'</b></div><div class="stat"><small>المتوقع من النشطين</small><b>'+fmt(exp,c)+'</b></div><div class="stat"><small>لم يدفعوا</small><b class="'+(np?"warn":"")+'">'+AR(np)+'</b></div></div>';
  h+='<div class="btns"><button class="btn" data-act="addsub">+ مشترك</button><button class="btn sec" data-act="selunpaid">تحديد غير المسددين</button><button class="btn" data-act="paysel" '+(V.sel.size?"":"disabled style='opacity:.5'")+'>تسجيل المحدد ('+AR(V.sel.size)+')</button><button class="btn sec" data-act="copyunpaid">نسخ قائمة غير المسددين</button><button class="btn sec" data-act="remindall">تذكير واتساب للمتأخرين</button></div>';
  h+='<div class="card">'+(rows.map(({s,mv})=>'<div class="row">'+(mv||!s.active?'<span style="width:24px"></span>':'<input type="checkbox" class="chk" data-act="selsub" data-id="'+s.id+'"'+(V.sel.has(s.id)?" checked":"")+'>')+'<div class="main" data-act="subpay" data-id="'+s.id+'"><b>'+esc(s.name)+(s.active?"":" (موقوف)")+'</b><small>'+esc(s.category)+" · "+money(s.amount,c)+(mv?" · دُفع "+dshow(mv.date):"")+'</small></div><span class="chip '+(mv?"ok":"no")+'" data-act="subpay" data-id="'+s.id+'">'+(mv?"مسدد":"غير مسدد")+'</span>'+(!mv&&s.active?'<button class="btn sec sm" data-act="remind" data-id="'+s.id+'" title="تذكير واتساب">'+(ICONS.wa||"تذكير")+'</button>':"")+'<button class="btn sec sm" data-act="editsub" data-id="'+s.id+'">'+ICONS.edit+'</button></div>').join("")||'<div class="empty">لا يوجد مشتركون بعد. أضف أول مشترك.</div>')+'</div>';
  return h;
}
document.addEventListener("change",e=>{ if(e.target.id==="mcur"){ V.mcur=e.target.value; V.sel=new Set(); render(); } });
ACT.mprev=()=>{ const [y,m]=V.month.split("-").map(Number); const d=new Date(y,m-2,1); V.month=d.getFullYear()+"-"+pad(d.getMonth()+1); V.sel=new Set(); render(); };
ACT.mnext=()=>{ const [y,m]=V.month.split("-").map(Number); const d=new Date(y,m,1); const n=d.getFullYear()+"-"+pad(d.getMonth()+1); if(n<=thisMonth()){ V.month=n; V.sel=new Set(); render(); } };
ACT.selsub=(d,el)=>{ if(el.checked) V.sel.add(d.id); else V.sel.delete(d.id); render(); };
ACT.selunpaid=()=>{ V.sel=new Set(L.subscribers.filter(s=>s.active&&isDue(s,V.month)&&s.currency===V.mcur&&!monthlyMov(L,s.id,V.month)).map(s=>s.id)); render(); };
ACT.copyunpaid=()=>{ const names=L.subscribers.filter(s=>s.active&&isDue(s,V.month)&&s.currency===V.mcur&&!monthlyMov(L,s.id,V.month)).map(s=>"• "+s.name+" — "+money(s.amount,s.currency)); const txt="غير المسددين لشهر "+MONTHS[+V.month.slice(5)-1]+" "+V.month.slice(0,4)+":\n"+(names.join("\n")||"لا أحد"); copyText(txt,"تم نسخ القائمة"); };
function copyText(txt,msg){ if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(()=>toast(msg),()=>fallbackCopy(txt,msg)); else fallbackCopy(txt,msg); }
function fallbackCopy(txt,msg){ const t=document.createElement("textarea"); t.value=txt; document.body.appendChild(t); t.select(); try{ document.execCommand("copy"); toast(msg); }catch(e){ toast("تعذر النسخ"); } t.remove(); }
ACT.addsub=()=>subForm({currency:V.mcur});
ACT.editsub=d=>subForm(L.subscribers.find(s=>s.id===d.id));
function subForm(s){
  const edit=!!s.id;
  form({title:edit?"تعديل مشترك":"إضافة مشترك",fields:[{k:"name",label:"الاسم",val:s.name||""},{k:"category",label:"بند الاشتراك",val:s.category||"اشتراك شهري",list:catList()},{k:"amount",label:"المبلغ الشهري",type:"money",val:edit?money2input(s.amount,s.currency):"",half:true},{k:"currency",label:"العملة",type:"select",opts:curOpts(),val:s.currency||orgCur(),half:true},{k:"period",label:"دورية الاشتراك",type:"select",opts:[["monthly","شهري"],["quarterly","ربع سنوي"],["yearly","سنوي"]],val:s.period||"monthly",half:true},{k:"startMonth",label:"أول شهر استحقاق",type:"month",val:s.startMonth||thisMonth(),half:true,show:v=>v.period!=="monthly"},{k:"phone",label:"رقم الهاتف / واتساب",val:s.phone||"",half:true},{k:"family",label:"الأسرة",val:s.family||"",half:true},{k:"notes",label:"ملاحظات",val:s.notes||""},{k:"active",label:"مشترك نشط",type:"check",val:edit?s.active:true}],
    submit:v=>{ const c=cur(v.currency).code; const nl=opSaveSubscriber(L,{id:s.id,name:v.name,category:v.category,amount:parseMoney(v.amount,c),currency:c,active:v.active,period:v.period,startMonth:v.period==="monthly"?"":v.startMonth,phone:v.phone.trim(),family:v.family.trim(),notes:v.notes.trim()}); closeModal(); commit(nl,"تم حفظ المشترك"); }});
}
ACT.subpay=d=>{
  const s=L.subscribers.find(x=>x.id===d.id), m=V.month, mv=monthlyMov(L,s.id,m), c=s.currency;
  if(mv){ modal(s.name,'<div class="card" style="box-shadow:none">دفع '+money(mv.amount,c)+" بتاريخ "+dshow(mv.date)+"<br>"+esc(mv.method)+" · "+esc((accOf(L,mv.accountId)||{}).name||"")+'</div>',[{label:"إلغاء الدفعة",cls:"bad",fn:()=>confirmBox("إلغاء دفعة "+s.name+" لهذا الشهر؟","إلغاء الدفعة",()=>commit(opVoidMovement(L,mv.id),"تم إلغاء الدفعة"))},{label:"إغلاق",cls:"sec",fn:closeModal}]); return; }
  if(!s.active) return toast("المشترك موقوف");
  payForm([s],m);
};
ACT.paysel=()=>{ if(!V.sel.size) return; payForm(L.subscribers.filter(s=>V.sel.has(s.id)),V.month); };
function payForm(list,m){
  const c=list[0].currency, accs=accOpts(c); if(!accs.length) return toast("لا يوجد حساب تحصيل بعملة "+c);
  const single=list.length===1;
  form({title:single?"تسجيل دفع — "+list[0].name:"تسجيل دفع "+AR(list.length)+" مشتركين",fields:[
    ...(single?[{k:"amount",label:"المبلغ",type:"money",val:money2input(list[0].amount,c)}]:[]),
    {k:"acc",label:"حساب التحصيل",type:"select",opts:accs,val:accs[0][0]},{k:"date",label:"تاريخ التحصيل الفعلي",type:"date",val:today(),half:true},{k:"method",label:"طريقة الدفع",type:"select",opts:METHODS.map(x=>[x,x]),val:"كاش",half:true},{k:"note",label:"ملاحظات",val:""}],
    submit:v=>{ const rows=list.map(s=>({id:s.id,amount:single?parseMoney(v.amount,c):s.amount,method:v.method,note:v.note})); const nl=opMonthlyPay(L,rows,m,v.date,v.acc); V.sel=new Set(); closeModal(); commit(nl,"تم تسجيل الدفعات"); }, submitLabel:"تسجيل"});
}

/* ---- reports ---- */
function reportsView(){
  const K=V.repKind, q=V.repQ||defaultQ(K);
  const kinds=[["cash","حركة الأموال"],["bal","أرصدة الحسابات"],["inv","المستحقات"],["mon","اشتراكات شهر"],["year","اشتراكات سنة"]].concat(window.EXTRA_KINDS||[]);
  let h='<h1>التقارير</h1><div class="btns">'+kinds.map(k=>'<button class="btn '+(K===k[0]?"":"sec")+' sm" data-act="repkind" data-k="'+k[0]+'">'+k[1]+'</button>').join("")+'</div><div class="card"><div class="two">';
  const sel=(id,opts,val,label)=>'<div class="field"><label>'+label+'</label><select id="'+id+'">'+opts.map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===String(val)?" selected":"")+'>'+esc(o[1])+'</option>').join("")+'</select></div>';
  const inp=(id,type,val,label,list)=>'<div class="field"><label>'+label+'</label><input id="'+id+'" type="'+type+'" value="'+esc(val||"")+'"'+(list?' list="dl_'+id+'"':"")+'>'+(list?'<datalist id="dl_'+id+'">'+list.map(x=>'<option value="'+esc(x)+'">').join("")+'</datalist>':"")+'</div>';
  if(K==="cash") h+=inp("rq_from","date",q.from,"من تاريخ")+inp("rq_to","date",q.to,"إلى تاريخ")+sel("rq_acc",[["","جميع الحسابات"]].concat(accOpts()),q.accountId,"الحساب")+sel("rq_cur",curOpts().filter(o=>usedCurrencies().includes(o[0])),q.currency||orgCur(),"العملة (عند جميع الحسابات)")+sel("rq_type",[["","الكل"]].concat(Object.entries(TYPE_NAME)),q.type,"نوع الحركة")+sel("rq_grp",[["detail","تفصيلي"],["day","يومي"],["week","أسبوعي"],["month","شهري"]],q.grouping||"detail","التجميع")+inp("rq_cat","text",q.category,"البند",catList())+inp("rq_party","text",q.party,"الطرف",partyList());
  if(K==="bal") h+=inp("rq_to","date",q.to,"حتى تاريخ");
  if(K==="inv") h+=sel("rq_kind",[["","الكل"],["receivable","للمنشأة"],["payable","على المنشأة"]],q.kind,"النوع")+sel("rq_status",[["","كل الحالات"]].concat(["غير مسدد","مسدد جزئيًا","متأخر","مسدد"].map(x=>[x,x])),q.status,"الحالة");
  if(K==="mon") h+=inp("rq_month","month",q.month,"الشهر")+sel("rq_cur",curOpts().filter(o=>usedCurrencies().includes(o[0])||L.subscribers.some(s=>s.currency===o[0])),q.currency||orgCur(),"العملة");
  if(K==="year") h+=inp("rq_year","number",q.year,"السنة")+sel("rq_cur",curOpts().filter(o=>usedCurrencies().includes(o[0])||L.subscribers.some(s=>s.currency===o[0])),q.currency||orgCur(),"العملة");
  if(window.extraRepForm) h+=extraRepForm(K,q,inp,sel);
  h+='</div><div class="btns"><button class="btn" id="repRun">عرض التقرير</button></div><div class="err" id="repErr"></div></div><div id="repOut">'+(V.rep?repHtml(V.rep):"")+'</div>';
  return h;
}
function defaultQ(K){ const t=today(); return (window.EXTRA_Q&&EXTRA_Q(K))||({cash:{from:t.slice(0,8)+"01",to:t,grouping:"detail"},bal:{to:t},inv:{},mon:{month:thisMonth()},year:{year:t.slice(0,4)}})[K]; }
ACT.repkind=d=>{ V.repKind=d.k; V.repQ=null; V.rep=null; render(); };
function bindReports(){ const b=$("#repRun"); if(!b) return; b.onclick=()=>{ const g=id=>{const e=$("#"+id);return e?e.value:"";}; const K=V.repKind; try{
  let R,q;
  if(K==="cash"){ q={from:g("rq_from"),to:g("rq_to"),accountId:g("rq_acc"),currency:g("rq_cur"),type:g("rq_type"),grouping:g("rq_grp"),category:g("rq_cat").trim(),party:g("rq_party").trim()}; R=repCash(L,q); }
  if(K==="bal"){ q={to:g("rq_to")}; R=repBalances(L,chkDate(q.to)); }
  if(K==="inv"){ q={kind:g("rq_kind"),status:g("rq_status")}; R=repInvoices(L,q); }
  if(K==="mon"){ q={month:g("rq_month"),currency:g("rq_cur")}; if(!q.month) throw new Error("اختر الشهر"); R=repMonthly(L,q.month,q.currency); }
  if(K==="year"){ q={year:g("rq_year"),currency:g("rq_cur")}; if(!/^\d{4}$/.test(q.year)) throw new Error("اكتب السنة"); R=repMonthlyYear(L,q.year,q.currency); }
  if(window.extraRepRun&&!R){ const x=extraRepRun(K,g); if(x){ R=x.R; q=x.q; } }
  V.repQ=q; V.rep=R; $("#repErr").textContent=""; $("#repOut").innerHTML=repHtml(R);
 }catch(e){ $("#repErr").textContent=e.message; } }; }
function cellText(v,col,R){ if(typeof v==="number"){ return col[1]===2?AR(v):fmtNum(v,R.digits===undefined?2:R.digits); } return esc(v==null?"":(/^\d{4}-\d{2}-\d{2}$/.test(v)?dshow(v):v)); }
function tableHtml(R){
  const tot=R.cols.map((c,i)=>c[1]===1?R.rows.reduce((s,r)=>s+(typeof r[i]==="number"?r[i]:0),0):null);
  const showTot=R.title.indexOf("حركة الأموال")>=0&&R.cols.length===9;
  return '<table><thead><tr>'+R.cols.map(c=>'<th class="'+(c[1]?"n":"")+'">'+esc(c[0])+'</th>').join("")+'</tr></thead><tbody>'+(R.rows.map(r=>'<tr>'+r.map((v,i)=>'<td class="'+(R.cols[i][1]?"n":"")+'">'+cellText(v,R.cols[i],R)+'</td>').join("")+'</tr>').join("")||'<tr><td colspan="'+R.cols.length+'" class="empty">لا توجد بيانات</td></tr>')+'</tbody>'+(showTot?'<tfoot><tr>'+R.cols.map((c,i)=>'<td class="'+(c[1]?"n":"")+'">'+(i===0?"الإجمالي":c[1]===1?fmtNum(tot[i],R.digits):"")+'</td>').join("")+'</tr></tfoot>':"")+'</table>';
}
function repHtml(R){ return '<div class="card"><h2 style="margin-top:0">'+esc(R.title)+'</h2><div class="mute" style="font-size:13.5px">'+R.sub.map(esc).join("<br>")+'</div><div class="sum">'+R.summary.map(s=>'<span>'+esc(s)+'</span>').join("")+'</div><div class="btns"><button class="btn sm" data-act="repxlsx">تصدير Excel</button><button class="btn sec sm" data-act="repcsv">تصدير CSV</button><button class="btn sec sm" data-act="repprint">PDF / طباعة</button><button class="btn sec sm" data-act="repwa">مشاركة واتساب</button></div></div>'+(R.chart&&window.chartHtml?chartHtml(R):"")+'<div class="tbl">'+tableHtml(R)+'</div>'; }
function download(name,bytes,type){ const b=new Blob([bytes],{type}); const a=document.createElement("a"); a.href=URL.createObjectURL(b); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500); }
const XLSX_T="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
ACT.repxlsx=()=>{ if(!V.rep) return; download("محاسب-الكنيسة-"+V.rep.title.replace(/[\\\/:*?"<>|\s]+/g,"-")+"-"+today()+".xlsx",xlsxBook([reportToSheet(V.rep)]),XLSX_T); toast("تم إنشاء ملف Excel"); };
function printHtml(R){
  const o=L.organization||{}; const img=o.imageBase64?"data:image/png;base64,"+o.imageBase64:"logo.png";
  const lines=[o.address,[o.phone,o.whatsapp,o.email,o.manager].filter(Boolean).join(" | "),[o.taxNumber?"الرقم الضريبي: "+o.taxNumber:"",o.registration?"السجل: "+o.registration:""].filter(Boolean).join(" | ")].filter(Boolean);
  return '<div class="hd"><img src="'+img+'"><div><h1>'+esc(o.name||"")+'</h1><div class="sub">'+lines.map(esc).join("<br>")+'</div></div></div><h1>'+esc(R.title)+'</h1><div class="sub">'+R.sub.map(esc).join(" | ")+'</div><div class="sum">'+R.summary.map(s=>'<span>'+esc(s)+'</span>').join("")+'</div>'+tableHtml(R)+'<div class="sub" style="margin-top:10px">طُبع بتاريخ '+dshow(today())+' — محاسب الكنيسة · الأب شربل سمير</div>';
}
ACT.repprint=()=>{ if(!V.rep) return; $("#printArea").innerHTML=printHtml(V.rep); setTimeout(()=>window.print(),150); };

/* ---- settings ---- */
function settingsView(){
  const o=L.organization;
  return '<h1>الإعدادات</h1>'+
  (window.driveCard?driveCard():'')+(cfg&&cfg.drive?'':'<div class="card"><h2 style="margin-top:0">المزامنة بين الأجهزة</h2>'+(cfg?'<p>'+ICONS.ok+' هذا الجهاز مربوط. بياناتك محفوظة في حساب Google الخاص بك وتتزامن تلقائيًا بين هاتفك وكمبيوترك.</p><p class="mute" style="font-size:13.5px">'+(syncErr?"آخر خطأ: "+esc(syncErr)+"<br>":"")+(lastOk?"آخر مزامنة: "+new Date(lastOk).toLocaleTimeString("ar-EG"):"")+'</p><div class="btns"><button class="btn" data-act="syncnow">مزامنة الآن</button><button class="btn" data-act="mkpair">كود ربط جهاز جديد</button><button class="btn sec" data-act="sharelink">نسخ رابطي الخاص (احتياطي)</button></div><p class="mute" style="font-size:13px">الرابط الخاص يفتح بياناتك — لا ترسله لأحد غيرك.</p>':'<p>'+ICONS.warn+' غير مربوط. افتح رابطك الخاص على هذا الجهاز مرة واحدة.</p>')+'</div>')+
  '<div class="card"><h2 style="margin-top:0">بيانات المنشأة</h2><div><b>'+esc(o.name)+'</b><br><span class="mute">'+esc(o.activity)+" · العملة "+esc(o.currency)+'</span></div><div class="btns"><button class="btn" data-act="editorg">تعديل بيانات المنشأة</button></div></div>'+
  '<div class="card"><h2 style="margin-top:0">البيانات والنسخ الاحتياطي</h2><div class="btns"><button class="btn" data-act="import">استيراد (ledger.json من ويندوز أو نسخة احتياطية)</button><button class="btn sec" data-act="exportxlsx">تصدير كل البيانات Excel</button><button class="btn sec" data-act="exportjson">نسخة احتياطية JSON</button></div><p class="mute" style="font-size:13px">تُحفظ نسخة يومية تلقائية في Google Drive الخاص بك داخل مساحة التطبيق الخاصة (آخر ٣٠ يومًا).</p></div>'+
  (window.featSettings?featSettings():'')+'<div class="card"><small class="mute">محاسب الكنيسة 2.0 (نسخة الويب) · يعمل بدون إنترنت ويزامن عند الاتصال</small></div>';
}
ACT.syncnow=()=>{ toast("جارٍ المزامنة..."); sync(); };
ACT.sharelink=()=>{ if(!cfg) return; const link=privateLink(); if(navigator.share){ navigator.share({title:"محاسب الكنيسة",text:"رابط محاسب الكنيسة الخاص",url:link}).catch(()=>copyText(link,"تم نسخ الرابط الخاص")); } else copyText(link,"تم نسخ الرابط الخاص"); };
ACT.editorg=()=>{ const o=L.organization; form({title:"بيانات المنشأة",fields:[
  {k:"name",label:"اسم المنشأة",val:o.name},{k:"activity",label:"النشاط",val:o.activity},{k:"currency",label:"العملة الافتراضية",type:"select",opts:curOpts(),val:o.currency},
  {k:"manager",label:"اسم المسؤول",val:o.manager||""},{k:"address",label:"العنوان",val:o.address||""},{k:"phone",label:"الهاتف",val:o.phone||"",half:true},{k:"whatsapp",label:"واتساب",val:o.whatsapp||"",half:true},{k:"email",label:"البريد الإلكتروني",val:o.email||""},{k:"taxNumber",label:"الرقم الضريبي",val:o.taxNumber||"",half:true},{k:"registration",label:"السجل التجاري",val:o.registration||"",half:true}],
  extra:[{label:"تغيير الشعار",cls:"sec sm",fn:()=>pickFile("image/*",logoFromFile)},{label:"صورة من الكاميرا",cls:"sec sm",fn:()=>pickCam(logoFromFile)},{label:"الشعار الافتراضي",cls:"sec sm",fn:()=>setLogo(null,"تم الرجوع للشعار الافتراضي")}],
  submit:v=>{ const nl=clone(L); Object.assign(nl.organization,{name:need(v.name,"اسم المنشأة"),activity:need(v.activity,"النشاط"),currency:cur(v.currency).code,manager:v.manager.trim(),address:v.address.trim(),phone:v.phone.trim(),whatsapp:v.whatsapp.trim(),email:v.email.trim(),taxNumber:v.taxNumber.trim(),registration:v.registration.trim(),_u:Date.now()}); closeModal(); commit(nl,"تم حفظ بيانات المنشأة"); }}); };
function pickFile(accept,fn){ const i=document.createElement("input"); i.type="file"; i.accept=accept; i.onchange=()=>{ if(i.files[0]) fn(i.files[0]).catch(e=>toast(e.message)); }; i.click(); }
function pickCam(fn){ const i=document.createElement("input"); i.type="file"; i.accept="image/*"; i.setAttribute("capture","environment"); i.onchange=()=>{ if(i.files[0]) fn(i.files[0]).catch(e=>toast(e.message)); }; i.click(); }
async function logoFromFile(f){
  try{
    if(!f) throw new Error("nofile");
    if(f.size>12*1024*1024) throw new Error("big");
    const url=await imgToPng(f);
    if(!url||url.indexOf("data:image")!==0) throw new Error("bad");
    setLogo(url,"تم تغيير الشعار");
  }catch(e){
    toast(e&&e.message==="big"?"الصورة كبيرة جدًا. اختر صورة أصغر من ١٢ ميجابايت":"تعذر قراءة الصورة. جرّب صورة JPG أو PNG أخرى");
  }
}
function setLogo(dataUrl,msg){ const nl=clone(L); if(dataUrl){ nl.organization.imageBase64=dataUrl.split(",")[1]; } else { delete nl.organization.imageBase64; } nl.organization._u=Date.now(); closeModal(); commit(nl,msg); }
function imgToPng(file){ return new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>{ const s=Math.min(1,400/Math.max(im.width,im.height)); const c=document.createElement("canvas"); c.width=Math.round(im.width*s); c.height=Math.round(im.height*s); c.getContext("2d").drawImage(im,0,0,c.width,c.height); res(c.toDataURL("image/png")); }; im.onerror=()=>rej(new Error("صورة غير صالحة")); im.src=URL.createObjectURL(file); }); }
ACT.import=()=>pickFile(".json,application/json",async f=>{
  const txt=await f.text(); let j; try{ j=JSON.parse(txt.replace(/^\uFEFF/,"")); }catch(e){ throw new Error("الملف ليس بصيغة JSON صحيحة"); }
  if(j&&j.data&&j.data.accounts&&j.data.deleted) j=j.data;
  const inc=(j.deleted&&j.accounts)?normalize(j):fromDesktop(j);
  if(!inc.accounts.length&&!inc.transactions.length) throw new Error("الملف لا يحتوي بيانات");
  const msg="سيُستورد: "+AR(inc.accounts.length)+" حساب، "+AR(inc.transactions.length)+" حركة، "+AR(inc.invoices.length)+" مستحق، "+AR(inc.subscribers.length)+" مشترك. "+(L.organization?"سيُدمج مع البيانات الحالية بدون حذف شيء.":"");
  confirmBox(msg,"استيراد",()=>{ const merged=L.organization||L.accounts.length?mergeLedgers(L,inc):inc; if(!merged.organization&&inc.organization) merged.organization=inc.organization; commit(merged,"تم الاستيراد"); },"");
});
ACT.exportxlsx=()=>{ download("محاسب-الكنيسة-بيانات-"+today()+".xlsx",xlsxBook(fullExport(L)),XLSX_T); toast("تم إنشاء الملف"); };
ACT.exportjson=()=>{ download("محاسب-الكنيسة-backup-"+today()+".json",JSON.stringify(L),"application/json"); toast("تم حفظ النسخة الاحتياطية"); };

/* ---- boot ---- */
if("serviceWorker" in navigator){ const had=!!navigator.serviceWorker.controller; navigator.serviceWorker.register("sw.js").catch(()=>{}); navigator.serviceWorker.addEventListener("controllerchange",()=>{ if(had&&!$("#modalRoot").innerHTML) location.reload(); }); }
statusIdle(); render();
if(cfg){ sync(); }
window.__tit={get L(){return L}, sync, get cfg(){return cfg}};

/* ---- one-time pairing code ---- */
ACT.mkpair=async()=>{
  if(!cfg) return toast("اربط هذا الجهاز أولًا");
  toast("جارٍ إنشاء الكود...");
  try{
    const r=await fetch(cfg.url,{method:"POST",redirect:"follow",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({token:cfg.token,action:"mkpair"})});
    const j=await r.json(); if(!j.ok||!j.code) throw new Error("تعذر إنشاء الكود");
    modal("كود ربط جهاز جديد",'<p style="line-height:1.9">افتح الرابط العام للتطبيق على الجهاز الجديد، واضغط <b>ربط بكود</b>، ثم اكتب هذا الكود:</p><div style="font-size:42px;font-weight:700;letter-spacing:8px;text-align:center;direction:ltr;margin:14px 0;color:var(--acc)">'+AR(j.code)+'</div><p class="mute" style="font-size:14px;line-height:1.8">يصلح مرة واحدة فقط ولمدة ١٠ دقائق. لا ترسله لأحد غيرك.</p>',[{label:"تم",fn:closeModal}]);
  }catch(e){ toast(e.message||"تعذر إنشاء الكود"); }
};
ACT.pairenter=()=>{
  modal("ربط بكود",'<p style="line-height:1.9">اكتب الكود المكوّن من ٦ أرقام الظاهر على جهازك المربوط (الإعدادات ثم "كود ربط جهاز جديد").</p><div class="field"><input id="pc" inputmode="numeric" maxlength="6" dir="ltr" autocomplete="one-time-code" placeholder="000000" style="text-align:center;font-size:28px;letter-spacing:8px"></div><div id="mErr2" class="err"></div>',[{label:"ربط",fn:async()=>{
    const code=String($("#pc").value).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g,"");
    if(code.length!==6) throw new Error("اكتب ٦ أرقام");
    let j; try{ const r=await fetch(EXEC_URL+"?pair="+code,{redirect:"follow"}); j=await r.json(); }catch(e){ throw new Error("تعذر الاتصال. تأكد من الإنترنت وحاول مرة أخرى"); }
    if(!j.ok||!j.token) throw new Error(j.error==="expired"?"انتهت صلاحية الكود. أنشئ كودًا جديدًا":j.error==="nocode"?"لا يوجد كود فعّال. أنشئ كودًا جديدًا من الجهاز المربوط":"الكود غير صحيح");
    cfg={url:EXEC_URL,token:j.token}; writeJSON(CFG,cfg); closeModal(); toast("تم ربط الجهاز"); render(); sync();
  }},{label:"إلغاء",cls:"sec",fn:closeModal}]);
};

/* ---- import from Windows inbox ---- */
ACT.inboximport=async()=>{
  if(!cfg) return;
  toast("جارٍ تحميل البيانات...");
  try{
    const r=await fetch(cfg.url+"?token="+encodeURIComponent(cfg.token)+"&inbox=1",{redirect:"follow"}); const j=await r.json();
    if(!j.ok||!j.inbox||!j.inbox.ledger) throw new Error("لا توجد بيانات واردة");
    const inc=fromDesktop(JSON.parse(String(j.inbox.ledger).replace(/^\uFEFF/,"")));
    if(!inc.accounts.length&&!inc.transactions.length) throw new Error("الملف لا يحتوي بيانات");
    const merged=L.organization||L.accounts.length?mergeLedgers(L,inc):inc; if(!merged.organization&&inc.organization) merged.organization=inc.organization;
    inboxMeta=null; commit(merged,"تم استيراد بيانات الكمبيوتر");
    try{ const cr=await fetch(cfg.url,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"inboxclear",token:cfg.token})}); const cj=await cr.json(); if(cj&&cj.ok) setTimeout(()=>toast("وحُذفت نسخة الدرايف بعد الاستيراد"),1400); }catch(e){}
  }catch(e){ toast(e.message||"تعذر الاستيراد"); }
};
