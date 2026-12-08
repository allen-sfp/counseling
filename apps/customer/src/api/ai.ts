import { request } from './http';

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiHandoff {
  enabled: boolean;
  title: string;
  actionLabel: string;
  note: string;
}

export interface AiChatResponse {
  sessionId: string;
  reply: string;
  /** true 表示命中安全拦截或高风险引导，前端可按 category 做弱提示 */
  blocked: boolean;
  category: 'politics' | 'sexual' | 'violence' | 'crisis' | 'diagnosis' | 'cure_promise' | null;
  handoff: AiHandoff | null;
  disclaimer: string;
  /** 本地无密钥时为安全规则回复；生产应为 false */
  mock: boolean;
}

export const aiApi = {
  chat: (payload: { sessionId?: string; message: string; history: AiChatMessage[] }) =>
    request<AiChatResponse>({ url: '/c/ai/chat', method: 'POST', data: payload }),
};
