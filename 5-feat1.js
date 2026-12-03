'use strict';
/* Titanium: feature logic (funds, budgets, receipts, pledges, recurring, reports, audit) */
const FEAT_V=1;
const orgCurF=L=>(L.organization&&L.organization.currency)||"EGP";
const fundName=(L,id)=>id?((L.funds.find(f=>f.id===id)||{}).name||"صندوق محذوف"):"عام";
const fundOptsF=L=>[["","عام"]].concat(L.funds.filter(f=>!f.closed).map(f=>[f.id,f.name]));
const liveTx=L=>L.transactions.filter(t=>!t.voided);

/* funds: income minus expense per fund (transfers do not change a fund) */
function fundBalances(L){
  const out={}; // fundId -> {cur:{inc,exp}}
  for(const t of liveTx(L)){ if(t.type==="transfer") continue; const f=t.fundId||"", c=movCur(L,t); out[f]=out[f]||{}; out[f][c]=out[f][c]||{inc:0,exp:0}; if(t.type==="income") out[f][c].inc+=t.amount; else out[f][c].exp+=t.amount; }
  return out;
}
function fundNet(L,fundId,c){ const b=(fundBalances(L)[fundId||""]||{})[c]; return b?b.inc-b.exp:0; }

/* budgets */
function budgetStatus(L,year){
  const c=orgCurF(L); const act={};
  for(const t of liveTx(L)){ if(t.type!=="expense"||t.date.slice(0,4)!==String(year)||movCur(L,t)!==c) continue; act[t.category]=(act[t.category]||0)+t.amount; }
  const rows=L.budgets.filter(b=>String(b.year)===String(year)).map(b=>{ const a=act[b.category]||0; return {id:b.id,category:b.category,budget:b.amount,actual:a,pct:b.amount?a/b.amount:0}; });
  const extra=Object.keys(act).filter(k=>!rows.some(r=>r.category===k)).map(k=>({id:"",category:k,budget:0,actual:act[k],pct:0,none:true}));
  return {currency:c,rows:rows.sort((a,b)=>b.pct-a.pct),extra};
}
function budgetAlerts(L){ const y=today().slice(0,4); return budgetStatus(L,y).rows.filter(r=>r.pct>=0.9); }

/* numbered receipts */
function receiptPrefix(t){ return t.type==="income"?"س":"ص"; }
function nextReceiptNo(L,type){ const p=type==="income"?"س":"ص"; let mx=0; for(const t of L.transactions){ if(t.receiptNo&&t.receiptNo[0]===p){ const n=parseInt(t.receiptNo.slice(2),10); if(n>mx) mx=n; } } return p+"-"+String(mx+1).padStart(4,"0"); }
function withReceipt(L,id){ const t=L.transactions.find(x=>x.id===id); if(!t||t.receiptNo||t.type==="transfer") return L; const N=clone(L); const x=N.transactions.find(y=>y.id===id); x.receiptNo=nextReceiptNo(N,x.type); stamp(x); return N; }

/* Arabic amount in words (tafqeet) */
const _ones=["","واحد","اثنان","ثلاثة","أربعة","خمسة","ستة","سبعة","ثمانية","تسعة","عشرة","أحد عشر","اثنا عشر","ثلاثة عشر","أربعة عشر","خمسة عشر","ستة عشر","سبعة عشر","ثمانية عشر","تسعة عشر"];
const _tens=["","","عشرون","ثلاثون","أربعون","خمسون","ستون","سبعون","ثمانون","تسعون"];
const _hund=["","مائة","مائتان","ثلاثمائة","أربعمائة","خمسمائة","ستمائة","سبعمائة","ثمانمائة","تسعمائة"];
function _below1000(n){ const h=Math.floor(n/100), r=n%100, p=[]; if(h) p.push(_hund[h]); if(r){ if(r<20) p.push(_ones[r]); else { const o=r%10, t=Math.floor(r/10); p.push(o?(_ones[o]+" و"+_tens[t]):_tens[t]); } } return p.join(" و"); }
function tafqeetInt(n){
  if(n===0) return "صفر";
  const parts=[]; const b=Math.floor(n/1e9), m=Math.floor(n%1e9/1e6), th=Math.floor(n%1e6/1e3), r=n%1000;
  const grp=(v,one,two,few,many)=>{ if(!v) return; if(v===1) parts.push(one); else if(v===2) parts.push(two); else if(v<=10) parts.push(_below1000(v)+" "+few); else parts.push(_below1000(v)+" "+many); };
  grp(b,"مليار","ملياران","مليارات","مليار"); grp(m,"مليون","مليونان","ملايين","مليون"); grp(th,"ألف","ألفان","آلاف","ألف"); if(r) parts.push(_below1000(r));
  return parts.join(" و");
}
function tafqeet(cents,c){
  const sc=scale(c), whole=Math.floor(Math.abs(cents)/sc), frac=Math.abs(cents)%sc;
  const names={EGP:["جنيهًا مصريًا","قرشًا"],SAR:["ريالًا سعوديًا","هللة"],AED:["درهمًا إماراتيًا","فلسًا"],USD:["دولارًا أمريكيًا","سنتًا"],EUR:["يورو","سنتًا"],KWD:["دينارًا كويتيًا","فلسًا"]};
  const nm=names[c]||[c,""];
  let s=tafqeetInt(whole)+" "+nm[0]; if(frac&&nm[1]) s+=" و"+tafqeetInt(frac)+" "+nm[1];
  return s+" فقط لا غير";
}

