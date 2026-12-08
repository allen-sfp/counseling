# -*- coding: utf-8 -*-
"""原型 v0.6.2：五人群卡片由 2 列网格 + wide 通栏卡改为单列人生时间轴。"""
p = r'D:/code/counseling/_downloads/qucewu/build_prototype.py'
s = open(p, encoding='utf-8').read()

old_css = """/* 人生阶段卡片 */
.audgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.audcard{position:relative;background:var(--card);border:1px solid transparent;border-radius:15px;padding:14px;box-shadow:var(--sh-sm);cursor:pointer;display:flex;flex-direction:column;gap:9px;transition:transform .18s,box-shadow .18s;overflow:hidden}
.audcard:hover{transform:translateY(-3px);box-shadow:var(--sh-md)}
.audcard.sel{box-shadow:0 0 0 2px var(--accent),var(--sh-md)}
.audcard.wide{grid-column:span 2;flex-direction:row;align-items:center;gap:12px}
.audcard .ad-ic{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:600;flex:0 0 40px}
.audcard .ad-txt{flex:1;min-width:0}
.audcard .ad-nm{font-size:13px;font-weight:600}
.audcard .ad-ds{font-size:10px;color:var(--muted);margin-top:3px;line-height:1.4}
.audcard .ad-ct{font-size:10px;color:var(--accent);background:var(--card);border:1px solid var(--accent);border-radius:20px;padding:3px 9px;align-self:flex-start;opacity:.9}
.audcard.wide .ad-ct{align-self:center}
.stage-track{display:flex;align-items:center;justify-content:space-between;margin:2px 14px 12px;position:relative}
.stage-track:before{content:'';position:absolute;left:6px;right:6px;top:50%;height:1px;background:var(--line);z-index:0}
.stage-node{width:9px;height:9px;border-radius:50%;z-index:1;transition:.15s}
.stage-node.on{box-shadow:0 0 0 3px rgba(217,134,87,.2)}
.audcard .ad-stage{align-self:flex-start;font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;letter-spacing:.5px}
.audcard.wide .ad-stage{align-self:center}
.scale-tag{font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;white-space:nowrap;margin-left:auto}
.tag-core{background:#FBEAF0;color:#A32E6B}
.tag-common{background:var(--card);color:var(--muted)}
.audcard .ad-check{position:absolute;right:10px;top:10px;width:18px;height:18px;border-radius:50%;color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center}"""

new_css = """/* 人生阶段 · 单列时间轴 */
.stageflow{margin:4px 0 4px}
.stagerow{display:flex;align-items:stretch;gap:10px;min-height:76px}
.sfrail{position:relative;flex:0 0 18px;display:flex;justify-content:center}
.sfline{position:absolute;left:50%;top:0;bottom:0;width:2px;transform:translateX(-50%);background:var(--line)}
.stagerow.last .sfline{display:none}
.sfdot{position:absolute;top:22px;left:50%;transform:translateX(-50%);width:14px;height:14px;border-radius:50%;border:2px solid;background:var(--card);display:flex;align-items:center;justify-content:center;z-index:1}
.sfdot i{width:5px;height:5px;border-radius:50%;display:block}
.sfcard{flex:1;min-width:0;position:relative;display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid transparent;border-radius:14px;padding:11px 12px;margin-bottom:10px;box-shadow:var(--sh-sm);cursor:pointer;transition:transform .18s,box-shadow .18s}
.sfcard:hover{transform:translateY(-2px);box-shadow:var(--sh-md)}
.stagerow.sel .sfcard{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent),var(--sh-md)}
.sfic{width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600;flex:0 0 36px}
.sftxt{flex:1;min-width:0}
.sftop{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sfstage{font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;white-space:nowrap}
.sfnm{font-size:13px;font-weight:600}
.sfds{font-size:10px;color:var(--muted);margin-top:3px;line-height:1.4}
.sfmeta{display:flex;align-items:center;gap:8px;margin-top:6px}
.sfpr{font-size:9px;font-weight:600;color:#A32E6B;background:#FBEAF0;border-radius:20px;padding:2px 7px}
.sftt{font-size:9px;color:var(--muted)}
.sfgo{font-size:18px;flex:0 0 auto}
.ad-check{position:absolute;right:10px;top:10px;width:16px;height:16px;border-radius:50%;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center}
.scale-tag{font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;white-space:nowrap;margin-left:auto}
.tag-core{background:#FBEAF0;color:#A32E6B}
.tag-common{background:var(--card);color:var(--muted)}"""

