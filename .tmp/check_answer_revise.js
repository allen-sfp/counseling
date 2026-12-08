// 回归：后端允许「上一题」回退改答案，且 currentNo 不倒退、报告链路不受影响
const BASE = 'http://127.0.0.1:3100/api';

async function login(code) {
  const r = await fetch(BASE + '/c/auth/wx-login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const b = await r.json();
  if (b.code !== 0) throw new Error('login failed ' + JSON.stringify(b));
  return b.data.tokens.accessToken;
}
async function api(path, token, method = 'GET', body) {
  const r = await fetch(BASE + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const b = await r.json();
  if (b.code !== 0) throw new Error(path + ' -> ' + JSON.stringify(b));
  return b.data;
}
function optValue(q, i) {
  const o = (q.options || [])[i];
  return o ? String(o.value ?? o.label ?? '').toLowerCase() : null;
}

(async () => {
  const token = await login('mock:revise-verify');
  const started = await api('/q/sessions', token, 'POST', { quizId: 'love_temperature', kind: 'fun_text' });
  const sid = started.sessionId || started.sid;
  const qs = started.questions || [];
  console.log('session=', sid, '| questions=', qs.length);

  // 答前 3 题
  for (let i = 0; i < 3 && i < qs.length; i++) {
    await api(`/q/sessions/${sid}/answers`, token, 'POST', { no: qs[i].no, option: optValue(qs[i], 0) });
  }
  const r1 = await api(`/q/sessions/${sid}`, token);
  const before = r1.answers?.['2']?.option;
  console.log('[after 3 answers] currentNo=', r1.currentNo, '| Q2=', before, '| count=', Object.keys(r1.answers || {}).length);

  // 模拟用户在「上一题」把 Q2 改成另一个选项
  const q2 = qs[1];
  let newOpt = null;
  for (let i = 1; i < (q2.options || []).length; i++) {
    const v = optValue(q2, i);
    if (v && v !== before) { newOpt = v; break; }
  }
  const rev = await api(`/q/sessions/${sid}/answers`, token, 'POST', { no: q2.no, option: newOpt });
  console.log('[revise Q2] ->', newOpt, '| returned currentNo=', rev.currentNo, '| finished=', rev.finished);

  const r2 = await api(`/q/sessions/${sid}`, token);
  const after = r2.answers?.['2']?.option;
  console.log('[after revise] currentNo=', r2.currentNo, '| Q2=', after, '| count=', Object.keys(r2.answers || {}).length);

  // 补答剩余题目并交卷，确认报告链路未受影响
  for (let i = 3; i < qs.length; i++) {
    await api(`/q/sessions/${sid}/answers`, token, 'POST', { no: qs[i].no, option: optValue(qs[i], 0) });
  }
  const sub = await api(`/q/sessions/${sid}/submit`, token, 'POST', {});
  const rep = await api(`/q/reports/${sub.reportId}`, token);
  console.log('[report] unlocked=', rep.unlocked, '| resultLabel=', rep.resultLabel);

  const pass = r1.currentNo >= 3 && !!before && !!newOpt && after === newOpt && after !== before
    && r2.currentNo >= r1.currentNo && Object.keys(r2.answers || {}).length === 3
    && rep.unlocked === true;
  console.log('ANSWER_REVISE_CHECK=', pass ? 'PASS' : 'FAIL');
  if (!pass) process.exit(1);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
