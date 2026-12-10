/**
 * 拾光心理 · 云库一次性修正（2026-12-10）
 *
 * 用途：① 四位演示咨询师改名  ② 已存在的 operator 角色补充反馈菜单/权限
 * 对应文档：需求/云库更新SQL_改名与反馈权限_20261210.sql
 *
 * 用法（云托管实例 WebShell，工作目录 /app）：
 *   node cloud-db-fix-20261210.js          # 核对 → 执行 → 回查
 *   DRY_RUN=1 node cloud-db-fix-20261210.js  # 只核对，不修改
 *
 * 说明：
 *   - 所有 DB 参数从进程环境变量读取（与后端 data-source.ts 一致），不读 .env 文件。
 *   - 若 WebShell 未继承服务变量，会提示先 export DB_HOST/DB_PORT/DB_USERNAME/DB_PASSWORD/DB_DATABASE。
 *   - UPDATE/INSERT 放在同一事务，任一步失败全部回滚。
 */
let mysql;
try {
  mysql = require('mysql2/promise');
} catch {
  mysql = require(process.cwd() + '/node_modules/mysql2/promise');
}

const cfg = {
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 13306),
  user: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? 'seeksoul_dev_root',
  database: process.env.DB_DATABASE ?? 'seeksoul',
  charset: 'utf8mb4',
  connectTimeout: 8000,
};

const dryRun = process.env.DRY_RUN === '1';
const COUNSELOR_NAMES = {
  c_diting: '阳老师',
  c_meixing: '陈老师',
  c_anxin: '何老师',
  c_demo: '谭老师',
};
const USER_ID = 'u_i2oov911pl6srp8j';
const USER_NICKNAME = '谭老师';
const FEEDBACK_PERMS = ['menu:feedback', 'feedback:view', 'feedback:manage'];

async function readState(conn) {
  const [counselors] = await conn.execute(
    'SELECT counselor_id, real_name FROM biz_counselor WHERE counselor_id IN (?,?,?,?)',
    Object.keys(COUNSELOR_NAMES),
  );
  const [users] = await conn.execute(
    'SELECT user_id, nickname FROM sys_user WHERE user_id = ?',
    [USER_ID],
  );
  const [perms] = await conn.execute(
    "SELECT perm_code FROM sys_role_permission WHERE role_code = 'operator' AND perm_code IN (?,?,?)",
    FEEDBACK_PERMS,
  );
  return {
    counselors: counselors.map((r) => `${r.counselor_id}=${r.real_name}`).join(', ') || '(none)',
    user: users[0] ? `${users[0].user_id}=${users[0].nickname}` : '(none)',
    perms: perms.map((r) => r.perm_code).sort().join(', ') || '(none)',
  };
}

(async () => {
  let conn;
  try {
    conn = await mysql.createConnection(cfg);
    console.log(`[fix] connected ${cfg.host}:${cfg.port}/${cfg.database}`);

    const before = await readState(conn);
    console.log('[fix] BEFORE counselors:', before.counselors);
    console.log('[fix] BEFORE user     :', before.user);
    console.log('[fix] BEFORE perms    :', before.perms);

    if (dryRun) {
      console.log('[fix] DRY_RUN=1, no changes applied.');
      return;
    }

    await conn.beginTransaction();

    for (const [id, name] of Object.entries(COUNSELOR_NAMES)) {
      const [r] = await conn.execute(
        'UPDATE biz_counselor SET real_name = ? WHERE counselor_id = ?',
        [name, id],
      );
      console.log(`[fix] UPDATE biz_counselor ${id} -> ${name} (affected=${r.affectedRows})`);
    }

    const [u] = await conn.execute(
      'UPDATE sys_user SET nickname = ? WHERE user_id = ?',
      [USER_NICKNAME, USER_ID],
    );
    console.log(`[fix] UPDATE sys_user ${USER_ID} -> ${USER_NICKNAME} (affected=${u.affectedRows})`);

    const [p] = await conn.execute(
      `INSERT IGNORE INTO sys_role_permission (role_code, perm_code)
       SELECT 'operator', perm_code FROM sys_permission
       WHERE perm_code IN (?,?,?)`,
      FEEDBACK_PERMS,
    );
    console.log(`[fix] GRANT operator feedback perms (affected=${p.affectedRows}, 0=已存在)`);

    await conn.commit();
    console.log('[fix] transaction committed.');

    const after = await readState(conn);
    console.log('[fix] AFTER  counselors:', after.counselors);
    console.log('[fix] AFTER  user     :', after.user);
    console.log('[fix] AFTER  perms    :', after.perms);

    const missing = FEEDBACK_PERMS.filter((code) => !after.perms.includes(code));
    if (missing.length > 0) {
      console.log(`[fix] 注意：operator 仍缺权限 ${missing.join(', ')}`);
      console.log('[fix]       先重启一次服务让 applyPresets 同步权限预置，再重跑本脚本。');
    } else {
      console.log('[fix] OK: 改名与反馈权限均已到位。');
    }
  } catch (err) {
    if (conn) await conn.rollback().catch(() => undefined);
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[fix] FAILED:', msg);
    if (/ECONNREFUSED|ENOTFOUND|Access denied|Unknown database/i.test(msg)) {
      console.error('[fix] 连接失败：WebShell 可能没继承服务环境变量，请先执行：');
      console.error('[fix]   export DB_HOST=<内网地址> DB_PORT=3306 DB_USERNAME=<账号> DB_PASSWORD=<密码> DB_DATABASE=seeksoul');
    }
    process.exitCode = 1;
  } finally {
    await conn?.end().catch(() => undefined);
  }
})();
