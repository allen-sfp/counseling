/**
 * 趣味文字题种子（B 方案：统一分类 + 补齐 fun_text 内容）。
 * 计分方式：type_match，选项 value 即结果类型 key，服务端持有 typeLabels 不下发。
 *
 * 题目来源与授权：
 * - no 1-6：自建原创题目，中性、非诊断、非医疗建议，版权自有可商用。
 * - no 7-12：改编自 IPIP（International Personality Item Pool，ipip.ori.org）
 *   国际人格题库的大五维度题项（Big5-50）。IPIP 官方声明：items and scales are in the
 *   public domain — 可复制、编辑、翻译、用于任何目的，无需许可、无需付费。
 *   本题库将其英文陈述句翻译并改造成 4 选 1 情境题，用于趣味测评，非临床诊断。
 *   原始英文素材：OpenScales GitHub scales/ipip/IPIP-Big5-50（Public Domain）。
 */

export interface FunTextPackSeedRow {
  quizId: string;
  name: string;
  desc: string;
  category: 'emotion' | 'personality' | 'relationship' | 'social' | 'career';
  kind: 'fun_text';
  questionCount: number;
  estimatedMinutes: number;
  scoringRule: {
    method: 'type_match';
    typeLabels: Record<string, string>;
  };
}

export interface FunTextQuestionSeedRow {
  quizId: string;
  no: number;
  type: 'scenario';
  text: string;
  options: { label: string; value: string }[];
}

export const FUN_TEXT_PACK_SEED_ROWS: FunTextPackSeedRow[] = [
  {
    quizId: 'mood_weather',
    name: '情绪天气',
    desc: '凭第一感觉，看看你近期的情绪像哪种天气',
    category: 'emotion',
    kind: 'fun_text',
    questionCount: 12,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        sunny: '晴朗型',
        cloudy: '多云型',
        rainy: '小雨型',
        stormy: '雷阵雨型',
      },
    },
  },
  {
    quizId: 'personality_seed',
    name: '治愈系人格',
    desc: '六种情境，看看你最像哪株植物',
    category: 'personality',
    kind: 'fun_text',
    questionCount: 12,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        sunflower: '向日葵型',
        cactus: '仙人掌型',
        lavender: '薰衣草型',
        maple: '枫叶型',
      },
    },
  },
  {
    quizId: 'love_temperature',
    name: '恋爱温度',
    desc: '在亲密关系里，你习惯用什么方式表达在乎',
    category: 'relationship',
    kind: 'fun_text',
    questionCount: 12,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        warm: '暖阳型',
        steady: '稳船型',
        spark: '烟火型',
        space: '微风型',
      },
    },
  },
  {
    quizId: 'social_battery',
    name: '社交电量',
    desc: '测测你的社交电池，怎样充电最有效',
    category: 'social',
    kind: 'fun_text',
    questionCount: 12,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        full: '满电型',
        hybrid: '混合型',
        low: '低电量型',
        selective: '精选型',
      },
    },
  },
  {
    quizId: 'career_style',
    name: '职场风格',
    desc: '工作场景小测，看看你更接近哪种角色',
    category: 'career',
    kind: 'fun_text',
    questionCount: 12,
    estimatedMinutes: 3,
    scoringRule: {
      method: 'type_match',
      typeLabels: {
        pilot: '掌舵型',
        builder: '建造型',
        mediator: '协调型',
        explorer: '探索型',
      },
    },
  },
];

