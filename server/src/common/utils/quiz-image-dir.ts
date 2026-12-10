import { existsSync } from 'fs';
import { join } from 'path';

/**
 * 图片题资源根目录（seed 路径「图片测评题库/01_图形序列/xxx.png」去掉前缀后的根）。
 *
 * 不能用 process.cwd()：本地可直接 `node dist/main.js` 从任意目录启动，
 * 云托管镜像的工作目录也不含源码。按 __dirname 向上三级回到包根，
 * 源码运行（src/common/utils）与编译运行（dist/common/utils）都成立。
 * 云托管产物只含 dist + node_modules，故再提供镜像内 assets 兜底（见 Dockerfile）。
 */
export function resolveQuizImageDir(): string {
  const candidates = [
    join(__dirname, '../../../src/database/seeds/data/quiz_images'),
    join(process.cwd(), 'src/database/seeds/data/quiz_images'),
    join(process.cwd(), 'assets/quiz_images'),
  ];
  return candidates.find((dir) => existsSync(dir)) ?? candidates[0];
}
