# -*- coding: utf-8 -*-
"""为 20 张原创投射图配心理测试题：无标准答案，选项映射性格类型(type_match)。
5 个主题包各 4 题。结果类型为趣味性格倾向，非临床诊断。"""
import json, os

ROOT = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\微信测评题_原创合规_20261129\图片型_心理投射"
os.makedirs(ROOT, exist_ok=True)

# 每包：4 个结果类型 + 结果文案 + 4 题（图 + 题干 + 4选项(文字,value)）
PACKS = [
    {
        "quizId": "pj_inkblot", "name": "墨迹第一印象", "category": "personality",
        "desc": "看墨迹图，凭第一直觉说出你看到了什么",
        "typeLabels": {"imaginative": "想象丰沛型", "insightful": "洞察敏锐型", "steady": "踏实稳健型", "free": "自由随性型"},
        "resultDesc": {
            "imaginative": "你的联想力强，常能在寻常里看到新意。这份创造力很珍贵，给灵感留点空间。",
            "insightful": "你善于捕捉细节和他人的情绪，直觉敏锐。相信你的第一感觉，它常常是准的。",
            "steady": "你看待事物踏实具体，喜欢有依据、可把握的东西。这份稳重让人安心。",
            "free": "你不受框架束缚，思路跳跃而开放。保持这份轻盈，也记得偶尔落地。",
        },
        "questions": [
            ("INK-001", "第一眼看到这张墨迹图，它最像什么？", [("一只展翅的蝴蝶", "imaginative"), ("一张人的侧脸", "insightful"), ("一座露出地面的山", "steady"), ("一团飘动的云", "free")]),
            ("INK-002", "这张图让你最先联想到什么？", [("一场热闹的舞会", "imaginative"), ("两个人在对视", "insightful"), ("一棵大树的倒影", "steady"), ("海边的浪花", "free")]),
            ("INK-003", "看这张图，你的第一反应是？", [("像某种未知的远古生物", "imaginative"), ("像一张带着情绪的面孔", "insightful"), ("像一块结实的岩石", "steady"), ("像随风散开的蒲公英", "free")]),
            ("INK-004", "这张墨迹更接近你心中的哪个画面？", [("一只正在飞翔的鸟", "imaginative"), ("有人在向你招手", "insightful"), ("一片层叠的山峦", "steady"), ("一团自在的火焰", "free")]),
        ],
    },
    {
        "quizId": "pj_window", "name": "窗外风景", "category": "emotion",
        "desc": "透过窗户看到这幅景象，你最先注意到的是",
        "typeLabels": {"optimistic": "乐观向远型", "sentimental": "怀旧感性型", "exploring": "探索好奇型", "calm": "安宁平和型"},
        "resultDesc": {
            "optimistic": "你习惯把目光放在远处和亮处，对未来抱有期待。这份乐观会为你吸引更多可能。",
            "sentimental": "你容易被熟悉的景象触动，内心细腻而重情。珍惜这份感受力，也别困在过去。",
            "exploring": "你对未知保持好奇，总想知道风景之外还有什么。保持探索，世界会回应你。",
            "calm": "你向往安稳与平静，喜欢简单可控的节奏。这份从容是你稳定的底色。",
        },
        "questions": [
            ("SCE-001", "透过这扇窗，你第一眼注意到了什么？", [("远处的太阳和山峰", "optimistic"), ("窗格本身的样子", "sentimental"), ("山后面的世界", "exploring"), ("平静的水面", "calm")]),
            ("SCE-002", "看到这幅窗外景象，你的感受更接近？", [("天气真好，想出门", "optimistic"), ("想起某个相似的午后", "sentimental"), ("想知道太阳落到哪里", "exploring"), ("很安静，想待一会儿", "calm")]),
            ("SCE-003", "这扇窗外的事物，最让你在意的是？", [("树长得真茂盛", "optimistic"), ("像小时候见过的树", "sentimental"), ("树后藏着什么", "exploring"), ("树影很柔和", "calm")]),
            ("SCE-004", "看到这样的雨天窗景，你会？", [("雨后会放晴吧", "optimistic"), ("想起某段雨天的记忆", "sentimental"), ("想推窗看看外面", "exploring"), ("听着雨声很放松", "calm")]),
        ],
    },
    {
        "quizId": "pj_shape", "name": "图形偏好", "category": "personality",
        "desc": "看这些抽象图形，你的直觉解读是",
        "typeLabels": {"order": "秩序条理型", "creative": "创意发散型", "gentle": "柔和包容型", "bold": "果敢鲜明型"},
        "resultDesc": {
            "order": "你偏好清晰的结构与规律，做事有章法。这份条理让复杂的事也变得可控。",
            "creative": "你善于从图形中读出更多可能，思维发散。给创意一个出口，它会带来惊喜。",
            "gentle": "你解读事物时带着温和的滤镜，待人宽容。这份柔软是很有力量的品质。",
            "bold": "你目光直接、判断果断，喜欢鲜明的表达。保持这份爽利，也听听不同的声音。",
        },
        "questions": [
            ("ABS-001", "看到这组同心圆，你最先联想到？", [("一圈圈的目标和层级", "order"), ("水面泛起的涟漪", "creative"), ("温暖抱拥的感觉", "gentle"), ("一个强有力的中心", "bold")]),
            ("ABS-002", "这几个重叠的图形，你觉得像？", [("严谨的几何构造", "order"), ("多种可能交织", "creative"), ("彼此包容的关系", "gentle"), ("清晰对立的边界", "bold")]),
            ("ABS-003", "这张放射状图形，让你想到？", [("有规律的光芒", "order"), ("四散的灵感", "creative"), ("向外的温柔延展", "gentle"), ("聚焦的力量", "bold")]),
            ("ABS-004", "看到这组阶梯状的图形，你会？", [("数清每一级的规律", "order"), ("想到向上攀登", "creative"), ("觉得稳稳的很安心", "gentle"), ("想一口气走到顶", "bold")]),
        ],
    },
    {
        "quizId": "pj_line", "name": "线条情绪", "category": "emotion",
        "desc": "看这些线条，你觉得它传达的情绪是",
        "typeLabels": {"calm": "从容平静型", "dynamic": "活力涌动型", "pensive": "深沉思索型", "passion": "热烈投入型"},
        "resultDesc": {
            "calm": "你内心节奏平稳，遇事不慌。这份从容让身边的人也想慢下来。",
            "dynamic": "你精力充沛，喜欢变化和行动。把这份活力用在热爱的事上，会很有回报。",
            "pensive": "你习惯深入思考，情绪有层次。给思索留时间，也记得表达出来。",
            "passion": "你感受强烈、投入认真，爱恨分明。这份热忱很动人，注意别烧得太尽。",
        },
        "questions": [
            ("LIN-001", "这条螺旋线，给你的感觉是？", [("缓缓舒展，很放松", "calm"), ("不断向外，充满能量", "dynamic"), ("像在往心里绕", "pensive"), ("越来越强烈", "passion")]),
            ("LIN-002", "这条折线让你想到什么情绪？", [("起伏但可控", "calm"), ("干脆利落，有劲", "dynamic"), ("一波三折的思绪", "pensive"), ("激烈的冲突", "passion")]),
            ("LIN-003", "这组连续的环，感觉像？", [("规律而安稳", "calm"), ("轻快地向前", "dynamic"), ("循环往复的念头", "pensive"), ("环环相扣的热情", "passion")]),
            ("LIN-004", "看到这个迷宫般的线条，你会？", [("慢慢理清路径", "calm"), ("想快点走出去", "dynamic"), ("沉下心琢磨", "pensive"), ("被挑战激起兴趣", "passion")]),
        ],
    },
    {
        "quizId": "pj_symbol", "name": "符号联想", "category": "social",
        "desc": "看这些符号图形，你第一反应想到的是",
        "typeLabels": {"warm": "温暖联结型", "independent": "独立自主型", "curious": "好奇探索型", "practical": "务实行动型"},
        "resultDesc": {
            "warm": "你重视关系与联结，容易与人建立温暖的连接。这份善意会被珍惜。",
            "independent": "你习惯自己拿主意，享受独立空间。保持自我，也允许别人靠近。",
            "curious": "你对未知充满兴趣，总想多看一眼。好奇心会带你到意想不到的地方。",
            "practical": "你关注实际与可用，做事讲求效率。这份务实让想法真正落地。",
        },
        "questions": [
            ("SYM-001", "看到这扇门，你第一想法是？", [("门后有人等我吗", "warm"), ("我想自己推开它", "independent"), ("门后藏着什么", "curious"), ("这门结实好用吗", "practical")]),
            ("SYM-002", "这条通向远方的路，让你想到？", [("想和谁一起走", "warm"), ("一个人的旅程", "independent"), ("终点有什么风景", "curious"), ("这条路好不好走", "practical")]),
            ("SYM-003", "看到这几把钥匙，你会？", [("想打开谁的心门", "warm"), ("收好属于自己的那把", "independent"), ("好奇它们开哪里", "curious"), ("先试试能不能用", "practical")]),
            ("SYM-004", "这几朵云，让你联想到？", [("像温柔的拥抱", "warm"), ("自由自在地飘", "independent"), ("想看看云的另一面", "curious"), ("像要下雨了", "practical")]),
        ],
    },
]

