/**
 * 登入、每日次數、試算表設定與紀錄
 * ------------------------------------------------------------
 * 試算表「李小瑋AI助教-使用紀錄」裡的分頁：
 *   ⚙️ 設定     每人每日次數、開放提問（開／關）
 *   班級        班級、人數、每日次數（空白＝用設定的預設）、全班通行碼（空白＝不用）
 *   學生通行碼  班級、座號、通行碼（執行 makePasscodes 會自動產生）
 *   使用紀錄    每問一次 AI 就多一列
 *   每日統計    每天自動加總
 *   學生統計    每個學生問了幾次
 *   課程快取    AI 做好的「學主題／考前複習」課（Lessons.gs），可以標「停用」重做
 *   測驗成績    學生每答一題就多一列（對／錯）
 *   怪怪的回報  學生按「這裡怪怪的」就多一列，老師處理完可以在「處理」欄打勾
 *
 * 登入規則：
 *   班級填「老師」＋ DEV_PASSCODE → 老師帳號，不限次數
 *   學生：這個座號有自己的通行碼 → 用自己的；沒有 → 用全班通行碼
 */

const TZ = 'Asia/Taipei';

// ---------- 小工具 ----------
// 全形數字轉半形、去掉空白和「班」字：「９０１班」→「901」
function norm(x) {
  return String(x === null || x === undefined ? '' : x).trim()
    .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
    .replace(/班$/, '').trim();
}

function today() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

// 找紀錄用的試算表：程式綁在試算表上時，就用那一份；否則用 LOG_SHEET_ID 記的那份
function logBook() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {}
  const id = PropertiesService.getScriptProperties().getProperty('LOG_SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : null;
}

// 在試算表裡就跳出小視窗；在編輯器執行就寫到執行記錄
function notify(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

// ---------- 試算表上方的選單 ----------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🧑‍🏫 李小瑋助教')
    .addItem('① 初始設定（建立分頁）', 'setupLog')
    .addItem('② 設定金鑰與老師通行碼', 'setKeys')
    .addItem('③ 測試 AI', 'testAsk')
    .addSeparator()
    .addItem('產生學生通行碼', 'makePasscodes')
    .addItem('預先產生某章課程', 'pregenChapter')
    .addItem('更新模型清單', 'refreshModelList')
    .addItem('測試做課模型', 'testBuildModel')
    .addItem('查看目前設定狀態', 'showStatus')
    .addToUi();
}

// 用小視窗輸入金鑰和老師通行碼，存進指令碼屬性（保險箱）
function setKeys() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const k = ui.prompt('② 設定金鑰（1/2）',
    '貼上 Gemini 金鑰（從 aistudio.google.com/apikey 建立）。\n已經設過、不想改就直接按「取消」。',
    ui.ButtonSet.OK_CANCEL);
  if (k.getSelectedButton() === ui.Button.OK && k.getResponseText().trim()) {
    props.setProperty('GEMINI_API_KEY', k.getResponseText().trim());
  }
  const p = ui.prompt('② 設定老師通行碼（2/2）',
    '你登入助教網頁時用的通行碼（班級填「老師」時要輸入這個）。\n不想改就直接按「取消」。',
    ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() === ui.Button.OK && p.getResponseText().trim()) {
    props.setProperty('DEV_PASSCODE', p.getResponseText().trim());
  }
  showStatus();
}

