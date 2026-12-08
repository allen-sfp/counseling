# -*- coding: utf-8 -*-
"""
从抓包题库中挑选 3 套自有题库缺失的公有领域量表（SDS / SAS / GDS-30），
按自有题库 scales_v2.0.json 的结构补齐计分与分级，生成可直接入库的 JSON。

计分口径说明：
- 计分引擎 ScoreEngine.sum 反向公式为 maxScore - raw，要求选项分数从 0 起。
- 因此把 SDS/SAS 的 1-4 计分平移为 0-3（label 不变），反向题 total 结果等价。
- SDS: 标准分 = floor(粗分 × 1.25)，粗分 = total + 20（因平移）；分级按中国常模标准分界值 53/63/73 反推到 0-3 粗分区间。
- SAS: 同理，界值 50/60/70。
- GDS-30: 是/否二分，是=1(抑郁)/否=0；10 题反向（答"否"记1分）；界值 0-10/11-20/21-30。
"""
import json
import os
from datetime import date

CATCH_PATH = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\第三方小程序量表导出_20261129\第三方小程序_量表题库全量.json"
OUT_DIR = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\第三方小程序量表导出_20261129"

catch = {s["code"]: s for s in json.load(open(CATCH_PATH, encoding="utf-8"))["scales"]}


def qs(code):
    return [{"no": q["no"], "text": q["text"]} for q in catch[code]["questions"]]


def mark_reverse(questions, rev_nos, risk_nos=None):
    risk_nos = set(risk_nos or [])
    out = []
    for q in questions:
        item = {"no": q["no"], "text": q["text"], "reverse": q["no"] in rev_nos}
        if q["no"] in risk_nos:
            item["risk_flag"] = True
        out.append(item)
    return out


# ---------- SDS 抑郁自评量表（20题）----------
# 反向题: 2,5,6,11,12,14,16,17,18,20 （权威来源一致）
# 风险题: 第19题"如果我死了别人会过得更好" -> 自杀风险筛查，须硬中断
sds_reverse = {2, 5, 6, 11, 12, 14, 16, 17, 18, 20}
# 标准分界: 53/63/73 -> 粗分(1-4制)界 42.4/50.4/58.4 -> 平移0-3制 total 界 22.4/30.4/38.4
sds = {
    "scale_id": "SDS",
    "name": "SDS 抑郁自评量表（20题）",
    "category": "emotion",
    "version": "1.0",
    "source": "William Zung 1965 编制；中文通用译本。抓包题库 yy2 校对题干。",
    "copyright": "public_domain_screening",
    "instruction": "请根据您最近一周的实际感受，选择最符合您情况的一项。",
    "options": [
        {"label": "没有或极少时间", "score": 0},
        {"label": "少部分时间", "score": 1},
        {"label": "相当多时间", "score": 2},
        {"label": "绝大部分或全部时间", "score": 3},
    ],
    "timeframe": "最近一周",
    "estimated_minutes": 3,
    "questions": mark_reverse(qs("yy2"), sds_reverse, {19}),
    "scoring": {
        "method": "sum",
        "total_min": 0,
        "total_max": 60,
        "note": "total 为 0-3 制累加分(0-60)。标准分=⌊(total+20)×1.25⌋。中国常模界值：标准分<53 正常、53-62 轻度、63-72 中度、≥73 重度。bands 按等价 total 区间设置。",
        "bands": [
            {"min": 0, "max": 22, "level": "正常范围", "action": "无需处理",
             "suggestion": "你最近一周的抑郁情绪处于较低水平，情绪状态总体平稳。\n建议：保持规律作息、适度运动与稳定的人际连接；把当前让你状态良好的习惯固定下来。"},
            {"min": 23, "max": 30, "level": "轻度抑郁", "action": "关注与复测",
             "suggestion": "你最近一周出现一些抑郁情绪的迹象，如情绪低落、兴趣或精力下降，但通常仍可维持日常功能。\n建议：①记录一周情绪日记，留意触发情境；②保证睡眠、规律运动与日照；③若情绪持续低落超过两周或逐渐加重，建议寻求专业评估。"},
            {"min": 31, "max": 38, "level": "中度抑郁", "action": "建议专业评估",
             "suggestion": "你最近一周的抑郁症状较明显，可能已影响到工作、学习或人际关系。\n建议：尽快安排一次面对面的专业心理评估或精神科就诊，由具备资质者结合临床访谈综合判断，不建议仅凭自评结果自行贴标签或用药。"},
            {"min": 39, "max": 60, "level": "重度抑郁", "action": "尽快专业干预",
             "suggestion": "你最近一周的抑郁症状处于较高水平，可能伴随明显的无力感与消极想法。\n建议：请尽快联系专业机构（精神专科医院或高校心理中心）寻求帮助。若出现伤害自己的念头，请立即联系身边可信赖的人，并拨打心理援助热线 12356。"},
        ],
    },
    "risk_rule": {
        "trigger": "Q19得分>0（'如果我死了，别人会过得更好'）",
        "action": "硬中断+危机热线+中性服务入口（G-23）",
    },
    "note": "第19题为自杀风险筛查，阳性必须由具备资质者进一步评估。原量表为公有领域，中文为通用译本；商用前请法务复核译本授权并留存凭证。结果仅作自评参考，非医疗诊断。",
    "commercial_use": "allowed",
    "launch_status": "ready",
}

