/**
 * v0.6 产品结构配置（首页 / 分类页）。
 * 设计原则：分类、人群分组属于运营配置，不落数据库表，避免加字段/迁移。
 * 题库数据仍来自 biz_quiz / biz_scale，本文件只负责「怎么组织与展示」。
 *
 * v0.6 三类题库：每日一测 / 趣味测评（8 分类）/ 专业量表（5 人群）。
 * 付费口径：全部免费，报告全开放（2026-12-01 用户最新确认）。
 */

/** 趣味测评 8 分类。code 与现有 category 编码对应，便于复用题库过滤。 */
export const FUN_CATEGORIES = [
  { code: 'relationship', name: '情感', emoji: '💞', color: '#FBEAF0' },
  { code: 'single', name: '脱单', emoji: '💘', color: '#FAECE7' },
  { code: 'personality', name: '性格', emoji: '🌱', color: '#EEEDFE' },
  { code: 'fun', name: '趣味', emoji: '🎈', color: '#FAEEDA' },
  { code: 'star', name: '星座', emoji: '⭐', color: '#E6F1FB' },
  { code: 'iq', name: '智商', emoji: '🧠', color: '#E1F5EE' },
  { code: 'health', name: '健康', emoji: '🌿', color: '#EAF3DE' },
  { code: 'game', name: '游戏', emoji: '🎮', color: '#F1EFE8' },
] as const;

export type FunCategoryCode = (typeof FUN_CATEGORIES)[number]['code'];

/**
 * 趣味题 → 8 分类归属（一套题可归多类）。
 * 现有 5 套原创题按内容映射；脱单/星座/智商/健康/游戏部分暂无题目 → 前端显示「敬请期待」。
 */
export const FUN_QUIZ_TAGS: Record<string, FunCategoryCode[]> = {
  mood_weather: ['fun', 'health'],
  personality_seed: ['personality', 'fun'],
  love_temperature: ['relationship', 'single'],
  social_battery: ['relationship', 'personality'],
  career_style: ['personality', 'fun'],
  // v1.0 趣味图鉴 v2：三套新测评补分类标签，否则首页/分类页按 tag 过滤时永远看不到
  exam_constitution: ['fun', 'health'],
  workplace_animal: ['fun', 'personality'],
  exam_state_dim: ['health', 'fun'],
  // v1.1 增补：星座 / 智商 / 游戏三套（正好填满原本「敬请期待」的三个分类）
  constellation_vibe: ['star', 'fun', 'personality'],
  iq_style: ['iq', 'fun', 'personality'],
  game_persona: ['game', 'fun', 'personality'],
};

/**
 * 专业量表 5 人群（内部 name 为旧标签，label 为对外友好名）。
 * v0.6.1 叙事统一：5 类串成一条人生时间轴（stage 1→5），desc 统一为「议题 · 议题」句式；
 * primary 标注本阶段重点量表（其余为跨阶段通用量表），前端据此排序并打标，化解量表重复感。
 */
export const AUDIENCES = [
  {
    name: '中小学群体',
    label: '少年成长',
    stage: '阶段 1',
    icon: '少',
    desc: '亲子沟通 · 身心发展',
    color: '#0F6E56',
    tint: '#E1F5EE',
    scales: ['FAMAPGAR', 'PSS10'],
    primary: ['FAMAPGAR'],
    note: '本期仅 2 个量表，均面向监护人解读；无青少年常模，不展示成人量表。',
  },
  {
    name: '大学生群体',
    label: '青春启航',
    stage: '阶段 2',
    icon: '青',
    desc: '自我探索 · 情绪觉察',
    color: '#185FA5',
    tint: '#E6F1FB',
    scales: ['PHQ9', 'GAD7', 'K10', 'DASS21', 'PSS10', 'CESD'],
    primary: ['PHQ9', 'GAD7'],
    note: 'IPIP-NEO-120 须完成中文回译校对后上架；AUDIT/CAGE 免费层专用。',
  },
  {
    name: '职场群体',
    label: '职场能量',
    stage: '阶段 3',
    icon: '职',
    desc: '压力管理 · 职业倦怠',
    color: '#D85A30',
    tint: '#FAECE7',
    scales: ['CBI', 'PSS10', 'DASS21', 'K10', 'AUDIT', 'MSPSS'],
    primary: ['CBI', 'AUDIT'],
    note: 'CBI 明确允许商用（须引 Borritz 2006）；AUDIT 不设付费解锁。',
  },
  {
    name: '宝妈群体',
    label: '妈妈时光',
    stage: '阶段 4',
    icon: '妈',
    desc: '产后情绪 · 家庭关怀',
    color: '#A32E6B',
    tint: '#FBEAF0',
    scales: ['FAMAPGAR', 'PHQ9', 'GAD7', 'K10', 'RAS', 'MSPSS'],
    primary: ['RAS', 'FAMAPGAR'],
    note: '后续补充 EPDS 爱丁堡产后抑郁量表（授权待评估）。',
  },
  {
    name: '银发族',
    label: '银发岁月',
    stage: '阶段 5',
    icon: '银',
    desc: '情绪关怀 · 家庭支持',
    color: '#93610A',
    tint: '#FAEEDA',
    scales: ['CESD', 'PHQ9', 'GAD7', 'FAMAPGAR', 'MSPSS'],
    primary: ['CESD', 'FAMAPGAR'],
    note: '提供大字模式 + 单页单题；不主推成瘾与创伤量表。',
  },
] as const;

/**
 * 首页「想测什么」四宫格。
 * v0.6.5：每项绑定一套主推测评（quizId + kind），点击后直达该测评详情页，
 * 不再统一跳分类页。运营调整推荐测评时只改这里，前端不写死映射。
 * - 人格/职业/社交 → 趣味文字题；self-growth → 专业量表（通用自我觉察）。
 */
export const WANT_TO_TEST = [
  { name: '人格探索', icon: '格', color: '#EEEDFE', ink: '#534AB7', target: 'personality', quizId: 'personality_seed', kind: 'fun_text' },
  { name: '职业兴趣', icon: '业', color: '#E6F1FB', ink: '#185FA5', target: 'career', quizId: 'career_style', kind: 'fun_text' },
  { name: '性格社交', icon: '交', color: '#FAECE7', ink: '#D85A30', target: 'social', quizId: 'social_battery', kind: 'fun_text' },
  { name: '自我成长', icon: '长', color: '#E1F5EE', ink: '#0F6E56', target: 'pro', quizId: 'PSS10', kind: 'scale' },
] as const;

/** 每日一测题库（v0.6 待定，先用 3 道轻互动题，题库后续可替换）。 */
export const DAILY_QUESTIONS = [
  { q: '今天你的心情更像哪种天气？', a: ['晴朗，心情不错', '多云，有点起伏', '小雨，需要缓缓', '雷阵雨，情绪很浓'] },
  { q: '如果给今天的自己一句话，你会说？', a: ['今天也辛苦了', '再坚持一下就好', '慢慢来没关系', '我需要一点空间'] },
  { q: '此刻你最想做的是？', a: ['找人聊聊天', '一个人静静', '出去走走', '先把事做完'] },
] as const;