/* pledges & campaigns */
function pledgeInfo(L,p){ const paid=liveTx(L).filter(t=>t.pledgeId===p.id).reduce((s,t)=>s+t.amount,0); const rem=Math.max(0,p.amount-paid); return {paid,rem,done:rem===0,overdue:rem>0&&p.dueDate&&p.dueDate<today()}; }
function campaignInfo(L,c){ const raised=liveTx(L).filter(t=>t.type==="income"&&t.campaignId===c.id).reduce((s,t)=>s+t.amount,0); return {raised,pct:c.goal?Math.min(1,raised/c.goal):0}; }

/* recurring: deterministic ids so two devices never double-create */
function runRecurring(L0){
  let L=L0, changed=false; const td=today(), cm=thisMonth();
  for(const r of L0.recurring){
    if(!r.active) continue; let m=r.startMonth||cm; let guard=0;
    while(m<=cm&&guard++<60){
      const [y,mo]=m.split("-").map(Number); const last=new Date(y,mo,0).getDate(); const d=m+"-"+pad(Math.min(r.day||1,last));
      const id="rec-"+r.id+"-"+m;
      if(d<=td&&!L.transactions.some(t=>t.id===id)&&!isClosed(L,d)){
        try{
          const input={type:r.type,date:d,accountId:r.accountId,amount:r.amount,category:r.category,party:r.party,method:r.method||"كاش",note:"متكررة تلقائيًا"+(r.note?" — "+r.note:""),fundId:r.fundId||"",recurId:r.id};
          const N=opSaveMovement(L,input); const t=N.transactions[N.transactions.length-1]; t.id=id; t.recurMonth=m; L=N; changed=true;
        }catch(e){ /* skip invalid (account removed, before opening date) */ }
      }
      m=(mo===12?(y+1)+"-01":y+"-"+pad(mo+1));
    }
  }
  return changed?L:L0;
}

