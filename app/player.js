// =====================================================
// app/player.js — 播放器（C 組）
// 一步一步播放課程：講話（文字＋語音）＋白板畫圖＋選擇題
//
// 對外介面（規格 4.4）：
//   Player.load(lesson)        換一堂課（擦白板、從頭準備）
//   Player.play(i)             播第 i 步
//   Player.next() / prev()     下一步 / 上一步
//   Player.replay()            重講這一步
//   Player.skip()              跳過動畫（直接畫完、停止語音）
//   Player.appendSteps(steps)  「我還是不會」拿到的新講法，接在課程後面並開始播
// 額外（給 ui.js 用）：
//   Player.init(svg, msgsBox)  把白板和對話框交給播放器
//   Player.on("state"|"done"|"say", fn)  狀態改變 / 整堂課播完 / 講了一句話（手機字幕用）
//   Player.state()             { lesson, idx, total, busy, waiting }
//   window.Chat                對話框小工具（加訊息、記住最近對話）
//
// 會用到別組的介面（不存在時有防呆，不會整頁壞掉）：
//   Whiteboard（D）、Voice（E）、Flow（B）
// =====================================================

(function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // whiteboard.js 用 class 宣告，不一定掛在 window 上，所以兩種都找
  const WB = () => (typeof Whiteboard !== "undefined" ? Whiteboard : window.Whiteboard);

  // ---------- 小工具：安全地呼叫別組的東西 ----------
  const hasVoice = () => !!(window.Voice && typeof Voice.speak === "function");
  // 語音能不能用：有 Voice、瀏覽器支援、而且學生沒有關掉
  const voiceOn = () => hasVoice() && Voice.supported !== false && Voice.enabled !== false;
  // 依口氣取得這一步要顯示的文字（Voice 不在時就用 say）
  function textFor(step) {
    if (!step) return "";
    try { if (window.Voice && Voice.textFor) return Voice.textFor(step) || step.say || ""; } catch (e) {}
    return step.say || "";
  }
  // 朗讀用的文字：如果顯示的是 say 版本、而且有 speak（念法），就念 speak
  function speakTextFor(step) {
    try { if (window.Voice && Voice.spokenText) return Voice.spokenText(step) || textFor(step); } catch (e) {}
    const shown = textFor(step);
    return shown === step.say && step.speak ? step.speak : shown;
  }
  function stopVoice() { try { if (hasVoice() && Voice.stop) Voice.stop(); } catch (e) {} }
  // 可以傳文字，也可以傳整個 step（Voice 會自己挑 speak／gossip／gossipSpeak 朗讀版）
  async function speak(input) {
    if (!voiceOn() || !input) return;
    try {
      if (typeof input === "object" && !Voice.spokenText) input = speakTextFor(input);
      await Voice.speak(input);
    } catch (e) {}
  }
  // 白板指令先交給 D 組的清理函式（座標夾在畫布內、丟掉壞指令）
  function clean(items) {
    try { const W = WB(); if (W && W.validate) return W.validate(items || []) || []; } catch (e) {}
    return items || [];
  }
  function flowCall(name, ...args) {
    try { if (window.Flow && typeof Flow[name] === "function") return Flow[name](...args); } catch (e) { console.warn("Flow." + name + " 失敗", e); }
    return undefined;
  }

  // =====================================================
  // 對話框：window.Chat
  // =====================================================
  const Chat = {
    box: null,
    log: [],          // 最近的對話 [{ role:"me"|"tutor", text }]，問 AI 時一起帶過去
    // 加一則訊息。who = "tutor" | "me" | "sys"；回傳那個訊息的元件
    add(text, who = "tutor", opts = {}) {
      if (!this.box) return document.createElement("div");
      if (who !== "sys" && opts.remember !== false && text) {
        this.log.push({ role: who, text: String(text) });
        this.log = this.log.slice(-12);
      }
      const div = document.createElement("div");
      div.className = "msg " + who + (opts.cls ? " " + opts.cls : "");
      if (who === "tutor") {
        const name = document.createElement("div");
        name.className = "msg-name";
        name.textContent = "李小瑋助教";
        div.appendChild(name);
      }
      const body = document.createElement("div");
      body.className = "msg-body";
      body.textContent = opts.typing ? "" : text;
      div.appendChild(body);
      this.box.appendChild(div);
      this.scroll();
      return div;
    },
    // 分隔線：換課時用
    divider(text) {
      if (!this.box) return;
      const d = document.createElement("div");
      d.className = "msg-divider";
      d.textContent = text;
      this.box.appendChild(d);
      this.scroll();
    },
    scroll() { if (this.box) this.box.scrollTop = this.box.scrollHeight; },
    context() { return this.log.slice(-12); },
    clear() { if (this.box) this.box.innerHTML = ""; this.log = []; },
  };
  window.Chat = Chat;

  // =====================================================
  // 播放器本體
  // =====================================================
  const listeners = { state: [], done: [], say: [] };
  const P = {
    wb: null,
    lesson: null,
    idx: 0,
    busy: false,        // 正在畫圖／講話
    waiting: false,     // 正在等學生回答選擇題
    gen: 0,             // 第幾次播放；換課或重播時加 1，舊的播放會自己停
    answered: {},       // 哪幾步的題目已經記錄過成績（重講時不重複記）
    doneMarked: false,
  };

  function emit(type, data) { (listeners[type] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); }
  function state() {
    return {
      lesson: P.lesson, idx: P.idx, total: P.lesson ? P.lesson.steps.length : 0,
      busy: P.busy, waiting: P.waiting,
    };
  }
  const changed = () => emit("state", state());

  // 打字效果：一個字一個字出現（跳過動畫時立刻全部出現）
  async function typeInto(el, text, myGen) {
    const speed = (P.wb && P.wb.speed) || 1;
    for (let i = 0; i < text.length; i++) {
      if (myGen !== P.gen || (P.wb && P.wb.skip)) { el.textContent = text; break; }
      el.textContent = text.slice(0, i + 1);
      if (i % 3 === 0) Chat.scroll();
      await sleep(28 / speed);
    }
    el.textContent = text;
    Chat.scroll();
  }

  // 把白板恢復成「第 n 步開始之前」的樣子（不播動畫）
  async function rebuildBefore(n) {
    if (!P.wb || !P.lesson) return;
    P.wb.clear();
    P.wb.skip = true;
    for (let j = 0; j < n; j++) await P.wb.draw(clean(P.lesson.steps[j].draw));
    P.wb.skip = false;
  }

  // 播放第 n 步
  async function play(n) {
    if (!P.lesson || !P.lesson.steps[n]) return;
    const myGen = ++P.gen;
    stopVoice();
    // 舊的選擇題（重講或換課前留下的）鎖起來，只有新出的題目能按
    if (Chat.box) Chat.box.querySelectorAll(".choices button:not(:disabled)").forEach(b => (b.disabled = true));
    P.idx = n;
    P.busy = true; P.waiting = false;
    changed();
    const step = P.lesson.steps[n];
    const text = textFor(step);

    // 講話：語音開著 → 文字直接出現＋念出來；語音關著 → 打字效果
    emit("say", { text, question: false });
    const msg = Chat.add(text, "tutor", { typing: true });
    const body = msg.querySelector(".msg-body");
    let talk;
    if (voiceOn()) {
      body.textContent = text;
      Chat.scroll();
      msg.classList.add("speaking");
      talk = speak(step).then(() => msg.classList.remove("speaking"));
    } else {
      talk = typeInto(body, text, myGen);
    }
    // 畫圖和講話同時進行，兩個都結束才算播完
    const drawing = P.wb ? P.wb.draw(clean(step.draw)) : Promise.resolve();
    await Promise.all([talk, drawing]);
    msg.classList.remove("speaking");
    if (myGen !== P.gen) return;    // 播放途中被換課或重播了，就不往下做
    if (P.wb) P.wb.skip = false;
    P.busy = false;
    if (step.ask && step.ask.options) showQuestion(step.ask, n, myGen);
    else checkDone();
    changed();
  }

  // 出選擇題
  function showQuestion(ask, n, myGen) {
    P.waiting = true;
    const qMsg = Chat.add("❓ " + ask.q, "tutor", { cls: "question" });
    emit("say", { text: "❓ " + ask.q, question: true, el: qMsg });
    speak(ask.q);
    const box = document.createElement("div");
    box.className = "choices";
    ask.options.forEach((opt, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<span class="choice-key">${"ABCDEF"[i]}</span><span class="choice-text"></span>`;
      b.querySelector(".choice-text").textContent = opt;
      b.onclick = () => {
        if (myGen !== P.gen) return;
        box.querySelectorAll("button").forEach(x => (x.disabled = true));
        const correct = i === Number(ask.answer);
        b.classList.add("picked", correct ? "right" : "wrong");
        if (!correct && box.children[ask.answer]) box.children[ask.answer].classList.add("answer");
        Chat.add("ABCDEF"[i] + ". " + opt, "me");
        const reply = (correct ? "✅ " : "🤔 ") + (correct ? (ask.right || "答對了！") : (ask.wrong || "再想想看！"));
        Chat.add(reply, "tutor", { cls: correct ? "good" : "hmm" });
        emit("say", { text: reply, question: false });
        stopVoice();
        speak(correct ? ask.right : ask.wrong);
        // 記錄成績：同一步只記第一次作答
        if (!P.answered[n]) {
          P.answered[n] = true;
          const sid = P.lesson && P.lesson.sectionId;
          if (sid) flowCall("recordQuiz", sid, correct, ask.q);
        }
        P.waiting = false;
        checkDone();
        changed();
      };
      box.appendChild(b);
    });
    qMsg.after(box);
    Chat.scroll();
  }

  // 最後一步播完（有題目的話要答完）→ 記錄這一節完成
  function checkDone() {
    if (!P.lesson || P.idx !== P.lesson.steps.length - 1 || P.waiting) return;
    if (!P.doneMarked) {
      P.doneMarked = true;
      if (P.lesson.sectionId) flowCall("markDone", P.lesson.sectionId);
      emit("done", state());
    }
  }

  // ---------- 對外介面 ----------
  const Player = {
    init(svg, msgsBox) {
      const W = WB();
      if (W) P.wb = new W(svg);
      else console.warn("找不到 Whiteboard（whiteboard.js 沒載入）");
      Chat.box = msgsBox;
    },
    get wb() { return P.wb; },
    on(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    state,

    load(lesson) {
      P.gen++;
      stopVoice();
      if (P.wb) { P.wb.skip = false; P.wb.clear(); }
      P.lesson = lesson && Array.isArray(lesson.steps) ? { ...lesson, steps: lesson.steps.slice() } : { title: "", steps: [] };
      P.idx = 0; P.busy = false; P.waiting = false;
      P.answered = {}; P.doneMarked = false;
      // 上一堂課還沒回答的選擇題：鎖起來，免得學生按了沒反應
      if (Chat.box) Chat.box.querySelectorAll(".choices button").forEach(b => (b.disabled = true));
      changed();
    },
    play(i) { return play(i); },
    async next() {
      if (!P.lesson || P.busy || P.waiting || P.idx >= P.lesson.steps.length - 1) return;
      return play(P.idx + 1);
    },
    async prev() {
      if (!P.lesson || P.idx <= 0) return;
      P.gen++; stopVoice();
      const n = P.idx - 1;
      await rebuildBefore(n);
      return play(n);
    },
    async replay() {
      if (!P.lesson || !P.lesson.steps.length) return;
      P.gen++; stopVoice();
      await rebuildBefore(P.idx);
      return play(P.idx);
    },
    skip() {
      if (P.wb) P.wb.skip = true;
      stopVoice();
    },
    // 「我還是不會」：把新的講法接在後面，從新的部分開始播
    async appendSteps(steps) {
      if (!P.lesson || !Array.isArray(steps) || !steps.length) return;
      P.gen++; stopVoice();
      const start = P.lesson.steps.length;
      P.lesson.steps.push(...steps);
      P.doneMarked = true;   // 補充講解不算「新完成一次」
      await rebuildBefore(start);
      return play(start);
    },
    // 目前這一步（給「這裡怪怪的」用）
    currentStep() { return P.lesson ? P.lesson.steps[P.idx] : null; },
    currentText() { return textFor(this.currentStep()); },
    stopAll() { P.gen++; stopVoice(); if (P.wb) P.wb.skip = true; P.busy = false; P.waiting = false; changed(); },
  };

  window.Player = Player;
})();