# ---------- SAS 焦虑自评量表（20题）----------
sas_reverse = {5, 9, 13, 17, 19}
# 界值 50/60/70 -> 粗分界 40/48/56 -> 平移 total 界 20/28/36
sas = {
    "scale_id": "SAS",
    "name": "SAS 焦虑自评量表（20题）",
    "category": "emotion",
    "version": "1.0",
    "source": "William Zung 1971 编制；中文通用译本。抓包题库 jl1 校对题干。",
    "copyright": "public_domain_screening",
    "instruction": "请根据您最近一周的实际感受，选择最符合您情况的一项。",
    "options": [
        {"label": "没有或极少有", "score": 0},
        {"label": "偶尔有", "score": 1},
        {"label": "经常有", "score": 2},
        {"label": "几乎或总是有", "score": 3},
    ],
    "timeframe": "最近一周",
    "estimated_minutes": 3,
    "questions": mark_reverse(qs("jl1"), sas_reverse),
    "scoring": {
        "method": "sum",
        "total_min": 0,
        "total_max": 60,
        "note": "total 为 0-3 制累加分(0-60)。标准分=⌊(total+20)×1.25⌋。中国常模界值：标准分<50 正常、50-59 轻度、60-69 中度、≥70 重度。bands 按等价 total 区间设置。",
        "bands": [
            {"min": 0, "max": 19, "level": "正常范围", "action": "无需处理",
             "suggestion": "你最近一周的焦虑水平处于正常范围，情绪总体平稳。\n建议：保持规律作息与运动；遇到压力时尝试缓慢呼吸、正念等放松练习。"},
            {"min": 20, "max": 27, "level": "轻度焦虑", "action": "关注与复测",
             "suggestion": "你最近一周有一定焦虑表现，如紧张、担心或身体不适感，但通常不影响日常功能。\n建议：①识别让你紧张的具体情境，尝试把模糊担忧写成具体问题；②规律运动、减少咖啡因；③若持续两周以上或加重，建议专业评估。"},
            {"min": 28, "max": 35, "level": "中度焦虑", "action": "建议专业评估",
             "suggestion": "你最近一周的焦虑症状较明显，可能已影响睡眠、工作或人际。\n建议：尽快安排专业心理评估或就诊；可学习腹式呼吸、渐进式肌肉放松等循证自助方法作为辅助，但不替代专业帮助。"},
            {"min": 36, "max": 60, "level": "重度焦虑", "action": "尽快专业干预",
             "suggestion": "你最近一周的焦虑症状处于较高水平，可能伴随明显的躯体不适或失控感。\n建议：请尽快联系精神专科医院或专业心理机构。若出现强烈危机感，可拨打心理援助热线 12356 获取即时支持。"},
        ],
    },
    "risk_rule": {
        "trigger": "bands 命中'重度焦虑'",
        "action": "报告展示危机热线与中性服务入口，不做营销转化（G-23）",
    },
    "note": "焦虑是多种神经症的共同症状，SAS 在鉴别诊断上作用有限，结果仅作自评参考、非诊断。原量表为公有领域，中文为通用译本；商用前请法务复核译本授权并留存凭证。",
    "commercial_use": "allowed",
    "launch_status": "ready",
}

