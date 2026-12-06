# 李小瑋 AI 助教 — 共同規格書（五人分工用）

> 2026-11-30 訂定。五個 subagent 同時工作，**只改自己負責的檔案**，要用別人的東西就照這份規格的介面呼叫。
> 專案根目錄：`/Users/lizhiwei/claude code/李小瑋AI助教/`（之後會整個公開到 GitHub）
> 先讀：`設計文件.md`（老師定案的需求）、現有 `index.html`、`whiteboard.js`、`lessons/moon-phase.js`、`apps-script/*.gs`

## 0. 鐵律（全員）
1. **只改自己負責的檔案**（見第 1 節）。需要別人改東西 → 寫在自己的交接報告裡，不要自己動手。
2. **全部繁體中文、台灣國中用語**（翰林版）。介面文字、註解都用繁中。
3. **不准用外部 CDN、字型、函式庫**：網頁要能離線開、放 GitHub Pages 直接跑。純 HTML/CSS/JS。
4. **著作權**：課本是翰林的，這個 repo 會公開。課程內容一律**用自己的話改寫**成重點，不准整段照抄課本文字、不准放課本圖片、不准放課本或習作的題目。
5. **段考題庫保密**：`~/Desktop/段考題資料庫/02_國中段考題庫/` 與 `01_歷屆國中會考題庫*` **完全不准讀、不准用**。只准用 `03_教材與備課資源/114下_*` 與 `115上_*`。
6. **金鑰**：任何檔案都不准出現 API 金鑰。
7. 老師是程式新手：程式註解用白話中文，說明「這段在做什麼」。
8. 舊功能不能壞：登入、每日次數、紀錄、「我還是不會」、「這裡怪怪的」、投影模式、測試模式（網址 `mock`）都要保留。

## 1. 檔案分工（誰擁有哪些檔案）

| 角色 | 擁有（只有他能改） |
|---|---|
| A 讀資料 | `content/` 整個資料夾；教材原文抽取到 `/Users/lizhiwei/claude code/李小瑋AI助教-教材原文/`（**repo 外面**，不公開） |
| B 流程 | `app/flow.js`、`apps-script/Code.gs`、`apps-script/Accounts.gs`、`apps-script/Lessons.gs`（新）、`apps-script/Prompt.gs`、`lessons/`、`apps-script/部署步驟.md` |
| C UI | `index.html`、`app/style.css`、`app/ui.js`、`app/player.js`、`assets/`（自己畫的 SVG 圖示） |
| D 畫板 | `whiteboard.js`、`apps-script/PromptBoard.gs`、`tests/board-gallery.html` |
| E 語音 | `app/voice.js`、`apps-script/PromptVoice.gs`、`app/voice-styles.md`（兩種口氣的說明與範例）、`tests/voice-demo.html` |

`config.js`、`CONTRACTS.md`、`設計文件.md`：只有主 agent（整合者）改。

網頁載入順序（C 負責寫進 index.html）：
`config.js` → `content/curriculum.js` → `lessons/*.js` → `whiteboard.js` → `app/voice.js` → `app/flow.js` → `app/player.js` → `app/ui.js`

## 2. 課程資料格式（A 產出，B、C 讀取）

`content/curriculum.json`（原始資料）＋ `content/curriculum.js`（同內容，給網頁用：`window.CURRICULUM = {...};`）

```json
{
  "version": "2026-11-30",
  "grades": [
    {
      "id": "g9a", "name": "九上", "book": "115上 自然 3上",
      "chapters": [
        {
          "id": "g9a-c7", "no": 7, "title": "浩瀚的宇宙", "subject": "地科",
          "sections": [
            {
              "id": "g9a-c7-s4", "no": "7-4", "title": "月相變化",
              "goals": ["說出月相形成的原因", "..."],
              "concepts": ["月球本身不發光，永遠有一半被太陽照亮", "..."],
              "misconceptions": [{"wrong": "月相是地球影子造成的", "right": "月相是看到月球亮面的多少", "why": "..."}],
              "drawings": ["俯視圖：太陽在左、地球在中、月球四個位置，各畫出亮的一半", "..."],
              "formulas": [],
              "terms": [{"term": "朔", "meaning": "新月，農曆初一左右"}],
              "life": ["為什麼中秋節月亮是圓的"],
              "activities": ["課本實驗：用燈泡和保麗龍球模擬月相（用自己的話描述步驟）"]
            }
          ]
        }
      ]
    }
  ]
}
```
- 年級 id：`g7b`=七下(1下)、`g8a`=八上(2上)、`g8b`=八下(2下)、`g9a`=九上(3上)、`g9b`=九下(3下)
- 章 id：`<年級>-c<章號>`；跨科單元用 `<年級>-cx`；節 id：`<章>-s<節序>`
- 所有文字都是**改寫後的重點**，每條 ≤ 60 字。

## 3. 課程（lesson）格式（白板腳本）

沿用 `lessons/moon-phase.js` 的格式，擴充欄位都是**選填**：
```js
{
  title, chapter, source: "teacher" | "ai",
  sectionId: "g9a-c7-s4",      // 選填：屬於哪一節
  mode: "learn" | "review" | "ask",
  style: "teacher" | "gossip", // 用哪種口氣產生的
  steps: [
    {
      say: "顯示＋朗讀的文字（就是當下 style 的口氣）",
      gossip: "選填：八卦版文字（手寫課程可以兩種都放）",
      speak: "選填：朗讀專用文字（例如把 F=ma 念成 F 等於 m 乘以 a）；沒有就念 say",
      draw: [ 畫圖指令 ],
      ask: { q, options, answer, right, wrong }
    }
  ]
}
```
- 手寫課程：`lessons/*.js` 用 `window.LESSONS[<sectionId 或名稱>] = {...}` 註冊。
- 預先做好的課（2026-12-06 起）：檔名 `lessons/<sectionId>.<learn|review>.js`，用 `window.LESSONS["<sectionId>.<mode>"]` 註冊，並在 `lessons/index.js` 的 `LESSON_FILES` 登記；網頁點到那一節才載入。月相課 → 掛到九上地科月相那一節的 sectionId（B 負責對應）。

