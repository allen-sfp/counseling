/**
 * C 端「问题反馈」（v1.1）。
 * 后端：POST /api/c/feedback，需登录；只回执 feedbackId，不回显用户输入。
 */
import { request } from './http';

export type FeedbackType = 'problem' | 'suggestion' | 'other';

export interface FeedbackSubmitPayload {
  type: FeedbackType;
  /** 5-500 字 */
  content: string;
  /** 可选，仅用于回复本次反馈 */
  contact?: string;
}

export const feedbackApi = {
  submit: (data: FeedbackSubmitPayload) =>
    request<{ feedbackId: string }>({ url: '/c/feedback', method: 'POST', data }),
};
