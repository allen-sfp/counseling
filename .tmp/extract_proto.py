# -*- coding: utf-8 -*-
"""用标签栈精确切片提取每页 .pg 内部 HTML 与 .tabbar 完整 HTML，避免正则误吞闭合标签。"""
import re, json

SRC = r"D:\code\counseling\.tmp\prototype_clean.html"
html = open(SRC, encoding="utf-8").read()

def inner_of_div(fragment, class_token):
    """返回 fragment 中第一个 class 含 class_token 的 div 的内部 HTML（精确括号匹配）。"""
    token = re.compile(r'<(/?)div\b[^>]*>', re.I)
    stack = []
    for m in token.finditer(fragment):
        if m.group(1) == '/':
            if stack:
                start, open_end, tagtext = stack.pop()
                if class_token in tagtext:
                    return fragment[open_end:m.start()]
        else:
            if m.group(0).rstrip().endswith('/>'):
                continue
            stack.append((m.start(), m.end(), m.group(0)))
    return None

# 按 page-Txx 切分（页面 div 边界）
pat = re.compile(r'<div id="(page-T\d+)"[^>]*>(.*?)(?=<div id="page-T\d+"|\Z)', re.S)
pages_html = pat.findall(html)

out = {}
for pid, body in pages_html:
    key = pid.replace("page-", "")
    inner = inner_of_div(body, 'class="pg"') or ""
    inner = inner.strip()
    tabbar = inner_of_div(body, 'class="tabbar"')
    content = inner
    if tabbar:
        content = inner + '\n<div class="tabbar">' + tabbar.strip() + '</div>'
    lab = re.search(r'class="phone-lab"[^>]*>([^<]*)<', body)
    gotos = sorted(set(re.findall(r"go\('(\w+)'\)", body)))
    out[key] = {
        "lab": lab.group(1).strip() if lab else "",
        "hasTabbar": bool(tabbar),
        "gotos": gotos,
        "html": content,
    }

open(r"D:\code\counseling\.tmp\proto_pages.json", "w", encoding="utf-8").write(
    json.dumps(out, ensure_ascii=False, indent=1)
)
print("页面数:", len(out))
for k in sorted(out, key=lambda x: int(x[1:])):
    v = out[k]
    print(f"  {k}: tabbar={v['hasTabbar']} html={len(v['html'])}")
