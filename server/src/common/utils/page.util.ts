/**
 * 统一分页返回结构：与既有后台接口保持一致（items/total/page/pageSize）。
 */
export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function pageResult<T>(items: T[], total: number, page: number, pageSize: number): PageResult<T> {
  return { items, total, page, pageSize };
}

export function normalizePage(page?: number, pageSize?: number): { page: number; pageSize: number } {
  const p = Number.isFinite(page) && (page as number) > 0 ? Math.floor(page as number) : 1;
  const size = Number.isFinite(pageSize) && (pageSize as number) > 0 ? Math.floor(pageSize as number) : 20;
  return { page: p, pageSize: Math.min(size, 100) };
}