// 顯示設定好了沒（不會顯示金鑰本身）
function showStatus() {
  const props = PropertiesService.getScriptProperties();
  const ss = logBook();
  const has = function (name) { return ss && ss.getSheetByName(name) ? '✅' : '❌'; };
  notify(
    'Gemini 金鑰：' + (props.getProperty('GEMINI_API_KEY') ? '✅ 已設定' : '❌ 還沒設定（選單 ②）') + '\n' +
    '老師通行碼：' + (props.getProperty('DEV_PASSCODE') ? '✅ 已設定' : '❌ 還沒設定（選單 ②）') + '\n' +
    '分頁：⚙️ 設定 ' + has('⚙️ 設定') + '　班級 ' + has('班級') + '　學生通行碼 ' + has('學生通行碼') + '　使用紀錄 ' + has('使用紀錄') + '\n' +
    '　　　課程快取 ' + has('課程快取') + '　測驗成績 ' + has('測驗成績') + '　怪怪的回報 ' + has('怪怪的回報') + '\n' +
    '做課模型：' + modelsFor('build').join(' → ') + '\n' +
    '即時模型：' + modelsFor('live').join(' → ') + '\n（箭頭後面的是前一個用不了時的備用）');
}

// ---------- 模型選擇：在「⚙️ 設定」分頁用下拉選單選 ----------
const MODEL_ROWS = [
  ['做課模型', 'gemini-3.5-flash', '預先產生課程、老師帳號點開新課時用。想要品質高可以選比較厲害的（例如名字有 pro 的），慢一點、貴一點'],
  ['即時模型', 'gemini-3.5-flash', '學生問問題、按「我還是不會」、學生點開還沒做好的課時用。建議選快又便宜的 flash'],
];
const MODEL_LIST_SHEET = '模型清單';

// 補上模型的兩列＋下拉選單（重複執行不會蓋掉你選好的）
function ensureModelSettings(ss) {
  const sh = ss.getSheetByName('⚙️ 設定');
  if (!sh) return;
  let list = ss.getSheetByName(MODEL_LIST_SHEET);
  if (!list) {
    list = ss.insertSheet(MODEL_LIST_SHEET);
    list.getRange(1, 1, 1, 2).setValues([['可以選的模型', '說明']]).setFontWeight('bold').setBackground('#dbe7ff');
    list.getRange(2, 1, 2, 1).setValues([['gemini-3.5-flash'], ['gemini-3.5-flash-lite']]);
    list.getRange('B2').setValue('👉 按選單「更新模型清單」，會列出你的金鑰真的能用的所有模型');
    list.setColumnWidth(1, 260);
  }
  const names = sh.getDataRange().getValues().map(function (r) { return String(r[0]).trim(); });
  MODEL_ROWS.forEach(function (row) {
    let r = names.indexOf(row[0]) + 1;
    if (!r) {
      sh.appendRow(row);
      r = sh.getLastRow();
      names.push(row[0]);
    }
    try {
      const rule = SpreadsheetApp.newDataValidation()
        .requireValueInRange(list.getRange('A2:A200'), true)
        .setAllowInvalid(true)
        .setHelpText('點右邊的小箭頭選模型；沒看到想要的，按選單「更新模型清單」')
        .build();
      sh.getRange(r, 2).setDataValidation(rule);
    } catch (e) {}
  });
}

// 選單「更新模型清單」：問 Google 你的金鑰能用哪些模型，寫進「模型清單」分頁
function refreshModelList() {
  const ss = logBook();
  if (!ss) { notify('請先按選單「① 初始設定」。'); return; }
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) { notify('請先按選單「② 設定金鑰」。'); return; }
  const names = fetchModelNames(key);
  if (!names.length) { notify('讀不到模型清單，請確認金鑰是對的。'); return; }
  ensureModelSettings(ss);
  const list = ss.getSheetByName(MODEL_LIST_SHEET);
  list.getRange('A2:A').clearContent();
  list.getRange(2, 1, names.length, 1).setValues(names.map(function (n) { return [n]; }));
  notify('模型清單更新好了，共 ' + names.length + ' 個。\n\n回「⚙️ 設定」分頁，點「做課模型」或「即時模型」右邊的小箭頭就能選。\n\n提醒：名字有 pro 的比較厲害，但比較慢、比較貴，免費版可能不能用。選好之後可以按「③ 測試 AI」試試看。');
}

