# -*- coding: utf-8 -*-
"""把原型 CSS 转成 uni-app 全局样式：
   - 用 .proto-page 作用域包裹，避免污染旧主站
   - px → rpx（原型 360px 宽设计 → 750rpx 基准，系数 750/375=2）
   - 去掉原型专用的外层框架（sidebar/stage/phone/app/body）
   - 变量 :root 提到 page 级
"""
import re

SRC = r'D:\code\counseling\.tmp\proto_style.css'
OUT = r'D:\code\counseling\apps\customer\src\styles\proto.css'
css = open(SRC, encoding='utf-8').read()

# 提取 :root 变量块
root = re.search(r':root\s*\{([^}]*)\}', css, re.S)
vars_block = root.group(1).strip() if root else ''
# 保留 page 级变量定义作为兜底，但所有引用会展开成字面值
var_lines = [l.strip() for l in vars_block.split('\n') if l.strip()]
VARS = dict(re.findall(r'(--[a-z0-9-]+)\s*:\s*([^;]+);', vars_block))

def expand_var(m):
    return VARS.get(m.group(1), m.group(0))

# WXSS 不支持通用选择器 *，展开为小程序组件标签枚举
WX_TAGS = 'view, text, image, button, input, textarea, scroll-view, swiper, swiper-item, navigator, rich-text'

# 去掉 :root 块、body/.app/.sidebar/.stage/.phone/.canvas/.brand/.nav/.side-foot 等原型外壳
css = re.sub(r':root\s*\{[^}]*\}', '', css, flags=re.S)
drop_prefixes = ('body', '.app', '.sidebar', '.brand', '.nav-', '.nav ', '.side-foot', '.stage', '.canvas',
                 '.phone', '.screen', '.statusbar', '.home-ind')
out_lines = []
for line in css.split('\n'):
    s = line.strip()
    if not s:
        continue
    # 选择器首段
    sel = s.split('{')[0].strip()
    first = sel.split(',')[0].strip()
    if any(first == d or first.startswith(d) for d in drop_prefixes):
        # 特殊：保留 .screen-scroll（我们需要滚动容器）和 statusbar 由手写
        if first.startswith('.screen-scroll'):
            pass
        else:
            continue
    out_lines.append(s)
css = '\n'.join(out_lines)

# 展开 CSS 变量引用为字面值（WXSS 对 var() 的支持依赖基础库版本）
css = re.sub(r'var\((--[a-z0-9-]+)\)', expand_var, css)
# 去掉 WXSS 不识别的 webkit 私有属性与滚动条伪元素规则
css = re.sub(r'-webkit-[a-z-]+\s*:\s*[^;}]+;?', '', css)
css = '\n'.join(l for l in css.split('\n') if '::-webkit-scrollbar' not in l)

# px → rpx（保留 0、保留小数；排除已经在 rpx 的）
def px2rpx(m):
    val = m.group(1)
    f = float(val)
    if f == 0:
        return '0rpx'
    # 保留一位小数
    r = f * 2
    return ('%g' % round(r, 2)) + 'rpx'
css = re.sub(r'(-?\d+(?:\.\d+)?)px\b', px2rpx, css)

# 组装
header = f"""/* 由原型 v1.0 自动转换生成 · 作用域 .proto-page · px→rpx(×2) */
page {{
{chr(10).join('  ' + l for l in var_lines)}
}}

.proto-page {{
  min-height: 100vh;
  background: var(--bg);
  color: var(--ink);
  font-size: 26rpx;
  line-height: 1.5;
}}
.proto-page .statusbar {{
  height: 80rpx; display:flex; align-items:center; justify-content:space-between;
  padding: 0 44rpx; font-size: 24rpx; font-weight:700; background: var(--bg);
}}
.proto-page .statusbar .sb-r {{ display:flex; gap:8rpx; align-items:center; font-size:22rpx; }}
.proto-page .screen-scroll {{ height: calc(100vh - 80rpx); }}
.proto-page .pg {{ padding: 4rpx 32rpx 40rpx; }}
.proto-page .b {{ font-weight:700; }}
.proto-page .sm {{ display:block; font-size:18rpx; font-weight:400; margin-top:2rpx; }}
.proto-page text {{ display:inline; }}
/* 原型里内联 style 的 linear-gradient 保留；view 需支持 */
.proto-page view {{ position:relative; }}

"""
# 把每条规则选择器前加 .proto-page（@keyframes 除外）
final = []
i = 0
lines = css.split('\n')
while i < len(lines):
    ln = lines[i]
    if ln.startswith('@keyframes'):
        # 保留整块
        block = [ln]; i += 1
        depth = ln.count('{') - ln.count('}')
        while i < len(lines) and depth > 0:
            block.append(lines[i]); depth += lines[i].count('{') - lines[i].count('}'); i += 1
        final.append('\n'.join(block))
        continue
    if '{' in ln:
        sel = ln.split('{')[0].strip()
        rest = ln[ln.index('{'):]
        # WXSS 不支持 * 通用选择器，换成小程序组件标签枚举
        if sel == '*':
            sel = WX_TAGS
        # 多选择器
        newsel = ', '.join('.proto-page ' + p.strip() for p in sel.split(','))
        final.append(newsel + ' ' + rest)
    else:
        final.append(ln)
    i += 1

# header 里的手写规则同样展开变量并换算单位
header = re.sub(r'var\((--[a-z0-9-]+)\)', expand_var, header)
header = re.sub(r'(-?\d+(?:\.\d+)?)px\b', px2rpx, header)

open(OUT, 'w', encoding='utf-8').write(header + '\n'.join(final) + '\n')
print('CSS 已生成:', OUT)
print('变量数:', len(var_lines), '规则行数:', len(final))
