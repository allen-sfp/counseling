/**
 * 趣味玩法题库 v2（v1.0，来源：资料/心理测试题/fun_quiz_full_seed.sql）
 *
 * 用户提供的 SQL 建的是独立表（quiz/quiz_type/...），与本项目的 biz_quiz/biz_quiz_question
 * 体系不同，故转成现有种子结构，不执行原 SQL（详见《趣味玩法与社交增长方案》）。
 *
 * 内容修复（用户 2026-12-09 授权"我方最小调整"）：
 * 1) 职场动物 insight_owl 原在 6 道计分题中 0 次出现，永远测不出；
 * 2) 考前体质 goldfish 仅 1 次、night_owl/busy_bee 各 3 次，分布严重不均。
 *    调整后两套均做到 6 类型各命中 4 次（6 题 × 4 选项 = 24 槽）。
 *    改动只涉及个别选项的 value + 配套 label，题干与类型定义全部保留。
 * 3) 雷达差异话术原把"分高"解读为正面（"悄悄努力"），但本项目维度统一为
 *    "分高＝更紧绷"，已按 P-08 价值中立原则重写 5 条。
 *
 * 维度题走 sum 方法（现有 dimension_sum 是图片题答对计分，不支持 1~5 分 Likert）。
 * 用户提供维度题的 reverse 标记语义正确（分高＝状态更紧绷），原样保留。
 */

export interface FunV2PackSeedRow {
  quizId: string;
  name: string;
  desc: string;
  category: 'emotion' | 'personality' | 'relationship' | 'social' | 'career';
  questionCount: number;
  estimatedMinutes: number;
  scoringRule: Record<string, unknown>;
}

export interface FunV2QuestionSeedRow {
  quizId: string;
  no: number;
  type: 'scenario' | 'likert';
  text: string;
  dimension?: string | null;
  reverse?: boolean;
  options: { label: string; value: string; score?: number }[];
}

/** 两套趣味图鉴 + 一套维度自评；kind 统一 fun_text，方法写在 scoringRule */
export const FUN_V2_PACK_SEED_ROWS: FunV2PackSeedRow[] = [
  {
    quizId: 'exam_constitution',
    name: '考前体质图鉴',
    desc: '3分钟测出你的备考体质，看看你和谁最搭',
    category: 'emotion',
    questionCount: 6,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        steady_turtle: '稳核龟',
        cram_rabbit: '突击兔',
        cold_penguin: '冷藏企鹅',
        night_owl: '夜猫头鹰',
        busy_bee: '蜜蜂',
        goldfish: '金鱼',
      },
    },
  },
  {
    quizId: 'workplace_animal',
    name: '职场内耗动物图鉴',
    desc: '你在职场是哪种动物？3分钟看清你的内耗模式',
    category: 'career',
    questionCount: 6,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        push_lion: '推进狮',
        dam_beaver: '筑坝海狸',
        trail_fox: '穿山狐',
        link_dolphin: '连接海豚',
        calm_koala: '稳态考拉',
        insight_owl: '洞察猫头鹰',
      },
    },
  },
  {
    quizId: 'exam_state_dim',
    name: '备考状态自评',
    desc: '5维雷达，和好友一起看看你眼中的自己',
    category: 'emotion',
    questionCount: 15,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'sum',
      // 换位思考雷达图画的是"我眼中的我 vs 朋友眼中的我"，维度统一为"分高＝更紧绷"
      dimensionLabels: {
        emotion_tension: '情绪紧张',
        body_reaction: '躯体反应',
        attention: '注意力',
        sleep_quality: '睡眠',
        coping_confidence: '应对信心',
      },
    },
  },
  // ---------- v1.1 增补：星座 / 智商 / 游戏三套（来源：题库填报模板_星座智商游戏_已填写）----------
  {
    quizId: 'constellation_vibe',
    name: '星座气质解码',
    desc: '不看你生日，只看你做事的方式——你是四象里的哪一种气质？',
    category: 'personality',
    questionCount: 5,
    estimatedMinutes: 3,
    // 合规：只借四象气质叙事，不作占卜断言；4 类型 × 5 计分题，各命中 5 次
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        fire_pioneer: '火象先锋',
        water_sensor: '水象感知者',
        earth_anchor: '土象基石',
        air_weaver: '风象编织者',
      },
    },
  },
  {
    quizId: 'iq_style',
    name: '智商偏好图谱',
    desc: '不是测你多聪明，而是看你的大脑习惯用哪种方式解决问题。',
    category: 'personality',
    questionCount: 5,
    estimatedMinutes: 3,
    // 合规：测偏好而非智商高低，不比较优劣、不贴标签
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        logic_deconstructor: '逻辑解构者',
        intuition_leaper: '直觉跳跃者',
        knowledge_hoarder: '知识囤积者',
        hands_on_solver: '实战问题解决者',
      },
    },
  },
  {
    quizId: 'game_persona',
    name: '游戏人格鉴定',
    desc: '你玩游戏的方式，暴露了你现实中的动机偏好。',
    category: 'social',
    questionCount: 5,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        achievement_hunter: '成就猎人',
        social_bond: '社交纽带',
        explorer_poet: '探索诗人',
        strategy_master: '策略大师',
      },
    },
  },
];

