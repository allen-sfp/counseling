/**
 * 测评图标映射（v0.7.3）
 * 16 套测评各有一张本地 SVG 图标：/static/quiz-icons/{quizId}.svg
 * 由 scripts/gen-quiz-icons.mjs 统一生成，换风格改脚本重跑即可。
 * 不在清单内的 quizId 返回空串，调用方据此降级显示原 emoji/文字。
 */
const ICON_IDS = new Set([
  'mood_weather', 'personality_seed', 'love_temperature', 'social_battery', 'career_style',
  'FAMAPGAR', 'PSS10', 'PHQ9', 'GAD7', 'K10', 'DASS21', 'CESD', 'CBI', 'AUDIT', 'MSPSS', 'RAS',
]);

/** 返回图标路径；无对应图标时返回空串 */
export function quizIcon(quizId?: string | null): string {
  if (!quizId || !ICON_IDS.has(quizId)) return '';
  return `/static/quiz-icons/${quizId}.svg`;
}

export function hasQuizIcon(quizId?: string | null): boolean {
  return !!quizId && ICON_IDS.has(quizId);
}

/**
 * 5 个人生阶段人群分类图标（v0.7.4）
 * 兼容后端内部 name（中小学群体…）与展示 label（少年成长…）两种 key。
 */
const AUDIENCE_ICON: Record<string, string> = {
  少年成长: 'teen_growth',
  中小学群体: 'teen_growth',
  青春启航: 'youth_launch',
  大学生群体: 'youth_launch',
  职场能量: 'career_energy',
  职场群体: 'career_energy',
  妈妈时光: 'mom_time',
  宝妈群体: 'mom_time',
  银发岁月: 'silver_years',
  银发族: 'silver_years',
};

/** 返回人群分类图标路径；无对应图标时返回空串 */
export function audienceIcon(nameOrLabel?: string | null): string {
  if (!nameOrLabel) return '';
  const id = AUDIENCE_ICON[nameOrLabel];
  return id ? `/static/quiz-icons/${id}.svg` : '';
}

export default { quizIcon, hasQuizIcon, audienceIcon };
