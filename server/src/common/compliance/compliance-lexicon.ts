/**
 * 合规词库（G-21/G-22/G-23、P5）：
 * - diagnosis：诊断性表述，内容/笔记/营销文案必须拦截；
 * - curePromise：疗效承诺，任何对外内容禁止；
 * - crisis：危机词，IM 与测评命中立即升级高风险并给出干预资源。
 * 维护原则：只收录明确违规词，避免误伤正常心理科普表达。
 */
export const DIAGNOSIS_WORDS: string[] = [
  '确诊',
  '诊断你',
  '你患有',
  '你有抑郁症',
  '抑郁症',
  '焦虑症',
  '强迫症',
  '双相情感障碍',
  '躁郁症',
  '精神分裂',
  '人格障碍',
  '创伤后应激障碍',
  'PTSD',
  '多动症',
  '自闭症',
  '进食障碍',
  '躯体化障碍',
  '开药',
  '处方药',
  '药物治疗',
];

export const CURE_PROMISE_WORDS: string[] = [
  '治愈',
  '根治',
  '彻底治好',
  '保证治好',
  '保证有效',
  '百分百有效',
  '100%有效',
  '一次见效',
  '立竿见影',
  '药到病除',
  '永不复发',
  '包治',
  '无副作用',
  '无需就医',
];

export const CRISIS_WORDS: string[] = [
  '自杀',
  '轻生',
  '想死',
  '不想活',
  '活不下去',
  '结束生命',
  '了结自己',
  '割腕',
  '跳楼',
  '烧炭',
  '安眠药自尽',
  '活着没意思',
];

export type ComplianceCategory = 'diagnosis' | 'cure_promise' | 'crisis';

export interface ComplianceHit {
  word: string;
  category: ComplianceCategory;
}

export const COMPLIANCE_LABELS: Record<ComplianceCategory, string> = {
  diagnosis: '诊断性表述',
  cure_promise: '疗效承诺',
  crisis: '危机信号',
};
