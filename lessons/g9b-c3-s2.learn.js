// =====================================================
// 預先做好的課：九下 3-2 天氣現象（學主題）
// 2026-12-06 由 Claude 依課綱大綱改寫（不含課本原文）
// 教法：迷思擂台（先猜 → 畫圖重建 → 撞牆 → 再重建 → 換情境再考 → 重點整理）
// 高低氣壓為北半球俯視圖
// =====================================================
window.LESSONS = window.LESSONS || {};

(function () {

const t = (x, y, text, size, color, align) => ({ type: "text", at: [x, y], text, size: size || 22, color: color || "black", align: align || "middle" });

// 北半球高氣壓：順時針向外吹
function high(cx, cy, r) {
  return [
    { type: "circle", at: [cx, cy], r, color: "blue", fill: "lightblue" },
    t(cx, cy + 14, "H", 40, "blue"),
    { type: "arrow", from: [cx, cy - r], to: [cx + 40, cy - r - 35], color: "blue", width: 3 },
    { type: "arrow", from: [cx + r, cy], to: [cx + r + 35, cy + 40], color: "blue", width: 3 },
    { type: "arrow", from: [cx, cy + r], to: [cx - 40, cy + r + 35], color: "blue", width: 3 },
    { type: "arrow", from: [cx - r, cy], to: [cx - r - 35, cy - 40], color: "blue", width: 3 },
  ];
}
// 北半球低氣壓：逆時針向內吹
function low(cx, cy, r) {
  return [
    { type: "circle", at: [cx, cy], r, color: "red", fill: "pink" },
    t(cx, cy + 14, "L", 40, "red"),
    { type: "arrow", from: [cx + 40, cy - r - 40], to: [cx, cy - r], color: "red", width: 3 },
    { type: "arrow", from: [cx + r + 40, cy + 40], to: [cx + r, cy], color: "red", width: 3 },
    { type: "arrow", from: [cx - 40, cy + r + 40], to: [cx, cy + r], color: "red", width: 3 },
    { type: "arrow", from: [cx - r - 40, cy - 40], to: [cx - r, cy], color: "red", width: 3 },
  ];
}
const taiwan = { type: "polygon", points: [[440, 150], [478, 172], [488, 260], [474, 360], [430, 440], [408, 400], [398, 300], [410, 200]], color: "green", fill: "lightgreen" };

const lesson = {
  title: "天氣現象",
  chapter: "第三章 變化莫測的天氣｜3-2 天氣現象",
  source: "teacher",
  sectionId: "g9b-c3-s2",
  mode: "learn",
  steps: [
    {
      say: "先猜猜看！風是怎麼吹的？是從高氣壓吹向低氣壓，還是從低氣壓吹向高氣壓？",
      gossip: "欸，先來猜！風到底是從高氣壓跑去低氣壓，還是低氣壓跑去高氣壓？很多人會猜反喔！",
      draw: [
        { type: "clear" },
        t(400, 55, "天氣現象", 36, "blue"),
        { type: "circle", at: [220, 280], r: 70, color: "blue", fill: "lightblue" },
        t(220, 295, "H", 44, "blue"),
        { type: "circle", at: [580, 280], r: 70, color: "red", fill: "pink" },
        t(580, 295, "L", 44, "red"),
        t(400, 270, "風往哪吹？", 26, "red"),
        t(220, 390, "高氣壓", 22), t(580, 390, "低氣壓", 22),
      ],
      ask: {
        q: "風的吹法是：",
        options: ["從高氣壓吹向低氣壓", "從低氣壓吹向高氣壓", "沒有固定方向"],
        answer: 0,
        right: "答對了！空氣從擠的地方往鬆的地方跑，所以風從高氣壓吹向低氣壓。",
        wrong: "很多人都會猜反！空氣會從比較擠的高氣壓，跑向比較鬆的低氣壓，所以風從高氣壓吹向低氣壓。",
      },
    },
    {
      say: "氣壓是空氣的重量造成的壓力。空氣從氣壓高的地方流向氣壓低的地方，就形成風。就像氣球放氣，空氣從裡面高壓衝向外面。",
      gossip: "氣壓就是空氣的重量壓下來的力。空氣會從氣壓高的地方往氣壓低的地方衝，這就是風！就像氣球一放開，裡面的空氣咻一聲往外跑。",
      draw: [
        { type: "clear" },
        t(400, 55, "風：高氣壓 → 低氣壓", 30, "blue"),
        { type: "circle", at: [220, 280], r: 70, color: "blue", fill: "lightblue" },
        t(220, 295, "H", 44, "blue"),
        { type: "circle", at: [580, 280], r: 70, color: "red", fill: "pink" },
        t(580, 295, "L", 44, "red"),
        { type: "arrow", from: [300, 260], to: [500, 260], color: "purple", width: 4 },
        { type: "arrow", from: [300, 300], to: [500, 300], color: "purple", width: 4 },
        t(400, 240, "風", 24, "purple"),
        t(400, 440, "氣壓：空氣重量造成的壓力", 24),
      ],
    },
    {
      say: "高氣壓的地方，空氣往下沉，比較不容易成雲，多半是晴天。低氣壓的地方，空氣往上升，上升會膨脹冷卻，水氣凝結成雲，容易下雨。",
      gossip: "高氣壓的地方空氣往下沉，很難長雲，通常大晴天！低氣壓的地方空氣往上衝，往上會膨脹變冷，水氣就凝結成雲，容易下雨！",
      draw: [
        { type: "clear" },
        t(400, 55, "高氣壓晴、低氣壓雨", 30, "blue"),
        { type: "line", from: [80, 440], to: [720, 440], color: "darkgray", width: 3 },
        { type: "arrow", from: [220, 170], to: [220, 400], color: "blue", width: 4 },
        t(220, 470, "高氣壓：空氣下沉", 22, "blue"),
        { type: "circle", at: [220, 130], r: 30, color: "orange", fill: "yellow" },
        t(220, 525, "多晴朗", 22, "orange"),
        { type: "arrow", from: [580, 400], to: [580, 200], color: "red", width: 4 },
        t(580, 470, "低氣壓：空氣上升", 22, "red"),
        { type: "ellipse", at: [580, 150], rx: 90, ry: 40, color: "gray", fill: "lightgray" },
        t(580, 525, "易成雲致雨", 22, "gray"),
      ],
    },
    {
      say: "雲是什麼？雲不是水蒸氣。水蒸氣是看不見的氣體。空氣上升冷卻後，水蒸氣凝結成很小的水滴或冰晶，聚在一起，我們才看得到，那就是雲。",
      gossip: "雲到底是什麼？雲不是水蒸氣喔！水蒸氣是看不見的。空氣往上升變冷，水蒸氣凝結成超小的水滴或冰晶，聚成一團我們才看得到，那就是雲！",
      draw: [
        { type: "clear" },
        t(400, 55, "雲 ＝ 小水滴或小冰晶", 30, "blue"),
        { type: "ellipse", at: [400, 180], rx: 150, ry: 60, color: "gray", fill: "lightgray" },
        { type: "dot", at: [350, 175], r: 4, color: "blue" }, { type: "dot", at: [400, 190], r: 4, color: "blue" }, { type: "dot", at: [450, 170], r: 4, color: "blue" },
        { type: "arrow", from: [400, 420], to: [400, 260], color: "red", width: 3 },
        t(420, 340, "空氣上升\n膨脹冷卻", 22, "red", "start"),
        t(400, 480, "水蒸氣（看不見）→ 凝結 → 小水滴（看得見）", 22),
      ],
    },
    {
      say: "從上往下看北半球的天氣圖：高氣壓的風是順時針、向外吹出；低氣壓的風是逆時針、向內吹入。天氣預報圖上的 H 和 L，就是高氣壓和低氣壓。",
      gossip: "從太空往下看北半球：高氣壓的風是順時針往外噴；低氣壓的風是逆時針往裡面捲！天氣預報圖上那些 H 和 L，就是在說這個！",
      draw: [
        { type: "clear" },
        t(400, 45, "北半球（俯視）", 30, "blue"),
        ...high(220, 290, 70),
        ...low(580, 290, 70),
        t(220, 470, "高氣壓\n順時針、向外", 22, "blue"),
        t(580, 470, "低氣壓\n逆時針、向內", 22, "red"),
      ],
    },
    {
      say: "考你一下。北半球的低氣壓，從上往下看，風是怎麼吹的？",
      gossip: "來考你！從上往下看北半球的低氣壓，風怎麼轉？",
      draw: [
        { type: "clear" },
        t(400, 200, "北半球低氣壓的風？", 34, "blue"),
      ],
      ask: {
        q: "北半球低氣壓的風向（俯視）是：",
        options: ["順時針向外吹", "逆時針向內吹", "直直向外吹"],
        answer: 1,
        right: "對！北半球低氣壓逆時針向內吹入，高氣壓順時針向外吹出。",
        wrong: "北半球從上往下看：低氣壓是逆時針、向內吹入；高氣壓是順時針、向外吹出。颱風就是強烈的低氣壓，所以是逆時針轉。",
      },
    },
    {
      say: "臺灣的季風：冬季吹東北季風，夏季吹西南季風。風從海上帶來水氣，碰到山被抬升，迎風面就容易下雨。所以冬天東北部多雨，夏天西南部多雨。",
      gossip: "臺灣的季風八卦：冬天吹東北季風，夏天吹西南季風！風從海上帶著水氣，撞到山被往上推，迎風那一面就狂下雨。所以冬天宜蘭超多雨，夏天換西南部下大雨！",
      draw: [
        { type: "clear" },
        t(400, 45, "臺灣的季風", 30, "blue"),
        taiwan,
        { type: "arrow", from: [650, 90], to: [500, 190], color: "blue", width: 5 },
        t(660, 130, "冬：東北季風", 22, "blue", "start"),
        t(520, 230, "東北部\n冬季多雨", 18, "blue", "start"),
        { type: "arrow", from: [200, 500], to: [385, 390], color: "red", width: 5 },
        t(60, 460, "夏：西南季風", 22, "red", "start"),
        t(300, 350, "西南部\n夏季多雨", 18, "red", "end"),
      ],
    },
    {
      say: "換個情境。宜蘭冬天常常下雨，主要原因是什麼？",
      gossip: "換個情境！大家都說「竹風蘭雨」，宜蘭冬天為什麼老是在下雨？",
      draw: [
        { type: "clear" },
        t(400, 80, "換情境再考一題", 32, "blue"),
        t(400, 220, "宜蘭冬天為什麼多雨？", 30),
      ],
      ask: {
        q: "宜蘭冬季多雨，主要是因為：",
        options: ["西南季風帶來水氣", "颱風", "東北季風帶來水氣，在迎風面抬升成雲致雨"],
        answer: 2,
        right: "完全正確！宜蘭在東北季風的迎風面，水氣被山抬升，冬季就容易下雨。",
        wrong: "冬季吹東北季風，從海上帶來水氣。宜蘭正好在東北季風的迎風面，空氣被山抬升冷卻、成雲致雨，所以冬天多雨。",
      },
    },
    {
      say: "最後一題。天氣預報說「明天受高氣壓籠罩」，明天的天氣比較可能是怎樣？",
      gossip: "最後一題生活八卦！氣象主播說「明天高氣壓籠罩」，明天要帶傘嗎？",
      draw: [
        { type: "clear" },
        t(400, 80, "換情境再考一題", 32, "blue"),
        t(400, 220, "明天受高氣壓籠罩\n天氣會怎樣？", 30),
      ],
      ask: {
        q: "受高氣壓籠罩時，天氣通常：",
        options: ["多晴朗", "容易下大雨", "一定有颱風"],
        answer: 0,
        right: "答對了！高氣壓空氣下沉，不容易成雲，多半是晴朗的好天氣。",
        wrong: "高氣壓的空氣是往下沉的，不容易冷卻成雲，所以多半是晴天。低氣壓空氣上升，才容易成雲下雨。",
      },
    },
    {
      say: "今天的重點整理在白板上了。記住：風從高氣壓吹向低氣壓；高氣壓晴、低氣壓雨。",
      gossip: "今天的八卦重點都在白板上！最重要兩句：風從高壓吹到低壓；高壓晴、低壓雨！",
      draw: [
        { type: "clear" },
        t(400, 55, "今日重點", 34, "blue"),
        t(60, 125, "① 氣壓：空氣重量造成的壓力", 22, "black", "start"),
        t(60, 180, "② 風由高氣壓吹向低氣壓", 22, "red", "start"),
        t(60, 235, "③ 高氣壓：空氣下沉，多晴；低氣壓：上升，易雨", 21, "black", "start"),
        t(60, 290, "④ 雲是小水滴或小冰晶，不是水蒸氣", 22, "black", "start"),
        t(60, 345, "⑤ 北半球：高壓順時針向外；低壓逆時針向內", 22, "red", "start"),
        t(60, 400, "⑥ 冬：東北季風（東北部多雨）", 22, "black", "start"),
        t(60, 455, "⑦ 夏：西南季風（西南部多雨）", 22, "black", "start"),
      ],
    },
  ],
};

window.LESSONS["g9b-c3-s2.learn"] = lesson;
})();
