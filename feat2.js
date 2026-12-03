'use strict';
/* Titanium: feature screens */
Object.assign(ICONS,{
 wa:SV('<path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 18.8L4 20z"/><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 .8c-.8-.4-1.6-1.2-2-2l.8-1-1-2L9 9z"/>'),
 funds:SV('<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M3 11h18"/><path d="M7 15h3"/>'),
 pledge:SV('<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.600-7 10-7 10z"/>'),
 people:SV('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500"/><path d="M16 5.500a3 3 0 0 1 0 5.500M18 14.800c1.800.8 3 2.500 3 5.200"/>'),
 trash:SV('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>'),
 audit:SV('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/>'),
 lock:SV('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
 camera:SV('<path d="M4 8h3l2-2.500h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),
 receipt:SV('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
 mic:SV('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>')
});
{ const i=PAGES.findIndex(p=>p[0]==="invoices");
  PAGES.splice(i+1,0,["pledges","التعهدات والحملات",ICONS.pledge],["people","الأشخاص",ICONS.people],["funds","الصناديق والميزانية",ICONS.funds]);
  PAGES.push(["trash","سلة المحذوفات",ICONS.trash],["audit","سجل المراجعة",ICONS.audit]); }
window.EXTRA_VIEWS={pledges:pledgesView,people:peopleView,funds:fundsView,trash:trashView,audit:auditView};
const roleOk=a=>window.can?can(a):true;
const bar=(pct,cls)=>'<div class="miniring">'+oneRing(Math.min(1,Math.max(0,pct||0)),1,cls==="over"?"var(--bad)":cls==="warn"?"var(--warn)":"var(--good)",30)+'</div>';
const pctTxt=p=>AR(Math.round(p*100))+"٪";

/* ===== Funds + budgets ===== */
function fundsView(){
  const fb=fundBalances(L); let h='<h1>الصناديق والميزانية</h1><div class="sect"><h2>الصناديق المخصصة</h2><button class="btn sm" data-act="addfund">+ صندوق</button></div><div class="card">';
  const all=[{id:"",name:"عام"}].concat(L.funds);
  h+=all.map(f=>{ const b=fb[f.id]||{}; const cs=Object.keys(b); const body=cs.length?cs.map(c=>{ const n=b[c].inc-b[c].exp; return '<span class="'+(n<0?"neg":"pos")+'">'+money(n,c)+'</span>'; }).join(" · "):'<span class="mute">لا حركات</span>';
    return '<div class="row" data-act="fundmenu" data-id="'+f.id+'"><div class="dot">'+ICONS.funds+'</div><div class="main"><b>'+esc(f.name)+(f.closed?" (مغلق)":"")+'</b><small>'+(f.note?esc(f.note):"رصيد الصندوق (وارد − مدفوع)")+'</small></div><div class="amt">'+body+'</div></div>'; }).join("");
  h+='</div><p class="mute" style="font-size:13px">الحركات التي بلا صندوق تُحسب في «عام». الصندوق لا يمنع الصرف، لكن البرنامج يحذّرك قبل الصرف من صندوق رصيده لا يكفي.</p>';
  const y=V.byear||today().slice(0,4); const st=budgetStatus(L,y);
  h+='<div class="sect"><h2>الميزانية السنوية</h2><button class="btn sm" data-act="addbudget">+ بند</button></div><div class="bar"><select id="byear">'+[0,1,2].map(k=>{ const v=String(+today().slice(0,4)+1-k); return '<option'+(v===y?" selected":"")+'>'+v+'</option>'; }).join("")+'</select></div><div class="card">';
  h+=(st.rows.map(r=>'<div style="padding:9px 2px;border-bottom:1px solid var(--line)" data-act="budmenu" data-id="'+r.id+'"><div style="display:flex;justify-content:space-between;gap:8px"><b>'+esc(r.category)+'</b><span class="'+(r.pct>1?"neg":r.pct>=0.9?"warn":"")+'">'+pctTxt(r.pct)+'</span></div><small class="mute">المصروف '+money(r.actual,st.currency)+' من '+money(r.budget,st.currency)+'</small>'+bar(r.pct,r.pct>1?"over":r.pct>=0.8?"warn":"")+'</div>').join("")||'<div class="empty">لم تضع ميزانية لهذه السنة بعد.</div>');
  if(st.extra.length) h+='<h3 style="margin:14px 0 4px">مصروفات بلا ميزانية</h3>'+st.extra.map(r=>'<div class="row" data-act="addbudget" data-cat="'+esc(r.category)+'"><div class="main"><b>'+esc(r.category)+'</b></div><div class="amt">'+money(r.actual,st.currency)+'</div></div>').join("");
  return h+'</div>';
}
document.addEventListener("change",e=>{ if(e.target.id==="byear"){ V.byear=e.target.value; render(); } });
ACT.addfund=()=>fundForm({});
function fundForm(f){ const edit=!!f.id; form({title:edit?"تعديل صندوق":"صندوق جديد",fields:[{k:"name",label:"اسم الصندوق (مثل: بناء، فقراء، خدمات)",val:f.name||""},{k:"note",label:"وصف (اختياري)",val:f.note||""},{k:"closed",label:"صندوق مغلق (لا يظهر في الحركات الجديدة)",type:"check",val:!!f.closed}],
 submit:v=>{ const name=need(v.name,"اسم الصندوق"); if(L.funds.some(x=>x.id!==f.id&&x.name===name)||name==="عام") throw new Error("اسم الصندوق مستخدم"); const N=clone(L); const r={id:f.id||uid(),name,note:v.note.trim(),closed:!!v.closed}; if(edit) N.funds[N.funds.findIndex(x=>x.id===f.id)]=stamp(r); else N.funds.push(stamp(r)); closeModal(); commit(N,"تم حفظ الصندوق"); }}); }
ACT.fundmenu=d=>{ const f=L.funds.find(x=>x.id===d.id); const b=[{label:"تقرير الصندوق",fn:()=>{ closeModal(); V.page="reports"; V.repKind="cat"; V.repQ={from:today().slice(0,4)+"-01-01",to:today(),by:"category",fundId:d.id||"_"}; V.rep=null; render(); setTimeout(()=>{ const x=$("#repRun"); x&&x.click(); },50); }}];
  if(f) b.push({label:"تعديل",cls:"sec",fn:()=>{ closeModal(); fundForm(f); }}); b.push({label:"إغلاق",cls:"sec",fn:closeModal}); modal(f?f.name:"عام",'<p class="mute">اختر ما تريد.</p>',b); };
ACT.addbudget=d=>{ const y=V.byear||today().slice(0,4); const c=orgCurF(L); form({title:"بند ميزانية "+y,fields:[{k:"category",label:"البند",val:d.cat||"",list:catList()},{k:"amount",label:"المبلغ السنوي المتوقع ("+c+")",type:"money",val:""}],submit:v=>{ const cat=need(v.category,"البند"); const amt=chkMoney(parseMoney(v.amount,c)); const N=clone(L); const ex=N.budgets.find(b=>String(b.year)===String(y)&&b.category===cat); if(ex){ ex.amount=amt; stamp(ex); } else N.budgets.push(stamp({id:uid(),year:y,category:cat,amount:amt})); closeModal(); commit(N,"تم حفظ الميزانية"); }}); };
ACT.budmenu=d=>{ const b=L.budgets.find(x=>x.id===d.id); if(!b) return; modal(b.category,'<p class="mute">ميزانية '+b.year+': '+money(b.amount,orgCurF(L))+'</p>',[{label:"تعديل المبلغ",fn:()=>{ closeModal(); ACT.addbudget({cat:b.category}); }},{label:"حذف البند",cls:"bad",fn:()=>confirmBox("حذف هذا البند من الميزانية؟ لا يؤثر على الحركات.","حذف",()=>{ const N=clone(L); N.budgets=N.budgets.filter(x=>x.id!==b.id); N.deleted[b.id]=Date.now(); commit(N,"تم الحذف"); })},{label:"إغلاق",cls:"sec",fn:closeModal}]); };

/* ===== Movement form with funds, campaign, receipt number, approval ===== */
function featMovForm(t){
  const edit=!!t.id; const accs=accOpts(); if(!accs.length) return toast("أضف حسابًا ماليًا أولًا");
  const lastAcc=(JSON.parse(localStorage.getItem("tit_q")||"{}")).acc;
  form({title:(edit?"تعديل ":"")+TYPE_NAME[t.type],fields:[
    {k:"type",label:"نوع الحركة",type:"select",opts:Object.entries(TYPE_NAME),val:t.type},
    {k:"date",label:"التاريخ",type:"date",val:t.date||today(),half:true},
    {k:"amount",label:"المبلغ",type:"money",val:t.amount!=null?money2input(t.amount,movCur(L,t)):"",ph:"0.00",half:true},
    {k:"accountId",label:"الحساب المالي",type:"select",opts:accs,val:t.accountId||(V.mvF.acc||(accs.some(a=>a[0]===lastAcc)?lastAcc:accs[0][0]))},
    {k:"toAccountId",label:"إلى الحساب",type:"select",opts:accs,val:t.toAccountId||(accs[1]?accs[1][0]:accs[0][0]),show:v=>v.type==="transfer"},
    {k:"party",label:"الطرف (الاسم)",val:t.party||"",list:partyList(),show:v=>v.type!=="transfer"},
    {k:"category",label:"البند",val:t.category||"",list:catList()},
    {k:"fundId",label:"الصندوق",type:"select",opts:fundOptsF(L),val:t.fundId||"",show:v=>v.type!=="transfer"},
    {k:"campaignId",label:"الحملة (اختياري)",type:"select",opts:[["","بدون"]].concat(L.campaigns.map(c=>[c.id,c.name])),val:t.campaignId||"",show:v=>v.type==="income"&&L.campaigns.length>0},
    {k:"method",label:"طريقة الدفع",type:"select",opts:METHODS.map(m=>[m,m]),val:t.method||"كاش"},
    {k:"note",label:"التفاصيل (اختياري)",type:"textarea",val:t.note||""}],
    submit:async v=>{
      const a=accOf(L,v.accountId); const c=accCur(a); const amount=parseMoney(v.amount,c);
      const input={id:t.id,type:v.type,date:v.date,accountId:v.accountId,toAccountId:v.toAccountId,amount,category:v.category,party:v.party,method:v.method,note:v.note,fundId:v.type==="transfer"?"":v.fundId,campaignId:v.type==="income"?v.campaignId:"",pledgeId:t.pledgeId};
      if(!edit&&v.type!=="transfer") input.receiptNo=nextReceiptNo(L,v.type);
      const big=L.organization.bigLimit; if(v.type==="expense"&&big&&amount>=big&&c===orgCurF(L)&&!(window.can&&can("approve"))&&!(edit&&t.pending===false)) input.pending=true;
      const save=()=>{ const nl=opSaveMovement(L,input); closeModal();
        try{ const q=JSON.parse(localStorage.getItem("tit_q")||"{}"); q.acc=v.accountId; if(v.type!=="transfer"){ q.type=v.type; q.cat=v.category; } localStorage.setItem("tit_q",JSON.stringify(q)); }catch(e){}
        let msg=edit?"تم تعديل الحركة":"تم حفظ الحركة"; if(input.pending) msg="تم الحفظ وهي بانتظار موافقة الكاهن";
        if(v.type==="expense"){ const y=v.date.slice(0,4); const st=budgetStatus(nl,y).rows.find(r=>r.category===v.category); if(st&&st.pct>1) msg+=" — تنبيه: تجاوز ميزانية «"+v.category+"»"; else if(st&&st.pct>=0.9) msg+=" — اقتربت ميزانية «"+v.category+"»"; }
        commit(nl,msg); };
      if(v.type==="expense"&&v.fundId&&!edit){ const net=fundNet(L,v.fundId,c); if(net-amount<0){ confirmBox("رصيد صندوق «"+fundName(L,v.fundId)+"» ("+money(net,c)+") لا يكفي لهذا المبلغ. هل تصرف رغم ذلك؟","نعم، سجّل",()=>{ save(); },""); return; } }
      save();
    }});
}
function featMovMenu(t,b){
  if(t.type!=="transfer"&&!t.voided){ b.unshift({label:"إيصال "+(t.receiptNo?t.receiptNo:""),cls:"sec",fn:()=>{ closeModal(); receiptModal(t.id); }}); }
  if(!t.voided){ b.unshift({label:t.hasPhoto?"عرض صورة المستند":"إرفاق صورة مستند",cls:"sec",fn:()=>{ closeModal(); t.hasPhoto?showPhoto(t.id):attachPhoto(t.id); }}); }
  if(t.pending&&roleOk("approve")) b.unshift({label:"موافقة على المصروف",fn:()=>{ const N=clone(L); const x=N.transactions.find(y=>y.id===t.id); x.pending=false; x.approvedBy="الكاهن"; stamp(x); closeModal(); commit(N,"تمت الموافقة"); }});
}

/* ===== Receipts, printing, WhatsApp ===== */
function printNow(html,mode){
  const pa=$("#printArea"); pa.className=mode==="thermal"?"thermal":""; pa.innerHTML=html;
  let st=$("#pgst"); if(!st){ st=document.createElement("style"); st.id="pgst"; document.head.appendChild(st); }
  st.textContent="@page{size:"+(mode==="thermal"?"80mm auto;margin:3mm":mode==="landscape"?"A4 landscape;margin:10mm":"A4;margin:12mm")+"}";
  setTimeout(()=>window.print(),200);
}
function orgHead(){ const o=L.organization||{}; const img=o.imageBase64?"data:image/png;base64,"+o.imageBase64:"logo.png"; return '<div class="hd"><img src="'+img+'"><div><h1>'+esc(o.name||"")+'</h1><div class="sub">'+[o.address,[o.phone,o.whatsapp].filter(Boolean).join(" | ")].filter(Boolean).map(esc).join("<br>")+'</div></div></div>'; }
function receiptHtml(t){
  const c=movCur(L,t), inc=t.type==="income";
  return '<div class="rcpt">'+orgHead()+'<h3>'+(inc?"إيصال استلام":"إيصال صرف")+'</h3><div class="no">رقم '+esc(t.receiptNo||"")+'</div><table>'+
   '<tr><td>التاريخ</td><td>'+dshow(t.date)+'</td></tr><tr><td>'+(inc?"استلمنا من":"صُرف إلى")+'</td><td><b>'+esc(t.party)+'</b></td></tr>'+
   '<tr><td>المبلغ</td><td><b>'+money(t.amount,c)+'</b></td></tr><tr><td>كتابةً</td><td>'+esc(tafqeet(t.amount,c))+'</td></tr>'+
   '<tr><td>وذلك عن</td><td>'+esc(t.category)+(t.note?" — "+esc(t.note):"")+'</td></tr><tr><td>طريقة الدفع</td><td>'+esc(t.method)+'</td></tr>'+(t.fundId?'<tr><td>الصندوق</td><td>'+esc(fundName(L,t.fundId))+'</td></tr>':"")+'</table>'+
   '<div class="sig"><div>'+(inc?"المستلم":"المستلم (توقيع)")+'</div><div>أمين الصندوق'+(L.organization.treasurer?": "+esc(L.organization.treasurer):"")+'</div></div></div>';
}
function receiptModal(id){
  if(!(L.transactions.find(x=>x.id===id)||{}).receiptNo){ const N=withReceipt(L,id); if(N!==L){ L=normalize(N); L._u=Date.now(); meta.dirty=true; save(); scheduleSync(); } }
  const t=L.transactions.find(x=>x.id===id); if(!t) return;
  modal("الإيصال",receiptHtml(t),[{label:"طباعة A4 / PDF",fn:()=>printNow(receiptHtml(t),"a4")},{label:"طابعة إيصالات صغيرة",cls:"sec",fn:()=>printNow(receiptHtml(t),"thermal")},{label:"إرسال واتساب",cls:"sec",fn:()=>{ const c=movCur(L,t); const txt=(L.organization.name||"")+"\n"+(t.type==="income"?"إيصال استلام":"إيصال صرف")+" رقم "+t.receiptNo+"\nالتاريخ: "+dshow(t.date)+"\n"+(t.type==="income"?"من: ":"إلى: ")+t.party+"\nالمبلغ: "+money(t.amount,c)+" ("+tafqeet(t.amount,c)+")\nعن: "+t.category; window.open(waLink("",txt),"_blank"); }},{label:"إغلاق",cls:"sec",fn:closeModal}]);
}

/* ===== Photos (stored on this device) ===== */
function attachPhoto(id){ const i=document.createElement("input"); i.type="file"; i.accept="image/*"; i.setAttribute("capture","environment"); i.onchange=async()=>{ const f=i.files[0]; if(!f) return; try{ const url=await shrink(f); await IDB.put("photos",id,url); const N=clone(L); const x=N.transactions.find(y=>y.id===id); x.hasPhoto=true; stamp(x); commit(N,"تم حفظ صورة المستند على هذا الجهاز"); }catch(e){ toast("تعذر حفظ الصورة"); } }; i.click(); }
function shrink(file){ return new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>{ const s=Math.min(1,1200/Math.max(im.width,im.height)); const c=document.createElement("canvas"); c.width=Math.round(im.width*s); c.height=Math.round(im.height*s); c.getContext("2d").drawImage(im,0,0,c.width,c.height); res(c.toDataURL("image/jpeg",.72)); }; im.onerror=()=>rej(new Error("x")); im.src=URL.createObjectURL(file); }); }
async function showPhoto(id){ const u=await IDB.get("photos",id); if(!u) return modal("صورة المستند",'<p>الصورة محفوظة على جهاز آخر (الصور لا تُزامَن بعد). افتح التطبيق على الجهاز الذي صوّرها.</p>',[{label:"إغلاق",cls:"sec",fn:closeModal},{label:"إرفاق صورة هنا",fn:()=>{ closeModal(); attachPhoto(id); }}]); modal("صورة المستند",'<img src="'+u+'" style="width:100%;border-radius:12px">',[{label:"استبدال",cls:"sec",fn:()=>{ closeModal(); attachPhoto(id); }},{label:"إغلاق",cls:"sec",fn:closeModal}]); }

/* ===== Reports: extra kinds ===== */
window.EXTRA_KINDS=[["official","التقرير الشهري الرسمي"],["cat","لكل بند / صندوق"],["ycmp","مقارنة بالسنة السابقة"],["tb","ميزان المراجعة"],["bs","الميزانية المبسطة"],["pl","التعهدات"]];
window.EXTRA_Q=K=>({official:{month:thisMonth()},cat:{from:today().slice(0,4)+"-01-01",to:today(),by:"category"},ycmp:{year:today().slice(0,4)},tb:{to:today()},bs:{to:today()},pl:{}})[K];
window.extraRepForm=function(K,q,inp,sel){
  const cs=curOpts().filter(o=>usedCurrencies().includes(o[0])); const cu=sel("rq_cur",cs,q.currency||orgCurF(L),"العملة");
  if(K==="official") return inp("rq_month","month",q.month,"الشهر")+cu;
  if(K==="cat") return inp("rq_from","date",q.from,"من")+inp("rq_to","date",q.to,"إلى")+sel("rq_by",[["category","حسب البند"],["fund","حسب الصندوق"]],q.by,"التقرير")+sel("rq_fund",[["","كل الصناديق"],["_","عام"]].concat(L.funds.map(f=>[f.id,f.name])),q.fundId,"الصندوق")+inp("rq_cat","text",q.category,"بند محدد (اختياري)",catList())+cu;
  if(K==="ycmp") return inp("rq_year","number",q.year,"السنة")+cu;
  if(K==="tb"||K==="bs") return inp("rq_to","date",q.to,"حتى تاريخ")+cu;
  return "";
};
window.extraRepRun=function(K,g){
  let R,q;
  if(K==="official"){ q={month:g("rq_month"),currency:g("rq_cur")}; if(!q.month) throw new Error("اختر الشهر"); R=repOfficial(L,q); }
  else if(K==="cat"){ q={from:g("rq_from"),to:g("rq_to"),by:g("rq_by"),fundId:g("rq_fund"),category:g("rq_cat").trim(),currency:g("rq_cur")}; R=repCategory(L,q); }
  else if(K==="ycmp"){ q={year:g("rq_year"),currency:g("rq_cur")}; if(!/^\d{4}$/.test(q.year)) throw new Error("اكتب السنة"); R=repYearCmp(L,q); }
  else if(K==="tb"){ q={to:g("rq_to"),currency:g("rq_cur")}; R=repTrial(L,q); }
  else if(K==="bs"){ q={to:g("rq_to"),currency:g("rq_cur")}; R=repBalanceSheet(L,q); }
  else if(K==="pl"){ q={}; R=repPledges(L); }
  return R?{R,q}:null;
};
function ringSVG(a,b,mx,size){ size=size||42; const r=(size-9)/2, C=2*Math.PI*r, w=size>=40?6:5;
  const pa=Math.max(0,Math.min(1,(a||0)/mx)), pb=Math.max(0,Math.min(1,(b||0)/mx)); const pb2=Math.min(pb,Math.max(0,1-pa));
  const da=pa*C, db=pb2*C, c=size/2;
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" style="transform:rotate(-90deg);flex:none">'
   +'<circle cx="'+c+'" cy="'+c+'" r="'+r+'" fill="none" stroke="var(--card2)" stroke-width="'+w+'"/>'
   +(da>0?'<circle cx="'+c+'" cy="'+c+'" r="'+r+'" fill="none" stroke="var(--bad)" stroke-width="'+w+'" stroke-linecap="round" stroke-dasharray="'+da+' '+C+'"/>':'')
   +(db>0?'<circle cx="'+c+'" cy="'+c+'" r="'+r+'" fill="none" stroke="var(--good)" stroke-width="'+w+'" stroke-linecap="round" stroke-dasharray="'+db+' '+C+'" stroke-dashoffset="'+(-da)+'"/>':'')
   +'</svg>';
}
function oneRing(v,mx,cls,size){ size=size||34; const r=(size-8)/2, C=2*Math.PI*r, c=size/2, d=Math.max(0,Math.min(1,(v||0)/mx))*C;
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" style="transform:rotate(-90deg);flex:none">'
   +'<circle cx="'+c+'" cy="'+c+'" r="'+r+'" fill="none" stroke="var(--card2)" stroke-width="5"/>'
   +'<circle cx="'+c+'" cy="'+c+'" r="'+r+'" fill="none" stroke="'+cls+'" stroke-width="5" stroke-linecap="round" stroke-dasharray="'+d+' '+C+'"/>'
   +'</svg>';
}
function chartHtml(R){ const mx=Math.max(1,...R.chart.map(c=>Math.max(Math.abs(c.a),Math.abs(c.b)))); return '<div class="card"><div class="rings">'+R.chart.map(c=>'<div class="ringcol">'+ringSVG(Math.abs(c.a),Math.abs(c.b),mx,38)+'<span>'+esc(c.l)+'</span></div>').join("")+'</div><small class="mute"><span class="neg">■</span> '+R.chartLabels[0]+' &nbsp; <span class="pos">■</span> '+R.chartLabels[1]+'</small></div>'; }
/* official report printout with signatures */
const _tableHtml=tableHtml;
tableHtml=function(R){ if(R.official) return officialTable(R); return _tableHtml(R); };
function officialTable(R){ return '<table><thead><tr><th>القسم</th><th>البند</th><th class="n">المبلغ</th></tr></thead><tbody>'+R.rows.map(r=>{ const strong=r[1]===""&&(r[2]===null||/رصيد|صافي/.test(r[0])); return '<tr style="'+(strong?"font-weight:800;background:var(--card2)":"")+'"><td>'+esc(r[0])+'</td><td>'+esc(r[1]).replace(/ /g,"&nbsp;")+'</td><td class="n">'+(r[2]==null?"":fmtNum(r[2],R.digits))+'</td></tr>'; }).join("")+'</tbody></table>'+(R.funds&&R.funds.length?'<h3 style="margin:12px 0 4px">أرصدة الصناديق حتى نهاية الشهر</h3><table><tbody>'+R.funds.map(f=>'<tr><td>'+esc(f[0])+'</td><td class="n">'+fmtNum(f[1],R.digits)+'</td></tr>').join("")+'</tbody></table>':""); }
const _printHtml=printHtml;
printHtml=function(R){ let h=_printHtml(R); if(R.official){ const o=L.organization; h+='<div class="sig"><div>الكاهن'+(o.manager?": "+esc(o.manager):"")+'</div><div>أمين الصندوق'+(o.treasurer?": "+esc(o.treasurer):"")+'</div></div>'; } return h; };
ACT.repprint=()=>{ if(!V.rep) return; printNow(printHtml(V.rep),V.rep.cols.length>=6?"landscape":"a4"); };
ACT.repcsv=()=>{ const R=V.rep; if(!R) return; const q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"'; const lines=[R.cols.map(c=>q(c[0])).join(",")].concat(R.rows.map(r=>r.map(q).join(","))); download("محاسب-الكنيسة-"+R.title.replace(/[\\\/:*?"<>|\s]+/g,"-")+"-"+today()+".csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8"); toast("تم إنشاء ملف CSV"); };
ACT.repwa=()=>{ const R=V.rep; if(!R) return; const txt=(L.organization.name||"")+"\n"+R.title+"\n"+R.sub.join(" | ")+"\n"+R.summary.join("\n"); if(navigator.share) navigator.share({title:R.title,text:txt}).catch(()=>{}); else window.open(waLink("",txt),"_blank"); };

