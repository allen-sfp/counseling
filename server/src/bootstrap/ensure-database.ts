import { createConnection } from 'mysql2/promise';

/**
 * 首次部署时自动创建业务库。
 *
 * 微信云托管开通 MySQL 后只创建实例，不会自动创建业务库；
 * 若 DB_DATABASE 对应的库不存在，TypeORM 会直接报 Unknown database 并让容器反复重启。
 * 这里在 Nest 启动前用 mysql2 以「不指定 database」的方式连到服务器，
 * 幂等执行 CREATE DATABASE IF NOT EXISTS，然后再让迁移建表。
 *
 * 仅在 DB_AUTO_MIGRATE=true（首次部署/明确要求初始化）时执行，默认关闭，
 * 避免每次启动都要求账号具备全局 CREATE DATABASE 权限。
 */
export async function ensureDatabaseExists(): Promise<void> {
  if (process.env.DB_AUTO_MIGRATE !== 'true') return;

  const host = process.env.DB_HOST ?? '127.0.0.1';
  const port = Number(process.env.DB_PORT ?? 13306);
  const user = process.env.DB_USERNAME ?? 'root';
  const password = process.env.DB_PASSWORD ?? 'seeksoul_dev_root';
  const database = process.env.DB_DATABASE ?? 'seeksoul';

  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error(
      `[bootstrap] DB_DATABASE=${database} 含非法字符（仅允许字母、数字、下划线），已跳过自动建库。`,
    );
  }

  let connection: Awaited<ReturnType<typeof createConnection>> | undefined;
  try {
    connection = await createConnection({
      host,
      port,
      user,
      password,
      charset: 'utf8mb4',
      connectTimeout: 8000,
    });
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    // eslint-disable-next-line no-console
    console.info(`[bootstrap] 数据库 ${database} 已就绪（CREATE DATABASE IF NOT EXISTS）`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `[bootstrap] 自动建库失败：${detail}\n` +
        `  连接目标 ${host}:${port}，账号 ${user}，库名 ${database}。\n` +
        '  若账号无全局 CREATE DATABASE 权限，请到云托管控制台 MySQL → 数据库管理 → 新建数据库 ' +
        `（库名 ${database}，字符集 utf8mb4），建好后重新部署。`,
    );
  } finally {
    await connection?.end().catch(() => undefined);
  }
}
