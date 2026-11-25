/**
 * 接口路径匹配（A5-01）：登记路径支持 :param 占位，按段精确比较。
 * 例：/api/o/roles/:code 命中 /api/o/roles/operator
 */
export function matchResourcePath(pattern: string, actual: string): boolean {
  const patternSegments = normalize(pattern).split('/');
  const actualSegments = normalize(actual).split('/');
  if (patternSegments.length !== actualSegments.length) {
    return false;
  }
  return patternSegments.every(
    (segment, index) => segment.startsWith(':') || segment === actualSegments[index],
  );
}

function normalize(path: string): string {
  const withoutQuery = path.split('?')[0];
  return withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, '') : withoutQuery;
}
