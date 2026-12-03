'use strict';
/* Titanium web: domain logic (mirrors Mizan/Domain.cs), sync, xlsx */
const CURRENCIES = [["EGP","جنيه مصري"],["SAR","ريال سعودي"],["AED","درهم إماراتي"],["QAR","ريال قطري"],["KWD","دينار كويتي",3],["BHD","دينار بحريني",3],["OMR","ريال عُماني",3],["JOD","دينار أردني",3],["IQD","دينار عراقي",3],["MAD","درهم مغربي"],["DZD","دينار جزائري"],["TND","دينار تونسي",3],["LYD","دينار ليبي",3],["SDG","جنيه سوداني"],["YER","ريال يمني"],["LBP","ليرة لبنانية"],["SYP","ليرة سورية"],["USD","دولار أمريكي"],["EUR","يورو"],["GBP","جنيه إسترليني"],["CAD","دولار كندي"],["AUD","دولار أسترالي"],["CHF","فرنك سويسري"],["JPY","ين ياباني",0],["CNY","يوان صيني"],["TRY","ليرة تركية"],["INR","روبية هندية"]].map(c=>({code:c[0],name:c[1],digits:c[2]===undefined?2:c[2]}));
const METHODS = ["كاش","إنستاباي","تحويل بنكي","محفظة إلكترونية","شيك","أخرى"];
const ACC_TYPES = {cash:"نقدية / خزنة",bank:"حساب بنكي",wallet:"محفظة إلكترونية"};
const TYPE_NAME = {income:"أموال واردة",expense:"أموال مدفوعة",transfer:"تحويل بين الحسابات"};
const MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const LIMIT = 100000000000000;

const cur = c => CURRENCIES.find(x=>x.code===(c||"EGP")) || (()=>{throw new Error("العملة غير مدعومة")})();
const scale = c => { const d = cur(c).digits; return d===3?1000:d===0?1:100; };
const curLabel = c => (cur(c).code==="EGP"?"ج.م":cur(c).code);
const pad = n => String(n).padStart(2,"0");
const today = () => { const d=new Date(); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()); };
const thisMonth = () => today().slice(0,7);
const uid = () => (crypto.randomUUID?crypto.randomUUID():"id-"+Date.now().toString(36)+Math.random().toString(36).slice(2,10));
const esc = s => String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const AR = s => (window.DIGITS==="en")?String(s):String(s).replace(/[0-9]/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);
const dshow = d => d ? AR(d.slice(8,10)+" / "+d.slice(5,7)+" / "+d.slice(0,4)) : "";

function fmtNum(v, digits){
  const neg = v<0; v=Math.abs(v);
  let s = v.toFixed(digits); let [i,f]=s.split(".");
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g,",");
  s = f?i+"."+f:i;
  s = (window.DIGITS==="en")?s:AR(s).replace(/,/g,"٬").replace(/\./g,"٫");
  return (neg?"−":"")+s;
}
const fmt = (cents,c) => fmtNum(cents/scale(c), Math.max(2,cur(c).digits));
const money = (cents,c) => fmt(cents,c)+" "+curLabel(c);

function parseMoney(text, c, signed){
  const digits = cur(c).digits;
  let t = String(text||"").trim().replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776).replace(/٫/g,".").replace(/[٬،\s]/g,",").replace(/−/g,"-");
  const re = new RegExp("^"+(signed?"-?":"")+"(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)"+(digits?"(?:\\.[0-9]{1,"+digits+"})?":"")+"$");
  if(!re.test(t)) throw new Error("اكتب المبلغ بشكل صحيح مثل ١٢٣٤٫٥٠ (عدد المنازل العشرية المسموح: "+digits+")");
  const n = Math.round(parseFloat(t.replace(/,/g,""))*scale(c));
  if(Math.abs(n)>LIMIT) throw new Error("المبلغ أكبر من الحد المسموح");
  return n;
}
const money2input = (cents,c) => { const d=cur(c).digits; return (cents/scale(c)).toFixed(d); };

function need(v,label,req=true,max=250){ v=(v==null?"":String(v)).trim(); if(v.length>max||(req&&!v.length)) throw new Error("راجع "+label); return v; }
function chkDate(v){ if(!/^\d{4}-\d{2}-\d{2}$/.test(v||"")||isNaN(Date.parse(v))) throw new Error("التاريخ غير صحيح"); return v; }
function chkMoney(v,zero=false,signed=false){ if(!Number.isFinite(v)||v>LIMIT||v<-LIMIT||(!signed&&v<0)||(!zero&&v===0)) throw new Error("أدخل مبلغًا صحيحًا أكبر من صفر"); return v; }

