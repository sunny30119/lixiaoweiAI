/**
 * 李小瑋 AI 助教 — 中間人（Google Apps Script）
 * ------------------------------------------------------------
 * 工作：學生網頁把問題交給這裡 → 這裡拿老師的金鑰去問 Gemini
 *       → 把「白板課程 JSON」傳回網頁。學生從頭到尾看不到金鑰。
 *
 * 需要在「專案設定 → 指令碼屬性」設定（就是程式專用的保險箱）：
 *   GEMINI_API_KEY   你的 Gemini 金鑰（必填）
 *   DEV_PASSCODE     老師帳號的通行碼（登入時班級填「老師」）（必填）
 *   MODELS           備用模型，逗號分開（選填）。平常在試算表「⚙️ 設定」選「做課模型」「即時模型」就好，
 *                    選的那個用不了時才依序改用這裡的。預設：gemini-3.5-flash,gemini-3.5-flash-lite
 *   LOG_SHEET_ID     （只有程式「沒有」綁在試算表上時才需要，setupLog 會自動填）
 *
 * 建議做法：從試算表「擴充功能 → Apps Script」開，程式就綁在那份試算表上，
 *           試算表上方會出現「🧑‍🏫 李小瑋助教」選單，金鑰也能從選單設定。
 *
 * 檔案分工：
 *   Code.gs         入口（依 action 分流）＋問 AI
 *   Lessons.gs      學主題／考前複習的課程（含「課程快取」、預先產生）
 *   Prompt.gs       給 AI 的工作說明書（核心規則）
 *   PromptBoard.gs  畫圖規則（畫板組提供 boardRules()）
 *   PromptVoice.gs  兩種口氣（語音組提供 voiceStyleRules(style)）
 *   Accounts.gs     登入、每日次數、試算表設定與紀錄、選單
 *
 * 網頁送來的動作（action）：
 *   ping 測試連線｜login 登入｜lesson 學主題/考前複習｜ask 問問題｜stuck 我還是不會
 *   quiz 記一題測驗對錯｜report 這裡怪怪的
 *
 * 版本：M4（2026-11-30）— 加上 lesson（快取）、quiz、report、兩種口氣
 */

const DEFAULT_MODELS = 'gemini-3.5-flash,gemini-3.5-flash-lite';

// ===== 網頁打進來的入口 =====
function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: '看不懂傳來的資料' });
  }
  try {
    if (req.action === 'ping') return reply({ ok: true, message: '連線成功！' });

    // 1. 檢查登入（每一次都檢查，網頁不能假裝自己登入過）
    const who = checkLogin(req);
    if (!who.ok) return reply({ ok: false, error: who.error, needLogin: true });

    // 2. 依動作分流
    switch (req.action) {
      case 'login':
        return reply({ ok: true, user: { cls: who.cls, seat: who.seat, isTeacher: who.isTeacher }, remaining: remainingToday(who) });
      case 'quiz':                       // 記一題測驗對錯（不扣次數）
        writeQuiz(req, who);
        return reply({ ok: true });
      case 'report':                     // 這裡怪怪的（不扣次數）
        writeReport(req, who);
        return reply({ ok: true });
      case 'lesson':                     // 學主題／考前複習（在 Lessons.gs，有快取）
        return reply(handleLesson(req, who));
      case 'ask':
      case 'stuck':
        return reply(askForStudent(req, who, buildUserText(req), cleanStyle(req.style), req.action));
      default:
        return reply({ ok: false, error: '不認識的動作：' + String(req.action).slice(0, 20) });
    }
  } catch (err) {
    return reply({ ok: false, error: String(err.message || err) });
  }
}

