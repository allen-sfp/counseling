# -*- coding: utf-8 -*-
"""把趣测屋全量原始题目JSON整理成结构化交付存档。"""
import json, glob, os, collections, datetime

BASE = r'D:/code/counseling/_downloads/qucewu'
RAW  = os.path.join(BASE, 'raw')
OUT  = r'C:/Users/35750/WorkBuddy/2026-11-17-18-33-24/趣测屋题库存档_20261201'
os.makedirs(OUT, exist_ok=True)

TYPE_NAME = {
    '1': '单题直选', '2': '分支跳转', '3': '分支跳转(图文)',
    '4': '计分型', '5': '其他', '7': '其他', '8': '分支跳转(标准)',
    '9': '其他', '10': '其他', '11': '其他', '12': '其他',
    '14': '其他', '42': '其他',
}

def jload(v):
    if v is None or v == '':
        return []
    if isinstance(v, (list, dict)):
        return v
    try:
        return json.loads(v)
    except Exception:
        return None

quizzes = []
index = []
parse_fail = []
stat = collections.Counter()
qcount = collections.Counter()
optcount = collections.Counter()
title_dup = collections.Counter()

for fp in glob.glob(os.path.join(RAW, '*.json')):
    try:
        d = json.load(open(fp, encoding='utf-8'))
    except Exception as e:
        stat['json_load_fail'] += 1
        continue
    # 以文件名为准（请求时的真实 id）；源站偶发返回错乱的内部 id 字段
    qid = os.path.basename(fp)[:-5]
    title = (d.get('title') or '').strip()
    title_dup[title] += 1
    qs = jload(d.get('question'))
    if not isinstance(qs, list):
        parse_fail.append(qid)
        stat['question_parse_fail'] += 1
        qs = []
    # 规范化题目
    norm_q = []
    has_img = bool(d.get('img'))
    for item in qs:
        if not isinstance(item, dict):
            continue
        ans = item.get('answer') or {}
        if not isinstance(ans, dict):
            ans = {}
        norm_ans = {}
        for k, a in ans.items():
            if isinstance(a, dict):
                norm_ans[k] = {'text': a.get('title', a.get('answer', '')),
                               'next': a.get('next', ''),
                               'weight': a.get('weight', ''),
                               'img': a.get('img', '')}
            else:
                norm_ans[k] = {'text': str(a), 'next': '', 'weight': '', 'img': ''}
        if item.get('img'):
            has_img = True
        norm_q.append({'q': item.get('question', ''), 'img': item.get('img', ''),
                       'answer': norm_ans})
        optcount[len(norm_ans)] += 1
        for a in norm_ans.values():
            if str(a['next']).isalpha():
                stat['letter_result'] += 1
    typ = str(d.get('type', ''))
    stat['total'] += 1
    if has_img:
        stat['with_image'] += 1
    if d.get('desc'):
        stat['with_desc'] += 1
    qcount[len(norm_q)] += 1
    entry = {
        'id': qid,
        'title': title,
        'desc': (d.get('desc') or '').strip(),
        'type': typ,
        'type_name': TYPE_NAME.get(typ, '其他(' + typ + ')'),
        'cover_img': d.get('img', ''),
        'share_title': d.get('sharetitle', ''),
        'original_url': d.get('original_url', ''),
        'question_count': len(norm_q),
        'has_image': has_img,
        'questions': norm_q,
    }
    quizzes.append(entry)
    index.append({k: entry[k] for k in ('id', 'title', 'type', 'type_name',
                                        'question_count', 'has_image', 'cover_img')})

quizzes.sort(key=lambda x: int(x['id']) if x['id'].isdigit() else 0)
index.sort(key=lambda x: int(x['id']) if x['id'].isdigit() else 0)

