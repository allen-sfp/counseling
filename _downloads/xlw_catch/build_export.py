# -*- coding: utf-8 -*-
"""把 raw/*.json 合并为结构化题库 JSON + 可读 Markdown 清单
兼容两种接口结构:
  A) 统一选项: tm=[题干...], xx=[选项...]
  B) 每题独立选项: tm=[题干...], xx=[[该题选项...], ...]；部分 tm 全空(题干隐含在选项语义)
"""
import json
import os
from collections import OrderedDict
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(HERE, "raw")
OUT_DIR = os.path.join(r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24", "第三方小程序量表导出_" + date.today().strftime("%Y%m%d"))
os.makedirs(OUT_DIR, exist_ok=True)

with open(os.path.join(HERE, "catalog_result.json"), "r", encoding="utf-8") as f:
    catalog = json.load(f)


def is_nested(xx):
    return isinstance(xx, list) and len(xx) > 0 and isinstance(xx[0], list)


scales = []
total_q = 0
special_count = 0
for item in catalog["items"]:
    code = item["code"]
    raw_path = os.path.join(RAW_DIR, f"{code}.json")
    with open(raw_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    tm = data.get("tm", [])
    xx = data.get("xx", [])

    nested = is_nested(xx)
    count = len(tm) if isinstance(tm, list) else 0
    total_q += count
    if nested:
        special_count += 1

    shared_options = []
    questions = []
    for i in range(count):
        text = str(tm[i]).strip() if i < len(tm) else ""
        if nested:
            opts = [str(o).strip() for o in xx[i] if str(o).strip()] if i < len(xx) else []
        else:
            opts = []  # 统一选项另存
        questions.append({"no": i + 1, "text": text, "options": opts})
    if not nested and isinstance(xx, list):
        shared_options = [str(o).strip() for o in xx if str(o).strip()]

    scales.append({
        "code": code,
        "name": item["name"],
        "category": item["category"],
        "questionCount": count,
        "optionMode": "per_question" if nested else "shared",
        "sharedOptions": shared_options,
        "questions": questions,
        "scoringMark": data.get("ms", ""),
        "sourceUrl": f"https://xlw9.cn/qqxcx/Assets/xcx/xl/tm.php?id=odtRL5KtcL3xzIwbkAMaoEFJJxxE&lj={code}&xcx=xl",
    })

export = {
    "title": "第三方小程序「心理测试题测评」量表题库（抓包导出）",
    "notice": "仅限研究/参考。题目版权归原权利方所有，禁止直接商用搬运到拾光心理。接口仅返回题干+选项，无维度/计分规则/常模/结果解释。",
    "source": {
        "listUrl": "https://xlw9.cn/qqxcx/Assets/xcx/xl/list.php?lj=jl5&xcx=xl",
        "questionUrlTemplate": "https://xlw9.cn/qqxcx/Assets/xcx/xl/tm.php?id=<id>&lj=<code>&xcx=xl",
        "capturedAt": date.today().isoformat(),
        "structureNote": "optionMode=shared 表示全卷共用一组选项；optionMode=per_question 表示每题各有选项(题干可能为空，语义在选项中)。",
    },
    "stats": {
        "categories": len({s["category"] for s in scales}),
        "scaleCount": len(scales),
        "questionCount": total_q,
        "perQuestionModeCount": special_count,
    },
    "scales": scales,
}
json_path = os.path.join(OUT_DIR, "第三方小程序_量表题库全量.json")
with open(json_path, "w", encoding="utf-8") as f:
    json.dump(export, f, ensure_ascii=False, indent=2)

# ---------- Markdown ----------
grouped = OrderedDict()
for s in scales:
    grouped.setdefault(s["category"], []).append(s)

lines = []
lines.append("# 第三方小程序「心理测试题测评」量表导出清单\n")
lines.append(f"> 导出日期：{date.today().isoformat()}　|　量表：**{len(scales)}** 套　|　题目：**{total_q}** 道　|　分类：{len(grouped)} 个\n")
lines.append("> ⚠️ **版权声明**：本数据通过抓包从第三方小程序获取，题目版权归原权利方所有。**仅供研究/参考，禁止直接商用搬运到拾光心理**。若需使用，必须自行完成授权或原创改写。\n")
lines.append("> ℹ️ 接口仅返回**题干 + 选项**，不含维度、计分规则、常模、分级与结果解释。选项结构分两种：`共用选项`（全卷一组）与`每题选项`（每题各一组，题干可能为空、语义在选项中）。\n")
lines.append("\n## 分类概览\n")
lines.append("| 分类 | 量表数 | 题目数 |")
lines.append("|---|---:|---:|")
for cat, arr in grouped.items():
    lines.append(f"| {cat} | {len(arr)} | {sum(x['questionCount'] for x in arr)} |")
lines.append(f"| **合计** | **{len(scales)}** | **{total_q}** |")

lines.append("\n## 量表明细\n")
lines.append("| 代码 | 量表名称 | 分类 | 题数 | 选项结构 |")
lines.append("|---|---|---|---:|---|")
for s in scales:
    mode = "每题选项" if s["optionMode"] == "per_question" else "共用选项"
    lines.append(f"| `{s['code']}` | {s['name']} | {s['category']} | {s['questionCount']} | {mode} |")

lines.append("\n## 各量表题目\n")
for cat, arr in grouped.items():
    lines.append(f"\n### {cat}\n")
    for s in arr:
        lines.append(f"\n#### `{s['code']}` {s['name']}（{s['questionCount']} 题）\n")
        if s["optionMode"] == "shared":
            lines.append(f"共用选项：{' / '.join(s['sharedOptions']) if s['sharedOptions'] else '（无）'}\n")
            for q in s["questions"]:
                lines.append(f"{q['no']}. {q['text']}")
        else:
            lines.append("（每题独立选项）\n")
            for q in s["questions"]:
                if q["text"]:
                    lines.append(f"{q['no']}. {q['text']}")
                else:
                    lines.append(f"{q['no']}. （题干为空）")
                lines.append(f"   - {' / '.join(q['options']) if q['options'] else '（无选项）'}")
        lines.append("")

md_path = os.path.join(OUT_DIR, "第三方小程序_量表清单.md")
with open(md_path, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

print(f"输出目录: {OUT_DIR}")
print(f"JSON: {json_path}  ({os.path.getsize(json_path)} bytes)")
print(f"MD:   {md_path}  ({os.path.getsize(md_path)} bytes)")
print(f"量表 {len(scales)} 套 / 题目 {total_q} 道 / 分类 {len(grouped)} 个 / 每题选项结构 {special_count} 套")

print("\n--- 关键量表校验 ---")
check = {"jl5": 7, "yy1": 9, "xl1": 90, "xl2": 399, "xl7": 187, "yy3": 21, "xl16": 60, "gd8": 15}
for s in scales:
    if s["code"] in check:
        flag = "OK" if s["questionCount"] == check[s["code"]] else "MISMATCH"
        print(f"  {flag:8s} {s['code']:5s} 期望{check[s['code']]:3d} 实际{s['questionCount']:3d}  {s['name']}")
