// =====================================================
// 預先做好的課：九上 7-3 日地月的相對運動（學主題）
// 2026-12-04 由 Claude 依課綱大綱改寫（不含課本原文）；月相部分沿用老師的範例課畫法
// 內容：月相 → 同一面朝地球 → 日食與月食 → 潮汐
// =====================================================
window.LESSONS = window.LESSONS || {};

(function () {

const t = (x, y, text, size, color, align) => ({ type: "text", at: [x, y], text, size: size || 22, color: color || "black", align: align || "middle" });

// 在 (x,y) 畫一顆月亮，lit = "left" 左半亮、"right" 右半亮、"full" 全亮、"none" 全暗
function moon(x, y, r, lit) {
  const items = [{ type: "circle", at: [x, y], r, color: "darkgray", fill: lit === "full" ? "yellow" : "darkgray", width: 2 }];
  if (lit === "left") items.push({ type: "path", d: `M${x},${y - r} A${r},${r} 0 0 0 ${x},${y + r} Z`, color: "orange", fill: "yellow", width: 1.5 });
  if (lit === "right") items.push({ type: "path", d: `M${x},${y - r} A${r},${r} 0 0 1 ${x},${y + r} Z`, color: "orange", fill: "yellow", width: 1.5 });
  return items;
}

// 版面（從北極上空往下看）：太陽在左、地球在 (430,240)、月球軌道半徑 140、逆時針轉
const E = [430, 240];
const POS = { new: [290, 240], first: [430, 380], full: [570, 240], last: [430, 100] };
const SUN = [
  { type: "circle", at: [70, 240], r: 48, color: "orange", fill: "yellow" },
  t(70, 310, "太陽", 22, "orange"),
  { type: "arrow", from: [135, 150], to: [215, 150], color: "orange" },
  { type: "arrow", from: [135, 240], to: [215, 240], color: "orange" },
  { type: "arrow", from: [135, 330], to: [215, 330], color: "orange" },
];
const EARTH = [
  { type: "circle", at: E, r: 26, color: "blue", fill: "lightblue" },
  t(430, 246, "地球", 16, "blue"),
  { type: "circle", at: E, r: 140, color: "gray", width: 2, dash: true },
];

const lesson = {
  title: "日地月的相對運動",
  chapter: "第七章 浩瀚的宇宙｜7-3 日地月的相對運動",
  source: "teacher",
  sectionId: "g9a-c7-s3",
  mode: "learn",
  steps: [
    {
      say: "先猜猜看！月亮有時圓、有時彎彎的。你覺得是什麼原因？",
      gossip: "欸欸，你有沒有發現月亮有時候圓、有時候彎彎的？班上超多人以為自己知道原因，你先猜猜看！",
      draw: [
        { type: "clear" },
        t(400, 60, "月亮為什麼會變形？", 36, "blue"),
        ...moon(250, 220, 55, "full"),
        ...moon(400, 220, 55, "right"),
        ...moon(550, 220, 55, "left"),
        t(400, 340, "先猜，猜錯沒關係！", 26, "gray"),
      ],
      ask: {
        q: "月亮形狀會變，原因是？",
        options: ["地球的影子把月亮遮住了一部分", "月亮自己會發光，亮度會改變", "我們看到月球「被太陽照亮那一半」的多少不同"],
        answer: 2,
        right: "答對了！但很多人會選「地球的影子」喔。我們畫出來，你就知道為什麼不是影子。",
        wrong: "很多人都這樣想！這是最常見的迷思。我們把圖畫出來，看看到底怎麼回事。",
      },
    },
    {
      say: "從北極上空往下看：太陽在左邊，地球在中間，月球繞著地球逆時針轉。月球自己不發光，不管走到哪裡，永遠是朝太陽的那一半被照亮。",
      gossip: "從北極上空往下看：太陽在左邊，地球在中間，月球繞著地球逆時針轉。重點八卦：月球自己不會發光，不管跑到哪，永遠都是朝太陽的那一半亮亮的！",
      draw: [
        { type: "clear" },
        ...SUN,
        ...EARTH,
        { type: "arrow", from: [515, 355], to: [545, 322], color: "purple", width: 3 },
        t(650, 400, "逆時針\n月相週期約 29.5 天", 18, "purple"),
        ...moon(...POS.new, 18, "left"),
        ...moon(...POS.first, 18, "left"),
        ...moon(...POS.full, 18, "left"),
        ...moon(...POS.last, 18, "left"),
        t(680, 60, "永遠有一半是亮的！", 22, "red"),
      ],
    },
    {
      say: "月球在地球和太陽中間時，亮面背對我們，看不到月亮，這是新月，也叫朔，約農曆初一。月球跑到地球後面時，亮面整個朝向我們，就是滿月，也叫望，約農曆十五。",
      gossip: "月球跑到地球跟太陽中間，亮的那面剛好背對我們，所以看不到，這叫新月，也叫「朔」，大概農曆初一。月球跑到地球後面，亮面整個對著我們，就是滿月，也叫「望」，大概農曆十五！",
      draw: [
        { type: "mark", at: POS.new, r: 30 },
        t(290, 195, "新月（朔）", 20, "red"),
        { type: "mark", at: POS.full, r: 30 },
        t(570, 195, "滿月（望）", 20, "red"),
        t(130, 470, "從地球看：", 20, "black"),
        ...moon(260, 470, 24, "none"),
        t(260, 520, "新月 初一", 18),
        ...moon(500, 470, 24, "full"),
        t(500, 520, "滿月 十五", 18),
      ],
    },
    {
      say: "月球在下面這個位置時，從地球看是右半邊亮，叫上弦月，約農曆初七、初八。在上面這個位置時是左半邊亮，叫下弦月，約農曆廿二、廿三。",
      gossip: "月球走到下面這裡，從地球看是右半邊亮，叫上弦月，大約農曆初七、初八。走到上面那裡，換左半邊亮，叫下弦月，大約農曆廿二、廿三。",
      draw: [
        { type: "mark", at: POS.first, r: 30 },
        t(490, 410, "上弦", 22, "red", "start"),
        { type: "mark", at: POS.last, r: 30 },
        t(490, 75, "下弦", 22, "red", "start"),
        ...moon(380, 470, 24, "right"),
        t(380, 520, "上弦 初七八", 18),
        ...moon(620, 470, 24, "left"),
        t(620, 520, "下弦 廿二三", 18),
      ],
    },
    {
      say: "考你一下。今天是農曆初八，太陽下山時，你面向南方抬頭看月亮。",
      gossip: "來考你！今天農曆初八，太陽剛下山，你面向南方抬頭找月亮。",
      draw: [
        { type: "clear" },
        t(400, 70, "農曆初八・傍晚・面向南方", 30, "blue"),
        { type: "ground", from: [80, 400], to: [720, 400] },
        t(110, 440, "東", 24), t(690, 440, "西", 24),
        { type: "circle", at: [740, 395], r: 30, color: "orange", fill: "yellow" },
        t(690, 360, "太陽剛下山", 18, "orange"),
        { type: "circle", at: [400, 220], r: 45, color: "darkgray", dash: true },
        t(400, 228, "？", 36, "gray"),
      ],
      ask: {
        q: "農曆初八傍晚，看到的月亮是哪半邊亮？",
        options: ["右半邊亮（上弦月），亮面朝西", "左半邊亮（下弦月），亮面朝東", "整個都亮（滿月）"],
        answer: 0,
        right: "完全正確！上弦月的亮面朝向西邊剛下山的太陽，面向南方時就是右半邊亮。",
        wrong: "再想想：初一新月、十五滿月，初八在中間，是上弦月。亮面一定朝著太陽，傍晚太陽在西邊，所以亮面朝西，面向南方看就是右半邊亮。",
      },
    },
    {
      say: "還有一件神奇的事：我們永遠只看到月球的同一面。因為月球自轉一圈的時間，剛好等於它繞地球一圈的時間，所以同一面一直朝著地球。",
      gossip: "再爆一個料：我們從來沒在地球上看過月球的背面喔！因為月球自轉一圈的時間，剛好等於繞地球一圈的時間，所以它永遠用同一面對著我們。",
      draw: [
        { type: "clear" },
        t(400, 40, "月球永遠同一面朝地球", 28, "blue"),
        ...EARTH,
        { type: "circle", at: POS.new, r: 18, color: "darkgray", fill: "lightgray" },
        { type: "circle", at: POS.first, r: 18, color: "darkgray", fill: "lightgray" },
        { type: "circle", at: POS.full, r: 18, color: "darkgray", fill: "lightgray" },
        { type: "circle", at: POS.last, r: 18, color: "darkgray", fill: "lightgray" },
        { type: "dot", at: [303, 240], r: 6, color: "red" },
        { type: "dot", at: [430, 367], r: 6, color: "red" },
        { type: "dot", at: [557, 240], r: 6, color: "red" },
        { type: "dot", at: [430, 113], r: 6, color: "red" },
        t(620, 470, "紅點＝月球同一個地方\n一直朝向地球", 20, "red"),
        t(200, 470, "自轉週期 ＝ 公轉週期", 22, "black"),
      ],
    },
    {
      say: "等一下，你可能會想：滿月時，月球不是剛好在地球影子的後面嗎？那為什麼沒有被影子擋住？",
      gossip: "欸等等，你是不是在想：滿月的時候，月球不是剛好在地球影子後面嗎？那怎麼沒被影子擋住？",
      draw: [
        { type: "clear" },
        ...SUN,
        { type: "polygon", points: [[430, 214], [720, 228], [720, 252], [430, 266]], color: "gray", fill: "lightgray", width: 1 },
        ...EARTH,
        ...moon(...POS.full, 18, "left"),
        t(690, 300, "地球的影子？", 20, "darkgray"),
        { type: "mark", at: POS.full, r: 30, color: "purple" },
      ],
      ask: {
        q: "滿月時，為什麼月亮通常沒被地球影子擋住？",
        options: ["其實每個月滿月都有被擋到，只是沒發現", "月球軌道斜了約 5°，通常從影子的上方或下方經過", "地球的影子太短，碰不到月球"],
        answer: 1,
        right: "對！我們換個角度，從側面看就清楚了。",
        wrong: "地球影子其實夠長，可以碰到月球。關鍵在月球軌道是「斜的」，我們從側面看。",
      },
    },
    {
      say: "從側面看：月球的軌道比地球的軌道斜了大約 5 度。所以滿月時，月球通常從影子的上方或下方溜過去。只有三個剛好排成一直線，才會被擋住，那就是月食。",
      gossip: "秘密是這樣：從側面看，月球軌道比地球軌道斜了大約 5 度。所以滿月時，月球通常從影子上面或下面溜過去。只有三個剛好排成一直線才會被擋到，那就是月食！",
      draw: [
        { type: "clear" },
        t(400, 50, "從側面看", 30, "blue"),
        { type: "circle", at: [80, 280], r: 45, color: "orange", fill: "yellow" },
        t(80, 350, "太陽", 20, "orange"),
        { type: "polygon", points: [[330, 254], [740, 266], [740, 294], [330, 306]], color: "gray", fill: "lightgray", width: 1 },
        { type: "circle", at: [330, 280], r: 26, color: "blue", fill: "lightblue" },
        t(330, 330, "地球", 18, "blue"),
        t(700, 325, "影子", 18, "darkgray"),
        { type: "line", from: [130, 337], to: [740, 163], color: "purple", width: 2, dash: true },
        t(670, 130, "月球軌道（斜約 5°）", 18, "purple"),
        ...moon(560, 214, 16, "left"),
        { type: "mark", at: [560, 214], r: 26 },
        t(470, 160, "從影子上方經過！", 20, "red"),
        t(130, 400, "（角度有放大，方便看）", 16, "gray", "start"),
        t(400, 460, "所以不是每個月都有月食、日食", 24, "black"),
      ],
    },
    {
      say: "日食是怎麼發生的？太陽、月球、地球剛好排成一直線，月球擋在中間，月球的影子落到地球上，那裡的人就看到日食。所以日食只會發生在朔，也就是新月的時候。",
      gossip: "那日食咧？太陽、月球、地球剛好排成一直線，月球卡在中間，它的影子落到地球上，被影子罩到的人就看到日食啦！所以日食只會在「朔」，也就是新月的時候發生。",
      draw: [
        { type: "clear" },
        t(400, 50, "日食：太陽 — 月球 — 地球", 30, "blue"),
        { type: "circle", at: [90, 280], r: 70, color: "orange", fill: "yellow" },
        t(90, 380, "太陽", 20, "orange"),
        { type: "line", from: [90, 210], to: [400, 266], color: "orange", width: 1, dash: true },
        { type: "line", from: [90, 350], to: [400, 294], color: "orange", width: 1, dash: true },
        { type: "polygon", points: [[404, 267], [404, 293], [592, 280]], color: "darkgray", fill: "darkgray", width: 1 },
        { type: "circle", at: [400, 280], r: 14, color: "darkgray", fill: "darkgray" },
        t(400, 250, "月球", 18, "darkgray"),
        { type: "circle", at: [640, 280], r: 50, color: "blue", fill: "lightblue" },
        t(640, 360, "地球", 20, "blue"),
        { type: "label", at: [592, 280], to: [640, 170], text: "這裡的人看到日食", size: 18, color: "red" },
        t(400, 460, "發生在「朔」（新月，約農曆初一）", 24, "red"),
      ],
    },
    {
      say: "月食則是太陽、地球、月球排成一直線，地球在中間，月球走進地球的影子裡。所以月食只會發生在望，也就是滿月的時候。月食時月亮常常會變成暗紅色。",
      gossip: "月食就換地球卡中間：太陽、地球、月球排成一直線，月球整個走進地球的影子裡！所以月食只會在「望」，也就是滿月的時候。而且月食時月亮常變成暗暗紅紅的，超美！",
      draw: [
        { type: "clear" },
        t(400, 50, "月食：太陽 — 地球 — 月球", 30, "blue"),
        { type: "circle", at: [90, 280], r: 70, color: "orange", fill: "yellow" },
        t(90, 380, "太陽", 20, "orange"),
        { type: "polygon", points: [[405, 231], [405, 329], [760, 280]], color: "darkgray", fill: "lightgray", width: 1 },
        { type: "circle", at: [400, 280], r: 50, color: "blue", fill: "lightblue" },
        t(400, 360, "地球", 20, "blue"),
        { type: "circle", at: [640, 280], r: 15, color: "red", fill: "pink" },
        { type: "label", at: [640, 280], to: [640, 170], text: "月球走進地球影子", size: 18, color: "red" },
        t(400, 460, "發生在「望」（滿月，約農曆十五）", 24, "red"),
      ],
    },
    {
      say: "換個情境考考你。今天是農曆初一，如果剛好發生「食」，會是哪一種？",
      gossip: "換個情境！今天是農曆初一，如果剛好三個排成一直線，會發生什麼？",
      draw: [
        { type: "clear" },
        t(400, 80, "換情境再考一題", 32, "blue"),
        t(400, 200, "今天是農曆初一\n可能看到哪一種「食」？", 28, "black"),
        ...moon(400, 380, 50, "none"),
        t(400, 465, "新月（朔）", 22, "darkgray"),
      ],
      ask: {
        q: "農曆初一，可能發生哪一種食？",
        options: ["日食", "月食", "日食和月食都有可能"],
        answer: 0,
        right: "答對了！初一是朔（新月），月球在太陽和地球中間，只可能發生日食。",
        wrong: "初一是朔，月球跑到太陽和地球中間。這時月球只可能擋住太陽，形成日食。月食要地球在中間，只會發生在十五左右的望。",
      },
    },
    {
      say: "最後是潮汐。月球的引力會拉海水，地球朝向月球的那一側，和背對月球的那一側，海水都會隆起，形成滿潮；另外兩側海水比較低，是乾潮。太陽的引力也有影響，但比月球小。",
      gossip: "最後一個：潮汐！月球的引力會拉海水，地球朝月球那邊，還有背對月球那邊，海水都會鼓起來，叫滿潮；另外兩邊海水比較低，叫乾潮。太陽也會拉，只是力量沒有月球那麼大。",
      draw: [
        { type: "clear" },
        t(400, 50, "潮汐（從北極上空看，海水隆起有放大）", 26, "blue"),
        { type: "ellipse", at: [330, 290], rx: 150, ry: 100, color: "blue", fill: "lightblue" },
        { type: "circle", at: [330, 290], r: 90, color: "green", fill: "lightgreen" },
        t(330, 298, "地球", 22, "green"),
        { type: "circle", at: [700, 290], r: 30, color: "darkgray", fill: "lightgray" },
        t(700, 345, "月球", 20, "darkgray"),
        { type: "arrow", from: [490, 290], to: [660, 290], color: "purple", width: 2, dash: true },
        t(575, 275, "月球引力", 18, "purple"),
        t(530, 230, "滿潮", 22, "red"),
        t(130, 230, "滿潮", 22, "red"),
        t(330, 175, "乾潮", 20, "blue"),
        t(330, 420, "乾潮", 20, "blue"),
        t(400, 480, "地球自轉時，海邊會輪流經過隆起和低處\n所以大部分海邊一天約有兩次滿潮、兩次乾潮", 20, "black"),
      ],
    },
    {
      say: "最後一題。中秋節是農曆八月十五，那天晚上月亮會是什麼樣子？",
      gossip: "最後一題八卦：中秋節，農曆八月十五，烤肉的時候抬頭看，月亮會長怎樣？",
      draw: [
        { type: "clear" },
        t(400, 80, "換情境再考一題", 32, "blue"),
        t(400, 180, "中秋節：農曆八月十五", 30, "black"),
        { type: "ground", from: [120, 440], to: [680, 440] },
        { type: "circle", at: [400, 320], r: 60, color: "darkgray", dash: true },
        t(400, 332, "？", 40, "gray"),
      ],
      ask: {
        q: "中秋節（農曆十五）晚上，月亮通常是？",
        options: ["上弦月", "滿月，而且有時可能遇到月食", "看不到月亮，而且可能有日食"],
        answer: 1,
        right: "完全正確！十五是望，看到滿月；如果剛好排成一直線，還可能遇到月食。",
        wrong: "農曆十五是望，地球在太陽和月球中間，亮面整個朝向我們，所以是滿月。這時如果三個剛好排成一直線，就會發生月食；日食要在初一的朔才會發生。",
      },
    },
    {
      say: "今天的重點整理在白板上了。記住：月相是看到亮面的多少，不是地球的影子；地球影子擋住月球才是月食。",
      gossip: "今天的八卦重點都在白板上啦！最重要一句：月相是看到亮面多少，不是影子；影子擋住月亮那叫月食！",
      draw: [
        { type: "clear" },
        t(400, 55, "今日重點", 34, "blue"),
        t(60, 120, "① 月球永遠一半被照亮；月相＝看到亮面的多少", 21, "red", "start"),
        t(60, 170, "② 新月 初一 → 上弦 初七八 → 滿月 十五 → 下弦 廿二三", 20, "black", "start"),
        t(60, 220, "③ 上弦亮面朝西、下弦亮面朝東；週期約 29.5 天", 21, "black", "start"),
        t(60, 270, "④ 自轉週期＝公轉週期 → 永遠同一面朝地球", 21, "black", "start"),
        t(60, 320, "⑤ 日食：日—月—地，在朔；月食：日—地—月，在望", 21, "red", "start"),
        t(60, 370, "⑥ 月球軌道斜約 5° → 不是每個月都有日月食", 21, "black", "start"),
        t(60, 420, "⑦ 潮汐：主要是月球引力，一天約兩次滿潮、兩次乾潮", 21, "black", "start"),
      ],
    },
  ],
};

window.LESSONS["g9a-c7-s3.learn"] = lesson;
})();
