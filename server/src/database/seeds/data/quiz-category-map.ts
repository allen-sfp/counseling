/**
 * 统一分类字典（B 方案）。
 * 对外展示 6 类：emotion / personality / relationship / social / career / brain；
 * 创伤、成瘾等暂不映射到按钮，归入 wellbeing，仍可在「专业量表」中查看。
 */
export const QUIZ_CATEGORY = {
  emotion: 'emotion',
  personality: 'personality',
  relationship: 'relationship',
  social: 'social',
  career: 'career',
  brain: 'brain',
  wellbeing: 'wellbeing',
} as const;

export type QuizCategory = (typeof QUIZ_CATEGORY)[keyof typeof QUIZ_CATEGORY];

const LEGACY_MAP: Record<string, QuizCategory> = {
  emotion: QUIZ_CATEGORY.emotion,
  stress: QUIZ_CATEGORY.emotion,
  情绪: QUIZ_CATEGORY.emotion,
  情绪类: QUIZ_CATEGORY.emotion,
  情绪困扰类: QUIZ_CATEGORY.emotion,
  创伤与应激类: QUIZ_CATEGORY.wellbeing,
  生活方式与成瘾风险类: QUIZ_CATEGORY.wellbeing,
  人格与个性类: QUIZ_CATEGORY.personality,
  性格娱乐类: QUIZ_CATEGORY.personality,
  亲密关系类: QUIZ_CATEGORY.relationship,
  家庭关系类: QUIZ_CATEGORY.relationship,
  关系类: QUIZ_CATEGORY.relationship,
  情感类: QUIZ_CATEGORY.relationship,
  社会支持类: QUIZ_CATEGORY.social,
  社交类: QUIZ_CATEGORY.social,
  职场与职业类: QUIZ_CATEGORY.career,
  职业发展类: QUIZ_CATEGORY.career,
  职场类: QUIZ_CATEGORY.career,
  brain: QUIZ_CATEGORY.brain,
  图片脑力: QUIZ_CATEGORY.brain,
};

/** 旧分类值 → 统一编码；已是统一编码的原样返回，未知值归入 wellbeing 避免丢失。 */
export function canonicalQuizCategory(value?: string | null): QuizCategory {
  if (!value) return QUIZ_CATEGORY.wellbeing;
  return LEGACY_MAP[value] ?? (Object.values(QUIZ_CATEGORY).includes(value as QuizCategory)
    ? (value as QuizCategory)
    : QUIZ_CATEGORY.wellbeing);
}
