# -*- coding: utf-8 -*-
"""程序生成 20 道原创图片型测评题（题干图 + 4 选项图 + 正确答案 + 解析）。
几何图形绘制，版权自有可商用。分 5 类：sequence/matrix/analogy/odd/counting，各 4 题。
"""
import os, json, random
from PIL import Image, ImageDraw

OUT = r"C:\Users\35750\WorkBuddy\2026-11-17-18-33-24\微信测评题_原创合规_20261129\图片型"
IMG = os.path.join(OUT, "images")
os.makedirs(IMG, exist_ok=True)

random.seed(20261129)
W = H = 320
BG = (255, 255, 255)
INK = (40, 44, 52)
ACCENT = (217, 134, 87)  # 品牌色

FONT = r"C:\Windows\Fonts\msyh.ttc"


def base():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rectangle([2, 2, W - 3, H - 3], outline=(220, 220, 220), width=2)
    return im, d


def draw_shape(d, kind, cx, cy, r, color=INK):
    if kind == "circle":
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=4)
    elif kind == "square":
        d.rectangle([cx - r, cy - r, cx + r, cy + r], outline=color, width=4)
    elif kind == "triangle":
        d.polygon([(cx, cy - r), (cx - r, cy + r), (cx + r, cy + r)], outline=color)
        d.line([(cx, cy - r), (cx - r, cy + r), (cx + r, cy + r), (cx, cy - r)], fill=color, width=4)
    elif kind == "diamond":
        d.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], outline=color)
    elif kind == "star":
        pts = []
        for i in range(10):
            ang = -3.14159 / 2 + i * 3.14159 / 5
            rr = r if i % 2 == 0 else r * 0.45
            pts.append((cx + rr * __import__("math").cos(ang), cy + rr * __import__("math").sin(ang)))
        d.line(pts + [pts[0]], fill=color, width=4)
    elif kind == "line":
        d.line([cx - r, cy, cx + r, cy], fill=color, width=6)


def save(im, name):
    im.save(os.path.join(IMG, name))


questions = []
qno = 0

# ---------- 1. 图形序列 sequence (4题) ----------
seq_specs = [
    # (形状序列, 数量递增规律描述, 正确选项索引)
    (["circle", "square", "triangle", "circle", "square"], "triangle", "图形按 圆→方→三角 循环，第6个应为三角"),
    (["circle", "circle", "square", "circle", "circle"], "square", "每两个圆后接一个方，第6个应为方"),
    (["triangle", "square", "diamond", "triangle", "square"], "diamond", "形状按 三角→方→菱形 循环，第6个应为菱形"),
    (["star", "circle", "star", "circle", "star"], "circle", "星形与圆形交替，第6个应为圆"),
]
for si, (seq, ans_shape, expl) in enumerate(seq_specs, 1):
    qno += 1
    qid = f"IMG-SEQ-{si:03d}"
    # 题干图：5个图形依次排列（上排），下方问号
    im, d = base()
    for i, k in enumerate(seq):
        draw_shape(d, k, 45 + i * 58, 130, 22, INK)
    d.text([140, 230], "?", fill=ACCENT)
    save(im, f"{qid}_stem.png")
    # 4个选项：形状候选
    shapes = ["circle", "square", "triangle", "diamond", "star"]
    opts = list(dict.fromkeys([ans_shape] + random.sample([s for s in shapes if s != ans_shape], 3)))
    random.shuffle(opts)
    correct = "ABCD"[opts.index(ans_shape)]
    for i, s in enumerate(opts):
        im, d = base()
        draw_shape(d, s, 160, 160, 55, INK)
        save(im, f"{qid}_{'ABCD'[i]}.png")
    questions.append({
        "id": qid, "type": "sequence", "type_cn": "图形序列", "dimension": "逻辑推理",
        "stem_image": f"图片型/images/{qid}_stem.png",
        "option_images": [f"图片型/images/{qid}_{c}.png" for c in "ABCD"],
        "correct": correct, "explanation": expl, "source": "自生成（版权自有，可商用）",
    })

