// 校验 http.ts 中手写 base64url 解码逻辑：与 Node 标准解码结果一致，且能识别坏 token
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
    const payload = JSON.parse(binary);
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

(async () => {
  const res = await fetch('http://127.0.0.1:3100/api/c/auth/wx-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'mock:e2e-verify' }),
  });
  const body = await res.json();
  const token = body.data.tokens.accessToken;
  const hand = readJwtExp(token);
  const std = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString('utf8')).exp;
  const usable = hand !== null && hand * 1000 > Date.now() + 30000;
  console.log('hand_exp=', hand, '| std_exp=', std, '| match=', hand === std);
  console.log('fresh_token_usable=', usable);
  console.log('garbage_exp=', readJwtExp('garbage'), '| undefined_exp=', readJwtExp('undefined'));
  // 构造一个已过期的 JWT（复用 payload，改 exp）
  const p = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString('utf8'));
  p.exp = Math.floor(Date.now() / 1000) - 10;
  const expired = token.split('.')[0] + '.' + Buffer.from(JSON.stringify(p)).toString('base64url') + '.' + token.split('.')[2];
  const e = readJwtExp(expired);
  console.log('expired_exp=', e, '| expired_usable=', e !== null && e * 1000 > Date.now() + 30000);
  const pass = hand === std && usable && readJwtExp('garbage') === null && e !== null && e * 1000 <= Date.now() + 30000;
  console.log('JWT_EXP_CHECK=', pass ? 'PASS' : 'FAIL');
  if (!pass) process.exit(1);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
