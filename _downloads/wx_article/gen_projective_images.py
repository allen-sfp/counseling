# -*- coding: utf-8 -*-
"""生成 20 张原创心理投射测试图（墨迹/场景剪影/抽象图形/线条/符号），
程序绘制，版权自有可商用。无标准答案，供联想式心理测试使用。"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter

OUT = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\微信测评题_原创合规_20261129\图片型_心理投射\images"
os.makedirs(OUT, exist_ok=True)
random.seed(302026)

S = 720  # 高分辨率，最后缩到 600
BG = (247, 245, 241)
INK = (52, 56, 64)
SOFT = (110, 116, 126)


def new():
    im = Image.new("RGB", (S, S), BG)
    return im, ImageDraw.Draw(im)


def finish(im, name):
    im = im.resize((600, 600), Image.LANCZOS)
    im.save(os.path.join(OUT, name), quality=95)


def inkblot(seed, name):
    """对称墨迹图（罗夏式），左右镜像"""
    random.seed(seed)
    im, d = new()
    # 在右半边生成若干不规则多边形，镜像到左边
    for _ in range(random.randint(3, 5)):
        cx = random.randint(S // 2 + 40, S - 120)
        cy = random.randint(120, S - 120)
        n = random.randint(7, 12)
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            r = random.randint(30, 110)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        # 右半
        d.polygon(pts, fill=INK)
        # 镜像左半
        mirror = [(S - x, y) for (x, y) in pts]
        d.polygon(mirror, fill=INK)
    # 中轴主体
    r = random.randint(40, 70)
    d.ellipse([S // 2 - r, S // 2 - r, S // 2 + r, S // 2 + r], fill=INK)
    im = im.filter(ImageFilter.GaussianBlur(1.2))
    finish(im, name)


def window_scene(kind, name):
    """窗框 + 窗外剪影场景"""
    im, d = new()
    # 窗框
    m = 70
    d.rectangle([m, m, S - m, S - m], outline=INK, width=10)
    d.line([S // 2, m, S // 2, S - m], fill=INK, width=8)
    d.line([m, S // 2, S - m, S // 2], fill=INK, width=8)
    # 每格内独立绘制景物（上排两格 + 下排两格）
    if kind == "mountain":
        # 上排：山峰 + 太阳
        for k in range(3):
            bx = m + 30 + k * 200
            d.polygon([(bx, S // 2 - 12), (bx + 90, m + 90 + k * 20), (bx + 180, S // 2 - 12)], fill=SOFT)
        d.ellipse([S - 260, m + 30, S - 180, m + 110], fill=INK)
        # 下排：湖面波纹
        for i in range(4):
            y = S // 2 + 60 + i * 45
            d.line([m + 40, y, S - m - 40, y], fill=SOFT, width=5)
    elif kind == "sunset":
        d.ellipse([S // 2 - 80, S // 2 - 80, S // 2 + 80, S // 2 + 80], fill=SOFT)
        for i in range(6):
            y = m + 40 + i * 60
            d.line([m + 30, y, m + 200, y], fill=INK, width=5)
            d.line([S // 2 + 30, y, S - m - 30, y], fill=INK, width=5)
    elif kind == "tree":
        # 下排中央一棵树
        d.rectangle([S // 2 - 18, S // 2 + 90, S // 2 + 18, S - m - 10], fill=SOFT)
        d.ellipse([S // 2 - 120, S // 2 + 10, S // 2 + 120, S // 2 + 180], fill=INK)
        d.ellipse([m + 40, m + 40, m + 150, m + 150], fill=SOFT)
    elif kind == "rain":
        random.seed(7)
        for _ in range(70):
            x = random.randint(m + 20, S - m - 20)
            y = random.randint(m + 20, S - m - 20)
            d.line([x, y, x - 14, y + 38], fill=SOFT, width=4)
    finish(im, name)


def abstract_shape(kind, name):
    """抽象几何构图，可多解读"""
    random.seed(kind)
    im, d = new()
    cx, cy = S // 2, S // 2
    if kind == "circles":
        for i in range(5):
            r = 50 + i * 42
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=INK, width=6)
    elif kind == "overlap":
        d.ellipse([cx - 160, cy - 160, cx + 80, cy + 80], outline=INK, width=8)
        d.ellipse([cx - 80, cy - 80, cx + 160, cy + 160], outline=SOFT, width=8)
        d.rectangle([cx - 40, cy - 200, cx + 40, cy + 200], outline=INK, width=6)
    elif kind == "radial":
        for i in range(12):
            a = 2 * math.pi * i / 12
            d.line([cx, cy, cx + 230 * math.cos(a), cy + 230 * math.sin(a)], fill=INK, width=5)
        d.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], fill=SOFT)
    elif kind == "steps":
        for i in range(6):
            x = 120 + i * 85
            y = S - 140 - i * 70
            d.rectangle([x, y, x + 70, S - 120], outline=INK, width=6)
    elif kind == "waves":
        for k in range(4):
            pts = []
            for x in range(80, S - 80, 8):
                y = 180 + k * 110 + 40 * math.sin((x - 80) / 60 + k)
                pts.append((x, y))
            d.line(pts, fill=INK if k % 2 == 0 else SOFT, width=7)
    finish(im, name)


def line_mood(kind, name):
    """线条情绪图"""
    random.seed(kind)
    im, d = new()
    if kind == "spiral":
        pts = []
        for i in range(400):
            t = i / 400 * 6 * math.pi
            r = 10 + t * 16
            pts.append((S // 2 + r * math.cos(t), S // 2 + r * math.sin(t)))
        d.line(pts, fill=INK, width=6)
    elif kind == "zigzag":
        pts = []
        for i in range(14):
            x = 80 + i * 44
            y = S // 2 + (120 if i % 2 else -120)
            pts.append((x, y))
        d.line(pts, fill=INK, width=8)
    elif kind == "loop":
        for i in range(5):
            x = 150 + i * 105
            d.ellipse([x - 60, S // 2 - 150, x + 60, S // 2 + 150], outline=INK if i % 2 else SOFT, width=6)
    elif kind == "maze":
        x, y, w, h = 120, 120, S - 240, S - 240
        d.rectangle([x, y, x + w, y + h], outline=INK, width=6)
        for i in range(1, 5):
            d.line([x + i * w / 5, y, x + i * w / 5, y + h * (0.5 + 0.1 * i)], fill=SOFT, width=5)
            d.line([x, y + i * h / 5, x + w * (0.4 + 0.12 * i), y + i * h / 5], fill=SOFT, width=5)
    finish(im, name)


def symbol_story(kind, name):
    """符号组合图，引发故事联想"""
    random.seed(kind)
    im, d = new()
    if kind == "door":
        d.rectangle([S // 2 - 120, 180, S // 2 + 120, S - 120], outline=INK, width=10)
        d.ellipse([S // 2 + 60, S // 2 - 10, S // 2 + 90, S // 2 + 20], fill=INK)
        d.line([S // 2 - 120, S - 120, S // 2 + 120, S - 120], fill=SOFT, width=6)
    elif kind == "path":
        d.polygon([(S // 2 - 40, S - 100), (S // 2 + 40, S - 100), (S // 2 + 180, 200), (S // 2 - 180, 200)], outline=INK)
        for i in range(4):
            y = S - 160 - i * 100
            d.line([S // 2 - 30 - i * 20, y, S // 2 + 30 + i * 20, y], fill=SOFT, width=5)
    elif kind == "keys":
        for i in range(3):
            cx = 200 + i * 160
            cy = 250 + (i % 2) * 180
            d.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], outline=INK, width=8)
            d.line([cx, cy + 40, cx, cy + 160], fill=INK, width=8)
            d.line([cx, cy + 160, cx + 35, cy + 160], fill=INK, width=8)
    elif kind == "clouds":
        for i in range(4):
            cx = 160 + (i % 2) * 300
            cy = 180 + i * 110
            d.ellipse([cx - 90, cy - 45, cx + 90, cy + 45], fill=SOFT if i % 2 else INK)
    finish(im, name)


for i in range(1, 5):
    inkblot(100 + i, f"INK-{i:03d}.png")
for i, k in enumerate(["mountain", "sunset", "tree", "rain"], 1):
    window_scene(k, f"SCE-{i:03d}.png")
for i, k in enumerate(["circles", "overlap", "radial", "steps"], 1):
    abstract_shape(k, f"ABS-{i:03d}.png")
for i, k in enumerate(["spiral", "zigzag", "loop", "maze"], 1):
    line_mood(k, f"LIN-{i:03d}.png")
for i, k in enumerate(["door", "path", "keys", "clouds"], 1):
    symbol_story(k, f"SYM-{i:03d}.png")

print("生成图片:", len(os.listdir(OUT)), "张 ->", OUT)
for fn in sorted(os.listdir(OUT)):
    print(f"  {fn}: {os.path.getsize(os.path.join(OUT, fn))} bytes")
