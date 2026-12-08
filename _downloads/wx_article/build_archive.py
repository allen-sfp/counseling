# -*- coding: utf-8 -*-
"""生成离线完整存档：按文件头修正图片扩展名 → 复制到交付目录 →
产出 原文.html（图文原顺序，本地图片）/ 原文.txt / 结构分析.md / 元信息.json
"""
import json, os, re, shutil, datetime

BASE = r'D:/code/counseling/_downloads/wx_article'
IMGDIR = os.path.join(BASE, 'images')
OUT = r'C:/Users/35750/WorkBuddy/2026-11-17-18-33-24/微信原文解析_馨晴心理盲盒_20261201'
OUTIMG = os.path.join(OUT, 'images')
os.makedirs(OUTIMG, exist_ok=True)

d = json.load(open(os.path.join(BASE, 'structured.json'), encoding='utf-8'))
url_map = json.load(open(os.path.join(BASE, 'url_map.json'), encoding='utf-8'))
meta = d['meta']
seq = d['sequence']

def real_ext(path):
    h = open(path, 'rb').read(16)
    if h[:4] == b'RIFF' and h[8:12] == b'WEBP': return 'webp'
    if h[:8] == b'\x89PNG\r\n\x1a\n': return 'png'
    if h[:3] == b'GIF': return 'gif'
    if h[:3] == b'\xff\xd8\xff': return 'jpg'
    return 'bin'

# 1) 按真实格式重命名复制，建立 原文件名 -> 交付文件名 映射
file_map = {}
for fn in sorted(os.listdir(IMGDIR)):
    src = os.path.join(IMGDIR, fn)
    if not os.path.isfile(src): continue
    ext = real_ext(src)
    stem = fn.rsplit('.', 1)[0]
    newfn = f'{stem}.{ext}'
    shutil.copyfile(src, os.path.join(OUTIMG, newfn))
    file_map[fn] = newfn

# url -> 交付文件名
url_to_file = {url: file_map[fn] for url, fn in url_map.items()}

# 2) 生成离线 HTML（图文原顺序）
def esc(s):
    return (s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))

css = '''<style>
body{max-width:720px;margin:0 auto;padding:24px 16px;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#fafafa;color:#222;line-height:1.9}
.hd{border-bottom:2px solid #e8a33d;padding-bottom:16px;margin-bottom:24px}
.hd h1{font-size:22px;margin:0 0 8px;color:#333}
.hd .meta{font-size:13px;color:#888}
.warn{background:#fff7e8;border:1px solid #f0c987;padding:12px 16px;border-radius:6px;font-size:13px;color:#8a6a2a;margin-bottom:24px}
.blk-txt{font-size:16px;margin:14px 0}
.blk-img{margin:10px 0;text-align:center}
.blk-img img{max-width:100%;height:auto;border-radius:4px;display:block;margin:0 auto}
.sep{border-top:1px dashed #ccc;margin:28px 0}
.ft{margin-top:40px;font-size:12px;color:#aaa;text-align:center}
</style>'''

parts = [f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(meta['title'])}</title>{css}</head><body>
<div class="hd"><h1>{esc(meta['title'])}</h1>
<div class="meta">公众号：{esc(meta['account'] or '馨晴心理')} ｜ 原文链接：<a href="{esc(meta['link'])}">{esc(meta['link'])}</a></div>
<div class="meta">简介：{esc(meta['desc'])}</div></div>
<div class="warn">⚠️ 本存档为原文逐字逐图抓取存档，版权归原作者（馨晴心理）所有，仅供研究参考，禁止直接搬入拾光心理商用。</div>
''']

img_no = 0
for b in seq:
    if b['type'] == 'text':
        parts.append(f'<p class="blk-txt">{esc(b["text"])}</p>')
    else:
        img_no += 1
        fn = url_to_file.get(b['url'], '')
        if fn:
            parts.append(f'<div class="blk-img"><img src="images/{fn}" alt="原文图{img_no}" loading="lazy"></div>')
        else:
            parts.append(f'<div class="blk-img">[图片缺失 {img_no}]</div>')

parts.append(f'''<div class="ft">共 {d['stats']['text_blocks']} 段文字 / {d['stats']['images']} 处图片引用 / {d['stats']['unique_images']} 张唯一图片 · 抓取存档于 {datetime.date.today()}</div>
</body></html>''')
open(os.path.join(OUT, '原文_离线.html'), 'w', encoding='utf-8').write('\n'.join(parts))

# 3) 生成纯文本（带图片占位）
lines = [
    f"# {meta['title']}",
    f"公众号：{meta['account'] or '馨晴心理'}",
    f"原文：{meta['link']}",
    f"简介：{meta['desc']}",
    "",
    "> 原文逐字存档，版权归原作者所有，仅供研究参考，禁止商用搬用。",
    "",
]
for i, b in enumerate(seq, 1):
    if b['type'] == 'text':
        lines.append(b['text'])
    else:
        fn = url_to_file.get(b['url'], 'MISSING')
        lines.append(f'[图片 #{i} → {fn}]')
open(os.path.join(OUT, '原文_纯文本.txt'), 'w', encoding='utf-8').write('\n'.join(lines))

# 4) 结构分析：按三个测试拆分
analysis = f'''# 原文结构分析 · {meta['title']}

