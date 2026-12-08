# -*- coding: utf-8 -*-
"""汇总图片型(20) + 文字型(20) 为统一交付：总 manifest + 可读清单 + README"""
import json, os, shutil
from collections import Counter

ROOT = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\微信测评题_原创合规_20261129"
IMG = os.path.join(ROOT, "图片型", "manifest.json")
TXT = os.path.join(ROOT, "文字型", "manifest.json")

img_m = json.load(open(IMG, encoding="utf-8"))
txt_m = json.load(open(TXT, encoding="utf-8"))

# ---------- 总 manifest ----------
combined = {
    "brand": "拾光心理 Seeksoul",
    "name": "原创趣味测评题库（图片型20 + 文字型20）",
    "version": "1.0",
    "generated": "2026-11-29",
    "notice": "全部题目为程序原创绘制图形 + 原创情境文字（部分参考 IPIP Public Domain 维度改写），版权自有可商用，不含任何第三方受版权保护素材。结果均为趣味自评参考，非心理诊断。",
    "stats": {"image": len(img_m["questions"]), "text": len(txt_m["questions"]), "total": len(img_m["questions"]) + len(txt_m["questions"])},
    "image_quiz": img_m,
    "text_quiz": txt_m,
}
with open(os.path.join(ROOT, "manifest_总览.json"), "w", encoding="utf-8") as f:
    json.dump(combined, f, ensure_ascii=False, indent=2)

# ---------- 可读清单 ----------
lines = []
lines.append("# 原创趣味测评题库 · 交付清单\n")
lines.append("> 生成日期：2026-11-29　|　图片型 **20** 题 + 文字型 **20** 题　|　版权自有，可商用\n")
lines.append("> 全部题目由程序原创绘制图形 + 原创情境文字构成，部分文字题参考 IPIP 大五维度（Public Domain）改写。**不含任何第三方受版权保护素材**，可直接用于拾光心理小程序。结果为趣味自评参考，非心理诊断。\n")

lines.append("\n## 一、图片型测评题（20 题）\n")
lines.append("计分：`per_correct=1`，按答对题数分级（0-40% 需要练习 / 40-70% 良好 / 70-100% 优秀）。每题 1 张题干图 + 4 张选项图，A/B/C/D 对应 `option_images[0..3]`。\n")
lines.append("| 编号 | 类型 | 维度 | 正确答案 | 解析 |")
lines.append("|---|---|---|---|---|")
for q in img_m["questions"]:
    lines.append(f"| {q['id']} | {q['type_cn']} | {q['dimension']} | {q['correct']} | {q['explanation'][:24]} |")

lines.append("\n### 图片文件\n")
lines.append(f"图片目录：`图片型/images/`，共 {len(os.listdir(os.path.join(ROOT, '图片型', 'images')))} 张 PNG（20 题 × 5 张）。命名规则 `题号_stem.png`（题干）、`题号_A~D.png`（选项）。\n")

lines.append("\n## 二、文字型测评题（20 题）\n")
lines.append("计分：`type_match`（选项 value 即结果类型，取命中最多者），5 个主题包各 4 题。\n")
for p in txt_m["packs"]:
    lines.append(f"\n### {p['name']}（`{p['quizId']}`，{p['category']}，{p['questionCount']}题）\n")
    lines.append(f"{p['desc']}\n")
    lines.append("结果类型：" + " / ".join(f"{k}={v}" for k, v in p["scoringRule"]["typeLabels"].items()) + "\n")
    qs = [q for q in txt_m["questions"] if q["quizId"] == p["quizId"]]
    for q in qs:
        lines.append(f"{q['no']}. {q['text']}")
        lines.append("   - " + "；".join(f"{o['label']}→{o['value']}" for o in q["options"]))