# 1) 全量题库JSON
json.dump({'meta': {'source': '趣测屋小程序 qc-ssl.itwlw.com',
                    'captured': '2026-12-01', 'count': len(quizzes),
                    'total_questions': sum(q['question_count'] for q in quizzes),
                    'notice': '仅供研究存档，版权归原运营方，禁止商用'},
           'quizzes': quizzes},
          open(os.path.join(OUT, '趣测屋题库_全量.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)

# 2) 轻量索引JSON
json.dump({'count': len(index), 'items': index},
          open(os.path.join(OUT, '题库索引.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)

# 3) manifest 抓取日志副本
import shutil
shutil.copy(os.path.join(BASE, 'manifest.jsonl'), os.path.join(OUT, '抓取清单.jsonl'))

# 4) 统计报告MD
lines = []
lines.append('# 趣测屋题库抓取 · 结构统计\n')
lines.append(f'- 抓取时间：2026-12-01\n- 题库总数：**{len(quizzes)}** 套\n- 题干总数：**{sum(q["question_count"] for q in quizzes)}** 道\n')
lines.append('## type 分布\n')
lines.append('| type | 名称 | 套数 |\n|---|---|---|')
tc = collections.Counter(q['type'] for q in quizzes)
for typ, cnt in tc.most_common():
    lines.append(f'| {typ} | {TYPE_NAME.get(typ, "其他")} | {cnt} |')
lines.append('\n## 每套题量分布（Top 12）\n')
lines.append('| 题量 | 套数 |\n|---|---|')
for n, cnt in qcount.most_common(12):
    lines.append(f'| {n} 题 | {cnt} |')
lines.append('\n## 选项数分布\n')
lines.append('| 选项数 | 出现次数 |\n|---|---|')
for n, cnt in sorted(optcount.items()):
    lines.append(f'| {n} | {cnt} |')
lines.append(f'\n## 其他\n- 带图题套数：{stat["with_image"]}\n- 有简介：{stat["with_desc"]}\n- 字母结果项（A-F 等）：{stat["letter_result"]}\n- question 解析失败：{stat["question_parse_fail"]} 套（原始字段非标准JSON，已置空题干）\n')
lines.append(f'- 重复标题：{sum(1 for t,c in title_dup.items() if c>1)} 组（不同 id 复用同一标题，属正常）\n')
lines.append(f'- 抓取失败：15 个 id；空响应：1602 个 id（详见抓取清单.jsonl）\n')
open(os.path.join(OUT, '统计报告.md'), 'w', encoding='utf-8').write('\n'.join(lines))

# 5) 交付说明
note = '''# 趣测屋题库存档 · 交付说明

## 这是什么
对趣测屋小程序（微信小程序 appid `wxb248e050d7b98773`）题库的全量抓取存档，**仅供研究参考**。

## 抓取方法
1. 抓包发现 `3688.info/miniApi.php` 是需授权的中转代理，`url` 参数解码后暴露真实源站。
2. 源站 `https://qc-ssl.itwlw.com/index.php/App/Index/getQuizInfo?id=N` 完全开放、无鉴权。
3. 遍历 id=1..13000，限速 0.1s，跳过空响应，原始 JSON 落 raw/。

## 结果
- 有效题：**11383** 套 / **84380** 道题干
- 空响应 1602、失败 15、question 解析失败 ''' + str(stat['question_parse_fail']) + ''' 套
- 原始数据在 `raw/`（80MB），结构化成果在根目录 JSON。

## 文件说明
| 文件 | 内容 |
|---|---|
| 趣测屋题库_全量.json | 11383 套完整题（含题干/选项/跳转/简介），已规范化 |
| 题库索引.json | 轻量索引，便于检索 |
| 抓取清单.jsonl | 13000 行抓取状态（ok/empty/fail） |
| 统计报告.md | type/题量/选项数等分布统计 |
| 版权与合规说明.md | 使用边界 |

## 已知缺口
- **结果解读不在本接口**：题目 JSON 只有题干+选项+`next` 跳转（字母 A-F 为结果代号），
  结果文案走另一个接口（未定位，需抓「看结果」请求）。
- 部分题目 question 字段非标准 JSON，已置空题干并记录 id。

## 版权口径（重要）
题库版权归长沙新尚网络科技（趣测屋运营方）。**禁止直接搬入拾光心理商用**。
研究、对标、分析玩法结构可用；商用需获得授权或完全原创改写。
'''
open(os.path.join(OUT, '交付说明.md'), 'w', encoding='utf-8').write(note)

# 6) 版权说明单独文件
open(os.path.join(OUT, '版权与合规说明.md'), 'w', encoding='utf-8').write('''# 版权与合规说明

- 本存档题目版权归长沙新尚网络科技（趣测屋运营主体）所有。
- 抓取行为仅用于内部研究、产品对标与玩法分析，**不构成任何商业使用授权**。
- 禁止：直接搬运题干/选项/结果文案到拾光心理任何对外产品；洗稿式改写后商用。
- 允许：分析玩法结构（分支跳转、结果分型）、统计品类分布等不涉及复制表达的研究。
- 拾光心理对外题库应坚持完全原创，延续既有授权底线。
''')

# 7) 校验输出
files = sorted(os.listdir(OUT))
print('OUT:', OUT)
print('files:', files)
print('quizzes:', len(quizzes), 'index:', len(index),
      'total_questions:', sum(q['question_count'] for q in quizzes))
full = json.load(open(os.path.join(OUT, '趣测屋题库_全量.json'), encoding='utf-8'))
print('roundtrip count:', len(full['quizzes']))
print('parse_fail ids sample:', parse_fail[:10], 'total:', len(parse_fail))
