import { randomBytes } from 'crypto';

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/**
 * 生成带业务前缀的短 ID（如 u_9k2m4x7q1s8v3b6n）。
 * 业务 ID 与自增主键分离：对外只暴露不可枚举的字符串 ID，避免遍历与信息泄漏。
 */
export function generateId(prefix: string, size = 16): string {
  const bytes = randomBytes(size);
  let out = '';
  for (let i = 0; i < size; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `${prefix}${out}`;
}

export const IdPrefix = {
  user: 'u_',
  tenant: 't_',
  identity: 'id_',
  audit: 'au_',
  counselor: 'co_',
  profile: 'cl_',
  profileEvent: 'pe_',
  reminder: 'cr_',
  scale: 'sc_',
  question: 'q_',
  assessment: 'as_',
  assignment: 'aa_',
  report: 'rp_',
  channel: 'ch_',
  attribution: 'at_',
  event: 'ev_',
  notification: 'nt_',
  offering: 'of_',
  sku: 'sku_',
  order: 'od_',
  payment: 'pay_',
  refund: 'rf_',
  settlement: 'st_',
  withdrawal: 'wd_',
  slot: 'sl_',
  appointment: 'ap_',
  imSession: 'ims_',
  imMessage: 'imm_',
  learningClass: 'cls_',
  content: 'ct_',
  progress: 'lp_',
  marketing: 'mc_',
  xhsKeyword: 'xk_',
  xhsTopic: 'xt_',
  xhsAccount: 'xa_',
  xhsNote: 'xn_',
  xhsScript: 'xs_',
  // 测试小程序（v1.4）
  quizSession: 'qs_',
  quizResult: 'qr_',
  quizReport: 'qrp_',
  // AI 倾听（C 端）
  aiSession: 'ais_',
  // 用户反馈（C 端）
  feedback: 'fb_',
  // 用户收藏（C 端）
  favorite: 'fv_',
} as const;
