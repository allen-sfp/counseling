# -*- coding: utf-8 -*-
"""原型 v0.6.1：统一五人群叙事（阶段徽章+时间轴+重点/通用标签）"""
p = r'D:/code/counseling/_downloads/qucewu/build_prototype.py'
s = open(p, encoding='utf-8').read()

# 1) 统一 5 句描述（同一「议题 · 议题」句式）
pairs = [
    ("'desc': '面向青少年与监护人'", "'desc': '亲子沟通 · 身心发展'"),
    ("'desc': '自我探索与情绪觉察'", "'desc': '自我探索 · 情绪觉察'"),
    ("'desc': '职业倦怠与压力管理'", "'desc': '压力管理 · 职业倦怠'"),
    ("'desc': '家庭关怀与产后情绪'", "'desc': '产后情绪 · 家庭关怀'"),
    ("'desc': '情绪关怀与家庭支持'", "'desc': '情绪关怀 · 家庭支持'"),
]
for a, b in pairs:
    assert a in s, a
    s = s.replace(a, b)

# 2) 人群卡片渲染：hint + 时间轴 + 阶段徽章
old = """  b.innerHTML=`<div class="section"><p class="hint">选一个人生阶段 · 查看适合你的专业量表 · 免费作答</p>
   <div class="audgrid">
    ${D.audiences.map((a,i)=>`<div class="audcard ${i===4?'wide':''} ${audFilter===i?'sel':''}" style="--accent:${th[i].c}" onclick="setAud(${i})">
      ${audFilter===i?`<div class="ad-check" style="background:${th[i].c}">✓</div>`:''}
      <div class="ad-ic" style="background:${th[i].t};color:${th[i].c}">${a.icon}</div>
      <div class="ad-txt"><div class="ad-nm">${a.label}</div><div class="ad-ds">${a.desc}</div></div>
      <div class="ad-ct">${a.scales.length} 个量表</div>
    </div>`).join('')}
   </div>
   <div id="audList" style="margin-top:16px"></div></div>`;"""
new = """  b.innerHTML=`<div class="section"><p class="hint">从少年到银发，每个阶段都有适合你的量表 · 免费作答</p>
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
assert old in s, 'audcard block not found'
s = s.replace(old, new)

# 3) renderAudList：量表按重点排序 + 打标
old2 = """function renderAudList(){
 const box=$('audList');if(!box)return;
 const list=audFilter===null?D.audiences:[D.audiences[audFilter]];
 box.innerHTML=list.map((a,idx)=>`<div class="card"><div class="row" style="margin-bottom:10px"><div class="pi" style="width:36px;height:36px;border-radius:10px;background:var(--brandbg);color:var(--brand);display:flex;align-items:center;justify-content:center;font-weight:500">${a.icon}</div><div class="grow"><div style="font-size:14px;font-weight:500">${a.label}</div><div class="mini">${a.name} · ${a.desc}</div></div></div>
  ${a.scales.map((s,si)=>`<div class="scale" onclick="startScale('${s.name}',${s.q},'${a.name}')"><div class="si">量</div><div class="grow"><div class="sn">${s.name}</div><div class="sm">${s.q} 题 · ${s.tag}</div></div><div class="go">›</div></div>`).join('')}
  <div class="note" style="margin:6px 0 0">${a.note}</div></div>`).join('');
}"""
new2 = """function renderAudList(){
 const box=$('audList');if(!box)return;
 const primaryMap={'中小学群体':['Family APGAR 家庭关怀度'],'大学生群体':['PHQ-9 抑郁筛查','GAD-7 焦虑筛查'],'职场群体':['CBI 哥本哈根职业倦怠','AUDIT 酒精使用筛查'],'宝妈群体':['RAS 关系评估','Family APGAR 家庭关怀度'],'银发族':['CES-D 流调中心抑郁','Family APGAR 家庭关怀度']};
 const list=audFilter===null?D.audiences:[D.audiences[audFilter]];
 box.innerHTML=list.map((a,idx)=>{
  const prim=primaryMap[a.name]||[];
  const ordered=[...a.scales].sort((x,y)=>Number(prim.includes(y.name))-Number(prim.includes(x.name)));
  return `<div class="card"><div class="row" style="margin-bottom:10px"><div class="pi" style="width:36px;height:36px;border-radius:10px;background:var(--brandbg);color:var(--brand);display:flex;align-items:center;justify-content:center;font-weight:500">${a.icon}</div><div class="grow"><div class="mini">阶段 ${idx+1} · ${a.label}</div><div style="font-size:14px;font-weight:500">${a.desc}</div></div></div>
  ${ordered.map(s=>`<div class="scale" onclick="startScale('${s.name}',${s.q},'${a.name}')"><div class="si">量</div><div class="grow"><div class="sn">${s.name}</div><div class="sm">${s.q} 题 · ${s.tag}</div></div><span class="scale-tag ${prim.includes(s.name)?'tag-core':'tag-common'}">${prim.includes(s.name)?'本阶段重点':'通用'}</span><div class="go">›</div></div>`).join('')}
  <div class="note" style="margin:6px 0 0">${a.note}</div></div>`;
 }).join('');
}"""
assert old2 in s, 'renderAudList not found'
s = s.replace(old2, new2)

# 4) CSS：阶段徽章 / 时间轴 / 标签
old3 = '.audcard .ad-check{'
css = """.stage-track{display:flex;align-items:center;justify-content:space-between;margin:2px 14px 12px;position:relative}
.stage-track:before{content:'';position:absolute;left:6px;right:6px;top:50%;height:1px;background:var(--line);z-index:0}
.stage-node{width:9px;height:9px;border-radius:50%;z-index:1;transition:.15s}
.stage-node.on{box-shadow:0 0 0 3px rgba(217,134,87,.2)}
.audcard .ad-stage{align-self:flex-start;font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;letter-spacing:.5px}
.audcard.wide .ad-stage{align-self:center}
.scale-tag{font-size:9px;font-weight:600;border-radius:20px;padding:2px 7px;white-space:nowrap;margin-left:auto}
.tag-core{background:#FBEAF0;color:#A32E6B}
.tag-common{background:var(--card);color:var(--muted)}
"""
assert old3 in s, 'css anchor not found'
s = s.replace(old3, css + old3, 1)

open(p, 'w', encoding='utf-8').write(s)
print('patched v0.6.1 ok')