const L5 = [
  { label: '从不', value: '1', score: 1 },
  { label: '很少', value: '2', score: 2 },
  { label: '有时', value: '3', score: 3 },
  { label: '经常', value: '4', score: 4 },
  { label: '总是', value: '5', score: 5 },
];

export const FUN_V2_QUESTION_SEED_ROWS: FunV2QuestionSeedRow[] = [
  // ---------- 考前体质图鉴（6 计分题，每类型各 4 次）----------
  {
    quizId: 'exam_constitution',
    no: 1,
    type: 'scenario',
    text: '考前一周，你的状态更像——',
    options: [
      { label: '背了就忘也不太较劲，照着自己的感觉走', value: 'goldfish' },
      { label: '前几天慢热，最后几天突然加速', value: 'cram_rabbit' },
      { label: '表面平静，心里在盘算', value: 'cold_penguin' },
      { label: '白天没状态，夜里才进入状态', value: 'night_owl' },
    ],
  },
  {
    quizId: 'exam_constitution',
    no: 2,
    type: 'scenario',
    text: '你的复习推进方式通常是——',
    options: [
      { label: '每天固定任务，打勾推进', value: 'busy_bee' },
      { label: '学一会儿歇一会儿，不太跟自己较劲', value: 'goldfish' },
      { label: '按自己的节奏，不被别人带跑', value: 'steady_turtle' },
      { label: '深夜效率最高，白天先歇着', value: 'night_owl' },
    ],
  },
  {
    quizId: 'exam_constitution',
    no: 3,
    type: 'scenario',
    text: '压力上来时，你的第一反应是——',
    options: [
      { label: '忘了也不纠结，接着往下看', value: 'goldfish' },
      { label: '更兴奋，反而想马上开干', value: 'cram_rabbit' },
      { label: '自己消化，不太说出来', value: 'cold_penguin' },
      { label: '用清单把焦虑拆成小任务', value: 'busy_bee' },
    ],
  },
  {
    quizId: 'exam_constitution',
    no: 4,
    type: 'scenario',
    text: '对"模拟考分数"，你更接近——',
    options: [
      { label: '看趋势，不太纠结单次', value: 'steady_turtle' },
      { label: '刺激斗志，越考越想赢', value: 'cram_rabbit' },
      { label: '嘴上不在意，心里记得很清楚', value: 'cold_penguin' },
      { label: '看完就去补对应的知识点', value: 'busy_bee' },
    ],
  },
  {
    quizId: 'exam_constitution',
    no: 5,
    type: 'scenario',
    text: '考前夜，你大概率会——',
    options: [
      { label: '按时睡，不打破作息', value: 'steady_turtle' },
      { label: '再熬一会儿，多刷一套', value: 'cram_rabbit' },
      { label: '睡前把明天的任务列好', value: 'busy_bee' },
      { label: '进入深夜心流，越学越清醒', value: 'night_owl' },
    ],
  },
  {
    quizId: 'exam_constitution',
    no: 6,
    type: 'scenario',
    text: '考场上你的典型画风是——',
    options: [
      { label: '先易后难，稳稳答完', value: 'steady_turtle' },
      { label: '越到深夜越清醒，再多刷一套', value: 'night_owl' },
      { label: '外表淡定，手心在出汗', value: 'cold_penguin' },
      { label: '记得的写满，忘了的跳过不纠结', value: 'goldfish' },
    ],
  },

  // ---------- 职场内耗动物图鉴（6 计分题，每类型各 4 次，insight_owl 已可测出）----------
  {
    quizId: 'workplace_animal',
    no: 1,
    type: 'scenario',
    text: '周一早会，你的默认状态是——',
    options: [
      { label: '"这周目标是什么，我来认领"', value: 'push_lion' },
      { label: '"流程排期先对齐一下"', value: 'dam_beaver' },
      { label: '"局势没清楚前，先观察再判断"', value: 'insight_owl' },
      { label: '"先把大家状态拢一下"', value: 'link_dolphin' },
    ],
  },
  {
    quizId: 'workplace_animal',
    no: 2,
    type: 'scenario',
    text: '接手一个协作任务，你会先——',
    options: [
      { label: '定目标、拉人、直接开干', value: 'push_lion' },
      { label: '把分工和节点写清楚', value: 'dam_beaver' },
      { label: '找资源和关键人摸底', value: 'trail_fox' },
      { label: '开个短会对齐预期', value: 'link_dolphin' },
    ],
  },
  {
    quizId: 'workplace_animal',
    no: 3,
    type: 'scenario',
    text: '遇到跨部门冲突，你倾向于——',
    options: [
      { label: '不争不抢，但该托的一定托住', value: 'calm_koala' },
      { label: '先把风险和依据摆出来', value: 'insight_owl' },
      { label: '另找一条能走通的路', value: 'trail_fox' },
      { label: '先分别聊，再撮合', value: 'link_dolphin' },
    ],
  },
  {
    quizId: 'workplace_animal',
    no: 4,
    type: 'scenario',
    text: '对"临时插进来的新需求"，你的反应是——',
    options: [
      { label: '能带来结果就接，马上排', value: 'push_lion' },
      { label: '先评估会不会挤掉主线', value: 'dam_beaver' },
      { label: '先看清楚影响再决定接不接', value: 'insight_owl' },
      { label: '稳定输出，不轻易打乱节奏', value: 'calm_koala' },
    ],
  },
  {
    quizId: 'workplace_animal',
    no: 5,
    type: 'scenario',
    text: '你最在意的职场标签是——',
    options: [
      { label: '"这人能扛事"', value: 'push_lion' },
      { label: '"先把大家的状态和预期对齐"', value: 'link_dolphin' },
      { label: '"他有办法"', value: 'trail_fox' },
      { label: '"他说的话让人安心"', value: 'calm_koala' },
    ],
  },
  {
    quizId: 'workplace_animal',
    no: 6,
    type: 'scenario',
    text: '下班后的恢复方式是——',
    options: [
      { label: '睡前想想哪一步还没想透', value: 'insight_owl' },
      { label: '把明天的清单先列好', value: 'dam_beaver' },
      { label: '脑子还在转，想下一步怎么走', value: 'trail_fox' },
      { label: '彻底放空，不想工作', value: 'calm_koala' },
    ],
  },

  // ---------- 备考状态自评（5 维 × 3 题 = 15 题，1~5 分，反向题标记原样保留）----------
  { quizId: 'exam_state_dim', no: 1, type: 'likert', dimension: 'emotion_tension', text: '最近一周，想到考试我会心慌或坐立不安。', options: L5 },
  { quizId: 'exam_state_dim', no: 2, type: 'likert', dimension: 'emotion_tension', text: '最近一周，我容易因为小事烦躁。', options: L5 },
  { quizId: 'exam_state_dim', no: 3, type: 'likert', dimension: 'emotion_tension', reverse: true, text: '最近一周，整体情绪比较平稳。', options: L5 },
  { quizId: 'exam_state_dim', no: 4, type: 'likert', dimension: 'body_reaction', text: '最近一周，想到考试会手心出汗或心跳加快。', options: L5 },
  { quizId: 'exam_state_dim', no: 5, type: 'likert', dimension: 'body_reaction', text: '最近一周，胃口有明显变化。', options: L5 },
  { quizId: 'exam_state_dim', no: 6, type: 'likert', dimension: 'body_reaction', reverse: true, text: '最近一周，身体状态比较放松。', options: L5 },
  { quizId: 'exam_state_dim', no: 7, type: 'likert', dimension: 'attention', text: '最近一周，看书容易走神或反复读同一段。', options: L5 },
  { quizId: 'exam_state_dim', no: 8, type: 'likert', dimension: 'attention', reverse: true, text: '最近一周，我能专注复习40分钟以上。', options: L5 },
  { quizId: 'exam_state_dim', no: 9, type: 'likert', dimension: 'attention', reverse: true, text: '最近一周，复习时思路清晰、记得住。', options: L5 },
  { quizId: 'exam_state_dim', no: 10, type: 'likert', dimension: 'sleep_quality', text: '最近一周，躺下后超过30分钟才能睡着。', options: L5 },
  { quizId: 'exam_state_dim', no: 11, type: 'likert', dimension: 'sleep_quality', text: '最近一周，早上醒得早且难再入睡。', options: L5 },
  { quizId: 'exam_state_dim', no: 12, type: 'likert', dimension: 'sleep_quality', reverse: true, text: '最近一周，睡醒后精力恢复得不错。', options: L5 },
  { quizId: 'exam_state_dim', no: 13, type: 'likert', dimension: 'coping_confidence', reverse: true, text: '最近一周，我觉得自己能应对这次考试。', options: L5 },
  { quizId: 'exam_state_dim', no: 14, type: 'likert', dimension: 'coping_confidence', reverse: true, text: '最近一周，遇到难题我愿意再试一次。', options: L5 },
  { quizId: 'exam_state_dim', no: 15, type: 'likert', dimension: 'coping_confidence', text: '最近一周，我常觉得"我不行"。', options: L5 },

  // ---------- v1.1 星座气质解码（5 计分题，4 类型各命中 5 次；第6题多选不计分不灌入）----------
  { quizId: 'constellation_vibe', no: 1, type: 'scenario', text: '朋友半夜发来一个"要不要裸辞去旅行"的念头，你的第一反应是', options: [
    { label: '先冲啊人生苦短', value: 'fire_pioneer' },
    { label: '先问TA现在难不难受', value: 'water_sensor' },
    { label: '先帮TA算账算存款', value: 'earth_anchor' },
    { label: '先拉个群听听多方意见', value: 'air_weaver' },
  ] },
  { quizId: 'constellation_vibe', no: 2, type: 'scenario', text: '周末突然空出两天，你最想做的是', options: [
    { label: '说走就走去个没去过的地方', value: 'fire_pioneer' },
    { label: '找个安静角落独处或陪亲近的人', value: 'water_sensor' },
    { label: '把攒了很久的待办清单清掉', value: 'earth_anchor' },
    { label: '约不同的人聊各种新鲜事', value: 'air_weaver' },
  ] },
  { quizId: 'constellation_vibe', no: 3, type: 'scenario', text: '团队讨论卡住了，你通常会', options: [
    { label: '拍板先做再改', value: 'fire_pioneer' },
    { label: '先照顾大家情绪再推进', value: 'water_sensor' },
    { label: '列出步骤和资源再决定', value: 'earth_anchor' },
    { label: '换个角度重新定义问题', value: 'air_weaver' },
  ] },
  { quizId: 'constellation_vibe', no: 4, type: 'scenario', text: '别人形容你时最常出现的词是', options: [
    { label: '有冲劲、直接', value: 'fire_pioneer' },
    { label: '细腻、懂人', value: 'water_sensor' },
    { label: '靠谱、踏实', value: 'earth_anchor' },
    { label: '有意思、想法多', value: 'air_weaver' },
  ] },
  { quizId: 'constellation_vibe', no: 5, type: 'scenario', text: '遇到可能失败的冒险，你的态度是', options: [
    { label: '失败也是故事', value: 'fire_pioneer' },
    { label: '怕让在乎的人失望', value: 'water_sensor' },
    { label: '先评估最坏结果', value: 'earth_anchor' },
    { label: '换个玩法再试一次', value: 'air_weaver' },
  ] },

  // ---------- v1.1 智商偏好图谱（5 计分题，4 类型各命中 5 次）----------
  { quizId: 'iq_style', no: 1, type: 'scenario', text: '学一个新东西时，你最舒服的入口是', options: [
    { label: '先看整体框架和原理', value: 'logic_deconstructor' },
    { label: '先看别人做出来的成品', value: 'intuition_leaper' },
    { label: '先查资料把概念搞全', value: 'knowledge_hoarder' },
    { label: '直接上手做一个糙版', value: 'hands_on_solver' },
  ] },
  { quizId: 'iq_style', no: 2, type: 'scenario', text: '面对一道难题卡了半小时，你会', options: [
    { label: '拆成更小的子问题', value: 'logic_deconstructor' },
    { label: '放下它去做别的，等灵感回来', value: 'intuition_leaper' },
    { label: '翻书翻资料找类似案例', value: 'knowledge_hoarder' },
    { label: '换个方法乱试直到跑通', value: 'hands_on_solver' },
  ] },
  { quizId: 'iq_style', no: 3, type: 'scenario', text: '你在小组里通常承担的角色是', options: [
    { label: '梳理逻辑和方案', value: 'logic_deconstructor' },
    { label: '提出意想不到的新方向', value: 'intuition_leaper' },
    { label: '提供背景知识和事实', value: 'knowledge_hoarder' },
    { label: '把方案变成能用的东西', value: 'hands_on_solver' },
  ] },
  { quizId: 'iq_style', no: 4, type: 'scenario', text: '别人夸你时最常说的是', options: [
    { label: '想得清楚', value: 'logic_deconstructor' },
    { label: '想法很妙', value: 'intuition_leaper' },
    { label: '懂得真多', value: 'knowledge_hoarder' },
    { label: '真能解决事', value: 'hands_on_solver' },
  ] },
  { quizId: 'iq_style', no: 5, type: 'scenario', text: '做决定时你更依赖', options: [
    { label: '因果推演', value: 'logic_deconstructor' },
    { label: '当下直觉', value: 'intuition_leaper' },
    { label: '过往积累的参照', value: 'knowledge_hoarder' },
    { label: '试一试的结果', value: 'hands_on_solver' },
  ] },

  // ---------- v1.1 游戏人格鉴定（5 计分题，4 类型各命中 5 次）----------
  { quizId: 'game_persona', no: 1, type: 'scenario', text: '打开一款新游戏，你第一件事是', options: [
    { label: '看成就和排行榜', value: 'achievement_hunter' },
    { label: '看看有没有朋友在玩', value: 'social_bond' },
    { label: '先到处跑到处看', value: 'explorer_poet' },
    { label: '研究数值和机制', value: 'strategy_master' },
  ] },
  { quizId: 'game_persona', no: 2, type: 'scenario', text: '让你最有成就感的瞬间是', options: [
    { label: '全收集/满星通关', value: 'achievement_hunter' },
    { label: '带新人打过一关', value: 'social_bond' },
    { label: '找到隐藏彩蛋', value: 'explorer_poet' },
    { label: '算准一次翻盘', value: 'strategy_master' },
  ] },
  { quizId: 'game_persona', no: 3, type: 'scenario', text: '队友坑了你，你会', options: [
    { label: '自己carry把结果撑住', value: 'achievement_hunter' },
    { label: '安慰一句继续打', value: 'social_bond' },
    { label: '换个区先逛地图', value: 'explorer_poet' },
    { label: '复盘谁在哪步错了', value: 'strategy_master' },
  ] },
  { quizId: 'game_persona', no: 4, type: 'scenario', text: '你玩得最久的游戏往往是', options: [
    { label: '有明确目标线的', value: 'achievement_hunter' },
    { label: '能和朋友一起的', value: 'social_bond' },
    { label: '世界好看的', value: 'explorer_poet' },
    { label: '深度够算得过来的', value: 'strategy_master' },
  ] },
  { quizId: 'game_persona', no: 5, type: 'scenario', text: '如果只能选一种乐趣', options: [
    { label: '通关与排名', value: 'achievement_hunter' },
    { label: '组队与聊天', value: 'social_bond' },
    { label: '探索与剧情', value: 'explorer_poet' },
    { label: '策略与最优解', value: 'strategy_master' },
  ] },
];