export const FUN_TEXT_QUESTION_SEED_ROWS: FunTextQuestionSeedRow[] = [
  // 情绪天气
  { quizId: 'mood_weather', no: 1, type: 'scenario', text: '周末安排突然被取消，你第一反应是？', options: [{ label: '终于能休息，挺好', value: 'sunny' }, { label: '有点失落，但能调整', value: 'cloudy' }, { label: '想先一个人待会儿', value: 'rainy' }, { label: '很烦躁，想找人说说', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 2, type: 'scenario', text: '朋友很久没回消息，你通常会？', options: [{ label: '忙吧，不放在心上', value: 'sunny' }, { label: '偶尔想起，顺其自然', value: 'cloudy' }, { label: '有点失落，但不会追问', value: 'rainy' }, { label: '会反复看手机，忍不住猜', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 3, type: 'scenario', text: '一天结束，描述你心情的词更接近？', options: [{ label: '轻松、有能量', value: 'sunny' }, { label: '平静、还算安稳', value: 'cloudy' }, { label: '有点累，想安静', value: 'rainy' }, { label: '紧绷，不容易放下', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 4, type: 'scenario', text: '遇到计划外的小麻烦，你更倾向于？', options: [{ label: '没关系，见招拆招', value: 'sunny' }, { label: '先想想再处理', value: 'cloudy' }, { label: '需要一点时间缓冲', value: 'rainy' }, { label: '当下容易急起来', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 5, type: 'scenario', text: '让你恢复状态的更好方式通常是？', options: [{ label: '出门走走、见见人', value: 'sunny' }, { label: '听音乐、整理房间', value: 'cloudy' }, { label: '独处、写点东西', value: 'rainy' }, { label: '运动或把情绪说出来', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 6, type: 'scenario', text: '如果给最近的心情画一幅画，你会画？', options: [{ label: '有太阳的晴天', value: 'sunny' }, { label: '多云但透着光', value: 'cloudy' }, { label: '细雨和一杯热茶', value: 'rainy' }, { label: '雷雨后的天空', value: 'stormy' }] },

  // 治愈系人格
  { quizId: 'personality_seed', no: 1, type: 'scenario', text: '朋友聚会时，你更常是？', options: [{ label: '带动气氛的那个人', value: 'sunflower' }, { label: '安静观察，偶尔接话', value: 'cactus' }, { label: '照顾别人感受的人', value: 'lavender' }, { label: '提出新奇话题的人', value: 'maple' }] },
  { quizId: 'personality_seed', no: 2, type: 'scenario', text: '别人遇到难处，你通常第一反应是？', options: [{ label: '陪他聊聊，给点鼓励', value: 'sunflower' }, { label: '先看情况，不轻易插手', value: 'cactus' }, { label: '设身处地，主动安慰', value: 'lavender' }, { label: '帮他分析、找办法', value: 'maple' }] },
  { quizId: 'personality_seed', no: 3, type: 'scenario', text: '独处时，你更愿意？', options: [{ label: '约人吃饭、热闹一下', value: 'sunflower' }, { label: '享受自己的空间', value: 'cactus' }, { label: '看书、写日记、养植物', value: 'lavender' }, { label: '研究感兴趣的问题', value: 'maple' }] },
  { quizId: 'personality_seed', no: 4, type: 'scenario', text: '面对一项新任务，你更像是？', options: [{ label: '先冲起来，边做边调整', value: 'sunflower' }, { label: '先评估，再稳稳完成', value: 'cactus' }, { label: '考虑团队感受后再决定', value: 'lavender' }, { label: '先弄清楚逻辑和边界', value: 'maple' }] },
  { quizId: 'personality_seed', no: 5, type: 'scenario', text: '别人评价你时，你更在意？', options: [{ label: '有没有被喜欢和接纳', value: 'sunflower' }, { label: '有没有被打扰和误解', value: 'cactus' }, { label: '有没有让对方舒服', value: 'lavender' }, { label: '说得有没有道理', value: 'maple' }] },
  { quizId: 'personality_seed', no: 6, type: 'scenario', text: '如果把自己比作一株植物，你会选？', options: [{ label: '向日葵，朝着光生长', value: 'sunflower' }, { label: '仙人掌，少需求也坚韧', value: 'cactus' }, { label: '薰衣草，温和又有香气', value: 'lavender' }, { label: '枫叶，随季节变换颜色', value: 'maple' }] },

  // 恋爱温度
  { quizId: 'love_temperature', no: 1, type: 'scenario', text: '想表达在乎时，你更常？', options: [{ label: '直接说喜欢和想念', value: 'warm' }, { label: '默默把事情安排好', value: 'steady' }, { label: '制造一点小惊喜', value: 'spark' }, { label: '给对方足够的空间', value: 'space' }] },
  { quizId: 'love_temperature', no: 2, type: 'scenario', text: '和伴侣意见不同时，你更倾向？', options: [{ label: '先把感受说开', value: 'warm' }, { label: '冷静下来再谈', value: 'steady' }, { label: '用轻松的方式化解', value: 'spark' }, { label: '先各自想想，不急着争', value: 'space' }] },
  { quizId: 'love_temperature', no: 3, type: 'scenario', text: '理想中的相处节奏是？', options: [{ label: '经常分享日常', value: 'warm' }, { label: '稳定、可预期', value: 'steady' }, { label: '有新鲜感和小冒险', value: 'spark' }, { label: '亲密但各自独立', value: 'space' }] },
  { quizId: 'love_temperature', no: 4, type: 'scenario', text: '对方情绪低落时，你通常？', options: [{ label: '陪伴、倾听、抱抱', value: 'warm' }, { label: '帮他理清问题', value: 'steady' }, { label: '逗他开心、转移注意', value: 'spark' }, { label: '安静陪着，不追问', value: 'space' }] },
  { quizId: 'love_temperature', no: 5, type: 'scenario', text: '你更看中的关系信号是？', options: [{ label: '每天都主动联系', value: 'warm' }, { label: '承诺说到做到', value: 'steady' }, { label: '愿意一起尝试新事物', value: 'spark' }, { label: '尊重彼此的边界', value: 'space' }] },
  { quizId: 'love_temperature', no: 6, type: 'scenario', text: '理想中的周末安排是？', options: [{ label: '一起吃饭、聊天到很晚', value: 'warm' }, { label: '按计划完成家务和采购', value: 'steady' }, { label: '临时出发去一个地方', value: 'spark' }, { label: '各做各的，晚上再碰面', value: 'space' }] },

  // 社交电量
  { quizId: 'social_battery', no: 1, type: 'scenario', text: '参加完一场热闹聚会，你通常？', options: [{ label: '还想再续一场', value: 'full' }, { label: '开心，但想回家歇会儿', value: 'hybrid' }, { label: '已经电量见底', value: 'low' }, { label: '只看场合，人对了就不累', value: 'selective' }] },
  { quizId: 'social_battery', no: 2, type: 'scenario', text: '一周里最让你恢复精力的时刻是？', options: [{ label: '和很多人一起做事', value: 'full' }, { label: '和一两个好友安静吃饭', value: 'hybrid' }, { label: '独自待着，不被打扰', value: 'low' }, { label: '和聊得来的人深度交流', value: 'selective' }] },
  { quizId: 'social_battery', no: 3, type: 'scenario', text: '突然被邀请参加陌生人的活动，你会？', options: [{ label: '很有兴趣，马上去', value: 'full' }, { label: '看时间和心情再定', value: 'hybrid' }, { label: '委婉拒绝，需要准备', value: 'low' }, { label: '先打听都有谁，再决定', value: 'selective' }] },
  { quizId: 'social_battery', no: 4, type: 'scenario', text: '你的社交充电方式是？', options: [{ label: '与人互动本身就是充电', value: 'full' }, { label: '社交和独处各占一半', value: 'hybrid' }, { label: '独处才能充电', value: 'low' }, { label: '只对特定的人充电', value: 'selective' }] },
  { quizId: 'social_battery', no: 5, type: 'scenario', text: '别人说你「不太容易约」，你更可能？', options: [{ label: '不会啊，我随时都在', value: 'full' }, { label: '看是什么活动', value: 'hybrid' }, { label: '是的，我需要提前安排', value: 'low' }, { label: '只是我不太喜欢无效社交', value: 'selective' }] },
  { quizId: 'social_battery', no: 6, type: 'scenario', text: '理想的社交组合是？', options: [{ label: '大群体、经常热闹', value: 'full' }, { label: '大群体 + 小圈子', value: 'hybrid' }, { label: '小而稳定的圈子', value: 'low' }, { label: '少数但深度的关系', value: 'selective' }] },

  // 职场风格
  { quizId: 'career_style', no: 1, type: 'scenario', text: '项目刚启动，你更习惯？', options: [{ label: '先定目标和时间表', value: 'pilot' }, { label: '先把方案做扎实', value: 'builder' }, { label: '先对齐每个人的需求', value: 'mediator' }, { label: '先试一个小版本看看', value: 'explorer' }] },
  { quizId: 'career_style', no: 2, type: 'scenario', text: '团队出现分歧时，你会？', options: [{ label: '拍板，明确方向', value: 'pilot' }, { label: '拿事实和数据说话', value: 'builder' }, { label: '协调各方，找共同点', value: 'mediator' }, { label: '提出第三种可能性', value: 'explorer' }] },
  { quizId: 'career_style', no: 3, type: 'scenario', text: '你最有成就感的时刻是？', options: [{ label: '带大家拿到结果', value: 'pilot' }, { label: '做出一个可靠的东西', value: 'builder' }, { label: '让团队配合更顺', value: 'mediator' }, { label: '发现一个没人试过的方法', value: 'explorer' }] },
  { quizId: 'career_style', no: 4, type: 'scenario', text: '面对不熟悉的新工具，你通常？', options: [{ label: '先判断它能不能达成目标', value: 'pilot' }, { label: '系统学一遍再上手', value: 'builder' }, { label: '问问用过的人', value: 'mediator' }, { label: '直接玩一玩，边用边学', value: 'explorer' }] },
  { quizId: 'career_style', no: 5, type: 'scenario', text: '你更喜欢的工作节奏是？', options: [{ label: '目标清晰、节奏快', value: 'pilot' }, { label: '稳定推进、少返工', value: 'builder' }, { label: '沟通充分、配合顺畅', value: 'mediator' }, { label: '灵活探索、允许试错', value: 'explorer' }] },
  { quizId: 'career_style', no: 6, type: 'scenario', text: '同事怎么形容你最贴切？', options: [{ label: '有主心骨', value: 'pilot' }, { label: '靠谱、细致', value: 'builder' }, { label: '好相处、会照顾人', value: 'mediator' }, { label: '点子多、敢尝试', value: 'explorer' }] },

  // ===== 以下改编自 IPIP Big5-50（Public Domain），no 7-12 =====
  // 情绪天气 ← 神经质维度（原题 4/9/14/24/34/49）
  { quizId: 'mood_weather', no: 7, type: 'scenario', text: '突然遇到一件棘手的事，你的第一反应更接近？', options: [{ label: '先冷静下来慢慢想办法', value: 'sunny' }, { label: '有点紧张，但能调整', value: 'cloudy' }, { label: '明显有压力，需要缓一缓', value: 'rainy' }, { label: '一下子乱了阵脚', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 8, type: 'scenario', text: '日常大多数时候，你的状态是？', options: [{ label: '轻松自在', value: 'sunny' }, { label: '比较平和', value: 'cloudy' }, { label: '时常绷着一根弦', value: 'rainy' }, { label: '很难真正放松', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 9, type: 'scenario', text: '面对还没发生的事，你通常会？', options: [{ label: '很少提前担心', value: 'sunny' }, { label: '偶尔想一想', value: 'cloudy' }, { label: '容易反复琢磨', value: 'rainy' }, { label: '忍不住一直往坏处想', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 10, type: 'scenario', text: '计划被临时打乱时，你？', options: [{ label: '随遇而安，很快调整', value: 'sunny' }, { label: '有点烦，但能接受', value: 'cloudy' }, { label: '明显受到影响', value: 'rainy' }, { label: '一下子很烦躁', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 11, type: 'scenario', text: '一天之内，你的心情通常？', options: [{ label: '基本平稳', value: 'sunny' }, { label: '偶尔有些起伏', value: 'cloudy' }, { label: '变化比较明显', value: 'rainy' }, { label: '阴晴不定', value: 'stormy' }] },
  { quizId: 'mood_weather', no: 12, type: 'scenario', text: '回想最近一周，你更多的时候是？', options: [{ label: '心情不错', value: 'sunny' }, { label: '平平淡淡', value: 'cloudy' }, { label: '有点低落', value: 'rainy' }, { label: '常常情绪低落', value: 'stormy' }] },

  // 治愈系人格 ← 开放性维度（原题 5/15/25/35/45/50）
  { quizId: 'personality_seed', no: 7, type: 'scenario', text: '和朋友聊天时，你更享受？', options: [{ label: '用生动的表达把想法说清楚', value: 'sunflower' }, { label: '简洁直接，说明白就好', value: 'cactus' }, { label: '聊感受和细节，慢慢体会', value: 'lavender' }, { label: '聊各种新奇的话题和概念', value: 'maple' }] },
  { quizId: 'personality_seed', no: 8, type: 'scenario', text: '看一部电影或一本书时，你常常？', options: [{ label: '被情节带动，情绪很投入', value: 'sunflower' }, { label: '关注它讲了什么、有没有道理', value: 'cactus' }, { label: '沉浸在对人物感受的体会里', value: 'lavender' }, { label: '脑补出很多画面和想象', value: 'maple' }] },
  { quizId: 'personality_seed', no: 9, type: 'scenario', text: '遇到一个老问题时，你更可能？', options: [{ label: '拉着大家一起想点子', value: 'sunflower' }, { label: '用验证过的老办法解决', value: 'cactus' }, { label: '先想想问题背后的原因', value: 'lavender' }, { label: '冒出一个没人试过的新点子', value: 'maple' }] },
  { quizId: 'personality_seed', no: 10, type: 'scenario', text: '接触一个新东西时，你通常？', options: [{ label: '边试边问，很快上手', value: 'sunflower' }, { label: '先看说明，弄明白再用', value: 'cactus' }, { label: '慢慢琢磨，重在理解', value: 'lavender' }, { label: '一下抓住关键，还想举一反三', value: 'maple' }] },
  { quizId: 'personality_seed', no: 11, type: 'scenario', text: '安静独处时，你更常？', options: [{ label: '想接下来要做什么、见谁', value: 'sunflower' }, { label: '放空，什么都不想', value: 'cactus' }, { label: '回味最近的人和事', value: 'lavender' }, { label: '任由思绪飘向各种想法', value: 'maple' }] },
  { quizId: 'personality_seed', no: 12, type: 'scenario', text: '别人说你「点子多」，你会觉得？', options: [{ label: '是的，我总想把想法说出来', value: 'sunflower' }, { label: '还好，我更看重可行', value: 'cactus' }, { label: '我只是想得比较多', value: 'lavender' }, { label: '没错，脑子里总冒出新东西', value: 'maple' }] },

  // 恋爱温度 ← 宜人性维度（原题 7/17/27/37/42/47）
  { quizId: 'love_temperature', no: 7, type: 'scenario', text: '和新朋友相处时，你更倾向？', options: [{ label: '主动关心对方的近况', value: 'warm' }, { label: '认真听，慢慢建立信任', value: 'steady' }, { label: '热烈地分享，很快熟络', value: 'spark' }, { label: '给彼此空间，舒服就好', value: 'space' }] },
  { quizId: 'love_temperature', no: 8, type: 'scenario', text: '身边的人遇到难处，你通常？', options: [{ label: '第一时间表达关心和支持', value: 'warm' }, { label: '稳稳地陪着，帮着想办法', value: 'steady' }, { label: '想方设法让他开心起来', value: 'spark' }, { label: '安静陪伴，尊重他的节奏', value: 'space' }] },
  { quizId: 'love_temperature', no: 9, type: 'scenario', text: '看到别人被为难，你的反应更接近？', options: [{ label: '忍不住想帮他一把', value: 'warm' }, { label: '会判断情况再出手', value: 'steady' }, { label: '当场就站出来打圆场', value: 'spark' }, { label: '心里同情，但不多干预', value: 'space' }] },
  { quizId: 'love_temperature', no: 10, type: 'scenario', text: '忙碌时朋友来找你帮忙，你？', options: [{ label: '放下手头的事先帮他', value: 'warm' }, { label: '安排好时间，认真帮', value: 'steady' }, { label: '二话不说，热情答应', value: 'spark' }, { label: '礼貌说明，量力而行', value: 'space' }] },
  { quizId: 'love_temperature', no: 11, type: 'scenario', text: '对方情绪低落时，你更容易？', options: [{ label: '跟着揪心，想安慰', value: 'warm' }, { label: '感知到，稳定地支持', value: 'steady' }, { label: '努力逗他开心', value: 'spark' }, { label: '感受到但不打扰，留空间', value: 'space' }] },
  { quizId: 'love_temperature', no: 12, type: 'scenario', text: '你希望自己在别人眼里是？', options: [{ label: '让人感到温暖的人', value: 'warm' }, { label: '让人感到可靠的人', value: 'steady' }, { label: '让人感到开心的人', value: 'spark' }, { label: '让人感到自在的人', value: 'space' }] },

  // 社交电量 ← 外向性维度（原题 1/6/21/26/41/46）
  { quizId: 'social_battery', no: 7, type: 'scenario', text: '在朋友聚会上，你通常？', options: [{ label: '是带气氛的那个人', value: 'full' }, { label: '融入其中，也会歇一歇', value: 'hybrid' }, { label: '安静待着，听大家聊', value: 'low' }, { label: '只和聊得来的人深聊', value: 'selective' }] },
  { quizId: 'social_battery', no: 8, type: 'scenario', text: '在一群人里，你的话量更接近？', options: [{ label: '说得最多，停不下来', value: 'full' }, { label: '有话就说，也不抢', value: 'hybrid' }, { label: '说得不多，多为倾听', value: 'low' }, { label: '只对感兴趣的话题开口', value: 'selective' }] },
  { quizId: 'social_battery', no: 9, type: 'scenario', text: '在不太熟的场合，你更可能？', options: [{ label: '主动找人搭话', value: 'full' }, { label: '别人开口我再接', value: 'hybrid' }, { label: '等人来找我', value: 'low' }, { label: '只对投缘的人主动', value: 'selective' }] },
  { quizId: 'social_battery', no: 10, type: 'scenario', text: '长途旅行和人同坐，你通常？', options: [{ label: '一路聊得很开心', value: 'full' }, { label: '聊一阵，歇一阵', value: 'hybrid' }, { label: '大部分时间安静', value: 'low' }, { label: '聊得来就聊，否则沉默', value: 'selective' }] },
  { quizId: 'social_battery', no: 11, type: 'scenario', text: '成为全场焦点时，你？', options: [{ label: '很自在，甚至享受', value: 'full' }, { label: '偶尔可以，不常想要', value: 'hybrid' }, { label: '有点不自在', value: 'low' }, { label: '看是什么场合', value: 'selective' }] },
  { quizId: 'social_battery', no: 12, type: 'scenario', text: '面对陌生人，你一开始？', options: [{ label: '很快就能聊开', value: 'full' }, { label: '熟了之后就好了', value: 'hybrid' }, { label: '比较慢热、安静', value: 'low' }, { label: '只对特定的人放开', value: 'selective' }] },

  // 职场风格 ← 尽责性维度（原题 3/13/23/33/43/48）
  { quizId: 'career_style', no: 7, type: 'scenario', text: '接到一个新任务，你第一步通常？', options: [{ label: '先定目标和计划', value: 'pilot' }, { label: '先把准备做充分', value: 'builder' }, { label: '先和相关的人对齐', value: 'mediator' }, { label: '先动手试试看', value: 'explorer' }] },
  { quizId: 'career_style', no: 8, type: 'scenario', text: '交付一份成果前，你更关注？', options: [{ label: '是否达成了目标', value: 'pilot' }, { label: '每个细节是否到位', value: 'builder' }, { label: '别人是否认可', value: 'mediator' }, { label: '有没有新意', value: 'explorer' }] },
  { quizId: 'career_style', no: 9, type: 'scenario', text: '面对一堆待办，你通常？', options: [{ label: '排好优先级马上推进', value: 'pilot' }, { label: '一件件踏实做完', value: 'builder' }, { label: '先分好工再一起做', value: 'mediator' }, { label: '挑感兴趣的先做', value: 'explorer' }] },
  { quizId: 'career_style', no: 10, type: 'scenario', text: '你更喜欢的做事方式是？', options: [{ label: '目标清晰、节奏明确', value: 'pilot' }, { label: '井井有条、少出错', value: 'builder' }, { label: '沟通顺畅、配合好', value: 'mediator' }, { label: '灵活自由、随机应变', value: 'explorer' }] },
  { quizId: 'career_style', no: 11, type: 'scenario', text: '对于既定的计划，你通常？', options: [{ label: '严格按节点推进', value: 'pilot' }, { label: '稳定执行，不打折', value: 'builder' }, { label: '视团队情况调整', value: 'mediator' }, { label: '计划只是参考', value: 'explorer' }] },
  { quizId: 'career_style', no: 12, type: 'scenario', text: '对自己的工作，你的标准是？', options: [{ label: '结果要达标', value: 'pilot' }, { label: '过程扎实、经得起检查', value: 'builder' }, { label: '团队要满意', value: 'mediator' }, { label: '要有新尝试', value: 'explorer' }] },
];
