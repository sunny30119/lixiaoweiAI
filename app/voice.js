// =====================================================
// 語音朗讀（E 組）— window.Voice
// 用瀏覽器內建的「語音合成」（Web Speech API 的 speechSynthesis）把講解念出來。
// 完全免費、不連任何付費服務；聲音好不好聽要看學生的手機／電腦有裝哪些中文聲音。
//
// 兩種口氣：
//   teacher = 李小瑋老師的語氣（穩、清楚）
//   gossip  = 說八卦的方式（語速快一點、音調高一點）
//
// 給其他組用的介面（規格 CONTRACTS.md 4.2）：
//   Voice.supported            這個瀏覽器能不能說話（不能的話 speak 直接結束，不會報錯）
//   Voice.enabled              開關（會記在 localStorage）
//   Voice.style                "teacher" | "gossip"（會記在 localStorage）
//   Voice.textFor(step)        要「顯示」的文字：八卦口氣而且有 step.gossip 就用它，否則 step.say
//   await Voice.speak(文字)    念完才結束；被 stop() 打斷也會結束（不會卡住）
//                              也可以直接丟 step 物件進來：會自動挑 step.speak（朗讀版）來念
//   Voice.stop()               立刻停
//   Voice.rate                 語速倍率（0.5～2，預設 1；會記在 localStorage）
//   Voice.on("start"|"end", fn)
//
// 額外的（規格沒有，但 UI 組可以用）：
//   Voice.unlock()             iPhone／iPad 一定要「學生點一下」之後才准發聲 → 在第一次點擊時呼叫
//                              （這個檔案也會自己在第一次點擊時偷偷呼叫一次，UI 組再叫一次也沒關係）
//   Voice.ready                Promise：聲音清單載入好了
//   Voice.voices()             偵測到的中文聲音清單 [{ name, lang, local }]
//   Voice.voiceFor(style)      某種口氣目前用哪個聲音（名字）
//   Voice.setVoice(名字, style) 指定某種口氣用哪個聲音（名字傳 "" = 自動挑）
//   Voice.spokenText(step)     這一步實際要「念」的文字（還沒經過符號轉換）
//   Voice.toSpeech(文字)       把符號轉成念得出來的中文（F = m × a → F 等於 m 乘以 a）
//   Voice.splitSentences(文字) 把長文字切成一小句一小句
//   Voice.speaking             現在是不是正在念
//   Voice.on("blocked", fn)    瀏覽器不准發聲（多半是 iPhone 還沒點過畫面）
//   Voice.on("change", fn)     設定改了（開關、口氣、語速、聲音）
// =====================================================