// 列出能產生文字的模型名字（gemini 開頭的排前面）
function fetchModelNames(key) {
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
    { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return [];
  const data = JSON.parse(res.getContentText());
  return (data.models || [])
    .filter(function (m) { return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0; })
    .map(function (m) { return String(m.name).replace(/^models\//, ''); })
    .filter(function (n) { return /^gemini/.test(n); })
    .sort();
}

// 讀「⚙️ 設定」分頁：回傳 { 項目: 值 }
function readSettings(ss) {
  const out = {};
  const sh = ss.getSheetByName('⚙️ 設定');
  if (!sh) return out;
  sh.getDataRange().getValues().slice(1).forEach(function (r) { if (r[0] !== '') out[String(r[0]).trim()] = r[1]; });
  return out;
}

// ---------- 登入 ----------
// ---------- 防亂猜：同一個帳號通行碼猜錯 5 次，鎖 10 分鐘 ----------
const LOCK_MAX_FAILS = 5;
const LOCK_SECONDS = 600;

function lockKey(req) {
  const cls = norm(req.cls);
  if (cls === '老師') return 'FAIL_老師';
  return 'FAIL_' + cls + '-' + (parseInt(norm(req.seat), 10) || 0);
}

function checkLogin(req) {
  let cache = null;
  try { cache = CacheService.getScriptCache(); } catch (e) {}
  const key = lockKey(req);
  const fails = cache ? (parseInt(cache.get(key), 10) || 0) : 0;
  if (fails >= LOCK_MAX_FAILS) {
    return { ok: false, error: '通行碼錯太多次，先鎖住 10 分鐘，等一下再試' };
  }
  const who = checkLoginRaw(req);
  if (cache) {
    if (!who.ok && /通行碼不對/.test(who.error)) {
      cache.put(key, String(fails + 1), LOCK_SECONDS);
    } else if (who.ok && fails) {
      cache.remove(key);
    }
  }
  return who;
}

function checkLoginRaw(req) {
  const props = PropertiesService.getScriptProperties();
  const cls = norm(req.cls);
  const pass = norm(req.pass);
  if (!cls) return { ok: false, error: '請輸入班級' };

  if (cls === '老師') {
    if (pass && pass === norm(props.getProperty('DEV_PASSCODE'))) {
      return { ok: true, isTeacher: true, cls: '老師', seat: 0, limit: null, systemOpen: true };
    }
    return { ok: false, error: '老師通行碼不對' };
  }

  const seat = parseInt(norm(req.seat), 10);
  if (!seat || seat < 1) return { ok: false, error: '座號要填數字' };

  const ss = logBook();
  if (!ss) return { ok: false, error: '老師還沒完成設定（setupLog）' };
  const settings = readSettings(ss);

  // 找班級
  const clsSheet = ss.getSheetByName('班級');
  const clsRow = clsSheet ? clsSheet.getDataRange().getValues().slice(1)
    .filter(function (r) { return norm(r[0]) === cls; })[0] : null;
  if (!clsRow) return { ok: false, error: '找不到「' + cls + '」這個班級，請檢查班級有沒有打錯' };
  const size = parseInt(clsRow[1], 10);
  if (size && seat > size) return { ok: false, error: cls + ' 班只有 ' + size + ' 號，請檢查座號' };

  // 找這個學生自己的通行碼
  const stuSheet = ss.getSheetByName('學生通行碼');
  const stuRow = stuSheet ? stuSheet.getDataRange().getValues().slice(1)
    .filter(function (r) { return norm(r[0]) === cls && parseInt(r[1], 10) === seat; })[0] : null;
  const ownCode = stuRow ? norm(stuRow[2]) : '';
  const classCode = norm(clsRow[3]);
  const expected = ownCode || classCode;
  if (!expected) return { ok: false, error: '這個座號還沒有通行碼，請問老師' };
  if (pass !== expected) return { ok: false, error: '通行碼不對' };

  const limit = parseInt(clsRow[2], 10) || parseInt(settings['每人每日次數'], 10) || 15;
  const systemOpen = String(settings['開放提問'] || '開').trim() !== '關';
  return { ok: true, isTeacher: false, cls: cls, seat: seat, limit: limit, systemOpen: systemOpen };
}

// ---------- 每日次數（存在指令碼屬性，每天一組，舊的自動刪掉）----------
function countKey() { return 'COUNT_' + today(); }

function readCounts() {
  const raw = PropertiesService.getScriptProperties().getProperty(countKey());
  return raw ? JSON.parse(raw) : {};
}

// 回傳今天還剩幾次；老師回傳 null（不限）
function remainingToday(who) {
  if (who.isTeacher) return null;
  const used = readCounts()[who.cls + '-' + who.seat] || 0;
  return Math.max(0, who.limit - used);
}

function addCount(who) {
  if (who.isTeacher) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);   // 同時有很多人問時，排隊一個一個加，數字才不會亂
  try {
    const props = PropertiesService.getScriptProperties();
    const key = countKey();
    const counts = readCounts();
    const id = who.cls + '-' + who.seat;
    counts[id] = (counts[id] || 0) + 1;
    props.setProperty(key, JSON.stringify(counts));
    props.getKeys().forEach(function (k) { if (k.indexOf('COUNT_') === 0 && k !== key) props.deleteProperty(k); });
  } finally {
    lock.releaseLock();
  }
}

// ---------- 紀錄 ----------
function writeLog(req, who, model, usage, seconds, result) {
  try {
    const ss = logBook();
    if (!ss) return;
    const input = usage ? (usage.promptTokenCount || 0) : '';
    const total = usage ? (usage.totalTokenCount || 0) : '';
    const output = usage ? total - input : '';   // 包含 AI 的「思考」token
    ss.getSheetByName('使用紀錄').appendRow([
      new Date(), "'" + (who ? who.cls : ''), who ? who.seat : '',
      actionName(req), model,
      input, output, total, Math.round(seconds * 10) / 10, result,
      String(req.question || req.sectionId || '').slice(0, 50),
    ]);
  } catch (e) {
    // 記帳失敗不影響學生上課
  }
}

// 使用紀錄「動作」欄要顯示的中文
function actionName(req) {
  if (req.action === 'stuck') return '我還是不會';
  if (req.action === 'lesson') return req.mode === 'review' ? '考前複習' : '學主題';
  return '問問題';
}

// 學生每答一題 → 「測驗成績」多一列
function writeQuiz(req, who) {
  const ss = logBook();
  const sh = ss && ss.getSheetByName('測驗成績');
  if (!sh) return;
  sh.appendRow([new Date(), "'" + who.cls, who.seat, String(req.sectionId || '').slice(0, 40),
    String(req.q || '').slice(0, 100), req.correct === true ? '對' : '錯']);
}

// 學生按「這裡怪怪的」→ 「怪怪的回報」多一列
function writeReport(req, who) {
  const ss = logBook();
  const sh = ss && ss.getSheetByName('怪怪的回報');
  if (!sh) return;
  sh.appendRow([new Date(), "'" + who.cls, who.seat, String(req.sectionId || '').slice(0, 40),
    Number(req.step) || '', String(req.text || '').slice(0, 300), String(req.note || '').slice(0, 300), false]);
}

// ---------- 建立／更新試算表：在編輯器選 setupLog 按「執行」 ----------
// 重複執行沒關係：已經有的分頁和你填的資料不會被清掉
function setupLog() {
  const props = PropertiesService.getScriptProperties();
  let ss = logBook();
  if (!ss) {
    ss = SpreadsheetApp.create('李小瑋AI助教-使用紀錄');
    props.setProperty('LOG_SHEET_ID', ss.getId());
  }

  // ⚙️ 設定
  if (!ss.getSheetByName('⚙️ 設定')) {
    const sh = ss.insertSheet('⚙️ 設定', 0);
    sh.getRange(1, 1, 3, 3).setValues([
      ['項目', '值', '說明'],
      ['每人每日次數', 15, '每個學生每天最多問幾次（班級分頁可以每班另外設）'],
      ['開放提問', '開', '填「關」＝學生暫時不能問（老師帳號不受影響）'],
    ]);
    sh.getRange('A1:C1').setFontWeight('bold').setBackground('#dbe7ff');
    sh.setColumnWidth(1, 140); sh.setColumnWidth(3, 420);
  }

  // 模型選擇（下拉選單）：舊的設定分頁也會補上這兩列
  ensureModelSettings(ss);

  // 班級
  if (!ss.getSheetByName('班級')) {
    const sh = ss.insertSheet('班級', 1);
    sh.getRange('A:A').setNumberFormat('@'); sh.getRange('D:D').setNumberFormat('@');
    sh.getRange(1, 1, 1, 4).setValues([['班級', '人數', '每日次數（空白＝用預設）', '全班通行碼（空白＝不用）']])
      .setFontWeight('bold').setBackground('#dbe7ff');
    sh.getRange('F1').setValue('👉 一班一列，例如：901｜30｜（空白）｜moon。要每人一組通行碼：填好人數後執行 makePasscodes');
    sh.setColumnWidth(3, 190); sh.setColumnWidth(4, 190);
    sh.setFrozenRows(1);
  }

  // 學生通行碼
  if (!ss.getSheetByName('學生通行碼')) {
    const sh = ss.insertSheet('學生通行碼', 2);
    sh.getRange('A:A').setNumberFormat('@'); sh.getRange('C:C').setNumberFormat('@');
    sh.getRange(1, 1, 1, 3).setValues([['班級', '座號', '通行碼']]).setFontWeight('bold').setBackground('#dbe7ff');
    sh.getRange('E1').setValue('👉 可以手動填，也可以執行 makePasscodes 自動產生（不會蓋掉已經有的）');
    sh.setFrozenRows(1);
  }

  // 使用紀錄（舊版只有 9 欄：在「時間」後面補上班級、座號兩欄）
  let log = ss.getSheetByName('使用紀錄');
  if (!log) { log = ss.getSheets().filter(function (s) { return s.getName() === '工作表1' || s.getName() === 'Sheet1'; })[0] || ss.insertSheet('使用紀錄'); log.setName('使用紀錄'); }
  if (log.getRange('B1').getValue() === '動作') log.insertColumnsAfter(1, 2);
  log.getRange(1, 1, 1, 11).setValues([[
    '時間', '班級', '座號', '動作', '模型', '輸入 token', '輸出 token', '合計 token', '花幾秒', '結果', '問題（前 50 字）']])
    .setFontWeight('bold').setBackground('#dbe7ff');
  log.setFrozenRows(1);
  log.setColumnWidth(1, 150); log.setColumnWidth(10, 220); log.setColumnWidth(11, 320);

  // 每日統計
  let day = ss.getSheetByName('每日統計');
  if (!day) day = ss.insertSheet('每日統計');
  day.clear();
  day.getRange('A1').setFormula(
    '=QUERY(使用紀錄!A:J,"select toDate(A), count(A), sum(H), avg(I) where A is not null and J = \'成功\' ' +
    'group by toDate(A) order by toDate(A) desc label toDate(A) \'日期\', count(A) \'成功次數\', ' +
    'sum(H) \'合計 token\', avg(I) \'平均秒數\'",1)');
  day.getRange('F1:G1').setValues([['今天失敗次數', '說明']]).setFontWeight('bold');
  day.getRange('F2').setFormula('=COUNTIFS(使用紀錄!A:A,">="&TODAY(),使用紀錄!J:J,"<>成功")');
  day.getRange('G2').setValue('失敗訊息有「429」= 免費額度暫時用完；「503」= Google 塞車');

  // 學生統計
  let stu = ss.getSheetByName('學生統計');
  if (!stu) stu = ss.insertSheet('學生統計');
  stu.clear();
  stu.getRange('A1').setFormula(
    '=QUERY(使用紀錄!A:J,"select B, C, count(A), sum(H), max(A) where A is not null and J = \'成功\' ' +
    'group by B, C order by B, C label B \'班級\', C \'座號\', count(A) \'成功提問次數\', ' +
    'sum(H) \'合計 token\', max(A) \'最後使用\'",1)');

  // 課程快取（Lessons.gs 會用）
  if (!ss.getSheetByName('課程快取')) {
    const sh = ss.insertSheet('課程快取');
    sh.getRange(1, 1, 1, 10).setValues([['key', '節', '模式', '口氣', '課程標題', '建立時間', '使用次數', '停用', '誰做的', '課程內容（程式用，不要改）']])
      .setFontWeight('bold').setBackground('#dbe7ff');
    sh.getRange('L1').setValue('👉 覺得某堂課不好：在「停用」欄填任何字（例如：停用），下次有學生點這一節，AI 會重做一堂新的');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200); sh.setColumnWidth(5, 200); sh.setColumnWidth(10, 120);
  }

  // 測驗成績
  if (!ss.getSheetByName('測驗成績')) {
    const sh = ss.insertSheet('測驗成績');
    sh.getRange('B:B').setNumberFormat('@');
    sh.getRange(1, 1, 1, 6).setValues([['時間', '班級', '座號', '節', '題目（前 100 字）', '對錯']])
      .setFontWeight('bold').setBackground('#dbe7ff');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 150); sh.setColumnWidth(5, 360);
  }

  // 怪怪的回報
  if (!ss.getSheetByName('怪怪的回報')) {
    const sh = ss.insertSheet('怪怪的回報');
    sh.getRange('B:B').setNumberFormat('@');
    sh.getRange(1, 1, 1, 8).setValues([['時間', '班級', '座號', '節', '第幾步', '那一步在講什麼', '學生的說明', '已處理']])
      .setFontWeight('bold').setBackground('#dbe7ff');
    sh.getRange('H2:H1000').insertCheckboxes();
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 150); sh.setColumnWidth(6, 360); sh.setColumnWidth(7, 240);
  }

  notify('① 初始設定完成！\n\n已建立：⚙️ 設定、班級、學生通行碼、使用紀錄、每日統計、學生統計、課程快取、測驗成績、怪怪的回報。\n下一步：選單 ② 設定金鑰與老師通行碼。\n\n（試算表網址：' + ss.getUrl() + '）');
}

