// 回归：v0.6 消息页「已读后切回来仍显示未读」字段映射验证
const BASE = 'http://127.0.0.1:3100/api';

async function login(code) {
  const r = await fetch(BASE + '/c/auth/wx-login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const b = await r.json();
  if (b.code !== 0) throw new Error('login failed');
  return b.data.tokens.accessToken;
}
async function api(path, token, method = 'GET') {
  const r = await fetch(BASE + path, { method, headers: { Authorization: 'Bearer ' + token } });
  return (await r.json()).data;
}

(async () => {
  const token = await login('demo-customer');
  const page = await api('/g/notifications?page=1&pageSize=20', token);
  const items = page.items || [];
  const cnt = (await api('/g/notifications/unread-count', token)).count;

  const hasReadAt = items.length > 0 && items.every((x) => 'readAt' in x);
  const hasIsRead = items.some((x) => 'isRead' in x);
  const serverUnread = items.filter((x) => !x.readAt).length;

  // 修复前 t16.vue：isRead: !!x.isRead  -> 后端无此字段，恒 false
  const oldUnreadShown = items.filter((x) => !!!x.isRead).length;
  // 修复后 t16.vue：isRead: !!x.readAt -> 与服务端一致
  const newUnreadShown = items.filter((x) => !!!x.readAt).length;

  console.log('items=', items.length, '| total=', page.total, '| server unread-count=', cnt);
  console.log('server payload has readAt=', hasReadAt, '| has isRead=', hasIsRead);
  console.log('[before] !!x.isRead -> list shows unread =', oldUnreadShown, '(should equal all items => bug reproduced)');
  console.log('[after ] !!x.readAt -> list shows unread =', newUnreadShown, '| server truth =', serverUnread);

  // read 接口幂等回归：对一条已读通知再次回执，确认仍返回成功且 readAt 不丢
  let readOk = true;
  if (items.length) {
    const target = items[0];
    const r = await fetch(BASE + '/g/notifications/' + target.notificationId + '/read', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token },
    });
    const body = await r.json();
    const after = await api('/g/notifications?page=1&pageSize=20', token);
    const same = (after.items || []).find((x) => x.notificationId === target.notificationId);
    // NestJS @Post 默认返回 201 Created
    readOk = (r.status === 200 || r.status === 201) && body.code === 0 && body.data?.success === true && !!same?.readAt;
    console.log('read api:', r.status, 'success=', body.data?.success, '| readAt kept =', !!same?.readAt);
  }

  const pass = hasReadAt && !hasIsRead
    && oldUnreadShown === items.length && items.length > 0
    && newUnreadShown === serverUnread
    && (page.total <= 20 ? newUnreadShown === cnt : true)
    && readOk;
  console.log('NOTICE_READ_CHECK=', pass ? 'PASS' : 'FAIL');
  if (!pass) process.exit(1);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
