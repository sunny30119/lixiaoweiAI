// =====================================================
// 手寫課程目錄：哪些節已經有「預先做好的課」
// 這裡只列名字，真正的課程檔要等學生點到那一節才載入（網頁才不會變慢）。
// 檔名規則：lessons/<節的 id>.<模式>.js，例如 lessons/g9a-c7-s1.learn.js
// 模式：learn = 學主題、review = 考前複習
// 新增課程時：把檔案放進 lessons/，再在下面加一行。
// =====================================================
window.LESSON_FILES = {
  "g9a-c7-s1": ["learn", "review"],   // 7-1 宇宙與太陽系
  "g9a-c7-s2": ["learn", "review"],   // 7-2 晝夜與四季
  "g9a-c7-s3": ["learn", "review"],   // 7-3 日地月的相對運動
  "g9a-c3-s1": ["learn", "review"],   // 3-1 功與功率
  "g9a-c3-s2": ["learn", "review"],   // 3-2 動能與位能
  "g9a-c3-s3": ["learn", "review"],   // 3-3 能量守恆定律與能源
  "g9a-c3-s4": ["learn", "review"],   // 3-4 簡單機械
  "g9a-c4-s1": ["learn", "review"],   // 4-1 電荷與靜電現象
  "g9a-c4-s2": ["learn", "review"],   // 4-2 電流
  "g9a-c4-s3": ["learn", "review"],   // 4-3 電壓
  "g9a-c4-s4": ["learn", "review"],   // 4-4 歐姆定律與電阻
  "g9b-c1-s1": ["learn", "review"],   // 九下 1-1 電流的熱效應
  "g9b-c1-s2": ["learn", "review"],   // 九下 1-2 生活用電
  "g9b-c1-s3": ["learn", "review"],   // 九下 1-3 電池
  "g9b-c1-s4": ["learn", "review"],   // 九下 1-4 電流的化學效應
  "g9b-c2-s1": ["learn", "review"],   // 九下 2-1 磁鐵與磁場
  "g9b-c2-s2": ["learn", "review"],   // 九下 2-2 電流的磁效應
  "g9b-c2-s3": ["learn", "review"],   // 九下 2-3 電流與磁場的交互作用
  "g9b-c2-s4": ["learn", "review"],   // 九下 2-4 電磁感應
  "g9b-c3-s1": ["learn", "review"],   // 九下 3-1 地球的大氣
  "g9b-c3-s2": ["learn", "review"],   // 九下 3-2 天氣現象
  "g9b-c3-s3": ["learn", "review"],   // 九下 3-3 氣團與鋒面
  "g9b-c3-s4": ["learn", "review"],   // 九下 3-4 臺灣的災變天氣
  "g9b-c4-s1": ["learn", "review"],   // 九下 4-1 海洋與大氣的互動
  "g9b-c4-s2": ["learn", "review"],   // 九下 4-2 全球變遷
  "g9b-c4-s3": ["learn", "review"],   // 九下 4-3 人與自然的互動
};
