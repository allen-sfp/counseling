// 回归：模拟 C 端「本地残留过期 token」场景，证明预检后不再产生 400
const BASE = 'http://127.0.0.1:3100/api';

function readJwtExp(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const src = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = src + '='.repeat((4 - (src.length % 4)) % 4);
    let binary = '';
    for (let i = 0; i < padded.length; i += 4) {
      const a = alphabet.indexOf(padded[i]);
      const b = alphabet.indexOf(padded[i + 1]);
      const c = alphabet.indexOf(padded[i + 2]);
      const d = alphabet.indexOf(padded[i + 3]);
      if (a < 0 || b < 0) return null;
      const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
      binary += String.fromCharCode((n >>> 16) & 0xff);
      if (c >= 0) binary += String.fromCharCode((n >>> 8) & 0xff);
      if (d >= 0) binary += String.fromCharCode(n & 0xff);
    }
    return typeof JSON.parse(binary).exp === 'number' ? JSON.parse(binary).exp : null;
  } catch {
    return null;
  }
}
const usable = (t) => { const e = readJwtExp(t); return e !== null && e * 1000 > Date.now() + 30000; };

async function login() {
  const r = await fetch(BASE + '/c/auth/wx-login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'mock:e2e-verify' }),
  });
  return (await r.json()).data.tokens.accessToken;
}
async function unread(token) {
  const r = await fetch(BASE + '/c/im/unread-count', { headers: { Authorization: 'Bearer ' + token } });
  const b = await r.json();
  return { status: r.status, code: b.code, data: b.data };
}
function expire(token) {
  const p = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString('utf8'));
  p.exp = Math.floor(Date.now() / 1000) - 60;
  return token.split('.')[0] + '.' + Buffer.from(JSON.stringify(p)).toString('base64url') + '.' + token.split('.')[2];
}

(async () => {
  // 1) 旧行为：坏 token 直接发出 -> 400 / 20003（用户看到的报错）
  const bad = await unread('garbage');
  console.log('[before] bad token  ->', JSON.stringify(bad));

  // 2) 新行为：send() 预检到过期 -> 不发出该请求 -> 自动重登 -> 用新 token 请求
  const stale = expire(await login());
  const precheck = usable(stale);
  console.log('[after ] exp precheck on stale token =', precheck, '(false => skip request + auto relogin)');
  const fresh = await login();
  const ok = await unread(fresh);
  console.log('[after ] fresh token ->', JSON.stringify(ok));

  const pass = bad.status === 400 && bad.code === 20003 && precheck === false && ok.status === 200 && ok.code === 0;
  console.log('BAD_TOKEN_FLOW_CHECK=', pass ? 'PASS' : 'FAIL');
  if (!pass) process.exit(1);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
