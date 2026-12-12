/**
 * 拾光心理 · 线上咨询师二维码「不显示」只读诊断（2026-12-11）
 *
 * 二维码展示需同时满足（三开关串联，任一不满足即不显示）：
 *   ① 云控制台环境变量 CONTACT_QR_ENABLED=true  → /api/q/runtime 下发 contactQr=true
 *   ② 该咨询师 contact_qr_consent=1（书面授权）
 *   ③ 该咨询师 contact_qr_url 非空
 * 另：COMPLIANCE_MODE=business 时后端不下发站外二维码（当前应为 personal）。
 *
 * 本脚本只查询、不修改任何数据。
 * 用法（云托管 WebShell，工作目录 /app）：node cloud-qr-diagnose-20261211.js
 */
let mysql;
try {
  mysql = require('mysql2/promise');
} catch {
  const path = require('path');
  for (const p of [process.cwd() + '/node_modules/mysql2/promise', path.join(__dirname, '../server/node_modules/mysql2/promise')]) {
    try { mysql = require(p); break; } catch {}
  }
  if (!mysql) throw new Error('mysql2 not found; run this script under /app on the cloud instance');
}
const http = require('http');

const cfg = {
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_DATABASE ?? 'seeksoul',
  charset: 'utf8mb4',
  connectTimeout: 8000,
};

function getJson(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(body) }); }
        catch { resolve({ status: res.statusCode, data: body.slice(0, 200) }); }
      });
    });
    req.on('error', (e) => resolve({ status: 0, data: 'ERR ' + e.message }));
    req.setTimeout(4000, () => { req.destroy(); resolve({ status: 0, data: 'TIMEOUT' }); });
  });
}

(async () => {
  console.log('=== ① 进程环境变量（WebShell 若未继承服务变量会显示 undefined，以云控制台为准）===');
  console.log('COMPLIANCE_MODE    =', process.env.COMPLIANCE_MODE ?? '(unset → personal)');
  console.log('CONTACT_QR_ENABLED =', process.env.CONTACT_QR_ENABLED ?? '(unset → false)');

  console.log('\n=== ② 运行中服务的接口实际下发 ===');
  let hit = false;
  for (const port of [80, 3000, 3100]) {
    const r = await getJson('http://127.0.0.1:' + port + '/api/q/runtime');
    const raw = r.data && typeof r.data === 'object' ? r.data : {};
    const d = raw.data && typeof raw.data === 'object' ? raw.data : raw; // 兼容 {code,data:{...}} 包装
    if (r.status === 200 && (d.mode === 'personal' || d.mode === 'business')) {
      hit = true;
      console.log('runtime @' + port, 'mode=' + d.mode, 'contactQr=' + d.contactQr);
      console.log('  →', d.contactQr === true ? '总开关已开 ✓' : '总开关未开 ✗（云控制台需配 CONTACT_QR_ENABLED=true 并新建版本部署）');
      break;
    }
  }
  if (!hit) console.log('  (本地未探测到 runtime 服务；云端以 WebShell 所在实例为准，此项以云控制台环境变量为准)');

  let conn;
  try {
    conn = await mysql.createConnection(cfg);
    console.log('\n=== ③ 云端库咨询师二维码字段 ===');
    const [cols] = await conn.query("SHOW COLUMNS FROM biz_counselor LIKE 'contact_qr%'");
    const names = cols.map((c) => c.Field);
    console.log('字段:', names.join(', ') || '(none)');
    const hasUrl = names.includes('contact_qr_url');
    const hasConsent = names.includes('contact_qr_consent');
    if (!hasUrl || !hasConsent) {
      console.log('  → 缺少 contact_qr 字段：迁移 1795860000003 未执行，需补跑迁移');
    } else {
      const [rows] = await conn.query(
        'SELECT counselor_id, real_name, is_listed, status, contact_qr_consent, contact_qr_url FROM biz_counselor ORDER BY is_listed DESC',
      );
      for (const r of rows) {
        const ok = r.contact_qr_consent === 1 && !!r.contact_qr_url;
        console.log('  ' + r.counselor_id + ' ' + r.real_name + ' listed=' + r.is_listed +
          ' status=' + r.status + ' consent=' + r.contact_qr_consent +
          ' url=' + (r.contact_qr_url || '(空)'));
        if (r.is_listed === 1) {
          console.log('    →', ok ? '授权+图片齐备 ✓' : '授权或图片缺失 ✗（需 contact_qr_consent=1 且 contact_qr_url 非空）');
        }
      }
    }
    await conn.end();
  } catch (e) {
    if (conn) { try { await conn.end(); } catch {} }
    console.error('\n[DB] 查询失败:', e.message);
  }
  console.log('\n=== 判断口径 ===');
  console.log('总开关 runtime.contactQr=true 且 咨询师 consent=1、url 非空 → 才会显示；三项任一不满足即不显示。');
})();
