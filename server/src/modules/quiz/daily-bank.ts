/**
 * 拾光心理 · 每日一问专属题库（v0.7.5）
 *
 * 定位：轻量情绪打卡，不是测评。不打分、不贴标签、不出报告。
 * 每题 4 个选项，每个选项配一句温和回应（echo），答完即给一句话。
 * 选题按自然日确定性轮换（dayOfYear % N），同一天全站同一题，有「今日」仪式感。
 *
 * 合规：题干/选项/回应均为非诊断、非疗效表述；不采集敏感信息。
 */

export interface DailyOption {
  label: string;
  echo: string;
}

export interface DailyQuestion {
  id: string;
  tag: string;
  q: string;
  options: [DailyOption, DailyOption, DailyOption, DailyOption];
}

/** 30 道每日一问，分 6 类各 5 题 */
export const DAILY_BANK: DailyQuestion[] = [
  // ---- 情绪天气 ----
  {
    id: 'dq_01', tag: '情绪天气', q: '今天你的心情更像哪种天气？',
    options: [
      { label: '晴朗，心情不错', echo: '好天气值得被记住，愿你把这份明亮留久一点。' },
      { label: '多云，有点起伏', echo: '有晴有云才是日常，起伏本身也没关系。' },
      { label: '小雨，需要缓缓', echo: '慢一点也没关系，给自己撑把伞。' },
      { label: '雷阵雨，情绪很浓', echo: '情绪来得猛也会过去，先照顾好此刻的自己。' },
    ],
  },
  {
    id: 'dq_02', tag: '情绪天气', q: '如果给此刻的心情一个颜色，你会选？',
    options: [
      { label: '暖暖的橘', echo: '温暖的颜色，说明你心里还有光。' },
      { label: '安静的蓝', echo: '安静一点也好，蓝色适合慢慢呼吸。' },
      { label: '柔和的绿', echo: '绿的舒展，愿你也被轻轻托住。' },
      { label: '淡淡的灰', echo: '灰色不必急着赶走，它也在提醒你歇一歇。' },
    ],
  },
  {
    id: 'dq_03', tag: '情绪天气', q: '今天你的心里，像开着什么？',
    options: [
      { label: '一扇窗，透进光', echo: '有光进来，就值得抬头看一眼。' },
      { label: '一盏小灯，暖暖的', echo: '那盏小灯，是你给自己的温柔。' },
      { label: '一把伞，遮着雨', echo: '你已经在保护自己了，这一点很重要。' },
      { label: '一扇门，想关上', echo: '想关上就关上，你有权利保留自己的空间。' },
    ],
  },
  {
    id: 'dq_04', tag: '情绪天气', q: '此刻你的心情，更像哪种声音？',
    options: [
      { label: '轻快的口哨', echo: '轻快是可以被听见的好心情。' },
      { label: '舒缓的雨声', echo: '雨声很适合放空，允许自己慢下来。' },
      { label: '安静的呼吸', echo: '听见自己的呼吸，就是回到当下。' },
      { label: '无声的留白', echo: '留白不是空白，是给心留的余地。' },
    ],
  },
  {
    id: 'dq_05', tag: '情绪天气', q: '如果把今天折成一页，你想写？',
    options: [
      { label: '值得记住的小事', echo: '小事里藏着日子的温度。' },
      { label: '平平淡淡也很好', echo: '平淡是很稳的幸福，不必每天精彩。' },
      { label: '有点累但过去了', echo: '能走到今天的你，已经很不容易。' },
      { label: '想翻到下一页', echo: '翻篇也是一种向前，明天又是新的。' },
    ],
  },

  // ---- 自我觉察 ----
  {
    id: 'dq_06', tag: '自我觉察', q: '如果给今天的自己一句话，你会说？',
    options: [
      { label: '今天也辛苦了', echo: '这句辛苦了，你值得听到。' },
      { label: '再坚持一下就好', echo: '坚持很了不起，也别忘了适时休息。' },
      { label: '慢慢来没关系', echo: '你的节奏，本来就不用和别人比。' },
      { label: '我需要一点空间', echo: '知道自己的需要，是很清醒的事。' },
    ],
  },
  {
    id: 'dq_07', tag: '自我觉察', q: '此刻你最想做的是？',
    options: [
      { label: '找人聊聊天', echo: '想被听见，是很自然的渴望。' },
      { label: '一个人静静', echo: '独处是给自己充电，不必觉得亏欠。' },
      { label: '出去走走', echo: '换个环境，心也跟着松一松。' },
      { label: '先把事做完', echo: '专注也是一种自我照顾，做完记得奖励自己。' },
    ],
  },
  {
    id: 'dq_08', tag: '自我觉察', q: '今天什么时刻让你最像自己？',
    options: [
      { label: '清晨刚醒', echo: '清晨的你，离真实最近。' },
      { label: '专注做事', echo: '投入的时候，你最自在。' },
      { label: '和人相处', echo: '关系里的你，也有独特的光。' },
      { label: '夜深独处', echo: '深夜的安静，是只属于你的时间。' },
    ],
  },
  {
    id: 'dq_09', tag: '自我觉察', q: '如果情绪是个来访的朋友，它今天？',
    options: [
      { label: '笑着进门', echo: '好情绪来做客，记得多留它一会儿。' },
      { label: '有点沉默', echo: '沉默的朋友，也需要被安静地陪着。' },
      { label: '想被拥抱', echo: '想被抱一抱，一点也不矫情。' },
      { label: '只是坐坐', echo: '有时候，陪着就够了。' },
    ],
  },
  {
    id: 'dq_10', tag: '自我觉察', q: '今天你对自己整体感觉如何？',
    options: [
      { label: '挺满意的', echo: '这份满意，是你应得的肯定。' },
      { label: '还可以', echo: '稳步向前，本身就是一种好。' },
      { label: '一般般', echo: '一般的一天，也值得被温柔对待。' },
      { label: '有点苛刻', echo: '对自己温和一点，你已经尽力了。' },
    ],
  },

  // ---- 人际关系 ----
  {
    id: 'dq_11', tag: '人际关系', q: '今天你更想和谁待一会儿？',
    options: [
      { label: '老朋友', echo: '熟悉的陪伴，最让人安心。' },
      { label: '家人', echo: '家人的烟火气，是很好的落脚点。' },
      { label: '一个人也自在', echo: '享受独处，是一种能力。' },
      { label: '还没想好', echo: '没想好也没关系，先听听自己的心。' },
    ],
  },
  {
    id: 'dq_12', tag: '人际关系', q: '如果给今天的人际电量充电，你想？',
    options: [
      { label: '聊一场天', echo: '一场好聊天，能抵过很多疲惫。' },
      { label: '被安静陪着', echo: '不说话的陪伴，也很珍贵。' },
      { label: '收到一句关心', echo: '一句关心，可能正是你需要的。' },
      { label: '独处回血', echo: '独处是你的充电口，坦然用它。' },
    ],
  },
  {
    id: 'dq_13', tag: '人际关系', q: '最近一次让你心里一暖的，是？',
    options: [
      { label: '一句问候', echo: '被惦记的感觉，很暖。' },
      { label: '一个拥抱', echo: '拥抱的温度，身体会记得。' },
      { label: '被记住的小事', echo: '被记住，是一种被看见。' },
      { label: '陌生的善意', echo: '陌生人的好意，让世界亮了一下。' },
    ],
  },
  {
    id: 'dq_14', tag: '人际关系', q: '想对某个重要的人说却没说的？',
    options: [
      { label: '谢谢你', echo: '感谢说出口，会让两个人都暖。' },
      { label: '我想你了', echo: '想念是可以表达的信号。' },
      { label: '对不起', echo: '愿意和解的心，很勇敢。' },
      { label: '没事，我挺好', echo: '说没事的时候，也请照顾好自己。' },
    ],
  },
  {
    id: 'dq_15', tag: '人际关系', q: '今天的你，更愿意？',
    options: [
      { label: '主动联系谁', echo: '主动一步，连接就开始了。' },
      { label: '等谁联系', echo: '被惦记的感觉，也值得等待。' },
      { label: '保持一点距离', echo: '有边界的关系，更长久。' },
      { label: '随缘就好', echo: '随缘也是一份从容。' },
    ],
  },

  // ---- 身心状态 ----
  {
    id: 'dq_16', tag: '身心状态', q: '此刻你的身体感觉更像？',
    options: [
      { label: '轻盈有劲', echo: '身体轻快，是今天的好底子。' },
      { label: '略有疲乏', echo: '有点累，就允许自己慢一点。' },
      { label: '沉甸甸的', echo: '身体的沉，值得被认真对待。' },
      { label: '需要伸展', echo: '伸个懒腰，让身体舒展一下。' },
    ],
  },
  {
    id: 'dq_17', tag: '身心状态', q: '如果给今天的精力感觉一下，你？',
    options: [
      { label: '满满当当', echo: '精力充沛，去做想做的事吧。' },
      { label: '刚刚好', echo: '够用就好，不必透支。' },
      { label: '有点见底', echo: '见底了就先补一补，别硬撑。' },
      { label: '想充电', echo: '想充电，是身体在好好提醒你。' },
    ],
  },
  {
    id: 'dq_18', tag: '身心状态', q: '今天你最想给身体的照顾是？',
    options: [
      { label: '好好吃一顿', echo: '好好吃饭，是最实在的照顾。' },
      { label: '早点睡', echo: '早睡一次，身体会感谢你。' },
      { label: '出去走走', echo: '晒晒太阳走一走，身心都松快。' },
      { label: '深呼吸几次', echo: '几次深呼吸，就能回到当下。' },
    ],
  },
  {
    id: 'dq_19', tag: '身心状态', q: '最近你的睡眠更像？',
    options: [
      { label: '踏实安稳', echo: '睡得好，是给白天最好的准备。' },
      { label: '偶尔醒来', echo: '夜里醒来也正常，别太紧张。' },
      { label: '有点浅', echo: '睡得浅，白天更要给自己留白。' },
      { label: '不太规律', echo: '作息乱了，慢慢调回来就好。' },
    ],
  },
  {
    id: 'dq_20', tag: '身心状态', q: '此刻肩膀和眉头，是？',
    options: [
      { label: '放松的', echo: '放松的状态，请多停留一会儿。' },
      { label: '有点紧', echo: '松开肩膀，也松开一点心。' },
      { label: '皱着', echo: '舒展眉头，事情也许没那么难。' },
      { label: '没注意', echo: '现在注意到了，就深呼吸一次吧。' },
    ],
  },

  // ---- 生活节奏 ----
  {
    id: 'dq_21', tag: '生活节奏', q: '今天的时间对你来说？',
    options: [
      { label: '刚好够用', echo: '节奏合拍，是舒服的一天。' },
      { label: '有点赶', echo: '赶的时候，也记得喘口气。' },
      { label: '慢悠悠的', echo: '慢一天，也没什么不可以。' },
      { label: '不太够', echo: '时间不够时，先做最重要的那件。' },
    ],
  },
  {
    id: 'dq_22', tag: '生活节奏', q: '如果给今天按下暂停键，你想？',
    options: [
      { label: '发会儿呆', echo: '发呆是大脑在给自己整理。' },
      { label: '喝杯热的', echo: '一杯热饮，是小小的仪式感。' },
      { label: '补个觉', echo: '困了就睡，身体最懂你。' },
      { label: '什么也不做', echo: '什么都不做，也是一种做。' },
    ],
  },
  {
    id: 'dq_23', tag: '生活节奏', q: '最近一件让你有成就感的小事？',
    options: [
      { label: '完成了任务', echo: '完成了，就值得为自己鼓掌。' },
      { label: '照顾好了自己', echo: '照顾好自己，是很了不起的事。' },
      { label: '帮到了别人', echo: '你的善意，让别人也亮了一下。' },
      { label: '坚持了一件小事', echo: '坚持小事，攒起来就是大改变。' },
    ],
  },
  {
    id: 'dq_24', tag: '生活节奏', q: '今天你更想要的生活节奏是？',
    options: [
      { label: '快一点，有效率', echo: '有效率带来掌控感，很好。' },
      { label: '慢一点，慢慢来', echo: '慢下来，才能看清路。' },
      { label: '顺其自然', echo: '顺其自然，也是一种智慧。' },
      { label: '换个节奏', echo: '想换就换，你有权调整。' },
    ],
  },
  {
    id: 'dq_25', tag: '生活节奏', q: '此刻你手边如果有杯热饮，会是？',
    options: [
      { label: '热茶', echo: '茶的清香，适合慢慢品。' },
      { label: '咖啡', echo: '一杯咖啡，给今天加点精神。' },
      { label: '热可可', echo: '甜甜的热可可，治愈感满分。' },
      { label: '一杯温水', echo: '最朴素的温水，也最踏实。' },
    ],
  },

  // ---- 自我关怀 ----
  {
    id: 'dq_26', tag: '自我关怀', q: '你今天最需要的一句提醒是？',
    options: [
      { label: '你已经很好了', echo: '是的，你已经很好了。' },
      { label: '允许自己休息', echo: '休息不是偷懒，是必需。' },
      { label: '不必事事完美', echo: '完成比完美更重要。' },
      { label: '难过也没关系', echo: '难过被允许，才会慢慢过去。' },
    ],
  },
  {
    id: 'dq_27', tag: '自我关怀', q: '如果拥抱现在的自己，你想说？',
    options: [
      { label: '辛苦了', echo: '这一路，你辛苦了。' },
      { label: '我懂你', echo: '被自己理解，是最深的支持。' },
      { label: '别怕', echo: '你比想象中更有力量。' },
      { label: '慢慢来', echo: '按你的步调，慢慢来。' },
    ],
  },
  {
    id: 'dq_28', tag: '自我关怀', q: '今天你想送自己一个小礼物？',
    options: [
      { label: '一段独处', echo: '独处是送给自己的安静。' },
      { label: '一次散步', echo: '走着走着，心就开阔了。' },
      { label: '一份喜欢的食物', echo: '喜欢的味道，是最简单的快乐。' },
      { label: '早早休息', echo: '早睡，是给明天最好的礼物。' },
    ],
  },
  {
    id: 'dq_29', tag: '自我关怀', q: '当你感到不安时，什么最安抚你？',
    options: [
      { label: '熟悉的音乐', echo: '熟悉的旋律，是安全的港湾。' },
      { label: '深呼吸', echo: '呼吸在，当下就在。' },
      { label: '写下来', echo: '写下来，情绪就有了出口。' },
      { label: '有人陪着', echo: '有人在身边，心就稳了。' },
    ],
  },
  {
    id: 'dq_30', tag: '自我关怀', q: '此刻，你想把注意力放在？',
    options: [
      { label: '当下的呼吸', echo: '回到呼吸，就回到了自己。' },
      { label: '眼前的小事', echo: '做好眼前一件小事，就够了。' },
      { label: '心里的感受', echo: '感受被看见，就是被照顾。' },
      { label: '外面的世界', echo: '看看外面，和世界重新连接。' },
    ],
  },
];

/** 分类 → 推荐测评（作为独立页的引流出口，quizId 来自 v06-catalog 已上线题库） */
const TAG_TO_QUIZ: Record<string, string> = {
  情绪天气: 'mood_weather',
  自我觉察: 'personality_seed',
  人际关系: 'social_battery',
  身心状态: 'PSS10',
  生活节奏: 'PSS10',
  自我关怀: 'mood_weather',
};

export function guideQuizIdFor(tag: string): string {
  return TAG_TO_QUIZ[tag] ?? 'mood_weather';
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * 按自然日确定性选题：dayOfYear % N。
 * 使用服务器本地日期（部署时区 +08:00），保证同一自然日全站同一题。
 */
export function pickDaily(date: Date = new Date()): {
  question: DailyQuestion;
  dayNo: number;
  dateStr: string;
} {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const dayNo = Math.floor((Date.UTC(y, m, d) - Date.UTC(y, 0, 0)) / 86400000);
  const question = DAILY_BANK[dayNo % DAILY_BANK.length];
  return { question, dayNo, dateStr: `${y}-${pad2(m + 1)}-${pad2(d)}` };
}