lines.append("\n## 三、文件结构\n")
lines.append("```")
lines.append("微信测评题_原创合规_20261129/")
lines.append("├── manifest_总览.json          # 图片型+文字型合并总览")
lines.append("├── 图片型/")
lines.append("│   ├── manifest.json           # 20题结构（题干图/选项图/答案/解析）")
lines.append("│   └── images/                 # 100张原创题图PNG")
lines.append("├── 文字型/")
lines.append("│   └── manifest.json           # 5主题包/20题结构（题干/选项/结果类型/解析）")
lines.append("├── 交付清单.md                 # 本文件")
lines.append("└── README_接入说明.md          # 如何接入小程序")
lines.append("```")

with open(os.path.join(ROOT, "交付清单.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

# ---------- README ----------
readme = """# 原创趣味测评题库 · 接入说明

## 内容
- **图片型 20 题**：5 类（图形序列/矩阵推理/图形类比/找不同/图形计数）各 4 题，每题 1 题干图 + 4 选项图。
- **文字型 20 题**：5 主题包（心情气象台/选择偏好实验室/社交充电站/决策习惯观察/压力反应观察）各 4 题，`type_match` 计分。

## 版权
全部图形由程序原创绘制，文字为原创情境（部分参考 IPIP 大五维度，Public Domain），版权自有可商用。**不含原文链接公众号（馨晴心理）的任何题目图或文案**。

## 接入小程序
两套题都对齐了现有题库结构，可直接接入：

### 图片型
- 结构对齐 `server/src/database/seeds/data/quiz_images_manifest.json`（`stem_image`/`option_images`/`correct`/`explanation`）。
- 把 `图片型/images/` 拷入 `server/src/database/seeds/data/quiz_images/` 对应目录，manifest 条目并入现有 `questions`。
- 计分沿用 `dimension_sum` 引擎，`per_correct=1`、`wrong=0`。

### 文字型
- 结构对齐 `fun-text-quiz-seed.ts`（`FunTextPackSeedRow` + `FunTextQuestionSeedRow`）。
- `packs` → `FUN_TEXT_PACK_SEED_ROWS`，`questions` → `FUN_TEXT_QUESTION_SEED_ROWS`。
- 计分沿用 `type_match`，`typeLabels`/`resultDesc` 由服务端持有不下发。
- 注意：`quizId` 用了 `wx_` 前缀，与现有趣味题区分，避免冲突。

> 本批题目目前为**独立交付包，尚未写入数据库**。接入会改动 seed 源文件并重跑 seed，确认后再执行。
"""
with open(os.path.join(ROOT, "README_接入说明.md"), "w", encoding="utf-8") as f:
    f.write(readme)

# ---------- 校验 ----------
print("=== 校验 ===")
print("图片题数:", len(img_m["questions"]), "| 图片文件:", len(os.listdir(os.path.join(ROOT, "图片型", "images"))))
print("文字题数:", len(txt_m["questions"]), "| 主题包:", len(txt_m["packs"]))
# 图片引用完整性
missing = []
for q in img_m["questions"]:
    for rel in [q["stem_image"]] + q["option_images"]:
        # rel 形如 图片型/images/xxx.png
        if not os.path.exists(os.path.join(ROOT, rel)):
            missing.append(rel)
print("图片引用缺失:", missing if missing else "无")
# 答案值合法
bad_ans = [q["id"] for q in img_m["questions"] if q["correct"] not in "ABCD"]
print("非法答案:", bad_ans if bad_ans else "无")
# 文字题 value 都在 typeLabels 中
bad_val = []
for p in txt_m["packs"]:
    valid = set(p["scoringRule"]["typeLabels"].keys())
    for q in txt_m["questions"]:
        if q["quizId"] == p["quizId"]:
            for o in q["options"]:
                if o["value"] not in valid:
                    bad_val.append((q["id"], o["value"]))
print("文字题非法value:", bad_val if bad_val else "无")
print()
print("交付目录:", ROOT)
for fn in sorted(os.listdir(ROOT)):
    p = os.path.join(ROOT, fn)
    if os.path.isfile(p):
        print(f"  {fn} ({os.path.getsize(p)} bytes)")
