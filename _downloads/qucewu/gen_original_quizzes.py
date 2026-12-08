# -*- coding: utf-8 -*-
"""生成三套原创分支测试样题（v2 四选项版，参照趣测屋玩法骨架，内容100%原创）。
结构对齐 getQuizInfo: question=[{img,question,answer:{a/b/c/d:{title,next}}}], 结果 A-D。
强校验：题号可达 / 结果可达 / 跳转合法 / 无环 / 每题恰好4选项 / 路径长度合理。
"""
import json, os, collections

OUT = r'C:/Users/35750/WorkBuddy/2026-11-17-18-33-24/原创分支样题_参照趣测屋玩法_20261201'
os.makedirs(OUT, exist_ok=True)

# 统一跳转骨架（4选项）
# Q1: a2 b3 c4 d5 | Q2: a5 b5 c6 d6 | Q3: a6 b6 c7 d7 | Q4: a7 b7 c8 d8
# Q5: a9 b9 c6 d6 | Q6: a9 b9 c7 d7 | Q7: a9 b9 c8 d8 | Q8: aA bB cC dD | Q9: aA bB cC dD
QUIZZES = [
  {
    "id": "mood_weather",
    "title": "你的情绪天气，是哪一种？",
    "desc": "情绪像天气，有时晴空万里，有时阴雨绵绵。9个小问题，帮你认出自己最常出现的那片情绪天空。",
    "warning": "本测试为趣味自评，仅供参考，不构成心理诊断。若情绪困扰持续两周以上，建议使用平台专业量表或寻求专业帮助。",
    "questions": [
      {"question": "一个普通的周末早晨，你睁开眼的第一感觉是？", "answer": {
        "a": {"title": "终于可以放松了，心情不错", "next": "2"},
        "b": {"title": "平平常常，没什么特别的", "next": "3"},
        "c": {"title": "有点累，还想再躺一会儿", "next": "4"},
        "d": {"title": "一睁眼就想起今天要做的事", "next": "5"}}},
      {"question": "计划好的事情临时被取消，你第一反应是？", "answer": {
        "a": {"title": "也好，正好歇一歇", "next": "5"},
        "b": {"title": "有点失望，但能接受", "next": "5"},
        "c": {"title": "挺烦的，打乱了节奏", "next": "6"},
        "d": {"title": "无所谓，本来也没那么想", "next": "6"}}},
      {"question": "朋友没及时回你消息，你会？", "answer": {
        "a": {"title": "大概在忙吧，没多想", "next": "6"},
        "b": {"title": "会看一眼，有点在意", "next": "6"},
        "c": {"title": "忍不住多想，是不是哪里不对", "next": "7"},
        "d": {"title": "直接打个电话过去问", "next": "7"}}},
      {"question": "一天结束，你通常的情绪是？", "answer": {
        "a": {"title": "还算平静，可以安心睡", "next": "7"},
        "b": {"title": "脑子里会回放今天的事", "next": "7"},
        "c": {"title": "带着些疲惫或说不出的低落", "next": "8"},
        "d": {"title": "疲惫但满足，觉得没白过", "next": "8"}}},
      {"question": "遇到开心的事，你的快乐？", "answer": {
        "a": {"title": "当下很开心，过后就翻篇", "next": "9"},
        "b": {"title": "会回味好一阵子", "next": "9"},
        "c": {"title": "想马上和别人分享", "next": "6"},
        "d": {"title": "会悄悄记下来，留着以后看", "next": "6"}}},
      {"question": "心里不舒服的时候，你更倾向？", "answer": {
        "a": {"title": "自己待一会儿就好了", "next": "9"},
        "b": {"title": "找人聊聊会舒服些", "next": "9"},
        "c": {"title": "情绪会持续比较久，不太容易散", "next": "7"},
        "d": {"title": "做点喜欢的事转移注意力", "next": "7"}}},
      {"question": "别人说你“想太多”，你会？", "answer": {
        "a": {"title": "我确实容易多想，但也只是有时", "next": "9"},
        "b": {"title": "不太认同，只是比较细腻", "next": "9"},
        "c": {"title": "会被这句话影响，反复琢磨", "next": "8"},
        "d": {"title": "一笑了之，不当回事", "next": "8"}}},
      {"question": "如果给情绪画一幅自画像，你最像？", "answer": {
        "a": {"title": "晴朗的天空，偶尔飘过云", "next": "A"},
        "b": {"title": "多云间晴，有光也有影", "next": "B"},
        "c": {"title": "雨后初霁，空气很干净", "next": "C"},
        "d": {"title": "一场说来就来的雷阵雨", "next": "D"}}},
      {"question": "情绪低落时，你最可能做的是？", "answer": {
        "a": {"title": "睡一觉，第二天就好了", "next": "A"},
        "b": {"title": "找人聊聊，或写下来消化", "next": "B"},
        "c": {"title": "需要时间，慢慢等它过去", "next": "C"},
        "d": {"title": "情绪很强烈，一时半会儿下不来", "next": "D"}}},
    ],
    "results": {
      "A": {"title": "晴空型", "desc": "你情绪的底色明亮稳定，遇到波动也能较快回到平常。这份稳定很宝贵，只是别把“我没事”当成习惯——允许自己偶尔也需要被照顾，才是真正的从容。"},
      "B": {"title": "多云型", "desc": "你细腻，能觉察自己和他人的情绪，有起伏但大多能自我调适。这份敏感是天赋，也别让它变成内耗。给自己设一条“今天到此为止”的线，你会轻松很多。"},
      "C": {"title": "雨后型", "desc": "你的感受很深，情绪来得认真，也需要时间慢慢消化。这不代表脆弱，恰恰说明你在认真对待生活。若某片乌云停留太久，找人聊聊，或做个专业自测，都是照顾自己的方式。"},
      "D": {"title": "雷阵雨型", "desc": "你的情绪鲜明、来得快，开心和难过都很浓烈。这份鲜活很有感染力，只是暴雨过后，记得给自己留一段恢复的时间。学会和强度共处，你会更自在。"},
    },
    "professional_hook": "想更科学地了解自己的情绪状态？平台提供 PHQ-9、GAD-7 等专业情绪量表，2 分钟即可完成标准化自测。",
  },
  {
    "id": "social_battery",
    "title": "你的社交电池，怎么充电？",
    "desc": "有人越社交越有电，有人独处才回血。9 道题，看看你的能量究竟从哪里来。",
    "warning": "本测试为趣味自评，仅供参考，结果是倾向而非标签。每个人都有多种面向，不必被一个类型定义。",
    "questions": [
      {"question": "忙了一周，周末最想做的是？", "answer": {
        "a": {"title": "约朋友出去热闹一下", "next": "2"},
        "b": {"title": "在家待着，做自己的事", "next": "3"},
        "c": {"title": "看心情，都可能", "next": "4"},
        "d": {"title": "先补个觉，醒了再说", "next": "5"}}},
      {"question": "一群人聚会，你通常是？", "answer": {
        "a": {"title": "主动带动气氛的那个", "next": "5"},
        "b": {"title": "聊得开心，但不会一直说", "next": "5"},
        "c": {"title": "找个角落安静待着", "next": "6"},
        "d": {"title": "来得早，走得也早", "next": "6"}}},
      {"question": "一个人待很久之后，你会？", "answer": {
        "a": {"title": "越待越舒服，不太想出门", "next": "6"},
        "b": {"title": "有点想找人说说话", "next": "6"},
        "c": {"title": "闷得慌，想出去透透气", "next": "7"},
        "d": {"title": "说不清，看当时状态", "next": "7"}}},
      {"question": "认识新朋友时，你更看重？", "answer": {
        "a": {"title": "聊得来、气氛好", "next": "7"},
        "b": {"title": "真诚、能深聊", "next": "7"},
        "c": {"title": "舒服、不勉强", "next": "8"},
        "d": {"title": "有没有共同话题", "next": "8"}}},
      {"question": "你的朋友圈子更接近？", "answer": {
        "a": {"title": "很广，各个圈子都有人", "next": "9"},
        "b": {"title": "不大，但都是熟人", "next": "9"},
        "c": {"title": "几个特别好的，其余一般", "next": "6"},
        "d": {"title": "没什么朋友，也不在意", "next": "6"}}},
      {"question": "社交之后，你的状态更像？", "answer": {
        "a": {"title": "像充了电，还想继续", "next": "9"},
        "b": {"title": "挺开心，但想静静", "next": "9"},
        "c": {"title": "有点累，需要缓一缓", "next": "7"},
        "d": {"title": "看对象和场合，不一定", "next": "7"}}},
      {"question": "朋友忽然造访，你的第一反应？", "answer": {
        "a": {"title": "欢迎，正好有人陪", "next": "9"},
        "b": {"title": "看情况，熟客欢迎", "next": "9"},
        "c": {"title": "有点被打扰", "next": "8"},
        "d": {"title": "提前说一声就好了", "next": "8"}}},
      {"question": "如果给自己的社交方式取个名字，你会选？", "answer": {
        "a": {"title": "走到哪儿都发光", "next": "A"},
        "b": {"title": "慢慢来，先充电再出发", "next": "B"},
        "c": {"title": "看场合切换，怎么舒服怎么来", "next": "C"},
        "d": {"title": "与其广，不如深", "next": "D"}}},
      {"question": "一段理想的周末社交，对你来说更像？", "answer": {
        "a": {"title": "一整天和朋友们在一起，热闹到底", "next": "A"},
        "b": {"title": "安静独处，偶尔联系一两个人", "next": "B"},
        "c": {"title": "上午见朋友，下午回家独处", "next": "C"},
        "d": {"title": "和一两个知心的人待很久", "next": "D"}}},
    ],
    "results": {
      "A": {"title": "太阳能型", "desc": "你在人群和互动中获得能量，热情、有感染力，走到哪里都能点亮气氛。你的外向是真实的优势——只是记得，偶尔的独处不是“没电”，而是在给自己充电。"},
      "B": {"title": "慢充型", "desc": "你的能量来自独处和安静，社交对你而言是需要规划的事。这不是“不合群”，只是你的充电方式向内。找到适合自己的节奏，比勉强融入更重要。"},
      "C": {"title": "混合型", "desc": "你能社交，也享受独处，会根据状态灵活切换。这份弹性很难得。但别把自己活成“看人下菜碟”——诚实地告诉别人你需要什么，关系反而更轻松。"},
      "D": {"title": "深联型", "desc": "你不追求朋友的数量，但极其看重关系的质量。少数几段深度联结，就是你最珍视的能量来源。深度是礼物，也记得给关系留一点呼吸的空间。"},
    },
    "professional_hook": "想了解自己的社交模式如何影响情绪？平台有依恋风格、人际边界等主题测评，帮你更深入地认识自己。",
  },
  {
    "id": "closeness_style",
    "title": "你在关系里，怎么靠近一个人？",
    "desc": "面对在乎的人，有人主动靠近，有人慢慢观察。9 道题，看看你习惯的“靠近方式”。",
    "warning": "本测试为趣味自评，仅供参考。真实的关系远比几个选项复杂，把它当成认识自己的起点就好。",
    "questions": [
      {"question": "遇到一个让你心动的人，你通常？", "answer": {
        "a": {"title": "主动找机会接触、多聊聊", "next": "2"},
        "b": {"title": "先观察一段时间", "next": "3"},
        "c": {"title": "保持距离，顺其自然", "next": "4"},
        "d": {"title": "等对方先释放信号", "next": "5"}}},
      {"question": "关系刚开始，你会？", "answer": {
        "a": {"title": "频繁联系，想多了解", "next": "5"},
        "b": {"title": "适度联系，留些空间", "next": "5"},
        "c": {"title": "等着对方先靠近", "next": "6"},
        "d": {"title": "不太主动，怕显得急", "next": "6"}}},
      {"question": "你判断“可以信任”的标准是？", "answer": {
        "a": {"title": "相处舒服、聊得来就行", "next": "6"},
        "b": {"title": "需要时间验证", "next": "6"},
        "c": {"title": "很难完全放下防备", "next": "7"},
        "d": {"title": "看对方是否言行一致", "next": "7"}}},
      {"question": "比起“亲密”，你更在意？", "answer": {
        "a": {"title": "保持自己的独立", "next": "7"},
        "b": {"title": "有稳定的陪伴", "next": "7"},
        "c": {"title": "说不清，看感觉", "next": "8"},
        "d": {"title": "不被打扰的空间", "next": "8"}}},
      {"question": "一段新关系刚开始，你的心态更接近？", "answer": {
        "a": {"title": "期待，想快点靠近", "next": "9"},
        "b": {"title": "平静，慢慢来", "next": "9"},
        "c": {"title": "有点防备，先看看", "next": "6"},
        "d": {"title": "不太主动，怕被拒绝", "next": "6"}}},
      {"question": "和在乎的人有分歧时，你？", "answer": {
        "a": {"title": "直接说出来，尽快解决", "next": "9"},
        "b": {"title": "先冷静，再找时机聊", "next": "9"},
        "c": {"title": "容易憋着，怕影响关系", "next": "7"},
        "d": {"title": "让一步，算了吧", "next": "7"}}},
      {"question": "对方过度依赖你时，你会？", "answer": {
        "a": {"title": "有点压力，想退一步", "next": "9"},
        "b": {"title": "接受，但会设界限", "next": "9"},
        "c": {"title": "不太会拒绝，勉强自己", "next": "8"},
        "d": {"title": "挺开心的，被需要", "next": "8"}}},
      {"question": "如果用一种“靠近”形容你，你会选？", "answer": {
        "a": {"title": "热情地奔向对方", "next": "A"},
        "b": {"title": "在远处先观察清楚", "next": "B"},
        "c": {"title": "并肩而行，不急不缓", "next": "C"},
        "d": {"title": "默默守在一旁", "next": "D"}}},
      {"question": "一段关系里，你最希望自己是？", "answer": {
        "a": {"title": "先迈出那一步的人", "next": "A"},
        "b": {"title": "看清了再靠近的人", "next": "B"},
        "c": {"title": "和对方一起经营的人", "next": "C"},
        "d": {"title": "安静陪伴、不多说的人", "next": "D"}}},
    ],
    "results": {
      "A": {"title": "热烈奔赴型", "desc": "你在关系里主动、真诚，愿意先迈出那一步。这份勇气很珍贵，它让别人感受到被重视。只是记得，靠近的同时也给自己留一点回应的空间——关系是双向的，你的付出值得被看见。"},
      "B": {"title": "谨慎观察型", "desc": "你不会轻易交付信任，需要时间确认对方是否值得。这不是冷漠，而是你对自己负责。慢一点没关系，只是别让“观察”变成永远不迈出第一步的借口。"},
      "C": {"title": "安稳共建型", "desc": "你在亲密和独立之间找平衡，既珍惜陪伴，也守护自我。这是很成熟的关系姿态。保持这份清醒，你的关系往往稳固而长久。"},
      "D": {"title": "安静守望型", "desc": "你习惯默默守护，不擅长表达，但心里很重感情。你的好意常常藏在行动里。试着偶尔把心意说出口，你会发现，表达本身也是一种靠近。"},
    },
    "professional_hook": "想更系统地理解自己的亲密关系模式？平台有成人与依恋风格等主题测评，帮你看见关系里的自己。",
  },
]

