# -*- coding: utf-8 -*-
"""生成 20 道原创文字型趣味测评题（type_match 结构）。
5 个主题包，每包 4 题，每题 4 选项映射到结果类型。
题目为原创情境改写，参考 IPIP 大五维度（Public Domain），版权自有可商用。
"""
import json, os

OUT = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\微信测评题_原创合规_20261129\文字型"
os.makedirs(OUT, exist_ok=True)

PACKS = [
    {
        "quizId": "wx_mood_weather",
        "name": "心情气象台",
        "desc": "凭第一感觉，看看你最近的心情像哪种天气",
        "category": "emotion",
        "typeLabels": {"sunny": "晴朗型", "cloudy": "多云型", "rainy": "小雨型", "stormy": "雷阵雨型"},
        "resultDesc": {
            "sunny": "你最近心态轻松、能量充足，遇事多看好的一面，也愿意主动与人连接。保持这份通透，但也允许自己偶尔慢下来。",
            "cloudy": "你近期情绪平稳、不疾不徐，既有独处的自在也有交往的余地。这种温和的节奏适合长期维持。",
            "rainy": "你最近偏内敛，喜欢安静地消化情绪，对自我感受很敏感。记得适度向外连接，别一个人扛太久。",
            "stormy": "你近期情绪起伏较明显，容易紧绷或被小事牵动。建议给情绪找个出口——运动、倾诉或规律作息都有帮助。",
        },
        "questions": [
            ("周末安排突然被取消，你第一反应是？", [("终于能休息，挺好", "sunny"), ("有点失落，但能调整", "cloudy"), ("想先一个人待会儿", "rainy"), ("很烦躁，想找人说说", "stormy")]),
            ("朋友很久没回消息，你通常会？", [("忙吧，不放在心上", "sunny"), ("顺其自然，不太在意", "cloudy"), ("有点失落，但不追问", "rainy"), ("反复看手机，忍不住猜", "stormy")]),
            ("一天结束，形容你心情的词更接近？", [("轻松、有能量", "sunny"), ("平静、还算安稳", "cloudy"), ("有点累，想安静", "rainy"), ("紧绷，不容易放下", "stormy")]),
            ("遇到计划外的小麻烦，你更倾向于？", [("没关系，见招拆招", "sunny"), ("先想想再处理", "cloudy"), ("需要一点时间缓冲", "rainy"), ("当下容易急起来", "stormy")]),
        ],
    },
    {
        "quizId": "wx_choice_style",
        "name": "选择偏好实验室",
        "desc": "面对日常选择，你更依赖哪种内在向导",
        "category": "personality",
        "typeLabels": {"gut": "直觉派", "logic": "逻辑派", "heart": "心动派", "steady": "稳妥派"},
        "resultDesc": {
            "gut": "你相信第一反应，决策快而果断。直觉是你的优势，但重要决定前不妨多收集一点信息。",
            "logic": "你习惯权衡利弊、讲求依据，决定经得起推敲。适当给感性留个位置，会让选择更从容。",
            "heart": "你重视感受与意义，愿意为喜欢的事投入。这份热忱很珍贵，注意别让情绪替你做长期决定。",
            "steady": "你偏好稳妥与可控，喜欢把风险降到最低。稳妥之外，偶尔的小冒险也能带来惊喜。",
        },
        "questions": [
            ("点外卖时，你怎么决定吃什么？", [("第一眼看到想吃的就点", "gut"), ("对比价格和评分再定", "logic"), ("点上次吃着开心的", "heart"), ("点不会踩雷的老店", "steady")]),
            ("买一件不太贵的衣服，你更看重？", [("一眼心动，就它了", "gut"), ("材质、版型、性价比", "logic"), ("穿上觉得自己好看", "heart"), ("百搭、不出错", "steady")]),
            ("临时有人约你出门，你会？", [("想去就去，不多想", "gut"), ("先看看时间和安排", "logic"), ("看心情和内容决定", "heart"), ("确认细节清楚才答应", "steady")]),
            ("选周末的放松方式，你倾向？", [("凭兴致，说走就走", "gut"), ("提前列好计划表", "logic"), ("选真正让自己开心的", "heart"), ("选熟悉稳妥的老地方", "steady")]),
        ],
    },
    {
        "quizId": "wx_social_battery",
        "name": "社交充电站",
        "desc": "看看你的社交电池，怎样充电最有效",
        "category": "social",
        "typeLabels": {"full": "满电型", "hybrid": "混合型", "low": "低电量型", "selective": "精选型"},
        "resultDesc": {
            "full": "你在人群里如鱼得水，社交对你是一种补给。记得留出独处时间，让能量有恢复的余地。",
            "hybrid": "你能独处也能热闹，按场合切换状态。这种弹性让你在多数环境里都游刃有余。",
            "low": "你更享受安静，社交会消耗你的电量。这不是缺点——找到属于你的充电方式更重要。",
            "selective": "你对社交对象很挑，只在乎值得的人。把有限精力留给重要关系，是你的聪明之处。",
        },
        "questions": [
            ("参加完一个热闹的聚会，你通常？", [("还挺兴奋，想再续一场", "full"), ("开心，但想回家歇会儿", "hybrid"), ("有点累，想安静待着", "low"), ("看和谁在一起，取决于人", "selective")]),
            ("微信群里大家聊得热闹，你会？", [("积极接话，越聊越起劲", "full"), ("看心情偶尔冒泡", "hybrid"), ("默默看，很少发言", "low"), ("只在感兴趣的话题出现", "selective")]),
            ("一周里理想的朋友相处方式是？", [("天天见，越多越好", "full"), ("见几次，其余各自忙", "hybrid"), ("一两次深度相处就够", "low"), ("和少数几个人常联系", "selective")]),
            ("被临时拉进一个陌生社交场合，你会？", [("很快打开话题", "full"), ("先观察再慢慢融入", "hybrid"), ("有点拘谨，想早点走", "low"), ("先找合得来的人聊", "selective")]),
        ],
    },
    {
        "quizId": "wx_decision_habit",
        "name": "决策习惯观察",
        "desc": "从日常小事看你做决定的习惯",
        "category": "career",
        "typeLabels": {"fast": "果断型", "careful": "审慎型", "explore": "探索型", "people": "协商型"},
        "resultDesc": {
            "fast": "你决策迅速、敢拍板，适合需要果断的场合。偶尔停下来复盘，会让判断更稳。",
            "careful": "你想得周到、考虑周全，决定质量高。注意别因为追求完美而错过时机。",
            "explore": "你喜欢多试几种可能，从探索中找到答案。这种开放性能带来创意，也要记得适时收敛。",
            "people": "你习惯听听别人的意见再定，重视共识。这让你被信任，但最终也要相信自己的判断。",
        },
        "questions": [
            ("面对一个新的任务，你第一步通常？", [("先动手，边做边调整", "fast"), ("理清要求再开始", "careful"), ("先搜集各种做法看看", "explore"), ("问问有经验的人", "people")]),
            ("要做一个重要但不太紧急的决定，你会？", [("想清楚就定，不拖", "fast"), ("反复比较，确保稳妥", "careful"), ("多方了解，慢慢摸索", "explore"), ("和相关的人商量", "people")]),
            ("发现原计划行不通，你会？", [("立刻换方案，继续推进", "fast"), ("分析原因，再定对策", "careful"), ("试试没用过的新思路", "explore"), ("先问问大家怎么想", "people")]),
            ("手上有多个选项难以取舍时，你倾向？", [("凭判断快速选一个", "fast"), ("列清单逐项打分", "careful"), ("都试一试再决定", "explore"), ("找人聊聊，听听看法", "people")]),
        ],
    },
    {
        "quizId": "wx_stress_response",
        "name": "压力反应观察",
        "desc": "遇到压力时，你的身体和心会怎么回应",
        "category": "emotion",
        "typeLabels": {"action": "行动派", "pause": "暂停派", "talk": "倾诉派", "think": "思考派"},
        "resultDesc": {
            "action": "压力下你会立刻行动，用忙碌化解焦虑。动起来是你的解压方式，也记得给自己真正的休息。",
            "pause": "你需要先停下来缓冲，慢慢恢复节奏。这种自我保护的暂停很有价值，别苛责自己。",
            "talk": "你会找人倾诉，把压力说出来就轻一些。你的表达力是资源，也别忘了锻炼自我消化。",
            "think": "你习惯独自梳理、想明白再行动。深度思考是你的强项，适当向外求助会让路更好走。",
        },
        "questions": [
            ("deadline 突然提前，你的第一反应是？", [("马上排优先级开干", "action"), ("先深呼吸，缓一下", "pause"), ("找人说说，缓解紧张", "talk"), ("独自理清思路再动手", "think")]),
            ("和重要的人起了争执，你会？", [("立刻把话说清楚", "action"), ("先冷静，暂缓沟通", "pause"), ("找朋友聊聊心情", "talk"), ("反复想问题出在哪", "think")]),
            ("感到压力很大时，最想做的是？", [("出门运动或干活", "action"), ("独处、什么都不做", "pause"), ("约人倾诉", "talk"), ("写下来、慢慢想", "think")]),
            ("事情一堆、无从下手时，你会？", [("挑一件先做起来", "action"), ("先放一放，等状态回来", "pause"), ("找人帮忙分担", "talk"), ("先理清轻重缓急", "think")]),
        ],
    },
]

