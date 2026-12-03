// =====================================================
// 白板引擎：照「畫圖指令」一筆一筆把圖畫出來（D 畫板組）
// AI 或手寫課程只要給同樣格式的指令，白板就會畫
// =====================================================
//
// 白板座標：寬 800、高 560（左上角是 0,0，往右 x 變大，往下 y 變大）
// 所有座標會被自動夾在 x 20～780、y 20～540 之間（超出去的會被拉回來）
//
// 使用方式：
//   const wb = new Whiteboard(svg元件);
//   await wb.draw(指令陣列);   // 一個一個畫，全部畫完才結束
//   wb.clear();               // 擦白板（正在畫的動畫會自動停下）
//   wb.skip = true;           // 跳過動畫，直接畫完
//   wb.speed = 1 或 2;        // 動畫速度
//   Whiteboard.validate(指令陣列) → 清理過的指令陣列（壞的丟掉、超界拉回、文字防重疊）
//
// ─── 基本指令（舊的，全部保留）────────────────────────
//   line    直線      { from:[x,y], to:[x,y], color, width, dash }
//   arrow   箭頭      { from:[x,y], to:[x,y], color, width, dash }
//   circle  圓        { at:[x,y], r, color, fill, width, dash }
//   ellipse 橢圓      { at:[x,y], rx, ry, color, fill, width, dash }
//   rect    長方形    { at:[左上x,左上y], w, h, color, fill, width, dash }
//   polygon 多邊形    { points:[[x,y],...], color, fill, width, dash }
//   curve   平滑曲線  { points:[[x,y],...], color, width, dash }
//   path    自由路徑  { d:"SVG 路徑", color, fill, width }
//   text    文字      { at:[x,y], text, size, color, align:"start|middle|end" }（\n 換行）
//   mark    圈重點    { at:[x,y], r, color }（預設紅筆）
//   clear   擦掉整面白板 {}
//
// ─── 新指令：數學、圖表 ───────────────────────────────
//   axes    座標軸    { at:[原點區左下x,y], w, h, x:[最小,最大], y:[最小,最大],
//                       xStep, yStep, xLabel:"時間 t (s)", yLabel:"速度 v (m/s)", grid, id }
//                     → 會記住這組座標軸，之後 plot 直接用「資料數值」畫
//   plot    畫資料    { points:[[資料x,資料y],...] 或 fn:"0.5*x^2", xs:[起,迄],
//                       axes:"座標軸id"(省略=最近一組), line:true, dots:false, smooth:false, text, color }
//   dot     實心點    { at:[x,y], r, color, text }
//   label   引線標籤  { at:[被指的點], to:[文字位置], text, size, color }
//   angle   角度弧    { at:[頂點], a:[一邊上的點], b:[另一邊上的點], r, text:"30°" 或 "auto", right:true(直角符號) }
//   brace   大括號    { from:[x,y], to:[x,y], text, flip }（尖端在「from→to 的右手邊」：左→右時朝下）
//   highlight 螢光筆  { at:[左上x,左上y], w, h, color:"yellow" }（半透明）
//   arrowArc 弧形箭頭 { at:[圓心], r, from:度, to:度, color }（0°=右、90°=上；to>from 是逆時針）
//
// ─── 新指令：物理、光學 ───────────────────────────────
//   spring  彈簧      { from, to, coils, r(半寬), color }
//   wave    正弦波    { from, to, amp(振幅), cycles(幾個波), color }
//   ground  地面/牆   { from, to, flip }（斜線在 from→to 的右手邊：左→右時在下方）
//   lens    透鏡      { at:[中心], h, kind:"convex 凸|concave 凹", f:焦距, axis:true(主軸) }
//   mirror  面鏡      平面鏡 { from, to, flip }；曲面鏡 { at, h, kind:"concave|convex", face:"left|right", f }
//
// ─── 新指令：電路（元件放在 from→to 這段導線的正中間）──────
//   battery 電池（from 端是正極長線）、resistor 電阻、bulb 燈泡、switch 開關（closed:true/false）、
//   meter   電表（kind:"A" 安培計 | "V" 伏特計）  共同格式 { from, to, text, color }
//   wire    導線      { points:[[x,y],...] }（折線）
//
// ─── 新指令：生物、化學 ───────────────────────────────
//   cell    細胞      { at:[中心], r, kind:"animal|plant", labels:true }
//   beaker  燒杯      { at:[中心], w, h, level:0～1(液面), liquid:"lightblue", text }
//
// ─── 動作指令 ────────────────────────────────────────
//   任何指令都可以加 id:"名字"，同名的會被當成一組（例如月球的圓＋亮面）
//   erase   擦掉某個  { id }
//   move    移動      { id, to:[x,y] }（直線移過去）或 { id, around:[圓心], deg:90 }（繞圈，正=逆時針）, ms
//   pause   停一下    { ms }（最多 3000）
//
// 顏色可以寫名字：black 黑、blue 藍、red 紅、green 綠、orange 橘、purple 紫、gray 灰、yellow 黃、
//   lightblue 淺藍、lightyellow 淺黃、lightgray 淺灰、darkgray 深灰、lightgreen 淺綠、pink 粉紅
// =====================================================