/* audit */
function descTx(L,t){ if(!t) return ""; return (TYPE_NAME[t.type]||"حركة")+" "+money(t.amount,movCur(L,t))+(t.party?" — "+t.party:"")+(t.category?" ("+t.category+")":""); }
function auditDiff(oldL,newL,who){
  const out=[]; const at=new Date().toISOString(); let n=0;
  const add=(action,what,ref)=>out.push({id:"au-"+Date.now().toString(36)+"-"+(n++)+"-"+Math.random().toString(36).slice(2,6),at,who,action,what,ref:ref||"",_u:Date.now()});
  const names={accounts:"حساب",invoices:"مستحق",subscribers:"مشترك",funds:"صندوق",budgets:"ميزانية",pledges:"تعهد",campaigns:"حملة",recurring:"حركة متكررة",counts:"جرد",people:"ملف شخص"};
  const tx=new Map(oldL.transactions.map(t=>[t.id,t]));
  for(const t of newL.transactions){ const o=tx.get(t.id);
    if(!o) add("إضافة",descTx(newL,t),t.id);
    else if(JSON.stringify(strip(o))!==JSON.stringify(strip(t))){ if(t.voided&&!o.voided) add("إلغاء",descTx(newL,t),t.id); else if(!t.voided&&o.voided) add("استعادة",descTx(newL,t),t.id); else if(o.receiptNo!==t.receiptNo&&!o.receiptNo) add("إصدار إيصال "+t.receiptNo,descTx(newL,t),t.id); else if(!o.pending===!t.pending||true) add(o.pending&&!t.pending?"موافقة":"تعديل",descTx(newL,t),t.id); }
  }
  for(const col in names){ const m=new Map(oldL[col].map(r=>[r.id,r])); for(const r of newL[col]){ const o=m.get(r.id); const nm=r.name||r.category||r.number||r.party||r.donor||"";
      if(!o) add("إضافة "+names[col],nm); else if(JSON.stringify(strip(o))!==JSON.stringify(strip(r))) add(r.voided&&!o.voided?"إلغاء "+names[col]:"تعديل "+names[col],nm); }
    for(const r of oldL[col]) if(!newL[col].some(x=>x.id===r.id)) add("حذف "+names[col],r.name||r.category||r.number||""); }
  const oo=oldL.organization||{}, no=newL.organization||{};
  if((oo.closedUntil||"")!==(no.closedUntil||"")) add(no.closedUntil?"إقفال الفترة":"إعادة فتح الفترة",no.closedUntil?("حتى "+no.closedUntil):("كانت مقفلة حتى "+(oo.closedUntil||"")));
  else if(JSON.stringify(strip(oo))!==JSON.stringify(strip(no))&&oldL.organization) add("تعديل بيانات المنشأة",no.name||"");
  return out;
}
function strip(o){ if(!o) return o; const c={...o}; delete c._u; delete c.updatedAt; return c; }