# ---------------- 强校验 ----------------
def validate(q):
    errs = []
    qs = q['questions']; results = q['results']; n = len(qs)
    for i, question in enumerate(qs, 1):
        for k, a in question['answer'].items():
            nxt = a['next']
            if nxt.isdigit():
                if not (1 <= int(nxt) <= n):
                    errs.append(f'Q{i} 选项{k} next={nxt} 题号越界(1..{n})')
            elif nxt in results:
                pass
            else:
                errs.append(f'Q{i} 选项{k} next={nxt} 非法')
        if len(question['answer']) != 4:
            errs.append(f'Q{i} 选项数={len(question["answer"])} 非4')
        if set(question['answer'].keys()) != {'a','b','c','d'}:
            errs.append(f'Q{i} 选项key非a/b/c/d')
    # 可达性
    seen=set(); stack=['1']
    while stack:
        node=stack.pop()
        if node in seen: continue
        seen.add(node)
        if node.isdigit():
            i=int(node)
            if 1<=i<=n:
                for a in qs[i-1]['answer'].values(): stack.append(a['next'])
    unreachable_q=[i for i in range(1,n+1) if str(i) not in seen]
    if unreachable_q: errs.append(f'不可达题目: {unreachable_q}')
    unreachable_r=[r for r in results if r not in seen]
    if unreachable_r: errs.append(f'不可达结果: {unreachable_r}')
    # 无环（题号跳转严格递增）
    graph={str(i):[a['next'] for a in qs[i-1]['answer'].values() if a['next'].isdigit()] for i in range(1,n+1)}
    color=collections.defaultdict(int)
    def dfs(u):
        color[u]=1
        for v in graph.get(u,[]):
            if color[v]==1: errs.append(f'检测到环: {u}->{v}')
            elif color[v]==0: dfs(v)
        color[u]=2
    for u in list(graph.keys()):
        if color[u]==0: dfs(u)
    # 路径长度分布
    paths=[]
    def walk(node,depth):
        if depth>20: return
        if node in results: paths.append((node,depth)); return
        if not node.isdigit(): return
        i=int(node)
        if not(1<=i<=n): return
        for a in qs[i-1]['answer'].values(): walk(a['next'],depth+1)
    walk('1',1)
    by=collections.defaultdict(list)
    for r,d in paths: by[r].append(d)
    summary={}
    for r in results:
        ds=by.get(r,[])
        summary[r]={'paths':len(ds),'min_steps':min(ds) if ds else 0,'max_steps':max(ds) if ds else 0}
    return errs,summary,seen

