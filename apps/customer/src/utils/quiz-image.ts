import { resolveApiBase } from '../config/api-endpoint';

/**
 * 图片题资源地址（后端 /api/static/quiz-images/* 静态挂载）。
 * seed 存储路径含中文前缀与子目录，需剥离前缀并逐段 URL 编码。
 * 基地址与接口请求同源，统一由 config/api-endpoint.ts 解析（云托管端口 80）。
 */
export function quizImgUrl(path?: string): string {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  let rel = path;
  const marker = '图片测评题库/';
  const idx = rel.indexOf(marker);
  if (idx >= 0) rel = rel.slice(idx + marker.length);
  const encoded = rel
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${resolveApiBase()}/static/quiz-images/${encoded}`;
}
