import { createConnection } from 'mysql2/promise';

/**
 * e2e 全局前置：确保测试库存在（不触碰开发库）。
 */
export default async function globalSetup(): Promise<void> {
  const connection = await createConnection({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 13306),
    user: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? 'seeksoul_dev_root',
  });

  await connection.query(
    'CREATE DATABASE IF NOT EXISTS `seeksoul_test` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',
  );
  await connection.end();
}