// 用瀏覽器直接打開網址時，顯示這句（確認有部署成功）
function doGet() {
  return reply({ ok: true, message: '李小瑋 AI 助教的中間人正在運作。' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// 口氣只接受這兩種，其他一律當老師口氣
function cleanStyle(s) { return s === 'gossip' ? 'gossip' : 'teacher'; }

// ===== 學生要「真的問 AI」時都走這裡：檢查能不能問 → 問 → 扣一次 → 記帳 =====
// 回傳 { ok, lesson, remaining } 或 { ok:false, error }
function askForStudent(req, who, userText, style, mode) {
  const before = remainingToday(who);
  if (!who.isTeacher && !who.systemOpen) return { ok: false, error: '助教休息中，老師暫時關閉了提問功能。' };
  if (before !== null && before <= 0) {
    return { ok: false, error: '今天的 ' + who.limit + ' 次已經用完了，明天再來喔！', remaining: 0 };
  }
  const t0 = Date.now();
  try {
    // 老師帳號點開新課 → 用「做課模型」；其他（學生、問問題）→ 用「即時模型」
    const kind = who.isTeacher && (mode === 'learn' || mode === 'review') ? 'build' : 'live';
    const result = askGemini(userText, style, mode, kind);
    addCount(who);
    writeLog(req, who, result.model, result.usage, (Date.now() - t0) / 1000, '成功');
    result.lesson.style = style;
    result.lesson.mode = mode;
    return { ok: true, lesson: result.lesson, remaining: remainingToday(who), model: result.model };
  } catch (err) {
    writeLog(req, who, '', null, (Date.now() - t0) / 1000, String(err.message || err));
    return { ok: false, error: String(err.message || err), remaining: before };
  }
}

// ===== 把學生的需求整理成要給 AI 的話 =====
function buildUserText(req) {
  const q = String(req.question || '').slice(0, 1000);
  const ctx = (Array.isArray(req.context) ? req.context : []).slice(-8).map(function (t) {
    return (t && t.role === 'me' ? '學生：' : '助教：') + String((t && t.text) || '').slice(0, 300);
  }).join('\n');

  if (req.action === 'stuck') {
    return '【模式：學生卡住了】\n原本的問題：' + q +
      '\n\n剛才的教學內容：\n' + ctx +
      '\n\n學生按了「我還是不會」。請換一種完全不同的講法（不同的比喻或不同的圖），' +
      '這次要把完整的解法一步一步講完、畫完，最後出一題類似的題目確認他懂了。';
  }
  // 預設：問問題
  return '【模式：問問題】\n' +
    (ctx ? '前面的對話：\n' + ctx + '\n\n' : '') +
    '學生的問題：' + q +
    '\n\n請先用提示引導，不要直接給最後答案。';
}

// ===== 呼叫 Gemini（失敗會自動重試、換下一個模型）=====
// style：teacher/gossip　mode：learn/review/ask/stuck（決定系統提示詞）
// kind：'build' 做課（用「做課模型」）／'live' 學生當場用（用「即時模型」）
function askGemini(userText, style, mode, kind) {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('GEMINI_API_KEY');
  if (!key) throw new Error('老師還沒設定 GEMINI_API_KEY');
  const models = modelsFor(kind);

  const body = {
    systemInstruction: { parts: [{ text: getSystemPrompt(cleanStyle(style), mode || 'ask') }] },
    contents: [{ role: 'user', parts: [{ text: userText }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.5 },
  };

  let lastErr = '';
  const tried = [];   // 用不了的模型和原因，例如「gemini-4-argon：429 額度用完」
  for (let m = 0; m < models.length; m++) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = UrlFetchApp.fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + models[m] + ':generateContent',
        {
          method: 'post',
          contentType: 'application/json',
          headers: { 'x-goog-api-key': key },
          payload: JSON.stringify(body),
          muteHttpExceptions: true,
        });
      const code = res.getResponseCode();
      if (code === 200) {
        const data = JSON.parse(res.getContentText());
        const text = data.candidates && data.candidates[0] && data.candidates[0].content &&
          data.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('');
        if (!text) { lastErr = models[m] + ' 沒有回答'; break; }
        const parsed = parseLoose(text);
        if (!parsed) {
          // AI 寫的格式壞到修不好：同一個模型再請它寫一次
          lastErr = models[m] + ' 回答的格式壞掉';
          Logger.log('格式壞掉的回答（前 1500 字）：\n' + String(text).slice(0, 1500));
          continue;
        }
        return { lesson: cleanLesson(parsed, mode === 'learn' || mode === 'review' ? 'teacher' : 'ai'), model: models[m], usage: data.usageMetadata || null, tried: tried };
      }
      lastErr = models[m] + ' 回應 ' + code;
      if ((code === 503 || code === 500) && attempt === 0) { Utilities.sleep(2000); continue; }  // 塞車：等一下再試
      tried.push(models[m] + '：' + explainCode(code, res.getContentText()));
      break;  // 404（沒這個模型）、429（額度用完）等：直接換下一個模型
    }
    if (tried.length < m + 1 && lastErr.indexOf(models[m]) === 0) tried.push(models[m] + '：' + lastErr.slice(models[m].length).trim());
  }
  throw new Error('AI 暫時沒有回應（' + lastErr + '），請稍後再試｜' + tried.join('｜'));
}

// 要用哪些模型（依序試）：試算表「⚙️ 設定」選的那個排第一，後面接備用的
function modelsFor(kind) {
  const props = PropertiesService.getScriptProperties();
  const backup = (props.getProperty('MODELS') || DEFAULT_MODELS).split(',');
  let chosen = '';
  try {
    const ss = logBook();
    if (ss) chosen = readSettings(ss)[kind === 'build' ? '做課模型' : '即時模型'] || '';
  } catch (e) {}
  const out = [];
  [chosen].concat(backup).forEach(function (m) {
    m = String(m || '').trim().replace(/^models\//, '');
    if (/^[A-Za-z0-9._-]{1,80}$/.test(m) && out.indexOf(m) < 0) out.push(m);
  });
  return out;
}

// 把 Google 回的錯誤代碼翻成白話（附 Google 原本的說明前 80 字）
function explainCode(code, body) {
  const why = {
    400: '要求格式不被接受（可能這個模型不支援某個設定）',
    401: '金鑰不對', 403: '沒有權限（可能要付費版才能用）',
    404: '找不到這個模型（名字不對，或你的金鑰不能用）',
    429: '額度用完（免費版可能沒有這個模型的額度，或今天的次數用完了）',
    500: 'Google 那邊出錯', 503: 'Google 塞車',
  }[code] || '其他錯誤';
  let msg = '';
  try { msg = (JSON.parse(body).error || {}).message || ''; } catch (e) {}
  return code + ' ' + why + (msg ? '〔' + String(msg).slice(0, 80) + '〕' : '');
}

function stripFence(t) {
  return String(t).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
}

// 讀 AI 的 JSON；讀不了就先修一修再讀；還是不行回傳 null
function parseLoose(text) {
  const t = stripFence(text);
  try { return JSON.parse(t); } catch (e) {}
  try { return JSON.parse(repairJson(t)); } catch (e) {}
  return null;
}

// 修 AI 常犯的 JSON 錯誤：
// 1. 文字裡夾了沒跳脫的雙引號，例如 "say":"這叫"直射"喔" → 把中間的引號改成「」
// 2. 文字裡直接換行 → 改成 \n
// 3. 結尾多一個逗號，例如 [1,2,] → [1,2]
function repairJson(s) {
  let out = '';
  let inStr = false;
  let openQuote = true;   // 下一個「文字中的引號」要換成「還是」
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!inStr) {
      if (c === '"') { inStr = true; openQuote = true; }
      out += c;
      continue;
    }
    if (c === '\\') { out += c + (s[i + 1] || ''); i++; continue; }
    if (c === '\n') { out += '\\n'; continue; }
    if (c === '\r') continue;
    if (c === '"') {
      // 看引號後面第一個不是空白的字：是 , } ] : 才是真的「結束引號」
      let j = i + 1;
      while (j < s.length && /\s/.test(s[j])) j++;
      const next = s[j];
      if (next === undefined || next === ',' || next === '}' || next === ']' || next === ':') {
        inStr = false;
        out += c;
      } else {
        out += openQuote ? '「' : '」';
        openQuote = !openQuote;
      }
      continue;
    }
    out += c;
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

// 檢查 AI 給的課程格式，壞掉的部分丟掉，網頁才不會當掉
// source：'teacher' = 依老師教材做的；'ai' = AI 自己想的
function cleanLesson(obj, source) {
  obj = obj || {};
  const out = {
    title: String(obj.title || 'AI 助教'),
    chapter: String(obj.chapter || ''),
    source: source === 'teacher' ? 'teacher' : 'ai',
    refuse: !!obj.refuse,
    steps: [],
  };
  (Array.isArray(obj.steps) ? obj.steps : []).slice(0, 16).forEach(function (s) {
    if (!s || !s.say) return;
    const step = { say: String(s.say), draw: Array.isArray(s.draw) ? s.draw.slice(0, 30) : [] };
    if (s.speak && String(s.speak) !== step.say) step.speak = String(s.speak);
    if (s.gossip) step.gossip = String(s.gossip);
    if (s.ask && Array.isArray(s.ask.options) && s.ask.options.length >= 2) {
      step.ask = {
        q: String(s.ask.q || '你覺得呢？'),
        options: s.ask.options.slice(0, 4).map(String),
        answer: Math.max(0, Math.min(Number(s.ask.answer) || 0, Math.min(s.ask.options.length, 4) - 1)),
        right: String(s.ask.right || '答對了！'),
        wrong: String(s.ask.wrong || '再想想看～'),
      };
    }
    out.steps.push(step);
  });
  if (!out.steps.length) out.steps.push({ say: '抱歉，我剛剛沒整理好，請再問一次。', draw: [] });
  return out;
}

// ===== 測試用：在編輯器選這個函式按「執行」 =====
function testAsk() {
  const req = { action: 'ask', question: '為什麼夏天比較熱？' };
  const t0 = Date.now();
  const result = askGemini(buildUserText(req), 'teacher', 'ask', 'live');
  writeLog(req, { cls: '老師', seat: 0 }, result.model, result.usage, (Date.now() - t0) / 1000, '成功');
  Logger.log(JSON.stringify(result.lesson, null, 2));
  const u = result.usage || {};
  notify('③ 測試 AI 成功！\n\n模型：' + result.model + '（即時模型）' + '\n課程標題：' + result.lesson.title +
    '\n共 ' + result.lesson.steps.length + ' 步\n第一步：' + result.lesson.steps[0].say +
    '\n\n用了 ' + (u.totalTokenCount || '?') + ' token，花了 ' + Math.round((Date.now() - t0) / 1000) + ' 秒。\n「使用紀錄」分頁多了一列。');
}

// 選單「測試做課模型」：只用「做課模型」問一題，用不了就直接說原因（不會偷偷換備用）
function testBuildModel() {
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) { notify('請先按選單「② 設定金鑰」。'); return; }
  const model = modelsFor('build')[0];
  const t0 = Date.now();
  let res;
  try {
    res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true,
      payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: '用一句話說明月亮為什麼有圓缺。' }] }] }),
    });
  } catch (e) {
    notify('「' + model + '」連不上：' + String(e.message || e)); return;
  }
  const code = res.getResponseCode();
  const sec = Math.round((Date.now() - t0) / 1000);
  if (code === 200) {
    notify('✅ 做課模型「' + model + '」可以用！（花了 ' + sec + ' 秒）\n\n預先產生課程會用它。');
  } else {
    notify('❌ 做課模型「' + model + '」不能用\n\n原因：' + explainCode(code, res.getContentText()) +
      '\n\n所以預先產生時，程式會自動改用備用的 flash。\n429 或 403：通常要改成付費版才能用這個模型。\n404：回「⚙️ 設定」重新選一個清單裡有的模型。');
  }
}

// 列出你的金鑰能用哪些模型（試算表選單「更新模型清單」會直接寫進分頁）
function listModels() {
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  fetchModelNames(key).forEach(function (n) { Logger.log(n); });
}