assert old_css in s, 'css block not found'
s = s.replace(old_css, new_css, 1)

old_render = """  b.innerHTML=`<div class="section"><p class="hint">从少年到银发，每个阶段都有适合你的量表 · 免费作答</p>
   <div class="stage-track">${D.audiences.map((a,i)=>`<div class="stage-node ${audFilter===i?'on':''}" style="background:${audFilter===i?th[i].c:th[i].t}"></div>`).join('')}</div>
   <div class="audgrid">
    ${D.audiences.map((a,i)=>`<div class="audcard ${i===4?'wide':''} ${audFilter===i?'sel':''}" style="--accent:${th[i].c}" onclick="setAud(${i})">
      ${audFilter===i?`<div class="ad-check" style="background:${th[i].c}">✓</div>`:''}
      <div class="ad-stage" style="background:${th[i].t};color:${th[i].c}">阶段 ${i+1}</div>
      <div class="ad-ic" style="background:${th[i].t};color:${th[i].c}">${a.icon}</div>
      <div class="ad-txt"><div class="ad-nm">${a.label}</div><div class="ad-ds">${a.desc}</div></div>
      <div class="ad-ct">${a.scales.length} 个量表</div>
    </div>`).join('')}
   </div>
   <div id="audList" style="margin-top:16px"></div></div>`;"""

new_render = """  b.innerHTML=`<div class="section"><p class="hint">从少年到银发，每个阶段都有适合你的量表 · 免费作答</p>
   <div class="stageflow">
    ${D.audiences.map((a,i)=>`<div class="stagerow ${i===4?'last':''} ${audFilter===i?'sel':''}" style="--accent:${th[i].c}">
      <div class="sfrail"><div class="sfline"></div><div class="sfdot" style="background:${th[i].t};border-color:${th[i].c}"><i style="background:${th[i].c}"></i></div></div>
      <div class="sfcard" onclick="setAud(${i})">
        ${audFilter===i?`<div class="ad-check" style="background:${th[i].c}">✓</div>`:''}
        <div class="sfic" style="background:${th[i].t};color:${th[i].c}">${a.icon}</div>
        <div class="sftxt"><div class="sftop"><span class="sfstage" style="background:${th[i].t};color:${th[i].c}">阶段 ${i+1}</span><span class="sfnm">${a.label}</span></div><div class="sfds">${a.desc}</div><div class="sfmeta"><span class="sfpr">${(PRIMARY_MAP[a.name]||[]).length} 个重点</span><span class="sftt">共 ${a.scales.length} 个量表</span></div></div>
        <div class="sfgo" style="color:${th[i].c}">›</div>
      </div>
    </div>`).join('')}
   </div>
   <div id="audList" style="margin-top:12px"></div></div>`;"""

assert old_render in s, 'audcard render block not found'
s = s.replace(old_render, new_render, 1)

pm_def = "const PRIMARY_MAP={'中小学群体':['Family APGAR 家庭关怀度'],'大学生群体':['PHQ-9 抑郁筛查','GAD-7 焦虑筛查'],'职场群体':['CBI 哥本哈根职业倦怠','AUDIT 酒精使用筛查'],'宝妈群体':['RAS 关系评估','Family APGAR 家庭关怀度'],'银发族':['CES-D 流调中心抑郁','Family APGAR 家庭关怀度']};"
anchor = "let catSub='ent', entFilter=null, audFilter=null;"
assert anchor in s, 'cat state anchor not found'
s = s.replace(anchor, anchor + '\n' + pm_def, 1)

old_pm_local = " const primaryMap={'中小学群体':['Family APGAR 家庭关怀度'],'大学生群体':['PHQ-9 抑郁筛查','GAD-7 焦虑筛查'],'职场群体':['CBI 哥本哈根职业倦怠','AUDIT 酒精使用筛查'],'宝妈群体':['RAS 关系评估','Family APGAR 家庭关怀度'],'银发族':['CES-D 流调中心抑郁','Family APGAR 家庭关怀度']};"
assert old_pm_local in s, 'renderAudList primaryMap not found'
s = s.replace(old_pm_local, ' const primaryMap=PRIMARY_MAP;', 1)

assert '.audgrid' not in s and 'audcard' not in s, 'old grid css/html remains'
assert 'stage-track' not in s, 'old stage-track remains'
assert 'stageflow' in s and 'sfcard' in s and 'PRIMARY_MAP' in s, 'new timeline missing'

open(p, 'w', encoding='utf-8').write(s)
print('patched v0.6.2 ok')
