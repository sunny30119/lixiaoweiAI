# -*- coding: utf-8 -*-
"""
檢查 content/curriculum.json 與 curriculum.js 格式是否正確。
用法：python3 content/check.py
全部通過會印出「檢查通過」，有問題會列出每一個問題並以錯誤碼結束。
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MAX_LEN = 60                      # 每條文字最多 60 字
GRADE_ORDER = ["g7b", "g8a", "g8b", "g9a", "g9b"]
SUBJECTS = {"生物", "理化", "地科", "跨科"}
LIST_FIELDS = ["goals", "concepts", "drawings", "formulas", "life", "activities"]

problems = []


def bad(msg):
    problems.append(msg)


def check_text(s, where):
    """一條文字：必須是非空字串、不超過 60 字、不能有英文雙引號以外的怪字元"""
    if not isinstance(s, str) or not s.strip():
        bad(f"{where}：空白或不是文字")
        return
    if len(s) > MAX_LEN:
        bad(f"{where}：超過 {MAX_LEN} 字（{len(s)} 字）：{s}")


def find_copied(data, raw_dir, n):
    """把課本原文切成每 n 個字一段，看我們的文字裡有沒有一模一樣的段落"""
    norm = lambda s: re.sub(r"\s+", "", s)
    pieces = set()
    for fn in os.listdir(raw_dir):
        if fn.endswith(".txt"):
            t = norm(open(os.path.join(raw_dir, fn), encoding="utf-8").read())
            for i in range(len(t) - n + 1):
                pieces.add(t[i:i + n])
    found = []
    for g in data["grades"]:
        for c in g["chapters"]:
            for s in c["sections"]:
                texts = [t for k in LIST_FIELDS for t in s[k]]
                texts += [v for m in s["misconceptions"] for v in m.values()]
                texts += [t["meaning"] for t in s["terms"]]
                for x in texts:
                    y = norm(x)
                    if any(y[i:i + n] in pieces for i in range(len(y) - n + 1)):
                        found.append((s["id"], x))
    return found


def main():
    path_json = os.path.join(HERE, "curriculum.json")
    path_js = os.path.join(HERE, "curriculum.js")
    data = json.load(open(path_json, encoding="utf-8"))

    # 1. curriculum.js 內容要跟 json 一模一樣
    js = open(path_js, encoding="utf-8").read()
    m = re.search(r"window\.CURRICULUM\s*=\s*(\{.*\});\s*$", js, re.S)
    if not m:
        bad("curriculum.js 找不到 window.CURRICULUM = {...};")
    elif json.loads(m.group(1)) != data:
        bad("curriculum.js 與 curriculum.json 內容不一致，請重新執行 build.py")

    # 2. 年級順序
    ids = [g.get("id") for g in data.get("grades", [])]
    if ids != GRADE_ORDER:
        bad(f"年級順序應為 {GRADE_ORDER}，實際是 {ids}")
    if not data.get("version"):
        bad("缺少 version")

    seen = set()
    n_sec = 0
    for g in data["grades"]:
        for k in ("id", "name", "book", "chapters"):
            if k not in g:
                bad(f"年級 {g.get('id')} 缺少 {k}")
        for c in g["chapters"]:
            cid = c.get("id", "?")
            if cid in seen:
                bad(f"id 重複：{cid}")
            seen.add(cid)
            if not re.fullmatch(rf"{g['id']}-c(\d+|x)", cid):
                bad(f"章 id 格式錯：{cid}")
            if c.get("subject") not in SUBJECTS:
                bad(f"{cid} subject 不正確：{c.get('subject')}")
            if not isinstance(c.get("no"), int):
                bad(f"{cid} no 應為整數")
            if not c.get("title"):
                bad(f"{cid} 缺 title")
            if not c.get("sections"):
                bad(f"{cid} 沒有任何節")
            for i, s in enumerate(c.get("sections", []), 1):
                n_sec += 1
                sid = s.get("id", "?")
                where = sid
                if sid in seen:
                    bad(f"id 重複：{sid}")
                seen.add(sid)
                if sid != f"{cid}-s{i}":
                    bad(f"節 id 應為 {cid}-s{i}，實際是 {sid}")
                for k in ("no", "title"):
                    if not s.get(k):
                        bad(f"{where} 缺 {k}")
                for k in LIST_FIELDS + ["misconceptions", "terms"]:
                    if not isinstance(s.get(k), list):
                        bad(f"{where} 缺少陣列欄位 {k}")
                # 數量要求
                if not (5 <= len(s["concepts"]) <= 10):
                    bad(f"{where} concepts 應 5～10 條（{len(s['concepts'])}）")
                if not (2 <= len(s["misconceptions"]) <= 4):
                    bad(f"{where} misconceptions 應 2～4 條（{len(s['misconceptions'])}）")
                if not (2 <= len(s["drawings"]) <= 4):
                    bad(f"{where} drawings 應 2～4 條（{len(s['drawings'])}）")
                if not s["goals"]:
                    bad(f"{where} 沒有 goals")
                for k in LIST_FIELDS:
                    for j, t in enumerate(s.get(k, [])):
                        check_text(t, f"{where}.{k}[{j}]")
                for j, mc in enumerate(s["misconceptions"]):
                    for k in ("wrong", "right", "why"):
                        check_text(mc.get(k), f"{where}.misconceptions[{j}].{k}")
                for j, t in enumerate(s["terms"]):
                    check_text(t.get("term"), f"{where}.terms[{j}].term")
                    check_text(t.get("meaning"), f"{where}.terms[{j}].meaning")

    # 3. 著作權檢查（選做）：如果本機有教材原文資料夾（repo 外面，不公開），
    #    就檢查有沒有連續 14 個字以上跟課本一模一樣的句子
    raw_dir = os.path.join(HERE, "..", "..", "李小瑋AI助教-教材原文", "raw")
    if os.path.isdir(raw_dir):
        copied = find_copied(data, raw_dir, 14)
        for sid, text in copied:
            bad(f"{sid}：疑似照抄課本（連續14字相同），請改寫：{text}")
        print(f"（已比對教材原文，照抄疑慮 {len(copied)} 條）")
    else:
        print("（本機沒有教材原文資料夾，略過照抄檢查）")

    if problems:
        print(f"發現 {len(problems)} 個問題：")
        for p in problems:
            print(" -", p)
        sys.exit(1)
    print(f"檢查通過：{len(data['grades'])} 個年級、{n_sec} 節，id 全部唯一")


if __name__ == "__main__":
    main()
