// =====================================================
// app/ui.js — 畫面與按鈕（C 組）
// 負責：課程地圖（首頁）、上課畫面、登入、對話區、各種按鈕
// 所有資料都透過別組的介面拿：
//   Flow（B）：課程目錄、登入、載入課程、問問題、進度、回報
//   Voice（E）：語音開關、口氣
//   Player（C，app/player.js）：播放課程
// 別組的檔案還沒好、或載入失敗時，這裡都有防呆：顯示提示，不會整頁壞掉。
// =====================================================

(function () {
  const $ = id => document.getElementById(id);
  const F = () => window.Flow || null;                 // Flow 可能不存在
  const hasFlow = name => !!(window.Flow && typeof Flow[name] === "function");
  const hasVoice = () => !!(window.Voice && typeof Voice.speak === "function");

  const MODE_NAME = { learn: "學主題", review: "考前複習", ask: "問問題" };
  const GRADE_ORDER = ["g7b", "g8a", "g8b", "g9a", "g9b"];

  // 目前上課的狀態
  const cur = {
    view: "home",
    sectionId: null,   // 現在在上哪一節（自由問問題時是 null）
    mode: "learn",
    question: "",      // 學生最近問的問題（給「我還是不會」用）
    loadToken: 0,      // 每次載入課程 +1；學生中途離開時，舊的結果就丟掉
  };
  let loading = false;
  let localStyle = "teacher";  // Voice 不存在時，口氣先記在這裡

  // ---------- 小工具 ----------
  function toast(text, ms = 2600) {
    const t = $("toast");
    t.textContent = text; t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), ms);
  }
  function store(key, val) { try { val === undefined ? localStorage.removeItem(key) : localStorage.setItem(key, val); } catch (e) {} }
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  // Flow 的回傳格式可能是 lesson 本身，也可能是 { ok, lesson }；兩種都接受
  function pickLesson(r) {
    if (!r) return null;
    if (Array.isArray(r.steps)) return r;
    if (r.lesson && Array.isArray(r.lesson.steps)) return r.lesson;
    return null;
  }
  function errorOf(r, fallback) { return (r && r.error) || fallback || "出了點問題，請再試一次"; }
  async function safe(fn, fallbackError) {
    try { return await fn(); } catch (e) { console.error(e); return { ok: false, error: fallbackError || "連不上，請檢查網路" }; }
  }

  // iPhone 一定要「學生點一下」之後才准發聲：每個會開始講課的點擊，第一行先呼叫這個
  function unlockVoice() { try { if (window.Voice && Voice.unlock) Voice.unlock(); } catch (e) {} }

  // ---------- 課程目錄 ----------
  function curriculum() {
    try { if (hasFlow("curriculum")) { const c = Flow.curriculum(); if (c && c.grades) return c; } } catch (e) {}
    return window.CURRICULUM && window.CURRICULUM.grades ? window.CURRICULUM : null;
  }
  function findSection(id) {
    if (!id) return null;
    try { if (hasFlow("findSection")) { const r = Flow.findSection(id); if (r && r.section) return r; } } catch (e) {}
    const c = curriculum();
    if (!c) return null;
    for (const grade of c.grades) for (const chapter of grade.chapters || [])
      for (const section of chapter.sections || []) if (section.id === id) return { grade, chapter, section };
    return null;
  }
  function nextSectionId(id) {
    try { if (hasFlow("nextSection")) return Flow.nextSection(id) || null; } catch (e) {}
    return null;
  }
  function progress() {
    try { if (hasFlow("progress")) return Flow.progress() || {}; } catch (e) {}
    return {};
  }
  // 手寫課程（老師親手寫的）：用 sectionId 當名字，或課程裡寫了 sectionId
  function handwritten(sectionId) {
    const L = window.LESSONS || {};
    if (L[sectionId]) return L[sectionId];
    return Object.values(L).find(l => l && l.sectionId === sectionId) || null;
  }
  // 這一節有沒有預先做好的課（還沒下載也算，用來顯示「老師教材」小標籤）
  function hasPrebuilt(sectionId) {
    const f = (window.LESSON_FILES || {})[sectionId];
    return !!handwritten(sectionId) || (Array.isArray(f) && f.length > 0);
  }

  // =====================================================
  // 系統檢查：別組的檔案沒載入時，在最上面提醒
  // =====================================================
  function checkParts() {
    const miss = [];
    if (typeof Whiteboard === "undefined" && !window.Whiteboard) miss.push("白板（whiteboard.js）");
    if (!window.Flow) miss.push("流程（app/flow.js）：暫時只能看範例課，不能登入或問問題");
    if (!window.Player) miss.push("播放器（app/player.js）");
    if (miss.length) {
      $("sysWarn").textContent = "⚠️ 有程式沒載入成功：" + miss.join("、") + "。";
      $("sysWarn").hidden = false;
    }
  }

  // =====================================================
  // 畫面切換（用網址 # 記住，手機按「返回」會回到課程地圖）
  // =====================================================
  function showView(name) {
    cur.view = name;
    $("homeView").hidden = name !== "home";
    $("lessonView").hidden = name !== "lesson";
    window.scrollTo(0, 0);
  }
  function goHome() {
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
    enterHome();
  }
  function enterHome() {
    cur.loadToken++;
    setLoading(false);
    if (window.Player) Player.stopAll();
    showView("home");
    document.title = "李小瑋 AI 助教";
    renderHome();
  }
  function setHash(h) {
    const want = h ? "#" + h : "";
    if (location.hash !== want) history.pushState(null, "", location.pathname + location.search + want);
  }
  window.addEventListener("popstate", route);
  function route() {
    const h = new URLSearchParams(location.hash.slice(1));
    const s = h.get("s"), m = h.get("m");
    if (s) { if (s !== cur.sectionId || m !== cur.mode || cur.view !== "lesson") startSection(s, m || "learn", true); }
    else if (h.has("ask")) { if (cur.view !== "lesson") startAsk(true); }
    else if (cur.view !== "home") enterHome();
  }

  // =====================================================
  // 首頁：課程地圖
  // =====================================================
  let selectedGrade = read("tutorGrade");

  function lastSection() {
    const p = progress();
    let best = null, bestAt = 0;
    for (const id in p) {
      const at = new Date(p[id] && p[id].lastAt || 0).getTime() || 0;
      if (at > bestAt) { bestAt = at; best = id; }
    }
    return best || read("tutorLastSection");
  }

  function renderHome() {
    const user = getUser();
    $("hello").textContent = user && !user.isTeacher ? `嗨，${user.cls} 班 ${user.seat} 號！今天想學什麼？` : (user && user.isTeacher ? "老師好！今天要教哪一節？" : "嗨！今天想學什麼？");

    // 繼續上次
    const lastId = lastSection();
    const last = findSection(lastId);
    $("resumeCard").hidden = !last;
    if (last) {
      $("resumeTitle").textContent = `${last.section.no || ""} ${last.section.title}`;
      $("resumeCard").onclick = () => openSection(lastId, "learn");
    }

    const c = curriculum();
    const grid = $("chapterGrid");
    grid.innerHTML = "";
    if (!c) {
      $("gradeScroll").hidden = true;
      renderNoCurriculum(grid);
      return;
    }
    $("gradeScroll").hidden = false;

    // 年級分頁
    const grades = c.grades.slice().sort((a, b) => GRADE_ORDER.indexOf(a.id) - GRADE_ORDER.indexOf(b.id));
    if (!grades.some(g => g.id === selectedGrade)) {
      selectedGrade = (last && last.grade.id) || (grades.find(g => g.id === "g9a") || grades[0] || {}).id;
    }
    const tabs = $("gradeTabs");
    tabs.innerHTML = "";
    grades.forEach(g => {
      const b = el("button", "grade-tab", g.name);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", g.id === selectedGrade);
      if (g.book) b.appendChild(el("small", "", g.book.replace(/^\d+[上下]\s*/, "")));
      b.onclick = () => { selectedGrade = g.id; store("tutorGrade", g.id); renderHome(); };
      tabs.appendChild(b);
    });
    updateHScroll($("gradeScroll"));
    const sel = tabs.querySelector('[aria-selected="true"]');
    if (sel) sel.scrollIntoView({ block: "nearest", inline: "nearest" });

    // 章卡片
    const grade = grades.find(g => g.id === selectedGrade);
    const p = progress();
    if (!grade || !(grade.chapters || []).length) {
      const box = el("div", "empty-map");
      box.appendChild(el("h3", "", "這個年級的課程還在整理中"));
      box.appendChild(el("p", "", "可以先到其他年級看看，或直接問問題。"));
      grid.appendChild(box);
      return;
    }
    grade.chapters.forEach(ch => grid.appendChild(chapterCard(ch, p, lastId)));
  }

  function chapterCard(ch, p, lastId) {
    const card = el("article", "chapter");
    card.dataset.subject = ch.subject || "跨科";
    const head = el("div", "ch-head");
    const meta = el("div", "ch-meta");
    meta.appendChild(el("span", "subject-tag", ch.subject || "跨科"));
    meta.appendChild(el("span", "", ch.no ? `第 ${ch.no} 章` : "跨科單元"));
    head.appendChild(meta);
    head.appendChild(el("h2", "ch-title", ch.title));
    const secs = ch.sections || [];
    const done = secs.filter(s => p[s.id] && p[s.id].done).length;
    const prog = el("div", "ch-progress");
    const bar = el("div", "ch-bar");
    const fill = el("span");
    fill.style.width = secs.length ? (done / secs.length * 100) + "%" : "0";
    bar.appendChild(fill);
    prog.appendChild(bar);
    prog.appendChild(el("span", "", `完成 ${done}/${secs.length}`));
    head.appendChild(prog);
    card.appendChild(head);

    const ul = el("ul", "sec-list");
    secs.forEach(s => {
      const li = el("li");
      const b = el("button", "sec" + (s.id === lastId ? " last" : ""));
      b.type = "button";
      b.appendChild(el("span", "sec-no", s.no || ""));
      b.appendChild(el("span", "sec-title", s.title));
      const badges = el("span", "sec-badges");
      if (hasPrebuilt(s.id)) badges.appendChild(el("span", "chip chip-teacher", "老師教材"));
      const ps = p[s.id];
      if (ps && ps.total) {
        const chip = el("span", "chip chip-score", `答對 ${ps.right || 0}/${ps.total}`);
        if ((ps.right || 0) / ps.total >= 0.8) chip.classList.add("good");
        badges.appendChild(chip);
      }
      const dot = el("span", "done-dot" + (ps && ps.done ? " done" : ""), "✓");
      dot.title = ps && ps.done ? "已完成" : "還沒學";
      badges.appendChild(dot);
      b.appendChild(badges);
      b.onclick = () => openSection(s.id, "learn");
      li.appendChild(b);
      ul.appendChild(li);
    });
    card.appendChild(ul);
    return card;
  }

  // 課程目錄還沒準備好：只列出手寫範例課
  function renderNoCurriculum(grid) {
    const box = el("div", "empty-map");
    box.appendChild(el("h3", "", "課程地圖還在準備中"));
    box.appendChild(el("p", "", "先試試看老師親手寫的範例課，或直接問問題。"));
    grid.appendChild(box);
    const L = window.LESSONS || {};
    // 同一堂課可能用兩個名字註冊（例如 moon 和 sectionId），只列一次
    const seen = new Set();
    const keys = Object.keys(L).filter(k => L[k] && !seen.has(L[k]) && seen.add(L[k]));
    if (!keys.length) return;
    const card = el("article", "chapter");
    card.dataset.subject = "地科";
    const head = el("div", "ch-head");
    const meta = el("div", "ch-meta");
    meta.appendChild(el("span", "subject-tag", "範例課"));
    head.appendChild(meta);
    head.appendChild(el("h2", "ch-title", "老師親手寫的課"));
    card.appendChild(head);
    const ul = el("ul", "sec-list");
    keys.forEach(k => {
      const l = L[k];
      const b = el("button", "sec");
      b.type = "button";
      b.appendChild(el("span", "sec-no", "▶"));
      b.appendChild(el("span", "sec-title", l.title || k));
      b.onclick = () => openSection(l.sectionId || k, "learn");
      const li = el("li");
      li.appendChild(b);
      ul.appendChild(li);
    });
    card.appendChild(ul);
    grid.appendChild(card);
  }

  // ---------- 左右捲動區塊：◀▶ 按鈕 ----------
  function setupHScroll(wrap) {
    const track = wrap.querySelector(".hs-track");
    const step = dir => track.scrollBy({ left: dir * Math.max(120, track.clientWidth * 0.7), behavior: "smooth" });
    wrap.querySelector(".hs-left").onclick = () => step(-1);
    wrap.querySelector(".hs-right").onclick = () => step(1);
    track.addEventListener("scroll", () => updateHScroll(wrap), { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => updateHScroll(wrap)).observe(track);
  }
  function updateHScroll(wrap) {
    const track = wrap.querySelector(".hs-track");
    const over = track.scrollWidth > track.clientWidth + 2;
    wrap.classList.toggle("overflow", over);
    wrap.querySelector(".hs-left").disabled = track.scrollLeft <= 2;
    wrap.querySelector(".hs-right").disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  }

  // =====================================================
  // 上課畫面
  // =====================================================
  function openSection(id, mode) { unlockVoice(); setHash(`s=${encodeURIComponent(id)}&m=${mode}`); startSection(id, mode, true); }

  function setTitles(small, big) {
    $("lessonChapter").textContent = small || "";
    $("lessonTitle").textContent = big || "李小瑋 AI 助教";
    document.title = (big ? big + "｜" : "") + "李小瑋 AI 助教";
  }
  function setModeButtons() {
    document.querySelectorAll("#modeSeg button").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.mode === cur.mode);
      if (b.dataset.mode !== "ask") b.disabled = !cur.sectionId;
    });
  }
  function sectionTitles(id) {
    const f = findSection(id);
    if (f) return [`${f.grade.name}｜${f.chapter.no ? `第 ${f.chapter.no} 章` : "跨科"} ${f.chapter.title}`, `${f.section.no || ""} ${f.section.title}`.trim()];
    const h = handwritten(id);
    return [h && h.chapter || "", h && h.title || "課程"];
  }

  // 開始上某一節（學主題／考前複習）
  async function startSection(id, mode, fromRoute) {
    if (mode === "ask") return startAsk(fromRoute, id);
    const token = ++cur.loadToken;
    cur.sectionId = id; cur.mode = mode; cur.question = "";
    store("tutorLastSection", id);
    showView("lesson");
    setModeButtons();
    const [small, big] = sectionTitles(id);
    setTitles(small + "｜" + MODE_NAME[mode], big);
    $("aiNotice").hidden = true;
    $("nextSecBtn").hidden = true;
    $("boardEmpty").hidden = true;
    if (window.Player) Player.load(null);

    let lesson = null, r = null;
    const hand = mode === "learn" ? handwritten(id) : null;
    if (hasFlow("loadLesson")) {
      // 先找手寫課程、再問中間人（Flow 會處理）；手寫課程很快，所以只有慢的時候才出現載入動畫
      const timer = setTimeout(() => token === cur.loadToken && setLoading(true, mode === "review" ? "小瑋老師正在整理考前重點……" : "小瑋老師正在備課……"), 250);
      r = await safe(() => Flow.loadLesson(id, mode, getStyle()));
      clearTimeout(timer);
      lesson = pickLesson(r);
      if (!lesson && hand) lesson = hand;   // 中間人失敗但有手寫課，還是可以上
    } else {
      lesson = hand;
      if (!lesson) r = { ok: false, error: "流程程式還沒載入，現在只能看範例課。" };
    }
    if (token !== cur.loadToken) return;     // 學生已經離開這一節了
    setLoading(false);

    if (!lesson) {
      showBoardMessage("這一節還打不開 😢");
      Chat.add(errorOf(r, "這一節現在打不開，請稍後再試"), "sys", { cls: "err" });
      if (r && r.needLogin) openLogin();
      refreshButtons();
      return;
    }
    lesson = { ...lesson, sectionId: lesson.sectionId || id };
    beginLesson(lesson, `${big}｜${MODE_NAME[mode]}`);
  }

  // 開始播放一堂課
  function beginLesson(lesson, dividerText) {
    $("boardEmpty").hidden = true;
    $("aiNotice").hidden = lesson.source !== "ai";
    $("nextSecBtn").hidden = true;
    $("caption").hidden = true;
    if (!window.Player) return;
    Player.load(lesson);
    if (dividerText) Chat.divider(dividerText);
    if (!lesson.steps.length) { showBoardMessage("這堂課是空的"); return; }
    Player.play(0);
  }

  // 問問題模式（不一定有選節）
  function startAsk(fromRoute, keepSection) {
    cur.loadToken++;
    setLoading(false);
    if (!fromRoute) setHash(cur.sectionId ? `s=${encodeURIComponent(cur.sectionId)}&m=ask` : "ask");
    if (keepSection !== undefined) cur.sectionId = keepSection;
    cur.mode = "ask";
    showView("lesson");
    setModeButtons();
    if (!cur.sectionId) {
      setTitles("問問題", "自由發問");
      if (window.Player) Player.load(null);
      $("aiNotice").hidden = true;
      $("nextSecBtn").hidden = true;
    } else {
      const [small, big] = sectionTitles(cur.sectionId);
      setTitles(small + "｜問問題", big);
    }
    if (!window.Player || !Player.state().total) showBoardMessage("在下面打字問我問題，\n我會一步一步畫給你看！");
    Chat.add("想問什麼？打字問我（自然科或數學都可以）。我會先給提示，還是不會再按「🙋 我還是不會」。", "sys");
    if (!getUser() && window.Flow) Chat.add("問問題要先登入喔（右上角 🔑 登入）。", "sys");
    refreshInput();
    setTimeout(() => $("askBox").focus(), 50);
  }

  function showBoardMessage(text) {
    const box = $("boardEmpty");
    box.querySelector("p").textContent = "";
    text.split("\n").forEach((line, i) => {
      if (i) box.querySelector("p").appendChild(document.createElement("br"));
      box.querySelector("p").append(line);
    });
    box.hidden = false;
  }

  // 語音被瀏覽器擋住：在白板上出現「點一下開啟聲音」，點了就解鎖並重講這一步
  function showVoiceBlocked() {
    const b = $("voiceUnlock");
    if (!b || !b.hidden) return;
    b.hidden = false;
    b.onclick = () => {
      unlockVoice();
      b.hidden = true;
      if (window.Player && Player.state().total && !Player.state().waiting) Player.replay();
    };
  }

  // ---------- 等 AI 的載入動畫 ----------
  const TIPS = [
    "等待的時候，先猜猜看答案是什麼？",
    "我正在想要畫什麼圖給你看……",
    "講完會有小測驗，注意聽喔！",
    "AI 偶爾會畫錯，看到怪怪的地方就按「⚠️ 這裡怪怪的」。",
    "先猜、再看圖、再修正，記得最牢！",
  ];
  let loadTimer = null;
  function setLoading(on, title) {
    loading = on;
    const box = $("loading");
    clearInterval(loadTimer);
    box.hidden = !on;
    if (on) {
      $("loadingTitle").textContent = title || "小瑋老師正在想……";
      const t0 = Date.now();
      let tip = Math.floor(Math.random() * TIPS.length);
      $("loadingTip").textContent = TIPS[tip];
      $("loadingSec").textContent = "0";
      loadTimer = setInterval(() => {
        const sec = Math.floor((Date.now() - t0) / 1000);
        $("loadingSec").textContent = sec;
        if (sec && sec % 5 === 0) $("loadingTip").textContent = TIPS[++tip % TIPS.length];
      }, 1000);
    }
    refreshButtons();
    refreshInput();
  }

  // ---------- 控制列按鈕狀態 ----------
  function refreshButtons() {
    const s = window.Player ? Player.state() : { idx: 0, total: 0, busy: false, waiting: false };
    const none = !s.total;
    $("prevBtn").disabled = loading || s.busy || s.idx === 0 || none;
    $("replayBtn").disabled = loading || s.busy || none;
    $("nextBtn").disabled = loading || s.busy || s.waiting || none || s.idx >= s.total - 1;
    $("skipBtn").disabled = !s.busy;
    $("stuckBtn").disabled = loading || s.busy || none;
    $("weirdBtn").disabled = none;
    $("progress").textContent = none ? "" : `第 ${s.idx + 1} / ${s.total} 步`;
    // 最後一步播完：可以去下一節
    const atEnd = !none && !s.busy && !s.waiting && s.idx === s.total - 1;
    const nextId = atEnd && cur.sectionId && cur.mode !== "ask" ? nextSectionId(cur.sectionId) : null;
    $("nextSecBtn").hidden = !nextId;
    if (nextId) {
      const f = findSection(nextId);
      $("nextSecBtn").textContent = `下一節${f ? "：" + (f.section.no || "") + " " + f.section.title : ""} ⏭`;
      $("nextSecBtn").onclick = () => openSection(nextId, "learn");
    }
  }

  // ---------- 口氣與語音 ----------
  function getStyle() {
    if (window.Voice && Voice.style) return Voice.style;
    return localStyle;
  }
  function setStyle(s) {
    if (window.Voice) { try { Voice.style = s; } catch (e) {} }
    localStyle = s;
    if (!window.Voice) store("tutorStyleFallback", s);
    refreshSwitches();
  }
  function refreshSwitches() {
    const st = getStyle();
    document.querySelectorAll("#styleSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.style === st));
    const vb = $("voiceBtn");
    const ok = hasVoice() && Voice.supported !== false;
    vb.disabled = !ok;
    vb.title = ok ? "語音開關" : "這個瀏覽器不支援語音（會用打字效果）";
    vb.setAttribute("aria-pressed", ok && Voice.enabled !== false);
    vb.firstChild.textContent = ok && Voice.enabled !== false ? "🔊 " : "🔇 ";
  }

  // =====================================================
  // 登入、剩餘次數
  // =====================================================
  function getUser() { try { return hasFlow("user") ? Flow.user() : null; } catch (e) { return null; } }
  function apiReady() {
    try { return hasFlow("apiUrl") ? !!Flow.apiUrl() : false; } catch (e) { return false; }
  }

  function updateBadge(remaining) {
    const u = getUser();
    const badge = $("userBadge");
    badge.hidden = !u;
    $("loginBtn").textContent = u ? "登出" : "🔑 登入";
    $("loginBtn").hidden = !window.Flow;
    $("confBtn").hidden = !window.Flow || !!window.TUTOR_API_URL;
    if (!u) return;
    let rem = remaining !== undefined ? remaining : u.remaining;
    const who = u.isTeacher ? "老師" : `${u.cls} 班 ${u.seat} 號`;
    const unlimited = u.isTeacher || rem === null || rem === undefined;
    badge.textContent = `${who}｜${unlimited ? "不限次數" : `今天還能問 ${rem} 次`}`;
    badge.classList.toggle("low", !unlimited && rem > 0 && rem <= 3);
    badge.classList.toggle("none", !unlimited && rem <= 0);
  }

  function refreshInput() {
    const u = getUser();
    const ready = !!window.Flow && !!u && !loading;
    $("askBox").disabled = !ready;
    $("sendBtn").disabled = !ready;
    $("askBox").placeholder = !window.Flow ? "問問題功能還沒載入" : !u ? "登入後就能打字問問題" : loading ? "等我一下……" : "打字問自然或數學問題";
  }

  function openLogin(msg) {
    if (!window.Flow) return;
    const dlg = $("loginDlg");
    $("loginMsg").textContent = msg || "";
    $("loginMsg").className = "dlg-msg";
    $("loginPass").value = "";
    if (!dlg.open) dlg.showModal();
    setTimeout(() => ($("loginCls").value ? $("loginPass") : $("loginCls")).focus(), 30);
  }

  async function doLogin(e) {
    unlockVoice();
    if (e) e.preventDefault();
    const cls = $("loginCls").value.trim(), seat = $("loginSeat").value.trim(), pass = $("loginPass").value.trim();
    if (!cls) { $("loginMsg").textContent = "請輸入班級"; return; }
    $("loginMsg").className = "dlg-msg ok";
    $("loginMsg").textContent = "登入中……";
    $("loginGo").disabled = true;
    const r = await safe(() => Flow.login(cls, seat, pass), "連不上，請檢查網路");
    $("loginGo").disabled = false;
    if (!r || !r.ok) { $("loginMsg").className = "dlg-msg"; $("loginMsg").textContent = errorOf(r, "登入失敗"); return; }
    $("loginDlg").close();
    const u = r.user || getUser() || {};
    updateBadge(r.remaining);
    refreshInput();
    if (cur.view === "home") renderHome();
    toast(u.isTeacher ? "老師好！老師帳號不限次數。" : `${u.cls} 班 ${u.seat} 號，歡迎！`);
  }

  // =====================================================
  // 問問題、我還是不會、這裡怪怪的
  // =====================================================
  async function send() {
    unlockVoice();
    const box = $("askBox");
    const text = box.value.trim();
    if (!text || loading) return;
    if (!getUser()) { openLogin("問問題要先登入喔"); return; }
    box.value = "";
    autoGrow();
    cur.question = text;
    Chat.add(text, "me");
    if (cur.mode !== "ask") {
      cur.mode = "ask"; setModeButtons();
      setHash(cur.sectionId ? `s=${encodeURIComponent(cur.sectionId)}&m=ask` : "ask");
    }
    const token = ++cur.loadToken;
    if (window.Player) Player.stopAll();
    $("boardEmpty").hidden = true;
    setLoading(true, "小瑋老師正在想怎麼畫給你看……");
    const ctx = Chat.context().slice(0, -1);
    const r = await safe(() => Flow.ask(text, ctx, getStyle()));
    if (token !== cur.loadToken) return;
    setLoading(false);
    const lesson = pickLesson(r);
    if (!lesson) {
      Chat.add("😵 " + errorOf(r), "sys", { cls: "err" });
      if (r && r.needLogin) openLogin();
      if (!window.Player || !Player.state().total) showBoardMessage("再問一次試試看？");
      return;
    }
    setTitles(cur.sectionId ? sectionTitles(cur.sectionId)[1] + "｜問問題" : "問問題", lesson.title || text.slice(0, 20));
    beginLesson(lesson, null);
  }

  async function stuck() {
    unlockVoice();
    if (!window.Player) return;
    const s = Player.state();
    if (!s.total) return;
    Chat.add("我還是不會 🙋", "me");
    // 沒登入或沒有 Flow：先把這一步再講一次
    if (!hasFlow("stuck") || !getUser()) {
      Chat.add("沒關係！先把這一步再講一次。" + (window.Flow ? "（登入後，我可以換一種講法。）" : ""), "tutor");
      Player.replay();
      return;
    }
    const question = cur.question || `${s.lesson.title}：${Player.currentText()}`;
    const token = ++cur.loadToken;
    Player.stopAll();
    setLoading(true, "換個方式講講看……");
    const r = await safe(() => Flow.stuck(question, Chat.context(), getStyle()));
    if (token !== cur.loadToken) return;
    setLoading(false);
    const steps = r && (Array.isArray(r.steps) ? r.steps : (r.lesson && r.lesson.steps));
    if (!steps || !steps.length) {
      Chat.add("😵 " + errorOf(r), "sys", { cls: "err" });
      if (r && r.needLogin) openLogin();
      refreshButtons();
      return;
    }
    Player.appendSteps(steps);
  }

  function openWeird() {
    $("weirdNote").value = "";
    $("weirdDlg").showModal();
  }
  async function sendWeird() {
    $("weirdDlg").close();
    const s = window.Player ? Player.state() : null;
    if (!s || !s.lesson) return;
    const info = {
      sectionId: s.lesson.sectionId || cur.sectionId || "",
      step: s.idx + 1,
      text: Player.currentText(),
      note: $("weirdNote").value.trim(),
      title: s.lesson.title || "",
    };
    Chat.add("⚠️ 這裡怪怪的" + (info.note ? "：" + info.note : ""), "me", { remember: false });
    let r = null;
    if (hasFlow("reportWeird")) r = await safe(() => Flow.reportWeird(info));
    else {
      // 沒有 Flow 時先存在這台裝置
      try {
        const list = JSON.parse(read("weirdReports") || "[]");
        list.push({ ...info, time: new Date().toISOString() });
        store("weirdReports", JSON.stringify(list));
      } catch (e) {}
      r = { ok: true };
    }
    Chat.add(r && r.ok === false ? "😵 " + errorOf(r, "沒送出去，等一下再試") : `收到！第 ${info.step} 步已經記下來，老師會檢查。`, "sys");
  }

  // =====================================================
  // 綁定按鈕
  // =====================================================
  function autoGrow() {
    const t = $("askBox");
    t.style.height = "auto";
    t.style.height = Math.min(120, Math.max(46, t.scrollHeight)) + "px";
  }

  function bind() {
    $("homeBtn").onclick = goHome;
    $("backBtn").onclick = goHome;
    $("askCard").onclick = () => { cur.sectionId = null; startAsk(false, null); };

    // 控制列
    $("nextBtn").onclick = () => { unlockVoice(); Player.next(); };
    $("prevBtn").onclick = () => { unlockVoice(); Player.prev(); };
    $("replayBtn").onclick = () => { unlockVoice(); Player.replay(); };
    $("skipBtn").onclick = () => Player.skip();
    $("stuckBtn").onclick = stuck;
    $("weirdBtn").onclick = openWeird;
    $("weirdCancel").onclick = () => $("weirdDlg").close();
    $("weirdSend").onclick = sendWeird;
    $("speedBtn").onclick = () => {
      const wb = window.Player && Player.wb;
      if (!wb) return;
      wb.speed = wb.speed === 1 ? 2 : 1;
      $("speedBtn").textContent = wb.speed === 1 ? "🐢 1×" : "🐇 2×";
      store("tutorSpeed", wb.speed);
    };

    // 模式切換
    document.querySelectorAll("#modeSeg button").forEach(b => {
      b.onclick = () => {
        const m = b.dataset.mode;
        if (m === "ask") { startAsk(false); return; }
        if (!cur.sectionId) return;
        openSection(cur.sectionId, m);
      };
    });
    // 口氣切換
    document.querySelectorAll("#styleSeg button").forEach(b => {
      b.onclick = () => {
        if (b.dataset.style === getStyle()) return;
        setStyle(b.dataset.style);
        const s = window.Player ? Player.state() : null;
        const name = b.dataset.style === "gossip" ? "🗣️ 八卦模式" : "🧑‍🏫 李小瑋語氣";
        if (s && s.lesson && s.lesson.source === "ai" && s.lesson.style && s.lesson.style !== getStyle())
          toast(`已換成${name}。重新選「學主題」或問下一題時就會換口氣。`, 3600);
        else toast(`已換成${name}，從下一句開始。`);
      };
    });
    // 語音開關
    $("voiceBtn").onclick = () => {
      if (!hasVoice()) return;
      unlockVoice();
      try {
        Voice.enabled = Voice.enabled === false;
        if (!Voice.enabled && Voice.stop) Voice.stop();
      } catch (e) {}
      refreshSwitches();
      toast(Voice.enabled ? "🔊 語音開啟" : "🔇 語音關閉，改用打字效果");
    };

    // 投影模式
    $("projBtn").onclick = () => {
      const on = document.body.classList.toggle("projector");
      $("projBtn").setAttribute("aria-pressed", on);
      store("tutorProjector", on ? "1" : undefined);
      updateHScroll($("gradeScroll"));
    };

    // 問問題輸入框
    $("sendBtn").onclick = send;
    $("askBox").addEventListener("input", autoGrow);
    $("askBox").addEventListener("keydown", e => {
      // 中文輸入法選字時按的 Enter 不算送出
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); send(); }
    });

    // 登入／登出
    $("loginBtn").onclick = () => {
      if (getUser()) {
        try { Flow.logout(); } catch (e) {}
        updateBadge(); refreshInput();
        if (cur.view === "home") renderHome();
        toast("已登出");
        return;
      }
      openLogin();
    };
    $("loginForm").addEventListener("submit", doLogin);
    $("loginSkip").onclick = () => $("loginDlg").close();

    // 連線設定（config.js 沒有寫網址時才看得到）
    $("confBtn").onclick = () => {
      $("confUrl").value = read("tutorUrl") || "";
      $("confMsg").textContent = "";
      $("confDlg").showModal();
    };
    $("confClose").onclick = () => $("confDlg").close();
    $("confSave").onclick = async () => {
      if (hasFlow("setApiUrl")) Flow.setApiUrl($("confUrl").value.trim());
      else store("tutorUrl", $("confUrl").value.trim());
      if (hasFlow("ping")) {
        $("confMsg").className = "dlg-msg ok"; $("confMsg").textContent = "測試中……";
        const r = await safe(() => Flow.ping());
        $("confMsg").className = "dlg-msg" + (r && r.ok ? " ok" : "");
        $("confMsg").textContent = r && r.ok ? "✅ " + (r.message || "連線成功") : "❌ " + errorOf(r, "連不上");
        if (!(r && r.ok)) return;
      }
      $("confDlg").close();
      updateBadge(); refreshInput();
      if (!getUser()) openLogin();
    };

    // 鍵盤：投影時用簡報筆（左右鍵）換步
    document.addEventListener("keydown", e => {
      if (cur.view !== "lesson" || !window.Player) return;
      if (/^(TEXTAREA|INPUT)$/.test(document.activeElement && document.activeElement.tagName)) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); Player.next(); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); if (!Player.state().busy) Player.prev(); }
    });

    // 播放器狀態改變 → 更新按鈕
    if (window.Player) {
      Player.on("state", refreshButtons);
      // 手機字幕：白板下方顯示目前這一句；出題時多一顆「到下面作答」
      Player.on("say", ({ text, question, el: qEl }) => {
        $("caption").hidden = false;
        $("captionText").textContent = text;
        $("captionGo").hidden = !question;
        $("captionGo").onclick = () => {
          // 先把整個對話區捲進畫面，再把對話區內部捲到題目那裡
          document.querySelector(".chat").scrollIntoView({ behavior: "smooth", block: "end" });
          if (qEl) $("msgs").scrollTop += qEl.getBoundingClientRect().top - $("msgs").getBoundingClientRect().top - 8;
        };
      });
      Player.on("done", () => {
        if (cur.mode !== "ask" && cur.sectionId) Chat.add("🎉 這一節完成了！", "sys");
        refreshButtons();
      });
    }

    // Flow 的通知
    if (hasFlow("on")) {
      try {
        Flow.on("remaining", n => updateBadge(n));
        Flow.on("user", () => { updateBadge(); refreshInput(); });
        Flow.on("progress", () => { if (cur.view === "home") renderHome(); });
        Flow.on("needLogin", () => { updateBadge(); refreshInput(); openLogin("請重新登入"); });
      } catch (e) {}
    }
    if (window.Voice && typeof Voice.on === "function") {
      try {
        Voice.on("change", refreshSwitches);
        // 瀏覽器不准發聲（多半是 iPhone 還沒點過畫面）→ 提示學生點一下
        Voice.on("blocked", () => showVoiceBlocked());
      } catch (e) {}
    }
  }

  // =====================================================
  // 開始
  // =====================================================
  function init() {
    checkParts();
    if (window.Player) Player.init($("board"), $("msgs"));
    if (read("tutorProjector")) { document.body.classList.add("projector"); $("projBtn").setAttribute("aria-pressed", "true"); }
    if (read("tutorSpeed") === "2" && window.Player && Player.wb) { Player.wb.speed = 2; $("speedBtn").textContent = "🐇 2×"; }
    if (!window.Voice) localStyle = read("tutorStyleFallback") || "teacher";
    setupHScroll($("gradeScroll"));
    bind();
    refreshSwitches();
    updateBadge();
    refreshInput();
    refreshButtons();

    if (location.hash) route();
    else enterHome();

    // 已經登入過：悄悄確認一次，順便更新「今天還能問幾次」
    if (getUser() && hasFlow("refreshLogin")) {
      Promise.resolve().then(() => Flow.refreshLogin()).then(r => { if (r && r.ok) updateBadge(r.remaining); }).catch(() => {});
    }
    // 有連到中間人但還沒登入：開一次登入視窗（這次開網頁只開一次）
    let asked = null;
    try { asked = sessionStorage.getItem("tutorLoginAsked"); } catch (e) {}
    if (window.Flow && apiReady() && !getUser() && !asked) {
      try { sessionStorage.setItem("tutorLoginAsked", "1"); } catch (e) {}
      openLogin();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
