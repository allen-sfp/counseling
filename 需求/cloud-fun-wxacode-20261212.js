/**
 * 拾光心理 · 带参数小程序码生成（Node 脚本 / 云函数双用）2026-12-12
 *
 * 用途：给每个渠道生成一张「带参数小程序码」，scene 里带渠道短码 code。
 * 用户扫码进小程序 → 前端拿到 scene（=渠道 code）→ 调归因接口入库 → 运营看渠道报表。
 *
 * 与现有体系的对接点（已核对代码）：
 *   - 渠道表 biz_channel.code：8 位短码，字符集 ABCDEFGHJKMNPQRSTUVWXYZ23456789，
 *     全部是小程序码 scene 的合法字符，直接用即可，无需二次编码。
 *   - 归因接口：POST /o/attribution/attribution/resolve  { code } （后端按 code 落 biz_attribution）
 *   - 埋点接口：POST /o/attribution/events
 *   - 微信凭证：环境变量 WX_APP_ID / WX_APP_SECRET（与 server/.env 一致）
 *
 * 用法（云托管 WebShell 工作目录 /app，或本地 Node 18+）：
 *   # 先配凭证（WebShell 里 export，或用云控制台环境变量）
 *   export WX_APP_ID=wx你的appid
 *   export WX_APP_SECRET=你的secret
 *
 *   node cloud-fun-wxacode-20261212.js xxxxxxxx          # 生成单个渠道码（参数为渠道 code）
 *   node cloud-fun-wxacode-20261212.js --all             # 批量：连 biz_channel 生成全部 active 渠道
 *   DRY_RUN=true node cloud-fun-wxacode-20261212.js --all # 只打印不落盘
 *
 * 云函数用法：exports.main(event) 传入 { scene, page?, envVersion?, fileName? }，
 *   返回 { ok, scene, base64, fileName }（base64 可直接回传前端或上传对象存储）。
 *
 * 关键坑（务必看说明第 4 条）：
 *   scene 在前端要用 wx.getLaunchOptionsSync().query.scene 取，
 *   不是 App.onLaunch(options) 里的 options.scene —— 后者是微信「场景值」数字，不是我们的参数。
 */
'use strict';