/* ---------- ledger model ---------- */
const COLS = ["accounts","transactions","invoices","subscribers","funds","budgets","pledges","campaigns","recurring","counts","people","audit"];
function emptyLedger(){ return {version:5,organization:null,accounts:[],transactions:[],invoices:[],subscribers:[],funds:[],budgets:[],pledges:[],campaigns:[],recurring:[],counts:[],people:[],audit:[],deleted:{},_u:0}; }
function normalize(L){
  L = L||emptyLedger();
  for(const k of COLS) if(!Array.isArray(L[k])) L[k]=[];
  if(!L.deleted) L.deleted={};
  if(!L.audit) L.audit=[];
  L.version=5;
  return L;
}
const stamp = r => { r._u = Date.now(); return r; };
const accOf = (L,id) => L.accounts.find(a=>a.id===id);
const accCur = a => cur(a&&a.currency).code;
const movCur = (L,t) => accCur(accOf(L,t.accountId));

function balances(L, until="9999-12-31"){
  const b={};
  for(const a of L.accounts) b[a.id] = a.openingDate>until?0:a.opening;
  for(const t of L.transactions){
    if(t.voided||t.date>until||!(t.accountId in b)) continue;
    if(t.type==="income") b[t.accountId]+=t.amount;
    else { b[t.accountId]-=t.amount; if(t.type==="transfer"&&t.toAccountId in b) b[t.toAccountId]+=t.amount; }
  }
  return b;
}
const paidOf = (L,id,until="9999-12-31") => L.transactions.filter(t=>!t.voided&&t.invoiceId===id&&t.date<=until).reduce((s,t)=>s+t.amount,0);
const remaining = (L,inv) => inv.amount-paidOf(L,inv.id);
function invStatus(L,inv,td){
  td=td||today();
  if(inv.voided) return "ملغى";
  const p=paidOf(L,inv.id,td);
  if(p>=inv.amount) return "مسدد";
  if(inv.dueDate<td) return "متأخر";
  if(p<=0) return "غير مسدد";
  return "مسدد جزئيًا";
}
const monthIdx = m => +m.slice(0,4)*12+ +m.slice(5,7);
const isDue = (s,m) => { const p=s.period||"monthly"; if(p==="monthly") return true; const st=s.startMonth||"2000-01"; const d=monthIdx(m)-monthIdx(st); return d>=0&&d%(p==="quarterly"?3:12)===0; };
const monthlyMov = (L,sid,month) => L.transactions.find(t=>!t.voided&&t.subscriptionId===sid&&t.subscriptionMonth===month);

/* ---------- operations (each mutates a clone and returns it) ---------- */
const clone = o => JSON.parse(JSON.stringify(o));

