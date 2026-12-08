# -*- coding: utf-8 -*-
"""v0.6 端到端验证：登录 -> 创建会话 -> 逐题作答 -> 提交 -> 报告全免费"""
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

# 1) 登录
login = call('POST', '/c/auth/wx-login', {'code': 'mock:e2e-verify2'})
assert login['code'] == 0, login
token = login['data']['tokens']['accessToken']
print('[1] 登录成功 token长度:', len(token))

# 2) 创建会话（趣味文字题 love_temperature）
s = call('POST', '/q/sessions', {'quizId': 'love_temperature', 'kind': 'fun_text'}, token)
assert s['code'] == 0, s
sd = s['data']
sid = sd.get('sessionId') or sd.get('sid')
print('[2] 会话创建成功 sid=', sid, 'keys=', list(sd.keys()))
questions = sd.get('questions') or []
print('    下发题目数:', len(questions))

# 3) 逐题作答（选每题第一个选项；fun_text 用小写 key）
if questions:
    for q in questions:
        no = q.get('no') or q.get('questionNo')
        opts = q.get('options') or []
        # options 可能是 dict 或 list
        if isinstance(opts, dict):
            keys = list(opts.keys())
        else:
            keys = [str(o.get('key') or o.get('value') or chr(65+i)) for i,o in enumerate(opts)]
        if not keys:
            continue
        ans = call('POST', f'/q/sessions/{sid}/answers', {'no': int(no), 'option': str(keys[0]).lower()}, token)
        if ans['code'] != 0:
            print('    答题异常 no=', no, ans.get('message'))
            break
    else:
        print('[3] 全部题目作答完成（', len(questions), '题）')

# 4) 提交
sub = call('POST', f'/q/sessions/{sid}/submit', {}, token)
assert sub['code'] == 0, sub
sdata = sub['data']
print('[4] 提交成功 keys=', list(sdata.keys()))
print('    unlocked=', sdata.get('unlocked'), 'resultLabel=', sdata.get('resultLabel'), 'reportId=', sdata.get('reportId'))
rid = sdata.get('reportId')

# 5) 报告详情（全免费验证）
if rid:
    rep = call('GET', f'/q/reports/{rid}', token=token)
    assert rep['code'] == 0, rep
    rd = rep['data']
    print('[5] 报告详情 keys=', list(rd.keys()))
    print('    unlocked=', rd.get('unlocked'), 'unlockStatus=', rd.get('unlockStatus'))
    print('    suggestion有内容=', bool(rd.get('suggestion')))
    print('    resultLabel=', rd.get('resultLabel'))
    # 趣味题解读文案由 t06 前端自持（后端 suggestion 可为空），这里只验证报告已全量解锁
    ok = rd.get('unlocked') is True
    print('    注：趣味题解读文案由 t06 自持，后端 suggestion 可为空')
    print('')
    print('=== 趣味题全免费验证:', 'PASS' if ok else 'FAIL', '===')
