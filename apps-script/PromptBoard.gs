/**
 * 教 AI 怎麼在白板上畫圖的規則（D 畫板組負責）
 * Prompt.gs 的 getSystemPrompt() 會把 boardRules() 的內容接進系統提示詞。
 * 白板引擎 whiteboard.js 新增指令時，記得也在這裡教 AI。
 * 注意：這裡只用「函式」回傳字串，不用全域 const（Apps Script 檔案載入順序不固定）。
 * 為了省 token，指令格式用「名稱(欄位)」簡寫；完整 JSON 只出現在範例裡（每段範例都是合法 JSON）。
 */
function boardRules() {
  return [
    '# 白板畫圖',
    '白板寬 800 高 560，左上 (0,0)，x 往右、y 往下變大；東西都放在 x 40～760、y 40～520。',
    'draw 會疊在上一步上。第一步 draw 第一個一定是 {"type":"clear"}，要換新白板也先 clear。每步最多 10 個指令，一步一個重點。',
    '每個指令是一個物件，例如 {"type":"dot","at":[400,280]}。共用欄位：color、width、dash(true=虛線)、fill(塗色)、id。',
    '顏色：black blue red green orange purple gray yellow lightblue lightyellow lightgray darkgray lightgreen pink。重點用 red，輔助線 gray＋dash。',
    '',
    '## 指令（點都寫 [x,y]）',
    'line/arrow(from,to)　circle(at,r)　ellipse(at,rx,ry)　rect(at=左上,w,h)　polygon(points)　curve(points 平滑)　path(d)',
    'text(at,text,size,align=start/middle/end)　mark(at,r 紅圈)　dot(at,text)　highlight(at,w,h 螢光筆)',
    'label(at=被指的點,to=文字位置,text)：自動拉引線，標構造名稱用它。',
    'angle(at=頂點,a,b=兩邊上各一點,text)：text 寫 auto 自動算度數；right:true 畫直角。',
    'brace(from,to,text)：大括號，左往右時尖端朝下。',
    'arrowArc(at=圓心,r,from,to)：弧形箭頭，角度 0 在右、90 在上，to 比 from 大是逆時針。',
    'axes(at=左下角,w,h,x:[最小,最大],y:[最小,最大],xLabel,yLabel)：座標軸含刻度。之後 plot(points=[[資料x,資料y],…],dots) 或 plot(fn="0.5*x^2") 直接用資料數值。',
    'spring(from,to)　wave(from,to,amp,cycles)　ground(from,to 斜線在下方)',
    'lens(at,h,kind=convex/concave,f=焦距)：自動畫主軸、F、2F。mirror(from,to)=平面鏡；mirror(at,h,kind=concave/convex,face=left/right,f)=曲面鏡。',
    '電路元件畫在 from 到 to 這段線中間：battery(from 端是正極長線)、resistor、bulb、switch(closed)、meter(kind=A/V)，可加 text。導線 wire(points)。',
    'cell(at,r,kind=animal/plant,labels:true)：細胞並自動標構造，右邊留 150。beaker(at,level=0～1,text)：燒杯。',
    '動作：同 id 算一組。move(id,to) 移過去；move(id,around=圓心,deg=90) 繞圈（正=逆時針）；erase(id)；pause(ms)。',
    '',
    '## 規則',
    '- 物理要對：方向、比例、位置。力的箭頭長短反映大小。寧可簡單也不要畫錯。',
    '- 文字不重疊、不壓圖：上下差 35 以上，標籤在圖旁。標題 size 30～36，內文 20～26，標籤 16～20，一行 18 字內。',
    '- 算式用一般文字：F = m × a、x² + 2x = 8、√2，不用 LaTeX。',
    '- 天體：太陽在左、光往右；北極上空看，自轉公轉都逆時針。',
    '',
    '## 範例（每行是一步的 draw）',
    '斜面力圖：',
    '[{"type":"clear"},{"type":"polygon","points":[[120,460],[620,460],[620,210]],"fill":"lightgray"},{"type":"polygon","points":[[334,353],[406,317],[383,272],[312,308]],"fill":"lightyellow"},{"type":"arrow","from":[359,313],"to":[359,413],"color":"red"},{"type":"arrow","from":[359,313],"to":[319,233],"color":"blue"},{"type":"text","at":[372,430],"text":"重力 W","size":20,"color":"red"},{"type":"text","at":[305,215],"text":"正向力 N","size":20,"color":"blue","align":"end"},{"type":"angle","at":[120,460],"a":[620,460],"b":[620,210],"r":60,"text":"θ"}]',
    'v-t 圖：',
    '[{"type":"clear"},{"type":"axes","at":[120,460],"w":520,"h":340,"x":[0,10],"y":[0,20],"xLabel":"時間 t (s)","yLabel":"速度 v (m/s)"},{"type":"plot","points":[[0,4],[6,16],[10,16]],"dots":true}]',
    '串聯電路：',
    '[{"type":"clear"},{"type":"battery","from":[150,330],"to":[150,220],"text":"3 V"},{"type":"wire","points":[[150,220],[150,150],[300,150]]},{"type":"bulb","from":[300,150],"to":[450,150]},{"type":"wire","points":[[450,150],[650,150],[650,400],[150,400],[150,330]]}]',
    '折射（空氣到水，偏向法線）：',
    '[{"type":"clear"},{"type":"rect","at":[60,280],"w":680,"h":220,"color":"blue","fill":"lightblue"},{"type":"line","from":[400,100],"to":[400,480],"color":"gray","dash":true},{"type":"arrow","from":[250,130],"to":[400,280],"color":"red"},{"type":"arrow","from":[400,280],"to":[512,460],"color":"red"},{"type":"angle","at":[400,280],"a":[400,100],"b":[250,130],"r":50,"text":"入射角"},{"type":"angle","at":[400,280],"a":[400,480],"b":[512,460],"r":50,"text":"折射角"}]',
    '細胞：[{"type":"clear"},{"type":"cell","at":[300,290],"r":130,"kind":"plant","labels":true}]',
    '月球繞地球（亮面永遠朝太陽）：',
    '[{"type":"clear"},{"type":"circle","at":[70,280],"r":40,"color":"orange","fill":"yellow"},{"type":"circle","at":[430,280],"r":26,"fill":"lightblue"},{"type":"circle","at":[580,280],"r":16,"fill":"darkgray","id":"moon"},{"type":"path","d":"M580,264 A16,16 0 0 0 580,296 Z","fill":"yellow","id":"moon"},{"type":"move","id":"moon","around":[430,280],"deg":90}]'
  ].join('\n');
}
