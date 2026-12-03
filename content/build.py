# -*- coding: utf-8 -*-
"""
把 content/src/*.txt（老師看得懂的純文字格式）轉成
  content/curriculum.json  （原始資料）
  content/curriculum.js    （給網頁用：window.CURRICULUM = {...};）

用法：在 content 資料夾外或內都可以執行
    python3 content/build.py
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src")
VERSION = "2026-11-30"

# 年級順序固定（七下、八上、八下、九上、九下）
GRADE_ORDER = ["g7b", "g8a", "g8b", "g9a", "g9b"]

# 每一行開頭的代號 → 欄位名稱
SIMPLE = {"G": "goals", "C": "concepts", "D": "drawings", "F": "formulas",
          "L": "life", "A": "activities"}


def split_bar(text, n, where):
    """用「 | 」切開欄位，數量不對就報錯（告訴你是哪一行）"""
    parts = [p.strip() for p in text.split("|")]
    if len(parts) != n:
        sys.exit(f"格式錯誤（應有 {n} 欄，用 | 分隔）：{where}")
    return parts


def new_section(chapter, no, title):
    """建立一個空的「節」"""
    idx = len(chapter["sections"]) + 1
    return {
        "id": f"{chapter['id']}-s{idx}", "no": no, "title": title,
        "goals": [], "concepts": [], "misconceptions": [], "drawings": [],
        "formulas": [], "terms": [], "life": [], "activities": [],
    }


def parse_file(path):
    """讀一個年級的原始檔，回傳 grade 物件"""
    grade, chapter, section = None, None, None
    with open(path, encoding="utf-8") as f:
        for lineno, raw in enumerate(f, 1):
            line = raw.strip()
            where = f"{os.path.basename(path)} 第 {lineno} 行"
            if not line or line.startswith("#"):
                continue  # 空行和 # 開頭的註解跳過
            if line.startswith("@grade"):
                gid, name, book = split_bar(line[6:], 3, where)
                grade = {"id": gid, "name": name, "book": book, "chapters": []}
            elif line.startswith("@chapter"):
                no, title, subject = split_bar(line[8:], 3, where)
                cross = (no == "x")
                chapter = {
                    "id": f"{grade['id']}-c{no}",
                    # 跨科單元沒有章號，用 0 表示，另外標 cross: true
                    "no": 0 if cross else int(no),
                    "title": title, "subject": subject, "sections": [],
                }
                if cross:
                    chapter["cross"] = True
                grade["chapters"].append(chapter)
            elif line.startswith("@section"):
                no, title = split_bar(line[8:], 2, where)
                section = new_section(chapter, no, title)
                chapter["sections"].append(section)
            else:
                m = re.match(r"^([GCMDFTLA])\s+(.*)$", line)
                if not m or section is None:
                    sys.exit(f"看不懂這一行：{where}：{line}")
                key, text = m.group(1), m.group(2).strip()
                if key in SIMPLE:
                    section[SIMPLE[key]].append(text)
                elif key == "M":
                    w, r, y = split_bar(text, 3, where)
                    section["misconceptions"].append({"wrong": w, "right": r, "why": y})
                elif key == "T":
                    t, mean = split_bar(text, 2, where)
                    section["terms"].append({"term": t, "meaning": mean})
    return grade


def main():
    grades = {}
    for fn in sorted(os.listdir(SRC)):
        if fn.endswith(".txt"):
            g = parse_file(os.path.join(SRC, fn))
            grades[g["id"]] = g
    data = {"version": VERSION,
            "grades": [grades[g] for g in GRADE_ORDER if g in grades]}
    js = json.dumps(data, ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, "curriculum.json"), "w", encoding="utf-8") as f:
        f.write(js + "\n")
    with open(os.path.join(HERE, "curriculum.js"), "w", encoding="utf-8") as f:
        f.write("// 自動產生，請勿手改：改 content/src/*.txt 後執行 python3 content/build.py\n")
        f.write("window.CURRICULUM = " + js + ";\n")
    n_ch = sum(len(g["chapters"]) for g in data["grades"])
    n_sec = sum(len(c["sections"]) for g in data["grades"] for c in g["chapters"])
    print(f"完成：{len(data['grades'])} 個年級、{n_ch} 章、{n_sec} 節")


if __name__ == "__main__":
    main()