function checkAccount(a){
  cur(a.currency); need(a.name,"اسم الحساب");
  if(!ACC_TYPES[a.type]) throw new Error("اختر نوع الحساب");
  chkDate(a.openingDate); chkMoney(a.opening,true,true);
}
function opSaveAccount(old,input){
  const L=clone(old);
  if(!L.organization) throw new Error("أدخل بيانات المنشأة أولًا");
  const a={id:input.id||uid(),name:need(input.name,"اسم الحساب"),type:input.type,department:need(input.department,"القسم",false),currency:cur(input.currency||L.organization.currency).code,opening:input.opening,openingDate:input.openingDate};
  checkAccount(a);
  if(L.accounts.some(x=>x.id!==a.id&&x.name.toLowerCase()===a.name.toLowerCase())) throw new Error("يوجد حساب بنفس الاسم");
  const i=L.accounts.findIndex(x=>x.id===a.id);
  if(i>=0){
    if(accCur(L.accounts[i])!==a.currency&&L.transactions.some(t=>t.accountId===a.id||t.toAccountId===a.id)) throw new Error("لا يمكن تغيير عملة حساب عليه حركات؛ أضف حسابًا بالعملة الجديدة");
    const bad=L.transactions.find(t=>(t.accountId===a.id||t.toAccountId===a.id)&&t.date<a.openingDate);
    if(bad) throw new Error("تاريخ الافتتاح بعد حركة مسجلة على الحساب");
    L.accounts[i]=stamp(a);
  } else L.accounts.push(stamp(a));
  return L;
}
function opDeleteAccount(old,id,deleteLinked){
  const L=clone(old); const a=accOf(L,id); if(!a) throw new Error("الحساب غير موجود");
  const linked=L.transactions.filter(t=>t.accountId===id||t.toAccountId===id);
  if(!deleteLinked){ if(L.accounts.length===1) throw new Error("لا يمكن حذف آخر حساب"); if(linked.length) throw new Error("الحساب عليه حركات"); }
  const now=Date.now();
  for(const t of linked){ L.deleted[t.id]=now; }
  L.transactions=L.transactions.filter(t=>!linked.includes(t));
  L.accounts=L.accounts.filter(x=>x.id!==id); L.deleted[id]=now;
  return L;
}
function checkMovement(L,t){
  if(!TYPE_NAME[t.type]) throw new Error("نوع الحركة غير صحيح");
  chkMoney(t.amount); chkDate(t.date);
  const a=accOf(L,t.accountId); if(!a) throw new Error("اختر الحساب المالي");
  if(t.date<a.openingDate) throw new Error("تاريخ الحركة يسبق افتتاح الحساب");
  if(t.type==="transfer"){
    const b=accOf(L,t.toAccountId);
    if(!b||b.id===a.id) throw new Error("اختر حسابًا آخر للتحويل إليه");
    if(accCur(a)!==accCur(b)) throw new Error("التحويل المباشر يتطلب حسابين بنفس العملة");
    if(t.date<b.openingDate) throw new Error("تاريخ الحركة يسبق افتتاح الحساب المستلم");
  } else need(t.party,"اسم الطرف");
  need(t.category,"البند"); need(t.method,"طريقة الدفع"); need(t.note,"التفاصيل",false,2000);
}
const MOV_EXTRA=["fundId","receiptNo","pledgeId","pending","approvedBy","recurId","personId","hasPhoto","fxRate","recurMonth","campaignId","exchangeId"];
const isClosed=(L,d)=>!!(L.organization&&L.organization.closedUntil&&d<=L.organization.closedUntil);
function opSaveMovement(old,input){
  const L=clone(old);
  const t={subscriptionId:input.subscriptionId||"",subscriptionMonth:input.subscriptionMonth||"",invoiceId:input.invoiceId||"",id:input.id,type:input.type,date:input.date,accountId:input.accountId,toAccountId:input.type==="transfer"?input.toAccountId:"",amount:input.amount,category:need(input.category,"البند"),party:need(input.party,"الطرف",input.type!=="transfer"),method:need(input.method,"وسيلة الدفع"),note:need(input.note,"التفاصيل",false,2000)};
  const prev0=input.id?L.transactions.find(x=>x.id===input.id&&!x.voided):null;
  for(const k of MOV_EXTRA){ const v=input[k]!==undefined?input[k]:(prev0?prev0[k]:undefined); if(v!==undefined&&v!=="") t[k]=v; }
  let prev=null;
  if(!t.id){ t.id=uid(); t.createdAt=new Date().toISOString(); }
  else{
    prev=L.transactions.find(x=>x.id===t.id&&!x.voided); if(!prev) throw new Error("الحركة غير موجودة أو تم إلغاؤها");
    t.createdAt=prev.createdAt;
    t.subscriptionId=prev.subscriptionId||""; t.subscriptionMonth=prev.subscriptionMonth||""; t.invoiceId=prev.invoiceId||"";
  }
  if((t.invoiceId||t.subscriptionId)&&t.date>today()) throw new Error("السداد الفعلي لا يسجل بتاريخ مستقبلي");
  t.updatedAt=new Date().toISOString();
  checkMovement(L,t);
  if(isClosed(L,t.date)||(prev&&isClosed(L,prev.date))) throw new Error("هذه الفترة مقفلة (حتى "+L.organization.closedUntil+"). أعد فتحها من الإعدادات إن لزم.");
  if(t.invoiceId){ const inv=L.invoices.find(i=>i.id===t.invoiceId); if(inv){ const others=paidOf(L,inv.id)-(prev?prev.amount:0); if(others+t.amount>inv.amount) throw new Error("إجمالي السداد أكبر من قيمة المستحق"); } }
  if(prev) L.transactions[L.transactions.indexOf(prev)]=stamp(t); else L.transactions.push(stamp(t));
  return L;
}
function opVoidMovement(old,id){
  const L=clone(old); const t=L.transactions.find(x=>x.id===id&&!x.voided); if(!t) throw new Error("الحركة غير موجودة أو تم إلغاؤها");
  if(isClosed(L,t.date)) throw new Error("هذه الفترة مقفلة. أعد فتحها من الإعدادات إن لزم.");
  t.voided=true; t.updatedAt=new Date().toISOString(); stamp(t); return L;
}
function opRestoreMovement(old,id){
  const L=clone(old); const t=L.transactions.find(x=>x.id===id&&x.voided); if(!t) throw new Error("الحركة غير موجودة في السلة");
  if(isClosed(L,t.date)) throw new Error("هذه الفترة مقفلة. أعد فتحها أولًا.");
  if(t.subscriptionId&&monthlyMov(L,t.subscriptionId,t.subscriptionMonth)) throw new Error("توجد دفعة مسجلة لنفس الاشتراك في نفس الشهر");
  if(t.invoiceId){ const inv=L.invoices.find(i=>i.id===t.invoiceId); if(inv&&paidOf(L,inv.id)+t.amount>inv.amount) throw new Error("الاستعادة تتجاوز قيمة المستحق"); }
  t.voided=false; t.updatedAt=new Date().toISOString(); stamp(t); return L;
}
function opSaveInvoice(old,input){
  const L=clone(old); if(!L.organization) throw new Error("أدخل بيانات المنشأة أولًا");
  let prev=null;
  if(input.id){ prev=L.invoices.find(i=>i.id===input.id&&!i.voided); if(!prev) throw new Error("المستحق غير موجود أو ملغى");
    if(paidOf(L,prev.id)>0&&(input.kind!==prev.kind||need(input.party,"الطرف")!==prev.party)) throw new Error("لا يمكن تغيير الطرف أو نوع مستحق له دفعات"); }
  let number=need(input.number,"رقم الفاتورة",false);
  if(!number){ if(prev) number=prev.number; else { let n=L.invoices.length+1; do{ number="INV-"+String(n++).padStart(5,"0"); }while(L.invoices.some(i=>i.number.toLowerCase()===number.toLowerCase())); } }
  const code=cur(input.currency||(prev?prev.currency:L.organization.currency)).code;
  if(prev&&code!==cur(prev.currency).code) throw new Error("عملة المستحق المسجل لا تتغير");
  const now=new Date().toISOString();
  const inv={currency:code,id:prev?prev.id:uid(),kind:input.kind,number,party:need(input.party,"الطرف"),title:need(input.title,"وصف المستحق"),category:need(input.category,"البند"),note:need(input.note,"الملاحظات",false,2000),amount:chkMoney(input.amount),issueDate:chkDate(input.issueDate),dueDate:chkDate(input.dueDate),opening:!!input.opening,createdAt:prev?prev.createdAt:now,updatedAt:now,voided:false};
  if(inv.kind!=="receivable"&&inv.kind!=="payable") throw new Error("نوع المستحق غير صحيح");
  if(inv.dueDate<inv.issueDate) throw new Error("الاستحقاق يسبق تاريخ التسجيل");
  if(L.invoices.some(i=>i.id!==inv.id&&i.number.toLowerCase()===number.toLowerCase())) throw new Error("رقم الفاتورة مكرر");
  if(prev&&paidOf(L,prev.id)>inv.amount) throw new Error("القيمة أقل من المسدد بالفعل");
  if(prev) L.invoices[L.invoices.indexOf(prev)]=stamp(inv); else L.invoices.push(stamp(inv));
  return L;
}
function opSettle(old,id,amount,date,accountId,method,note){
  const inv=old.invoices.find(i=>i.id===id&&!i.voided); if(!inv) throw new Error("المستحق غير موجود");
  chkMoney(amount); chkDate(date);
  if(date>today()) throw new Error("السداد الفعلي لا يسجل بتاريخ مستقبلي");
  if(amount>remaining(old,inv)) throw new Error("المبلغ أكبر من المتبقي على المستحق");
  const a=accOf(old,accountId); if(!a) throw new Error("اختر الحساب المالي");
  if(accCur(a)!==cur(inv.currency).code) throw new Error("عملة الحساب لا تطابق عملة المستحق");
  if(date<inv.issueDate) throw new Error("تاريخ السداد يسبق تاريخ المستحق");
  return opSaveMovement(old,{type:inv.kind==="receivable"?"income":"expense",invoiceId:id,date,accountId,amount,party:inv.party,category:inv.category,method,note:"سداد "+inv.number+(note&&note.trim()?" — "+note.trim():"")});
}
function opVoidInvoice(old,id){
  const L=clone(old); const inv=L.invoices.find(i=>i.id===id&&!i.voided); if(!inv) throw new Error("المستحق غير موجود");
  if(paidOf(L,id)>0) throw new Error("ألغِ حركات السداد المرتبطة أولًا، ثم ألغِ المستحق");
  inv.voided=true; inv.updatedAt=new Date().toISOString(); stamp(inv); return L;
}
function opSaveSubscriber(old,input){
  const L=clone(old); if(!L.organization) throw new Error("أدخل بيانات المنشأة أولًا");
  let prev=input.id?L.subscribers.find(s=>s.id===input.id):null;
  if(input.id&&!prev) throw new Error("المشترك غير موجود");
  const s={id:prev?prev.id:uid(),name:need(input.name,"اسم المشترك"),currency:cur(input.currency||L.organization.currency).code,category:need(input.category,"بند الاشتراك"),amount:chkMoney(input.amount),active:input.active!==false};
  for(const k of ["phone","family","notes","period","startMonth","personId"]){ const v=input[k]!==undefined?input[k]:(prev?prev[k]:undefined); if(v!==undefined&&v!=="") s[k]=v; }
  if(prev&&prev.currency!==s.currency&&L.transactions.some(t=>t.subscriptionId===s.id)) throw new Error("عملة مشترك له دفعات لا يمكن تغييرها");
  if(L.subscribers.some(x=>x.id!==s.id&&x.currency===s.currency&&x.name.toLowerCase()===s.name.toLowerCase())) throw new Error("المشترك مسجل بالفعل بنفس الاسم والعملة");
  if(prev) L.subscribers[L.subscribers.indexOf(prev)]=stamp(s); else L.subscribers.push(stamp(s));
  return L;
}
function opMonthlyPay(old,rows,month,date,accountId){
  chkDate(date); if(date>today()) throw new Error("تاريخ التحصيل الفعلي لا يكون في المستقبل");
  if(!/^\d{4}-\d{2}$/.test(month)||month>thisMonth()) throw new Error("اختر شهرًا صحيحًا حتى الشهر الحالي");
  const a=accOf(old,accountId); if(!a) throw new Error("اختر حساب التحصيل");
  let L=old;
  for(const r of rows){
    const s=L.subscribers.find(x=>x.id===r.id); if(!s) throw new Error("مشترك غير معروف");
    if(accCur(a)!==s.currency) throw new Error("حساب التحصيل بعملة مختلفة عن عملة «"+s.name+"»");
    if(monthlyMov(L,s.id,month)) throw new Error("دفعة «"+s.name+"» مسجلة بالفعل لهذا الشهر");
    if(!METHODS.includes(r.method)) throw new Error("طريقة الدفع غير صحيحة");
    L=opSaveMovement(L,{type:"income",subscriptionId:s.id,subscriptionMonth:month,date,accountId,amount:r.amount,party:s.name,category:s.category,method:r.method,note:r.note||""});
    // opSaveMovement on a new movement drops linkage fields for new ids; patch them
    const t=L.transactions[L.transactions.length-1]; t.subscriptionId=s.id; t.subscriptionMonth=month;
  }
  return L;
}