/* ===== Home: alerts + charts ===== */
const _home=homeViewBase;
homeView=function(){
  const td=today(), tm=addDays(td,1); const al=[];
  const pend=L.transactions.filter(t=>t.pending&&!t.voided); if(pend.length) al.push([AR(pend.length)+" مصروف كبير بانتظار موافقة الكاهن","moves"]);
  const dueI=L.invoices.filter(i=>!i.voided&&remaining(L,i)>0&&i.dueDate&&i.dueDate<=tm); const overdue=dueI.filter(i=>i.dueDate<td).length, dt=dueI.filter(i=>i.dueDate===td).length, dm=dueI.filter(i=>i.dueDate===tm).length;
  if(dt) al.push([AR(dt)+" مستحق ميعاده النهاردة","invoices"]); if(dm) al.push([AR(dm)+" مستحق ميعاده بكرة","invoices"]); if(overdue) al.push([AR(overdue)+" مستحق متأخر","invoices"]);
  const ba=budgetAlerts(L); if(ba.length) al.push(["ميزانية: "+ba.map(r=>r.category+" "+pctTxt(r.pct)).join("، "),"funds"]);
  const op=L.pledges.filter(p=>pledgeInfo(L,p).overdue).length; if(op) al.push([AR(op)+" تعهد متأخر","pledges"]);
  let h=_home(); const alh=al.length?'<div class="card alertc"><b>تنبيهات اليوم</b>'+al.map(a=>'<div class="row" data-go="'+a[1]+'"><div class="main">'+ICONS.warn+" "+esc(a[0])+'</div></div>').join("")+'</div>':"";
  h=h.replace('</div>',"</div>"+alh,1); h+=chartsHtml();
  return h;
};
function chartsHtml(){
  const c=orgCurF(L); const m=thisMonth(); const exp={},inc={};
  for(const t of liveTx(L)){ if(t.type==="transfer"||movCur(L,t)!==c||t.date.slice(0,7)!==m) continue; const o=t.type==="income"?inc:exp; o[t.category]=(o[t.category]||0)+t.amount; }
  const top=(o,cls)=>{ const e=Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,4); const mx=e.length?e[0][1]:1; const col=cls==="over"?"var(--bad)":"var(--good)"; return e.map(([k,v])=>'<div class="ringrow">'+oneRing(v,mx,col,36)+'<div class="rmain"><span>'+esc(k)+'</span><b>'+money(v,c)+'</b></div></div>').join("")||'<div class="mute">لا توجد حركات هذا الشهر</div>'; };
  const months=[]; { let d=new Date(); d.setDate(1); for(let i=5;i>=0;i--){ const x=new Date(d.getFullYear(),d.getMonth()-i,1); months.push(x.getFullYear()+"-"+pad(x.getMonth()+1)); } }
  const mi=months.map(k=>liveTx(L).filter(t=>t.type==="income"&&t.date.slice(0,7)===k&&movCur(L,t)===c).reduce((s,t)=>s+t.amount,0)), mo=months.map(k=>liveTx(L).filter(t=>t.type==="expense"&&t.date.slice(0,7)===k&&movCur(L,t)===c).reduce((s,t)=>s+t.amount,0));
  const mx=Math.max(1,...mi,...mo);
  return '<div class="grid" style="margin-top:12px"><div class="card"><b>أكبر المصروفات هذا الشهر</b>'+top(exp,"over")+'</div><div class="card"><b>أكبر الإيرادات هذا الشهر</b>'+top(inc,"")+'</div></div>'+
   '<div class="card"><b>آخر ٦ شهور</b><div class="rings">'+months.map((k,i)=>'<div class="ringcol">'+ringSVG(mo[i],mi[i],mx,40)+'<span>'+AR(k.slice(5))+'</span></div>').join("")+'</div><small class="mute"><span class="pos">■</span> وارد &nbsp; <span class="neg">■</span> مدفوع</small></div>';
}

