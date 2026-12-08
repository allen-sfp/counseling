import { request } from '../api/http';
import { resolveApiBase, useCloudContainer } from '../config/api-endpoint';

/**
 * 图片题资源地址。
 * - 开发者工具 / H5：仍用后端静态挂载 /api/static/quiz-images/*（不走微信域名校验）
 * - 体验版 / 正式版：callContainer 内网通道，image 组件无法直接吃内网响应，
 *   改由 /q/quiz-image 返回 base64，前端拼 data URI（见 quizImgSrc）。
 * seed 路径含中文前缀与子目录，取相对部分并逐段编码。
 */
function relativePath(path: string): string {
  const marker = '图片测评题库/';
  const idx = path.indexOf(marker);
  return idx >= 0 ? path.slice(idx + marker.length) : path;
}

function encodedPath(path: string): string {
  return relativePath(path)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function quizImgUrl(path?: string): string {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  return `${resolveApiBase()}/static/quiz-images/${encodedPath(path)}`;
}

const base64Cache = new Map<string, string>();

/**
 * 取图片可显示 src：本地/H5 直接返回 URL；体验版/正式版走内网接口取 base64。
 * 单图最大 42KB，远低于 callContainer 1000KiB 返回上限。
 */
export async function quizImgSrc(path?: string): Promise<string> {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  if (!useCloudContainer()) return quizImgUrl(path);

  const cached = base64Cache.get(path);
  if (cached) return cached;

  const result = await request<{ mime: string; data: string }>({
    url: `/q/quiz-image?path=${encodeURIComponent(relativePath(path))}`,
    auth: false,
    silent: true,
  });
  const src = `data:${result.mime};base64,${result.data}`;
  base64Cache.set(path, src);
  return src;
}