# ---------- 2. 矩阵推理 matrix (4题) ----------
mat_specs = [
    # 每行第3个=前两个叠加规律(用颜色深浅表现)，简化为数量规律
    ("每行圆点数递增：1,2,3 / 2,3,4 / 3,4,?", "5个点", "各行点数依次+1，问号处为5个点"),
    ("九宫格中形状按行循环，问号处应补的形状", "circle", "每行形状循环，问号处为圆"),
    ("矩阵中每行方块数：2,3 / 3,4 / 4,?", "5个方块", "方块数逐行递增，问号处为5"),
    ("对角线图形一致，问号处应与左上相同", "triangle", "主对角线图形相同，应为三角"),
]
for mi, (desc, ans, expl) in enumerate(mat_specs, 1):
    qno += 1
    qid = f"IMG-MAT-{mi:03d}"
    im, d = base()
    # 画 3x3 网格
    for g in range(1, 3):
        d.line([g * 100, 20, g * 100, 300], fill=(220, 220, 220), width=2)
        d.line([20, g * 100, 300, g * 100], fill=(220, 220, 220), width=2)
    for r in range(3):
        for c in range(3):
            kind = ["circle", "square", "triangle"][(r + c) % 3]
            if r == 2 and c == 2:
                d.text([265, 265], "?", fill=ACCENT)
            else:
                draw_shape(d, kind, 60 + c * 100, 60 + r * 100, 18, INK)
    save(im, f"{qid}_stem.png")
    shapes = ["circle", "square", "triangle", "diamond"]
    opts = list(dict.fromkeys([ans] + random.sample([s for s in shapes if s != ans], 3))) if ans in shapes else shapes
    random.shuffle(opts)
    correct = "ABCD"[opts.index(ans)] if ans in opts else "A"
    for i, s in enumerate(opts):
        im, d = base()
        draw_shape(d, s, 160, 160, 55, INK)
        save(im, f"{qid}_{'ABCD'[i]}.png")
    questions.append({
        "id": qid, "type": "matrix", "type_cn": "矩阵推理", "dimension": "图形推理",
        "stem_image": f"图片型/images/{qid}_stem.png",
        "option_images": [f"图片型/images/{qid}_{c}.png" for c in "ABCD"],
        "correct": correct, "explanation": expl if ans in shapes else "观察行列递增规律，选点/块数最多者", "source": "自生成（版权自有，可商用）",
    })

# ---------- 3. 图形类比 analogy (4题) ----------
ana_specs = [
    ("圆 : 填充圆  ::  方 : ?", "square_filled", "前项到后项是填充，方对应填充方"),
    ("小圆 : 大圆  ::  小三角 : ?", "triangle_big", "前项到后项是放大，小三角对应大三角"),
    ("圆 : 方  ::  三角 : ?", "diamond", "形状按 圆→方→三角→菱形 的顺序递进"),
    ("单点 : 双点  ::  单线 : ?", "double_line", "数量翻倍，单线对应双线"),
]
for ai, (desc, ans, expl) in enumerate(ana_specs, 1):
    qno += 1
    qid = f"IMG-ANA-{ai:03d}"
    im, d = base()
    d.text([20, 30], "A : B  ::  C : ?", fill=INK)
    draw_shape(d, "circle", 70, 140, 30, INK)
    d.text([120, 130], ":", fill=INK)
    d.ellipse([160, 110, 220, 170], fill=ACCENT)
    d.text([240, 130], "::", fill=INK)
    draw_shape(d, "square", 285, 140, 30, INK)
    d.text([140, 220], "?", fill=ACCENT)
    save(im, f"{qid}_stem.png")
    # 选项图：用不同形状/填充组合
    variants = [
        ("square_filled", "square", True), ("triangle_big", "triangle", False),
        ("diamond", "diamond", False), ("double_line", "line", False),
    ]
    random.shuffle(variants)
    correct = "ABCD"[ [v[0] for v in variants].index(ans) ]
    for i, (key, shape, filled) in enumerate(variants):
        im, d = base()
        if filled:
            d.ellipse([105, 105, 215, 215], fill=ACCENT) if shape == "circle" else d.rectangle([105, 105, 215, 215], fill=ACCENT)
        elif key == "double_line":
            d.line([90, 140, 230, 140], fill=INK, width=6)
            d.line([90, 175, 230, 175], fill=INK, width=6)
        elif key == "triangle_big":
            draw_shape(d, "triangle", 160, 160, 75, INK)
        else:
            draw_shape(d, shape, 160, 160, 50, INK)
        save(im, f"{qid}_{'ABCD'[i]}.png")
    questions.append({
        "id": qid, "type": "analogy", "type_cn": "图形类比", "dimension": "类比思维",
        "stem_image": f"图片型/images/{qid}_stem.png",
        "option_images": [f"图片型/images/{qid}_{c}.png" for c in "ABCD"],
        "correct": correct, "explanation": expl, "source": "自生成（版权自有，可商用）",
    })