// ---------- 自動產生每人一組通行碼：在編輯器選 makePasscodes 按「執行」 ----------
// 依「班級」分頁的人數，幫每個座號產生 4 位數通行碼；已經有的不會被改掉
function makePasscodes() {
  const ss = logBook();
  if (!ss) throw new Error('請先執行 setupLog');
  const classes = ss.getSheetByName('班級').getDataRange().getValues().slice(1)
    .filter(function (r) { return norm(r[0]) && parseInt(r[1], 10) > 0; });
  if (!classes.length) throw new Error('「班級」分頁還沒有填班級和人數');

  const sh = ss.getSheetByName('學生通行碼');
  const data = sh.getDataRange().getValues();
  const have = {};   // 「班級-座號」→ 第幾列
  for (let i = 1; i < data.length; i++) have[norm(data[i][0]) + '-' + parseInt(data[i][1], 10)] = i;

  const newRows = [];
  let filled = 0;
  classes.forEach(function (r) {
    const cls = norm(r[0]);
    for (let seat = 1; seat <= parseInt(r[1], 10); seat++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      const row = have[cls + '-' + seat];
      if (row === undefined) newRows.push([cls, seat, code]);
      else if (!norm(data[row][2])) { sh.getRange(row + 1, 3).setValue(code); filled++; }
    }
  });
  if (newRows.length) sh.getRange(sh.getLastRow() + 1, 1, newRows.length, 3).setValues(newRows);
  sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 3).sort([{ column: 1 }, { column: 2 }]);
  notify('新增 ' + newRows.length + ' 位、補上 ' + filled + ' 位的通行碼。\n打開「學生通行碼」分頁就能看到（可以直接列印發給學生）。');
}
