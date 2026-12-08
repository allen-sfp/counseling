// 复现：消息页「已读后切回来仍显示未读」——探测服务端真实状态
const BASE = 'http://127.0.0.1:3100/api';

async function login(code) {
  const r = await fetch(BASE + '/c/auth/wx-login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const b = await r.json();
  if (b.code !== 0) throw new Error('login failed: ' + JSON.stringify(b));
  return b.data.tokens.accessToken;
}
async function api(path, token, method = 'GET', body) {
  const r = await fetch(BASE + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const b = await r.json();
  return { status: r.status, code: b.code, message: b.message, data: b.data };
}

(async () => {
  // 前端 quiz-auth.ts 使用的固定 mock code
  const token = await login('demo-customer');
  console.log('=== 当前 demo-customer 服务端状态 ===');
  const sessions = await api('/c/im/sessions', token);
  console.log('sessions:', JSON.stringify(sessions.data));
  const imUnread = await api('/c/im/unread-count', token);
  console.log('im unread:', JSON.stringify(imUnread.data));
  const notes = await api('/g/notifications?page=1&pageSize=20', token);
  console.log('notifications total:', notes.data?.total, 'items:', JSON.stringify((notes.data?.items || []).slice(0, 5).map(x => ({ id: x.notificationId, title: x.title, readAt: x.readAt }))));
  const nUnread = await api('/g/notifications/unread-count', token);
  console.log('notification unread:', JSON.stringify(nUnread.data));

  // 若有未读通知，调 read 后再查，验证是否真的落库
  const firstUnread = (notes.data?.items || []).find(x => !x.readAt);
  if (firstUnread) {
    const rd = await api('/g/notifications/' + firstUnread.notificationId + '/read', token, 'POST');
    console.log('read result:', JSON.stringify({ status: rd.status, code: rd.code, data: rd.data, message: rd.message }));
    const after = await api('/g/notifications?page=1&pageSize=20', token);
    const stillUnread = (after.data?.items || []).find(x => x.notificationId === firstUnread.notificationId && !x.readAt);
    console.log('after read, same item still unread =', !!stillUnread);
    console.log('after unread-count:', JSON.stringify((await api('/g/notifications/unread-count', token)).data));
  } else {
    console.log('no unread notification to test');
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
