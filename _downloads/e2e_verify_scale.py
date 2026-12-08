# -*- coding: utf-8 -*-
"""v0.6 端到端验证 - 专业量表全免费报告：登录 -> 会话 -> 作答 -> 提交 -> 报告含解读"""
import json, urllib.request, urllib.error

BASE = 'http://localhost:3100/api'

def call(method, path, body=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    data = json.dumps(body).encode('utf-8') if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        return json.loads(e.read().decode('utf-8'))

login = call('POST', '/c/auth/wx-login', {'code': 'mock:e2e-scale'})
token = login['data']['tokens']['accessToken']
print('[1] 登录成功')

# 专业量表 PHQ9
s = call('POST', '/q/sessions', {'quizId': 'PHQ9', 'kind': 'scale'}, token)
assert s['code'] == 0, s
sd = s['data']; sid = sd['sessionId']; questions = sd.get('questions') or []
print('[2] PHQ9 会话创建 sid=', sid, '题目数=', len(questions))

for q in questions:
    no = q.get('no') or q.get('questionNo')
    opts = q.get('options') or []
    if isinstance(opts, dict): keys = list(opts.keys())
    else: keys = [str(o.get('key') or o.get('value') or chr(65+i)) for i,o in enumerate(opts)]
    if not keys: continue
    ans = call('POST', f'/q/sessions/{sid}/answers', {'no': int(no), 'option': str(keys[0]).upper()}, token)
    if ans['code'] != 0:
        print('    答题异常:', ans.get('message')); break

sub = call('POST', f'/q/sessions/{sid}/submit', {}, token)
assert sub['code'] == 0, sub
sdata = sub['data']; rid = sdata.get('reportId')
print('[3] 提交: unlocked=', sdata.get('unlocked'), 'level=', sdata.get('level'), 'reportId=', rid)

rep = call('GET', f'/q/reports/{rid}', token=token)
rd = rep['data']
print('[4] 报告: unlocked=', rd.get('unlocked'), 'unlockStatus=', rd.get('unlockStatus'))
print('    suggestion有内容=', bool(rd.get('suggestion')), '| 前80字:', str(rd.get('suggestion'))[:80])
ok = rd.get('unlocked') is True and bool(rd.get('suggestion'))
print('')
print('=== 专业量表全免费验证:', 'PASS' if ok else 'FAIL', '===')