/* ===== Pledges + campaigns ===== */
function pledgesView(){
  let h='<h1>التعهدات والحملات</h1><div class="sect"><h2>الحملات</h2><button class="btn sm" data-act="addcamp">+ حملة</button></div><div class="card">';
  h+=(L.campaigns.map(c=>{ const i=campaignInfo(L,c); return '<div style="padding:9px 2px;border-bottom:1px solid var(--line)" data-act="campmenu" data-id="'+c.id+'"><div style="display:flex;justify-content:space-between"><b>'+esc(c.name)+'</b><span>'+pctTxt(i.pct)+'</span></div><small class="mute">وصلنا '+money(i.raised,c.currency)+' من '+money(c.goal,c.currency)+(c.end?" · حتى "+dshow(c.end):"")+'</small>'+bar(i.pct)+'</div>'; }).join("")||'<div class="empty">لا توجد حملات. أنشئ حملة بهدف مبلغ (ترميم، نهضة).</div>')+'</div>';
  h+='<div class="sect"><h2>التعهدات والنذور</h2><button class="btn sm" data-act="addpledge">+ تعهد</button></div><div class="card">';
  h+=(L.pledges.slice().sort((a,b)=>(a.dueDate||"9")<(b.dueDate||"9")?-1:1).map(p=>{ const i=pledgeInfo(L,p); return '<div class="row" data-act="pledgemenu" data-id="'+p.id+'"><div class="main"><b>'+esc(p.donor)+'</b><small>تعهد '+money(p.amount,p.currency)+" · مدفوع "+money(i.paid,p.currency)+(p.dueDate?" · الميعاد "+dshow(p.dueDate):"")+'</small>'+bar(p.amount?i.paid/p.amount:0,i.overdue?"over":"")+'</div><span class="chip '+(i.done?"ok":i.overdue?"no":"wa")+'">'+(i.done?"مكتمل":i.overdue?"متأخر":"باقي "+money(i.rem,p.currency))+'</span></div>'; }).join("")||'<div class="empty">لا توجد تعهدات.</div>')+'</div>';
  return h;
}
ACT.addcamp=()=>campForm({});
function campForm(c){ const edit=!!c.id; form({title:edit?"تعديل حملة":"حملة جديدة",fields:[{k:"name",label:"اسم الحملة",val:c.name||""},{k:"goal",label:"الهدف (مبلغ)",type:"money",val:edit?money2input(c.goal,c.currency):"",half:true},{k:"currency",label:"العملة",type:"select",opts:curOpts(),val:c.currency||orgCurF(L),half:true},{k:"end",label:"آخر ميعاد (اختياري)",type:"date",val:c.end||""}],
 submit:v=>{ const cc=cur(v.currency).code; const N=clone(L); const r={id:c.id||uid(),name:need(v.name,"اسم الحملة"),goal:chkMoney(parseMoney(v.goal,cc)),currency:cc,end:v.end||""}; if(edit) N.campaigns[N.campaigns.findIndex(x=>x.id===c.id)]=stamp(r); else N.campaigns.push(stamp(r)); closeModal(); commit(N,"تم حفظ الحملة"); }}); }
