// =====================================================
// 範例課：月亮為什麼會變形？（第七章 第 4 分頁）
// 這份是「手寫」的課程腳本，格式跟之後 AI 要吐出來的一樣。
// 每一步 = { say: 助教講的話, draw: [畫圖指令], ask: 選擇題（可省略） }
// 教法沿用老師的迷思擂台：先猜 → 畫圖重建 → 撞牆 → 再重建 → 換情境再考
// =====================================================

// 掛在哪一節：九上（3上）第七章 7-3「日地月的相對運動」（月相是這一節的第一部分）
// 這份課程同時放了兩種口氣：say = 老師版、gossip = 八卦版（科學內容一模一樣）
// =====================================================

window.LESSONS = window.LESSONS || {};

(function () {   // 包起來：裡面的小工具（moon、E、POS）不會跟別的課程檔撞名

// 小工具：在 (x,y) 畫一顆月亮，lit = "left" 左半亮、"right" 右半亮、"full" 全亮、"none" 全暗
function moon(x, y, r, lit) {
  const items = [{ type: "circle", at: [x, y], r, color: "darkgray", fill: lit === "full" ? "yellow" : "darkgray", width: 2 }];
  if (lit === "left") items.push({ type: "path", d: `M${x},${y - r} A${r},${r} 0 0 0 ${x},${y + r} Z`, color: "orange", fill: "yellow", width: 1.5 });
  if (lit === "right") items.push({ type: "path", d: `M${x},${y - r} A${r},${r} 0 0 1 ${x},${y + r} Z`, color: "orange", fill: "yellow", width: 1.5 });
  return items;
}

// 版面：太陽在左、地球在 (430,240)、月球軌道半徑 140
// 月球四個位置（從北極上空往下看，逆時針轉）：新月 左、上弦 下、滿月 右、下弦 上
const E = [430, 240];
const POS = { new: [290, 240], first: [430, 380], full: [570, 240], last: [430, 100] };

const lesson = {
  title: "月亮為什麼會變形？",
  chapter: "第七章 浩瀚的宇宙｜7-3 日地月的相對運動（月相）",
  source: "teacher",   // teacher = 有老師教材；ai = AI 自己想的
  sectionId: "g9a-c7-s3",   // 九上第七章第 3 節（id 由 A 組的 content/curriculum.json 決定）
  mode: "learn",            // 這是「學主題」用的課；考前複習會另外請 AI 做
  steps: [
    {
      say: "我們先來猜一猜！月亮有時候圓、有時候彎彎的。你覺得是什麼原因？",
      gossip: "欸欸，你有沒有發現月亮有時候圓、有時候彎彎的？班上超多人以為自己知道原因，你先猜猜看是為什麼？",
      draw: [
        { type: "text", at: [400, 60], text: "月亮為什麼會變形？", size: 36, color: "blue", align: "middle" },
        ...moon(250, 220, 55, "full"),
        ...moon(400, 220, 55, "right"),
        { type: "path", d: "M550,165 A55,55 0 0 1 550,275 A35,55 0 0 0 550,165 Z", color: "orange", fill: "yellow", width: 1.5 },
        { type: "text", at: [400, 340], text: "先猜，猜錯沒關係！", size: 26, color: "gray", align: "middle" },
      ],
      ask: {
        q: "月亮變形的原因是？",
        options: ["地球的影子把月亮遮住了一部分", "月亮自己會發光，亮度會變", "我們看到月球「被太陽照亮那一半」的多少不同"],
        answer: 2,
        right: "答對了！但很多人選第一個喔。我們把圖畫出來，你就知道為什麼不是影子。",
        wrong: "很多人都這樣想！這是最常見的迷思。我們把圖畫出來，看看到底怎麼回事。",
      },
    },
    {
      say: "先畫太陽。太陽在左邊，陽光從左邊一路照過來。",
      gossip: "好，先把太陽擺好。太陽在左邊，陽光就從左邊一路照過來喔。",
      draw: [
        { type: "clear" },
        { type: "circle", at: [70, 240], r: 48, color: "orange", fill: "yellow" },
        { type: "text", at: [70, 310], text: "太陽", size: 24, color: "orange", align: "middle" },
        { type: "arrow", from: [135, 150], to: [215, 150], color: "orange" },
        { type: "arrow", from: [135, 240], to: [215, 240], color: "orange" },
        { type: "arrow", from: [135, 330], to: [215, 330], color: "orange" },
        { type: "text", at: [175, 120], text: "陽光", size: 20, color: "orange", align: "middle" },
      ],
    },
    {
      say: "地球放中間。月球繞著地球轉，從北極上空往下看，是逆時針轉。月相從新月變回新月，大約要 29.5 天。",
      gossip: "地球放中間。跟你說，月球一直繞著地球轉，從北極上空往下看是逆時針。月相從新月變回新月，大約要 29.5 天喔。",
      draw: [
        { type: "circle", at: E, r: 26, color: "blue", fill: "lightblue" },
        { type: "text", at: [430, 240], text: "地球", size: 16, color: "blue", align: "middle" },
        { type: "circle", at: E, r: 140, color: "gray", width: 2, dash: true },
        { type: "arrow", from: [515, 355], to: [545, 322], color: "purple", width: 3 },
        { type: "text", at: [640, 400], text: "逆時針\n月相週期約 29.5 天", size: 18, color: "purple", align: "middle" },
      ],
    },
    {
      say: "重點來了：不管月球走到哪裡，它永遠都是「朝太陽的那一半」被照亮。看，四個位置都是左半邊亮。",
      gossip: "重點八卦來了：不管月球跑到哪裡，它永遠都是「朝太陽的那一半」被照亮。你看，四個位置都是左半邊亮！",
      draw: [
        ...moon(...POS.new, 18, "left"),
        ...moon(...POS.first, 18, "left"),
        ...moon(...POS.full, 18, "left"),
        ...moon(...POS.last, 18, "left"),
        { type: "text", at: [700, 60], text: "永遠有一半是亮的！", size: 22, color: "red", align: "middle" },
      ],
    },
    {
      say: "月球走到地球和太陽中間時，亮的那一半剛好背對我們。我們只看到暗的那一面，所以看不到月亮。這就是新月，農曆初一。",
      gossip: "月球走到地球和太陽中間的時候，亮的那一半剛好背對我們，我們只看到暗的那一面，所以根本看不到月亮。這就是新月，農曆初一。",
      draw: [
        { type: "mark", at: POS.new, r: 30 },
        { type: "line", from: [404, 240], to: [312, 240], color: "green", width: 2, dash: true },
        { type: "text", at: [290, 195], text: "新月", size: 22, color: "red", align: "middle" },
        { type: "text", at: [140, 470], text: "從地球看：", size: 20, color: "black", align: "middle" },
        ...moon(260, 470, 24, "none"),
        { type: "text", at: [260, 520], text: "新月 初一", size: 18, color: "black", align: "middle" },
      ],
    },
    {
      say: "月球逆時針走了四分之一圈，到下面這裡。從地球看過去，亮的一半和暗的一半各看到一點，看起來是右半邊亮。這是上弦月，大約農曆初七、初八。",
      gossip: "月球逆時針走了四分之一圈，跑到下面這裡。從地球看過去，亮的一半和暗的一半各看到一點，看起來是右半邊亮。這叫上弦月，大約農曆初七、初八。",
      draw: [
        { type: "mark", at: POS.first, r: 30 },
        { type: "text", at: [490, 410], text: "上弦", size: 22, color: "red", align: "start" },
        ...moon(380, 470, 24, "right"),
        { type: "text", at: [380, 520], text: "上弦 初七八", size: 18, color: "black", align: "middle" },
      ],
    },
    {
      say: "再走四分之一圈，月球跑到地球後面。亮的那一半整個面向我們，所以看到圓圓的滿月，農曆十五。",
      gossip: "再走四分之一圈，月球跑到地球後面。亮的那一半整個面向我們，所以看到圓圓的滿月，就是農曆十五。",
      draw: [
        { type: "mark", at: POS.full, r: 30 },
        { type: "text", at: [570, 195], text: "滿月", size: 22, color: "red", align: "middle" },
        ...moon(500, 470, 24, "full"),
        { type: "text", at: [500, 520], text: "滿月 十五", size: 18, color: "black", align: "middle" },
      ],
    },
    {
      say: "最後走到上面這裡，換成左半邊亮，這是下弦月，大約農曆廿二、廿三。之後再回到新月，一直循環。",
      gossip: "最後走到上面這裡，換成左半邊亮，這是下弦月，大約農曆廿二、廿三。然後又回到新月，一直循環下去。",
      draw: [
        { type: "mark", at: POS.last, r: 30 },
        { type: "text", at: [490, 75], text: "下弦", size: 22, color: "red", align: "start" },
        ...moon(620, 470, 24, "left"),
        { type: "text", at: [620, 520], text: "下弦 廿二三", size: 18, color: "black", align: "middle" },
      ],
    },
    {
      say: "等一下，你可能會想：滿月的時候，月球不是剛好在地球影子的後面嗎？那為什麼沒有被影子擋住？",
      gossip: "欸等等，你是不是在想：滿月的時候，月球不是剛好在地球影子的後面嗎？那怎麼沒被影子擋住？",
      draw: [
        { type: "polygon", points: [[430, 214], [720, 228], [720, 252], [430, 266]], color: "gray", fill: "lightgray", width: 1 },
        { type: "text", at: [690, 300], text: "地球的影子？", size: 20, color: "darkgray", align: "middle" },
        { type: "mark", at: POS.full, r: 30, color: "purple" },
      ],
      ask: {
        q: "滿月時，為什麼月亮通常沒被地球影子擋住？",
        options: ["其實每個月滿月都有被擋到，只是我們沒發現", "月球的軌道斜了約 5°，通常從影子的上方或下方經過", "地球的影子太短，碰不到月球"],
        answer: 1,
        right: "對！我們換個角度，從側面看就清楚了。",
        wrong: "地球影子其實夠長，可以碰到月球。關鍵在月球軌道是「斜的」，我們從側面看。",
      },
    },
    {
      say: "從側面看：月球的軌道比地球的軌道斜了大約 5°。所以滿月時，月球通常從影子的上方或下方溜過去。只有剛好三個排成一直線，才會被擋住，那就是月食。",
      gossip: "秘密是這樣：從側面看，月球的軌道比地球的軌道斜了大約 5°。所以滿月時，月球通常從影子的上方或下方溜過去。只有三個剛好排成一直線才會被擋住，那就是月食。",
      draw: [
        { type: "clear" },
        { type: "text", at: [400, 50], text: "從側面看", size: 30, color: "blue", align: "middle" },
        { type: "circle", at: [80, 280], r: 45, color: "orange", fill: "yellow" },
        { type: "text", at: [80, 350], text: "太陽", size: 20, color: "orange", align: "middle" },
        { type: "polygon", points: [[330, 254], [740, 266], [740, 294], [330, 306]], color: "gray", fill: "lightgray", width: 1 },
        { type: "circle", at: [330, 280], r: 26, color: "blue", fill: "lightblue" },
        { type: "text", at: [330, 330], text: "地球", size: 18, color: "blue", align: "middle" },
        { type: "text", at: [700, 325], text: "影子", size: 18, color: "darkgray", align: "middle" },
        { type: "line", from: [130, 337], to: [740, 163], color: "purple", width: 2, dash: true },
        { type: "text", at: [670, 130], text: "月球軌道（斜約 5°）", size: 18, color: "purple", align: "middle" },
        ...moon(560, 214, 16, "left"),
        { type: "mark", at: [560, 214], r: 26 },
        { type: "text", at: [470, 160], text: "從影子上方經過！", size: 20, color: "red", align: "middle" },
        { type: "text", at: [130, 400], text: "（角度有放大，方便看）", size: 16, color: "gray", align: "start" },
        { type: "text", at: [400, 450], text: "所以：月相 ≠ 影子\n影子擋住月亮的是「月食」，很少發生", size: 22, color: "black", align: "middle" },
      ],
    },
    {
      say: "最後換個情境考考你。",
      gossip: "好啦，換個情境考考你，看你是不是真的懂了。",
      draw: [
        { type: "clear" },
        { type: "text", at: [400, 80], text: "換情境再考一題", size: 32, color: "blue", align: "middle" },
        { type: "text", at: [400, 200], text: "今天是農曆初八\n你抬頭看月亮……", size: 28, color: "black", align: "middle" },
      ],
      ask: {
        q: "農曆初八的月亮，看起來是哪半邊亮？",
        options: ["右半邊亮（上弦月）", "左半邊亮（下弦月）", "整個都亮（滿月）"],
        answer: 0,
        right: "完全正確！初七、初八是上弦月，右半邊亮。",
        wrong: "再想想：初一新月、十五滿月，初八在中間，是上弦月，右半邊亮。",
      },
    },
    {
      say: "今天的重點整理在白板上了。記住一句話：月相是我們看到月球亮面的多少，不是地球的影子。",
      gossip: "今天的八卦重點都整理在白板上了。記住這一句就好：月相是我們看到月球亮面的多少，不是地球的影子！",
      draw: [
        { type: "clear" },
        { type: "text", at: [400, 60], text: "今日重點", size: 34, color: "blue", align: "middle" },
        { type: "text", at: [90, 140], text: "① 月球永遠有一半被太陽照亮", size: 24, color: "black" },
        { type: "text", at: [90, 195], text: "② 月相 = 我們看到亮面的多少（不是影子！）", size: 24, color: "red" },
        { type: "text", at: [90, 250], text: "③ 月相週期約 29.5 天，月球逆時針繞地球", size: 24, color: "black" },
        ...moon(150, 360, 30, "none"),
        ...moon(310, 360, 30, "right"),
        ...moon(470, 360, 30, "full"),
        ...moon(630, 360, 30, "left"),
        { type: "text", at: [150, 420], text: "新月\n初一", size: 20, color: "black", align: "middle" },
        { type: "text", at: [310, 420], text: "上弦\n初七八", size: 20, color: "black", align: "middle" },
        { type: "text", at: [470, 420], text: "滿月\n十五", size: 20, color: "black", align: "middle" },
        { type: "text", at: [630, 420], text: "下弦\n廿二三", size: 20, color: "black", align: "middle" },
        { type: "arrow", from: [190, 360], to: [270, 360], color: "gray", width: 2 },
        { type: "arrow", from: [350, 360], to: [430, 360], color: "gray", width: 2 },
        { type: "arrow", from: [510, 360], to: [590, 360], color: "gray", width: 2 },
      ],
    },
  ],
};

// 2026-12-04 起：7-3 有完整的預先做好的課（lessons/g9a-c7-s3.learn.js，含月相、日月食、潮汐），
// 這份月相課改成只當「範例課」，用 moon 這個名字找得到，不再佔用 7-3 的位置。
delete lesson.sectionId;
window.LESSONS.moon = lesson;
})();