/** 雷达图差异话术（P-08 价值中立；维度方向统一为"分高＝更紧绷"） */
export const RADAR_DIFF_COPY: Record<string, string> = {
  self_high: '在{dim}上，你给自己的打分比朋友更高——你们可以聊聊，你最近是不是绷得有点紧。',
  self_low: '在{dim}上，朋友眼里的你比你给自己的打分更高——也许你比自己以为的更能扛。',
  close: '在{dim}上，你和朋友看法很接近，这一面你们彼此很懂。',
  max_diff: '你们差异最大的地方是{dim}，这往往是最值得聊开的一块。',
  min_diff: '你们最一致的地方是{dim}，这是你们默契的底座。',
};

/** 互测两两对照（6×6 × 2 套 = 72 条，价值观中立、只描述互补） */
export const TYPE_PAIRINGS: Record<string, Record<string, Record<string, string>>> = {
  exam_constitution: {
    steady_turtle: {
      steady_turtle: '两个稳的人在一起，节奏会自动对齐——你们是彼此最省心的备考搭子。',
      cram_rabbit: '你的稳，刚好能帮 TA 把冲刺的力气铺满全程，别让 TA 一个人扛最后几天。',
      cold_penguin: '你稳得住节奏，TA 藏得住情绪——你负责推进，记得偶尔问一句 TA 累不累。',
      night_owl: '你的早睡早起，能给 TA 的深夜场兜住白天的底，昼夜搭起来最完整。',
      busy_bee: '你们都爱计划，一个打勾一个采蜜，进度条会跑得又稳又满。',
      goldfish: 'TA 帮你记住节奏，你帮 TA 放下对结果的执念，是一对互补的好组合。',
    },
    cram_rabbit: {
      steady_turtle: 'TA 的稳能接住你的爆发，把最后几天的冲刺铺成全程不垮的节奏。',
      cram_rabbit: '两只兔子同场，冲刺很爽但要互相提醒：别把赌注都压在最后一夜。',
      cold_penguin: '你的外放配上 TA 的克制，冲锋时有人往前，也有人在旁稳住气。',
      night_owl: '你们都是夜型选手，深夜效率拉满，但要一起守住考前那次早睡。',
      busy_bee: 'TA 的日拱一卒正好补上你前期慢热的空档，前稳后冲刚刚好。',
      goldfish: '你冲在前面，TA 不纠结结果，两人搭着反而少了很多内耗。',
    },
    cold_penguin: {
      steady_turtle: '你藏得住，TA 稳得住——让 TA 帮你把节奏定下来，你也能松一口气。',
      cram_rabbit: 'TA 的爆发力带动气氛，你的镇定兜住底线，一动一静都稀缺。',
      cold_penguin: '两个都把情绪往里收的人，记得多给对方一个信号：我也有点紧张。',
      night_owl: '你表面平静，TA 夜深清醒，彼此都别硬撑，说出来就是减负。',
      busy_bee: 'TA 的清单能替你把焦虑变成可执行的下一步，跟着打勾就不慌。',
      goldfish: 'TA 的健忘和你紧绷正好对冲，多学学 TA 的"忘了也没事"。',
    },
    night_owl: {
      steady_turtle: 'TA 替你守白天，你在深夜发力，昼夜接力谁都不浪费。',
      cram_rabbit: '同为夜战伙伴，一起把最难的题放进黄金时段，再一起校准作息。',
      cold_penguin: '你清醒在深夜，TA 平静在白天，你们各占一段时间，别互相打扰就好。',
      night_owl: '两只夜猫子并肩，效率没话说，但要约定好考前一起提前收工。',
      busy_bee: '你的深夜爆发配上 TA 的日间打勾，是全天候最省力的一组。',
      goldfish: 'TA 的松弛能拉住你熬夜的紧，你也帮 TA 把该记的锚在深夜钉牢。',
    },
    busy_bee: {
      steady_turtle: '你们都是计划派，一个稳一个勤，进度条会跑得又稳又整齐。',
      cram_rabbit: '你的日拱一卒补上 TA 前期慢热，前期靠你、后期靠 TA。',
      cold_penguin: '你的清单能把 TA 藏起来的焦虑变成一步一动，跟着做就不慌。',
      night_owl: '你白天打勾、TA 深夜爆发，全天候接力，最省心的一对。',
      busy_bee: '两个蜜蜂同框，计划感爆表，记得留 20% 弹性给自己喘气。',
      goldfish: '你帮 TA 把断点接上，TA 让你别被计划绑太紧，互补得刚好。',
    },
    goldfish: {
      steady_turtle: 'TA 帮你记住节奏，你帮 TA 放松对结果的执念，是一对好搭子。',
      cram_rabbit: '你不纠结、TA 冲在前，两人搭着内耗最少，记得偶尔回看一遍。',
      cold_penguin: '你的"忘了也没事"正好替 TA 松绑，多带 TA 游两圈。',
      night_owl: '你的松弛拉住 TA 的熬夜，TA 帮你在深夜把知识点钉牢。',
      busy_bee: 'TA 帮你接住断点，你让 TA 别被清单绑死，配合很舒服。',
      goldfish: '两条金鱼一起游，谁都别催谁，笑着把这一程游完就很好。',
    },
  },
  workplace_animal: {
    push_lion: {
      push_lion: '两头狮子同场，推进力拉满，记得别一起碾过别人的节奏。',
      dam_beaver: '你定方向，TA 筑堤坝，冲锋和落地刚好闭环。',
      trail_fox: '你负责正面突破，TA 负责找缝隙，硬仗软仗都能打。',
      link_dolphin: '你拍板够快，TA 把人聚齐，方向和人心两头都有着落。',
      calm_koala: '你拉高上限，TA 守住下限，团队最稳的配置之一。',
      insight_owl: 'TA 帮你把关风险，你帮 TA 把想法推成结果，很互补。',
    },
    dam_beaver: {
      push_lion: 'TA 冲锋你筑坝，方向定了就交给你的流程去落地。',
      dam_beaver: '两个海狸同框，交付少纰漏，记得把功劳也让别人看见。',
      trail_fox: 'TA 带来新路，你负责把路修成能长期走的道。',
      link_dolphin: '你搭流程，TA 顺关系，事情和人一起被安排得明明白白。',
      calm_koala: '你们都稳，长期项目里最让人放心，也别忘了给自己加点变化。',
      insight_owl: 'TA 提前看到风险，你把它筑进流程里，防患于未然。',
    },
    trail_fox: {
      push_lion: 'TA 正面推，你侧面钻，条件不明时你们最会找出路。',
      dam_beaver: '你的灵活开路配上 TA 的稳定托底，进退都稳。',
      trail_fox: '两只狐狸配合，点子多、路子野，记得留一条主线别跑散。',
      link_dolphin: '你找资源，TA 拉关系，协作难题到你们这儿就顺了。',
      calm_koala: '你负责变，TA 负责守，新路有人走、老底有人托。',
      insight_owl: '你嗅觉灵、TA 看得深，一个找机会一个判风险，很搭。',
    },
    link_dolphin: {
      push_lion: '你把人聚起来，TA 把事推下去，配合起来很省力。',
      dam_beaver: '你顺关系，TA 搭流程，人和事都被你俩安排妥当。',
      trail_fox: '你拉人，TA 找路，复杂协作到你们手里就通了。',
      link_dolphin: '两只海豚同框，气氛永远不冷，记得也把真实想法说清楚。',
      calm_koala: '你暖场，TA 托底，团队既有温度也有底线。',
      insight_owl: '你把人聚起来，TA 把事想清楚，一个管人一个管脑。',
    },
    calm_koala: {
      push_lion: '你守住下限，TA 拉高上限，团队两头都有着落。',
      dam_beaver: '你们都稳，长期项目里最可靠，也记得主动亮一亮成果。',
      trail_fox: '你托住老底，TA 闯出新路，稳中有进的一对。',
      link_dolphin: 'TA 暖场你托底，团队少了情绪内耗，多了踏实感。',
      calm_koala: '两只考拉同框，情绪都很稳，变化来了记得一起先动一小步。',
      insight_owl: '你守得住，TA 看得清，长期判断加上稳定执行最耐用。',
    },
    insight_owl: {
      push_lion: '你帮 TA 把关风险，TA 帮你把想法推成结果，配合很互补。',
      dam_beaver: '你提前看到风险，TA 把它筑进流程，防患做得漂亮。',
      trail_fox: '你判风险，TA 找机会，一个冷静一个灵活，正好互补。',
      link_dolphin: 'TA 把人聚起来，你把事想清楚，一个管人一个管脑。',
      calm_koala: '你看得清，TA 守得住，稳定执行配上深度判断最耐用。',
      insight_owl: '两只猫头鹰同框，看得很透，记得把结论也落成一次小行动。',
    },
  },
  // ---------- v1.1 星座气质解码（4×4=16 组，用户给 6 条代表性组合，其余按同风格补齐）----------
  constellation_vibe: {
    fire_pioneer: {
      fire_pioneer: '两个火象同场，行动力拉满，记得互相留一点刹车的空间。',
      water_sensor: '你负责往前冲，TA 负责提醒你别忽略沿途的人。',
      earth_anchor: '你的冲劲加 TA 的落地，才是一次能走完的冒险。',
      air_weaver: '你给方向，TA 给可能性，一起不缺新路。',
    },
    water_sensor: {
      fire_pioneer: 'TA 负责往前冲，你负责提醒 TA 别忽略沿途的人。',
      water_sensor: '两个水象在一起，很懂彼此的感受，也记得把情绪说出来一起消化。',
      earth_anchor: '你照顾感受，TA 守住现实，彼此都是对方的兜底。',
      air_weaver: '你读懂情绪，TA 打开局面，一个向内一个向外。',
    },
    earth_anchor: {
      fire_pioneer: 'TA 的冲劲加上你的落地，才是一次能走完的冒险。',
      water_sensor: 'TA 照顾感受，你守住现实，彼此都是对方的兜底。',
      earth_anchor: '两个土象搭配，稳妥可靠，偶尔给计划留一点空白会更轻松。',
      air_weaver: '你把事做扎实，TA 把事变得有意思，互补得很刚好。',
    },
    air_weaver: {
      fire_pioneer: 'TA 给方向，你给可能性，一起不缺新路。',
      water_sensor: 'TA 读懂情绪，你打开局面，一个向内一个向外。',
      earth_anchor: 'TA 把事做扎实，你把事变得有意思，互补得很刚好。',
      air_weaver: '两个风象聊天，点子停不下来，记得给想法定一个落地时间。',
    },
  },
  // ---------- v1.1 智商偏好图谱（4×4=16 组）----------
  iq_style: {
    logic_deconstructor: {
      logic_deconstructor: '两个逻辑派对话，条理清楚，记得给直觉也留个座位。',
      intuition_leaper: '你把问题拆开，TA 把答案跳出来，逻辑和灵感的经典组合。',
      knowledge_hoarder: '你给结构，TA 给材料，讨论从来不缺依据。',
      hands_on_solver: '你想清楚，TA 跑出来，中间那段最短。',
    },
    intuition_leaper: {
      logic_deconstructor: 'TA 把问题拆开，你把答案跳出来，灵感和逻辑的经典组合。',
      intuition_leaper: '两个直觉派碰头，灵感乱飞，记得给闪念补上一步验证。',
      knowledge_hoarder: 'TA 的积累让你的灵感有根，你的跳跃让 TA 的资料有用。',
      hands_on_solver: '你出方向，TA 出结果，中间靠试错来接。',
    },
    knowledge_hoarder: {
      logic_deconstructor: 'TA 给结构，你给材料，讨论从来不缺依据。',
      intuition_leaper: '你的积累让 TA 的灵感有根，TA 的跳跃让你的资料有用。',
      knowledge_hoarder: '两个知识派在一起，资料齐全，记得从收藏走向一次输出。',
      hands_on_solver: 'TA 知道很多，你知道怎么让它生效，缺一不可。',
    },
    hands_on_solver: {
      logic_deconstructor: 'TA 想清楚，你跑出来，中间那段最短。',
      intuition_leaper: 'TA 出方向，你出结果，中间靠试错来接。',
      knowledge_hoarder: '你知道很多，TA 知道怎么让它生效，缺一不可。',
      hands_on_solver: '两个实战派搭档，动手就跑，记得开工前花几分钟对齐。',
    },
  },
  // ---------- v1.1 游戏人格鉴定（4×4=16 组）----------
  game_persona: {
    achievement_hunter: {
      achievement_hunter: '两个成就猎人同行，进度条飞快，记得也享受一下过程。',
      social_bond: '你盯着目标，TA 照顾队伍，一起才走得远。',
      explorer_poet: '你要通关，TA 要沿途的风景，路线会更丰富。',
      strategy_master: '你要结果，TA 要最优解，效率拉满的一对。',
    },
    social_bond: {
      achievement_hunter: 'TA 盯着目标，你照顾队伍，一起才走得远。',
      social_bond: '两个社交纽带组队，队伍气氛拉满，也留点时间享受独处的乐趣。',
      explorer_poet: '你让人愿意同行，TA 让路上有惊喜。',
      strategy_master: '你管氛围，TA 管打法，团队既有温度也有章法。',
    },
    explorer_poet: {
      achievement_hunter: 'TA 要通关，你要沿途的风景，路线会更丰富。',
      social_bond: 'TA 让人愿意同行，你让路上有惊喜。',
      explorer_poet: '两个探索诗人上路，惊喜不断，记得偶尔也看看主线。',
      strategy_master: '你找未知，TA 算路径，冒险变成可执行的计划。',
    },
    strategy_master: {
      achievement_hunter: 'TA 要结果，你要最优解，效率拉满的一对。',
      social_bond: 'TA 管氛围，你管打法，团队既有温度也有章法。',
      explorer_poet: 'TA 找未知，你算路径，冒险变成可执行的计划。',
      strategy_master: '两个策略大师对局，算无遗策，记得偶尔随便玩一把。',
    },
  },
};