/* ---------- reports (same shape as lib reports: title, sub, summary, cols, rows) ---------- */
function repCategory(L,q){
  chkDate(q.from); chkDate(q.to); const code=cur(q.currency||orgCurF(L)).code, M=v=>v/scale(code); const by=q.by==="fund"?"fund":"category";
  const list=liveTx(L).filter(t=>t.type!=="transfer"&&t.date>=q.from&&t.date<=q.to&&movCur(L,t)===code&&(!q.fundId||(t.fundId||"")===(q.fundId==="_"?"":q.fundId))&&(!q.category||t.category===q.category));
  const g={}; for(const t of list){ const k=by==="fund"?fundName(L,t.fundId):t.category; g[k]=g[k]||{i:0,e:0,n:0}; if(t.type==="income") g[k].i+=t.amount; else g[k].e+=t.amount; g[k].n++; }
  const rows=Object.keys(g).sort((a,b)=>a.localeCompare(b,"ar")).map(k=>[k,g[k].n,M(g[k].i),M(g[k].e),M(g[k].i-g[k].e)]);
  const I=Object.values(g).reduce((s,x)=>s+x.i,0), E=Object.values(g).reduce((s,x)=>s+x.e,0);
  return {title:by==="fund"?"تقرير كل صندوق":"تقرير كل بند",currency:code,digits:cur(code).digits,sub:[q.from+" إلى "+q.to,"العملة: "+cur(code).name].concat(q.fundId?["الصندوق: "+(q.fundId==="_"?"عام":fundName(L,q.fundId))]:[],q.category?["البند: "+q.category]:[]),
    summary:["الوارد: "+money(I,code),"المدفوع: "+money(E,code),"الصافي: "+money(I-E,code)],cols:[[by==="fund"?"الصندوق":"البند"],["عدد الحركات",2],["الوارد",1],["المدفوع",1],["الصافي",1]],rows,total:true};
}
function repYearCmp(L,q){
  const y=+q.year, code=cur(q.currency||orgCurF(L)).code, M=v=>v/scale(code);
  const agg=yr=>{ const g={}; for(const t of liveTx(L)){ if(t.type==="transfer"||movCur(L,t)!==code||t.date.slice(0,4)!==String(yr)) continue; const k=t.type+"|"+t.category; g[k]=(g[k]||0)+t.amount; } return g; };
  const a=agg(y), b=agg(y-1); const keys=[...new Set([...Object.keys(a),...Object.keys(b)])].sort((x,z)=>x.localeCompare(z,"ar"));
  const row=k=>{ const [ty,cat]=k.split("|"); const A=a[k]||0,B=b[k]||0; return [(ty==="income"?"وارد — ":"مدفوع — ")+cat,M(B),M(A),M(A-B),B?Math.round((A-B)/B*100):null]; };
  const rows=keys.map(row);
  const sum=(g,ty)=>Object.keys(g).filter(k=>k.startsWith(ty+"|")).reduce((s,k)=>s+g[k],0);
  const Ia=sum(a,"income"),Ea=sum(a,"expense"),Ib=sum(b,"income"),Eb=sum(b,"expense");
  const R={title:"تقرير سنوي بمقارنة السنة السابقة",currency:code,digits:cur(code).digits,sub:["السنة "+y+" مقابل "+(y-1),"العملة: "+cur(code).name],
   summary:["وارد "+y+": "+money(Ia,code)+" (السابقة "+money(Ib,code)+")","مدفوع "+y+": "+money(Ea,code)+" (السابقة "+money(Eb,code)+")","الصافي "+y+": "+money(Ia-Ea,code)],
   cols:[["البند"],[String(y-1),1],[String(y),1],["الفرق",1],["نسبة التغير %",2]],rows,
   chart:[{l:"الوارد",a:M(Ib),b:M(Ia)},{l:"المدفوع",a:M(Eb),b:M(Ea)},{l:"الصافي",a:M(Ib-Eb),b:M(Ia-Ea)}],chartLabels:[String(y-1),String(y)]};
  return R;
}
function repTrial(L,q){
  chkDate(q.to); const code=cur(q.currency||orgCurF(L)).code, M=v=>v/scale(code); const rows=[]; let D=0,C=0;
  const b=balances(L,q.to); let openSum=0;
  for(const a of L.accounts){ if(accCur(a)!==code||a.openingDate>q.to) continue; const v=b[a.id]; openSum+=a.opening; rows.push([a.name+" (رصيد)",v>=0?M(v):0,v<0?M(-v):0]); if(v>=0) D+=v; else C+=-v; }
  rows.push(["رصيد أول المدة (حقوق المنشأة)",0,M(openSum)]); C+=openSum;
  const inc={},exp={}; for(const t of liveTx(L)){ if(t.type==="transfer"||t.date>q.to||movCur(L,t)!==code) continue; (t.type==="income"?inc:exp)[t.category]=((t.type==="income"?inc:exp)[t.category]||0)+t.amount; }
  for(const k of Object.keys(inc).sort()){ rows.push(["إيراد: "+k,0,M(inc[k])]); C+=inc[k]; }
  for(const k of Object.keys(exp).sort()){ rows.push(["مصروف: "+k,M(exp[k]),0]); D+=exp[k]; }
  rows.push(["الإجمالي",M(D),M(C)]);
  return {title:"ميزان المراجعة",currency:code,digits:cur(code).digits,sub:["حتى "+q.to,"العملة: "+cur(code).name],summary:["إجمالي المدين: "+money(D,code),"إجمالي الدائن: "+money(C,code),D===C?"الميزان متوازن":"فرق: "+money(D-C,code)],cols:[["البند"],["مدين",1],["دائن",1]],rows};
}
function repBalanceSheet(L,q){
  chkDate(q.to); const code=cur(q.currency||orgCurF(L)).code, M=v=>v/scale(code); const rows=[]; let assets=0,liab=0;
  const b=balances(L,q.to);
  for(const a of L.accounts){ if(accCur(a)!==code||a.openingDate>q.to) continue; rows.push(["الأصول","الحساب: "+a.name,M(b[a.id])]); assets+=b[a.id]; }
  let rec=0,pay=0; for(const i of L.invoices){ if(i.voided||i.issueDate>q.to||cur(i.currency).code!==code) continue; const r=i.amount-paidOf(L,i.id,q.to); if(r<=0) continue; if(i.kind==="receivable") rec+=r; else pay+=r; }
  if(rec){ rows.push(["الأصول","مستحقات للمنشأة",M(rec)]); assets+=rec; }
  if(pay){ rows.push(["الخصوم","مستحقات على المنشأة",M(pay)]); liab+=pay; }
  rows.push(["","إجمالي الأصول",M(assets)]); rows.push(["","إجمالي الخصوم",M(liab)]); rows.push(["","صافي الأصول",M(assets-liab)]);
  return {title:"الميزانية المبسطة",currency:code,digits:cur(code).digits,sub:["في "+q.to,"العملة: "+cur(code).name],summary:["الأصول: "+money(assets,code),"الخصوم: "+money(liab,code),"صافي الأصول: "+money(assets-liab,code)],cols:[["القسم"],["البند"],["المبلغ",1]],rows};
}
/* official monthly report (printable) */
function repOfficial(L,q){
  const month=q.month, code=cur(q.currency||orgCurF(L)).code, M=v=>v/scale(code); const from=month+"-01", to=addDays(month+"-"+pad(new Date(+month.slice(0,4),+month.slice(5,7),0).getDate()),0);
  const b0=balances(L,addDays(from,-1)), b1=balances(L,to); const accs=L.accounts.filter(a=>accCur(a)===code);
  const open=accs.reduce((s,a)=>s+(b0[a.id]||0),0), close=accs.reduce((s,a)=>s+(b1[a.id]||0),0);
  const list=liveTx(L).filter(t=>t.type!=="transfer"&&t.date>=from&&t.date<=to&&movCur(L,t)===code);
  const inc={},exp={}; for(const t of list){ const m=t.type==="income"?inc:exp; m[t.category]=(m[t.category]||0)+t.amount; }
  const I=Object.values(inc).reduce((s,x)=>s+x,0), E=Object.values(exp).reduce((s,x)=>s+x,0);
  const rows=[]; rows.push(["رصيد أول الشهر","",M(open)]);
  rows.push(["الإيرادات","",null]); for(const k of Object.keys(inc).sort()) rows.push(["","  "+k,M(inc[k])]); rows.push(["","إجمالي الإيرادات",M(I)]);
  rows.push(["المصروفات","",null]); for(const k of Object.keys(exp).sort()) rows.push(["","  "+k,M(exp[k])]); rows.push(["","إجمالي المصروفات",M(E)]);
  rows.push(["صافي الشهر","",M(I-E)]); rows.push(["رصيد آخر الشهر","",M(close)]);
  const fb=fundBalances(L); const fr=[]; for(const f of [""].concat(L.funds.map(x=>x.id))){ const v=(fb[f]||{})[code]; if(v) fr.push([fundName(L,f),M(v.inc-v.exp)]); }
  return {title:"التقرير المالي الشهري — "+MONTHS[+month.slice(5)-1]+" "+month.slice(0,4),currency:code,digits:cur(code).digits,official:true,
    sub:["الفترة: "+from+" إلى "+to,"العملة: "+cur(code).name],summary:["رصيد أول الشهر: "+money(open,code),"الإيرادات: "+money(I,code),"المصروفات: "+money(E,code),"رصيد آخر الشهر: "+money(close,code)],
    cols:[["القسم"],["البند"],["المبلغ",1]],rows,funds:fr,moves:list.length};
}
function repPledges(L){
  const rows=[]; let tot=0,paid=0; const code=orgCurF(L);
  for(const p of L.pledges){ const i=pledgeInfo(L,p); const c=cur(p.currency||code).code; rows.push([p.donor,fundName(L,p.fundId),p.amount/scale(c),i.paid/scale(c),i.rem/scale(c),i.done?"مكتمل":i.overdue?"متأخر":"جارٍ"]); if(c===code){ tot+=p.amount; paid+=i.paid; } }
  return {title:"التعهدات والنذور",currency:code,digits:cur(code).digits,sub:["حتى "+today()],summary:["إجمالي التعهدات: "+money(tot,code),"المدفوع: "+money(paid,code),"الباقي: "+money(tot-paid,code)],cols:[["المتعهد"],["الصندوق"],["المبلغ",1],["المدفوع",1],["الباقي",1],["الحالة"]],rows};
}
/* statement of one person/subscriber for a year */
function statementData(L,name,year){
  const key=name.trim().toLowerCase();
  const list=liveTx(L).filter(t=>t.type==="income"&&t.date.slice(0,4)===String(year)&&((t.party||"").trim().toLowerCase()===key||(()=>{ const s=L.subscribers.find(x=>x.id===t.subscriptionId); return s&&s.name.trim().toLowerCase()===key; })())).sort((a,b)=>a.date<b.date?-1:1);
  const byCur={}; for(const t of list){ const c=movCur(L,t); byCur[c]=(byCur[c]||0)+t.amount; }
  return {list,byCur};
}
function personTx(L,name){ const key=name.trim().toLowerCase(); return liveTx(L).filter(t=>t.type==="income"&&(t.party||"").trim().toLowerCase()===key).sort((a,b)=>a.date<b.date?1:-1); }

