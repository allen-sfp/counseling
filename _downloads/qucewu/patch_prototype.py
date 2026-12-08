# -*- coding: utf-8 -*-
"""按用户反馈调整原型：分类页去每日一测、娱乐题库改名、8分类默认展示全部题、5群体改名。"""
p = r'D:/code/counseling/_downloads/qucewu/build_prototype.py'
s = open(p, encoding='utf-8').read()


def rep(old, new, label):
    global s
    n = s.count(old)
    assert n == 1, f'{label}: found {n}'
    s = s.replace(old, new, 1)
    print('OK', label)


# 1. 娱乐分类数据：加 quizzes 数组（一套题可归多类），供默认全部/分类筛选
rep("""# 娱乐题库 8 分类 → 关联样题（有内容的 4 类 + 空状态 4 类）
entertainment = [
    {'name': '情感', 'icon': '情', 'quiz': 'closeness_style', 'color': '#FBEAF0'},
    {'name': '脱单', 'icon': '遇', 'quiz': 'social_battery', 'color': '#FAECE7'},
    {'name': '性格', 'icon': '格', 'quiz': 'social_battery', 'color': '#EEEDFE'},
    {'name': '趣味', 'icon': '趣', 'quiz': 'mood_weather', 'color': '#FAEEDA'},
    {'name': '星座', 'icon': '星', 'quiz': None, 'color': '#E6F1FB'},
    {'name': '智商', 'icon': '智', 'quiz': None, 'color': '#E1F5EE'},
    {'name': '健康', 'icon': '康', 'quiz': 'mood_weather', 'color': '#EAF3DE'},
    {'name': '游戏', 'icon': '游', 'quiz': None, 'color': '#F1EFE8'},
]""",
"""# 娱乐题库 8 分类 → 关联样题 ID（一套题可归多个分类；默认展示全部，点击分类筛选）
entertainment = [
    {'name': '情感', 'icon': '情', 'quizzes': ['closeness_style'], 'color': '#FBEAF0'},
    {'name': '脱单', 'icon': '遇', 'quizzes': ['closeness_style', 'social_battery'], 'color': '#FAECE7'},
    {'name': '性格', 'icon': '格', 'quizzes': ['social_battery', 'mood_weather'], 'color': '#EEEDFE'},
    {'name': '趣味', 'icon': '趣', 'quizzes': ['mood_weather', 'social_battery'], 'color': '#FAEEDA'},
    {'name': '星座', 'icon': '星', 'quizzes': ['mood_weather'], 'color': '#E6F1FB'},
    {'name': '智商', 'icon': '智', 'quizzes': [], 'color': '#E1F5EE'},
    {'name': '健康', 'icon': '康', 'quizzes': ['mood_weather'], 'color': '#EAF3DE'},
    {'name': '游戏', 'icon': '游', 'quizzes': [], 'color': '#F1EFE8'},
]""", 'entertainment data')

# 2. 五群体改名：加 label（好听名）与 name（正式群体名）
aud_rename = {
    "{'name': '中小学群体', 'icon': '中'": "{'name': '中小学群体', 'label': '少年成长', 'icon': '中'",
    "{'name': '大学生群体', 'icon': '学'": "{'name': '大学生群体', 'label': '青春启航', 'icon': '学'",
    "{'name': '职场群体', 'icon': '职'": "{'name': '职场群体', 'label': '职场能量', 'icon': '职'",
    "{'name': '宝妈群体', 'icon': '妈'": "{'name': '宝妈群体', 'label': '妈妈时光', 'icon': '妈'",
    "{'name': '银发族', 'icon': '银'": "{'name': '银发族', 'label': '银发岁月', 'icon': '银'",
}
for old, new in aud_rename.items():
    rep(old, new, 'aud label ' + old.split("'")[3])

# 3. 分类页 JS：去每日一测 tab，默认 ent，娱乐题库改名心趣测评
rep("""let catSub='daily', entFilter=null, audFilter=null;""",
    """let catSub='ent', entFilter=null, audFilter=null;""", 'catSub default')

rep("""   <div class="t ${catSub==='daily'?'on':''}" onclick="setCat('daily')">每日一测</div>
   <div class="t ${catSub==='ent'?'on':''}" onclick="setCat('ent')">娱乐型题库</div>
   <div class="t ${catSub==='pro'?'on':''}" onclick="setCat('pro')">专业量表</div>""",
"""   <div class="t ${catSub==='ent'?'on':''}" onclick="setCat('ent')">心趣测评</div>
   <div class="t ${catSub==='pro'?'on':''}" onclick="setCat('pro')">专业量表</div>""", 'cat tabs')

