import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * 部署前自检：在 Nest 启动前拦截「配置不可能生效」的组合。
 *
 * 背景（云托管真实故障）：容器内的 127.0.0.1 指向容器自身，MySQL / Redis 都不在容器里。
 * 如果控制台漏配 DB_HOST，配置会静默落回开发默认值 127.0.0.1:13306，进程在
 * TypeORM 连接阶段长时间重试后退出，平台侧只看到 `:80 connection refused`，
 * 很难定位到「其实是环境变量没配」。这里把它变成一条明确的中文错误。
 */

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '0.0.0.0']);

export function isLoopbackHost(host: string | undefined): boolean {
  return LOOPBACK_HOSTS.has((host ?? '').trim().toLowerCase());
}

/** 读取环境文件里的 DB_HOST 行（只取地址、不打印密钥），用于判断值是否被文件覆盖 */
function envFileDbHost(file: string): string | null {
  try {
    if (!existsSync(file)) return null;
    const text = readFileSync(file, 'utf8');
    const match = text.match(/^\s*DB_HOST\s*=\s*(\S+)/m);
    return match ? match[1] : '(文件存在但未设 DB_HOST)';
  } catch {
    return '(读取失败)';
  }
}

/** 打印容器实际拿到的关键配置与来源，便于定位「控制台填了值但容器读到旧值」 */
function deploymentDiagnostics(): string {
  const cwd = process.cwd();
  const candidates = [
    resolve(cwd, '.env'),
    resolve(cwd, '.env.local'),
    resolve(cwd, '../.env'),
    resolve(cwd, '../.env.local'),
    '/app/.env',
    '/app/.env.local',
  ];
  const found = candidates
    .map((file) => ({ file, host: envFileDbHost(file) }))
    .filter((item): item is { file: string; host: string } => item.host !== null);
  return [
    '[部署诊断] 进程实际读到：' +
      `NODE_ENV=${process.env.NODE_ENV ?? '(未设置)'} ` +
      `DB_HOST=${process.env.DB_HOST ?? '(未设置)'} ` +
      `DB_PORT=${process.env.DB_PORT ?? '(未设置)'}`,
    `[部署诊断] cwd=${cwd}`,
    found.length
      ? found.map((item) => `[部署诊断] 发现环境文件 ${item.file} 内 DB_HOST=${item.host}`).join('\n')
      : '[部署诊断] 未在常见位置发现环境文件（DB_HOST 只能来自控制台注入或代码默认值）',
  ].join('\n');
}

/** 是否运行在托管容器内（生产环境或 Docker） */
function inManagedContainer(): boolean {
  try {
    return process.env.NODE_ENV === 'production' || existsSync('/.dockerenv');
  } catch {
    return process.env.NODE_ENV === 'production';
  }
}

/**
 * 校验数据库/缓存地址。仅在容器内生效，本地开发（docker-compose 的 127.0.0.1:13306）不受影响。
 * 数据库不合法直接抛错（快速失败，避免探针长时间 refused）；
 * Redis 属于可选依赖，地址不合法时自动降级为内存缓存并告警，不阻塞启动。
 */
export function preflightDeploymentEnv(): void {
  if (!inManagedContainer()) return;

  const rawDbHost = process.env.DB_HOST;
  const dbHost = rawDbHost?.trim() || '127.0.0.1';
  const dbPort = process.env.DB_PORT ?? '13306';
  const dbName = process.env.DB_DATABASE ?? 'seeksoul';
  const dbUser = process.env.DB_USERNAME ?? 'root';
  const allowLoopbackDb = process.env.ALLOW_LOOPBACK_DB === 'true';

  if (isLoopbackHost(dbHost) && !allowLoopbackDb) {
    const reason = rawDbHost
      ? `DB_HOST=${dbHost}`
      : '未设置 DB_HOST（正在使用开发默认值 127.0.0.1:13306）';
    throw new Error(
      [
        `数据库地址不可用：${reason}。容器内的回环地址指向容器自身，不可能连到 MySQL，因此必然 ECONNREFUSED。`,
        '修复方式：微信云托管控制台 → 服务设置 → 环境变量，配置真实可内网访问的数据库：',
        `  DB_HOST=<内网地址>  DB_PORT=<端口>  DB_USERNAME=${dbUser}  DB_PASSWORD=<密码>  DB_DATABASE=${dbName}`,
        '  地址取自：云托管控制台 → MySQL → 网络信息 →「内网地址」（不是外网地址）；端口按该地址显示填写，云托管 MySQL 通常是 3306，不是本地的 13306。',
        '首次部署建表：额外设置 DB_AUTO_MIGRATE=true 再部署一次，表建好后建议置回 false。',
        '本地开发不受此校验影响（NODE_ENV=development）；若容器内确实自带 MySQL，设置 ALLOW_LOOPBACK_DB=true 放行。',
        deploymentDiagnostics(),
      ].join('\n'),
    );
  }

  if (
    process.env.REDIS_ENABLED !== 'false' &&
    isLoopbackHost(process.env.REDIS_HOST ?? '127.0.0.1')
  ) {
    const reason = process.env.REDIS_HOST
      ? `REDIS_HOST=${process.env.REDIS_HOST}`
      : '未设置 REDIS_HOST（默认 127.0.0.1:6379）';
    // 配置模块随后读取该变量，此处改写即等效于控制台里设 REDIS_ENABLED=false
    process.env.REDIS_ENABLED = 'false';
    // eslint-disable-next-line no-console
    console.warn(
      `[bootstrap] ${reason}，容器内连不到 Redis，已自动降级为内存缓存。` +
        '如需 Redis（多实例共享缓存/限流），请在控制台配置内网地址；单实例部署可保持关闭。',
    );
  }
}