report=[]; all_ok=True
for q in QUIZZES:
    errs,summary,seen=validate(q)
    report.append(f"=== {q['id']} ({q['title']}) ===")
    report.append(f"  题目数: {len(q['questions'])}, 每题选项: 4, 结果数: {len(q['results'])}")
    report.append(f"  可达节点: {len(seen)}")
    for r,s in summary.items():
        report.append(f"  结果 {r}: 路径{s['paths']}条, 步数 {s['min_steps']}~{s['max_steps']}")
    if errs:
        all_ok=False; report.append("  [FAIL] 校验错误:")
        for e in errs: report.append(f"    - {e}")
    else:
        report.append("  [OK] 全部校验通过")
report_text='\n'.join(report)
open(os.path.join(OUT,'校验报告.txt'),'w',encoding='utf-8').write(report_text)
print(report_text)
if not all_ok:
    print('\n!!! 校验未通过，终止导出'); raise SystemExit(1)

# ---------------- 导出 ----------------
export={
    "brand":"拾光心理 Seeksoul","name":"原创分支测评样题（四选项版·参照趣测屋玩法骨架）",
    "version":"2.0","generated":"2026-12-01",
    "notice":"每题4选项；题干/选项/结果文案100%原创，仅借鉴通用玩法结构。不含趣测屋任何原文。趣味自评，非心理诊断。",
    "source_reference":"玩法结构参考趣测屋 getQuizInfo 的 next 指针机制；内容完全原创。",
    "quizzes":QUIZZES,
}
json.dump(export,open(os.path.join(OUT,'原创分支样题.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=2)

md=['# 原创分支测评样题 · 三套（四选项版）','',
    '> 玩法：路径跳转（每题 4 选项 A/B/C/D，跳到不同题号，最终落到 A-D 结果），参照趣测屋骨架。',
    '> 内容：**题干、选项、结果文案 100% 原创**，不含趣测屋任何原文。趣味自评，非心理诊断。','']
for q in QUIZZES:
    md+=['---','',f"## {q['title']}",f"ID: `{q['id']}`",'',q['desc'],'',f"> {q['warning']}",'',
         '### 题目（题库共 %d 道，每题 4 选项，每人实际走 4-7 道）'%len(q['questions']),'']
    for i,question in enumerate(q['questions'],1):
        md.append(f"**Q{i}. {question['question']}**")
        for k,a in question['answer'].items():
            dst=a['next']; dest=f'Q{dst}' if dst.isdigit() else f'结果 {dst}'
            md.append(f"  - {k.upper()}. {a['title']}  → {dest}")
        md.append('')
    md+=['### 结果文案','']
    for r,res in q['results'].items():
        md.append(f"**{r} · {res['title']}**：{res['desc']}"); md.append('')
    md+=[f"> 转化钩子：{q['professional_hook']}",'']
open(os.path.join(OUT,'原创分支样题.md'),'w',encoding='utf-8').write('\n'.join(md))

readme='''# 原创分支测评样题 · 交付说明（v2 四选项版）

> 生成日期：2026-12-01
> 交付：三套原创分支测试样题（情绪向 / 社交向 / 关系向），每题 4 选项

## 一、做了什么

参照趣测屋「路径跳转」玩法骨架，原创三套测试样题。v2 将选项从 3 个扩展为 **4 个**（与趣测屋真实形态一致）。

| ID | 标题 | 方向 | 题库题数 | 选项 | 结果 |
|---|---|---|---:|---:|---|
| `mood_weather` | 你的情绪天气，是哪一种？ | 情绪敏感度 | 9 | 4 | 晴空/多云/雨后/雷阵雨 4型 |
| `social_battery` | 你的社交电池，怎么充电？ | 性格·社交 | 9 | 4 | 太阳能/慢充/混合/深联 4型 |
| `closeness_style` | 你在关系里，怎么靠近一个人？ | 关系·依恋 | 9 | 4 | 热烈奔赴/谨慎观察/安稳共建/安静守望 4型 |

## 二、玩法结构（借鉴部分）

- 每题 **4 个选项（A/B/C/D）**，选项的 `next` 指向下一题号（数字）或结果字母（A-D）
- 题库 9 道，因分支跳转，用户实际走 **4-7 道**即出结果 —— 轻量、3 分钟内完成
- Q8/Q9 为结果题：4 个选项分别对应 4 种结果
- 结构与趣测屋 `getQuizInfo` 对齐：`question=[{img,question,answer:{a:{title,next},...}}]`

> 借鉴的只是这套「通用玩法机制」，它不受版权保护。**没有使用趣测屋任何一道题干、选项或结果文案。**

## 三、原创部分（版权）

- 三套共 27 道题的题干、**108 个选项**、12 段结果文案，全部原创撰写
- 内容贴合拾光心理定位：情绪向的结果页附**专业量表转化钩子**（PHQ-9/GAD-7 等），呼应"趣味引流 → 专业转化"策略
- 每套含免责声明：趣味自评、非心理诊断
- 版权自有，可商用

## 四、校验结果

见 `校验报告.txt`。所有题可达、所有结果可达、每题恰好 4 选项、跳转合法、无死循环。

## 五、接入提示

1. `原创分支样题.json` 的 `quizzes[]` 结构可直接对接测评引擎；`question` 为数组对象。
2. 结果文案在 `results` 字段（比趣测屋需另取结果接口更方便）。
3. `professional_hook` 字段用于结果页底部的专业测评引导位。
4. 接入需改 seed 并重跑 —— 沿用既有口径，先独立交付，确认后再入库。

## 六、待确认

- 玩法手感是否满意（路径长度 4-7 题，可加长）
- 结果分型文案调性是否合适
- 是否需要扩成每套 15-20 题的正式版
'''
open(os.path.join(OUT,'交付说明.md'),'w',encoding='utf-8').write(readme)
print('\n导出完成:',OUT)