ACT.campmenu=d=>{ const c=L.campaigns.find(x=>x.id===d.id); modal(c.name,'<p class="mute">لتسجيل تبرع للحملة: أضف حركة واردة واختر هذه الحملة.</p>',[{label:"تعديل",fn:()=>{ closeModal(); campForm(c); }},{label:"إغلاق",cls:"sec",fn:closeModal}]); };
ACT.addpledge=()=>pledgeForm({});
function pledgeForm(p){ const edit=!!p.id; form({title:edit?"تعديل تعهد":"تعهد / نذر جديد",fields:[{k:"donor",label:"اسم المتعهد",val:p.donor||"",list:partyList()},{k:"amount",label:"مبلغ التعهد",type:"money",val:edit?money2input(p.amount,p.currency):"",half:true},{k:"currency",label:"العملة",type:"select",opts:curOpts(),val:p.currency||orgCurF(L),half:true},{k:"dueDate",label:"ميعاد السداد (اختياري)",type:"date",val:p.dueDate||"",half:true},{k:"fundId",label:"الصندوق",type:"select",opts:fundOptsF(L),val:p.fundId||"",half:true},{k:"campaignId",label:"الحملة",type:"select",opts:[["","بدون"]].concat(L.campaigns.map(c=>[c.id,c.name])),val:p.campaignId||""},{k:"note",label:"ملاحظات",val:p.note||""}],
 submit:v=>{ const cc=cur(v.currency).code; const N=clone(L); const r={id:p.id||uid(),donor:need(v.donor,"اسم المتعهد"),amount:chkMoney(parseMoney(v.amount,cc)),currency:cc,dueDate:v.dueDate||"",fundId:v.fundId,campaignId:v.campaignId,note:v.note.trim()}; if(edit) N.pledges[N.pledges.findIndex(x=>x.id===p.id)]=stamp(r); else N.pledges.push(stamp(r)); closeModal(); commit(N,"تم حفظ التعهد"); }}); }
