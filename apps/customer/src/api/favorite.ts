import { request } from './http';

/** 收藏项（后端存快照，列表一次拿全） */
export interface FavoriteItem {
  quizId: string;
  name: string;
  kind: 'fun_text' | 'fun_image' | 'scale';
  coverUrl?: string | null;
  description?: string | null;
  questionCount: number;
  createdAt: string;
}

export const favoriteApi = {
  /** 收藏测评（幂等） */
  add: (quizId: string) =>
    request<{ favorited: boolean; favoriteId?: string; reason?: string }>({
      url: '/c/favorites',
      method: 'POST',
      data: { quizId },
    }),

  /** 取消收藏 */
  remove: (quizId: string) =>
    request<{ favorited: boolean }>({
      url: `/c/favorites/${encodeURIComponent(quizId)}`,
      method: 'DELETE',
    }),

  /** 我的收藏列表 */
  list: () => request<{ items: FavoriteItem[]; total: number }>({ url: '/c/favorites' }),

  /** 查询是否已收藏 */
  status: (quizId: string) =>
    request<{ quizId: string; favorited: boolean }>({
      url: `/c/favorites/status/${encodeURIComponent(quizId)}`,
    }),
};