> 原文链接：{meta['link']}
> 抓取存档日期：{datetime.date.today()}
> 版权声明：以下题干图、选项图、解读文案版权归原作者（馨晴心理），本分析仅供拆解参考，禁止直接搬入拾光心理商用。

## 整体结构

原文共 {d['stats']['text_blocks']} 段文字、{d['stats']['images']} 处图片引用（去重后 {d['stats']['unique_images']} 张唯一图），主体为 **3 个图片型心理测试**，均为「看一张图 → 选 A/B/C/D → 对应性格/心态解读」的单题投射式玩法（每个测试其实只有 1 道题，4 个选项对应 4 种结果）。

| 测试 | 标题 | 题型 | 选项数 | 结果形态 |
|---|---|---|---|---|
| ① | 测测你有小脾气吗？ | 单图投射（雨伞图） | 4（A/B/C/D） | 坏脾气指数% + 性格标签 + 解读 |
| ② | 测试你对未来有多乐观？ | 单图投射（旅馆风景图） | 4（1/2/3/4 → A/B/C/D） | 乐观程度定性 + 解读 |
| ③ | 你第一眼看到什么？ | 单图投射（模糊/双关图） | 4（A/B/C/D） | 感性/理性倾向 + 解读 |

## 测试① 测测你有小脾气吗？

- **刺激图**：一把雨伞的图（原文图，见离线 HTML 对应位置）
- **选项与结果**：
  - A → 情绪管理专家（坏脾气指数 10%）：温和、和平派、主动低头；提醒适当展现原则
  - B → 理智和平衡者（50%）：小任性但有原则、权衡利弊、偏冷战；提醒加强沟通
  - C → 傲娇敏感者（80%）：倔强敏感、因小事生气、好面子；提醒坦诚表达
  - D → 直率乐天者（30%）：心直口快、敢爱敢恨、乐观释怀；提醒注意言辞技巧

## 测试② 测试你对未来有多乐观？

- **刺激图**：旅馆游泳池/窗户风景图（把距离当时间轴）
- **选项与结果**：
  - A（泳池在窗边）→ 未来不可控、略悲观
  - B（看到旅店外风景）→ 对未来有期许，稍加努力
  - C（看到很远距离）→ 超级乐观、无忧无虑
  - D → 非常悲观，需自信和改变

## 测试③ 你第一眼看到什么？

- **刺激图**：可同时看成「美女/鸟儿/一棵树」的双关图
- **选项与结果**：
  - A 美女 → 理性与感性平衡、受欢迎、有同理心、有原则底线
  - B 鸟儿 → 感性大于理性、敢爱敢恨、重眼缘直觉、敏感玻璃心
  - C 一棵树 → 理性大于感性、冷静理智、有距离感但内心柔软

## 对"图片测评尝试不满意"的启示

1. 原文的玩法核心不是"图形智力题"（序列/矩阵/找规律），而是**单张双关/投射图 + 第一眼联想**——用户此前不满意的根源在于方向选错了：做成了智力测验，而原文是性格投射。
2. 每个测试只有 **1 道题**，靠 4 个选项映射到 4 种性格标签，即刻出结果——轻量、易传播，与"趣味盲盒"定位一致。
3. 结果文案是「标签 + 百分比/倾向 + 一段温和解读 + 一句建议」，非诊断、非分数排名。
4. 图片本身是关键：必须是**能引发多种第一眼解读的模糊/双关图**（如美女-鸟-树），这正是此前原创图缺失的"可解释空间"。

## 图片索引

图片按首次出现顺序命名为 images/img_XXX.ext（扩展名已按真实格式修正）：
'''
for url, fn in url_to_file.items():
    analysis += f'- `{fn}` ← {url}\n'
open(os.path.join(OUT, '结构分析.md'), 'w', encoding='utf-8').write(analysis)

# 5) 元信息 + 结构化数据副本
json.dump({
    'meta': meta, 'stats': d['stats'],
    'source_html': 'D:/code/counseling/_downloads/wx_article/article.html',
    'warning': '版权归原作者馨晴心理，仅供研究参考，禁止商用搬用',
}, open(os.path.join(OUT, '元信息.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
shutil.copyfile(os.path.join(BASE, 'structured.json'), os.path.join(OUT, 'structured.json'))
json.dump(url_to_file, open(os.path.join(OUT, '图片索引.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

print('OUT:', OUT)
print('images:', len(os.listdir(OUTIMG)), 'html blocks:', len(seq))
print('files:', sorted(os.listdir(OUT)))