ACT.pledgemenu=d=>{ const p=L.pledges.find(x=>x.id===d.id); const i=pledgeInfo(L,p); const b=[]; if(!i.done) b.push({label:"تسجيل دفعة",fn:()=>{ closeModal(); movForm({type:"income",party:p.donor,category:"تعهد",fundId:p.fundId,campaignId:p.campaignId,pledgeId:p.id}); }}); b.push({label:"تعديل",cls:"sec",fn:()=>{ closeModal(); pledgeForm(p); }}); if(p.donor&&waPhone((L.subscribers.find(s=>s.name===p.donor)||{}).phone)&&!i.done) b.push({label:"تذكير واتساب",cls:"sec",fn:()=>{ const s=L.subscribers.find(x=>x.name===p.donor); window.open(waLink(s.phone,"السلام عليكم يا "+p.donor+"، نذكّرك بمحبة بتعهدك لدى "+L.organization.name+" وباقي منه "+money(i.rem,p.currency)+". ربنا يعوضك ويبارك حياتك."),"_blank"); }}); b.push({label:"إغلاق",cls:"sec",fn:closeModal}); modal(p.donor,'<p>التعهد '+money(p.amount,p.currency)+'<br>المدفوع '+money(i.paid,p.currency)+'<br>الباقي '+money(i.rem,p.currency)+'</p>',b); };

