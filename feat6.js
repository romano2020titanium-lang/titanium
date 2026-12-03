"use strict";
/* feat6 — أربع إضافات: بيانات ناقصة · بحث بالصوت · تنبيه النسخة القديمة · سقف شهري لكل بند */
(function () {
  const cur0 = () => (typeof orgCurF === "function" ? orgCurF(L) : orgCur());
  const nm = t => (typeof vN === "function" ? vN(t) : String(t || "").replace(/\s+/g, " ").trim());

  /* ============ ١) بيانات ناقصة ============ */
  function missList() {
    return L.transactions.filter(t => !t.voided).filter(t => {
      const noCat = !String(t.category || "").trim();
      const noParty = t.type !== "transfer" && !String(t.party || "").trim();
      return noCat || noParty;
    });
  }

  function missRow(t) {
    const c = movCur(L, t) || cur0(),
      noCat = !String(t.category || "").trim(),
      noParty = t.type !== "transfer" && !String(t.party || "").trim();
    return '<div class="row"><div class="dot">' + (typeIcon[t.type] || "") + '</div><div class="main"><b>' +
      esc(t.party || (noParty ? "بدون اسم" : "—")) + '</b><small>' + dshow(t.date) + " · " +
      esc(t.category || (noCat ? "بدون بند" : "—")) + " · " + money(t.amount, c) + "</small>" +
      '<div class="chips" style="margin:6px 0 0">' + (noCat ? '<span class="chip no">البند ناقص</span>' : "") +
      (noParty ? '<span class="chip no">الطرف ناقص</span>' : "") + "</div></div>" +
      '<button class="btn sec sm" data-act="fixmov" data-id="' + t.id + '">كمّل</button></div>';
  }

  function missingView() {
    const list = missList().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    let h = "<h1>بيانات ناقصة" + (list.length ? " (" + AR(list.length) + ")" : "") + "</h1>";
    h += '<div class="card"><p class="mute" style="font-size:13.5px;line-height:1.8;margin:0">كل حركة من غير بند أو من غير اسم الطرف بتظهر هنا لحد ما تكمّلها. دوس «كمّل» وحدّد البند أو اكتب الاسم — الحركة نفسها مش بتتغير، بس الخانة الناقصة بتتعبّى.</p></div>';
    if (!list.length) return h + '<div class="card"><div class="empty">تمام — مفيش حركات ناقصة.</div></div>';
    h += '<div class="card">' + list.slice(0, 200).map(missRow).join("") + "</div>";
    if (list.length > 200) h += '<p class="mute">بيظهر أول ٢٠٠ من ' + AR(list.length) + " حركة.</p>";
    return h;
  }

  ACT.fixmov = e => {
    const t = L.transactions.find(x => x.id === e.id);
    if (!t) return toast("الحركة مش موجودة");
    movForm(t);
  };

  (function () {
    const entry = ["missing", "بيانات ناقصة", ICONS.warn];
    if (!PAGES.some(p => p[0] === "missing")) {
      const i = PAGES.findIndex(p => p[0] === "moves");
      PAGES.splice(i + 1, 0, entry);
    }
    try { if (typeof PAGES_ALL !== "undefined" && PAGES_ALL && !PAGES_ALL.some(p => p[0] === "missing")) PAGES_ALL.splice(PAGES_ALL.findIndex(p => p[0] === "moves") + 1, 0, entry); } catch (e) { }
    window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
    window.EXTRA_VIEWS.missing = missingView;
  })();

  /* ============ ٢) بحث بالصوت ============ */
  const VS_FILL = ["اقلبلي", "قلبلي", "هات", "هاتلي", "وريني", "ورّيني", "اعرض", "اعرضلي", "عرض",
    "بحث", "ابحث", "دور", "عن", "علي", "على", "فى", "في", "حركات", "حركة", "الحركات", "حركه",
    "حساب", "حسابات", "شوف", "لي", "كل", "اللي", "بتاع", "بتاعة", "الشهر", "شهر", "سنة", "الفترة"];

  function vsStrip(text) {
    let s = " " + nm(text) + " ";
    for (const w of VS_FILL) s = s.split(" " + nm(w) + " ").join(" ");
    return s.replace(/\s+/g, " ").trim();
  }

  function vsBest(q) {
    const qn = nm(q), qa = alNorm(nm(q));
    if (!qn) return "";
    let pool = [];
    try { pool = partyList().concat(catList()); } catch (e) { pool = []; }
    const hit = pool.find(p => nm(p) === qn) || pool.find(p => alNorm(nm(p)) === qa) ||
      pool.find(p => nm(p).indexOf(qn) === 0) || pool.find(p => alNorm(nm(p)).indexOf(qa) === 0) ||
      pool.find(p => nm(p).indexOf(qn) >= 0) || pool.find(p => alNorm(nm(p)).indexOf(qa) >= 0) ||
      pool.find(p => qn.indexOf(nm(p)) >= 0 && nm(p).length > 2);
    return hit || q;
  }

  function vsMonth(text) {
    const s = nm(text);
    const mi = MONTHS.findIndex(m => s.indexOf(nm(m)) >= 0);
    if (mi < 0) return null;
    let y = today().slice(0, 4);
    const my = /(20\d{2})/.exec(s);
    if (my) y = my[1];
    const mm = String(mi + 1).padStart(2, "0");
    const last = new Date(+y, mi + 1, 0).getDate();
    return { from: y + "-" + mm + "-01", to: y + "-" + mm + "-" + String(last).padStart(2, "0"), label: MONTHS[mi] + " " + y };
  }

  const VS_TYPE = ["مصاريف", "مصروفات", "مصروف", "مدفوعات", "مدفوع", "صرف", "خرج", "واردات", "وارد", "ايرادات", "ايراد", "دخل", "محصل", "تحصيل", "قبض"];

  function vsParse(text) {
    const toks = nm(text).split(" ").filter(Boolean);
    const stop = new Set(VS_FILL.map(nm).concat(VS_TYPE.map(nm)).concat(MONTHS.map(nm)));
    const sAll = nm(text);
    let type = "";
    if (/(مصاريف|مصروف|مدفوع|صرف|خرج)/.test(sAll)) type = "expense";
    else if (/(وارد|ايراد|دخل|محصل|تحصيل|قبض)/.test(sAll)) type = "income";
    const mon = vsMonth(text);
    const rest = toks.filter(t => !stop.has(t) && !/^20\d{2}$/.test(t)).join(" ").trim();
    const q = vsBest(rest);
    return { type: type, from: mon ? mon.from : "", to: mon ? mon.to : "", q: q || "", monthLabel: mon ? mon.label : "" };
  }

  function vsRun(text) {
    const r = vsParse(text);
    if (!r.q && !r.type && !r.from) return toast("ما فهمتش الطلب، جرّب: «اقلبلي حركات أحمد» أو «مصاريف كهربا»");
    V.mvF.q = r.q; V.mvF.type = r.type; V.mvF.from = r.from; V.mvF.to = r.to; V.mvF.acc = "";
    go("moves");
    const parts = [];
    if (r.q) parts.push("«" + r.q + "»");
    if (r.type) parts.push(TYPE_NAME[r.type] || r.type);
    if (r.monthLabel) parts.push(r.monthLabel);
    toast("ببحث عن: " + parts.join(" · "));
  }

  ACT.voicesearch = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      const txt = prompt("الصوت مش مدعوم على المتصفح ده. اكتب اللي عايز تبحث عنه:", "");
      if (txt) vsRun(txt);
      return;
    }
    const rec = new SR();
    rec.lang = "ar-EG"; rec.interimResults = false; rec.maxAlternatives = 1;
    toast("اتكلم دلوقتي: «اقلبلي حركات أحمد»");
    rec.onresult = ev => {
      const txt = ev.results[0][0].transcript;
      toast("سمعت: " + txt);
      setTimeout(() => vsRun(txt), 350);
    };
    rec.onerror = () => toast("لم أسمع جيدًا، جرّب تاني");
    try { rec.start(); } catch (e) { toast("الميكروفون غير متاح"); }
  };

  /* مطابقة تتجاهل «ال» في أول الكلمة على الطرفين — تُستخدم في البحث المكتوب والصوت */
  function alNorm(s) {
    return String(s || "").toLowerCase().split(/\s+/).map(w => w.replace(/^ال/, "")).join(" ").trim();
  }

  function mvHit(tx, q) {
    const a = alNorm(q);
    if (!a) return true;
    return alNorm((tx.party || "") + " " + (tx.category || "") + " " + (tx.note || "")).indexOf(a) >= 0;
  }

  movesView = function () {
    const f = V.mvF;
    const q = String(f.q || "").trim();
    let rows = L.transactions.slice().sort(cmpMov);
    rows = rows.filter(e => (!f.type || e.type === f.type) && (!f.acc || e.accountId === f.acc || e.toAccountId === f.acc) &&
      (!f.from || e.date >= f.from) && (!f.to || e.date <= f.to) && mvHit(e, q));
    const shown = rows.slice(0, 200);
    return '<h1>الحركات المالية</h1><div class="btns"><button class="btn" data-act="addmov" data-t="income">+ أموال واردة</button>' +
      '<button class="btn sec" data-act="addmov" data-t="expense">− دفع أموال</button>' +
      '<button class="btn sec" data-act="addmov" data-t="transfer">⇄ تحويل</button>' +
      '<button class="btn sec" data-act="addmovvoice">تسجيل بالصوت</button>' +
      '<button class="btn sec" data-act="voicesearch">' + (ICONS.mic || "🎤") + ' بحث بالصوت</button></div>' +
      '<div class="bar"><input id="mvq" placeholder="بحث بالاسم أو البند" value="' + esc(f.q) + '"><select id="mvt"><option value="">كل الأنواع</option>' +
      Object.entries(TYPE_NAME).map(([k, v]) => '<option value="' + k + '"' + (f.type === k ? " selected" : "") + ">" + v + "</option>").join("") +
      '</select><select id="mva"><option value="">كل الحسابات</option>' +
      accOpts().map(o => '<option value="' + o[0] + '"' + (f.acc === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") +
      '</select></div><div class="bar"><input id="mvf" class="dateIn" dir="ltr" inputmode="numeric" placeholder="من: يوم/شهر/سنة" value="' + dIn(f.from) + '">' +
      '<input id="mvto" class="dateIn" dir="ltr" inputmode="numeric" placeholder="إلى: يوم/شهر/سنة" value="' + dIn(f.to) + '"></div>' +
      '<div class="card">' + movRows(shown) + (rows.length > shown.length ? '<div class="empty">يظهر أحدث ٢٠٠ حركة من ' + AR(rows.length) + " — استخدم البحث أو التقارير</div>" : "") + "</div>";
  };

  /* ============ ٣) تنبيه النسخة الاحتياطية القديمة ============ */
  const BK_KEY = "tit_bk_seen", BK_DAYS = 3;
  let bkRan = false, bkNote = "";

  function bkSeen() {
    try { return JSON.parse(localStorage.getItem(BK_KEY) || "null"); } catch (e) { return null; }
  }

  function bkState() {
    if (!cfg) return { level: "skip" };
    const drv = window.__drive;
    if (!drv || !drv.on()) return { level: "off" };
    const seen = bkSeen();
    if (!seen || !seen.name) return { level: "none" };
    const d = String(seen.name).slice(5, 15);
    const ms = Date.parse(d + "T00:00:00");
    if (!ms) return { level: "none" };
    const days = Math.floor((Date.now() - ms) / 864e5);
    if (days > BK_DAYS) return { level: "old", days: days, date: d };
    return { level: "ok", days: days, date: d };
  }

  function bkText(st) {
    if (st.level === "off") return { t: "النسخ الاحتياطي التلقائي مش شغال", d: "الجهاز ده مربوط بطريقة قديمة من غير الدرايف، فمفيش نسخة يومية بتتحفظ. اربط الدرايف عشان تتحفظ نسخة كل يوم في حسابك.", btn: "اربط الدرايف", act: "driveconnect" };
    if (st.level === "none") return { t: "مفيش نسخة احتياطية على الدرايف", d: "البرنامج مربوط بالدرايف بس لسه مفيش نسخة محفوظة. اعمل مزامنة عشان تتحفظ أول نسخة.", btn: "زامن الآن", act: "syncnow" };
    if (st.level === "old") return { t: "آخر نسخة احتياطية بقالها " + AR(st.days) + " يوم", d: "آخر نسخة محفوظة بتاريخ " + dshow(st.date) + ". افتح البرنامج وانت متصل بالإنترنت وسيب المزامنة تحفظ نسخة النهاردة.", btn: "زامن الآن", act: "syncnow" };
    return null;
  }

  function bkCard() {
    const st = bkState(), x = bkText(st);
    if (!x) return "";
    return '<div class="card alertc" style="border:1px solid #b8863b"><b>' + ICONS.warn + " " + x.t + '</b><div style="margin:6px 0;font-size:14px;line-height:1.9">' + x.d + '</div><button class="btn sm" data-act="' + x.act + '">' + x.btn + "</button></div>";
  }

  async function bkCheck() {
    const drv = window.__drive;
    if (!cfg || !drv || !drv.on() || !navigator.onLine) return;
    try {
      const res = await drv.dfetch(drv.API + "/files?spaces=appDataFolder&q=" + encodeURIComponent("name contains 'snap-'") + "&fields=files(id,name)&pageSize=100");
      const j = await res.json();
      const names = (j.files || []).map(f => String(f.name || "")).filter(n => /^snap-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
      const before = JSON.stringify(bkSeen());
      if (names.length) localStorage.setItem(BK_KEY, JSON.stringify({ name: names[names.length - 1], at: Date.now() }));
      else localStorage.setItem(BK_KEY, JSON.stringify({ name: "", at: Date.now() }));
      if (JSON.stringify(bkSeen()) !== before && (V.page === "home" || V.page === "settings")) render();
    } catch (e) { /* الشبكة أو الصلاحية — نسيب التنبيه على آخر معلومة محفوظة */ }
  }

  /* ============ ٤) سقف شهري لكل بند ============ */
  function monthSpent(cat, month, c) {
    let s = 0;
    for (const t of L.transactions) {
      if (t.voided || t.type !== "expense") continue;
      if (String(t.date).slice(0, 7) !== month) continue;
      if (String(t.category || "") !== String(cat)) continue;
      if (movCur(L, t) !== c) continue;
      s += t.amount;
    }
    return s;
  }

  function capYear() { return String(V.byear || today().slice(0, 4)); }

  function capRows() {
    const c = cur0(), m = thisMonth(), y = capYear();
    return L.budgets.filter(b => String(b.year) === y).map(b => {
      const cap = +b.monthly || 0, spent = monthSpent(b.category, m, c);
      return { b: b, cap: cap, spent: spent, pct: cap ? spent / cap : 0 };
    }).sort((a, b) => b.pct - a.pct);
  }

  function capOver() {
    return capRows().filter(r => r.cap > 0 && r.spent > r.cap);
  }

  function capSection() {
    const rows = capRows(), c = cur0(), m = MONTHS[+thisMonth().slice(5) - 1];
    let h = '<div class="sect"><h2>السقف الشهري</h2><button class="btn sm" data-act="capadd">+ سقف</button></div><div class="card">';
    if (!rows.length) {
      h += '<div class="empty">لسه مفيش بنود ميزانية للسنة دي. أضف بند ميزانية الأول، وبعدها تحدد له سقف شهري.</div>';
    } else {
      h += rows.map(r => {
        const cls = r.pct > 1 ? "over" : r.pct >= .8 ? "warn" : "";
        const right = r.cap ? '<span class="' + (r.pct > 1 ? "neg" : r.pct >= .9 ? "warn" : "") + '">' + AR(Math.round(r.pct * 100)) + "٪</span>" : '<span class="mute">بدون سقف</span>';
        return '<div style="padding:10px 2px;border-bottom:1px solid var(--line)">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>' + esc(r.b.category) + "</b>" + right + "</div>" +
          '<small class="mute">صرفت في ' + esc(m) + ": " + money(r.spent, c) + (r.cap ? " من " + money(r.cap, c) : "") + "</small>" +
          (r.cap ? '<div class="pbar ' + cls + '"><i style="width:' + Math.min(100, Math.round(r.pct * 100)) + '%"></i></div>' : "") +
          '<div class="btns" style="margin-top:8px"><button class="btn sec sm" data-act="capset" data-id="' + r.b.id + '">' + (r.cap ? "تعديل السقف" : "حدّد سقف") + "</button></div></div>";
      }).join("");
    }
    h += '</div><p class="mute" style="font-size:13px">السقف الشهري فوق الميزانية السنوية: الميزانية تقول لك صرفت قد إيه في السنة، والسقف ينبهك أول ما صرف الشهر يعدّي الحد اللي حددته للبند.</p>';
    return h;
  }

  function capForm(b) {
    const c = cur0();
    form({
      title: "سقف شهري — " + b.category,
      fields: [{
        k: "monthly", label: "أقصى مبلغ تصرفه في الشهر (" + c + ")", type: "money",
        val: b.monthly ? money2input(b.monthly, c) : "", ph: "مثال ٢٠٠٠"
      }],
      submit: v => {
        const raw = String(v.monthly || "").trim();
        const amt = raw ? chkMoney(parseMoney(raw, c)) : 0;
        const s = clone(L), x = s.budgets.find(z => z.id === b.id);
        if (!x) throw new Error("البند مش موجود");
        if (amt) x.monthly = amt; else delete x.monthly;
        stamp(x);
        closeModal();
        commit(s, amt ? "تم حفظ السقف الشهري" : "تم إلغاء السقف");
      },
      extra: b.monthly ? [{
        label: "إلغاء السقف", cls: "sec", fn: () => {
          const s = clone(L), x = s.budgets.find(z => z.id === b.id);
          if (x) { delete x.monthly; stamp(x); }
          closeModal(); commit(s, "تم إلغاء السقف");
        }
      }] : []
    });
  }

  ACT.capset = e => {
    const b = L.budgets.find(x => x.id === e.id);
    if (b) capForm(b);
  };

  ACT.capadd = () => {
    const y = capYear();
    const opts = L.budgets.filter(b => String(b.year) === y).map(b => [b.id, b.category + (b.monthly ? " — سقف " + money(b.monthly, cur0()) : "")]);
    if (!opts.length) return toast("أضف بند ميزانية الأول من «الصناديق والميزانية»");
    form({
      title: "سقف شهري لبند",
      fields: [{ k: "id", label: "البند", type: "select", opts: opts, val: opts[0][0] }],
      submit: v => {
        const b = L.budgets.find(x => x.id === v.id);
        closeModal();
        if (b) capForm(b);
      }
    });
  };

  ACT.capshow = () => go("funds");

  /* ---- ربط الأربع إضافات بواجهة البرنامج ---- */
  const _fundsView = fundsView;
  window.EXTRA_VIEWS.funds = function () {
    let h = _fundsView();
    try { h += capSection(); } catch (e) { }
    return h;
  };

  const _home5 = homeView;
  homeView = function () {
    let h = _home5();
    try {
      const over = capOver(), c = cur0();
      if (over.length) {
        h = '<div class="card alertc" style="border:1px solid #b8863b"><b>' + ICONS.warn + " عدّيت السقف الشهري في " + AR(over.length) + ' بند</b><div style="margin:6px 0;font-size:14px;line-height:1.9">' +
          over.slice(0, 5).map(r => esc(r.b.category) + " — " + money(r.spent, c) + " من " + money(r.cap, c)).join("<br>") +
          (over.length > 5 ? " وغيره" : "") + '</div><button class="btn sm" data-act="capshow">اعرض البنود</button></div>' + h;
      }
    } catch (e) { }
    try {
      const miss = missList().length;
      if (miss) h = '<div class="card"><b>فيه ' + AR(miss) + ' حركة ناقصة البيانات</b><div style="margin:6px 0;font-size:14px;line-height:1.9">حركات من غير بند أو من غير اسم الطرف.</div><button class="btn sm sec" data-act="gomissing">اعرضها وكمّلها</button></div>' + h;
    } catch (e) { }
    try { h = bkCard() + h; } catch (e) { }
    return h;
  };
  ACT.gomissing = () => go("missing");

  const _settings5 = settingsView;
  settingsView = function () {
    let h = _settings5();
    try {
      const st = bkState(), x = bkText(st);
      const line = x ? '<p class="' + (st.level === "ok" ? "mute" : "") + '" style="font-size:13.5px;line-height:1.8">' + ICONS.warn + " " + x.t + " — " + x.d + "</p>"
        : '<p class="mute" style="font-size:13.5px;line-height:1.8">' + ICONS.ok + " آخر نسخة احتياطية على الدرايف: " + dshow(st.date) + " (بقالها " + AR(st.days) + " يوم).</p>";
      const marker = "آخر ٣٠ يومًا).</p>";
      if (h.indexOf(marker) >= 0) h = h.replace(marker, "آخر ٣٠ يومًا)." + line);
      else h += '<div class="card">' + line + "</div>";
    } catch (e) { }
    return h;
  };

  /* تنبيه فوري لو حركة صرف عدّت السقف */
  const _commit5 = commit;
  commit = function (t, e) {
    let before = [];
    try { before = capOver().map(r => r.b.id); } catch (err) { before = []; }
    _commit5(t, e);
    try {
      const after = capOver().filter(r => before.indexOf(r.b.id) < 0);
      if (after.length) {
        const c = cur0();
        setTimeout(() => toast("تنبيه: " + after.map(r => r.b.category + " عدّى السقف (" + money(r.spent, c) + " من " + money(r.cap, c) + ")").join(" · ")), 900);
      }
    } catch (err) { }
  };

  window.__f6 = { alNorm: alNorm, mvHit: mvHit, vsParse: vsParse, vsRun: vsRun, capRows: capRows, capOver: capOver, missList: missList, bkState: bkState, capSection: capSection, bkCheck: bkCheck };

  const _after5 = window.afterRender;
  window.afterRender = function () {
    if (typeof _after5 === "function") _after5.apply(this, arguments);
    if (!bkRan) {
      bkRan = true;
      setTimeout(bkCheck, 1500);
    }
  };
})();
