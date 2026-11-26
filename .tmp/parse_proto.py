import re, os, json

SRC = r"D:\code\counseling\需求\拾光心理测试小程序_原型_v1.4.html"
OUT = r"D:\code\counseling\.tmp\prototype_clean.html"

html = open(SRC, encoding="utf-8").read()
# 去掉设计工具注入的节点属性
html = re.sub(r'\s*data-page-node-id="[^"]*"', '', html)
open(OUT, "w", encoding="utf-8").write(html)

# 按 page-Txx 切分
pat = re.compile(r'<div id="(page-T\d+)"[^>]*>(.*?)(?=<div id="page-T\d+"|\Z)', re.S)
pages = pat.findall(html)

# 提取 sidebar 导航项（名称）
nav = re.findall(r'<div class="nav-item[^"]*"[^>]*onclick="go\(\'(\w+)\'\)"[^>]*>(?:<span[^>]*>[^<]*</span>)?([^<]+)</div>', html)

print("=== 干净HTML已生成:", OUT, "行数:", html.count(chr(10))+1)
print("\n=== 导航项 %d 个 ===" % len(nav))
for pid, name in nav:
    print(f"  {pid}: {name.strip()}")

print("\n=== 页面结构摘要 ===")
for pid, body in pages:
    lab = re.search(r'class="phone-lab"[^>]*>([^<]*)<', body)
    lab = lab.group(1).strip() if lab else "?"
    # pg 内一级子元素 class
    pg = re.search(r'class="pg"[^>]*>(.*)', body, re.S)
    classes = []
    if pg:
        for m in re.finditer(r'<div class="([^"]+)"', pg.group(1)):
            c = m.group(1).split()[0]
            if c not in classes and c not in ('phone-wrap','phone','screen','screen-scroll','tabbar','home-ind'):
                classes.append(c)
    gotos = sorted(set(re.findall(r'go\(\'(\w+)\'\)', body)))
    print(f"\n[{pid}] {lab}")
    print("   区块:", " ".join(classes[:24]))
    print("   跳转:", ",".join(gotos))