/* ===== People (donor / subscriber files) ===== */
function peopleList(){ const m=new Map(); for(const s of L.subscribers) m.set(s.name.trim().toLowerCase(),{name:s.name,phone:s.phone||"",family:s.family||"",notes:s.notes||"",sub:s}); for(const p of L.people){ const k=p.name.trim().toLowerCase(); m.set(k,{...(m.get(k)||{}),name:p.name,phone:p.phone||(m.get(k)||{}).phone||"",family:p.family||"",notes:p.notes||"",person:p}); }
  for(const t of liveTx(L)){ if(t.type==="income"&&t.party){ const k=t.party.trim().toLowerCase(); if(!m.has(k)) m.set(k,{name:t.party,phone:"",family:"",notes:"",auto:true}); } }
  return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name,"ar")); }
function peopleView(){
  const q=(V.pq||"").toLowerCase(); const list=peopleList().filter(p=>!q||(p.name+" "+p.phone+" "+p.family).toLowerCase().includes(q));
  return '<h1>الأشخاص</h1><div class="bar"><input id="pq" placeholder="بحث بالاسم أو التليفون أو الأسرة" value="'+esc(V.pq||"")+'"></div><div class="btns"><button class="btn" data-act="addperson">+ شخص / متبرع</button></div><div class="card">'+(list.map(p=>{ const tot=personTx(L,p.name).length; return '<div class="row" data-act="person" data-n="'+esc(p.name)+'"><div class="dot">'+ICONS.people+'</div><div class="main"><b>'+esc(p.name)+'</b><small>'+esc([p.family&&"أسرة "+p.family,p.phone,p.sub&&"مشترك",tot&&AR(tot)+" دفعة"].filter(Boolean).join(" · "))+'</small></div></div>'; }).join("")||'<div class="empty">لا يوجد أشخاص بعد.</div>')+'</div>';
}
document.addEventListener("input",e=>{ if(e.target.id==="pq"){ V.pq=e.target.value; const pos=e.target.selectionStart; render(); const x=$("#pq"); x.focus(); x.setSelectionRange(pos,pos); } });
ACT.addperson=()=>personForm({});
function personForm(p){ const edit=!!p.person; form({title:edit?"تعديل ملف":"ملف شخص جديد",fields:[{k:"name",label:"الاسم",val:p.name||""},{k:"phone",label:"التليفون / واتساب",val:p.phone||"",half:true},{k:"family",label:"الأسرة",val:p.family||"",half:true},{k:"notes",label:"ملاحظات",type:"textarea",val:p.notes||""}],
  submit:v=>{ const N=clone(L); const name=need(v.name,"الاسم"); const ex=p.person||N.people.find(x=>x.name.trim().toLowerCase()===name.toLowerCase()); const r={id:ex?ex.id:uid(),name,phone:v.phone.trim(),family:v.family.trim(),notes:v.notes.trim()}; if(ex) N.people[N.people.findIndex(x=>x.id===ex.id)]=stamp(r); else N.people.push(stamp(r)); closeModal(); commit(N,"تم حفظ الملف"); }}); }