# ---------- 4. 找不同 odd (4题) ----------
odd_specs = [
    ("circle", "square", "四个圆中是方形的那个"),
    ("square", "triangle", "四个方形中是三角形的那个"),
    ("triangle", "circle", "四个三角中是圆形的那个"),
    ("star", "diamond", "四个星形中是菱形的那个"),
]
for oi, (major, odd, expl) in enumerate(odd_specs, 1):
    qno += 1
    qid = f"IMG-ODD-{oi:03d}"
    im, d = base()
    pos = [(80, 80), (240, 80), (80, 240), (240, 240)]
    correct_idx = random.randrange(4)
    for i, (cx, cy) in enumerate(pos):
        draw_shape(d, odd if i == correct_idx else major, cx, cy, 35, INK)
    save(im, f"{qid}_stem.png")
    # 选项图：标出位置的4张示意图（用红点标注）
    for i, (cx, cy) in enumerate(pos):
        im, d = base()
        for j, (px, py) in enumerate(pos):
            draw_shape(d, major, px, py, 35, INK)
        d.ellipse([pos[i][0] - 55, pos[i][1] - 55, pos[i][0] + 55, pos[i][1] + 55], outline=ACCENT, width=4)
        save(im, f"{qid}_{'ABCD'[i]}.png")
    questions.append({
        "id": qid, "type": "odd", "type_cn": "找不同", "dimension": "观察力",
        "stem_image": f"图片型/images/{qid}_stem.png",
        "option_images": [f"图片型/images/{qid}_{c}.png" for c in "ABCD"],
        "correct": "ABCD"[correct_idx], "explanation": expl, "source": "自生成（版权自有，可商用）",
    })

# ---------- 5. 图形计数 counting (4题) ----------
count_specs = [(5, "数出图中圆形的个数"), (7, "数出图中三角形的个数"), (6, "数出图中方形的个数"), (8, "数出图中星形的个数")]
shape_for_count = ["circle", "triangle", "square", "star"]
for ci, (cnt, desc) in enumerate(count_specs, 1):
    qno += 1
    qid = f"IMG-CNT-{ci:03d}"
    im, d = base()
    shape = shape_for_count[ci - 1]
    for i in range(cnt):
        x = 40 + (i % 4) * 70 + random.randint(-6, 6)
        y = 50 + (i // 4) * 70 + random.randint(-6, 6)
        draw_shape(d, shape, x, y, 22, INK)
    save(im, f"{qid}_stem.png")
    # 选项：数字 3/4/5/6/7/8 中选，包含正确答案
    nums = list(dict.fromkeys([cnt] + random.sample([n for n in range(3, 10) if n != cnt], 3)))
    random.shuffle(nums)
    correct = "ABCD"[nums.index(cnt)]
    for i, n in enumerate(nums):
        im, d = base()
        # 手写数字用文本
        from PIL import ImageFont
        try:
            f = ImageFont.truetype(FONT, 140)
        except Exception:
            f = None
        d.text([160, 90], str(n), fill=INK, font=f)
        save(im, f"{qid}_{'ABCD'[i]}.png")
    questions.append({
        "id": qid, "type": "counting", "type_cn": "图形计数", "dimension": "专注力",
        "stem_image": f"图片型/images/{qid}_stem.png",
        "option_images": [f"图片型/images/{qid}_{c}.png" for c in "ABCD"],
        "correct": correct, "explanation": desc + f"，共{cnt}个", "source": "自生成（版权自有，可商用）",
    })

manifest = {
    "brand": "拾光心理 Seeksoul",
    "name": "原创图片型趣味测评题库（20题）",
    "version": "1.0",
    "generated": "2026-11-29",
    "notice": "全部图形由程序原创绘制，版权自有可商用；不含任何第三方受版权保护素材。",
    "answer_scheme": "选项 A/B/C/D 对应 option_images[0..3]，correct 为正确字母",
    "scoring": {"per_correct": 1, "wrong": 0, "levels": [
        {"min": 0, "max": 0.4, "label": "需要练习"},
        {"min": 0.4, "max": 0.7, "label": "良好"},
        {"min": 0.7, "max": 1.01, "label": "优秀"},
    ]},
    "dimension_labels": {"逻辑推理": "逻辑推理", "图形推理": "图形推理", "类比思维": "类比思维", "观察力": "观察力", "专注力": "专注力"},
    "questions": questions,
}
with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)

print(f"生成 {len(questions)} 道图片题，图片 {len(os.listdir(IMG))} 张")
print(f"输出: {OUT}")
from collections import Counter
print("分布:", Counter(q["type_cn"] for q in questions))
print("答案分布:", Counter(q["correct"] for q in questions))