(function (root) {
  "use strict";

  // ---------- 1. 兩種口氣的聲音參數 ----------
  // rate = 語速（1 是正常）、pitch = 音調（1 是正常）
  // 實際語速 = 這裡的 rate × 使用者在設定調的 Voice.rate
  const STYLES = {
    teacher: { label: "李小瑋老師", rate: 0.95, pitch: 1.0 },  // 穩、清楚
    gossip:  { label: "說八卦",     rate: 1.15, pitch: 1.25 }, // 快一點、高一點，像在講悄悄話很興奮
  };

  // ---------- 2. 設定（存在 localStorage，關掉網頁再開還記得） ----------
  const STORE_KEY = "tutorVoice";
  const DEFAULTS = { enabled: true, style: "teacher", rate: 1, voiceTeacher: "", voiceGossip: "" };

  function loadSettings() {
    try {
      const raw = root.localStorage && root.localStorage.getItem(STORE_KEY);
      if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
    } catch (e) { /* 無痕模式之類的會讀不到，就用預設值 */ }
    return Object.assign({}, DEFAULTS);
  }
  function saveSettings() {
    try { root.localStorage && root.localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) {}
  }
  const settings = loadSettings();

  // ---------- 3. 瀏覽器支不支援 ----------
  const synth = root.speechSynthesis;
  const supported = !!(synth && root.SpeechSynthesisUtterance);

  // ---------- 4. 小小的事件系統：on / off / emit ----------
  const handlers = {};
  function on(name, fn) { (handlers[name] = handlers[name] || []).push(fn); return Voice; }
  function off(name, fn) { handlers[name] = (handlers[name] || []).filter(f => f !== fn); return Voice; }
  function emit(name, data) { (handlers[name] || []).forEach(fn => { try { fn(data); } catch (e) {} }); }

  // =====================================================
  // 5. 文字處理：把符號念得自然
  // =====================================================

  // 表情符號、國旗、變體選擇字元……全部拿掉，不念
  const EMOJI_RE = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}︎️‍⃣])/gu;

  // ① ② … 念成「一、二」
  const CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩";
  const CN_DIGIT = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

  // 上標數字（x² 的 ²）
  const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "負" };

  // 數字後面的單位 → 中文（長的寫前面，先比對）
  // 只有「緊接在數字後面」才換，所以 F = m × a 裡的 m 不會被念成「公尺」
  const UNITS = [
    ["km/h", "公里每小時"], ["m/s²", "公尺每平方秒"], ["m/s2", "公尺每平方秒"], ["m/s", "公尺每秒"], ["cm/s", "公分每秒"],
    ["g/cm³", "公克每立方公分"], ["g/cm3", "公克每立方公分"], ["kg/m³", "公斤每立方公尺"], ["g/mL", "公克每毫升"],
    ["km²", "平方公里"], ["m²", "平方公尺"], ["cm²", "平方公分"], ["m³", "立方公尺"], ["cm³", "立方公分"],
    ["kWh", "千瓦小時"], ["kW", "千瓦"], ["kJ", "千焦耳"], ["kcal", "大卡"], ["cal", "卡"], ["kPa", "千帕"], ["hPa", "百帕"],
    ["km", "公里"], ["cm", "公分"], ["mm", "毫米"], ["nm", "奈米"], ["μm", "微米"], ["kg", "公斤"], ["mg", "毫克"], ["g", "公克"],
    ["mL", "毫升"], ["ml", "毫升"], ["L", "公升"], ["min", "分鐘"], ["ms", "毫秒"], ["Hz", "赫茲"], ["Pa", "帕"], ["mA", "毫安培"],
    ["m", "公尺"], ["s", "秒"], ["h", "小時"], ["N", "牛頓"], ["J", "焦耳"], ["W", "瓦特"], ["V", "伏特"], ["A", "安培"], ["Ω", "歐姆"],
  ];
  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
  const UNIT_RE = new RegExp("(\\d)\\s*(" + UNITS.map(u => escapeRe(u[0])).join("|") + ")(?![A-Za-z0-9²³])", "g");
  const UNIT_MAP = Object.fromEntries(UNITS);

  function toSpeech(input) {
    let t = String(input == null ? "" : input);

    // (1) 拿掉 HTML 標籤（例如 <b>）、表情符號
    t = t.replace(/<\/?[a-zA-Z][^<>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "和");
    t = t.replace(EMOJI_RE, "");
    // 全形英數字 → 半形（ＦＭ１２ → FM12），比較好處理
    t = t.replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
    // 數字中間的千分位逗號拿掉（1,290 → 1290）
    t = t.replace(/(\d),(?=\d{3}\b)/g, "$1");

    // (2) 課本頁碼：p.203–205 → 第203到205頁
    t = t.replace(/\bp\.\s?(\d+)\s*[–—\-~～]\s*(\d+)/gi, "第$1到$2頁").replace(/\bp\.\s?(\d+)/gi, "第$1頁");

    // (3) 溫度、角度、百分比
    t = t.replace(/(-|−)?(\d+(?:\.\d+)?)\s*°\s*C\b/g, (m, neg, n) => "攝氏" + (neg ? "負" : "") + n + "度");
    t = t.replace(/°\s*C\b/g, "度C").replace(/(\d+(?:\.\d+)?)\s*°\s*F\b/g, "華氏$1度");
    t = t.replace(/°/g, "度");
    t = t.replace(/(\d+(?:\.\d+)?)\s*[%％]/g, "百分之$1");

    // (4) 範圍：30～60、初七-八、5-10 → 到
    t = t.replace(/(\d)\s*[~～〜–—]\s*(?=\d)/g, "$1到");

    // (5) 分數符號、根號
    t = t.replace(/½/g, "二分之一").replace(/⅓/g, "三分之一").replace(/¼/g, "四分之一").replace(/¾/g, "四分之三").replace(/⅔/g, "三分之二");
    t = t.replace(/√\s*\(([^)]+)\)/g, "根號$1").replace(/√/g, "根號");

    // (6) 單位（一定要在數學符號前面做，m/s 的斜線才不會被當成除號）
    t = t.replace(UNIT_RE, (m, d, u) => d + " " + UNIT_MAP[u]);

    // (7) 次方：x² → x平方、10⁸ → 10的8次方、10¹² → 10的12次方、x^3 → x的3次方
    t = t.replace(/([⁻⁰¹²³⁴-⁹]{2,})/g, m => "的" + m.split("").map(c => c === "²" ? "2" : c === "³" ? "3" : SUP[c]).join("") + "次方");
    t = t.replace(/²/g, "平方").replace(/³/g, "立方");
    t = t.replace(/([⁻⁰¹⁴-⁹]+)/g, m => "的" + m.split("").map(c => SUP[c]).join("") + "次方");
    t = t.replace(/\^\s*2(?!\d)/g, "平方").replace(/\^\s*3(?!\d)/g, "立方").replace(/\^\s*\(?(-?\w+)\)?/g, "的$1次方");

    // (8) 純數字的分數：3/4 → 4分之3（課本常這樣念）
    t = t.replace(/(\d+)\s*\/\s*(\d+)/g, "$2分之$1");

    // (9) 括號裡如果只有英文（例如「功（work）」），整個跳過不念
    t = t.replace(/[（(]\s*[A-Za-z][A-Za-z\s.,'’\-:&]*[）)]/g, "");

    // (10) 數學與箭號（箭號要先做，不然 -> 的 > 會被念成「大於」）
    t = t.replace(/\s*(?:→|⇒|➜|➔|⟶|－>|->)\s*/g, "，變成");
    t = t.replace(/\s*[×✕*]\s*/g, " 乘以 ").replace(/\s*÷\s*/g, " 除以 ");
    t = t.replace(/\s*≠\s*/g, " 不等於 ").replace(/\s*[≈≒]\s*/g, " 約等於 ");
    t = t.replace(/\s*[≥≧]\s*/g, " 大於等於 ").replace(/\s*[≤≦]\s*/g, " 小於等於 ");
    t = t.replace(/\s*[＞>]\s*/g, " 大於 ").replace(/\s*[＜<]\s*/g, " 小於 ");
    t = t.replace(/\s*[＝=]\s*/g, " 等於 ");
    t = t.replace(/\s*±\s*/g, " 正負 ");
    t = t.replace(/\s*[＋+]\s*/g, " 加 ");
    t = t.replace(/[←⇐⇄⇅↔⟵]/g, " ");
    t = t.replace(/\s*↑/g, "上升").replace(/\s*↓/g, "下降");
    // 減號：前面是數字/英文字母/右括號 → 「減」；其他（例如 -5）→「負」
    t = t.replace(/([0-9A-Za-z)）])\s*[−\-－]\s*(?=[0-9A-Za-z(（])/g, "$1 減 ");
    t = t.replace(/[−\-－](?=\d)/g, "負");

    // (11) ① ② → 一、二
    t = t.replace(/[①-⑩]/g, c => CN_DIGIT[CIRCLED.indexOf(c)] + "，");

    // (12) 其他會被念出怪聲音的符號 → 停頓或拿掉
    t = t.replace(/\\n|\n|\r/g, "。");        // 換行 → 停一下
    t = t.replace(/[｜|]/g, "，").replace(/……|…|⋯/g, "，");
    t = t.replace(/[「」『』《》〈〉【】"“”‘’＊#＃_＿]/g, "");
    t = t.replace(/[✔✘✓✗☆★◎○●□■▲△▼▽◆◇]/g, "");
    t = t.replace(/\s+/g, " ");
    t = t.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "$1"); // 中文字之間的空白拿掉
    t = t.replace(/\s*([，。！？、：；,.!?])\s*/g, "$1"); // 標點前後不要空白
    t = t.replace(/([，。、：；,])(?:[，。、：；,])+/g, "$1"); // 連續標點只留一個
    t = t.replace(/^[，。、：；,\s]+/, "");
    return t.trim();
  }

  // 把長文字切成一小句一小句：
  // 手機（特別是 iPhone Safari、Android Chrome）念太長的一句會中途斷掉或卡住，所以一句一句念最保險。
  const MAX_CHUNK = 40; // 一小段最多幾個字（大約 8～10 秒）
  function splitSentences(text) {
    const s = String(text || "").trim();
    if (!s) return [];
    // 先依句號、問號、驚嘆號、分號切
    const sentences = s.match(/[^。！？!?；;]+[。！？!?；;]*/g) || [s];
    const out = [];
    sentences.forEach(sen => {
      sen = sen.trim();
      if (!sen) return;
      if (sen.length <= MAX_CHUNK) { out.push(sen); return; }
      // 太長 → 再依逗號、頓號、冒號切，盡量湊滿但不超過上限
      const parts = sen.match(/[^，,、：:]+[，,、：:]*/g) || [sen];
      let buf = "";
      parts.forEach(p => {
        if ((buf + p).length > MAX_CHUNK && buf) { out.push(buf); buf = ""; }
        // 單一片段本身就超長（沒有標點）→ 硬切
        while (p.length > MAX_CHUNK) { out.push(p.slice(0, MAX_CHUNK)); p = p.slice(MAX_CHUNK); }
        buf += p;
      });
      if (buf) out.push(buf);
    });
    // 太短的碎片（例如「好。」）併到下一句，念起來比較順
    const merged = [];
    out.forEach(c => {
      const last = merged[merged.length - 1];
      if (last && last.length < 6 && (last + c).length <= MAX_CHUNK) merged[merged.length - 1] = last + c;
      else merged.push(c);
    });
    // 只剩標點的片段丟掉
    return merged.filter(c => /[^\s，。！？!?；;、：:,.]/.test(c));
  }

  // =====================================================
  // 6. 挑聲音
  // =====================================================
  let voiceList = [];   // 瀏覽器給的所有聲音
  let readyResolve;
  const ready = new Promise(r => { readyResolve = r; });

  // 把 "zh_TW" 之類的寫法統一成 "zh-tw"
  const normLang = l => String(l || "").replace(/_/g, "-").toLowerCase();
  function isChinese(v) {
    const l = normLang(v.lang);
    return /^(zh|cmn|yue)\b/.test(l) || /中文|國語|普通话|粵語|粤語/.test(v.name || "");
  }
  // 打分數：台灣優先，其次中國、香港；好聽的（Natural / Premium）加分
  function scoreVoice(v) {
    const l = normLang(v.lang), n = v.name || "";
    let s = 0;
    if (/zh-tw|cmn-hant-tw|zh-hant/.test(l) || /臺灣|台灣|Taiwan|Mei-?Jia|HsiaoChen|HsiaoYu|Hanhan|Yating|YunJhe|Zhiwei/i.test(n)) s += 100;
    else if (/zh-cn|cmn-hans|zh-hans|^zh$|cmn/.test(l)) s += 60;
    else if (/zh-hk|yue/.test(l)) s += 30;   // 香港多半是粵語，排最後
    if (/Natural|Neural|Premium|Enhanced|增強|高品質/i.test(n)) s += 15;
    if (/Google/i.test(n)) s += 5;
    if (v.default) s += 2;
    return s;
  }
  function chineseVoices() {
    return voiceList.filter(isChinese).sort((a, b) => scoreVoice(b) - scoreVoice(a));
  }
  function voicesInfo() {
    return chineseVoices().map(v => ({ name: v.name, lang: v.lang, local: !!v.localService, isDefault: !!v.default }));
  }
  function loadVoices() {
    if (!supported) return;
    try { voiceList = synth.getVoices() || []; } catch (e) { voiceList = []; }
    // 注意：這裡不能寫 Voice.voices()——新版 Chrome 一開網頁就給聲音清單，
    // 這時下面的 Voice 物件還沒建好，會整個檔案當掉、完全沒聲音（2026-12-04 修）
    if (voiceList.length) { readyResolve(); emit("voices", voicesInfo()); }
  }
  if (supported) {
    loadVoices();
    // Chrome 的聲音清單是「晚一點」才載入的，要等這個事件
    try {
      if (synth.addEventListener) synth.addEventListener("voiceschanged", loadVoices);
      else synth.onvoiceschanged = loadVoices;
    } catch (e) {}
    // 有些瀏覽器永遠不會給清單（或事件不來）→ 最多等 2 秒就當作好了
    setTimeout(() => { loadVoices(); readyResolve(); }, 2000);
  } else {
    readyResolve();
  }

  // 找出某種口氣要用的聲音物件：有指定就用指定的，否則自動挑分數最高的中文聲音
  function pickVoice(style) {
    const want = style === "gossip" ? settings.voiceGossip : settings.voiceTeacher;
    const zh = chineseVoices();
    if (want) {
      const found = voiceList.find(v => v.name === want);
      if (found) return found;
    }
    return zh[0] || null; // 一個中文聲音都沒有 → 交給瀏覽器用 lang 自己找
  }

  // =====================================================
  // 7. 念出來
  // =====================================================
  let session = 0;          // 每次 speak 拿一個號碼；stop() 會讓號碼作廢
  let pending = [];         // 正在等的那一小句（stop 時要叫它結束）
  let keepAlive = [];       // 留住 utterance，避免 Chrome 把它回收掉、onend 永遠不來
  let speakingNow = false;

  // 念「一小句」：念完、出錯、被停、或超時都會 resolve（絕對不會卡住）
  function sayChunk(chunk, mySession, style) {
    return new Promise(resolve => {
      let done = false;
      const finish = (why) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        pending = pending.filter(p => p !== finish);
        keepAlive = keepAlive.filter(x => x !== u);
        resolve(why);
      };
      const u = new root.SpeechSynthesisUtterance(chunk);
      const p = STYLES[style] || STYLES.teacher;
      const v = pickVoice(style);
      if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = "zh-TW"; }
      u.rate = clamp(p.rate * settings.rate, 0.5, 2);
      u.pitch = clamp(p.pitch, 0, 2);
      u.volume = 1;
      u.onend = () => finish("end");
      u.onerror = (e) => {
        // not-allowed = iPhone 還沒被點過，瀏覽器不准發聲
        if (e && e.error === "not-allowed") emit("blocked", e.error);
        finish(e && e.error ? e.error : "error");
      };
      // 保險：有些瀏覽器 onend 不會來 → 估計念完的時間，再多給 4 秒就當作結束
      const guess = (chunk.length * 0.38) / u.rate + 4;
      const timer = setTimeout(() => finish("timeout"), guess * 1000);
      pending.push(finish);
      keepAlive.push(u);
      if (mySession !== session) { finish("stopped"); return; }
      try { synth.speak(u); } catch (e) { finish("error"); }
    });
  }

  const clamp = (x, a, b) => Math.max(a, Math.min(b, Number(x) || 1));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function speak(input) {
    if (!supported || !settings.enabled) return;
    // 可以傳文字，也可以傳整個 step
    const raw = (input && typeof input === "object") ? spokenText(input) : input;
    const chunks = splitSentences(toSpeech(raw));
    const wasBusy = speakingNow || synth.speaking || synth.pending;
    stopInternal();                      // 先把上一段停掉（上一段的 Promise 會跟著結束）
    const my = ++session;
    if (!chunks.length) return;
    // Chrome 的小毛病：cancel 之後馬上 speak，有時會被吃掉 → 等一下下
    if (wasBusy) await wait(60);
    if (my !== session) return;
    try { if (synth.paused) synth.resume(); } catch (e) {}
    speakingNow = true;
    emit("start", { text: raw, chunks });
    let stopped = false;
    for (const c of chunks) {
      if (my !== session) { stopped = true; break; }
      const why = await sayChunk(c, my, settings.style);
      if (why === "not-allowed") { stopped = true; break; } // 不准發聲就不要一句一句再試了
    }
    if (my !== session) stopped = true;
    if (my === session) speakingNow = false;
    emit("end", { stopped });
  }

  // 內部的停止：作廢目前的號碼、叫瀏覽器閉嘴、讓等待中的 Promise 全部結束
  function stopInternal() {
    session++;
    speakingNow = false;
    if (supported) { try { synth.cancel(); } catch (e) {} }
    pending.slice().forEach(fin => fin("stopped"));
    pending = [];
  }
  function stop() { stopInternal(); }

  // iPhone／iPad：一定要在「使用者點擊」的那一瞬間先發一次聲，之後才准自由說話。
  // 這裡念一個「靜音的空白」來解鎖。
  let unlocked = false;
  function unlock() {
    if (!supported || unlocked) return;
    unlocked = true;
    try {
      const u = new root.SpeechSynthesisUtterance(" ");
      u.volume = 0;
      u.lang = "zh-TW";
      synth.speak(u);
      if (synth.paused) synth.resume();
    } catch (e) {}
    loadVoices();
  }
  // 自動保險：第一次點畫面／按鍵就解鎖（UI 組另外再呼叫也沒關係）
  if (supported && root.document && root.document.addEventListener) {
    const auto = () => {
      unlock();
      ["pointerdown", "touchend", "click", "keydown"].forEach(ev => root.document.removeEventListener(ev, auto, true));
    };
    ["pointerdown", "touchend", "click", "keydown"].forEach(ev => root.document.addEventListener(ev, auto, true));
    // 網頁被切到背景（換 App、關分頁）→ 停止，免得 Safari 卡在半句
    root.addEventListener && root.addEventListener("pagehide", stop);
  }

  // =====================================================
  // 8. 依口氣挑文字
  // =====================================================
  // 要「顯示」在畫面上的文字
  function textFor(step) {
    if (!step) return "";
    if (typeof step === "string") return step;
    if (settings.style === "gossip" && step.gossip) return step.gossip;
    return step.say || "";
  }
  // 要「念」的文字：有朗讀版就念朗讀版
  function spokenText(step) {
    if (!step) return "";
    if (typeof step === "string") return step;
    if (settings.style === "gossip" && step.gossip) return step.gossipSpeak || step.gossip;
    return step.speak || step.say || "";
  }

  // =====================================================
  // 9. 組成 window.Voice
  // =====================================================
  const Voice = {
    supported,
    STYLES,
    ready,
    textFor, spokenText, toSpeech, splitSentences,
    speak, stop, unlock, on, off,
    voices: voicesInfo,
    allVoiceCount() { return voiceList.length; },
    voiceFor(style) { const v = pickVoice(style || settings.style); return v ? v.name : ""; },
    setVoice(name, style) {
      const key = (style || settings.style) === "gossip" ? "voiceGossip" : "voiceTeacher";
      settings[key] = name || "";
      saveSettings(); emit("change", { [key]: settings[key] });
    },
    get speaking() { return speakingNow; },
    get unlocked() { return unlocked; },
    get enabled() { return settings.enabled; },
    set enabled(v) { settings.enabled = !!v; if (!v) stop(); saveSettings(); emit("change", { enabled: settings.enabled }); },
    get style() { return settings.style; },
    set style(v) { settings.style = v === "gossip" ? "gossip" : "teacher"; saveSettings(); emit("change", { style: settings.style }); },
    get rate() { return settings.rate; },
    set rate(v) { settings.rate = clamp(v, 0.5, 2); saveSettings(); emit("change", { rate: settings.rate }); },
  };

  root.Voice = Voice;
  // 讓 node 也能載入來測試文字處理
  if (typeof module !== "undefined" && module.exports) module.exports = Voice;
})(typeof window !== "undefined" ? window : globalThis);