/* phone for wa.me: Egyptian local numbers start with 0 */
function waPhone(p){ let d=String(p||"").replace(/[٠-٩]/g,x=>x.charCodeAt(0)-1632).replace(/\D/g,""); if(!d) return ""; if(d.startsWith("00")) d=d.slice(2); else if(d.startsWith("0")) d="20"+d.slice(1); return d; }
function waLink(phone,text){ const p=waPhone(phone); return "https://wa.me/"+(p||"")+"?text="+encodeURIComponent(text); }

/* ---------- Excel / CSV import ---------- */
function parseCSV(text){
  text=text.replace(/^\uFEFF/,""); const rows=[]; let row=[],cell="",q=false; const delim=(text.split("\n")[0].split(";").length>text.split("\n")[0].split(",").length)?";":",";
  for(let i=0;i<text.length;i++){ const ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){cell+='"';i++;} else q=false; } else cell+=ch; }
    else if(ch==='"') q=true; else if(ch===delim){ row.push(cell); cell=""; } else if(ch==="\n"||ch==="\r"){ if(ch==="\r"&&text[i+1]==="\n") i++; row.push(cell); cell=""; rows.push(row); row=[]; } else cell+=ch; }
  if(cell!==""||row.length){ row.push(cell); rows.push(row); } return rows.filter(r=>r.some(x=>String(x).trim()!==""));
}
async function inflateRaw(u8){ const ds=new DecompressionStream("deflate-raw"); const w=ds.writable.getWriter(); w.write(u8); w.close(); return new Uint8Array(await new Response(ds.readable).arrayBuffer()); }
async function unzip(buf){
  const u=new Uint8Array(buf), dv=new DataView(buf); let e=u.length-22; while(e>=0&&dv.getUint32(e,true)!==0x06054b50) e--; if(e<0) throw new Error("ملف Excel غير صالح");
  const n=dv.getUint16(e+10,true); let p=dv.getUint32(e+16,true); const files={};
  for(let i=0;i<n;i++){ const meth=dv.getUint16(p+10,true), csz=dv.getUint32(p+20,true), nl=dv.getUint16(p+28,true), el=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), off=dv.getUint32(p+42,true);
    const name=new TextDecoder().decode(u.subarray(p+46,p+46+nl)); const lnl=dv.getUint16(off+26,true), lel=dv.getUint16(off+28,true); const data=u.subarray(off+30+lnl+lel,off+30+lnl+lel+csz);
    files[name]={meth,data}; p+=46+nl+el+cl; }
  return {get:async nm=>{ const f=files[nm]; if(!f) return null; const raw=f.meth===0?f.data:await inflateRaw(f.data); return new TextDecoder().decode(raw); },has:nm=>!!files[nm],names:Object.keys(files)};
}
async function parseXLSX(buf){
  const z=await unzip(buf); const ss=[]; const sst=await z.get("xl/sharedStrings.xml");
  const dec=s=>s.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,"&");
  if(sst){ for(const m of sst.matchAll(/<si>([\s\S]*?)<\/si>/g)){ let t=""; for(const x of m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)) t+=x[1]; ss.push(dec(t)); } }
  const sheetName=z.names.filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0]; const sh=await z.get(sheetName); if(!sh) throw new Error("لا توجد ورقة بيانات");
  const rows=[]; for(const rm of sh.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)){ const row=[]; for(const cm of rm[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){ const at=cm[1], body=cm[2]||""; const ref=(at.match(/r="([A-Z]+)\d+"/)||[])[1]||""; let idx=0; for(const ch of ref) idx=idx*26+(ch.charCodeAt(0)-64); idx--; const ty=(at.match(/t="(\w+)"/)||[])[1]; let v=(body.match(/<v>([\s\S]*?)<\/v>/)||[])[1]; if(ty==="inlineStr"){ v=[...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]).join(""); v=dec(v); } else if(ty==="s") v=ss[+v]; else if(v!=null) v=dec(v); while(row.length<idx) row.push(""); row[idx]=v==null?"":v; } rows.push(row); }
  return rows.filter(r=>r.some(x=>String(x).trim()!==""));
}
function excelDate(v){ v=String(v).trim(); if(/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0,10); if(/^\d+(\.\d+)?$/.test(v)&&+v>20000&&+v<80000){ const d=new Date(Date.UTC(1899,11,30)+Math.floor(+v)*86400000); return d.toISOString().slice(0,10); } const r=dOutSoft(v); return r; }
const IMP_COLS={date:["التاريخ","date"],type:["النوع","نوع الحركة","type"],amount:["المبلغ","amount","القيمة"],category:["البند","التصنيف","category"],party:["الطرف","الاسم","party","البيان"],note:["التفاصيل","ملاحظات","note"],method:["الطريقة","طريقة الدفع","method"]};
function planImport(L,rows,accountId){
  if(rows.length<2) throw new Error("الملف فارغ أو بدون صفوف بيانات");
  const head=rows[0].map(x=>String(x).trim()); const idx={}; for(const k in IMP_COLS){ idx[k]=head.findIndex(h=>IMP_COLS[k].some(n=>h.toLowerCase()===n.toLowerCase())); }
  if(idx.date<0||idx.amount<0) throw new Error("لازم يكون في الصف الأول عمودان على الأقل: التاريخ والمبلغ. حمّل النموذج لتشوف الشكل المطلوب.");
  const a=accOf(L,accountId); if(!a) throw new Error("اختر الحساب"); const c=accCur(a); const ok=[],bad=[];
  rows.slice(1).forEach((r,i)=>{ try{
    const date=excelDate(r[idx.date]); chkDate(date); if(date<a.openingDate) throw new Error("قبل افتتاح الحساب");
    let raw=String(r[idx.amount]).trim(); let amt=parseMoney(raw.replace(/^-/,""),c,false); let type; const tt=idx.type>=0?String(r[idx.type]).trim():"";
    if(/^(income|وارد|واردة|ايراد|إيراد|قبض|استلام)/i.test(tt)) type="income"; else if(/^(expense|مدفوع|صرف|مصروف|دفع)/i.test(tt)) type="expense"; else if(!tt) type=raw.startsWith("-")?"expense":"income"; else throw new Error("نوع غير مفهوم: "+tt);
    const g=k=>idx[k]>=0?String(r[idx[k]]||"").trim():"";
    ok.push({type,date,accountId,amount:amt,category:g("category")||"مستورد",party:g("party")||"مستورد",method:METHODS.includes(g("method"))?g("method"):"كاش",note:g("note")});
  }catch(e){ bad.push((i+2)+": "+e.message); } });
  return {ok,bad};
}