packs_out, questions_out = [], []
for p in PACKS:
    packs_out.append({
        "quizId": p["quizId"], "name": p["name"], "desc": p["desc"],
        "category": p["category"], "kind": "fun_text", "questionCount": len(p["questions"]),
        "estimatedMinutes": 2,
        "scoringRule": {"method": "type_match", "typeLabels": p["typeLabels"], "resultDesc": p["resultDesc"]},
        "answerScheme": "图片为投射刺激图，无标准答案；选项 value 即性格类型 key，命中最多者为该类型",
        "source": "图片程序原创绘制，题目原创情境，版权自有可商用；结果仅供趣味参考非诊断。",
    })
for qi, q in enumerate(PACKS, 1):
    for no, (imgid, text, opts) in enumerate(q["questions"], 1):
        questions_out.append({
            "id": f"PJ-{qi:03d}-{no:02d}",
            "quizId": q["quizId"], "no": no, "type": "projective_image",
            "stem_image": f"images/{imgid}.png",
            "text": text,
            "options": [{"label": label, "value": value} for label, value in opts],
        })

manifest = {
    "brand": "拾光心理 Seeksoul",
    "name": "原创图片型心理投射测评题库（20题）",
    "version": "1.0", "generated": "2026-11-30",
    "notice": "图片为程序原创绘制的投射刺激图（墨迹/场景/图形/线条/符号），题目原创，版权自有可商用。无标准答案，选项映射性格类型，结果为趣味参考非心理诊断。",
    "scoring_method": "type_match（无标准答案；选项 value 即结果类型，取命中最多者）",
    "packs": packs_out,
    "questions": questions_out,
}
with open(os.path.join(ROOT, "manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)

print(f"生成 {len(packs_out)} 包 / {len(questions_out)} 道投射题")
# 校验图片引用 + value 合法
import re
missing, badval = [], []
labels = {p["quizId"]: set(p["scoringRule"]["typeLabels"]) for p in packs_out}
for q in questions_out:
    if not os.path.exists(os.path.join(ROOT, q["stem_image"])):
        missing.append(q["stem_image"])
    for o in q["options"]:
        if o["value"] not in labels[q["quizId"]]:
            badval.append((q["id"], o["value"]))
print("图片缺失:", missing if missing else "无")
print("非法value:", badval if badval else "无")
print("每题选项数:", set(len(q["options"]) for q in questions_out))
