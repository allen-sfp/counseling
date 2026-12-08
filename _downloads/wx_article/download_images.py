# -*- coding: utf-8 -*-
"""下载 structured.json 中全部唯一图片到本地 images/ 目录。
用标准库 urllib，带 Referer（微信图片防盗链需要）。
重命名为 img_001.ext ... 顺序按首次出现；映射写入 url_map.json。
"""
import json, os, re, urllib.request, time

BASE = r'D:/code/counseling/_downloads/wx_article'
IMGDIR = os.path.join(BASE, 'images')
os.makedirs(IMGDIR, exist_ok=True)

d = json.load(open(os.path.join(BASE, 'structured.json'), encoding='utf-8'))
urls = []
for b in d['sequence']:
    if b['type'] == 'img' and b['url'] not in urls:
        urls.append(b['url'])

def ext_of(url):
    m = re.search(r'wx_fmt=(\w+)', url)
    if m:
        e = m.group(1).lower()
        return {'jpeg': 'jpg', 'jpg': 'jpg', 'png': 'png', 'gif': 'gif', 'webp': 'webp'}.get(e, e)
    if 'mmbiz_gif' in url or 'gif' in url:
        return 'gif'
    if 'mmbiz_png' in url:
        return 'png'
    return 'jpg'

url_map = {}
ok = fail = 0
headers = {
    'Referer': 'https://mp.weixin.qq.com/',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
}
for i, url in enumerate(urls, 1):
    ext = ext_of(url)
    fn = f'img_{i:03d}.{ext}'
    fp = os.path.join(IMGDIR, fn)
    if os.path.exists(fp) and os.path.getsize(fp) > 100:
        url_map[url] = fn
        ok += 1
        continue
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        if len(data) < 100:
            raise ValueError(f'tiny file {len(data)}')
        open(fp, 'wb').write(data)
        url_map[url] = fn
        ok += 1
        print(f'[{i:2d}/{len(urls)}] OK   {fn}  {len(data)//1024}KB')
    except Exception as e:
        fail += 1
        print(f'[{i:2d}/{len(urls)}] FAIL {url[-50:]} -> {e}')
    time.sleep(0.15)

json.dump(url_map, open(os.path.join(BASE, 'url_map.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=2)
print(f'\nDONE ok={ok} fail={fail} total={len(urls)} mapped={len(url_map)}')