/* ---------- merge for sync (record level, last-writer-wins, tombstones) ---------- */
function mergeLedgers(a,b){
  a=normalize(clone(a)); b=normalize(clone(b));
  const out=emptyLedger();
  const del={...a.deleted}; for(const k in b.deleted) del[k]=Math.max(del[k]||0,b.deleted[k]);
  out.deleted=del;
  for(const col of COLS){
    const m=new Map();
    for(const r of a[col]) m.set(r.id,r);
    for(const r of b[col]){ const x=m.get(r.id); if(!x||(r._u||0)>(x._u||0)) m.set(r.id,r); }
    out[col]=[...m.values()].filter(r=>!(del[r.id]&&del[r.id]>=(r._u||0)));
  }
  if(out.audit.length>3000){ out.audit.sort((x,y)=>x.at<y.at?1:-1); out.audit=out.audit.slice(0,3000); }
  const ou=(a._u||0)>=(b._u||0)?a:b;
  out.organization=(a.organization&&b.organization)?((a.organization._u||0)>=(b.organization._u||0)?a.organization:b.organization):(a.organization||b.organization);
  out._u=Math.max(a._u||0,b._u||0);
  return out;
}
const sameLedger = (a,b) => JSON.stringify(canon(a))===JSON.stringify(canon(b));
function canon(L){ L=normalize(clone(L)); for(const c of COLS) L[c].sort((x,y)=>x.id<y.id?-1:1); L.audit=[]; return L; }

