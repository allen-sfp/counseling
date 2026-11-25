/** 通用展示格式化 */
export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return '--';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 审计 before/after 等 JSON 字段的缩进展示 */
export function jsonText(value: unknown): string {
  if (value === null || value === undefined) return '--';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
