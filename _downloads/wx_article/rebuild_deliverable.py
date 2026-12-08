# -*- coding: utf-8 -*-
"""重建交付总览：文字型20(保留) + 图片型心理投射20(新版)，旧智力题包弃用"""
import json, os, shutil

ROOT = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\微信测评题_原创合规_20261129"
NEW_IMG = os.path.join(ROOT, "图片型_心理投射", "manifest.json")
TXT = os.path.join(ROOT, "文字型", "manifest.json")

new_m = json.load(open(NEW_IMG, encoding="utf-8"))
txt_m = json.load(open(TXT, encoding="utf-8"))

combined = {
    "brand": "拾光心理 Seeksoul", "name": "原创趣味测评题库（图片型心理投射20 + 文字型20）",
    "version": "2.0", "generated": "2026-11-30",
    "notice": "图片为程序原创绘制的心理投射刺激图（墨迹/场景/图形/线条/符号），无标准答案，选项映射性格类型；文字题原创情境（部分参考IPIP公有领域维度）。全部版权自有可商用，不含第三方受版权保护素材。结果为趣味参考非心理诊断。",
    "stats": {"image_projective": len(new_m["questions"]), "text": len(txt_m["questions"]), "total": len(new_m["questions"]) + len(txt_m["questions"])},
    "image_quiz": new_m, "text_quiz": txt_m,
}
with open(os.path.join(ROOT, "manifest_总览.json"), "w", encoding="utf-8") as f:
    json.dump(combined, f, ensure_ascii=False, indent=2)

# 清单
L = []
L.append("# 原创趣味测评题库 · 交付清单（v2 修订版）\n")
L.append("> 2026-11-30 修订：**图片型改为心理投射测试**（墨迹/场景/图形联想，无标准答案，映射性格类型），替换上一版图形智力题。共 图片型 20 + 文字型 20 题，版权自有可商用。\n")
L.append("## 一、图片型 · 心理投射测试（20 题）\n")
L.append("每题一张原创投射图 + 一个联想问题 + 4 个文字选项，选项映射性格类型，**无正确答案**，`type_match` 计分（命中最多者为该类型）。\n")
L.append("| 主题包 | 题数 | 结果类型 |")
L.append("|---|---:|---|")
for p in new_m["packs"]:
    L.append(f"| {p['name']}（`{p['quizId']}`） | {p['questionCount']} | {' / '.join(p['scoringRule']['typeLabels'].values())} |")
L.append("\n### 题目明细\n")
for p in new_m["packs"]:
    L.append(f"\n#### {p['name']} · {p['desc']}\n")
    qs = [q for q in new_m["questions"] if q["quizId"] == p["quizId"]]
    for q in qs:
        img = q["stem_image"].split("/")[-1]
        L.append(f"- **{q['id']}**（图 `{img}`）{q['text']}")
        L.append("  - " + "；".join(f"{o['label']}→{p['scoringRule']['typeLabels'][o['value']]}" for o in q["options"]))
L.append(f"\n图片目录：`图片型_心理投射/images/`，共 {len(os.listdir(os.path.join(ROOT,'图片型_心理投射','images')))} 张 PNG。\n")

L.append("\n## 二、文字型 · 趣味情境题（20 题，保留）\n")
L.append("5 主题包各 4 题，`type_match` 计分。\n")
for p in txt_m["packs"]:
    L.append(f"- **{p['name']}**（`{p['quizId']}`，{p['questionCount']}题）：{p['desc']}")
L.append("\n## 三、文件结构\n")
L.append("```")
L.append("微信测评题_原创合规_20261129/")
L.append("├── manifest_总览.json          # 图片型(心理投射)+文字型 合并总览")
L.append("├── 交付清单.md                 # 本文件")
L.append("├── README_接入说明.md          # 接入说明")
L.append("├── 图片型_心理投射/            # ★ 新版：心理投射测试")
L.append("│   ├── manifest.json           # 5包/20题，选项映射性格类型")
L.append("│   └── images/                 # 20张原创投射图PNG")
L.append("├── 文字型/                     # 保留：20道文字情境题")
L.append("│   └── manifest.json")
L.append("└── 图片型/                     # [已弃用] 旧版图形智力题，勿用")
L.append("```")
with open(os.path.join(ROOT, "交付清单.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(L))

readme = """# 原创趣味测评题库 · 接入说明（v2）

## 内容
- **图片型（心理投射）20 题**：5 主题包（墨迹第一印象/窗外风景/图形偏好/线条情绪/符号联想）各 4 题。每题 1 张原创投射图 + 联想问题 + 4 个文字选项，选项映射性格类型，**无标准答案**。
- **文字型 20 题**：5 主题包各 4 题，`type_match` 计分（保留）。

> 旧版 `图片型/`（图形序列/矩阵等智力题）已弃用，勿接入。

## 版权
全部图片由程序原创绘制，文字为原创情境（部分参考 IPIP 大五维度，Public Domain），版权自有可商用。**不含原文链接公众号（馨晴心理）的任何题目图或文案**。结果均为趣味自评参考，非心理诊断。

## 接入小程序
两套题都用 `type_match` 计分（选项 value → 结果类型 key，取命中最多者）：

### 图片型（心理投射）
- 结构：`manifest.json` 含 `packs` + `questions`，每题 `stem_image`（图片相对路径）+ `text`（联想问题）+ `options[{label,value}]`。
- `packs` → `FUN_TEXT_PACK_SEED_ROWS`（`scoringRule` 含 `typeLabels`/`resultDesc`）；`questions` → `FUN_TEXT_QUESTION_SEED_ROWS`，`type` 用 `projective_image`（如前端需展示题干图）。
- 图片 `图片型_心理投射/images/` 拷入小程序的静态资源目录，`stem_image` 指向对应位置。
- `quizId` 用 `pj_` 前缀，与现有趣味题区分。
- 注意：这类题为单选一个最符合的联想，`type_match` 取命中最多者即可；若只想测单题结果，按该题选项 value 直接取 `typeLabels[value]`。

### 文字型
- 结构对齐 `fun-text-quiz-seed.ts`，`quizId` 用 `wx_` 前缀。

> 本批题目目前为**独立交付包，尚未写入数据库**。接入会改动 seed 源文件并重跑 seed，确认后再执行。
"""
with open(os.path.join(ROOT, "README_接入说明.md"), "w", encoding="utf-8") as f:
    f.write(readme)

# 最终校验
print("=== 最终校验 ===")
print("图片投射题:", len(new_m["questions"]), "| 投射图:", len(os.listdir(os.path.join(ROOT,"图片型_心理投射","images"))))
print("文字题:", len(txt_m["questions"]), "| 主题包:", len(txt_m["packs"]))
miss = [q["stem_image"] for q in new_m["questions"] if not os.path.exists(os.path.join(ROOT,"图片型_心理投射",q["stem_image"]))]
print("图片引用缺失:", miss if miss else "无")
print("交付目录:", ROOT)
