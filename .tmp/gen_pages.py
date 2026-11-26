# -*- coding: utf-8 -*-
"""把原型 v1.0 的 30 页原样转成 uni-app 页面：保留 class/文案/style，div→view, span→text。
   忠实还原原型为第一目标；交互 go()/pick() 按原型语义实现。"""
import re, json, os

SRC = r'D:\code\counseling\.tmp\proto_pages.json'
PAGES_DIR = r'D:\code\counseling\apps\customer\src\pages\quiz'
BASE = r'D:\code\counseling\apps\customer\src'

pages = json.load(open(SRC, encoding='utf-8'))
ROUTE = {k: '/pages/quiz/' + k.lower() for k in pages}

def title_of(lab):
    return lab.replace(' · ', '·').strip()

# ---------- 导航工具 ----------
nav = ['// 由原型 v1.0 自动生成：T 编号 → 页面路由', 'const ROUTE: Record<string, string> = {']
for k in sorted(pages, key=lambda x: int(x[1:])):
    nav.append(f"  {k}: '{ROUTE[k]}',")
nav += [
    '}',
    "const TAB = new Set(['T01','T02','T16','T11'])",
    'export function go(id: string): void {',
    '  const url = ROUTE[id]',
    '  if (!url) return',
    '  if (TAB.has(id)) { uni.reLaunch({ url }); return }',
    '  uni.navigateTo({ url, fail: () => uni.reLaunch({ url }) })',
    '}',
    'export default { go }',
]
open(os.path.join(BASE, 'utils', 'quiz-nav.ts'), 'w', encoding='utf-8').write('\n'.join(nav) + '\n')

# ---------- HTML → Vue template ----------
def convert(html):
    cnt = [0]
    def pick_repl(m):
        i = cnt[0]; cnt[0] += 1
        return f"@tap=\"pick({i})\" :class=\"sel==={i}?'sel':''\""
    def pickimg_repl(m):
        i = cnt[0]; cnt[0] += 1
        return f"@tap=\"pickImg({i})\" :class=\"sel==={i}?'sel':''\""
    html = re.sub(r'<button\b', '<view', html).replace('</button>', '</view>')
    html = html.replace('<div', '<view').replace('</div>', '</view>')
    html = html.replace('<span', '<text').replace('</span>', '</text>')
    html = re.sub(r'<small\b[^>]*>', '<text class="sm">', html).replace('</small>', '</text>')
    html = re.sub(r'<b\b[^>]*>', '<text class="b">', html).replace('</b>', '</text>')
    html = re.sub(r"onclick=\"go\('([^']+)'\)\"", lambda m: f'@tap="go(\'{m.group(1)}\')"', html)
    html = re.sub(r"onclick=\"pick\(this\)\"", pick_repl, html)
    html = re.sub(r"onclick=\"pickImg\(this\)\"", pickimg_repl, html)
    # 内联 style 的 px → rpx（linear-gradient 角度等 px 一并转换）
    def px2rpx(m):
        v = float(m.group(1))
        return '0' if v == 0 else '%grpx' % round(v * 2, 2)
    html = re.sub(r'(?<![-\w.])(\d+(?:\.\d+)?)px\b', px2rpx, html)
    return html

os.makedirs(PAGES_DIR, exist_ok=True)
for k, v in pages.items():
    tpl = convert(v['html'])
    sfc = f"""<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
{tpl}
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import {{ ref }} from 'vue'
import {{ go }} from '@/utils/quiz-nav'
const sel = ref(-1)
function pick(i: number) {{ sel.value = i }}
function pickImg(i: number) {{ sel.value = i }}
</script>
"""
    open(os.path.join(PAGES_DIR, k.lower() + '.vue'), 'w', encoding='utf-8').write(sfc)

# ---------- pages.json：把原型 30 页放到最前，T01 为首页 ----------
old = json.load(open(os.path.join(BASE, 'pages.json'), encoding='utf-8'))
proto_paths = {ROUTE[k].lstrip('/') for k in pages}
proto_pages = [{
    'path': ROUTE[k].lstrip('/'),
    'style': {
        'navigationBarTitleText': title_of(pages[k]['lab']),
        'navigationStyle': 'custom',
        'backgroundColor': '#F6F2EC',
    },
} for k in sorted(pages, key=lambda x: int(x[1:]))]
kept = [p for p in old['pages'] if p['path'] not in proto_paths]
old['pages'] = proto_pages + kept
# 原型页面自带 emoji tabbar，移除原生 tabBar 避免双重；旧页面 switchTab 会自动降级为 navigateTo 兜底
old.pop('tabBar', None)
old['globalStyle']['navigationBarBackgroundColor'] = '#F6F2EC'
open(os.path.join(BASE, 'pages.json'), 'w', encoding='utf-8').write(json.dumps(old, ensure_ascii=False, indent=2))

print('生成页面数:', len(pages))
print('pages.json 总页面:', len(old['pages']))
print('原生 tabBar 已移除（原型内嵌 tabbar）')