(function (root) {
  "use strict";

  // ───────── 畫布範圍 ─────────
  const MINX = 20, MAXX = 780, MINY = 20, MAXY = 540;
  const WRAP_W = 620;   // 一行文字估計超過這麼寬（像素）就自動換行

  const MARKER = {
    black: "#1f2328", blue: "#1f6feb", red: "#d62828", green: "#2a9d55",
    orange: "#f08c00", purple: "#7b3fe4", gray: "#8a8f98", yellow: "#f7c948",
    lightblue: "#cfe3ff", lightyellow: "#fff3bf", lightgray: "#e6e8eb", darkgray: "#4a4f57",
    lightgreen: "#c8f0c8", pink: "#ffc9de", white: "#ffffff", brown: "#8b5a2b",
  };
  const colorOf = c => MARKER[c] || c || MARKER.black;
  const NS = "http://www.w3.org/2000/svg";
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round = v => Math.round(v * 10) / 10;

  // ───────── 每種指令的規格：need = 必填欄位、pts = 座標欄位、list = 座標串欄位 ─────────
  const SPEC = {
    line: { need: ["from", "to"], pts: ["from", "to"] },
    arrow: { need: ["from", "to"], pts: ["from", "to"] },
    circle: { need: ["at"], pts: ["at"] },
    ellipse: { need: ["at"], pts: ["at"] },
    rect: { need: ["at"], pts: ["at"] },
    polygon: { need: ["points"], list: "points", min: 3 },
    curve: { need: ["points"], list: "points", min: 2 },
    path: { need: ["d"] },
    text: { need: ["at", "text"], pts: ["at"] },
    mark: { need: ["at"], pts: ["at"] },
    clear: {},
    axes: { need: ["at"], pts: ["at"] },
    plot: {},
    dot: { need: ["at"], pts: ["at"] },
    label: { need: ["at", "text"], pts: ["at", "to"] },
    angle: { need: ["at", "a", "b"], pts: ["at", "a", "b"] },
    brace: { need: ["from", "to"], pts: ["from", "to"] },
    highlight: { need: ["at"], pts: ["at"] },
    arrowArc: { need: ["at"], pts: ["at"] },
    spring: { need: ["from", "to"], pts: ["from", "to"] },
    wave: { need: ["from", "to"], pts: ["from", "to"] },
    ground: { need: ["from", "to"], pts: ["from", "to"] },
    lens: { need: ["at"], pts: ["at"] },
    mirror: { pts: ["at", "from", "to"] },
    battery: { need: ["from", "to"], pts: ["from", "to"] },
    resistor: { need: ["from", "to"], pts: ["from", "to"] },
    bulb: { need: ["from", "to"], pts: ["from", "to"] },
    switch: { need: ["from", "to"], pts: ["from", "to"] },
    meter: { need: ["from", "to"], pts: ["from", "to"] },
    wire: { need: ["points"], list: "points", min: 2 },
    cell: { need: ["at"], pts: ["at"] },
    beaker: { need: ["at"], pts: ["at"] },
    erase: { need: ["id"] },
    move: { need: ["id"], pts: ["to", "around"] },
    pause: {},
  };
  // 大小寫寫錯也認得（例如 arrowarc → arrowArc），另外收幾個常見別名
  const TYPE_NAME = {};
  Object.keys(SPEC).forEach(k => (TYPE_NAME[k.toLowerCase()] = k));
  Object.assign(TYPE_NAME, { arc: "arrowArc", point: "dot", graph: "axes", axis: "axes", polyline: "wire", sine: "wave", note: "label" });

  // 數字欄位的合理範圍（超過就夾住）
  const NUM = {
    r: [2, 270], rx: [2, 380], ry: [2, 270], w: [2, 760], h: [2, 520], size: [12, 48], width: [0.5, 12],
    amp: [2, 120], cycles: [0.5, 20], coils: [2, 30], level: [0, 1], ms: [0, 3000], deg: [-720, 720], f: [10, 380],
  };
  const SHORT_TEXT = ["xLabel", "yLabel"];

  // ───────── 文字大小估計（不用瀏覽器也能算，給 validate 用）─────────
  function charW(ch, size) {
    const c = ch.codePointAt(0);
    if (ch === " ") return size * 0.3;
    if (c >= 0x2e80 || (c >= 0xff00 && c <= 0xffef)) return size;          // 中文、全形符號
    if (c >= 0x2460 && c <= 0x27bf) return size;                            // ①②③、箭頭等符號
    if (/[A-Z0-9mwMW]/.test(ch)) return size * 0.62;
    return size * 0.55;                                                     // 其他英文、半形符號
  }
  const lineW = (s, size) => [...s].reduce((a, ch) => a + charW(ch, size), 0);

  // 估計文字佔的長方形 { left, right, top, bottom }
  function textBox(x, y, text, size, align) {
    const lines = String(text).split("\n");
    const w = Math.max(...lines.map(l => lineW(l, size)));
    const left = align === "middle" ? x - w / 2 : align === "end" ? x - w : x;
    return { left, right: left + w, top: y - size * 0.62, bottom: y + (lines.length - 1) * size * 1.25 + size * 0.62 };
  }

  // 把太長的一行切成好幾行（優先在標點或空白後面切）
  function wrapLine(line, size, maxW) {
    const out = [];
    let cur = "";
    for (const ch of line) {
      if (lineW(cur + ch, size) > maxW && cur) {
        // 往回找最近 8 個字內的斷點
        let cut = -1;
        const arr = [...cur];
        for (let i = arr.length - 1; i >= Math.max(1, arr.length - 8); i--) {
          if (/[\s，。、；：！？,.;:!?）」』]/.test(arr[i])) { cut = i + 1; break; }
        }
        if (cut > 0) { out.push(arr.slice(0, cut).join("").trimEnd()); cur = arr.slice(cut).join("").trimStart() + ch; }
        else { out.push(cur); cur = ch; }
      } else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }

  // 清理字串：轉成文字、拿掉怪字元、把「\n」字樣變成真的換行、限制長度
  function cleanStr(s, max) {
    if (s === undefined || s === null) return "";
    let t = String(s).replace(/\\n/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").replace(/\n{2,}/g, "\n");
    if ([...t].length > max) t = [...t].slice(0, max).join("") + "…";
    return t.trim();
  }

  function cleanPt(p) {
    if (!Array.isArray(p) || p.length < 2) return null;
    const x = Number(p[0]), y = Number(p[1]);
    if (!isFinite(x) || !isFinite(y)) return null;
    return [round(clamp(x, MINX, MAXX)), round(clamp(y, MINY, MAXY))];
  }
  const cleanColor = c => (typeof c === "string" && (MARKER[c] || /^#[0-9a-fA-F]{3,8}$/.test(c))) ? c : undefined;

  // ───────── 小小算式解讀器（給 plot 的 fn 用；不用 eval，安全）─────────
  // 支援：數字、x、pi、+ - * / ^、括號、sin cos tan sqrt abs、2x 這種省略乘號
  function parseFn(src) {
    if (typeof src !== "string" || src.length > 80) return null;
    const s = src.replace(/\s+/g, "").replace(/[×]/g, "*").replace(/[÷]/g, "/").replace(/[−–]/g, "-")
      .replace(/²/g, "^2").replace(/³/g, "^3").replace(/^y=/i, "").toLowerCase();
    const toks = s.match(/\d*\.?\d+|[a-z]+|[-+*/^()]/g);
    if (!toks || toks.join("") !== s) return null;
    let i = 0;
    const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs };
    const peek = () => toks[i];
    const startsFactor = t => t !== undefined && (/^[\d.]/.test(t) || /^[a-z]/.test(t) || t === "(");
    function expr() {
      let f = term();
      while (peek() === "+" || peek() === "-") { const op = toks[i++], a = f, b = term(); f = op === "+" ? x => a(x) + b(x) : x => a(x) - b(x); }
      return f;
    }
    function term() {
      let f = unary();
      for (;;) {
        if (peek() === "*" || peek() === "/") { const op = toks[i++], a = f, b = unary(); f = op === "*" ? x => a(x) * b(x) : x => a(x) / b(x); }
        else if (startsFactor(peek())) { const a = f, b = power(); f = x => a(x) * b(x); }   // 2x → 2*x
        else return f;
      }
    }
    function unary() { if (peek() === "-") { i++; const a = unary(); return x => -a(x); } if (peek() === "+") { i++; return unary(); } return power(); }
    function power() { const a = primary(); if (peek() === "^") { i++; const b = unary(); return x => Math.pow(a(x), b(x)); } return a; }
    function primary() {
      const t = toks[i++];
      if (t === undefined) throw 0;
      if (/^[\d.]/.test(t)) { const v = parseFloat(t); return () => v; }
      if (t === "x") return x => x;
      if (t === "pi") return () => Math.PI;
      if (t === "(") { const a = expr(); if (toks[i++] !== ")") throw 0; return a; }
      if (FN[t]) { if (toks[i++] !== "(") throw 0; const a = expr(); if (toks[i++] !== ")") throw 0; return x => FN[t](a(x)); }
      throw 0;
    }
    try { const f = expr(); if (i !== toks.length) return null; f(1); return f; } catch (e) { return null; }
  }

  // 刻度間隔自動選一個漂亮的數（1、2、5、10…）
  function niceStep(range) {
    const raw = range / 5, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
  }
  const fmtNum = v => String(Math.round(v * 100) / 100);

  // =====================================================
  // validate：把一串指令清理乾淨（不會改到原本的陣列）
  //   opts.existing = 白板上已經有的文字框（draw 內部會傳，讓新文字避開舊文字）
  // =====================================================
  function validate(items, opts) {
    const out = [];
    if (items && !Array.isArray(items) && typeof items === "object") items = [items];
    if (!Array.isArray(items)) return out;
    let boxes = ((opts && opts.existing) || []).slice();
    for (const raw of items.slice(0, 80)) {
      let it = null;
      try { it = cleanOne(raw); } catch (e) { it = null; }
      if (!it) continue;
      if (it.type === "clear") boxes = [];
      if (it.type === "erase") boxes = boxes.filter(b => b.id !== it.id);
      if (it.type === "text" || it.type === "label") {
        avoidOverlap(it, boxes);
        boxes.push(Object.assign(boxOfItem(it), { id: it.id }));
      }
      out.push(it);
    }
    return out;
  }

  // 文字指令（text、label）的估計框
  function boxOfItem(it) {
    if (it.type === "label") return textBox(it.to[0], it.to[1], it.text, it.size || 18, labelAlign(it));
    return textBox(it.at[0], it.at[1], it.text, it.size || 24, it.align || "start");
  }
  const labelAlign = it => (it.to[0] >= it.at[0] ? "start" : "end");
  const posKey = it => (it.type === "label" ? "to" : "at");

  // 文字超出畫布 → 整塊推回來
  function fitInside(it) {
    const b = boxOfItem(it), k = posKey(it), p = it[k].slice();
    if (b.left < MINX) p[0] += MINX - b.left; else if (b.right > MAXX) p[0] -= b.right - MAXX;
    if (b.top < MINY) p[1] += MINY - b.top; else if (b.bottom > MAXY) p[1] -= b.bottom - MAXY;
    it[k] = [round(p[0]), round(p[1])];
  }

  // 跟前面的文字疊在一起 → 往上或往下挪一點（挑移動最少、又不會跑出畫布的位置）
  function avoidOverlap(it, boxes) {
    const pad = 3, k = posKey(it);
    const hit = (b, o) => b.left < o.right + pad && b.right > o.left - pad && b.top < o.bottom + pad && b.bottom > o.top - pad;
    const box0 = boxOfItem(it);
    if (!boxes.some(o => hit(box0, o))) return;
    const cands = [];
    boxes.forEach(o => {
      if (box0.left < o.right + pad && box0.right > o.left - pad) {
        cands.push(o.bottom + pad + 1 - box0.top, o.top - pad - 1 - box0.bottom);
      }
    });
    cands.sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const dy of cands) {
      if (Math.abs(dy) > 160) break;
      const b = { left: box0.left, right: box0.right, top: box0.top + dy, bottom: box0.bottom + dy };
      if (b.top < MINY || b.bottom > MAXY) continue;
      if (boxes.some(o => hit(b, o))) continue;
      it[k] = [it[k][0], round(it[k][1] + dy)];
      return;
    }
  }

  // 清理一個指令；不能用就回傳 null
  function cleanOne(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const type = TYPE_NAME[String(raw.type || "").toLowerCase()];
    if (!type) return null;
    const spec = SPEC[type];
    const it = Object.assign({}, raw, { type });

    // id、顏色、虛線
    if (it.id !== undefined) { if ((typeof it.id === "string" || typeof it.id === "number") && String(it.id).length <= 40) it.id = String(it.id); else delete it.id; }
    ["color", "fill", "liquid"].forEach(k => { if (k in it && (typeof it[k] !== "string" || !cleanColor(it[k]))) delete it[k]; });
    if ("dash" in it) it.dash = !!it.dash;

    // 座標欄位
    (spec.pts || []).forEach(k => {
      if (!(k in it)) return;
      if (type === "arrowArc" && (k === "from" || k === "to")) return;
      const p = cleanPt(it[k]);
      if (p) it[k] = p; else delete it[k];
    });
    if (spec.list) {
      const arr = Array.isArray(it[spec.list]) ? it[spec.list].slice(0, 200).map(cleanPt).filter(Boolean) : [];
      if (arr.length < spec.min) return null;
      it[spec.list] = arr;
    }
    for (const k of spec.need || []) if (it[k] === undefined || it[k] === null || it[k] === "") return null;

    // 數字欄位
    for (const k in NUM) {
      if (!(k in it)) continue;
      const v = Number(it[k]);
      if (it[k] === null || it[k] === "" || typeof it[k] === "boolean" || !isFinite(v)) delete it[k];
      else it[k] = round(clamp(v, NUM[k][0], NUM[k][1]));
    }
    if ("align" in it) {
      const a = { center: "middle", left: "start", right: "end" }[it.align] || it.align;
      if (["start", "middle", "end"].includes(a)) it.align = a; else delete it.align;
    }
    SHORT_TEXT.forEach(k => { if (k in it) { it[k] = cleanStr(it[k], 24); if (!it[k]) delete it[k]; } });
    if ("text" in it && type !== "text" && type !== "label") { it.text = cleanStr(it.text, 30); if (!it.text) delete it.text; }

    switch (type) {
      case "text":
      case "label": {
        it.text = cleanStr(it.text, 200);
        if (!it.text) return null;
        const size = it.size || (type === "label" ? 18 : 24);
        // 太長的行自動換行
        it.text = it.text.split("\n").flatMap(l => (lineW(l, size) > WRAP_W ? wrapLine(l, size, WRAP_W) : [l])).slice(0, 8).join("\n");
        if (type === "label" && !it.to) {
          it.to = [round(clamp(it.at[0] + 70, MINX, MAXX)), round(clamp(it.at[1] - 45, MINY, MAXY))];
        }
        fitInside(it);
        break;
      }
      case "circle": case "mark": {
        const [x, y] = it.at, k = type === "mark" ? 1.25 : 1;
        const room = Math.min(x - MINX + 15, MAXX + 15 - x) / k;   // 圓可以稍微超出 15，但不會整個跑掉
        if (it.r !== undefined) it.r = round(Math.max(2, Math.min(it.r, room, y - MINY + 15, MAXY + 15 - y)));
        break;
      }
      case "ellipse": {
        const [x, y] = it.at;
        if (it.rx !== undefined) it.rx = round(Math.max(2, Math.min(it.rx, x - MINX + 15, MAXX + 15 - x)));
        if (it.ry !== undefined) it.ry = round(Math.max(2, Math.min(it.ry, y - MINY + 15, MAXY + 15 - y)));
        break;
      }
      case "rect": case "highlight": {
        const [x, y] = it.at;
        it.w = round(Math.max(2, Math.min(it.w || (type === "rect" ? 80 : 160), MAXX - x)));
        it.h = round(Math.max(2, Math.min(it.h || (type === "rect" ? 50 : 40), MAXY - y)));
        break;
      }
      case "path":
        if (typeof it.d !== "string" || it.d.length > 3000 || !/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s\-+eE]+$/.test(it.d)) return null;
        break;
      case "axes": {
        const [x, y] = it.at;
        it.w = round(Math.max(40, Math.min(it.w || 400, MAXX - 20 - x)));
        it.h = round(Math.max(40, Math.min(it.h || 280, y - MINY - 30)));
        ["x", "y"].forEach(k => {
          const r = it[k];
          if (!(Array.isArray(r) && r.length === 2 && isFinite(+r[0]) && isFinite(+r[1]) && +r[1] > +r[0])) { delete it[k]; return; }
          it[k] = [+r[0], +r[1]];
          const st = +it[k + "Step"];
          if (!(st > 0) || (r[1] - r[0]) / st > 20) delete it[k + "Step"]; else it[k + "Step"] = st;
        });
        it.grid = !!it.grid;
        break;
      }
      case "plot": {
        if (Array.isArray(it.points)) {
          it.points = it.points.slice(0, 200).filter(p => Array.isArray(p) && isFinite(+p[0]) && isFinite(+p[1])).map(p => [+p[0], +p[1]]);
          if (!it.points.length) delete it.points;
        } else delete it.points;
        if ("fn" in it && !parseFn(it.fn)) delete it.fn;
        if (!it.points && !it.fn) return null;
        if (it.axes !== undefined) it.axes = String(it.axes).slice(0, 40);
        if (!(Array.isArray(it.xs) && it.xs.length === 2 && isFinite(+it.xs[0]) && isFinite(+it.xs[1]) && +it.xs[1] > +it.xs[0])) delete it.xs;
        else it.xs = [+it.xs[0], +it.xs[1]];
        break;
      }
      case "arrowArc": {
        const a = Number(it.from), b = Number(it.to);
        if (!isFinite(a) || !isFinite(b) || a === b) return null;
        it.from = clamp(a, -720, 720); it.to = clamp(b, -720, 720);
        break;
      }
      case "angle":
        if (it.text === "auto") it.text = "auto";
        break;
      case "mirror":
        if (!((it.from && it.to) || it.at)) return null;
        if (it.kind && !["plane", "concave", "convex"].includes(it.kind)) delete it.kind;
        if (it.face && !["left", "right"].includes(it.face)) delete it.face;
        break;
      case "lens":
        if (it.kind && !["convex", "concave"].includes(it.kind)) delete it.kind;
        break;
      case "cell":
        if (it.kind !== "plant") it.kind = "animal";
        break;
      case "meter":
        it.kind = String(it.kind || "A").toUpperCase() === "V" ? "V" : "A";
        break;
      case "move":
        if (!it.to && !(it.around && isFinite(+it.deg))) return null;
        break;
      case "pause":
        it.ms = it.ms === undefined ? 800 : it.ms;
        break;
      case "wire":
        break;
    }
    return it;
  }

  // ───────── 向量小工具 ─────────
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];
  const len = a => Math.hypot(a[0], a[1]);
  const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
  const rightOf = d => [-d[1], d[0]];     // 「往 d 方向走時的右手邊」（螢幕座標 y 朝下）
  const pt = p => `${round(p[0])},${round(p[1])}`;
  const polyD = pts => "M" + pts.map(pt).join(" L");

  // =====================================================
  // 白板本體
  // =====================================================
  class Whiteboard {
    constructor(svg) {
      this.svg = svg;
      this.speed = 1;          // 1 = 正常速度；2 = 兩倍快
      this.skip = false;       // true = 跳過動畫直接畫完
      this.gen = 0;            // 第幾面白板（擦掉就 +1，舊動畫看到號碼變了就停）
      this.layer = this.make("g", {});
      svg.appendChild(this.layer);
      this.defs = this.make("defs", {});
      svg.prepend(this.defs);
      this.heads = {};
      this.reset();
    }

    // 白板上「記住的東西」：有 id 的物件、座標軸、文字框
    reset() { this.objs = {}; this.axesMap = {}; this.lastAxes = null; this.textBoxes = []; }

    make(tag, attrs) {
      const el = document.createElementNS(NS, tag);
      for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, attrs[k]);
      return el;
    }

    arrowHead(color) {
      const id = "head-" + color.replace(/[^0-9a-zA-Z]/g, "");
      if (!this.heads[id]) {
        const m = this.make("marker", { id, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
        m.appendChild(this.make("path", { d: "M0,0 L10,5 L0,10 z", fill: color }));
        this.defs.appendChild(m);
        this.heads[id] = true;
      }
      return `url(#${id})`;
    }

    // 擦白板。gen 換號碼後，舊的動畫就會自動停下來
    clear() { this.layer.innerHTML = ""; this.gen = (this.gen || 0) + 1; this.reset(); }

    // 一次畫一串指令（一個接一個畫）
    async draw(items) {
      let myGen = this.gen;
      const list = validate(items, { existing: this.textBoxes });
      for (const it of list) {
        if (this.gen !== myGen) return;   // 白板被別人擦掉了，停止
        if (it.type === "clear") { this.clear(); myGen = this.gen; continue; }
        if (it.type === "pause") { if (!this.skip) await this.sleep(it.ms / this.speed, myGen); continue; }
        if (it.type === "erase") { await this.erase(it, myGen); continue; }
        if (it.type === "move") { await this.move(it, myGen); continue; }
        if (this.skip) this.drawInstant(it); else await this.drawOne(it, myGen);
        if (this.gen !== myGen) return;
        if (it.type === "text" || it.type === "label") this.textBoxes.push(Object.assign(boxOfItem(it), { id: it.id }));
      }
    }

    // 等一段時間；中途被「跳過」或「擦白板」就提早結束
    async sleep(ms, gen) {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (this.skip || (gen !== undefined && this.gen !== gen)) return;
        await wait(Math.min(30, end - Date.now()));
      }
    }

    // 「跳過動畫」時直接畫完
    drawInstant(it) {
      const el = this.build(it);
      if (el) this.place(el, it);
    }

    // 把畫好的東西放上白板；有 id 的放進同名的群組（之後可以 erase / move）
    place(el, it) {
      if (it.id === undefined) { this.layer.appendChild(el); return; }
      let o = this.objs[it.id];
      if (!o) {
        const g = this.make("g", { "data-id": it.id });
        this.layer.appendChild(g);
        o = this.objs[it.id] = { g, anchor: it.at || it.from || (it.points && it.points[0]) || [400, 280], dx: 0, dy: 0 };
      }
      if (o.dx || o.dy) {   // 群組已經被移動過，新加的東西要抵銷位移，才會畫在指定的位置
        const w = this.make("g", { transform: `translate(${-o.dx},${-o.dy})` });
        w.appendChild(el); el = w;
      }
      o.g.appendChild(el);
    }

    // 把一個指令變成 SVG 元件；格式寫錯就回傳 null（略過，不讓白板當掉）
    build(it) {
      try { return this.buildRaw(it); } catch (e) { console.warn("略過畫不出來的指令", it, e); return null; }
    }

    // 線條共用的樣式
    st(color, width, dash, fill) {
      const a = { stroke: color, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", fill: fill || "none" };
      if (dash) a["stroke-dasharray"] = "8 7";
      return a;
    }

    // 建立文字元件（可多行）
    textEl(x, y, text, size, color, align) {
      const el = this.make("text", {
        x, y, fill: color, "font-size": size, "text-anchor": align || "start", "dominant-baseline": "middle", class: "wb-text",
      });
      String(text).split("\n").forEach((line, i) => {
        const t = this.make("tspan", { x, dy: i === 0 ? 0 : "1.25em" });
        t.textContent = line;
        el.appendChild(t);
      });
      return el;
    }

    group(children) {
      const g = this.make("g", {});
      children.filter(Boolean).forEach(c => g.appendChild(c));
      return g;
    }

    buildRaw(it) {
      const color = colorOf(it.color);
      const width = it.width || 3;
      const common = this.st(color, width, it.dash);
      let el;
      switch (it.type) {
        // ───── 基本指令 ─────
        case "line":
          el = this.make("line", { ...common, x1: it.from[0], y1: it.from[1], x2: it.to[0], y2: it.to[1] });
          break;
        case "arrow":
          el = this.make("line", { ...common, x1: it.from[0], y1: it.from[1], x2: it.to[0], y2: it.to[1], "marker-end": this.arrowHead(color) });
          break;
        case "circle":
          el = this.make("circle", { ...common, cx: it.at[0], cy: it.at[1], r: it.r || 20 });
          break;
        case "ellipse":
          el = this.make("ellipse", { ...common, cx: it.at[0], cy: it.at[1], rx: it.rx || 40, ry: it.ry || 20 });
          break;
        case "rect":
          el = this.make("rect", { ...common, x: it.at[0], y: it.at[1], width: it.w || 80, height: it.h || 50, rx: 4 });
          break;
        case "polygon":
          el = this.make("polygon", { ...common, points: it.points.map(p => p.join(",")).join(" ") });
          break;
        case "curve":
          el = this.make("path", { ...common, d: smoothPath(it.points) });
          break;
        case "path":
          el = this.make("path", { ...common, d: it.d });
          break;
        case "mark":
          el = this.make("ellipse", { ...common, stroke: colorOf(it.color || "red"), "stroke-width": 3.5, cx: it.at[0], cy: it.at[1], rx: (it.r || 30) * 1.25, ry: it.r || 30 });
          break;
        case "text":
          return this.textEl(it.at[0], it.at[1], it.text, it.size || 24, color, it.align || "start");

        // ───── 數學、圖表 ─────
        case "axes": return this.buildAxes(it);
        case "plot": return this.buildPlot(it);
        case "dot": {
          const r = it.r || 6;
          return this.group([
            this.make("circle", { ...this.st(color, 2, false, color), cx: it.at[0], cy: it.at[1], r }),
            it.text ? this.textEl(it.at[0] + r + 5, it.at[1] - r - 9, it.text, 18, color, "start") : null,
          ]);
        }
        case "label": {
          const al = labelAlign(it), size = it.size || 18;
          const tx = it.to[0], ty = it.to[1];
          const start = [tx + (al === "start" ? -5 : 5), ty];
          return this.group([
            this.make("line", { ...this.st(color, 1.6), x1: start[0], y1: start[1], x2: it.at[0], y2: it.at[1] }),
            this.make("circle", { ...this.st(color, 1, false, color), cx: it.at[0], cy: it.at[1], r: 3 }),
            this.textEl(tx, ty, it.text, size, color, al),
          ]);
        }
        case "angle": return this.buildAngle(it, color);
        case "brace": return this.buildBrace(it, color);
        case "highlight": {
          const el2 = this.make("rect", { x: it.at[0], y: it.at[1], width: it.w || 160, height: it.h || 40, rx: 6,
            fill: colorOf(it.color || "yellow"), "fill-opacity": 0.38, stroke: "none" });
          el2.style.mixBlendMode = "multiply";
          el2.dataset.kind = "highlight";
          return el2;
        }
        case "arrowArc": {
          const c = it.at, r = it.r || 60;
          let a1 = it.from, a2 = it.to;
          if (Math.abs(a2 - a1) >= 360) a2 = a1 + Math.sign(a2 - a1) * 350;
          const P = a => [c[0] + r * Math.cos(a * Math.PI / 180), c[1] - r * Math.sin(a * Math.PI / 180)];
          const large = Math.abs(a2 - a1) > 180 ? 1 : 0, sweep = a2 > a1 ? 0 : 1;
          return this.make("path", { ...common, d: `M${pt(P(a1))} A${r},${r} 0 ${large} ${sweep} ${pt(P(a2))}`, "marker-end": this.arrowHead(color) });
        }

        // ───── 物理、光學 ─────
        case "spring": {
          const d = sub(it.to, it.from), L = len(d), u = unit(d), n = rightOf(u);
          const lead = Math.min(16, L * 0.12), coils = it.coils || 8, r = it.r || 10;
          const pts = [it.from, add(it.from, mul(u, lead))];
          const body = L - 2 * lead;
          for (let i = 0; i < coils * 2; i++) {
            const s = lead + body * (i + 0.5) / (coils * 2);
            pts.push(add(add(it.from, mul(u, s)), mul(n, i % 2 ? -r : r)));
          }
          pts.push(add(it.from, mul(u, L - lead)), it.to);
          return this.make("path", { ...this.st(colorOf(it.color || "darkgray"), it.width || 2.5, it.dash), d: polyD(pts) });
        }
        case "wave": {
          const d = sub(it.to, it.from), L = len(d), u = unit(d), n = rightOf(u);
          const amp = it.amp || 20, cyc = it.cycles || 3, N = Math.ceil(cyc * 24);
          const pts = [];
          for (let i = 0; i <= N; i++) {
            const t = i / N;
            pts.push(add(add(it.from, mul(u, L * t)), mul(n, -amp * Math.sin(2 * Math.PI * cyc * t))));
          }
          return this.make("path", { ...this.st(colorOf(it.color || "blue"), it.width || 3, it.dash), d: polyD(pts) });
        }
        case "ground": return this.buildHatched(it.from, it.to, !!it.flip, colorOf(it.color || "darkgray"), 3);
        case "lens": return this.buildLens(it, color);
        case "mirror": return this.buildMirror(it, color);

        // ───── 電路 ─────
        case "battery": case "resistor": case "bulb": case "switch": case "meter":
          return this.buildPart(it, colorOf(it.color || "black"));
        case "wire":
          return this.make("path", { ...this.st(colorOf(it.color || "black"), it.width || 2.5, it.dash), d: polyD(it.points) });

        // ───── 生物、化學 ─────
        case "cell": return this.buildCell(it);
        case "beaker": return this.buildBeaker(it, color);

        default:
          return null;   // 不認識的指令就略過，白板不會壞掉
      }
      if (it.fill) el.setAttribute("fill", colorOf(it.fill));
      return el;
    }

    // 座標軸：畫兩條軸、刻度、數字、軸名，並記住「資料 → 像素」的換算方式
    buildAxes(it) {
      const [x0, y0] = it.at, w = it.w || 400, h = it.h || 280;
      const xr = it.x || [0, 10], yr = it.y || [0, 10];
      const X = v => x0 + (v - xr[0]) / (xr[1] - xr[0]) * w;
      const Y = v => y0 - (v - yr[0]) / (yr[1] - yr[0]) * h;
      const info = { X, Y, xr, yr, x0, y0, w, h };
      if (it.id !== undefined) this.axesMap[it.id] = info;
      this.lastAxes = info;

      const color = colorOf(it.color || "black");
      const ay = yr[0] <= 0 && yr[1] >= 0 ? Y(0) : y0;   // x 軸畫在 y=0 的地方
      const ax = xr[0] <= 0 && xr[1] >= 0 ? X(0) : x0;   // y 軸畫在 x=0 的地方
      const kids = [];
      const xs = it.xStep || niceStep(xr[1] - xr[0]), ys = it.yStep || niceStep(yr[1] - yr[0]);
      const ticks = (r, s) => { const a = []; for (let v = Math.ceil(r[0] / s - 1e-9) * s; v <= r[1] + 1e-9 && a.length < 21; v += s) a.push(Math.round(v / s) * s); return a; };
      const gridSt = this.st(MARKER.lightgray, 1);
      if (it.grid) {
        ticks(xr, xs).forEach(v => kids.push(this.make("line", { ...gridSt, x1: X(v), y1: y0, x2: X(v), y2: y0 - h })));
        ticks(yr, ys).forEach(v => kids.push(this.make("line", { ...gridSt, x1: x0, y1: Y(v), x2: x0 + w, y2: Y(v) })));
      }
      const axSt = this.st(color, 2.5);
      kids.push(this.make("line", { ...axSt, x1: x0, y1: ay, x2: x0 + w + 16, y2: ay, "marker-end": this.arrowHead(color) }));
      kids.push(this.make("line", { ...axSt, x1: ax, y1: y0, x2: ax, y2: y0 - h - 16, "marker-end": this.arrowHead(color) }));
      const tickSt = this.st(color, 2);
      ticks(xr, xs).forEach(v => {
        if (v === 0 && ax === X(0)) return;
        kids.push(this.make("line", { ...tickSt, x1: X(v), y1: ay - 5, x2: X(v), y2: ay + 5 }));
        kids.push(this.textEl(X(v), ay + 17, fmtNum(v), 14, color, "middle"));
      });
      ticks(yr, ys).forEach(v => {
        if (v === 0 && ay === Y(0)) return;
        kids.push(this.make("line", { ...tickSt, x1: ax - 5, y1: Y(v), x2: ax + 5, y2: Y(v) }));
        kids.push(this.textEl(ax - 9, Y(v), fmtNum(v), 14, color, "end"));
      });
      if (ax === X(0) && ay === Y(0)) kids.push(this.textEl(ax - 8, ay + 15, "0", 14, color, "end"));
      if (it.xLabel) kids.push(this.textEl(x0 + w + 18, ay + 36, it.xLabel, 16, color, "end"));
      if (it.yLabel) kids.push(this.textEl(ax + 10, y0 - h - 14, it.yLabel, 16, color, "start"));
      return this.group(kids);
    }

    // 在座標軸上畫資料（點、折線、函數）
    buildPlot(it) {
      const A = (it.axes !== undefined && this.axesMap[it.axes]) || this.lastAxes;
      const color = colorOf(it.color || "blue");
      // 沒有座標軸 → 把數字當成白板像素
      const X = A ? A.X : v => clamp(v, MINX, MAXX), Y = A ? A.Y : v => clamp(v, MINY, MAXY);
      const inX = v => (A ? clamp(v, A.xr[0], A.xr[1]) : v), inY = v => (A ? clamp(v, A.yr[0], A.yr[1]) : v);
      const kids = [];
      let last = null;
      if (it.points) {
        const px = it.points.map(p => [X(inX(p[0])), Y(inY(p[1]))]);
        if (it.line !== false && px.length > 1) kids.push(this.make("path", { ...this.st(color, it.width || 3, it.dash), d: it.smooth ? smoothPath(px) : polyD(px) }));
        if (it.dots || px.length === 1) px.forEach(p => kids.push(this.make("circle", { ...this.st(color, 1.5, false, color), cx: p[0], cy: p[1], r: 4.5 })));
        last = px[px.length - 1];
      } else if (it.fn) {
        const f = parseFn(it.fn), dom = it.xs || (A ? A.xr : [0, 10]);
        const yr = A ? A.yr : [-Infinity, Infinity];
        const segs = [[]];
        const N = 80;
        for (let i = 0; i <= N; i++) {
          const x = dom[0] + (dom[1] - dom[0]) * i / N, y = f(x);
          if (!isFinite(y) || y < yr[0] - 1e-9 || y > yr[1] + 1e-9) { if (segs[segs.length - 1].length) segs.push([]); continue; }
          segs[segs.length - 1].push([X(x), Y(y)]);
        }
        segs.filter(s => s.length > 1).forEach(s => kids.push(this.make("path", { ...this.st(color, it.width || 3, it.dash), d: smoothPath(s) })));
        const lastSeg = segs.filter(s => s.length).pop();
        last = lastSeg ? lastSeg[lastSeg.length - 1] : null;
      }
      if (it.text && last) kids.push(this.textEl(Math.min(last[0] + 8, 700), Math.max(last[1] - 14, 30), it.text, 18, color, "start"));
      return this.group(kids);
    }

    // 角度：頂點 at，兩邊各往 a、b 的方向
    buildAngle(it, color) {
      const v = it.at, r = it.r || 32;
      const ua = unit(sub(it.a, v)), ub = unit(sub(it.b, v));
      const ta = Math.atan2(ua[1], ua[0]);
      let dlt = Math.atan2(ub[1], ub[0]) - ta;
      while (dlt > Math.PI) dlt -= 2 * Math.PI;
      while (dlt <= -Math.PI) dlt += 2 * Math.PI;
      const kids = [];
      const c = colorOf(it.color || "red");
      if (it.right) {
        const s = 14;
        kids.push(this.make("path", { ...this.st(c, 2), d: polyD([add(v, mul(ua, s)), add(add(v, mul(ua, s)), mul(ub, s)), add(v, mul(ub, s))]) }));
      } else {
        const p1 = add(v, mul(ua, r)), p2 = add(v, [Math.cos(ta + dlt) * r, Math.sin(ta + dlt) * r]);
        kids.push(this.make("path", { ...this.st(c, 2.5), d: `M${pt(p1)} A${r},${r} 0 0 ${dlt > 0 ? 1 : 0} ${pt(p2)}` }));
      }
      let text = it.text;
      if (text === "auto") text = Math.round(Math.abs(dlt) * 180 / Math.PI) + "°";
      if (text) {
        const m = ta + dlt / 2, size = 18, hw = lineW(text, size) / 2;
        // 角度越小、字越長，字就要放越外面，才不會壓到兩邊的線
        const dist = Math.max(r + 12, Math.min((hw + 8) / Math.max(0.05, Math.sin(Math.abs(dlt) / 2)), r + 95));
        kids.push(this.textEl(v[0] + Math.cos(m) * dist, v[1] + Math.sin(m) * dist, text, size, c, "middle"));
      }
      return this.group(kids);
    }

    // 大括號：沿著 from→to，尖端朝右手邊（flip 反過來）
    buildBrace(it, color) {
      const d = sub(it.to, it.from), L = len(d), u = unit(d);
      let n = rightOf(u); if (it.flip) n = mul(n, -1);
      const h = Math.min(10, L / 4);
      const P = (s, t) => add(add(it.from, mul(u, s)), mul(n, t));
      const dd = `M${pt(P(0, 0))} Q${pt(P(0, h))} ${pt(P(h, h))} L${pt(P(L / 2 - h, h))} Q${pt(P(L / 2, h))} ${pt(P(L / 2, 2 * h))}`
        + ` Q${pt(P(L / 2, h))} ${pt(P(L / 2 + h, h))} L${pt(P(L - h, h))} Q${pt(P(L, h))} ${pt(P(L, 0))}`;
      const kids = [this.make("path", { ...this.st(color, it.width || 2.5), d: dd })];
      if (it.text) {
        const tip = P(L / 2, 2 * h), size = 18;
        const al = Math.abs(n[0]) > 0.5 ? (n[0] > 0 ? "start" : "end") : "middle";
        const off = al === "middle" ? 16 : 8;
        kids.push(this.textEl(tip[0] + n[0] * off, tip[1] + n[1] * off, it.text, size, color, al));
      }
      return this.group(kids);
    }

    // 一條線＋一排短斜線（地面、牆、平面鏡的背面）
    buildHatched(a, b, flip, color, width) {
      const d = sub(b, a), L = len(d), u = unit(d);
      let n = rightOf(u); if (flip) n = mul(n, -1);
      const kids = [this.make("line", { ...this.st(color, width), x1: a[0], y1: a[1], x2: b[0], y2: b[1] })];
      let dd = "";
      for (let s = 8; s < L; s += 14) {
        const p = add(a, mul(u, s)), q = add(add(p, mul(n, 10)), mul(u, -7));
        dd += `M${pt(p)} L${pt(q)} `;
      }
      if (dd) kids.push(this.make("path", { ...this.st(color, 1.5), d: dd }));
      return this.group(kids);
    }

    // 透鏡（凸／凹），可加主軸與焦點 F、2F
    buildLens(it, color) {
      const [x, y] = it.at, h = it.h || 180, c = colorOf(it.color || "blue");
      const kids = [];
      if (it.axis !== false) kids.push(this.make("line", { ...this.st(MARKER.gray, 1.5, true), x1: MINX + 10, y1: y, x2: MAXX - 10, y2: y }));
      let d;
      if (it.kind === "concave") {
        const t = h * 0.08;
        d = `M${x - t},${y - h / 2} L${x + t},${y - h / 2} Q${x},${y} ${x + t},${y + h / 2} L${x - t},${y + h / 2} Q${x},${y} ${x - t},${y - h / 2} Z`;
      } else {
        const t = h * 0.1;
        d = `M${x},${y - h / 2} Q${x + 2 * t},${y} ${x},${y + h / 2} Q${x - 2 * t},${y} ${x},${y - h / 2} Z`;
      }
      kids.push(this.make("path", { ...this.st(c, 2.5, false, MARKER.lightblue), d }));
      if (it.f) this.focusMarks(kids, x, y, it.f, [-1, 1], color);
      return this.group(kids);
    }

    focusMarks(kids, x, y, f, sides, color) {
      sides.forEach(s => [1, 2].forEach(k => {
        const fx = x + s * f * k;
        if (fx < MINX + 5 || fx > MAXX - 5) return;
        kids.push(this.make("circle", { ...this.st(color, 1, false, color), cx: fx, cy: y, r: 3.5 }));
        kids.push(this.textEl(fx, y + 20, k === 1 ? "F" : "2F", 16, color, "middle"));
      }));
    }

    // 面鏡：有 from/to 就是平面鏡；否則是曲面鏡（凹面鏡／凸面鏡）
    buildMirror(it, color) {
      const c = colorOf(it.color || "darkgray");
      if (it.from && it.to && it.kind !== "concave" && it.kind !== "convex") return this.buildHatched(it.from, it.to, !!it.flip, c, 3.5);
      const [x, y] = it.at || it.from, h = it.h || 180, face = it.face === "right" ? 1 : -1;   // face：亮面朝哪邊
      const b = h * 0.12 * (it.kind === "convex" ? 1 : -1) * face;   // 中間往哪邊凸
      const kids = [this.make("path", { ...this.st(c, 3.5), d: `M${x},${y - h / 2} Q${x + 2 * b},${y} ${x},${y + h / 2}` })];
      // 背面短斜線
      let dd = "";
      for (let i = 1; i < 12; i++) {
        const t = i / 12, py = y - h / 2 + h * t, px = x + 2 * b * 2 * t * (1 - t);
        dd += `M${round(px)},${round(py)} L${round(px - face * 9)},${round(py - 7)} `;
      }
      kids.push(this.make("path", { ...this.st(c, 1.5), d: dd }));
      if (it.f) this.focusMarks(kids, x, y, it.f, [face], colorOf(it.color || "black"));
      return this.group(kids);
    }

    // 電路元件：元件畫在 from→to 的正中間，兩邊自動接導線
    buildPart(it, color) {
      const d = sub(it.to, it.from), L = len(d), u = unit(d), n = rightOf(u), mid = mul(add(it.from, it.to), 0.5);
      const P = (s, t) => add(add(mid, mul(u, s)), mul(n, t));
      const sw = it.width || 2.5, line = (a, b, w) => this.make("line", { ...this.st(color, w || sw), x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
      const half = { battery: 6, resistor: 24, bulb: 15, switch: 20, meter: 16 }[it.type];
      const kids = [line(it.from, P(-Math.min(half, L / 2), 0)), line(P(Math.min(half, L / 2), 0), it.to)];
      if (it.type === "battery") {
        kids.push(line(P(-6, -17), P(-6, 17), 2.5));     // 長線＝正極（from 那一端）
        kids.push(line(P(6, -9), P(6, 9), 6));           // 短粗線＝負極
      } else if (it.type === "resistor") {
        const pts = [P(-24, 0)];
        for (let i = 0; i < 6; i++) pts.push(P(-24 + 8 * i + 4, i % 2 ? 8 : -8));
        pts.push(P(24, 0));
        kids.push(this.make("path", { ...this.st(color, sw), d: polyD(pts) }));
      } else if (it.type === "bulb") {
        kids.push(this.make("circle", { ...this.st(color, sw, false, MARKER.lightyellow), cx: mid[0], cy: mid[1], r: 15 }));
        const k = 7.5;   // 燈泡裡的 X
        kids.push(line(add(mid, [-k, -k]), add(mid, [k, k]), 2));
        kids.push(line(add(mid, [-k, k]), add(mid, [k, -k]), 2));
      } else if (it.type === "switch") {
        const a = P(-20, 0), b = P(20, 0);
        kids.push(it.closed ? line(a, b) : line(a, P(-20 + 40 * Math.cos(Math.PI / 6), -40 * Math.sin(Math.PI / 6))));
        [a, b].forEach(p => kids.push(this.make("circle", { ...this.st(color, 2, false, "#ffffff"), cx: p[0], cy: p[1], r: 3.5 })));
      } else if (it.type === "meter") {
        kids.push(this.make("circle", { ...this.st(color, sw, false, "#ffffff"), cx: mid[0], cy: mid[1], r: 16 }));
        kids.push(this.textEl(mid[0], mid[1] + 1, it.kind || "A", 18, color, "middle"));
      }
      if (it.text) {
        const o = mul(n, -1), p = add(mid, mul(o, 30));
        const al = Math.abs(o[0]) > 0.5 ? (o[0] > 0 ? "start" : "end") : "middle";
        kids.push(this.textEl(p[0] + (al === "start" ? -8 : al === "end" ? 8 : 0), p[1], it.text, 18, color, al));
      }
      return this.group(kids);
    }

    // 細胞示意圖（動物／植物），labels:true 會在旁邊加引線標籤
    buildCell(it) {
      const [x, y] = it.at, r = it.r || 100, plant = it.kind === "plant";
      const kids = [], labels = [];
      const G = MARKER.green, P = MARKER.purple;
      if (plant) {
        const w = r, hh = r * 0.68;
        kids.push(this.make("rect", { ...this.st(G, 6, false, "#f4fbe9"), x: x - w, y: y - hh, width: 2 * w, height: 2 * hh, rx: 10 }));
        kids.push(this.make("rect", { ...this.st(G, 1.5), x: x - w + 7, y: y - hh + 7, width: 2 * w - 14, height: 2 * hh - 14, rx: 7 }));
        kids.push(this.make("ellipse", { ...this.st(MARKER.blue, 1.8, false, MARKER.lightblue), cx: x - w * 0.15, cy: y + hh * 0.05, rx: w * 0.52, ry: hh * 0.58 }));
        kids.push(this.make("circle", { ...this.st(P, 2, false, "#e7d9ff"), cx: x + w * 0.6, cy: y - hh * 0.1, r: r * 0.17 }));   // 細胞核被液胞擠到旁邊
        [[-0.8, 0.55], [-0.75, -0.6], [0.0, -0.72], [0.55, 0.6], [-0.1, 0.74], [0.75, -0.6]].forEach(([a, b]) =>
          kids.push(this.make("ellipse", { ...this.st(G, 1.5, false, "#8fd694"), cx: x + w * a, cy: y + hh * b, rx: r * 0.09, ry: r * 0.055 })));
        labels.push([[x + w - 2, y - hh * 0.85], "細胞壁"], [[x + w * 0.75, y - hh * 0.6], "葉綠體"], [[x + w * 0.6, y - hh * 0.1], "細胞核"],
          [[x + w * 0.2, y + hh * 0.2], "液胞"], [[x + w - 8, y + hh * 0.45], "細胞膜"]);
      } else {
        const pts = [];
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 2 * Math.PI, k = 1 + 0.06 * Math.sin(3 * a + 1);
          pts.push([x + r * k * Math.cos(a), y + r * 0.72 * k * Math.sin(a)]);
        }
        kids.push(this.make("path", { ...this.st(MARKER.orange, 3, false, "#fff6dc"), d: smoothClosed(pts) }));
        kids.push(this.make("circle", { ...this.st(P, 2.5, false, "#e7d9ff"), cx: x - r * 0.12, cy: y, r: r * 0.27 }));
        kids.push(this.make("circle", { ...this.st(P, 1, false, P), cx: x - r * 0.08, cy: y - r * 0.04, r: r * 0.07 }));
        [[0.45, -0.3], [0.4, 0.35], [-0.55, 0.3]].forEach(([a, b]) =>
          kids.push(this.make("ellipse", { ...this.st(MARKER.red, 1.5, false, MARKER.pink), cx: x + r * a, cy: y + r * b, rx: r * 0.12, ry: r * 0.06 })));
        labels.push([[x + r * 0.98, y - r * 0.3], "細胞膜"], [[x + r * 0.35, y + r * 0.05], "細胞質"], [[x - r * 0.12, y + r * 0.1], "細胞核"]);
      }
      if (it.labels) {
        labels.sort((p, q) => p[0][1] - q[0][1]);   // 依高度排，引線比較不會交叉
        const right = x + r + 130 <= MAXX;   // 右邊放不下就放左邊
        const lx = right ? x + r + 30 : x - r - 30;
        labels.forEach(([p, t], i) => {
          const ly = clamp(y - r * 0.6 + i * (r * 1.2 / Math.max(1, labels.length - 1)), MINY + 10, MAXY - 10);
          kids.push(this.make("line", { ...this.st(MARKER.darkgray, 1.4), x1: lx + (right ? -5 : 5), y1: ly, x2: p[0], y2: p[1] }));
          kids.push(this.make("circle", { ...this.st(MARKER.darkgray, 1, false, MARKER.darkgray), cx: p[0], cy: p[1], r: 2.5 }));
          kids.push(this.textEl(lx, ly, t, 18, MARKER.black, right ? "start" : "end"));
        });
      }
      return this.group(kids);
    }

    // 燒杯：at 是中心，level 是液面高度（0～1）
    buildBeaker(it, color) {
      const [x, y] = it.at, w = it.w || 110, h = it.h || 140, c = colorOf(it.color || "darkgray");
      const L = x - w / 2, R = x + w / 2, T = y - h / 2, B = y + h / 2;
      const kids = [];
      const lv = it.level === undefined ? 0.5 : it.level;
      if (lv > 0) {
        const top = B - (h - 14) * lv;
        kids.push(this.make("path", { fill: colorOf(it.liquid || "lightblue"), "fill-opacity": 0.85, stroke: "none",
          d: `M${L + 2},${top} L${R - 2},${top} L${R - 2},${B - 8} Q${R - 2},${B - 2} ${R - 8},${B - 2} L${L + 8},${B - 2} Q${L + 2},${B - 2} ${L + 2},${B - 8} Z` }));
      }
      kids.push(this.make("path", { ...this.st(c, 3), d: `M${L - 9},${T - 2} L${L},${T + 8} L${L},${B - 8} Q${L},${B} ${L + 8},${B} L${R - 8},${B} Q${R},${B} ${R},${B - 8} L${R},${T}` }));
      let dd = "";
      for (let i = 1; i <= 4; i++) { const yy = B - (h - 14) * i / 5; dd += `M${R - 14},${round(yy)} L${R - 2},${round(yy)} `; }
      kids.push(this.make("path", { ...this.st(c, 1.5), d: dd }));
      if (it.text) kids.push(this.textEl(x, B + 22, it.text, 18, color, "middle"));
      return this.group(kids);
    }

    // ───── 動作：擦掉某個、移動某個 ─────
    async erase(it, gen) {
      const o = this.objs[it.id];
      if (!o) return;
      delete this.objs[it.id];
      this.textBoxes = this.textBoxes.filter(b => b.id !== it.id);
      if (!this.skip) {
        o.g.style.transition = `opacity ${250 / this.speed}ms`;
        o.g.style.opacity = 0;
        await this.sleep(260 / this.speed, gen);
      }
      o.g.remove();
    }

    async move(it, gen) {
      const o = this.objs[it.id];
      if (!o) return;
      const start = [o.dx, o.dy];
      let target, along = null;
      if (it.to) target = [it.to[0] - o.anchor[0], it.to[1] - o.anchor[1]];
      else {
        // 繞著圓心轉 deg 度（正的＝逆時針）；整個東西平移、不旋轉（月球亮面才會一直朝太陽）
        const c = it.around, p0 = [o.anchor[0] + o.dx - c[0], o.anchor[1] + o.dy - c[1]];
        along = t => {
          const a = (it.deg * t) * Math.PI / 180;
          return [c[0] + p0[0] * Math.cos(a) + p0[1] * Math.sin(a) - o.anchor[0], c[1] - p0[0] * Math.sin(a) + p0[1] * Math.cos(a) - o.anchor[1]];
        };
        target = along(1);
      }
      const setPos = p => { o.dx = round(p[0]); o.dy = round(p[1]); o.g.setAttribute("transform", `translate(${o.dx},${o.dy})`); };
      const ms = (it.ms || 1200) / this.speed;
      if (!this.skip) {
        const t0 = Date.now();
        for (;;) {
          if (this.gen !== gen) return;
          if (this.skip) break;
          const t = Math.min(1, (Date.now() - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          setPos(along ? along(e) : [start[0] + (target[0] - start[0]) * e, start[1] + (target[1] - start[1]) * e]);
          if (t >= 1) break;
          await wait(16);
        }
      }
      setPos(target);
    }

    // ───── 有動畫地畫一個指令：先描線，再上色；文字一個字一個字寫 ─────
    async drawOne(it, gen) {
      if (it.type === "clear") { this.clear(); return; }
      const el = this.build(it);
      if (!el) return;
      this.place(el, it);
      if (gen === undefined) gen = this.gen;

      if (el.tagName === "text") return this.typeText(el, gen);

      if (el.dataset && el.dataset.kind === "highlight") {
        // 螢光筆：從左往右刷過去
        const W = +el.getAttribute("width"), ms = 450 / this.speed, t0 = Date.now();
        while (!this.skip && this.gen === gen) {
          const t = Math.min(1, (Date.now() - t0) / ms);
          el.setAttribute("width", Math.max(0.1, W * t));
          if (t >= 1) break;
          await wait(16);
        }
        el.setAttribute("width", W);
        return;
      }

      // 線條：用「虛線偏移」的技巧，讓線看起來是一筆畫出來的
      const shapes = el.tagName === "g" ? [...el.querySelectorAll("line,path,circle,ellipse,rect,polygon,polyline")] : [el];
      const texts = el.tagName === "g" ? [...el.querySelectorAll("text")] : [];
      texts.forEach(t => (t.style.opacity = 0));
      const saved = shapes.map(s => {
        const info = { s, fo: s.getAttribute("fill-opacity"), fill: s.getAttribute("fill"), marker: s.getAttribute("marker-end"), stroke: s.getAttribute("stroke") };
        let L = 300;
        try { L = s.getTotalLength(); } catch (e) {}
        info.len = L;
        s.setAttribute("fill-opacity", 0);
        if (info.marker) s.removeAttribute("marker-end");   // 箭頭的頭等線畫完再出現
        if (info.stroke && info.stroke !== "none") {
          s.style.strokeDasharray = `${L} ${L}`;
          s.style.strokeDashoffset = L;
        }
        return info;
      });
      const maxLen = Math.max(0, ...saved.map(i => (i.stroke && i.stroke !== "none" ? i.len : 0)));
      const ms = Math.min(1100, 250 + maxLen * 1.4) / this.speed;
      el.getBoundingClientRect();   // 讓瀏覽器先記住起點
      saved.forEach(i => { if (i.stroke && i.stroke !== "none") { i.s.style.transition = `stroke-dashoffset ${ms}ms ease-in-out`; i.s.style.strokeDashoffset = 0; } });
      await this.sleep(ms, gen);
      saved.forEach(i => {
        i.s.style.transition = ""; i.s.style.strokeDasharray = ""; i.s.style.strokeDashoffset = "";
        if (i.marker) i.s.setAttribute("marker-end", i.marker);
      });
      const hasFill = saved.some(i => i.fill && i.fill !== "none");
      saved.forEach(i => {
        i.s.style.transition = this.skip ? "" : `fill-opacity ${300 / this.speed}ms`;
        if (i.fo === null) i.s.removeAttribute("fill-opacity"); else i.s.setAttribute("fill-opacity", i.fo);
      });
      texts.forEach(t => { t.style.transition = this.skip ? "" : `opacity ${250 / this.speed}ms`; t.style.opacity = 1; });
      if (hasFill || texts.length) await this.sleep(300 / this.speed, gen);
    }

    // 文字：一個字一個字寫出來
    async typeText(el, gen) {
      const spans = [...el.querySelectorAll("tspan")];
      const full = spans.map(s => s.textContent);
      spans.forEach(s => (s.textContent = ""));
      for (let i = 0; i < spans.length; i++) {
        for (const ch of full[i]) {
          if (this.skip || this.gen !== gen) { spans.forEach((s, j) => (s.textContent = full[j])); return; }
          spans[i].textContent += ch;
          await wait(45 / this.speed);
        }
      }
    }
  }

  // 把一串點連成平滑曲線（Catmull-Rom 轉貝茲曲線）
  function smoothPath(pts) {
    if (!pts || pts.length < 2) return "";
    let d = `M${pt(pts[0])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
    }
    return d;
  }

  // 封閉的平滑曲線（頭尾接起來，用在細胞膜）
  function smoothClosed(pts) {
    const n = pts.length, P = i => pts[(i + n) % n];
    let d = `M${pt(pts[0])}`;
    for (let i = 0; i < n; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      d += ` C${pt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${pt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${pt(p2)}`;
    }
    return d + " Z";
  }

  // 對外公開
  Whiteboard.validate = validate;
  Whiteboard.COLORS = MARKER;
  Whiteboard.TYPES = Object.keys(SPEC);
  Whiteboard.parseFn = parseFn;
  Whiteboard.estimateTextBox = textBox;
  root.Whiteboard = Whiteboard;
  if (typeof module !== "undefined" && module.exports) module.exports = Whiteboard;
})(typeof window !== "undefined" ? window : globalThis);