## 4. 網頁端 JS 介面

### 4.1 `window.Whiteboard`（D）— 向下相容現有指令
```js
const wb = new Whiteboard(svgElement);
await wb.draw(items);  wb.clear();  wb.skip = true/false;  wb.speed = 1|2;
Whiteboard.validate(items) → 清理後的 items（座標夾在畫布內、壞指令丟掉、文字防重疊微調）
```
新指令一律寫在 `whiteboard.js` 檔頭註解清單，並在 `PromptBoard.gs` 教 AI 用。

### 4.2 `window.Voice`（E）— 用瀏覽器內建語音（免費，不接付費服務）
```js
Voice.supported            // 這個瀏覽器能不能說話
Voice.enabled              // 開關（存 localStorage）
Voice.style                // "teacher" | "gossip"（存 localStorage）
Voice.textFor(step)        // 依 style 回傳要顯示/朗讀的文字：gossip 且有 step.gossip → 用它，否則 step.say
await Voice.speak(text)    // 念完才 resolve；被 stop() 也 resolve
Voice.stop()
Voice.rate                 // 語速
Voice.on("start"|"end", fn)
```

### 4.3 `window.Flow`（B）— 狀態、登入、跟中間人溝通、學習進度
```js
Flow.apiUrl()                          // config.js 的 TUTOR_API_URL 或 localStorage tutorUrl；"mock" = 測試模式
await Flow.login(cls, seat, pass)      // → { ok, user, remaining, error }
Flow.logout();  Flow.user()            // user = { cls, seat, isTeacher, remaining }
Flow.curriculum()                      // window.CURRICULUM
Flow.findSection(sectionId)            // → { grade, chapter, section }
Flow.nextSection(sectionId)            // → 下一節 id 或 null
await Flow.loadLesson(sectionId, mode, style)   // mode: "learn"|"review"；先找手寫課程→再問中間人（中間人有快取）
await Flow.ask(question, context, style)        // 問問題 → lesson
await Flow.stuck(question, context, style)      // 我還是不會 → { steps } 要接在後面
Flow.recordQuiz(sectionId, correct)    // 每答一題呼叫一次（本機進度＋送中間人）
Flow.markDone(sectionId);  Flow.progress()      // { sectionId: { done, right, total, lastAt } }
Flow.reportWeird(info)                 // 這裡怪怪的 → 送中間人
Flow.on("remaining", n => …);  Flow.on("needLogin", () => …)
```
- context = 最近對話 `[{ role: "me"|"tutor", text }]`。
- 所有 Flow 函式失敗時回傳 `{ ok:false, error:"給學生看的中文訊息" }`，不丟例外。
- mock 模式要能產生假課程（含畫圖、題目），讓 UI 不連網也能完整測試。

### 4.4 `window.Player`（C）— 一步一步播放（講話＋畫圖＋語音＋題目）
```js
Player.load(lesson); Player.play(i); Player.next(); Player.prev(); Player.replay(); Player.skip();
Player.appendSteps(steps)   // 「我還是不會」接上的新講法
```
播放一步 = 同時 `wb.draw(step.draw)` 與 `Voice.speak(Voice.textFor(step))`（語音關閉時改用打字效果），兩個都結束才算播完；有 ask 就出題，答題後呼叫 `Flow.recordQuiz`。最後一步播完呼叫 `Flow.markDone`。

## 5. 中間人（Apps Script）介面（B 負責；D、E 只提供提示詞片段）

`POST` body（text/plain JSON）：所有動作都帶 `cls, seat, pass`（ping 除外）
| action | 其他欄位 | 回傳 |
|---|---|---|
| `ping` | — | `{ok, message}` |
| `login` | — | `{ok, user, remaining}` |
| `lesson` | `sectionId, mode, style, outline`（outline = 該節 curriculum 物件，網頁送過去） | `{ok, lesson, remaining, cached}` |
| `ask` | `question, context, style` | `{ok, lesson, remaining}` |
| `stuck` | `question, context, style` | `{ok, lesson, remaining}` |
| `quiz` | `sectionId, correct(bool), q` | `{ok}` |
| `report` | `sectionId, step, text, note` | `{ok}` |

- `lesson` 要做**快取**：試算表分頁「課程快取」，key = `sectionId|mode|style`。有快取就直接回（**不扣學生次數**），老師可以在快取分頁把某列標「停用」強制重做。
- 新分頁：「課程快取」「測驗成績」「怪怪的回報」（B 在 setupLog 建立）。
- 系統提示詞組合：`Prompt.gs` 的 `function getSystemPrompt(style, mode)` =
  核心規則（B）＋ `boardRules()`（D，在 `PromptBoard.gs`）＋ `voiceStyleRules(style)`（E，在 `PromptVoice.gs`）。
  ⚠️ 一律用**函式**回傳字串，不要用跨檔案的全域 `const` 互相引用（Apps Script 檔案載入順序不保證）。
- 兩種口氣：`teacher` = 李小瑋老師的口氣（迷思擂台教法）；`gossip` = 說八卦的口氣。

## 6. 交接報告（每個 subagent 做完都要交）
寫在最後回覆裡：做了哪些檔案、介面有沒有跟規格不同、需要別人配合的地方、怎麼測過、已知問題。