ACT.person=d=>{ const p=peopleList().find(x=>x.name===d.n); if(!p) return; const txs=personTx(L,p.name); const byY={}; for(const t of txs){ const k=t.date.slice(0,4)+"|"+movCur(L,t); byY[k]=(byY[k]||0)+t.amount; }
  const body='<div class="card" style="box-shadow:none">'+(p.phone?"تليفون: "+esc(p.phone)+"<br>":"")+(p.family?"الأسرة: "+esc(p.family)+"<br>":"")+(p.notes?esc(p.notes)+"<br>":"")+'<b>إجمالي المدفوعات:</b> '+(Object.entries(byY).sort().reverse().map(([k,v])=>{ const [y,c]=k.split("|"); return AR(y)+": "+money(v,c); }).join(" · ")||"لا شيء")+'</div>'+txs.slice(0,10).map(t=>'<div class="row"><div class="main"><b>'+money(t.amount,movCur(L,t))+'</b><small>'+dshow(t.date)+" · "+esc(t.category)+'</small></div></div>').join("");
  modal(p.name,body,[{label:"كشف حساب "+today().slice(0,4),fn:()=>{ closeModal(); statementModal(p.name,today().slice(0,4)); }},{label:"تعديل الملف",cls:"sec",fn:()=>{ closeModal(); personForm(p); }},{label:"إغلاق",cls:"sec",fn:closeModal}]); };
function statementHtml(name,year){ const {list,byCur}=statementData(L,name,year); return orgHead()+'<h1>كشف حساب — '+esc(name)+'</h1><div class="sub">عن سنة '+AR(year)+'</div><table><thead><tr><th>التاريخ</th><th>البند</th><th>الطريقة</th><th class="n">المبلغ</th></tr></thead><tbody>'+(list.map(t=>'<tr><td>'+dshow(t.date)+'</td><td>'+esc(t.category)+(t.subscriptionMonth?" ("+esc(t.subscriptionMonth)+")":"")+'</td><td>'+esc(t.method)+'</td><td class="n">'+money(t.amount,movCur(L,t))+'</td></tr>').join("")||'<tr><td colspan="4" class="empty">لا مدفوعات</td></tr>')+'</tbody></table><div class="sum">'+Object.entries(byCur).map(([c,v])=>'<span>الإجمالي: '+money(v,c)+'</span>').join("")+'</div><div class="sub">شكرًا لمحبتكم وعطائكم.</div>'; }
function statementModal(name,year){ const {list,byCur}=statementData(L,name,year); const txt=L.organization.name+"\nكشف حساب "+name+" سنة "+year+"\n"+list.map(t=>dshow(t.date)+" — "+t.category+": "+money(t.amount,movCur(L,t))).join("\n")+"\n"+Object.entries(byCur).map(([c,v])=>"الإجمالي: "+money(v,c)).join(" | ");
  const ph=(peopleList().find(p=>p.name===name)||{}).phone; modal("كشف حساب "+name,statementHtml(name,year),[{label:"طباعة / PDF",fn:()=>printNow(statementHtml(name,year),"a4")},{label:"إرسال واتساب",cls:"sec",fn:()=>window.open(waLink(ph,txt),"_blank")},{label:"إغلاق",cls:"sec",fn:closeModal}]); }

/* ===== WhatsApp reminders for late subscribers ===== */
function remindText(s,m){ return "السلام عليكم ورحمة الله يا "+s.name+"،\nنذكّرك بمحبة باشتراك شهر "+MONTHS[+m.slice(5)-1]+" "+AR(m.slice(0,4))+" ("+money(s.amount,s.currency)+") لدى "+L.organization.name+".\nلو سددت بالفعل فشكرًا لك، ولو محتاج أي توضيح كلمنا. ربنا يبارك حياتك."; }
ACT.remind=d=>{ const s=L.subscribers.find(x=>x.id===d.id); if(!s) return; if(!waPhone(s.phone)){ toast("أضف رقم التليفون للمشترك أولًا"); subForm(s); return; } window.open(waLink(s.phone,remindText(s,V.month)),"_blank"); };
ACT.remindall=()=>{ const m=V.month; const late=L.subscribers.filter(s=>s.active&&isDue(s,m)&&s.currency===V.mcur&&!monthlyMov(L,s.id,m)); if(!late.length) return toast("لا يوجد متأخرون");
  modal("تذكير المتأخرين",'<p class="mute" style="font-size:13px">اضغط على كل اسم لفتح واتساب برسالة جاهزة تراجعها وترسلها.</p>'+late.map(s=>waPhone(s.phone)?'<a class="btn sec" style="display:block;margin:6px 0;text-align:right;text-decoration:none" target="_blank" href="'+waLink(s.phone,remindText(s,m))+'">'+ICONS.wa+" "+esc(s.name)+'</a>':'<div class="row"><div class="main"><b>'+esc(s.name)+'</b><small>بدون رقم تليفون</small></div></div>').join(""),[{label:"إغلاق",cls:"sec",fn:closeModal}]); };