/* ---------- IndexedDB: local photos and daily snapshots ---------- */
const IDB={ db:null,
  open(){ return this.db||(this.db=new Promise((res,rej)=>{ const q=indexedDB.open("titanium",1); q.onupgradeneeded=()=>{ q.result.createObjectStore("photos"); q.result.createObjectStore("snaps"); }; q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); })); },
  async put(st,k,v){ const d=await this.open(); return new Promise((res,rej)=>{ const tx=d.transaction(st,"readwrite"); tx.objectStore(st).put(v,k); tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error); }); },
  async get(st,k){ const d=await this.open(); return new Promise((res,rej)=>{ const r=d.transaction(st).objectStore(st).get(k); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); },
  async del(st,k){ const d=await this.open(); return new Promise((res,rej)=>{ const tx=d.transaction(st,"readwrite"); tx.objectStore(st).delete(k); tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error); }); },
  async keys(st){ const d=await this.open(); return new Promise((res,rej)=>{ const r=d.transaction(st).objectStore(st).getAllKeys(); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); }
};
function restoreFromSnapshot(cur,snap){
  const now=Date.now(); const N=normalize(clone(cur)); const S=normalize(clone(snap)); const del={...N.deleted};
  for(const col of COLS){ if(col==="audit") continue;
    const sm=new Map(S[col].map(r=>[r.id,r])); const out=[];
    for(const r of N[col]){ if(sm.has(r.id)) continue; if(col==="transactions"||col==="invoices"){ const x=clone(r); x.voided=true; x._u=now; out.push(x); } else { del[r.id]=now; } }
    for(const r of sm.values()){ const x=clone(r); x._u=now; delete del[r.id]; out.push(x); }
    N[col]=out; }
  N.organization=S.organization?{...S.organization,_u:now}:N.organization; N.deleted=del; return N;
}
