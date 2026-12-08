# -*- coding: utf-8 -*-
"""生成拾光心理小程序交互式原型（自包含 HTML，内嵌真实题库数据）。"""
import json, os

BASE = r'C:/Users/35750/WorkBuddy/2026-11-17-18-33-24'
QUIZ_JSON = os.path.join(BASE, '原创分支样题_参照趣测屋玩法_20261201', '原创分支样题.json')
OUT = os.path.join(BASE, '拾光心理_小程序原型_v0.6_20261201', '拾光心理_小程序原型.html')

quiz_data = json.load(open(QUIZ_JSON, encoding='utf-8'))

# 精简题库数据供原型使用（ Quiz 结构转为前端友好格式）
quizzes = []
for q in quiz_data['quizzes']:
    questions = []
    for item in q['questions']:
        answers = {}
        for key, val in sorted(item['answer'].items()):
            answers[key.upper()] = {'title': val['title'], 'next': val['next']}
        questions.append({'q': item['question'], 'answers': answers})
    quizzes.append({
        'id': q['id'], 'title': q['title'], 'desc': q['desc'],
        'questions': questions, 'results': q['results'],
        'hook': q.get('professional_hook'),
    })

# 娱乐题库 8 分类 → 关联样题 ID（一套题可归多个分类；默认展示全部，点击分类筛选）
entertainment = [
    {'name': '情感', 'icon': '情', 'quizzes': ['closeness_style'], 'color': '#FBEAF0'},
    {'name': '脱单', 'icon': '遇', 'quizzes': ['closeness_style', 'social_battery'], 'color': '#FAECE7'},
    {'name': '性格', 'icon': '格', 'quizzes': ['social_battery', 'mood_weather'], 'color': '#EEEDFE'},
    {'name': '趣味', 'icon': '趣', 'quizzes': ['mood_weather', 'social_battery'], 'color': '#FAEEDA'},
    {'name': '星座', 'icon': '星', 'quizzes': ['mood_weather'], 'color': '#E6F1FB'},
    {'name': '智商', 'icon': '智', 'quizzes': [], 'color': '#E1F5EE'},
    {'name': '健康', 'icon': '康', 'quizzes': ['mood_weather'], 'color': '#EAF3DE'},
    {'name': '游戏', 'icon': '游', 'quizzes': [], 'color': '#F1EFE8'},
]

# 专业量表 5 人群 → 量表清单（按 12.5 映射，仅 ready 状态）
audiences = [
    {'name': '中小学群体', 'label': '少年成长', 'icon': '中', 'desc': '亲子沟通 · 身心发展', 'scales': [
        {'name': 'Family APGAR 家庭关怀度', 'q': 5, 'tag': '家庭关系'},
        {'name': 'PSS-10 压力知觉量表', 'q': 10, 'tag': '学业压力语境'},
    ], 'note': '本期仅 2 个量表，均面向监护人解读；无青少年常模，不展示成人量表。'},
    {'name': '大学生群体', 'label': '青春启航', 'icon': '学', 'desc': '自我探索 · 情绪觉察', 'scales': [
        {'name': 'PHQ-9 抑郁筛查', 'q': 9, 'tag': '情绪'},
        {'name': 'GAD-7 焦虑筛查', 'q': 7, 'tag': '情绪'},
        {'name': 'K10 心理困扰', 'q': 10, 'tag': '情绪'},
        {'name': 'DASS-21 抑郁焦虑压力', 'q': 21, 'tag': '情绪'},
        {'name': 'PSS-10 压力知觉', 'q': 10, 'tag': '压力'},
        {'name': 'CES-D 流调中心抑郁', 'q': 20, 'tag': '情绪'},
        {'name': 'IPIP-NEO-120 大五人格', 'q': 117, 'tag': '人格·待回译'},
    ], 'note': 'IPIP-NEO-120 须完成中文回译校对后上架；AUDIT/CAGE 免费层专用。'},
    {'name': '职场群体', 'label': '职场能量', 'icon': '职', 'desc': '压力管理 · 职业倦怠', 'scales': [
        {'name': 'CBI 哥本哈根职业倦怠', 'q': 19, 'tag': '职场·招牌'},
        {'name': 'PSS-10 压力知觉', 'q': 10, 'tag': '压力'},
        {'name': 'DASS-21 抑郁焦虑压力', 'q': 21, 'tag': '情绪'},
        {'name': 'K10 心理困扰', 'q': 10, 'tag': '情绪'},
        {'name': 'AUDIT 酒精使用筛查', 'q': 10, 'tag': '免费层'},
        {'name': 'MSPSS 领悟社会支持', 'q': 12, 'tag': '社会支持'},
    ], 'note': 'CBI 明确允许商用（须引 Borritz 2006）；AUDIT 不设付费解锁。'},
    {'name': '宝妈群体', 'label': '妈妈时光', 'icon': '妈', 'desc': '产后情绪 · 家庭关怀', 'scales': [
        {'name': 'Family APGAR 家庭关怀度', 'q': 5, 'tag': '家庭·招牌'},
        {'name': 'PHQ-9 抑郁筛查', 'q': 9, 'tag': '情绪'},
        {'name': 'GAD-7 焦虑筛查', 'q': 7, 'tag': '情绪'},
        {'name': 'K10 心理困扰', 'q': 10, 'tag': '情绪'},
        {'name': 'RAS 关系评估', 'q': 7, 'tag': '亲密关系'},
        {'name': 'MSPSS 领悟社会支持', 'q': 12, 'tag': '社会支持'},
    ], 'note': '后续补充 EPDS 爱丁堡产后抑郁量表（授权待评估）。'},
    {'name': '银发族', 'label': '银发岁月', 'icon': '银', 'desc': '情绪关怀 · 家庭支持', 'scales': [
        {'name': 'CES-D 流调中心抑郁', 'q': 20, 'tag': '情绪'},
        {'name': 'PHQ-9 抑郁筛查', 'q': 9, 'tag': '情绪'},
        {'name': 'GAD-7 焦虑筛查', 'q': 7, 'tag': '情绪'},
        {'name': 'Family APGAR 家庭关怀度', 'q': 5, 'tag': '家庭'},
        {'name': 'MSPSS 领悟社会支持', 'q': 12, 'tag': '社会支持'},
    ], 'note': '提供大字模式 + 单页单题；不主推成瘾与创伤量表。'},
]