/* ---------- desktop ledger.json import ---------- */
function fromDesktop(j){
  if(!j||typeof j!=="object"||!Array.isArray(j.accounts)||!Array.isArray(j.transactions)) throw new Error("هذا الملف ليس ملف بيانات محاسب الكنيسة (ledger.json)");
  const L=emptyLedger();
  L.organization=j.organization?{...j.organization,_u:1}:null;
  L.accounts=j.accounts.map(a=>({...a,_u:1}));
  L.transactions=j.transactions.map(t=>({...t,toAccountId:t.toAccountId||"",invoiceId:t.invoiceId||"",subscriptionId:t.subscriptionId||"",subscriptionMonth:t.subscriptionMonth||"",_u:Date.parse(t.updatedAt||t.createdAt||"")||1}));
  L.invoices=(j.invoices||[]).map(i=>({...i,_u:Date.parse(i.updatedAt||"")||1}));
  L.subscribers=(j.subscribers||[]).map(s=>({...s,_u:1}));
  return L;
}

/* ---------- minimal XLSX writer (zip, stored) ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zipStore(files){
  const enc=new TextEncoder(); const parts=[]; const cen=[]; let off=0;
  const u16=n=>[n&255,(n>>8)&255], u32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>>24)&255];
  for(const f of files){
    const name=enc.encode(f.name), data=typeof f.data==="string"?enc.encode(f.data):f.data, crc=crc32(data);
    const lh=new Uint8Array([0x50,0x4b,3,4,20,0,0,8,0,0,0,0,0x21,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0]);
    parts.push(lh,name,data);
    cen.push(new Uint8Array([0x50,0x4b,1,2,20,0,20,0,0,8,0,0,0,0,0x21,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(off)]),name);
    off+=lh.length+name.length+data.length;
  }
  let cl=0; for(const c of cen) cl+=c.length;
  const end=new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cl),...u32(off),0,0]);
  const all=[...parts,...cen,end]; let n=0; for(const p of all) n+=p.length;
  const out=new Uint8Array(n); let o=0; for(const p of all){out.set(p,o);o+=p.length}
  return out;
}
function colName(i){let s="";i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
const xe=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"");
/* sheet: {name, header:[...], rows:[[...]], digits:[per-col digits or null], widths?, title?} */
function xlsxBook(sheets){
  const files=[];
  files.push({name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+'</Types>'});
  files.push({name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'});
  files.push({name:"xl/workbook.xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xe(s.name.replace(/[\\\/\?\*\[\]:]/g," ").slice(0,31))+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>'});
  files.push({name:"xl/_rels/workbook.xml.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'});
  files.push({name:"xl/styles.xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="#,##0.000"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Cairo"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Cairo"/></font><font><b/><sz val="14"/><name val="Cairo"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0D8877"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"><alignment horizontal="center"/></xf><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'});
  sheets.forEach((s,i)=>{
    let rows=""; let r=1;
    if(s.title){ rows+='<row r="'+r+'"><c r="A'+r+'" t="inlineStr" s="5"><is><t>'+xe(s.title)+'</t></is></c></row>'; r++; }
    if(s.sub){ for(const line of s.sub){ rows+='<row r="'+r+'"><c r="A'+r+'" t="inlineStr"><is><t>'+xe(line)+'</t></is></c></row>'; r++; } }
    if(s.title||s.sub) r++;
    const cell=(v,ci,rr,st)=>{ const ref=colName(ci)+rr; if(v===null||v===undefined||v==="") return ""; if(typeof v==="number") return '<c r="'+ref+'" s="'+st+'"><v>'+v+'</v></c>'; return '<c r="'+ref+'" t="inlineStr"'+(st?' s="'+st+'"':"")+'><is><t xml:space="preserve">'+xe(v)+'</t></is></c>'; };
    rows+='<row r="'+r+'">'+s.header.map((h,ci)=>cell(String(h),ci,r,1)).join("")+'</row>'; r++;
    for(const row of s.rows){ rows+='<row r="'+r+'">'+row.map((v,ci)=>{ const d=s.digits&&s.digits[ci]; const st=typeof v==="number"?(d===3?3:d===0?4:d===2?2:0):0; return cell(v,ci,r,st); }).join("")+'</row>'; r++; }
    const widths=s.header.map((h,ci)=>{ let w=String(h).length; for(const row of s.rows.slice(0,200)){ const v=row[ci]; const l=v==null?0:String(v).length; if(l>w) w=l; } return Math.min(Math.max(w+3,10),50); });
    files.push({name:"xl/worksheets/sheet"+(i+1)+".xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><cols>'+widths.map((w,ci)=>'<col min="'+(ci+1)+'" max="'+(ci+1)+'" width="'+w+'" customWidth="1"/>').join("")+'</cols><sheetData>'+rows+'</sheetData></worksheet>'});
  });
  return zipStore(files);
}

/* ---------- reports (mirror FinancialReports.cs) ---------- */
function groupStart(d,g){
  const dt=new Date(d+"T00:00:00Z");
  if(g==="month") return d.slice(0,7)+"-01";
  if(g==="week"){ const dow=(dt.getUTCDay()+1)%7; dt.setUTCDate(dt.getUTCDate()-dow); return dt.toISOString().slice(0,10); } // week starts Saturday
  return d;
}
const addDays=(d,n)=>{const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
function repCash(L,q){
  chkDate(q.from); chkDate(q.to); if(q.from>q.to) throw new Error("بداية التقرير بعد نهايته");
  const code=q.accountId?accCur(accOf(L,q.accountId)):cur(q.currency||L.organization.currency).code;
  const dg=cur(code).digits, M=v=>v/scale(code);
  const bal=(date)=>{const b=balances(L,date); return q.accountId?(b[q.accountId]||0):L.accounts.filter(a=>accCur(a)===code).reduce((s,a)=>s+b[a.id],0)};
  const src=L.transactions.filter(t=>!t.voided&&t.date>=q.from&&t.date<=q.to&&movCur(L,t)===code&&(!q.accountId||t.accountId===q.accountId||t.toAccountId===q.accountId)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.createdAt||"")<(b.createdAt||"")?-1:1);
  const list=src.filter(t=>(!q.category||t.category===q.category)&&(!q.party||(t.party||"").toLowerCase().includes(q.party.toLowerCase()))&&(!q.type||t.type===q.type));
  const income=list.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0), expense=list.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  const opening=bal(addDays(q.from,-1)), closing=bal(q.to);
  const openAdded=L.accounts.filter(a=>accCur(a)===code&&(!q.accountId||a.id===q.accountId)&&a.openingDate>=q.from&&a.openingDate<=q.to).reduce((s,a)=>s+a.opening,0);
  const an=id=>(accOf(L,id)||{}).name||"";
  const R={title:"تقرير حركة الأموال",currency:code,digits:dg,
    sub:[(q.from+" إلى "+q.to),"العملة: "+cur(code).name+" ("+code+")","الحساب: "+(q.accountId?an(q.accountId):"جميع الحسابات")].concat(q.category?["البند: "+q.category]:[],q.party?["الطرف: "+q.party]:[],q.type?["نوع الحركة: "+TYPE_NAME[q.type]]:[]),
    summary:["رصيد البداية: "+money(opening,code),"الوارد: "+money(income,code),"المدفوع: "+money(expense,code),"رصيد النهاية: "+money(closing,code)].concat(openAdded?["أرصدة افتتاحية أُضيفت خلال الفترة: "+money(openAdded,code)]:[]),
    cols:[],rows:[]};
  if(q.grouping==="detail"||!q.grouping){
    R.cols=[["التاريخ"],["الحركة"],["البند"],["الطرف"],["الحساب"],["الوارد",1],["المدفوع",1],["التحويل",1],["التفاصيل"]];
    for(const t of list) R.rows.push([t.date,TYPE_NAME[t.type],t.category,t.party||"",t.type==="transfer"?an(t.accountId)+" ← "+an(t.toAccountId):an(t.accountId),t.type==="income"?M(t.amount):0,t.type==="expense"?M(t.amount):0,t.type==="transfer"?M(t.amount):0,t.note||""]);
  } else {
    R.cols=[["الفترة"],["عدد الحركات",2],["الوارد",1],["المدفوع",1],["صافي الحركة",1],["التحويلات",1],["رصيد النهاية",1]];
    const g=new Map(); for(const t of list){ const k=groupStart(t.date,q.grouping); if(!g.has(k)) g.set(k,[]); g.get(k).push(t); }
    for(const k of [...g.keys()].sort()){
      const arr=g.get(k); let end=q.grouping==="day"?k:q.grouping==="week"?addDays(k,6):addDays(k.slice(0,7)+"-01",0);
      if(q.grouping==="month"){ const d=new Date(k+"T00:00:00Z"); d.setUTCMonth(d.getUTCMonth()+1); d.setUTCDate(0); end=d.toISOString().slice(0,10); }
      if(end>q.to) end=q.to; const st=k<q.from?q.from:k;
      const inc=arr.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0), exp=arr.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0), tr=arr.filter(t=>t.type==="transfer").reduce((s,t)=>s+t.amount,0);
      R.rows.push([st===end?st:st+" — "+end,arr.length,M(inc),M(exp),M(inc-exp),M(tr),M(bal(end))]);
    }
  }
  return R;
}
function repInvoices(L,q){
  const R={title:"الفواتير والمستحقات",sub:["كشف المستحقات المسجلة","تسجيل المستحق لا يغيّر النقدية؛ السداد فقط يؤثر على الحساب المالي."],summary:[],digits:2,
    cols:[["الرقم"],["النوع"],["الطرف"],["الوصف"],["التسجيل"],["الاستحقاق"],["القيمة",1],["المسدد",1],["المتبقي",1],["الحالة"],["العملة"]],rows:[]};
  const list=L.invoices.filter(i=>!i.voided&&(!q.kind||i.kind===q.kind)&&(!q.status||invStatus(L,i)===q.status)).sort((a,b)=>a.dueDate<b.dueDate?-1:1);
  for(const i of list){ const c=cur(i.currency).code,p=paidOf(L,i.id); R.rows.push([i.number,i.kind==="receivable"?"للمنشأة":"على المنشأة",i.party,i.title,i.issueDate,i.dueDate,i.amount/scale(c),p/scale(c),(i.amount-p)/scale(c),invStatus(L,i),c]); }
  const by={}; for(const i of list){ const c=cur(i.currency).code; (by[c]=by[c]||{r:0,p:0}); by[c][i.kind==="receivable"?"r":"p"]+=remaining(L,i); }
  for(const c in by){ R.summary.push("المتبقي للمنشأة ("+c+"): "+money(by[c].r,c)); R.summary.push("المتبقي على المنشأة ("+c+"): "+money(by[c].p,c)); }
  return R;
}
function repMonthly(L,month,currency){
  const subs=L.subscribers.filter(s=>s.currency===currency).sort((a,b)=>a.name.localeCompare(b.name,"ar"));
  const R={title:"الاشتراكات الشهرية — "+MONTHS[+month.slice(5)-1]+" "+month.slice(0,4),digits:cur(currency).digits,sub:["العملة: "+cur(currency).name+" ("+currency+")"],summary:[],cols:[["الاسم"],["البند"],["المبلغ المعتاد",1],["الحالة"],["المحصل",1],["تاريخ التحصيل"],["طريقة الدفع"]],rows:[]};
  let coll=0,exp=0,np=0;
  for(const s of subs){ if(!((s.active&&isDue(s,month))||monthlyMov(L,s.id,month))) continue; const m=monthlyMov(L,s.id,month); if(s.active) exp+=s.amount; if(m){coll+=m.amount}else if(s.active)np++;
    R.rows.push([s.name,s.category,s.amount/scale(currency),m?"مسدد":(s.active?"غير مسدد":"موقوف"),m?m.amount/scale(currency):0,m?m.date:"",m?m.method:""]); }
  R.summary=["المحصل: "+money(coll,currency),"المتوقع من النشطين: "+money(exp,currency),"غير المسددين: "+AR(np)];
  return R;
}
function repMonthlyYear(L,year,currency){
  const subs=L.subscribers.filter(s=>s.currency===currency).sort((a,b)=>a.name.localeCompare(b.name,"ar"));
  const R={title:"الاشتراكات الشهرية — سنة "+year,digits:cur(currency).digits,sub:["العملة: "+cur(currency).name+" ("+currency+")"],summary:[],cols:[["الاسم"]].concat(MONTHS.map(m=>[m,1]),[["الإجمالي",1]]),rows:[]};
  const tot=Array(12).fill(0);
  for(const s of subs){ const row=[s.name]; let sum=0; for(let m=1;m<=12;m++){ const mv=monthlyMov(L,s.id,year+"-"+pad(m)); const v=mv?mv.amount:0; tot[m-1]+=v; sum+=v; row.push(v/scale(currency)); } row.push(sum/scale(currency)); R.rows.push(row); }
  R.rows.push(["الإجمالي"].concat(tot.map(v=>v/scale(currency)),[tot.reduce((a,b)=>a+b,0)/scale(currency)]));
  return R;
}
function repBalances(L,date){
  const b=balances(L,date), R={title:"أرصدة الحسابات",digits:2,sub:["حتى تاريخ "+date],summary:[],cols:[["الحساب"],["النوع"],["القسم"],["العملة"],["الرصيد",1]],rows:[]};
  const tot={};
  for(const a of L.accounts){ const c=accCur(a); tot[c]=(tot[c]||0)+b[a.id]; R.rows.push([a.name,ACC_TYPES[a.type],a.department||"",c,b[a.id]/scale(c)]); }
  for(const c in tot) R.summary.push("إجمالي "+c+": "+money(tot[c],c));
  return R;
}
function reportToSheet(R){
  const digits=R.cols.map(c=>c[1]===1?R.digits:(c[1]===2?0:null));
  // mixed-currency tables (invoices/balances) keep 2 digits
  return {name:R.title.slice(0,31),title:R.title,sub:R.sub.concat(R.summary),header:R.cols.map(c=>c[0]),rows:R.rows,digits};
}
function fullExport(L){
  const an=id=>(accOf(L,id)||{}).name||"";
  return [
    {name:"الحسابات",header:["الحساب","النوع","القسم","العملة","رصيد الافتتاح","تاريخ الافتتاح","الرصيد الحالي"],digits:[null,null,null,null,2,null,2],rows:L.accounts.map(a=>[a.name,ACC_TYPES[a.type],a.department||"",accCur(a),a.opening/scale(accCur(a)),a.openingDate,(balances(L)[a.id]||0)/scale(accCur(a))])},
    {name:"الحركات",header:["التاريخ","الحركة","الحساب","إلى حساب","الطرف","البند","المبلغ","العملة","طريقة الدفع","التفاصيل","الحالة"],digits:[null,null,null,null,null,null,2],rows:L.transactions.slice().sort((a,b)=>a.date<b.date?-1:1).map(t=>[t.date,TYPE_NAME[t.type],an(t.accountId),an(t.toAccountId),t.party||"",t.category,t.amount/scale(movCur(L,t)),movCur(L,t),t.method,t.note||"",t.voided?"ملغاة":""])},
    {name:"المستحقات",header:["الرقم","النوع","الطرف","الوصف","التسجيل","الاستحقاق","القيمة","المسدد","المتبقي","العملة","الحالة"],digits:[null,null,null,null,null,null,2,2,2],rows:L.invoices.filter(i=>!i.voided).map(i=>{const c=cur(i.currency).code,p=paidOf(L,i.id);return [i.number,i.kind==="receivable"?"للمنشأة":"على المنشأة",i.party,i.title,i.issueDate,i.dueDate,i.amount/scale(c),p/scale(c),(i.amount-p)/scale(c),c,invStatus(L,i)]})},
    {name:"المشتركون",header:["الاسم","البند","المبلغ الشهري","العملة","الحالة"],digits:[null,null,2],rows:L.subscribers.map(s=>[s.name,s.category,s.amount/scale(s.currency),s.currency,s.active?"نشط":"موقوف"])}
  ];
}