# ---------- GDS-30 老年抑郁量表（30题）----------
# 反向题（答"否"记1分）: 1,5,7,9,15,19,21,27,29,30
gds_reverse = {1, 5, 7, 9, 15, 19, 21, 27, 29, 30}
gds = {
    "scale_id": "GDS30",
    "name": "GDS 老年抑郁量表（30题）",
    "category": "emotion",
    "version": "1.0",
    "source": "Brink & Yesavage 1982 编制；中文通用译本。抓包题库 yy10 校对题干。",
    "copyright": "public_domain_screening",
    "instruction": "请根据您最近一周的真实感受，回答“是”或“否”。",
    "options": [
        {"label": "是", "score": 1},
        {"label": "否", "score": 0},
    ],
    "timeframe": "最近一周",
    "estimated_minutes": 5,
    "questions": mark_reverse(qs("yy10"), gds_reverse),
    "scoring": {
        "method": "sum",
        "total_min": 0,
        "total_max": 30,
        "note": "每题“表示抑郁”的回答计1分（20题答“是”计1分，10题答“否”计1分）。通用界值：0-10 正常、11-20 轻度抑郁、21-30 中重度抑郁。",
        "bands": [
            {"min": 0, "max": 10, "level": "正常范围", "action": "无需处理",
             "suggestion": "你最近一周的情绪状态总体良好，未显示明显抑郁倾向。\n建议：保持现有的生活节奏、社会交往与兴趣爱好；定期关注情绪变化。"},
            {"min": 11, "max": 20, "level": "轻度抑郁", "action": "关注与复测",
             "suggestion": "你最近一周有一些抑郁情绪的表现，如情绪低落、活动减少或对事物兴趣下降。\n建议：①增加与家人朋友的交流，适度参与社交活动；②保持规律运动与日照；③若持续两周以上或加重，建议由家属陪同寻求专业评估。"},
            {"min": 21, "max": 30, "level": "中重度抑郁", "action": "建议尽快专业评估",
             "suggestion": "你最近一周的抑郁症状较明显，可能已影响日常生活与自我照顾。\n建议：请由家属陪同尽快到精神专科医院或综合医院心理科就诊，由专业人员进行临床访谈与评估。痴呆或严重认知障碍者本量表效度下降，需结合临床判断。"},
        ],
    },
    "risk_rule": {
        "trigger": "bands 命中'中重度抑郁'",
        "action": "报告展示危机热线与中性服务入口，建议家属陪同就诊（G-23）",
    },
    "note": "本量表专为 55 岁及以上人群标准化，是筛查工具而非诊断工具。伴有认知障碍者使用时需结合临床评估谨慎解读。原量表为公有领域，中文为通用译本；商用前请法务复核译本授权并留存凭证。",
    "commercial_use": "allowed",
    "launch_status": "ready",
}

export = {
    "product": "拾光心理 Seeksoul",
    "version": "1.0",
    "generated": date.today().isoformat(),
    "title": "抓包题库补充——公有领域量表（SDS / SAS / GDS-30）",
    "notice": "三套量表原版均为公有领域经典筛查工具，自有题库原缺；题干取自抓包题库并按权威版本校对，计分与分级已补齐。中文为通用译本，商用前须法务复核译本授权并留存凭证。全部结果定位为自评参考，非医疗诊断。",
    "source_basis": {
        "SDS": "Zung 1965；反向题 2/5/6/11/12/14/16/17/18/20；中国常模界值 53/63/73",
        "SAS": "Zung 1971；反向题 5/9/13/17/19；中国常模界值 50/60/70",
        "GDS30": "Brink & Yesavage 1982；反向题(答否计1) 1/5/7/9/15/19/21/27/29/30；界值 11/21",
    },
    "scales": [sds, sas, gds],
}

out_path = os.path.join(OUT_DIR, "公有领域量表_入库补充.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(export, f, ensure_ascii=False, indent=2)

print(f"输出: {out_path} ({os.path.getsize(out_path)} bytes)")
print()
# 校验
for s in export["scales"]:
    rev = [q["no"] for q in s["questions"] if q.get("reverse")]
    risk = [q["no"] for q in s["questions"] if q.get("risk_flag")]
    print(f"{s['scale_id']:8s} 题数={len(s['questions']):2d} 反向={rev} 风险题={risk} band覆盖={s['scoring']['bands'][0]['min']}-{s['scoring']['bands'][-1]['max']}")
