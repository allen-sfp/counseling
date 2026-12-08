# -*- coding: utf-8 -*-
"""按 DOM 顺序解析微信文章 js_content 正文：文字块 + 图片 URL 序列。
仅用标准库。输出 structured.json 供后续下载/排版使用。
"""
import re, html, json, os
from html.parser import HTMLParser

SRC = r'D:/code/counseling/_downloads/wx_article/article.html'
OUT = r'D:/code/counseling/_downloads/wx_article/structured.json'

raw = open(SRC, encoding='utf-8', errors='ignore').read()

# ---------- 元信息 ----------
def grab(pat, default=''):
    m = re.search(pat, raw)
    return html.unescape(m.group(1)).strip() if m else default

meta = {
    'title': grab(r'<meta property="og:title" content="(.*?)"')
             or grab(r'var msg_title = ["\'](.*?)["\']'),
    'desc': grab(r'<meta property="og:description" content="(.*?)"')
            or grab(r'var msg_desc = ["\'](.*?)["\']'),
    'account': grab(r'var nickname = ["\'](.*?)["\']')
               or grab(r'<a[^>]*id="js_name"[^>]*>(.*?)</a>'),
    'link': grab(r'var msg_link = ["\'](.*?)["\']'),
    'ct': grab(r'var ct = ["\'](.*?)["\']'),
    'author': grab(r'var author = ["\'](.*?)["\']'),
}
# 去掉账号里可能的 HTML 标签
meta['account'] = re.sub(r'<[^>]+>', '', meta['account']).strip()

# ---------- 正文 DOM 顺序提取 ----------
BLOCK_TAGS = {'p', 'section', 'div', 'br', 'h1', 'h2', 'h3', 'h4', 'li', 'blockquote'}

class ContentParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.capturing = False
        self.depth = 0
        self.seq = []
        self.buf = []

    def _flush(self):
        t = ''.join(self.buf)
        t = re.sub(r'[\u200b\xa0\u3000]+', ' ', t)
        t = re.sub(r'\s+', ' ', t).strip()
        if t:
            self.seq.append({'type': 'text', 'text': t})
        self.buf = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if not self.capturing:
            if tag == 'div' and a.get('id') == 'js_content':
                self.capturing = True
                self.depth = 1
            return
        if tag == 'div':
            self.depth += 1
        if tag == 'img':
            src = a.get('data-src') or a.get('src') or ''
            if src:
                self._flush()
                src = html.unescape(src)
                idx = ''
                m = re.search(r'#imgIndex=(\d+)', src)
                if m:
                    idx = m.group(1)
                src = src.split('#')[0]
                self.seq.append({
                    'type': 'img', 'url': src, 'imgIndex': idx,
                    'ratio': a.get('data-ratio', ''),
                    'w': a.get('data-w', ''), 'alt': a.get('alt', ''),
                })
        elif tag in BLOCK_TAGS:
            self._flush()

    def handle_endtag(self, tag):
        if not self.capturing:
            return
        if tag in BLOCK_TAGS:
            self._flush()
        if tag == 'div':
            self.depth -= 1
            if self.depth <= 0:
                self._flush()
                self.capturing = False

    def handle_data(self, data):
        if self.capturing:
            self.buf.append(data)

p = ContentParser()
p.feed(raw)

# 文本去重：相邻重复段落（微信常见分隔装饰）保留，只压缩完全连续的空块
seq = p.seq
img_count = sum(1 for x in seq if x['type'] == 'img')
text_count = sum(1 for x in seq if x['type'] == 'text')

# 图片 URL 统计（去重清单）
urls = [x['url'] for x in seq if x['type'] == 'img']
uniq = list(dict.fromkeys(urls))

out = {
    'meta': meta,
    'stats': {'blocks': len(seq), 'images': img_count,
              'unique_images': len(uniq), 'text_blocks': text_count},
    'sequence': seq,
}
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('META:', json.dumps(meta, ensure_ascii=False))
print('STATS:', json.dumps(out['stats'], ensure_ascii=False))
print('saved ->', OUT)
