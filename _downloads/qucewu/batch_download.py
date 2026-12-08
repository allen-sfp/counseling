# -*- coding: utf-8 -*-
"""批量下载趣测屋全量题目：遍历 getQuizInfo?id=1..MAX_ID
限速抓取，跳过空响应，原始JSON存 raw/，JSONL 汇总，断点续传。
"""
import json, os, time, urllib.request, urllib.error

BASE = r'D:/code/counseling/_downloads/qucewu'
RAW = os.path.join(BASE, 'raw')
os.makedirs(RAW, exist_ok=True)
URL = 'https://qc-ssl.itwlw.com/index.php/App/Index/getQuizInfo?id='

MAX_ID = 13000
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    'Referer': 'https://qc-ssl.itwlw.com/',
}

def fetch(qid, retries=2):
    req = urllib.request.Request(URL + str(qid), headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        data = r.read().decode('utf-8', errors='ignore')
    d = json.loads(data)
    # 有效题目：有 title 且 question 字段非空
    if isinstance(d, dict) and d.get('title') and d.get('question'):
        return d
    return None

ok = empty = fail = 0
manifest_path = os.path.join(BASE, 'manifest.jsonl')
# 断点续传：读取已完成的 id
done = set()
if os.path.exists(manifest_path):
    for line in open(manifest_path, encoding='utf-8'):
        try:
            done.add(json.loads(line)['id'])
        except Exception:
            pass
print(f'resume: {len(done)} ids already done', flush=True)

mf = open(manifest_path, 'a', encoding='utf-8')
for qid in range(1, MAX_ID + 1):
    if str(qid) in done or qid in done:
        continue
    fp = os.path.join(RAW, f'{qid}.json')
    if os.path.exists(fp):  # 已下过但没进manifest
        try:
            d = json.load(open(fp, encoding='utf-8'))
            if d.get('title'):
                mf.write(json.dumps({'id': qid, 'title': d['title'], 'status': 'ok'}, ensure_ascii=False) + '\n')
                ok += 1
            else:
                empty += 1
        except Exception:
            pass
        continue
    try:
        d = fetch(qid)
        if d:
            with open(fp, 'w', encoding='utf-8') as f:
                json.dump(d, f, ensure_ascii=False)
            mf.write(json.dumps({'id': qid, 'title': d['title'], 'status': 'ok'}, ensure_ascii=False) + '\n')
            ok += 1
        else:
            empty += 1
            mf.write(json.dumps({'id': qid, 'status': 'empty'}, ensure_ascii=False) + '\n')
    except Exception as e:
        fail += 1
        mf.write(json.dumps({'id': qid, 'status': 'fail', 'err': str(e)[:80]}, ensure_ascii=False) + '\n')
    if qid % 100 == 0:
        mf.flush()
        print(f'progress {qid}/{MAX_ID} ok={ok} empty={empty} fail={fail}', flush=True)
    time.sleep(0.12)

mf.close()
print(f'DONE ok={ok} empty={empty} fail={fail} total={MAX_ID}', flush=True)