/* ===== Trash + audit pages ===== */
function trashView(){
  const tx=L.transactions.filter(t=>t.voided).sort((a,b)=>(b.updatedAt||"")<(a.updatedAt||"")?-1:1), inv=L.invoices.filter(i=>i.voided);
  return '<h1>سلة المحذوفات</h1><p class="mute" style="font-size:13.5px">أي حركة تُلغى تبقى هنا ويمكن استعادتها.</p><div class="card">'+(tx.map(t=>'<div class="row"><div class="main"><b>'+esc(descTx(L,t))+'</b><small>'+dshow(t.date)+'</small></div><button class="btn sm" data-act="restore" data-id="'+t.id+'">استعادة</button></div>').join("")||'<div class="empty">السلة فارغة</div>')+'</div>'+(inv.length?'<h2>مستحقات ملغاة</h2><div class="card">'+inv.map(i=>'<div class="row"><div class="main"><b>'+esc(i.number||"")+" — "+esc(i.party||"")+'</b><small>'+money(i.amount,i.currency)+'</small></div><button class="btn sm" data-act="restoreinv" data-id="'+i.id+'">استعادة</button></div>').join("")+'</div>':"");
}
ACT.restore=d=>{ try{ commit(opRestoreMovement(L,d.id),"تمت الاستعادة"); }catch(e){ toast(e.message); } };
ACT.restoreinv=d=>{ const N=clone(L); const i=N.invoices.find(x=>x.id===d.id); i.voided=false; stamp(i); commit(N,"تمت الاستعادة"); };
function auditView(){ const list=L.audit.slice().sort((a,b)=>a.at<b.at?1:-1).slice(0,300);
  return '<h1>سجل المراجعة</h1><p class="mute" style="font-size:13.5px">من أضاف أو عدّل أو ألغى، وامتى. السجل يُسجَّل من كل جهاز ويتزامن.</p><div class="btns"><button class="btn sec sm" data-act="auditxlsx">تصدير Excel</button></div><div class="card">'+(list.map(a=>'<div class="row" style="cursor:default"><div class="main"><b>'+esc(a.action)+'</b><small style="white-space:normal">'+esc(a.what)+'</small></div><small class="mute" style="white-space:nowrap;text-align:left">'+AR(new Date(a.at).toLocaleString("ar-EG",{dateStyle:"short",timeStyle:"short"}))+'<br>'+esc(a.who||"")+'</small></div>').join("")||'<div class="empty">لا يوجد سجل بعد</div>')+'</div>'; }
ACT.auditxlsx=()=>{ const R={title:"سجل المراجعة",sub:[],summary:[],cols:[["الوقت"],["المستخدم"],["الإجراء"],["التفاصيل"]],rows:L.audit.slice().sort((a,b)=>a.at<b.at?1:-1).map(a=>[a.at.replace("T"," ").slice(0,19),a.who||"",a.action,a.what])}; download("محاسب-الكنيسة-سجل-المراجعة-"+today()+".xlsx",xlsxBook([reportToSheet(R)]),XLSX_T); };

/* ===== Accounts page extras: cash count, exchange ===== */
const _accV=accountsView;
accountsView=function(){ const cc=L.counts.slice().sort((a,b)=>a.date<b.date?1:-1).slice(0,6);
  return _accV()+'<div class="sect"><h2>جرد الخزنة</h2><button class="btn sm" data-act="addcount">+ جرد</button></div><div class="card">'+(cc.map(x=>{ const a=accOf(L,x.accountId)||{}; const c=accCur(a); return '<div class="row" style="cursor:default"><div class="main"><b>'+esc(a.name||"")+" — "+dshow(x.date)+'</b><small>الفعلي '+money(x.counted,c)+" · المفروض "+money(x.expected,c)+(x.note?" · "+esc(x.note):"")+'</small></div><span class="chip '+(x.diff===0?"ok":"no")+'">'+(x.diff===0?"مطابق":(x.diff>0?"زيادة ":"عجز ")+money(Math.abs(x.diff),c))+'</span></div>'; }).join("")||'<div class="empty">لم تسجل جردًا بعد</div>')+'</div><div class="btns"><button class="btn sec" data-act="exchange">تحويل بين عملتين (صرف عملة)</button></div>'; };
ACT.addcount=()=>{ const accs=accOpts(); if(!accs.length) return; form({title:"جرد الخزنة",fields:[{k:"acc",label:"الحساب",type:"select",opts:accs,val:accs[0][0]},{k:"date",label:"تاريخ الجرد",type:"date",val:today(),half:true},{k:"counted",label:"المبلغ الفعلي الموجود",type:"money",val:"",half:true},{k:"note",label:"ملاحظة",val:""}],
  submit:v=>{ const a=accOf(L,v.acc); const c=accCur(a); const counted=parseMoney(v.counted,c,false); const expected=balances(L,v.date)[v.acc]||0; const N=clone(L); N.counts.push(stamp({id:uid(),accountId:v.acc,date:v.date,counted,expected,diff:counted-expected,note:v.note.trim()})); closeModal(); commit(N,counted===expected?"الجرد مطابق للرصيد":"تم تسجيل الجرد — يوجد فرق"); }}); };
ACT.exchange=()=>{ const accs=accOpts(); if(accs.length<2) return toast("تحتاج حسابين بعملتين مختلفتين"); form({title:"صرف عملة",fields:[{k:"from",label:"من حساب",type:"select",opts:accs,val:accs[0][0]},{k:"out",label:"المبلغ المخصوم",type:"money",val:"",half:true},{k:"to",label:"إلى حساب",type:"select",opts:accs,val:accs[1][0]},{k:"inn",label:"المبلغ المستلم",type:"money",val:"",half:true},{k:"date",label:"التاريخ",type:"date",val:today()}],
  submit:v=>{ const a=accOf(L,v.from), b=accOf(L,v.to); if(a.id===b.id||accCur(a)===accCur(b)) throw new Error("اختر حسابين بعملتين مختلفتين"); const o=parseMoney(v.out,accCur(a)), i=parseMoney(v.inn,accCur(b)); const xid=uid(); const rate=(i/scale(accCur(b)))/(o/scale(accCur(a)));
   let N=opSaveMovement(L,{type:"expense",date:v.date,accountId:a.id,amount:o,category:"صرف عملة",party:"صرف عملة",method:"كاش",note:"إلى "+accCur(b)+" بسعر "+rate.toFixed(4),exchangeId:xid,fxRate:rate});
   N=opSaveMovement(N,{type:"income",date:v.date,accountId:b.id,amount:i,category:"صرف عملة",party:"صرف عملة",method:"كاش",note:"من "+accCur(a)+" بسعر "+rate.toFixed(4),exchangeId:xid,fxRate:rate}); closeModal(); commit(N,"تم تسجيل صرف العملة"); }}); };