/** 勋章定义（只作参与纪念，无等级、无排行榜） */
export const BADGE_SEED_ROWS = [
  { badgeKey: 'first_quiz', name: '初识自己', emoji: '🌱', category: '探索', eventType: 'quiz_submit', needCount: 1, description: '迈出了解自己的第一步' },
  { badgeKey: 'quiz_master', name: '好奇玩家', emoji: '🔍', category: '探索', eventType: 'quiz_submit', needCount: 5, description: '好奇心是你的超能力' },
  { badgeKey: 'pair_friend', name: '互测好友', emoji: '🤝', category: '社交', eventType: 'pairing_done', needCount: 1, description: '你和朋友更懂彼此了' },
  { badgeKey: 'perspective_swap', name: '换位思考', emoji: '🔄', category: '社交', eventType: 'perspective_done', needCount: 1, description: '试着站到对方角度看世界' },
  { badgeKey: 'journal_keeper', name: '情绪记录者', emoji: '📔', category: '习惯', eventType: 'journal_save', needCount: 7, description: '你把日子过成了诗' },
  { badgeKey: 'streak_7', name: '坚持打卡', emoji: '⚡', category: '习惯', eventType: 'daily_checkin', needCount: 7, description: '七天，是一个好习惯的开始' },
  { badgeKey: 'constitution_collector', name: '体质收集家', emoji: '🐢', category: '收集', eventType: 'quiz_submit_exam_constitution', needCount: 6, description: '六种备考体质都见过你了' },
  { badgeKey: 'animal_collector', name: '动物图鉴师', emoji: '🦁', category: '收集', eventType: 'quiz_submit_workplace_animal', needCount: 6, description: '职场动物园被你逛遍了' },
  // ---------- v1.1 增补：星座 / 智商 / 游戏（来源：题库填报模板·已填写）----------
  // 「同好互测」与现有 pair_friend（互测好友，pairing_done）语义重复，不重复建，复用现有。
  { badgeKey: 'star_first', name: '星象初见', emoji: '✨', category: '探索', eventType: 'quiz_submit_constellation_vibe', needCount: 1, description: '你认出了自己的那团火' },
  { badgeKey: 'star_collector', name: '四象集齐', emoji: '🪐', category: '收集', eventType: 'quiz_submit_constellation_vibe', needCount: 4, description: '你走到过四象的每一处' },
  { badgeKey: 'iq_first', name: '思维地图', emoji: '🧠', category: '探索', eventType: 'quiz_submit_iq_style', needCount: 1, description: '你知道自己习惯怎么思考' },
  { badgeKey: 'iq_collector', name: '解题多面手', emoji: '🔀', category: '收集', eventType: 'quiz_submit_iq_style', needCount: 4, description: '四种解题思路都体验过了' },
  { badgeKey: 'game_first', name: '开局玩家', emoji: '🎮', category: '探索', eventType: 'quiz_submit_game_persona', needCount: 1, description: '你认出了自己的游戏动机' },
  { badgeKey: 'game_collector', name: '全能玩家', emoji: '🏆', category: '收集', eventType: 'quiz_submit_game_persona', needCount: 4, description: '四种玩法都试过了' },
];

export function pairingReading(quizId: string, selfType: string, partnerType: string): string | null {
  return TYPE_PAIRINGS[quizId]?.[selfType]?.[partnerType] ?? null;
}
