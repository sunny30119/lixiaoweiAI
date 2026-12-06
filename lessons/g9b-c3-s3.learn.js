// =====================================================
// 預先做好的課：九下 3-3 氣團與鋒面（學主題）
// 2026-12-06 由 Claude 依課綱大綱改寫（不含課本原文）
// 教法：迷思擂台（先猜 → 畫圖重建 → 撞牆 → 再重建 → 換情境再考 → 重點整理）
// =====================================================
window.LESSONS = window.LESSONS || {};

(function () {

const t = (x, y, text, size, color, align) => ({ type: "text", at: [x, y], text, size: size || 22, color: color || "black", align: align || "middle" });

// 天氣圖符號：y 為線的位置，x 從 x1 到 x2
function coldFront(x1, x2, y) {
  const it = [{ type: "line", from: [x1, y], to: [x2, y], color: "blue", width: 4 }];
  for (let x = x1 + 20; x + 30 <= x2; x += 70) it.push({ type: "polygon", points: [[x, y], [x + 30, y], [x + 15, y - 24]], color: "blue", fill: "blue" });
  return it;
}
function warmFront(x1, x2, y) {
  const it = [{ type: "line", from: [x1, y], to: [x2, y], color: "red", width: 4 }];
  for (let x = x1 + 20; x + 30 <= x2; x += 70) it.push({ type: "path", d: `M${x},${y} A15,15 0 0 1 ${x + 30},${y} Z`, color: "red", fill: "red" });
  return it;
}
function stationaryFront(x1, x2, y) {
  const it = [];
  let k = 0;
  for (let x = x1; x + 70 <= x2 + 1; x += 70, k++) {
    if (k % 2 === 0) {
      it.push({ type: "line", from: [x, y], to: [x + 70, y], color: "blue", width: 4 });
      it.push({ type: "polygon", points: [[x + 20, y], [x + 50, y], [x + 35, y - 24]], color: "blue", fill: "blue" });
    } else {
      it.push({ type: "line", from: [x, y], to: [x + 70, y], color: "red", width: 4 });
      it.push({ type: "path", d: `M${x + 20},${y} A15,15 0 0 0 ${x + 50},${y} Z`, color: "red", fill: "red" });
    }
  }
  return it;
}

const coldSection = [
  { type: "line", from: [60, 460], to: [740, 460], color: "darkgray", width: 3 },
  { type: "polygon", points: [[60, 460], [60, 250], [200, 280], [470, 460]], color: "blue", fill: "lightblue" },
  t(150, 400, "冷氣團", 26, "blue"),
  t(620, 400, "暖氣團", 26, "red"),
  { type: "arrow", from: [140, 430], to: [300, 430], color: "blue", width: 4 },
  { type: "arrow", from: [620, 440], to: [480, 380], color: "red", width: 3 },
  { type: "arrow", from: [470, 370], to: [340, 230], color: "red", width: 3 },
  { type: "ellipse", at: [340, 150], rx: 90, ry: 55, color: "gray", fill: "lightgray" },
  { type: "line", from: [310, 205], to: [295, 245], color: "blue", width: 2 },
  { type: "line", from: [345, 205], to: [330, 245], color: "blue", width: 2 },
  { type: "line", from: [380, 205], to: [365, 245], color: "blue", width: 2 },
];

const lesson = {
  title: "氣團與鋒面",
  chapter: "第三章 變化莫測的天氣｜3-3 氣團與鋒面",
  source: "teacher",
  sectionId: "g9b-c3-s3",
  mode: "learn",
  steps: [
    {
      say: "先猜猜看！氣象預報說「冷鋒明天通過」，冷鋒過境以後，氣溫會怎樣？",
      gossip: "欸，先來猜！主播說「冷鋒明天通過」，冷鋒走了以後，天氣會變熱還是變冷？",
      draw: [
        { type: "clear" },
        t(400, 55, "氣團與鋒面", 36, "blue"),
        ...coldFront(150, 650, 250),
        t(400, 320, "冷鋒", 26, "blue"),
        t(400, 420, "冷鋒過境後，氣溫會？", 30, "red"),
      ],
      ask: {
        q: "冷鋒過境後，氣溫通常會：",
        options: ["上升", "下降", "不變"],
        answer: 1,
        right: "答對了！冷鋒過境後，冷氣團占領這裡，氣溫就下降了。我們來看看鋒面是什麼。",
        wrong: "很多人會搞混！冷鋒是冷氣團推過來，過境後換成冷氣團籠罩，所以氣溫下降。",
      },
    },
    {
      say: "氣團是一大片溫度、濕度差不多的空氣。冷的氣團和暖的氣團碰在一起，交界的地方叫做鋒面。鋒面不是一條真的線，而是一個交界面。鋒面附近常有雲和雨。",
      gossip: "氣團就是一大坨溫度濕度都差不多的空氣。冷氣團跟暖氣團撞在一起，交界處就叫鋒面！鋒面不是一條真的線，是一整個交界面，那附近常常有雲又有雨。",
      draw: [
        { type: "clear" },
        t(400, 55, "氣團與鋒面", 30, "blue"),
        { type: "rect", at: [80, 150], w: 300, h: 220, color: "blue", fill: "lightblue" },
        t(230, 270, "冷氣團", 30, "blue"),
        { type: "rect", at: [420, 150], w: 300, h: 220, color: "red", fill: "pink" },
        t(570, 270, "暖氣團", 30, "red"),
        { type: "line", from: [400, 130], to: [400, 390], color: "purple", width: 4, dash: true },
        t(400, 430, "交界處 ＝ 鋒面（是一個面，不是一條線）", 22, "purple"),
        t(400, 490, "鋒面附近常有雲雨", 24, "red"),
      ],
    },
    {
      say: "為什麼鋒面會下雨？暖空氣比較輕，冷空氣比較重。兩者相遇時，暖空氣會被抬升到冷空氣上方，上升冷卻後水氣凝結成雲，就下雨了。",
      gossip: "鋒面為什麼會下雨？暖空氣比較輕，冷空氣比較重。一撞在一起，暖空氣就被抬到冷空氣上面，往上變冷，水氣凝結成雲，雨就來了！",
      draw: [
        { type: "clear" },
        t(400, 45, "暖空氣被抬升 → 成雲致雨", 30, "blue"),
        ...coldSection,
      ],
    },
    {
      say: "冷鋒是冷氣團主動推著暖氣團走。冷空氣像楔子一樣插到暖空氣下面，把暖空氣快速往上抬，常形成又高又厚的積雨雲，雨勢比較急、比較大，但範圍較窄。過境之後，氣溫下降。",
      gossip: "冷鋒是冷氣團當老大，推著暖氣團跑！冷空氣像楔子一樣鑽到暖空氣底下，把暖空氣用力往上頂，長出又高又厚的積雨雲，雨又急又大，但下的範圍比較窄。冷鋒一走，氣溫就掉下來！",
      draw: [
        t(570, 110, "冷鋒：雨急、範圍窄\n過境後氣溫下降", 22, "blue", "start"),
      ],
    },
    {
      say: "暖鋒是暖氣團推著冷氣團走。暖空氣沿著冷空氣緩緩爬升，雲層比較平緩，雨區比較廣、雨勢比較緩和。",
      gossip: "暖鋒換暖氣團當老大，推著冷氣團走！暖空氣沿著冷空氣慢慢往上爬，雲比較扁平，雨下得溫和但範圍很廣。",
      draw: [
        { type: "clear" },
        t(400, 45, "暖鋒：暖空氣緩緩爬升", 30, "blue"),
        { type: "line", from: [60, 460], to: [740, 460], color: "darkgray", width: 3 },
        { type: "polygon", points: [[740, 460], [740, 260], [160, 460]], color: "blue", fill: "lightblue" },
        t(640, 410, "冷氣團", 26, "blue"),
        t(130, 400, "暖氣團", 26, "red"),
        { type: "arrow", from: [120, 440], to: [260, 400], color: "red", width: 4 },
        { type: "arrow", from: [280, 380], to: [620, 230], color: "red", width: 3 },
        { type: "ellipse", at: [480, 220], rx: 230, ry: 30, color: "gray", fill: "lightgray" },
        t(400, 140, "暖鋒：雨勢緩、雨區廣", 24, "red"),
      ],
    },
    {
      say: "如果冷暖氣團勢均力敵，誰也推不動誰，鋒面就停在原地很少移動，叫做滯留鋒，會帶來持續好幾天的降雨。臺灣五、六月的梅雨，就和滯留鋒有關。",
      gossip: "如果冷暖氣團力氣一樣大，互相卡住誰也推不動，鋒面就賴著不走，叫滯留鋒，雨會連下好幾天！臺灣五六月的梅雨，就是滯留鋒搞的鬼！",
      draw: [
        { type: "clear" },
        t(400, 55, "滯留鋒：勢均力敵、持續降雨", 30, "blue"),
        { type: "arrow", from: [150, 250], to: [330, 250], color: "blue", width: 5 },
        t(200, 220, "冷氣團", 24, "blue"),
        { type: "arrow", from: [650, 250], to: [470, 250], color: "red", width: 5 },
        t(600, 220, "暖氣團", 24, "red"),
        t(400, 260, "卡住！", 26, "purple"),
        t(400, 400, "梅雨（5、6 月）與滯留鋒有關", 26, "red"),
      ],
    },
    {
      say: "天氣圖上的鋒面符號：冷鋒是藍色線加三角形；暖鋒是紅色線加半圓形；滯留鋒是紅藍交替，三角形和半圓形分在兩邊。",
      gossip: "天氣圖上的鋒面符號要背起來！冷鋒是藍線配三角形，暖鋒是紅線配半圓，滯留鋒是紅藍交替，三角跟半圓分在兩邊！",
      draw: [
        { type: "clear" },
        t(400, 45, "天氣圖的鋒面符號", 30, "blue"),
        ...coldFront(250, 650, 150), t(130, 150, "冷鋒", 24, "blue"),
        ...warmFront(250, 650, 280), t(130, 280, "暖鋒", 24, "red"),
        ...stationaryFront(250, 670, 410), t(130, 410, "滯留鋒", 24, "purple"),
      ],
    },
    {
      say: "考你一下。冷鋒和暖鋒相比，哪一個的雨勢通常比較急、範圍比較窄？",
      gossip: "來考你！冷鋒跟暖鋒，誰的雨比較急、下的範圍比較窄？",
      draw: [
        { type: "clear" },
        t(400, 200, "雨急、範圍窄的是？", 34, "blue"),
      ],
      ask: {
        q: "雨勢較急、雨區較窄的通常是：",
        options: ["暖鋒", "滯留鋒", "冷鋒"],
        answer: 2,
        right: "對！冷鋒把暖空氣快速抬升，形成積雨雲，雨又急又集中。",
        wrong: "冷鋒的冷空氣像楔子快速把暖空氣往上頂，形成高厚的積雨雲，雨勢急但範圍窄。暖鋒則是雨勢緩、範圍廣。",
      },
    },
    {
      say: "換個情境。臺灣五、六月常常連續下雨好幾天，這主要和哪一種鋒面有關？",
      gossip: "換個情境！臺灣五六月雨下不停，連續好幾天都濕答答，是哪種鋒面搞的？",
      draw: [
        { type: "clear" },
        t(400, 80, "換情境再考一題", 32, "blue"),
        t(400, 220, "五、六月的梅雨\n和哪種鋒面有關？", 30),
      ],
      ask: {
        q: "臺灣的梅雨主要與哪一種鋒面有關？",
        options: ["滯留鋒", "冷鋒", "暖鋒"],
        answer: 0,
        right: "答對了！冷暖氣團勢均力敵，鋒面停留不走，帶來持續的梅雨。",
        wrong: "梅雨時，冷暖氣團勢均力敵，鋒面移動很慢、停在臺灣附近，就是滯留鋒，所以會連續下好幾天的雨。",
      },
    },
    {
      say: "最後一題。為什麼鋒面附近常常有雲和雨？",
      gossip: "最後一題！鋒面附近為什麼老是又有雲又下雨？",
      draw: [
        { type: "clear" },
        t(400, 80, "換情境再考一題", 32, "blue"),
        t(400, 220, "鋒面附近為什麼多雲雨？", 30),
      ],
      ask: {
        q: "鋒面附近常有雲雨，主要原因是：",
        options: ["冷空氣被抬升", "暖空氣較輕，被抬升冷卻凝結", "鋒面附近風比較小"],
        answer: 1,
        right: "完全正確！暖空氣較輕被抬升，上升冷卻，水氣凝結成雲致雨。",
        wrong: "冷空氣比較重，留在下面；暖空氣比較輕，被抬到上方。暖空氣上升冷卻，水氣凝結成雲，所以鋒面附近常有雲雨。",
      },
    },
    {
      say: "今天的重點整理在白板上了。記住：暖空氣被抬升造成鋒面雲雨；冷鋒過境氣溫下降；梅雨和滯留鋒有關。",
      gossip: "今天的八卦重點都在白板上！最重要三句：暖空氣被抬升才有雨、冷鋒走了會變冷、梅雨是滯留鋒！",
      draw: [
        { type: "clear" },
        t(400, 55, "今日重點", 34, "blue"),
        t(60, 125, "① 氣團：溫度、濕度大致均勻的大範圍空氣", 22, "black", "start"),
        t(60, 180, "② 鋒面：冷暖氣團的交界「面」，常有雲雨", 22, "black", "start"),
        t(60, 235, "③ 暖空氣較輕，在鋒面被抬升成雲", 22, "black", "start"),
        t(60, 290, "④ 冷鋒：雨急範圍窄，過境後氣溫下降", 22, "red", "start"),
        t(60, 345, "⑤ 暖鋒：雨緩範圍廣", 22, "black", "start"),
        t(60, 400, "⑥ 滯留鋒：勢均力敵、持續降雨（梅雨）", 22, "red", "start"),
        t(60, 455, "⑦ 符號：冷鋒藍三角、暖鋒紅半圓", 22, "black", "start"),
      ],
    },
  ],
};

window.LESSONS["g9b-c3-s3.learn"] = lesson;
})();
