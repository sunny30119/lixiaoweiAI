// =====================================================
// Flow：網頁的「流程管家」（B 組）
// -----------------------------------------------------
// 負責：登入狀態、剩餘次數、跟 Apps Script 中間人溝通、
//       找課程（先找老師手寫的，沒有才請 AI 做）、本機學習進度、
//       「我還是不會」「這裡怪怪的」、測驗紀錄。
// 畫面（按鈕、對話框）由 UI 組負責，UI 只要呼叫這裡的函式就好。
//
// 規則：所有函式失敗時都回傳 { ok:false, error:"給學生看的中文訊息" }，不會丟出錯誤。
//
// 測試模式：連線網址填 mock（或網頁網址後面加 ?api=mock）→ 不連網，用假資料跑完整流程。
//   測試帳號：班級 901、座號隨便、通行碼 1234（每天 3 次）
//             班級「老師」、通行碼 test（不限次數）
// =====================================================

(function () {
  "use strict";

  // ---------- 存在這台裝置上的資料（localStorage）的名字 ----------
  const KEY_USER = "tutorUser";          // 登入的人（含通行碼，只存在學生自己的裝置）
  const KEY_URL = "tutorUrl";            // 手動設定的中間人網址
  const KEY_PROGRESS = "tutorProgress";  // 學習進度
  const KEY_WEIRD = "weirdReports";      // 「這裡怪怪的」本機備份（沿用舊名字）

  // 有些瀏覽器（無痕模式）不能用 localStorage，包起來才不會整頁壞掉
  function loadJSON(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v === null || v === undefined ? fallback : v; }
    catch (e) { return fallback; }
  }
  function saveJSON(key, value) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* 存不了就算了，不影響上課 */ }
  }
  function loadText(key) { try { return localStorage.getItem(key) || ""; } catch (e) { return ""; } }

  // ---------- 事件：UI 用 Flow.on("remaining", fn) 訂閱 ----------
  const listeners = {};
  function on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); return fn; }
  function off(name, fn) { listeners[name] = (listeners[name] || []).filter(f => f !== fn); }
  function emit(name, data) {
    (listeners[name] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });
  }

  const STYLES = ["teacher", "gossip"];
  const MODES = ["learn", "review"];
  function okStyle(s) { return STYLES.indexOf(s) >= 0 ? s : "teacher"; }
  function okMode(m) { return MODES.indexOf(m) >= 0 ? m : "learn"; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  // =====================================================
  // 連線網址
  // =====================================================
  // 優先順序：網址列 ?api=mock → 手動設定成 mock → config.js 的 TUTOR_API_URL → 手動設定的網址
  function apiUrl() {
    try {
      const q = new URLSearchParams((window.location && window.location.search) || "").get("api");
      if (q) return q.trim();
    } catch (e) {}
    const saved = loadText(KEY_URL).trim();
    if (saved === "mock") return "mock";
    return (window.TUTOR_API_URL || saved || "").trim();
  }
  // 連線設定視窗用：存手動網址（空字串＝清掉）
  function setApiUrl(url) {
    try { url ? localStorage.setItem(KEY_URL, String(url).trim()) : localStorage.removeItem(KEY_URL); } catch (e) {}
  }
  function isMock() { return apiUrl() === "mock"; }

  // =====================================================
  // 登入
  // =====================================================
  function rawUser() { return loadJSON(KEY_USER, null); }
  // 給 UI 看的使用者資料（不含通行碼）
  function user() {
    const u = rawUser();
    if (!u) return null;
    return { cls: u.cls, seat: u.seat, isTeacher: !!u.isTeacher, remaining: u.remaining === undefined ? null : u.remaining };
  }

  function setRemaining(n) {
    const u = rawUser();
    if (!u) return;
    u.remaining = n;
    saveJSON(KEY_USER, u);
    emit("remaining", n);
  }

  function logout() {
    saveJSON(KEY_USER, null);
    emit("user", null);
  }

  // 被中間人說「通行碼不對／要重新登入」時
  function kickOut() {
    saveJSON(KEY_USER, null);
    emit("user", null);
    emit("needLogin");
  }

  async function login(cls, seat, pass) {
    cls = String(cls || "").trim(); seat = String(seat || "").trim(); pass = String(pass || "").trim();
    if (!cls) return { ok: false, error: "請輸入班級" };
    if (!apiUrl()) return { ok: false, error: "還沒設定連線網址" };
    const r = await call({ action: "login", cls, seat, pass }, { noAuth: true });
    if (!r.ok) return { ok: false, error: r.error || "登入失敗" };
    const u = { cls: r.user.cls, seat: r.user.seat, pass, isTeacher: !!r.user.isTeacher,
      remaining: r.remaining === undefined ? null : r.remaining };
    saveJSON(KEY_USER, u);
    emit("user", user());
    emit("remaining", u.remaining);
    return { ok: true, user: user(), remaining: u.remaining };
  }

  // 網頁打開時悄悄確認一次登入還有效，順便更新剩餘次數（老師改了通行碼會觸發 needLogin）
  async function refreshLogin() {
    const u = rawUser();
    if (!u || !apiUrl()) return { ok: false, error: "還沒登入" };
    const r = await call({ action: "login" });
    return r.ok ? { ok: true, user: user(), remaining: r.remaining } : { ok: false, error: r.error };
  }

  // =====================================================
  // 跟中間人講話（所有動作都經過這裡）
  // =====================================================
  async function call(payload, opt) {
    opt = opt || {};
    const url = apiUrl();
    if (!url) return { ok: false, error: "還沒設定連線網址" };
    const u = rawUser() || {};
    const body = Object.assign({}, payload);
    if (!opt.noAuth && payload.action !== "ping") {
      if (!rawUser()) { emit("needLogin"); return { ok: false, error: "請先登入", needLogin: true }; }
      body.cls = u.cls; body.seat = u.seat; body.pass = u.pass;
    }

    let res;
    try {
      if (url === "mock") res = await Mock.handle(body);
      else res = await postJSON(url, body);
    } catch (e) {
      res = { ok: false, error: e && e.name === "AbortError" ? "等太久了，AI 可能在塞車，請再試一次" : "連不上，請檢查網路或連線設定" };
    }
    if (!res || typeof res !== "object") res = { ok: false, error: "中間人回傳的資料看不懂" };
    if (res.ok === false && !res.error) res.error = "發生錯誤，請再試一次";

    // 剩餘次數有變 → 通知 UI；被要求重新登入 → 清掉登入並通知 UI
    if (res.remaining !== undefined && !opt.noAuth) setRemaining(res.remaining);
    if (res.needLogin && !opt.noAuth) kickOut();
    return res;
  }

  // 用 text/plain 送，Apps Script 才收得到（不會被瀏覽器的跨網域檢查擋下來）
  async function postJSON(url, body) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 120000) : null;   // 最多等 2 分鐘
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
        signal: ctrl ? ctrl.signal : undefined,
      });
      return await r.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function ping() {
    const r = await call({ action: "ping" }, { noAuth: true });
    return r.ok ? { ok: true, message: r.message || "連線成功！" } : { ok: false, error: r.error };
  }

  // =====================================================
  // 課程資料（A 組的 window.CURRICULUM）
  // =====================================================
  function curriculum() { return window.CURRICULUM || null; }

  // 把全部的節攤平成一條清單，方便找「下一節」
  function allSections() {
    const out = [];
    const c = curriculum();
    if (!c || !Array.isArray(c.grades)) return out;
    c.grades.forEach(g => (g.chapters || []).forEach(ch => (ch.sections || []).forEach(s => out.push({ grade: g, chapter: ch, section: s }))));
    return out;
  }

  function findSection(sectionId) {
    return allSections().find(x => x.section.id === sectionId) || null;
  }

  // 同一個年級裡的下一節；最後一節回傳 null
  function nextSection(sectionId) {
    const list = allSections();
    const i = list.findIndex(x => x.section.id === sectionId);
    if (i < 0 || i + 1 >= list.length) return null;
    return list[i + 1].grade === list[i].grade ? list[i + 1].section.id : null;
  }

  // 要送給 AI 的「這一節的老師教材」：節的資料，加上章名、科目、年級（AI 才知道在教什麼）
  function outlineFor(found) {
    const o = clone(found.section);
    o.chapterTitle = found.chapter.title;
    o.chapterNo = found.chapter.no;
    o.subject = found.chapter.subject || "";
    o.gradeName = found.grade.name;
    return o;
  }

  // =====================================================
  // 找課程：先找老師手寫的（lessons/*.js），沒有才請中間人做（中間人有快取）
  // =====================================================
  function findHandLesson(sectionId, mode) {
    const all = window.LESSONS || {};
    const fits = l => l && Array.isArray(l.steps) && (l.mode || "learn") === mode;
    if (fits(all[sectionId]) && (!all[sectionId].sectionId || all[sectionId].sectionId === sectionId)) return all[sectionId];
    return Object.keys(all).map(k => all[k]).find(l => fits(l) && l.sectionId === sectionId) || null;
  }

  // 預先做好的課（lessons/index.js 有列的）：點到才去下載那一個檔案
  const fileLoads = {};
  function hasLessonFile(sectionId, mode) {
    const list = (window.LESSON_FILES || {})[sectionId];
    return Array.isArray(list) && list.indexOf(mode) >= 0;
  }
  function loadLessonFile(sectionId, mode) {
    if (!hasLessonFile(sectionId, mode)) return Promise.resolve(false);
    const key = sectionId + "." + mode;
    if (fileLoads[key]) return fileLoads[key];
    // 版本號跟著 flow.js 的網址走，更新網站時學生不會拿到舊課
    const me = document.querySelector('script[src*="app/flow.js"]');
    const ver = me && /[?&]v=([^&]+)/.exec(me.getAttribute("src"));
    const src = "lessons/" + encodeURIComponent(sectionId) + "." + mode + ".js" + (ver ? "?v=" + ver[1] : "");
    fileLoads[key] = new Promise(resolve => {
      const tag = document.createElement("script");
      let done = false;
      const finish = ok => { if (done) return; done = true; clearTimeout(timer); if (!ok) delete fileLoads[key]; resolve(ok); };
      const timer = setTimeout(() => finish(false), 10000);   // 10 秒還沒下載好就放棄，改請 AI 做
      tag.onload = () => finish(true);
      tag.onerror = () => finish(false);
      tag.src = src;
      document.head.appendChild(tag);
    });
    return fileLoads[key];
  }

  async function loadLesson(sectionId, mode, style) {
    try {
      mode = okMode(mode); style = okStyle(style);
      if (!findHandLesson(sectionId, mode)) await loadLessonFile(sectionId, mode);
      const hand = findHandLesson(sectionId, mode);
      if (hand) {
        const lesson = clone(hand);   // 複製一份，播放器加步驟時不會改到原本的課
        lesson.source = "teacher"; lesson.sectionId = sectionId; lesson.mode = mode; lesson.style = style;
        lesson.handwritten = true;
        const u = user();
        return { ok: true, lesson, cached: true, handwritten: true, remaining: u ? u.remaining : null };
      }

      const found = findSection(sectionId);
      if (!found) return { ok: false, error: "找不到這一節的資料（" + sectionId + "）" };
      const r = await call({ action: "lesson", sectionId, mode, style, outline: outlineFor(found) });
      if (!r.ok) return { ok: false, error: r.error, needLogin: !!r.needLogin, remaining: r.remaining };
      const lesson = r.lesson || { steps: [] };
      lesson.sectionId = sectionId; lesson.mode = mode; lesson.style = lesson.style || style;
      if (!lesson.title) lesson.title = found.section.title;
      if (!lesson.chapter) lesson.chapter = found.chapter.title + "｜" + (found.section.no || "") + " " + found.section.title;
      return { ok: true, lesson, remaining: r.remaining, cached: !!r.cached };
    } catch (e) {
      console.error(e);
      return { ok: false, error: "載入課程時出了問題，請再試一次" };
    }
  }

  // context = 最近對話 [{ role:"me"|"tutor", text }]
  function cleanContext(context) {
    return (Array.isArray(context) ? context : []).slice(-8)
      .map(t => ({ role: t && t.role === "me" ? "me" : "tutor", text: String((t && t.text) || "").slice(0, 300) }));
  }

  async function ask(question, context, style) {
    question = String(question || "").trim();
    if (!question) return { ok: false, error: "請先打字輸入問題" };
    const r = await call({ action: "ask", question: question.slice(0, 1000), context: cleanContext(context), style: okStyle(style) });
    if (!r.ok) return { ok: false, error: r.error, needLogin: !!r.needLogin, remaining: r.remaining };
    const lesson = r.lesson || { steps: [] };
    lesson.mode = "ask"; lesson.style = lesson.style || okStyle(style);
    return { ok: true, lesson, remaining: r.remaining };
  }

  // 「我還是不會」：回傳要接在後面的新步驟 steps
  async function stuck(question, context, style) {
    const r = await call({ action: "stuck", question: String(question || "").slice(0, 1000), context: cleanContext(context), style: okStyle(style) });
    if (!r.ok) return { ok: false, error: r.error, needLogin: !!r.needLogin, remaining: r.remaining };
    const steps = (r.lesson && r.lesson.steps) || [];
    return { ok: true, steps, lesson: r.lesson, remaining: r.remaining };
  }

  // =====================================================
  // 學習進度（只存在這台裝置）：{ sectionId: { done, right, total, lastAt } }
  // =====================================================
  function progress() { return loadJSON(KEY_PROGRESS, {}); }

  function touch(sectionId, change) {
    const all = progress();
    const p = all[sectionId] || { done: false, right: 0, total: 0, lastAt: null };
    change(p);
    p.lastAt = new Date().toISOString();
    all[sectionId] = p;
    saveJSON(KEY_PROGRESS, all);
    emit("progress", { sectionId, progress: p });
    return p;
  }

  // 每答一題呼叫一次。q（題目文字）可省略。會同步回傳，送中間人在背後慢慢送。
  function recordQuiz(sectionId, correct, q) {
    try {
      let p = null;
      if (sectionId) p = touch(sectionId, x => { x.total += 1; if (correct) x.right += 1; });
      if (rawUser() && apiUrl()) {
        call({ action: "quiz", sectionId: sectionId || "", correct: !!correct, q: String(q || "").slice(0, 200) })
          .catch(() => {});
      }
      return { ok: true, progress: p };
    } catch (e) {
      return { ok: false, error: "成績沒記到，不影響上課" };
    }
  }

  function markDone(sectionId) {
    if (!sectionId) return { ok: false, error: "沒有指定哪一節" };
    return { ok: true, progress: touch(sectionId, x => { x.done = true; }) };
  }

  // 「這裡怪怪的」：info = { sectionId, step, text, note, title }
  // 一定先存在本機；有登入就送到老師的試算表
  async function reportWeird(info) {
    info = info || {};
    const item = {
      sectionId: String(info.sectionId || ""),
      step: Number(info.step) || 0,
      text: String(info.text || "").slice(0, 300),
      note: String(info.note || "").slice(0, 300),
      title: String(info.title || "").slice(0, 60),
      time: new Date().toISOString(),
    };
    const list = loadJSON(KEY_WEIRD, []);
    list.push(item);
    saveJSON(KEY_WEIRD, list.slice(-50));
    if (!rawUser() || !apiUrl()) return { ok: true, saved: "local" };
    const r = await call({ action: "report", sectionId: item.sectionId, step: item.step,
      text: item.title ? "【" + item.title + "】" + item.text : item.text, note: item.note });
    return r.ok ? { ok: true, saved: "server" } : { ok: true, saved: "local", error: r.error };
  }

  // =====================================================
  // 測試模式（mock）：假裝自己是中間人，不連網也能把整個網頁測完
  // =====================================================
  const Mock = (function () {
    let used = 0;                 // 901 帳號今天用了幾次（重新整理網頁就歸零）
    const cache = {};             // 假的「課程快取」
    const log = { quiz: [], report: [] };
    const LIMIT = 3;
    const wait = ms => new Promise(r => setTimeout(r, ms));

    // 一行最多 n 個字，太長就換行（白板文字用）
    function wrap(s, n) {
      s = String(s || ""); n = n || 16;
      const lines = [];
      for (let i = 0; i < s.length; i += n) lines.push(s.slice(i, i + n));
      return lines.slice(0, 3).join("\n");
    }

    // 兩種口氣：同一個內容，換一種說法
    function talk(style, teacherText, gossipText) { return style === "gossip" ? gossipText : teacherText; }

    function first(arr, fallback) { return Array.isArray(arr) && arr.length ? arr[0] : fallback; }

    function learnLesson(o, style) {
      const title = o.title || "這一節";
      const mis = first(o.misconceptions, { wrong: "看起來是這樣，就一定是這樣", right: "要用證據和原理來判斷", why: "眼睛看到的不一定是原因" });
      const concepts = (o.concepts && o.concepts.length ? o.concepts : ["這是測試模式產生的重點一", "這是測試模式產生的重點二"]).slice(0, 3);
      const life = first(o.life, "生活中哪裡會看到這個現象？");
      const drawing = first(o.drawings, "示意圖：用方框和箭頭表示原因和結果");
      const steps = [];

      steps.push({
        say: talk(style, "我們先來猜一猜！關於「" + title + "」，你覺得哪一句是對的？",
          "欸欸你知道嗎？講到「" + title + "」，班上超多人都搞錯！你先猜猜看哪一句才對？"),
        draw: [{ type: "clear" },
          { type: "text", at: [400, 70], text: wrap(title, 14), size: 34, color: "blue", align: "middle" },
          { type: "text", at: [400, 300], text: "先猜，猜錯沒關係！", size: 26, color: "gray", align: "middle" }],
        ask: { q: "下面哪一句正確？", options: [mis.wrong, mis.right], answer: 1,
          right: talk(style, "答對了！我們畫圖看看為什麼。", "厲害喔！你沒被騙到，我們畫出來看。"),
          wrong: talk(style, "很多人都這樣想！這是最常見的迷思：" + (mis.why || ""), "對吧，大家都這樣以為！但其實：" + (mis.why || "")) },
      });

      concepts.forEach((c, i) => {
        const y = 150 + i * 110;
        steps.push({
          say: talk(style, "第 " + (i + 1) + " 個重點：" + c, (i === 0 ? "跟你說喔，" : "還有還有，") + c),
          draw: [
            ...(i === 0 ? [{ type: "clear" }, { type: "text", at: [400, 60], text: "重點整理", size: 32, color: "blue", align: "middle" }] : []),
            { type: "rect", at: [120, y - 40], w: 560, h: 80, color: "black", fill: "lightyellow" },
            { type: "text", at: [400, y + 8], text: wrap(c, 18), size: 22, color: "black", align: "middle" },
            { type: "circle", at: [90, y], r: 18, color: "red", fill: "red" },
          ],
        });
      });

      steps.push({
        say: talk(style, "咦？那這樣不就……「" + mis.wrong + "」也說得通嗎？我們來檢查一下。",
          "欸等等，那你會不會想說「" + mis.wrong + "」？先別急著相信！"),
        draw: [{ type: "clear" },
          { type: "text", at: [400, 120], text: wrap(mis.wrong, 16), size: 28, color: "gray", align: "middle" },
          { type: "line", from: [180, 160], to: [620, 100], color: "red", width: 4 },
          { type: "text", at: [400, 260], text: "真的嗎？", size: 32, color: "red", align: "middle" }],
      });

      steps.push({
        say: talk(style, "我們畫圖重建一次：" + mis.right, "真相是這樣：" + mis.right),
        draw: [{ type: "clear" },
          { type: "text", at: [400, 60], text: "畫圖重建", size: 32, color: "blue", align: "middle" },
          { type: "rect", at: [100, 200], w: 180, h: 90, color: "blue", fill: "lightblue" },
          { type: "arrow", from: [300, 245], to: [480, 245], color: "red" },
          { type: "rect", at: [500, 200], w: 180, h: 90, color: "green", fill: "lightyellow" },
          { type: "text", at: [400, 400], text: wrap(drawing, 18), size: 20, color: "black", align: "middle" }],
      });

      steps.push({
        say: talk(style, "最後換個情境考考你：" + life, "好啦最後一題，生活八卦版：" + life),
        draw: [{ type: "clear" },
          { type: "text", at: [400, 80], text: "換情境再考一題", size: 32, color: "blue", align: "middle" },
          { type: "text", at: [400, 220], text: wrap(life, 16), size: 26, color: "black", align: "middle" }],
        ask: { q: "這個情境要用哪一個想法來解釋？", options: [mis.right, mis.wrong, "跟這一節無關"], answer: 0,
          right: talk(style, "完全正確！", "你根本是這一節的八卦王！"),
          wrong: talk(style, "再想想：" + mis.right, "差一點！記得：" + mis.right) },
      });

      steps.push({
        say: talk(style, "今天的重點整理在白板上了。", "今天的八卦重點都在白板上，記起來喔！"),
        draw: [{ type: "clear" },
          { type: "text", at: [400, 60], text: "今日重點", size: 34, color: "blue", align: "middle" },
          ...concepts.map((c, i) => ({ type: "text", at: [90, 140 + i * 60], text: "①②③"[i] + " " + String(c).slice(0, 26), size: 22, color: i === 0 ? "red" : "black", align: "start" }))],
      });
      return steps;
    }

    function reviewLesson(o, style) {
      const title = o.title || "這一節";
      const concepts = (o.concepts && o.concepts.length ? o.concepts : ["測試重點一", "測試重點二"]).slice(0, 4);
      const traps = (o.misconceptions && o.misconceptions.length ? o.misconceptions : [{ wrong: "測試陷阱", right: "正確說法", why: "因為這是測試" }]).slice(0, 3);
      const steps = [{
        say: talk(style, "考前複習「" + title + "」。先把重點看一遍。", "考前八卦快報！「" + title + "」必考的都在這裡。"),
        draw: [{ type: "clear" },
          { type: "text", at: [400, 60], text: "考前重點", size: 34, color: "blue", align: "middle" },
          ...concepts.map((c, i) => ({ type: "text", at: [80, 140 + i * 60], text: (i + 1) + ". " + String(c).slice(0, 26), size: 22, color: "black", align: "start" }))],
      }, {
        say: talk(style, "常見陷阱：很多人以為「" + traps[0].wrong + "」，其實" + traps[0].right + "。",
          "欸你千萬不要被騙：「" + traps[0].wrong + "」是錯的！真相是" + traps[0].right + "。"),
        draw: [{ type: "clear" },
          { type: "text", at: [400, 60], text: "小心陷阱", size: 34, color: "red", align: "middle" },
          ...traps.map((t, i) => ({ type: "text", at: [80, 150 + i * 90], text: "✗ " + String(t.wrong).slice(0, 24) + "\n✓ " + String(t.right).slice(0, 24), size: 20, color: "black", align: "start" }))],
      }];
      for (let i = 0; i < 3; i++) {
        const t = traps[i % traps.length];
        steps.push({
          say: talk(style, "快問快答第 " + (i + 1) + " 題！", "快問快答第 " + (i + 1) + " 題，來喔來喔！"),
          draw: [{ type: "clear" }, { type: "text", at: [400, 200], text: "快問快答 " + (i + 1) + " / 3", size: 36, color: "blue", align: "middle" }],
          ask: { q: "下面哪一句正確？", options: i % 2 ? [t.right, t.wrong] : [t.wrong, t.right], answer: i % 2 ? 0 : 1,
            right: talk(style, "答對了！", "讚啦！"),
            wrong: talk(style, "我們重講一次：" + t.right + "。" + (t.why || ""), "沒關係，八卦再講一次：" + t.right + "。" + (t.why || "")) },
        });
      }
      steps.push({
        say: talk(style, "複習完成！錯的題目回去再看一次重點。", "複習完畢，你現在可以去跟同學爆料了！"),
        draw: [{ type: "mark", at: [400, 200], r: 60 }],
      });
      return steps;
    }

    function askLesson(q, style) {
      if (/國文|英文|社會|歷史|公民|作文|文言|單字|遊戲|明星/.test(q)) {
        return { title: "這題我不會", chapter: "", source: "ai", refuse: true,
          steps: [{ say: "這個我還沒學會，去問該科老師喔！我可以教你自然和數學。", draw: [] }] };
      }
      return { title: "測試：" + q.slice(0, 10), chapter: "測試模式", source: "ai", steps: [
        { say: talk(style, "這是測試模式的假回答。我們先想想：這題在問什麼？", "欸欸，這是測試模式的假八卦！先想想這題在問什麼？"),
          draw: [{ type: "clear" },
            { type: "text", at: [400, 80], text: "測試模式", size: 34, color: "blue", align: "middle" },
            { type: "text", at: [400, 160], text: wrap(q, 16), size: 22, color: "black", align: "middle" }] },
        { say: talk(style, "提示：先找出題目給的條件。", "偷偷告訴你：先找題目給了什麼條件。"),
          draw: [{ type: "arrow", from: [200, 300], to: [600, 300], color: "red" },
            { type: "text", at: [400, 340], text: "條件 → 答案", size: 22, color: "red", align: "middle" }] },
        { say: talk(style, "選一個答案試試看。", "你猜是哪一個？"),
          draw: [{ type: "mark", at: [400, 300], r: 40 }],
          ask: { q: "測試題：哪一個是正確的？", options: ["甲", "乙", "丙"], answer: 0, right: "對！", wrong: "再想想～" } },
      ] };
    }

    function stuckLesson(style) {
      return { title: "換個講法", source: "ai", steps: [
        { say: talk(style, "換個方式：拿手電筒照球，你從不同位置看球，亮的部分就不一樣。", "欸你回家拿手電筒照一顆球，換位置看，亮的地方會變喔！"),
          draw: [{ type: "clear" },
            { type: "circle", at: [400, 280], r: 60, color: "darkgray", fill: "darkgray" },
            { type: "path", d: "M400,220 A60,60 0 0 0 400,340 Z", color: "orange", fill: "yellow" },
            { type: "text", at: [400, 380], text: "手電筒從左邊照", size: 22, color: "black", align: "middle" }] },
        { say: talk(style, "最後確認一下你懂了沒。", "考你一下，看你有沒有聽懂！"),
          draw: [],
          ask: { q: "球亮的部分會變，是因為？", options: ["我們看的位置不同", "球自己會發光"], answer: 0, right: "對！", wrong: "球不會自己發光喔。" } },
      ] };
    }

    async function handle(p) {
      await wait(typeof window.FLOW_MOCK_DELAY === "number" ? window.FLOW_MOCK_DELAY : 600);
      if (p.action === "ping") return { ok: true, message: "連線成功！（測試模式）" };

      const teacher = p.cls === "老師";
      if (teacher ? p.pass !== "test" : (p.cls !== "901" || p.pass !== "1234")) return { ok: false, error: "通行碼不對", needLogin: true };
      const seat = teacher ? 0 : parseInt(p.seat, 10);
      if (!teacher && !(seat > 0)) return { ok: false, error: "座號要填數字", needLogin: true };
      const remaining = () => (teacher ? null : Math.max(0, LIMIT - used));

      if (p.action === "login") return { ok: true, user: { cls: p.cls, seat, isTeacher: teacher }, remaining: remaining() };
      if (p.action === "quiz") { log.quiz.push(p); return { ok: true }; }
      if (p.action === "report") { log.report.push(p); return { ok: true }; }

      if (p.action === "lesson") {
        const mode = okMode(p.mode), style = okStyle(p.style);
        const key = p.sectionId + "|" + mode + "|" + style;
        if (cache[key]) return { ok: true, lesson: clone(cache[key]), remaining: remaining(), cached: true };  // 快取：不扣次數
        if (!teacher && remaining() <= 0) return { ok: false, error: "今天的 " + LIMIT + " 次已經用完了，明天再來喔！", remaining: 0 };
        if (!teacher) used++;
        const o = p.outline || {};
        const lesson = {
          title: (mode === "review" ? "考前複習：" : "") + (o.title || p.sectionId),
          chapter: (o.chapterTitle || "測試模式") + "｜" + (o.no || "") + " " + (o.title || ""),
          source: "teacher", sectionId: p.sectionId, mode, style,
          steps: mode === "review" ? reviewLesson(o, style) : learnLesson(o, style),
        };
        cache[key] = lesson;
        return { ok: true, lesson: clone(lesson), remaining: remaining(), cached: false };
      }

      if (p.action === "ask" || p.action === "stuck") {
        if (!teacher && remaining() <= 0) return { ok: false, error: "今天的 " + LIMIT + " 次已經用完了，明天再來喔！", remaining: 0 };
        if (!teacher) used++;
        const style = okStyle(p.style);
        const lesson = p.action === "stuck" ? stuckLesson(style) : askLesson(String(p.question || ""), style);
        lesson.style = style;
        return { ok: true, lesson, remaining: remaining() };
      }
      return { ok: false, error: "不認識的動作：" + p.action };
    }

    return { handle, log, reset() { used = 0; Object.keys(cache).forEach(k => delete cache[k]); log.quiz.length = 0; log.report.length = 0; } };
  })();

  // =====================================================
  // 對外公開
  // =====================================================
  window.Flow = {
    apiUrl, setApiUrl, isMock, ping,
    login, logout, user, refreshLogin,
    curriculum, findSection, nextSection,
    loadLesson, ask, stuck, hasLessonFile,
    recordQuiz, markDone, progress, reportWeird,
    on, off,
    _mock: Mock,   // 測試用
  };
})();
