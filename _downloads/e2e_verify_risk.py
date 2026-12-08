# -*- coding: utf-8 -*-
"""验证 G-23 高风险硬中断：PHQ9 第9题答阳性 -> 立即中断"""
import json, urllib.request, urllib.error
BASE='http://localhost:3100/api'
def call(m,p,b=None,t=None):
    h={'Content-Type':'application/json'}
    if t: h['Authorization']='Bearer '+t
    d=json.dumps(b).encode() if b is not None else None
    req=urllib.request.Request(BASE+p,data=d,headers=h,method=m)
    try:
        with urllib.request.urlopen(req,timeout=15) as r: return json.loads(r.read().decode())
    except urllib.error.HTTPError as e: return json.loads(e.read().decode())

t=call('POST','/c/auth/wx-login',{'code':'mock:e2e-risk'})['data']['tokens']['accessToken']
s=call('POST','/q/sessions',{'quizId':'PHQ9','kind':'scale'},t)
sid=s['data']['sessionId']; qs=s['data']['questions']
print('[1] 会话创建, 题目数',len(qs))
# 前8题答0分选项，第9题答最高分（阳性）
for q in qs:
    no=q.get('no'); opts=q.get('options') or []
    if isinstance(opts,dict): keys=list(opts.keys())
    else: keys=[str(o.get('key') or o.get('value') or chr(65+i)) for i,o in enumerate(opts)]
    if not keys: continue
    pick = keys[-1] if no==9 else keys[0]  # 第9题选最后一个(最严重)
    ans=call('POST',f'/q/sessions/{sid}/answers',{'no':int(no),'option':str(pick).upper()},t)
    if ans.get('code')!=0:
        print('  答题返回:',json.dumps(ans,ensure_ascii=False)[:300])
    if ans.get('data',{}).get('interrupt'):
        print('[2] 硬中断触发! 第',no,'题')
        print('    返回:',json.dumps(ans['data'],ensure_ascii=False)[:500])
        break
else:
    print('[2] 未触发中断（检查选项映射）')
