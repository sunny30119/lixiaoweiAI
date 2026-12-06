// =====================================================
// 預先做好的課：九上 7-1 宇宙與太陽系（學主題）
// 2026-12-04 由 Claude 依課綱大綱改寫（不含課本原文）
// 教法：迷思擂台（先猜 → 畫圖重建 → 撞牆 → 再重建 → 換情境再考 → 重點整理）
// say = 老師口氣、gossip = 八卦口氣（科學內容一樣）
// =====================================================
window.LESSONS = window.LESSONS || {};

(function () {

const t = (x, y, text, size, color, align) => ({ type: "text", at: [x, y], text, size: size || 22, color: color || "black", align: align || "middle" });

// 一片小星空（裝飾用）
const STARS = [[120, 140], [190, 210], [260, 120], [330, 190], [470, 130], [540, 210], [610, 150], [680, 220], [160, 300], [640, 300]]
  .map(p => ({ type: "dot", at: p, r: 3, color: "orange" }));

const lesson = {
  title: "宇宙與太陽系",
  chapter: "第七章 浩瀚的宇宙｜7-1 宇宙與太陽系",
  source: "teacher",
  sectionId: "g9a-c7-s1",
  mode: "learn",
  steps: [
    {
      say: "先猜猜看！晚上看到一道光劃過天空，大家叫它流星。你覺得流星到底是什麼？",
      gossip: "欸，你有沒有對流星許過願？跟你說，班上超多人以為流星是星星掉下來耶！你覺得呢？",
      draw: [
        { type: "clear" },
        t(400, 60, "宇宙與太陽系", 36, "blue"),
        ...STARS,
        { type: "line", from: [300, 250], to: [480, 340], color: "orange", width: 4 },
        { type: "dot", at: [480, 340], r: 7, color: "orange" },
        t(400, 420, "這道光是什麼？先猜，猜錯沒關係！", 24, "gray"),
      ],
      ask: {
        q: "流星是什麼？",
        options: ["天上的星星掉下來", "飛機的燈光", "太空中的小塵粒衝進大氣層，摩擦燃燒發光"],
        answer: 2,
        right: "答對了！流星跟真正的星星（恆星）一點關係都沒有。",
        wrong: "很多人都這樣想！其實流星是太空中的小塵粒衝進大氣層燒起來，跟恆星無關。",
      },
    },
    {
      say: "要分清楚流星和星星，先認識宇宙裡的東西怎麼分層。從最大的開始：宇宙裡有非常多星系，我們住的星系叫銀河系。",
      gossip: "好，要搞懂流星和星星差在哪，先來認識宇宙的「家族樹」。最大的是宇宙，裡面有超多星系，我們家住的星系叫銀河系。",
      draw: [
        { type: "clear" },
        t(400, 55, "宇宙的層級（由大到小）", 30, "blue"),
        { type: "rect", at: [50, 85], w: 700, h: 440, color: "purple", fill: "lightgray" },
        t(70, 115, "宇宙：有非常多的星系", 22, "purple", "start"),
        { type: "ellipse", at: [680, 130], rx: 40, ry: 14, color: "gray", fill: "white" },
        { type: "ellipse", at: [600, 115], rx: 26, ry: 10, color: "gray", fill: "white" },
        { type: "rect", at: [110, 145], w: 580, h: 360, color: "blue", fill: "lightblue" },
        t(130, 175, "銀河系：我們的星系，有上千億顆恆星", 22, "blue", "start"),
      ],
    },
    {
      say: "銀河系裡面有我們的太陽系，太陽系裡面才有地球。所以順序是：宇宙、星系、銀河系、太陽系、地球，一層比一層小。",
      gossip: "再往裡面看喔：銀河系裡有我們的太陽系，太陽系裡才有地球。順序就是宇宙、星系、銀河系、太陽系、地球，一層包一層！",
      draw: [
        { type: "rect", at: [170, 205], w: 460, h: 280, color: "orange", fill: "lightyellow" },
        t(190, 235, "太陽系：太陽＋八大行星＋衛星……", 22, "orange", "start"),
        { type: "rect", at: [250, 290], w: 300, h: 150, color: "green", fill: "lightgreen" },
        { type: "circle", at: [400, 365], r: 40, color: "blue", fill: "lightblue" },
        t(400, 373, "地球", 22, "blue"),
      ],
    },
    {
      say: "星系是由很多恆星、氣體和塵埃組成的。銀河系像一個扁扁的大盤子，太陽並不在正中間，而是在比較外圍的地方。",
      gossip: "跟你爆個料：星系就是一大群恆星加上氣體和塵埃。銀河系像一個扁扁的大盤子，而且太陽不是住在正中間喔，是住在比較郊區的地方！",
      draw: [
        { type: "clear" },
        t(400, 55, "銀河系（從上面往下看的想像圖）", 28, "blue"),
        { type: "ellipse", at: [400, 290], rx: 280, ry: 150, color: "gray", fill: "lightgray" },
        { type: "curve", points: [[400, 290], [470, 230], [560, 250], [620, 320], [600, 400]], color: "darkgray", width: 3 },
        { type: "curve", points: [[400, 290], [330, 350], [240, 330], [180, 260], [200, 180]], color: "darkgray", width: 3 },
        { type: "circle", at: [400, 290], r: 30, color: "orange", fill: "lightyellow" },
        t(400, 250, "中心", 18, "darkgray"),
        { type: "dot", at: [575, 360], r: 7, color: "red" },
        { type: "label", at: [575, 360], to: [660, 480], text: "太陽系在這裡", size: 20, color: "red" },
        t(150, 490, "星系＝恆星＋氣體＋塵埃", 22, "black", "start"),
      ],
    },
    {
      say: "天文學家量星星有多遠，常用一個單位叫「光年」。名字裡有一個「年」字，那它是不是時間單位呢？",
      gossip: "欸欸，天文學家量星星多遠，會用一個單位叫「光年」。聽起來很像時間對不對？裡面明明有個「年」字！你覺得呢？",
      draw: [
        { type: "clear" },
        t(400, 70, "光年＝？", 40, "blue"),
        { type: "circle", at: [150, 280], r: 40, color: "blue", fill: "lightblue" },
        t(150, 350, "地球", 20, "blue"),
        { type: "dot", at: [650, 280], r: 10, color: "orange" },
        t(650, 330, "某顆恆星", 20, "orange"),
        { type: "arrow", from: [200, 280], to: [630, 280], color: "gray", width: 2, dash: true },
        t(410, 255, "有多遠？", 24, "gray"),
      ],
      ask: {
        q: "「光年」是什麼的單位？",
        options: ["時間", "距離（長度）", "亮度"],
        answer: 1,
        right: "對！光年雖然有「年」字，但它量的是距離。",
        wrong: "這是最常見的陷阱！光年量的是「距離」：光走一整年能走多遠。",
      },
    },
    {
      say: "光年是光在真空中走一年的距離。光跑得超級快，一年可以走大約 9.46 乘以 10 的 12 次方公里，所以光年是用來量很遠很遠的距離。",
      gossip: "真相公開：光年就是「光跑一整年的距離」。光超快的，一年能跑大約 9.46 乘以 10 的 12 次方公里，所以拿來量宇宙這種超遠的距離剛剛好！",
      speak: "光年是光在真空中走一年的距離。光跑得超級快，一年可以走大約 9.46 乘以 10 的 12 次方公里，所以光年是用來量很遠很遠的距離。",
      draw: [
        { type: "arrow", from: [200, 400], to: [630, 400], color: "red", width: 4 },
        t(415, 385, "光跑 1 年", 22, "red"),
        { type: "rect", at: [150, 440], w: 500, h: 60, color: "red", fill: "lightyellow" },
        t(400, 480, "1 光年 ≈ 9.46×10¹² 公里（是距離！）", 24, "red"),
      ],
    },
    {
      say: "所以，北極星離我們大約 400 多光年。意思是：你今天看到的北極星光，是它 400 多年前發出來的，走了好久才到你眼睛。",
      gossip: "超酷的八卦：北極星離我們大約 400 多光年。也就是說，你今天看到的北極星光，是它 400 多年前就發出來的，一路走到現在才進到你眼睛！",
      draw: [
        { type: "clear" },
        t(400, 60, "看星星＝看過去的光", 30, "blue"),
        { type: "dot", at: [620, 170], r: 12, color: "orange" },
        t(620, 140, "北極星", 22, "orange"),
        { type: "circle", at: [170, 380], r: 40, color: "blue", fill: "lightblue" },
        t(170, 450, "地球的你", 20, "blue"),
        { type: "arrow", from: [605, 182], to: [205, 360], color: "orange", width: 3, dash: true },
        t(470, 300, "這道光走了\n約 400 多年", 22, "orange"),
      ],
    },
    {
      say: "接下來看誰會自己發光。能自己發光發熱的叫恆星，像太陽。行星和衛星自己不會發光，我們看到它們亮，是因為反射太陽光。",
      gossip: "下一個重點：誰會自己發光？會自己發光發熱的叫恆星，太陽就是。行星和衛星都不會自己發光，它們亮亮的，其實是在反射太陽光，算是「借光」啦！",
      draw: [
        { type: "clear" },
        t(400, 55, "誰會自己發光？", 30, "blue"),
        { type: "circle", at: [130, 280], r: 70, color: "orange", fill: "yellow" },
        t(130, 380, "太陽（恆星）\n自己發光", 22, "orange"),
        { type: "arrow", from: [210, 260], to: [430, 230], color: "orange", width: 3 },
        { type: "circle", at: [470, 220], r: 30, color: "blue", fill: "lightblue" },
        t(470, 290, "地球（行星）", 20, "blue"),
        { type: "arrow", from: [210, 320], to: [600, 340], color: "orange", width: 3 },
        { type: "circle", at: [630, 345], r: 18, color: "darkgray", fill: "lightgray" },
        t(630, 395, "月球（衛星）", 20, "darkgray"),
        { type: "arrow", from: [612, 340], to: [520, 300], color: "orange", width: 2, dash: true },
        t(400, 470, "行星、衛星：不發光，是反射太陽光", 24, "red"),
      ],
      ask: {
        q: "下面哪一個「自己會發光」？",
        options: ["月球", "金星", "太陽"],
        answer: 2,
        right: "沒錯！太陽是恆星。月球和金星看起來很亮，但都是反射太陽光。",
        wrong: "月球是衛星、金星是行星，它們亮是因為反射太陽光。只有恆星（像太陽）會自己發光。",
      },
    },
    {
      say: "現在來看太陽系。太陽在中間，八大行星由近到遠是：水、金、地、火、木、土、天、海。",
      gossip: "來認識太陽系的八位成員！離太陽由近到遠：水、金、地、火、木、土、天、海。念快一點，水金地火木土天海，超順口吧！",
      draw: [
        { type: "clear" },
        t(400, 55, "太陽系的八大行星", 30, "blue"),
        { type: "path", d: "M20,190 A110,110 0 0 1 20,410 Z", color: "orange", fill: "yellow", width: 2 },
        t(55, 305, "太陽", 22, "orange"),
        { type: "circle", at: [160, 300], r: 6, color: "darkgray", fill: "gray" },
        { type: "circle", at: [200, 300], r: 10, color: "orange", fill: "lightyellow" },
        { type: "circle", at: [245, 300], r: 10, color: "blue", fill: "lightblue" },
        { type: "circle", at: [285, 300], r: 7, color: "red", fill: "pink" },
        { type: "circle", at: [380, 300], r: 36, color: "orange", fill: "lightyellow" },
        { type: "circle", at: [490, 300], r: 30, color: "orange", fill: "lightyellow" },
        { type: "ellipse", at: [490, 300], rx: 50, ry: 10, color: "darkgray" },
        { type: "circle", at: [590, 300], r: 20, color: "blue", fill: "lightblue" },
        { type: "circle", at: [680, 300], r: 19, color: "blue", fill: "lightblue" },
        t(160, 360, "水", 20), t(200, 360, "金", 20), t(245, 360, "地", 20), t(285, 360, "火", 20),
        t(380, 360, "木", 20), t(490, 360, "土", 20), t(590, 360, "天", 20), t(680, 360, "海", 20),
        t(400, 120, "（大小、距離都沒照比例，只是示意）", 18, "gray"),
      ],
    },
    {
      say: "八大行星可以分兩組。水金地火叫類地行星：體積小、由岩石組成、密度大。木土天海叫類木行星：體積大、主要是氣體和冰、密度小。",
      gossip: "八位成員還分成兩個小團體喔！水金地火是「類地行星」：小小的、岩石做的、密度大。木土天海是「類木行星」：超大隻、主要是氣體和冰、密度小。",
      draw: [
        { type: "line", from: [330, 270], to: [330, 400], color: "red", width: 2, dash: true },
        { type: "brace", from: [145, 385], to: [300, 385], text: "類地行星", color: "red" },
        { type: "brace", from: [350, 385], to: [705, 385], text: "類木行星", color: "blue" },
        t(220, 470, "小、岩石、密度大", 20, "red"),
        t(530, 470, "大、氣體和冰、密度小", 20, "blue"),
      ],
    },
    {
      say: "八大行星大致在同一個平面上，用同一個方向繞太陽公轉，從北方上空往下看是逆時針。地球到太陽的平均距離，叫做 1 天文單位，大約 1.5 億公里。",
      gossip: "還有喔，八大行星差不多都在同一個平面上，大家往同一個方向繞太陽轉，從北方上空看是逆時針。地球到太陽的平均距離叫「1 天文單位」，大約 1.5 億公里！",
      draw: [
        { type: "clear" },
        t(400, 55, "從北方上空往下看", 28, "blue"),
        { type: "circle", at: [400, 290], r: 34, color: "orange", fill: "yellow" },
        { type: "circle", at: [400, 290], r: 90, color: "gray", dash: true },
        { type: "circle", at: [400, 290], r: 150, color: "gray", dash: true },
        { type: "circle", at: [400, 290], r: 195, color: "gray", dash: true },
        { type: "circle", at: [490, 290], r: 10, color: "blue", fill: "lightblue" },
        t(510, 275, "地球", 18, "blue", "start"),
        { type: "arrowArc", at: [400, 290], r: 215, from: 20, to: 70, color: "purple" },
        t(640, 110, "逆時針公轉", 22, "purple"),
        { type: "line", from: [400, 290], to: [478, 290], color: "red", width: 3 },
        t(458, 318, "1 AU", 20, "red"),
        t(400, 528, "1 天文單位（AU）＝地球到太陽的平均距離 ≈ 1.5 億公里", 20, "red"),
      ],
    },
    {
      say: "換個情境考考你。小明說：土星比地球大好多，所以土星的密度一定也比地球大。你同意嗎？",
      gossip: "好，換個情境！小明很有自信地說：「土星比地球大那麼多，密度一定也比較大啦！」你覺得他說的對嗎？",
      draw: [
        { type: "clear" },
        t(400, 70, "換情境再考一題", 32, "blue"),
        { type: "circle", at: [250, 280], r: 25, color: "blue", fill: "lightblue" },
        t(250, 340, "地球", 20, "blue"),
        { type: "circle", at: [520, 280], r: 90, color: "orange", fill: "lightyellow" },
        { type: "ellipse", at: [520, 280], rx: 150, ry: 28, color: "darkgray" },
        t(520, 410, "土星", 20, "orange"),
        t(400, 480, "體積大 ＝ 密度大？", 26, "red"),
      ],
      ask: {
        q: "土星和地球比，密度如何？",
        options: ["土星密度比較大，因為它比較大", "土星密度比較小，因為類木行星主要是氣體和冰", "兩個一樣"],
        answer: 1,
        right: "完全正確！土星的密度甚至比水還小。大，不代表密度大喔。",
        wrong: "體積大不等於密度大。土星是類木行星，主要由氣體和冰組成，密度比地球小很多，甚至比水還小。",
      },
    },
    {
      say: "再一題。新聞說：天文學家看到一顆離我們 100 光年的恆星。這代表什麼？",
      gossip: "最後一題八卦新聞：天文學家發現一顆離我們 100 光年的恆星！這句話到底在說什麼？",
      draw: [
        { type: "clear" },
        t(400, 80, "換情境再考一題", 32, "blue"),
        t(400, 220, "某顆恆星\n距離我們 100 光年", 30, "black"),
      ],
      ask: {
        q: "「這顆恆星離我們 100 光年」代表什麼？",
        options: ["我們現在看到的，是它大約 100 年前發出的光", "要再等 100 年才看得到它", "它是 100 年前才誕生的"],
        answer: 0,
        right: "對！光年是距離。光要走 100 年才到，所以我們看到的是它 100 年前的樣子。",
        wrong: "光年是距離，不是時間。這顆星的光要走 100 年才到地球，所以我們現在看到的是它大約 100 年前發出的光。",
      },
    },
    {
      say: "今天的重點整理在白板上了。記住：光年是距離，流星不是星星，只有恆星會自己發光。",
      gossip: "今天的八卦重點都在白板上啦！最重要三句：光年是距離、流星不是星星、只有恆星會自己發光。記起來喔！",
      draw: [
        { type: "clear" },
        t(400, 60, "今日重點", 34, "blue"),
        t(70, 130, "① 宇宙 ＞ 星系（銀河系）＞ 太陽系 ＞ 地球", 22, "black", "start"),
        t(70, 185, "② 光年是「距離」：光走一年的距離", 22, "red", "start"),
        t(70, 240, "③ 恆星自己發光；行星、衛星反射太陽光", 22, "black", "start"),
        t(70, 295, "④ 流星＝小塵粒衝進大氣燃燒，不是星星", 22, "red", "start"),
        t(70, 350, "⑤ 類地：水金地火（小、岩石、密度大）", 22, "black", "start"),
        t(118, 405, "類木：木土天海（大、氣體和冰、密度小）", 22, "black", "start"),
        t(70, 460, "⑥ 1 AU＝地球到太陽平均距離 ≈ 1.5 億公里", 22, "black", "start"),
      ],
    },
  ],
};

window.LESSONS["g9a-c7-s1.learn"] = lesson;
})();