counselors = [
    {'name': '林老师', 'title': '国家二级心理咨询师', 'tags': ['情绪', '职场压力'], 'serve': 328, 'rate': '98%', 'price': 299, 'color': '#7F77DD'},
    {'name': '陈老师', 'title': '注册心理师', 'tags': ['婚姻家庭', '亲子'], 'serve': 512, 'rate': '97%', 'price': 359, 'color': '#1D9E75'},
    {'name': '周老师', 'title': '国家二级心理咨询师', 'tags': ['青少年', '学习压力'], 'serve': 186, 'rate': '99%', 'price': 269, 'color': '#D85A30'},
]

daily_questions = [
    {'q': '今天你的心情更像哪种天气？', 'a': ['晴朗，心情不错', '多云，有点起伏', '小雨，需要缓缓', '雷阵雨，情绪很浓']},
    {'q': '如果给今天的自己一句话，你会说？', 'a': ['今天也辛苦了', '再坚持一下就好', '慢慢来没关系', '我需要一点空间']},
    {'q': '此刻你最想做的是？', 'a': ['找人聊聊天', '一个人静静', '出去走走', '先把事做完']},
]

data = {
    'quizzes': quizzes,
    'entertainment': entertainment,
    'audiences': audiences,
    'counselors': counselors,
    'daily': daily_questions,
}