packs_out, questions_out = [], []
qid_counter = 0
for p in PACKS:
    packs_out.append({
        "quizId": p["quizId"], "name": p["name"], "desc": p["desc"],
        "category": p["category"], "kind": "fun_text", "questionCount": len(p["questions"]),
        "estimatedMinutes": 2,
        "scoringRule": {"method": "type_match", "typeLabels": p["typeLabels"], "resultDesc": p["resultDesc"]},
        "source": "原创情境题；部分题项参考 IPIP Big5-50（Public Domain）维度改写，版权自有可商用。",
    })
    for i, (text, opts) in enumerate(p["questions"], 1):
        qid_counter += 1
        questions_out.append({
            "id": f"TXT-{qid_counter:03d}",
            "quizId": p["quizId"], "no": i, "type": "scenario", "text": text,
            "options": [{"label": label, "value": value} for label, value in opts],
        })

manifest = {
    "brand": "拾光心理 Seeksoul",
    "name": "原创文字型趣味测评题库（20题）",
    "version": "1.0",
    "generated": "2026-11-29",
    "notice": "题目为原创情境，部分参考 IPIP 大五维度（Public Domain）改写，版权自有可商用；不含第三方受版权保护内容。",
    "scoring_method": "type_match（选项 value 即结果类型 key，typeLabels/resultDesc 由服务端持有）",
    "packs": packs_out,
    "questions": questions_out,
}
with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)

print(f"生成 {len(packs_out)} 个主题包 / {len(questions_out)} 道文字题")
print(f"输出: {os.path.join(OUT, 'manifest.json')}")
from collections import Counter
print("分类分布:", Counter(p["category"] for p in packs_out))
# 校验每题选项数
bad = [q["id"] for q in questions_out if len(q["options"]) != 4]
print("选项数异常题:", bad if bad else "无")
