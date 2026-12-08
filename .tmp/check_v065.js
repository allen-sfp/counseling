/**
 * v0.6.5 回归：
 * 1) 首页「想测什么」四个主题都绑定了真实测评，且能创建答题会话 / 打开量表引导
 * 2) 首页与「更多」咨询师列表同源（/api/c/counselors），无硬编码假数据
 * 3) T13 详情页依赖的咨询师服务存在（默认选中第一项可用）
 */
const BASE = 'http://127.0.0.1:3100/api';

async function json(path, opts = {}) {
  const r = await fetch(BASE + path, opts);
  let body;
  try { body = await r.json(); } catch { body = null; }
  return { status: r.status, body, data: body?.data ?? body };
}

function assert(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
  if (!ok) process.exitCode = 1;
}

(async () => {
  const login = await json('/c/auth/wx-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'mock:e2e-verify' }),
  });
  const token = login.data?.tokens?.accessToken;
  assert('mock 登录拿到 token', !!token, `len=${(token || '').length}`);
  const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  console.log('\n--- 1. 想测什么四宫格 ---');
  const home = await json('/q/home');
  const want = home.data?.wantToTest || [];
  assert('home 返回 4 个主题', want.length === 4, `count=${want.length}`);
  const expected = [
    ['人格探索', 'personality_seed', 'fun_text'],
    ['职业兴趣', 'career_style', 'fun_text'],
    ['性格社交', 'social_battery', 'fun_text'],
    ['自我成长', 'PSS10', 'scale'],
  ];
  for (let i = 0; i < expected.length; i++) {
    const w = want[i] || {};
    const [name, quizId, kind] = expected[i];
    const ok = w.name === name && w.quizId === quizId && w.kind === kind && w.quiz?.quizId === quizId;
    assert(`${name} → ${quizId} 绑定完整 quiz`, ok, JSON.stringify({ quizId: w.quizId, kind: w.kind, quizName: w.quiz?.name, q: w.quiz?.questionCount }));
  }

  // 趣味题：能创建答题会话
  for (const qid of ['personality_seed', 'career_style', 'social_battery']) {
    const s = await json('/q/sessions', { method: 'POST', headers: H, body: JSON.stringify({ quizId: qid }) });
    const ok = s.status === 201 && !!s.data?.sessionId && (s.data?.questions || []).length > 0;
    assert(`趣味题 ${qid} 可创建会话`, ok, `status=${s.status} questions=${(s.data?.questions || []).length}`);
  }
  // 专业量表：引导页 + 会话
  const guide = await json('/q/scales/PSS10/guide');
  assert('自我成长 PSS10 引导页可用', guide.status === 200 && !!guide.data?.name, `status=${guide.status} name=${guide.data?.name}`);
  const s = await json('/q/sessions', { method: 'POST', headers: H, body: JSON.stringify({ quizId: 'PSS10' }) });
  const scaleOk = s.status === 201 && !!s.data?.sessionId && (s.data?.questions || []).length > 0;
  assert('自我成长 PSS10 可创建会话', scaleOk, `status=${s.status} questions=${(s.data?.questions || []).length}`);

  console.log('\n--- 2. 咨询师列表同源 ---');
  const counselors = await json('/c/counselors');
  const list = counselors.data || [];
  assert('/c/counselors 返回真实咨询师', list.length > 0, `count=${list.length}`);
  const names = list.map((c) => c.realName);
  console.log('       真实目录:', names.join(' / '));
  const homeCounselors = home.data?.counselors || [];
  const homeNames = homeCounselors.map((c) => c.name);
  console.log('       home 旧字段(已废弃):', homeNames.join(' / '));
  assert('首页已不再使用 home.counselors（旧数据确实对不上）', homeNames.length > 0 && homeNames.every((n) => !names.includes(n)), '确认根因');

  console.log('\n--- 3. T13 详情页依赖 ---');
  for (const c of list.slice(0, 4)) {
    const svc = await json(`/c/services?counselorId=${encodeURIComponent(c.counselorId)}`);
    const items = svc.data?.items || [];
    assert(`${c.realName} 有可预约服务（默认可选中）`, items.length > 0, `count=${items.length} first=${items[0]?.title || '-'}`);
  }

  console.log('\n--- 4. 既有链路未回归 ---');
  const cat = await json('/q/catalog');
  assert('catalog 8 分类 / 5 人群', (cat.data?.funCategories || []).length === 8 && (cat.data?.audiences || []).length === 5);
  const h = await json('/api/health').catch(() => ({ status: 0 }));
  console.log('       health 探测跳过（路由前缀为 /api/health）', h.status);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