html = r'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>拾光心理 · 小程序原型 v0.6</title>
<style>
:root{
  --bg:#f7f7f5; --card:#fff; --ink:#2c2c2a; --muted:#6b6a65; --line:#e8e7e2;
  --brand:#534AB7; --brand2:#7F77DD; --brandbg:#EEEDFE; --warn:#D85A30;
  --safe-bottom:env(safe-area-inset-bottom,0px);
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;padding:0;height:100%;background:#e9e9e6;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink)}
#phone{position:relative;width:100%;max-width:420px;height:100vh;max-height:860px;margin:0 auto;background:var(--bg);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 0 40px rgba(0,0,0,.08)}
.statusbar{height:34px;flex:0 0 34px;display:flex;align-items:center;justify-content:space-between;padding:0 18px;font-size:12px;color:var(--muted);background:var(--card);border-bottom:1px solid var(--line)}
.statusbar .brand{font-weight:500;color:var(--brand);letter-spacing:.5px}
.page{flex:1;overflow-y:auto;overflow-x:hidden;padding-bottom:24px}
.tabbar{flex:0 0 auto;display:flex;background:var(--card);border-top:1px solid var(--line);padding-bottom:var(--safe-bottom);z-index:10}
.tabbar .tab{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;height:56px;gap:3px;color:var(--muted);font-size:11px;cursor:pointer;user-select:none}
.tabbar .tab.active{color:var(--brand)}
.tabbar .tab .ic{width:22px;height:22px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:500;background:#f0efec;color:var(--muted)}
.tabbar .tab.active .ic{background:var(--brandbg);color:var(--brand)}
.tabbar .tab .dot{position:absolute;top:8px;right:calc(50% - 18px);width:7px;height:7px;border-radius:50%;background:var(--warn)}
.hd{padding:18px 18px 10px;display:flex;align-items:center;gap:10px}
.hd h1{font-size:20px;margin:0;font-weight:500}
.hd .sub{font-size:12px;color:var(--muted)}
.search{margin:0 18px 14px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:11px 14px;color:#9a9994;font-size:13px;display:flex;align-items:center;gap:8px}
.section{margin:0 18px 18px}
.section h2{font-size:15px;margin:0 0 4px;font-weight:500;display:flex;align-items:center;gap:8px}
.section h2 .bar{width:3px;height:14px;background:var(--brand);border-radius:2px}
.section .hint{font-size:11px;color:var(--muted);margin:0 0 10px}
.grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.quad{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 4px;text-align:center;cursor:pointer;transition:.15s}
.quad:active{transform:scale(.96);background:var(--brandbg)}
.quad .qi{width:38px;height:38px;margin:0 auto 7px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:500}
.quad .qt{font-size:12px;line-height:1.3}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:10px}
.daily{background:linear-gradient(135deg,#EEEDFE,#E6F1FB);border:1px solid #d8d5f5}
.daily .tag{display:inline-block;font-size:10px;color:var(--brand);background:#fff;border-radius:20px;padding:3px 9px;margin-bottom:8px}
.daily .t{font-size:15px;font-weight:500;margin-bottom:5px}
.daily .d{font-size:12px;color:var(--muted);line-height:1.5;margin-bottom:12px}
.btn{display:inline-flex;align-items:center;justify-content:center;background:var(--brand);color:#fff;border:none;border-radius:10px;padding:9px 20px;font-size:13px;cursor:pointer;font-weight:500}
.btn:active{opacity:.85}
.btn.ghost{background:#fff;color:var(--brand);border:1px solid var(--brand)}
.row{display:flex;align-items:center;gap:10px}
.row .grow{flex:1;min-width:0}
.mini{font-size:11px;color:var(--muted)}
.pro-entry{display:flex;align-items:center;gap:12px;cursor:pointer}
.pro-entry .pi{width:44px;height:44px;border-radius:12px;background:var(--brandbg);display:flex;align-items:center;justify-content:center;color:var(--brand);font-size:18px;font-weight:500}
.pro-entry .pt{font-size:14px;font-weight:500}
.pro-entry .pd{font-size:11px;color:var(--muted);margin-top:3px}
.counselor{display:flex;gap:10px;align-items:flex-start}
.counselor .av{width:44px;height:44px;border-radius:50%;flex:0 0 44px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:15px;font-weight:500}
.counselor .nm{font-size:13px;font-weight:500}
.counselor .ti{font-size:11px;color:var(--muted);margin:2px 0 5px}
.chip{display:inline-block;font-size:10px;color:var(--brand);background:var(--brandbg);border-radius:5px;padding:2px 6px;margin-right:4px}
.counselor .meta{font-size:11px;color:var(--muted);margin-top:5px}
.counselor .pr{font-size:14px;color:var(--warn);font-weight:500;white-space:nowrap}
.tabs{display:flex;gap:6px;margin:0 18px 14px;overflow-x:auto;padding-bottom:2px}
.tabs .t{flex:0 0 auto;padding:7px 13px;border-radius:20px;background:var(--card);border:1px solid var(--line);font-size:12px;cursor:pointer;white-space:nowrap}
.tabs .t.on{background:var(--brand);color:#fff;border-color:var(--brand)}
.bankgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}
.bank{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:13px 4px;text-align:center;cursor:pointer;transition:.15s}
.bank:active{transform:scale(.96)}
.bank .bi{width:40px;height:40px;margin:0 auto 7px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:500}
.bank .bn{font-size:12px}
.bank .bs{font-size:10px;color:var(--muted);margin-top:3px}
.scale{background:var(--card);border:1px solid var(--line);border-radius:11px;padding:12px;margin-bottom:8px;display:flex;align-items:center;gap:10px;cursor:pointer}
.scale:active{background:#faf9f6}
.scale .si{width:34px;height:34px;border-radius:9px;background:var(--brandbg);color:var(--brand);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:500;flex:0 0 34px}
.scale .sn{font-size:13px;font-weight:500}
.scale .sm{font-size:11px;color:var(--muted);margin-top:3px}
.scale .go{color:var(--brand);font-size:16px}
.note{background:#FAEEDA;border:1px solid #EF9F27;border-radius:10px;padding:10px 12px;font-size:11px;color:#633806;line-height:1.6;margin-bottom:12px}
.empty{text-align:center;padding:22px 10px;color:var(--muted);font-size:12px}
.empty .ei{font-size:26px;margin-bottom:8px;opacity:.5}
.subhd{display:flex;align-items:center;gap:8px;padding:14px 18px 10px}
.subhd .back{width:30px;height:30px;border-radius:9px;background:var(--card);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px}
.subhd h3{font-size:16px;margin:0;font-weight:500}
.quizinfo{margin:0 18px 14px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px}
.quizinfo .qt{font-size:17px;font-weight:500;margin-bottom:6px}
.quizinfo .qd{font-size:12px;color:var(--muted);line-height:1.6}
.quizinfo .qn{margin-top:12px;font-size:11px;color:var(--brand);background:var(--brandbg);display:inline-block;padding:4px 10px;border-radius:6px}
.prog{margin:0 18px 16px}
.prog .bar{height:5px;background:#e6e5e0;border-radius:3px;overflow:hidden}
.prog .bar i{display:block;height:100%;background:var(--brand);border-radius:3px;transition:width .25s}
.prog .txt{font-size:11px;color:var(--muted);margin-top:6px}
.qbox{margin:0 18px}
.qbox .q{font-size:17px;line-height:1.6;font-weight:500;margin-bottom:18px}
.qbox .qno{font-size:11px;color:var(--brand);margin-bottom:6px}
.opt{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:13px 15px;margin-bottom:10px;cursor:pointer;display:flex;align-items:center;gap:11px;transition:.15s}
.opt:active{transform:scale(.985);border-color:var(--brand);background:var(--brandbg)}
.opt .k{width:26px;height:26px;border-radius:8px;background:#f0efec;color:var(--muted);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:500;flex:0 0 26px}
.opt .ot{font-size:13px;line-height:1.5}
.result{margin:0 18px}
.result .hero{background:linear-gradient(135deg,#EEEDFE,#E1F5EE);border:1px solid #d8d5f5;border-radius:16px;padding:22px;text-align:center;margin-bottom:14px}
.result .rk{font-size:11px;color:var(--brand);letter-spacing:2px}
.result .rt{font-size:22px;font-weight:500;margin:8px 0}
.result .rd{font-size:13px;color:var(--muted);line-height:1.8;text-align:left;margin-top:14px}
.freelayer{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:12px}
.freelayer h4{font-size:13px;margin:0 0 10px;font-weight:500}
.factor{display:flex;align-items:center;gap:10px;margin-bottom:9px}
.factor .fn{font-size:12px;width:64px;flex:0 0 64px;color:var(--muted)}
.factor .fb{flex:1;height:7px;background:#efeeea;border-radius:4px;overflow:hidden}
.factor .fb i{display:block;height:100%;border-radius:4px}
.factor .fv{font-size:12px;width:30px;text-align:right;color:var(--muted)}
.vip{background:linear-gradient(135deg,#FAEEDA,#FAC775);border:1px solid #EF9F27;border-radius:14px;padding:16px;margin-bottom:12px}
.vip .vt{font-size:14px;font-weight:500;color:#412402;margin-bottom:4px}
.vip .vd{font-size:12px;color:#633806;line-height:1.6;margin-bottom:12px}
.vip .vp{font-size:18px;font-weight:500;color:#993C1D}
.cnsl{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:12px}
.cnsl h4{font-size:13px;margin:0 0 12px;font-weight:500}
.msg{background:var(--card);border:1px solid var(--line);border-radius:11px;padding:13px;margin-bottom:8px;display:flex;gap:11px;align-items:center}
.msg .mi{width:40px;height:40px;border-radius:50%;flex:0 0 40px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px}
.msg .mn{font-size:13px;font-weight:500}
.msg .mp{font-size:11px;color:var(--muted);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.msg .mt{font-size:10px;color:var(--muted);margin-left:auto;align-self:flex-start}
.me-hd{background:linear-gradient(135deg,#534AB7,#7F77DD);margin:0;padding:22px 18px;color:#fff;display:flex;align-items:center;gap:13px}
.me-hd .av{width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:20px}
.me-hd .nn{font-size:17px;font-weight:500}
.me-hd .md{font-size:11px;opacity:.8;margin-top:4px}
.melist{margin:14px 18px 0}
.meitem{background:var(--card);border:1px solid var(--line);border-radius:11px;padding:13px 15px;margin-bottom:8px;display:flex;align-items:center;gap:11px;font-size:13px}
.meitem .ico{width:28px;height:28px;border-radius:8px;background:var(--brandbg);display:flex;align-items:center;justify-content:center;color:var(--brand);font-size:13px}
.toast{position:absolute;left:50%;bottom:74px;transform:translateX(-50%);background:rgba(44,44,42,.92);color:#fff;padding:9px 17px;border-radius:20px;font-size:12px;z-index:50;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap}
.toast.show{opacity:1}
.badge{display:inline-block;font-size:10px;background:var(--warn);color:#fff;border-radius:5px;padding:2px 6px;margin-left:6px}
/* ===== 视觉增强层：保留布局，增加质感与层次 ===== */
:root{
  --brand-deep:#3F3786; --brand-soft:#8B83E8; --warm:#FF9A5C;
  --sh-sm:0 2px 9px rgba(63,55,134,.06); --sh-md:0 6px 18px rgba(63,55,134,.09);
}
#phone{background:linear-gradient(180deg,#faf9ff 0%,var(--bg) 300px)}
.hd{position:relative;padding:20px 18px 12px}
.hd::after{content:"";position:absolute;right:-26px;top:-34px;width:130px;height:130px;border-radius:50%;background:radial-gradient(circle,rgba(127,119,221,.16),transparent 70%);pointer-events:none}
.hd h1{font-size:22px;font-weight:650;letter-spacing:.5px;background:linear-gradient(100deg,#3F3786,#7F77DD 62%,#FF9A5C);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.hd .sub{margin-top:3px;letter-spacing:.2px}
.search{box-shadow:var(--sh-sm);border-color:transparent}
.section h2{font-size:15.5px;font-weight:600}
.section h2 .bar{width:4px;height:15px;background:linear-gradient(180deg,#8B83E8,#534AB7);box-shadow:0 1px 4px rgba(83,74,183,.3)}
.quad{border-color:transparent;box-shadow:var(--sh-sm);padding:14px 4px;transition:transform .18s,box-shadow .18s}
.quad:hover{transform:translateY(-3px);box-shadow:var(--sh-md)}
.quad .qi{box-shadow:0 3px 10px rgba(0,0,0,.06)}
.card{border-color:transparent;box-shadow:var(--sh-sm)}
.daily{background:linear-gradient(120deg,#EEEDFE 0%,#E6F1FB 55%,#FFF0E4 100%);border-color:transparent;box-shadow:var(--sh-md);position:relative;overflow:hidden}
.daily::before{content:"";position:absolute;right:-24px;top:-26px;width:112px;height:112px;border-radius:50%;background:rgba(255,255,255,.45)}
.daily .tag{box-shadow:0 2px 6px rgba(83,74,183,.12);position:relative}
.btn{box-shadow:0 4px 12px rgba(83,74,183,.28);background:linear-gradient(100deg,#534AB7,#7F77DD)}
.btn.ghost{box-shadow:none}
.bank{border-color:transparent;box-shadow:var(--sh-sm);transition:transform .18s,box-shadow .18s}
.bank:hover{transform:translateY(-3px);box-shadow:var(--sh-md)}
.bank.sel{box-shadow:0 0 0 2px var(--brand),var(--sh-md)}
.bank.sel .bn{color:var(--brand);font-weight:600}
.bank .bi{box-shadow:0 3px 8px rgba(0,0,0,.05)}
.tabs .t{box-shadow:var(--sh-sm);border-color:transparent}
.tabs .t.on{box-shadow:0 4px 12px rgba(83,74,183,.28);background:linear-gradient(100deg,#534AB7,#7F77DD)}
.scale{border-color:transparent;box-shadow:var(--sh-sm)}
.result .hero{background:linear-gradient(135deg,#EEEDFE,#E1F5EE 60%,#FFF0E4);box-shadow:var(--sh-md);border-color:transparent;position:relative;overflow:hidden}
.result .hero::after{content:"";position:absolute;left:-30px;bottom:-42px;width:124px;height:124px;border-radius:50%;background:rgba(255,255,255,.4)}
.counselor .av,.msg .mi{box-shadow:0 3px 10px rgba(0,0,0,.12)}
.tabbar{box-shadow:0 -4px 18px rgba(63,55,134,.07)}
.tabbar .tab.active .ic{box-shadow:0 2px 8px rgba(83,74,183,.2)}
.me-hd{background:linear-gradient(120deg,#534AB7,#7F77DD 60%,#9A8FE8);position:relative;overflow:hidden}
.me-hd::after{content:"";position:absolute;right:-40px;top:-50px;width:160px;height:160px;border-radius:50%;background:rgba(255,255,255,.1)}
.note,.opt{box-shadow:var(--sh-sm)}
.opt:active{box-shadow:0 2px 8px rgba(83,74,183,.18)}
.prog .bar{background:#eceaf6}
.prog .bar i{background:linear-gradient(90deg,#8B83E8,#534AB7)}
.vip{box-shadow:var(--sh-md)}
/* 人生阶段 · 单列时间轴 */
.stageflow{margin:4px 0 4px}
.stagerow{display:flex;align-items:stretch;gap:10px;min-height:76px}
.sfrail{position:relative;flex:0 0 18px;display:flex;justify-content:center}
.sfline{position:absolute;left:50%;top:0;bottom:0;width:2px;transform:translateX(-50%);background:var(--line)}
.stagerow.last .sfline{display:none}
.sfdot{position:absolute;top:22px;left:50%;transform:translateX(-50%);width:14px;height:14px;border-radius:50%;border:2px solid;background:var(--card);display:flex;align-items:center;justify-content:center;z-index:1}
.sfdot i{width:5px;height:5px;border-radius:50%;display:block}
.sfcard{flex:1;min-width:0;position:relative;display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid transparent;border-radius:14px;padding:11px 12px;margin-bottom:10px;box-shadow:var(--sh-sm);cursor:pointer;transition:transform .18s,box-shadow .18s}
.sfcard:hover{transform:translateY(-2px);box-shadow:var(--sh-md)}
.stagerow.sel .sfcard{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent),var(--sh-md)}
.sfic{width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600;flex:0 0 36px}
.sftxt{flex:1;min-width:0}
.sftop{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sfstage{font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;white-space:nowrap}
.sfnm{font-size:13px;font-weight:600}
.sfds{font-size:10px;color:var(--muted);margin-top:3px;line-height:1.4}
.sfmeta{display:flex;align-items:center;gap:8px;margin-top:6px}
.sfpr{font-size:9px;font-weight:600;color:#A32E6B;background:#FBEAF0;border-radius:20px;padding:2px 7px}
.sftt{font-size:9px;color:var(--muted)}
.sfgo{font-size:18px;flex:0 0 auto}
.ad-check{position:absolute;right:10px;top:10px;width:16px;height:16px;border-radius:50%;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center}
.scale-tag{font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;white-space:nowrap;margin-left:auto}
.tag-core{background:#FBEAF0;color:#A32E6B}
.tag-common{background:var(--card);color:var(--muted)}
</style>
</head>
<body>
<div id="phone">
  <div class="statusbar"><span>9:41</span><span class="brand">拾光心理 seeksoul</span><span>●●●</span></div>
  <div class="page" id="page"></div>
  <div class="toast" id="toast"></div>
  <div class="tabbar" id="tabbar"></div>
</div>
<script>
const D=__DATA__;
const $=id=>document.getElementById(id);
const page=$('page'),tabbar=$('tabbar'),toast=$('toast');
let curTab='home', stack=[], toastTimer;

function showToast(t){toast.textContent=t;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),1600)}

const TABS=[
 {id:'home',name:'首页',ic:'家'},
 {id:'cat',name:'分类',ic:'类'},
 {id:'msg',name:'消息',ic:'信'},
 {id:'me',name:'我的',ic:'我'},
];
function renderTabs(){
 tabbar.innerHTML=TABS.map(t=>`<div class="tab ${t.id===curTab?'active':''}" onclick="go('${t.id}')">
   <div class="ic">${t.ic}</div><div>${t.name}</div>${t.id==='msg'?'<span class="dot"></span>':''}</div>`).join('');
}
function go(tab){curTab=tab;stack=[];renderTabs();render()}

function render(){
 renderTabs();
 if(stack.length){renderStackTop();return}
 ({home:renderHome,cat:renderCat,msg:renderMsg,me:renderMe})[curTab]();
}
function nav(view){stack.push(view);render()}
function back(){stack.pop();render()}
function renderStackTop(){const v=stack[stack.length-1];v.render()}

/* ---------- 首页 ---------- */
function renderHome(){
 const quads=[
  {n:'人格探索',i:'格',c:'#EEEDFE',ic:'#534AB7',a:()=>go('cat')},
  {n:'职业兴趣',i:'业',c:'#E6F1FB',ic:'#185FA5',a:()=>go('cat')},
  {n:'性格社交',i:'交',c:'#FAECE7',ic:'#D85A30',a:()=>{go('cat');setTimeout(()=>{catSub='ent';renderCat()},0)}},
  {n:'自我成长',i:'长',c:'#E1F5EE',ic:'#0F6E56',a:()=>{go('cat');setTimeout(()=>{catSub='pro';renderCat()},0)}},
 ];
 page.innerHTML=`
  <div class="hd"><div><h1>拾光心理</h1><div class="sub">看见自己，从一次轻松的探索开始</div></div></div>
  <div class="search">🔍 &nbsp;搜索测评 / 量表 / 主题</div>
  <div class="section"><h2><span class="bar"></span>想测什么</h2><p class="hint">从一个小问题开始，了解此刻的自己</p>
   <div class="grid4">${quads.map((q,i)=>`<div class="quad" onclick="homeQuad(${i})"><div class="qi" style="background:${q.c};color:${q.ic}">${q.i}</div><div class="qt">${q.n}</div></div>`).join('')}</div>
  </div>
  <div class="section"><h2><span class="bar"></span>每日一测</h2>
   <div class="card daily"><span class="tag">今日 · 1 分钟</span><div class="t">${D.daily[0].q}</div><div class="d">每天一个小问题，答完给你一句话。不打分、不贴标签。</div><button class="btn" onclick="startDaily()">开始今日一测</button></div>
  </div>
  <div class="section"><h2><span class="bar"></span>轻松测一测</h2><p class="hint">原创趣味测评 · 几步出结果</p>
   ${D.quizzes.map(q=>`<div class="card" style="cursor:pointer" onclick="startQuiz('${q.id}')"><div class="row"><div class="grow"><div style="font-size:14px;font-weight:500">${q.title}</div><div class="mini" style="margin-top:5px">${q.desc}</div></div><div style="color:var(--brand);font-size:18px">›</div></div></div>`).join('')}
  </div>
  <div class="section"><h2><span class="bar"></span>专业测评</h2>
   <div class="card pro-entry" onclick="go('cat');setTimeout(()=>{catSub='pro';renderCat()},0)"><div class="pi">专</div><div class="grow"><div class="pt">专业量表中心</div><div class="pd">按人群分层 · 免费作答 · 专业报告</div></div><div style="color:var(--brand);font-size:18px">›</div></div>
  </div>
  <div class="section"><h2><span class="bar"></span>找咨询师</h2><p class="hint">资质审核通过 · 真实服务</p>
   ${D.counselors.map(c=>`<div class="card counselor"><div class="av" style="background:${c.color}">${c.name[0]}</div><div class="grow"><div class="nm">${c.name}</div><div class="ti">${c.title}</div><div>${c.tags.map(t=>`<span class="chip">${t}</span>`).join('')}</div><div class="meta">服务 ${c.serve} 人 · 好评 ${c.rate}</div></div><div style="text-align:right"><div class="pr">¥${c.price}</div><button class="btn ghost" style="margin-top:6px;padding:5px 12px;font-size:11px" onclick="showToast('已进入「${c.name}」服务页（原型）')">看看</button></div></div>`).join('')}
  </div>`;
}
function homeQuad(i){
 const acts=[()=>{go('cat');setTimeout(()=>{catSub='ent';renderCat()},0)},()=>{go('cat');setTimeout(()=>{catSub='pro';renderCat()},0)},()=>{go('cat');setTimeout(()=>{catSub='ent';renderCat()},0)},()=>{go('cat');setTimeout(()=>{catSub='pro';renderCat()},0)}];
 acts[i]();
}

/* ---------- 分类页 ---------- */
let catSub='ent', entFilter=null, audFilter=null;
const PRIMARY_MAP={'中小学群体':['Family APGAR 家庭关怀度'],'大学生群体':['PHQ-9 抑郁筛查','GAD-7 焦虑筛查'],'职场群体':['CBI 哥本哈根职业倦怠','AUDIT 酒精使用筛查'],'宝妈群体':['RAS 关系评估','Family APGAR 家庭关怀度'],'银发族':['CES-D 流调中心抑郁','Family APGAR 家庭关怀度']};
function renderCat(){
 page.innerHTML=`
  <div class="hd"><h1>分类</h1></div>
  <div class="tabs">
   <div class="t ${catSub==='ent'?'on':''}" onclick="setCat('ent')">趣味测评</div>
   <div class="t ${catSub==='pro'?'on':''}" onclick="setCat('pro')">专业量表</div>
  </div>
  <div id="catBody"></div>`;
 renderCatBody();
}
function setCat(sub){catSub=sub;entFilter=null;audFilter=null;renderCat()}
function renderCatBody(){
 const b=$('catBody');if(!b)return;
 if(catSub==='ent'){
  b.innerHTML=`<div class="section"><p class="hint">选一个分类开始探索 · 再点一次可看全部 · 趣味参考非诊断</p>
   <div class="bankgrid" style="grid-template-columns:repeat(4,1fr)">
    ${D.entertainment.map(e=>`<div class="bank ${entFilter===e.name?'sel':''}" onclick="setEntFilter('${e.name}')"><div class="bi" style="background:${e.color}">${e.icon}</div><div class="bn">${e.name}</div><div class="bs">${e.quizzes.length?e.quizzes.length+' 套':'敬请期待'}</div></div>`).join('')}
   </div>
   <div id="quizList" style="margin-top:14px"></div>
   <div class="note" style="margin-top:6px">题库未填满的分类显示"敬请期待"空状态（C1a-04），不展示残缺题目。</div></div>`;
  renderQuizList();
 }else{
  const th=[{c:'#0F6E56',t:'#E1F5EE'},{c:'#185FA5',t:'#E6F1FB'},{c:'#D85A30',t:'#FAECE7'},{c:'#A32E6B',t:'#FBEAF0'},{c:'#93610A',t:'#FAEEDA'}];
  b.innerHTML=`<div class="section"><p class="hint">从少年到银发，每个阶段都有适合你的量表 · 免费作答</p>
   <div class="stageflow">
    ${D.audiences.map((a,i)=>`<div class="stagerow ${i===4?'last':''} ${audFilter===i?'sel':''}" style="--accent:${th[i].c}">
      <div class="sfrail"><div class="sfline"></div><div class="sfdot" style="background:${th[i].t};border-color:${th[i].c}"><i style="background:${th[i].c}"></i></div></div>
      <div class="sfcard" onclick="setAud(${i})">
        ${audFilter===i?`<div class="ad-check" style="background:${th[i].c}">✓</div>`:''}
        <div class="sfic" style="background:${th[i].t};color:${th[i].c}">${a.icon}</div>
        <div class="sftxt"><div class="sftop"><span class="sfstage" style="background:${th[i].t};color:${th[i].c}">阶段 ${i+1}</span><span class="sfnm">${a.label}</span></div><div class="sfds">${a.desc}</div><div class="sfmeta"><span class="sfpr">${(PRIMARY_MAP[a.name]||[]).length} 个重点</span><span class="sftt">共 ${a.scales.length} 个量表</span></div></div>
        <div class="sfgo" style="color:${th[i].c}">›</div>
      </div>
    </div>`).join('')}
   </div>
   <div id="audList" style="margin-top:12px"></div></div>`;
  renderAudList();
 }
}
function setEntFilter(name){entFilter=(entFilter===name?null:name);renderCatBody()}
function setAud(i){audFilter=(audFilter===i?null:i);renderCatBody()}
function renderQuizList(){
 const box=$('quizList');if(!box)return;
 let list;
 if(entFilter===null){
  list=D.quizzes.map(q=>({quiz:q,cat:'全部'}));
 }else{
  const e=D.entertainment.find(x=>x.name===entFilter);
  const ids=e?e.quizzes:[];
  list=ids.map(id=>D.quizzes.find(q=>q.id===id)).filter(Boolean).map(q=>({quiz:q,cat:entFilter}));
 }
 if(!list.length){
  box.innerHTML=`<div class="card empty"><div class="ei">◌</div><div>${entFilter} · 敬请期待</div><div class="mini" style="margin-top:6px">题库正在补充中</div></div>`;
  return;
 }
 box.innerHTML=`<div class="mini" style="margin-bottom:8px">${entFilter===null?'为你推荐 · '+list.length+' 套':entFilter+' · '+list.length+' 套'}</div>`+
  list.map(({quiz:q,cat})=>`<div class="card" style="cursor:pointer" onclick="startQuiz('${q.id}')"><div class="row"><div class="grow"><div style="font-size:14px;font-weight:500">${q.title}</div><div class="mini" style="margin-top:5px">${q.desc}</div><div style="margin-top:7px"><span class="chip">${cat}</span><span class="mini">${q.questions.length} 题题库 · 4-7 步出结果</span></div></div><div style="color:var(--brand);font-size:18px">›</div></div></div>`).join('');
}
function renderAudList(){
 const box=$('audList');if(!box)return;
 const primaryMap=PRIMARY_MAP;
 const list=audFilter===null?D.audiences:[D.audiences[audFilter]];
 box.innerHTML=list.map((a,idx)=>{
  const prim=primaryMap[a.name]||[];
  const ordered=[...a.scales].sort((x,y)=>Number(prim.includes(y.name))-Number(prim.includes(x.name)));
  return `<div class="card"><div class="row" style="margin-bottom:10px"><div class="pi" style="width:36px;height:36px;border-radius:10px;background:var(--brandbg);color:var(--brand);display:flex;align-items:center;justify-content:center;font-weight:500">${a.icon}</div><div class="grow"><div class="mini">阶段 ${idx+1} · ${a.label}</div><div style="font-size:14px;font-weight:500">${a.desc}</div></div></div>
  ${ordered.map(s=>`<div class="scale" onclick="startScale('${s.name}',${s.q},'${a.name}')"><div class="si">量</div><div class="grow"><div class="sn">${s.name}</div><div class="sm">${s.q} 题 · ${s.tag}</div></div><span class="scale-tag ${prim.includes(s.name)?'tag-core':'tag-common'}">${prim.includes(s.name)?'本阶段重点':'通用'}</span><div class="go">›</div></div>`).join('')}
  <div class="note" style="margin:6px 0 0">${a.note}</div></div>`;
 }).join('');
}
function openEnt(name){
 const e=D.entertainment.find(x=>x.name===name);
 if(!e||!e.quizzes||!e.quizzes.length){showToast(name+'：敬请期待');return}
 const q=D.quizzes.find(x=>x.id===e.quizzes[0]);
 if(!q){showToast(name+'：敬请期待');return}
 nav({name:'quiz',render:()=>renderQuizStart(q)});
}

/* ---------- 每日一测 ---------- */
function startDaily(){
 const d=D.daily[0];
 nav({name:'daily',render:()=>{
  page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>每日一测</h3></div>
   <div class="quizinfo"><div class="qt">${d.q}</div><div class="qd">凭第一感觉选就好，没有标准答案。</div></div>
   <div class="qbox">${d.a.map((a,i)=>`<div class="opt" onclick="afterDaily()"><div class="k">${'ABCD'[i]}</div><div class="ot">${a}</div></div>`).join('')}</div>`;
 }});
}
function afterDaily(){
 nav({name:'dailyResult',render:()=>{
  page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>今日回应</h3></div>
   <div class="result"><div class="hero"><div class="rk">今日的一句</div><div class="rt">慢慢来，也没关系</div><div class="rd">情绪没有对错，看见它，就已经是在照顾自己。明天还有一道新的小问题。</div></div>
   <div class="card" style="text-align:center"><div class="mini" style="margin-bottom:10px">想把这份感觉做成一张卡片吗？</div><button class="btn ghost" onclick="showToast('分享卡已生成（原型）')">生成分享卡</button> <button class="btn" onclick="back();showToast('已带你去完整测试')">做完整测试</button></div></div>`;
 }});
}

/* ---------- 娱乐分支答题 ---------- */
let quizState=null;
function startQuiz(id){const q=D.quizzes.find(x=>x.id===id);nav({name:'quiz',render:()=>renderQuizStart(q)})}
function renderQuizStart(q){
 page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>趣味测评</h3></div>
  <div class="quizinfo"><div class="qt">${q.title}</div><div class="qd">${q.desc}</div><div class="qn">${q.questions.length} 题题库 · 实际走 4-7 题 · 约 3 分钟</div>
  <div class="note" style="margin:12px 0 0">本测试为趣味参考，不构成心理诊断（C1a-05）</div></div>
  <div class="section"><button class="btn" style="width:100%" onclick="beginQuiz('${q.id}')">开始测试</button></div>`;
}
function beginQuiz(id){
 const q=D.quizzes.find(x=>x.id===id);
 quizState={quiz:q,cur:'1',path:[],history:[]};
 nav({name:'answering',render:renderQuestion});
}
function renderQuestion(){
 const {quiz,cur}=quizState;
 const idx=parseInt(cur)-1;
 const item=quiz.questions[idx];
 if(!item){showToast('题目跳转异常');back();return}
 const keys=Object.keys(item.answers);
 page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>${quiz.title}</h3></div>
  <div class="prog"><div class="bar"><i style="width:${Math.min(100,(idx+1)/7*100)}%"></i></div><div class="txt">第 ${idx+1} 题 · 凭第一感觉选择</div></div>
  <div class="qbox"><div class="qno">Q${idx+1}</div><div class="q">${item.q}</div>
  ${keys.map((k,i)=>`<div class="opt" onclick="answer('${k}')"><div class="k">${k}</div><div class="ot">${item.answers[k].title}</div></div>`).join('')}</div>
  <div class="note" style="margin:14px 18px">选中答案后自动进入下一题 · 可返回上一题修改</div>
  ${quizState.history.length?'<div class="section"><button class="btn ghost" style="width:100%" onclick="prevQuestion()">‹ 上一题</button></div>':''}`;
}
function answer(k){
 const st=quizState;const item=st.quiz.questions[parseInt(st.cur)-1];
 const next=item.answers[k].next;
 st.history.push(st.cur);
 st.path.push({q:st.cur,a:k});
 if(/^[A-F]$/.test(next)){
  nav({name:'result',render:()=>renderResult(next)});
 }else{
  st.cur=next;render();
 }
}
function prevQuestion(){
 const st=quizState;
 if(!st||!st.history.length){showToast('已经是第一题');return}
 st.cur=st.history.pop();
 st.path.pop();
 render();
}
function renderResult(key){
 const {quiz,path}=quizState;
 const r=quiz.results[key]||quiz.results.A;
 page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>你的结果</h3></div>
  <div class="result"><div class="hero"><div class="rk">你的类型</div><div class="rt">${r.title}</div><div class="mini">走完 ${path.length} 题</div><div class="rd">${r.desc}</div></div>
  <div class="note">趣味参考，非心理诊断。若想更科学地了解自己，可做专业量表。</div>
  ${quiz.hook?`<div class="vip"><div class="vt">想更准确地了解自己？</div><div class="vd">${quiz.hook.desc||'专业量表提供因子分与自评参考，帮助你进一步觉察。'}</div><button class="btn" onclick="go('cat');setTimeout(()=>{catSub='pro';renderCat()},0)">看看专业量表</button></div>`:''}
  <div class="card"><button class="btn ghost" style="width:100%" onclick="showToast('结果分享卡已生成（原型）')">生成分享卡</button> <button class="btn ghost" style="width:100%;margin-top:8px" onclick="beginQuiz('${quiz.id}')">再测一次</button></div></div>`;
}

/* ---------- 专业量表答题（简版演示） ---------- */
const SCALE_DEMO=[
 '最近两周，做事提不起劲或没有兴趣的频率？',
 '感到紧张、焦虑或急切的频率？',
 '睡眠出现问题（入睡难 / 易醒 / 睡太多）的频率？',
 '觉得情绪低落、沮丧或绝望的频率？'
];
const SCALE_OPTS=['完全没有','有几天','一半以上天数','几乎每天'];
let scaleState=null;
function startScale(name,totalQ,audience){
 scaleState={name,totalQ,audience,answers:[],idx:0};
 nav({name:'scaleQ',render:renderScaleQ});
}
function renderScaleQ(){
 const st=scaleState;const q=SCALE_DEMO[st.idx%SCALE_DEMO.length];
 page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>${st.name}</h3></div>
  <div class="prog"><div class="bar"><i style="width:${(st.idx+1)/Math.min(st.totalQ,4)*100}%"></i></div><div class="txt">演示 ${st.idx+1} / ${Math.min(st.totalQ,4)} 题（完整版 ${st.totalQ} 题）</div></div>
  <div class="qbox"><div class="qno">第 ${st.idx+1} 题</div><div class="q">${q}</div>
  ${SCALE_OPTS.map((o,i)=>`<div class="opt" onclick="scaleAnswer(${i})"><div class="k">${'ABCD'[i]}</div><div class="ot">${o}</div></div>`).join('')}</div>
  <div class="note" style="margin:14px 18px">选中答案后自动进入下一题 · 专业量表全部题目免费作答，不设每周次数限制（C1-06 / P1-08）</div>
  ${st.idx>0?'<div class="section"><button class="btn ghost" style="width:100%" onclick="prevScale()">‹ 上一题</button></div>':''}`;
}
function scaleAnswer(v){
 const st=scaleState;st.answers.push(v);st.idx++;
 if(st.idx>=Math.min(st.totalQ,4)){nav({name:'proReport',render:()=>renderProReport(st)})}else{render()}
}
function prevScale(){
 const st=scaleState;
 if(!st||st.idx<=0){showToast('已经是第一题');return}
 st.idx--;st.answers.pop();render();
}
function renderProReport(st){
 const factors=[['情绪困扰',62,'#E24B4A'],['焦虑倾向',48,'#EF9F27'],['压力知觉',71,'#7F77DD'],['社会支持',35,'#1D9E75']];
 page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>${st.name} · 报告</h3></div>
  <div class="result">
  <div class="freelayer"><h4>免费层 · 因子分概览</h4>
   ${factors.map(f=>`<div class="factor"><div class="fn">${f[0]}</div><div class="fb"><i style="width:${f[1]}%;background:${f[2]}"></i></div><div class="fv">${f[1]}</div></div>`).join('')}
   <div class="mini" style="margin-top:10px">以上为自评倾向参考，非医疗诊断（G-21/G-22）</div></div>
  <div class="vip"><div class="vt">解锁完整解读 ¥9.9 <span class="badge">新客首单</span></div><div class="vd">含各维度详细解读、个性化建议与行动指引。标准价 ¥29.9。</div><button class="btn" style="background:#993C1D" onclick="showToast('已触发解锁流程（原型：P1 / P2）')">解锁完整解读</button></div>
  <div class="cnsl"><h4>需要有人一起看看这份报告？</h4>
   ${D.counselors.slice(0,2).map(c=>`<div class="row" style="margin-bottom:8px"><div class="av" style="width:34px;height:34px;flex:0 0 34px;border-radius:50%;background:${c.color};display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px">${c.name[0]}</div><div class="grow"><div class="nm">${c.name}</div><div class="ti">${c.title} · 擅长 ${c.tags.join(' / ')}</div></div></div>`).join('')}
   <button class="btn ghost" style="width:100%;margin-top:8px" onclick="showToast('已进入咨询师服务页（C1b-06 核心转化位）')">找咨询师解读</button></div>
  <div class="note">高风险状态下只保留中性服务入口，不展示解锁弹窗与优惠（P1-04 / C1b-07）</div></div>`;
}

/* ---------- 专业量表报告页（旧入口保留兼容） ---------- */
function openProfessional(name){
 nav({name:'proReport',render:()=>{
  const factors=[['情绪困扰',62,'#E24B4A'],['焦虑倾向',48,'#EF9F27'],['压力知觉',71,'#7F77DD'],['社会支持',35,'#1D9E75']];
  page.innerHTML=`<div class="subhd"><div class="back" onclick="back()">‹</div><h3>${name}</h3></div>
   <div class="result">
   <div class="freelayer"><h4>免费层 · 因子分概览</h4>
    ${factors.map(f=>`<div class="factor"><div class="fn">${f[0]}</div><div class="fb"><i style="width:${f[1]}%;background:${f[2]}"></i></div><div class="fv">${f[1]}</div></div>`).join('')}
    <div class="mini" style="margin-top:10px">以上为自评倾向参考，非医疗诊断（G-21/G-22）</div></div>
   <div class="vip"><div class="vt">解锁完整解读 ¥9.9 <span class="badge">新客首单</span></div><div class="vd">含各维度详细解读、个性化建议与行动指引。标准价 ¥29.9。</div><button class="btn" style="background:#993C1D" onclick="showToast('已触发解锁流程（原型：P1 / P2）')">解锁完整解读</button></div>
   <div class="cnsl"><h4>需要有人一起看看这份报告？</h4><div class="row">
    ${D.counselors.slice(0,2).map(c=>`<div class="grow"><div class="nm">${c.name}</div><div class="ti">${c.title}</div><div class="meta">擅长 ${c.tags.join(' / ')}</div></div>`).join('')}
   </div><button class="btn ghost" style="width:100%;margin-top:10px" onclick="showToast('已进入咨询师服务页（C1b-06 核心转化位）')">找咨询师解读</button></div>
   <div class="note">高风险状态下只保留中性服务入口，不展示解锁弹窗与优惠（P1-04 / C1b-07）</div></div>`;
 }});
}

/* ---------- 消息 ---------- */
function renderMsg(){
 page.innerHTML=`<div class="hd"><h1>消息</h1></div>
  <div class="section">
  ${D.counselors.map((c,i)=>`<div class="msg"><div class="mi" style="background:${c.color}">${c.name[0]}</div><div class="grow"><div class="mn">${c.name}</div><div class="mp">${['好的，我们下次咨询继续聊这个话题。','报告我收到了，我们约个时间解读吧。','这周先记录一下情绪变化，好吗？'][i]}</div></div><div class="mt">${['10:24','昨天','周三'][i]}</div></div>`).join('')}
  <div class="msg"><div class="mi" style="background:#888780">系</div><div class="grow"><div class="mn">系统通知</div><div class="mp">你的测评报告已生成，点击查看</div></div><div class="mt">今天</div></div>
  </div>`;
}

/* ---------- 我的 ---------- */
function renderMe(){
 const items=[['📋','我的报告','查看已完成测评'],['📅','我的预约','咨询订单与排期'],['👤','我的咨询师','已服务咨询师'],['⚙️','设置','账号与隐私']];
 page.innerHTML=`<div class="me-hd"><div class="av">拾</div><div><div class="nn">拾光用户</div><div class="md">自评参考 · 记录每一次自我觉察</div></div></div>
  <div class="melist">${items.map(i=>`<div class="meitem" onclick="showToast('${i[1]}（原型）')"><div class="ico">${i[0]}</div><div class="grow">${i[1]}</div><div class="mini">${i[2]} ›</div></div>`).join('')}
  <div class="note" style="margin-top:14px">底部导航固定 4 Tab：首页 / 分类 / 消息 / 我的。内容超出可滚动（C4-05）。</div></div>`;
}

render();
</script>
</body>
</html>
'''

html = html.replace('__DATA__', json.dumps(data, ensure_ascii=False))

os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(html)
print('WROTE', OUT, len(html), 'chars')
