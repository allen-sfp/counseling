/**
 * 图片题资源地址（后端 /api/static/quiz-images/* 静态挂载）。
 * seed 存储路径含中文前缀与子目录，需剥离前缀并逐段 URL 编码。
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
  // #ifdef MP-WEIXIN
  return `http://127.0.0.1:3100/api/static/quiz-images/${encoded}`;
  // #endif
  // #ifndef MP-WEIXIN
  return `/api/static/quiz-images/${encoded}`;
  // #endif
}
