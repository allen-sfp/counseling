# -*- coding: utf-8 -*-
"""生成可视化预览 HTML：三套题的分支树 + 结果卡片。"""
import json, os
OUT = r'C:/Users/35750/WorkBuddy/2026-11-17-18-33-24/原创分支样题_参照趣测屋玩法_20261201'
d = json.load(open(os.path.join(OUT, '原创分支样题.json'), encoding='utf-8'))

def esc(s): return s.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')

parts = ['''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>原创分支测评样题 · 预览</title>
<style>
body{max-width:900px;margin:0 auto;padding:28px 18px;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#faf8f5;color:#2b2b2b;line-height:1.75}
h1{font-size:26px;color:#c96a1f;margin:0 0 6px}
.sub{color:#888;font-size:14px;margin-bottom:8px}
.notice{background:#fff4e3;border-left:4px solid #e08b36;padding:12px 16px;border-radius:4px;font-size:13px;color:#7a5a30;margin:16px 0 28px}
.quiz{background:#fff;border:1px solid #ecdfd0;border-radius:10px;padding:22px 24px;margin:22px 0;box-shadow:0 2px 10px rgba(0,0,0,.03)}
.quiz h2{font-size:20px;margin:0 0 4px;color:#333}
.qid{font-family:monospace;font-size:12px;color:#aaa}
.desc{color:#666;font-size:14px;margin:8px 0 14px}
.warn{font-size:12px;color:#a08050;background:#fffaf0;padding:8px 12px;border-radius:4px;margin-bottom:16px}
.q{border-left:3px solid #f0c187;padding:2px 0 2px 14px;margin:14px 0}
.q .qt{font-weight:600;font-size:15px;margin-bottom:6px}
.opt{font-size:13px;color:#555;margin:4px 0 4px 8px}
.opt .key{display:inline-block;width:20px;height:20px;line-height:20px;text-align:center;background:#f5e3cd;color:#a25a1a;border-radius:50%;font-weight:700;margin-right:6px}
.jump{color:#c96a1f;font-size:12px;font-family:monospace}
.res-wrap{margin-top:20px;border-top:1px dashed #e0d2c0;padding-top:16px}
.res-wrap h3{font-size:15px;color:#8a6a2a;margin:0 0 10px}
.res{background:#fffaf3;border:1px solid #f0dfc5;border-radius:6px;padding:10px 14px;margin:8px 0;font-size:13px}
.res b{color:#c96a1f}
.hook{font-size:12px;color:#8a9a8a;margin-top:12px;font-style:italic}
.sec{font-size:12px;color:#bbb;margin:20px 0 4px;font-weight:600;letter-spacing:1px}
</style></head><body>
<h1>原创分支测评样题 · 预览</h1>
<div class="sub">拾光心理 Seeksoul · 生成 2026-12-01 · 三套样题</div>
<div class="notice">玩法参照趣测屋「路径跳转」骨架，题干/选项/结果文案 100% 原创，不含任何原文。趣味自评，非心理诊断。</div>
''']

for q in d['quizzes']:
    parts.append(f'<div class="quiz"><h2>{esc(q["title"])}</h2>')
    parts.append(f'<div class="qid">{q["id"]}</div>')
    parts.append(f'<div class="desc">{esc(q["desc"])}</div>')
    parts.append(f'<div class="warn">{esc(q["warning"])}</div>')
    parts.append('<div class="sec">题目 · 分支树</div>')
    for i, qq in enumerate(q['questions'], 1):
        parts.append(f'<div class="q"><div class="qt">Q{i}. {esc(qq["question"])}</div>')
        for k, a in qq['answer'].items():
            nxt = a['next']
            dest = f'Q{nxt}' if nxt.isdigit() else f'结果 {nxt}'
            parts.append(f'<div class="opt"><span class="key">{k.upper()}</span>{esc(a["title"])} <span class="jump">→ {dest}</span></div>')
        parts.append('</div>')
    parts.append('<div class="res-wrap"><h3>结果文案</h3>')
    for r, res in q['results'].items():
        parts.append(f'<div class="res"><b>{r} · {esc(res["title"])}</b><br>{esc(res["desc"])}</div>')
    parts.append(f'<div class="hook">转化钩子：{esc(q["professional_hook"])}</div>')
    parts.append('</div></div>')

parts.append('</body></html>')
open(os.path.join(OUT, '预览.html'), 'w', encoding='utf-8').write('\n'.join(parts))
print('saved 预览.html')