# 4. renderCatBody 重写：去掉 daily 分支；ent 分支 8 分类 chips + 题目列表（默认全部，点击筛选）
rep("""function renderCatBody(){
 const b=$('catBody');if(!b)return;
 if(catSub==='daily'){
  b.innerHTML=`<div class="section"><p class="hint">每天 1 题，1 分钟，答完给一句话</p>
   ${D.daily.map((d,i)=>`<div class="card"><div style="font-size:14px;font-weight:500;margin-bottom:10px">Day ${i+1} · ${d.q}</div><button class="btn" onclick="startDaily()">做这一题</button></div>`).join('')}
   <div class="note">每日一测题库 ≥30 题，同一自然月不重复（C1c-02）</div></div>`;
 }else if(catSub==='ent'){
  b.innerHTML=`<div class="section"><p class="hint">8 个娱乐分类 · 原创分支测评 · 趣味参考非诊断</p>
   <div class="bankgrid">${D.entertainment.map(e=>`<div class="bank" onclick="openEnt('${e.name}')"><div class="bi" style="background:${e.color}">${e.icon}</div><div class="bn">${e.name}</div><div class="bs">${e.quiz?'可测':'敬请期待'}</div></div>`).join('')}</div>
   <div class="note" style="margin-top:14px">题库未填满的分类显示"敬请期待"空状态（C1a-04），不展示残缺题目。</div></div>`;
 }else{
  b.innerHTML=`<div class="section"><p class="hint">5 类人群分层 · 免费作答 · 因子分概览免费</p>
   <div class="tabs" style="margin:0 0 12px">${D.audiences.map((a,i)=>`<div class="t ${audFilter===i?'on':''}" onclick="audFilter=${audFilter===i?null:i};renderCatBody()">${a.name}</div>`).join('')}</div>
   <div id="audList"></div></div>`;
  renderAudList();
 }
}""",
"""function renderCatBody(){
 const b=$('catBody');if(!b)return;
 if(catSub==='ent'){
  b.innerHTML=`<div class="section"><p class="hint">默认展示全部测评 · 点击分类筛选 · 趣味参考非诊断</p>
   <div class="bankgrid" style="grid-template-columns:repeat(4,1fr)">
    <div class="bank" onclick="setEntFilter(null)"><div class="bi" style="background:#EEEDFE">全</div><div class="bn">全部测评</div><div class="bs">${D.quizzes.length} 套</div></div>
    ${D.entertainment.map(e=>`<div class="bank" onclick="setEntFilter('${e.name}')"><div class="bi" style="background:${e.color}">${e.icon}</div><div class="bn">${e.name}</div><div class="bs">${e.quizzes.length?e.quizzes.length+' 套':'敬请期待'}</div></div>`).join('')}
   </div>
   <div id="quizList" style="margin-top:14px"></div>
   <div class="note" style="margin-top:6px">题库未填满的分类显示"敬请期待"空状态（C1a-04），不展示残缺题目。</div></div>`;
  renderQuizList();
 }else{
  b.innerHTML=`<div class="section"><p class="hint">5 类人群分层 · 免费作答 · 因子分概览免费</p>
   <div class="tabs" style="margin:0 0 12px">${D.audiences.map((a,i)=>`<div class="t ${audFilter===i?'on':''}" onclick="audFilter=${audFilter===i?null:i};renderCatBody()">${a.label}</div>`).join('')}</div>
   <div id="audList"></div></div>`;
  renderAudList();
 }
}
function setEntFilter(name){entFilter=name;renderCatBody()}
function renderQuizList(){
 const box=$('quizList');if(!box)return;
 let list;
 if(entFilter===null){
  list=D.quizzes.map(q=>({quiz:q,cat:'全部'}));
 }else{
  const e=D.entertainment.find(x=>x.name===entFilter);
  const ids=e?e.quizzes:[];
  list=ids.map(id=>D.quizzes.find(q=>q.id===id)).filter(Boolean).map(q=>({quiz:q,cat:entFilter}));
 }
 if(!list.length){
  box.innerHTML=`<div class="card empty"><div class="ei">◌</div><div>${entFilter} · 敬请期待</div><div class="mini" style="margin-top:6px">题库正在补充中</div></div>`;
  return;
 }
 box.innerHTML=`<div class="mini" style="margin-bottom:8px">${entFilter===null?'全部测评':entFilter+' · '+list.length+' 套'}</div>`+
  list.map(({quiz:q,cat})=>`<div class="card" style="cursor:pointer" onclick="startQuiz('${q.id}')"><div class="row"><div class="grow"><div style="font-size:14px;font-weight:500">${q.title}</div><div class="mini" style="margin-top:5px">${q.desc}</div><div style="margin-top:7px"><span class="chip">${cat}</span><span class="mini">${q.questions.length} 题题库 · 4-7 步出结果</span></div></div><div style="color:var(--brand);font-size:18px">›</div></div></div>`).join('');
}""", 'renderCatBody rewritten')

# 5. 人群列表显示 label + 正式群体名，点量表传 label
rep("""<div style="font-size:14px;font-weight:500">${a.name}</div><div class="mini">${a.desc}</div>""",
    """<div style="font-size:14px;font-weight:500">${a.label}</div><div class="mini">${a.name} · ${a.desc}</div>""", 'aud label display')

# 6. openEnt 旧函数已不再使用，但保留避免报错；其 e.quiz 字段改为 quizzes 数组，修正兼容
rep(""" if(!e||!e.quiz){showToast(name+'：敬请期待');return}
 const q=D.quizzes.find(x=>x.id===e.quiz);
 nav({name:'quiz',render:()=>renderQuizStart(q)});""",
""" if(!e||!e.quizzes||!e.quizzes.length){showToast(name+'：敬请期待');return}
 const q=D.quizzes.find(x=>x.id===e.quizzes[0]);
 if(!q){showToast(name+'：敬请期待');return}
 nav({name:'quiz',render:()=>renderQuizStart(q)});""", 'openEnt compat')

open(p, 'w', encoding='utf-8').write(s)
print('PATCHED', p, len(s), 'chars')