const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ---------------- 配置（全部可用环境变量覆盖） ----------------
const APP_ID = process.env.WX_APP_ID || '';
const APP_SECRET = process.env.WX_APP_SECRET || '';
// 落地页：必须是已发布存在的页面，不带 / 开头，不能带 query（参数一律走 scene）
const PAGE = (process.env.WXACODE_PAGE || 'pages/quiz/t01').replace(/^\//, '');
// release=已发布版 / trial=体验版 / develop=开发版
const ENV_VERSION = process.env.WX_ENV_VERSION || 'release';
const WIDTH = Number(process.env.WXACODE_WIDTH || 430); // 280~1280
const CHECK_PATH = process.env.WXACODE_CHECK_PATH !== 'false';
const IS_HYALINE = process.env.WXACODE_HYALINE === 'true'; // 透明底
const OUT_DIR = process.env.WXACODE_OUT_DIR || path.join(__dirname, 'qr-output');
const TOKEN_CACHE = path.join(os.tmpdir(), 'seeksoul-wxacode-token.json');
const DRY_RUN = process.env.DRY_RUN === 'true';

// scene 允许的可见字符（数字、大小写英文、部分符号）；渠道 code 天然合法
const SCENE_RE = /^[0-9A-Za-z!#$&'()*+,/:;=?@._~-]{1,32}$/;

// ---------------- 通用 HTTPS 请求 ----------------
function request(url, method, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const payload = body == null ? null : Buffer.from(body, 'utf8');
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method,
        headers: payload
          ? { 'Content-Type': 'application/json', 'Content-Length': payload.length }
          : {},
        timeout: 15000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            contentType: String(res.headers['content-type'] || ''),
            buffer: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on('timeout', () => req.destroy(new Error('request timeout')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

// ---------------- access_token：内存 + 文件缓存，提前 5 分钟刷新 ----------------
let memToken = null;

function readTokenFile() {
  try {
    const j = JSON.parse(fs.readFileSync(TOKEN_CACHE, 'utf8'));
    if (j.token && j.expireAt > Date.now() + 5 * 60 * 1000) return j;
  } catch {
    /* 无缓存 */
  }
  return null;
}

function writeTokenFile(token, expireAt) {
  try {
    fs.writeFileSync(TOKEN_CACHE, JSON.stringify({ token, expireAt }), 'utf8');
  } catch {
    /* 只读环境忽略 */
  }
}

async function getAccessToken(force = false) {
  if (!APP_ID || !APP_SECRET) {
    throw new Error('缺少 WX_APP_ID / WX_APP_SECRET 环境变量（云控制台或 export 配置）');
  }
  if (!force) {
    if (memToken && memToken.expireAt > Date.now() + 5 * 60 * 1000) return memToken.token;
    const cached = readTokenFile();
    if (cached) {
      memToken = cached;
      return cached.token;
    }
  }
  const url =
    `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential` +
    `&appid=${encodeURIComponent(APP_ID)}&secret=${encodeURIComponent(APP_SECRET)}`;
  const r = await request(url, 'GET');
  let j;
  try {
    j = JSON.parse(r.buffer.toString('utf8'));
  } catch {
    throw new Error('获取 access_token 返回非 JSON');
  }
  if (!j.access_token) {
    throw new Error(`获取 access_token 失败：errcode=${j.errcode} errmsg=${j.errmsg}`);
  }
  memToken = { token: j.access_token, expireAt: Date.now() + (j.expires_in || 7200) * 1000 };
  writeTokenFile(memToken.token, memToken.expireAt);
  return memToken.token;
}

// ---------------- 生成带参数小程序码 ----------------
/** 返回 Buffer（JPEG）；失败抛错。token 失效会自动刷新重试一次。 */
async function getWxacode(scene, opts = {}) {
  if (!SCENE_RE.test(scene)) {
    throw new Error(`scene 非法：须为 1~32 位可见字符（数字/字母/部分符号），收到「${scene}」`);
  }
  const payload = {
    scene,
    page: opts.page || PAGE,
    width: opts.width || WIDTH,
    check_path: opts.checkPath ?? CHECK_PATH,
    env_version: opts.envVersion || ENV_VERSION,
    is_hyaline: opts.isHyaline ?? IS_HYALINE,
    auto_color: false,
    line_color: { r: 0, g: 0, b: 0 },
  };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await getAccessToken(attempt > 0);
    const r = await request(
      `https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${token}`,
      'POST',
      JSON.stringify(payload),
    );
    // 成功返回图片二进制（JPEG 以 FF D8 开头）；失败返回 JSON
    const isJson =
      r.contentType.includes('json') || r.buffer[0] === 0x7b || !(r.buffer[0] === 0xff && r.buffer[1] === 0xd8);
    if (!isJson) return r.buffer;

    let j;
    try {
      j = JSON.parse(r.buffer.toString('utf8'));
    } catch {
      throw new Error('小程序码接口返回无法解析的内容');
    }
    // 40001/42001/40014 = token 无效或过期，强制刷新后重试
    if ([40001, 42001, 40014].includes(j.errcode) && attempt === 0) continue;
    throw new Error(`生成小程序码失败：errcode=${j.errcode} errmsg=${j.errmsg}`);
  }
  throw new Error('生成小程序码失败：重试后仍失败');
}

/** 生成并落盘，返回文件信息 */
async function generate(scene, opts = {}) {
  const buf = await getWxacode(scene, opts);
  const fileName = opts.fileName || `qr-${scene}.jpg`;
  if (!DRY_RUN) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, fileName), buf);
  }
  return { ok: true, scene, fileName, bytes: buf.length, base64: buf.toString('base64') };
}

// ---------------- 批量：从 biz_channel 读渠道 ----------------
let mysql;
function requireMysql() {
  if (mysql) return mysql;
  for (const p of [
    'mysql2/promise',
    process.cwd() + '/node_modules/mysql2/promise',
    path.join(__dirname, '../server/node_modules/mysql2/promise'),
  ]) {
    try {
      mysql = require(p);
      return mysql;
    } catch {
      /* next */
    }
  }
  throw new Error('mysql2 not found：批量模式需在云托管 /app 下执行');
}

async function loadChannels() {
  const m = requireMysql();
  const cfg = {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_DATABASE ?? 'seeksoul',
    charset: 'utf8mb4',
  };
  const conn = await m.createConnection(cfg);
  try {
    const [rows] = await conn.query(
      "SELECT channel_id, code, name, type, landing_ref FROM biz_channel WHERE status='active' ORDER BY created_at DESC",
    );
    return rows;
  } finally {
    await conn.end();
  }
}

async function batch() {
  const channels = await loadChannels();
  console.log(`找到 ${channels.length} 个 active 渠道`);
  const manifest = [];
  for (const c of channels) {
    const scene = c.code; // 8 位短码直接当 scene
    if (!SCENE_RE.test(scene)) {
      console.log(`  跳过 ${c.name}：code「${scene}」不是合法 scene`);
      continue;
    }
    try {
      const info = await generate(scene, { fileName: `qr-${c.code}.jpg` });
      console.log(`  ✓ ${c.name} (${c.code}) -> ${info.fileName} (${info.bytes} bytes)`);
      manifest.push({
        code: c.code,
        channelId: c.channel_id,
        name: c.name,
        type: c.type,
        landingRef: c.landing_ref,
        scene,
        file: info.fileName,
        page: PAGE,
        envVersion: ENV_VERSION,
      });
    } catch (e) {
      console.log(`  ✗ ${c.name} (${c.code})：${e.message}`);
    }
  }
  if (!DRY_RUN) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    console.log(`清单已写入 ${path.join(OUT_DIR, 'manifest.json')}`);
  }
  console.log(`完成：成功 ${manifest.length}/${channels.length}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || args[0] === '--all') {
    await batch();
    return;
  }
  const scene = args[0];
  const info = await generate(scene);
  console.log(`已生成 ${info.fileName} (${info.bytes} bytes)，scene=${info.scene}`);
  console.log(`落地页=${PAGE} 环境=${ENV_VERSION}`);
}

// 云函数入口：event = { scene, page?, envVersion?, fileName? }
exports.main = async (event = {}) => {
  const scene = event.scene || (event.queryStringParameters && event.queryStringParameters.scene);
  if (!scene) return { ok: false, error: '缺少 scene 参数' };
  try {
    return await generate(scene, event);
  } catch (e) {
    return { ok: false, error: e.message };
  }
};

// 供其他 Node 代码 require
exports.getAccessToken = getAccessToken;
exports.getWxacode = getWxacode;
exports.generate = generate;
exports.loadChannels = loadChannels;

if (require.main === module) {
  main().catch((e) => {
    console.error('[wxacode] 失败：', e.message);
    process.exit(1);
  });
}
