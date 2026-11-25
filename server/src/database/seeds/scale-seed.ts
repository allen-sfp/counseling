import { DataSource } from 'typeorm';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { BizScale, BizScaleQuestion } from '../entities/business-assessment.entities';

const FREQ_OPTIONS = [
  { label: '完全不会', value: '0', score: 0 },
  { label: '好几天', value: '1', score: 1 },
  { label: '一半以上时间', value: '2', score: 2 },
  { label: '几乎每天', value: '3', score: 3 },
];

const STRESS_OPTIONS = [
  { label: '从未', value: '0', score: 0 },
  { label: '偶尔', value: '1', score: 1 },
  { label: '有时', value: '2', score: 2 },
  { label: '经常', value: '3', score: 3 },
];

interface SeedScale {
  code: string;
  name: string;
  category: string;
  description: string;
  durationMin: number;
  priceCent: number;
  isPaid: boolean;
  sort: number;
  options: { label: string; value: string; score: number }[];
  questions: { title: string; dimension?: string; reverse?: boolean; options?: { label: string; value: string; score: number }[] }[];
  scoringRule: BizScale['scoringRule'];
}

const SCALES: SeedScale[] = [
  {
    code: 'PHQ9',
    name: '抑郁自评（PHQ-9）',
    category: 'emotion',
    description: '国际通用的抑郁情绪筛查量表，共 9 题，约 3 分钟完成。',
    durationMin: 3,
    priceCent: 0,
    isPaid: false,
    sort: 10,
    options: FREQ_OPTIONS,
    questions: [
      { title: '做事时提不起劲或没有兴趣' },
      { title: '感到心情低落、沮丧或绝望' },
      { title: '入睡困难、睡不安稳或睡得过多' },
      { title: '感觉疲倦或没有活力' },
      { title: '食欲不振或吃太多' },
      { title: '觉得自己很糟，或觉得自己让家人失望' },
      { title: '对事物专注有困难，例如阅读或看视频时' },
      { title: '动作或说话速度缓慢到别人已经察觉；或正好相反，烦躁不安、动来动去' },
      { title: '有不如死掉或用某种方式伤害自己的念头' },
    ],
    scoringRule: {
      bands: [
        { min: 0, max: 4, label: '无明显抑郁症状', suggestion: '当前情绪状态平稳。保持规律作息、适度运动与社交，继续关注自己的情绪变化。' },
        { min: 5, max: 9, label: '轻度抑郁倾向', suggestion: '近期可能存在轻度情绪困扰。建议记录情绪日记、保持运动与睡眠节律，必要时与信任的人聊聊。' },
        { min: 10, max: 14, label: '中度抑郁倾向', suggestion: '情绪困扰已影响日常功能，建议预约专业心理咨询进行评估，获得针对性支持。' },
        { min: 15, max: 19, label: '中重度抑郁倾向', suggestion: '建议尽快寻求专业帮助，可预约咨询师进行系统评估，并到精神科门诊做进一步检查。' },
        { min: 20, max: 27, label: '重度抑郁倾向', suggestion: '当前状态需要优先获得专业支持，请尽快联系精神科医生或心理咨询师，并让家人朋友知晓你的情况。' },
      ],
      riskQuestionSeqs: [9],
    },
  },
  {
    code: 'GAD7',
    name: '焦虑自评（GAD-7）',
    category: 'emotion',
    description: '广泛性焦虑筛查量表，共 7 题，报告含分档解读与调节建议。',
    durationMin: 3,
    priceCent: 990,
    isPaid: true,
    sort: 20,
    options: FREQ_OPTIONS,
    questions: [
      { title: '感到紧张、焦虑或急切' },
      { title: '不能停止或控制担忧' },
      { title: '对各种各样的事情担忧过多' },
      { title: '很难放松下来' },
      { title: '由于不安而无法静坐' },
      { title: '变得容易烦恼或易怒' },
      { title: '感到似乎将有可怕的事情发生而害怕' },
    ],
    scoringRule: {
      bands: [
        { min: 0, max: 4, label: '无明显焦虑症状', suggestion: '焦虑水平在正常范围。继续保持规律作息与放松练习，如深呼吸、正念冥想。' },
        { min: 5, max: 9, label: '轻度焦虑', suggestion: '存在轻度焦虑。建议减少咖啡因摄入、每天安排 10 分钟呼吸放松练习，观察两周变化。' },
        { min: 10, max: 14, label: '中度焦虑', suggestion: '焦虑已影响生活，建议预约心理咨询，学习认知行为层面的焦虑管理方法。' },
        { min: 15, max: 21, label: '重度焦虑', suggestion: '焦虑程度较高，建议尽快预约专业咨询师评估，必要时到精神科门诊就诊。' },
      ],
    },
  },
  {
    code: 'STRESS6',
    name: '压力与恢复力快测',
    category: 'stress',
    description: '6 题快速了解近期压力水平与心理恢复力，约 2 分钟。',
    durationMin: 2,
    priceCent: 0,
    isPaid: false,
    sort: 30,
    options: STRESS_OPTIONS,
    questions: [
      { title: '最近你感到无法控制生活中的重要事情' },
      { title: '最近你感到紧张不安、压力很大' },
      { title: '最近你因为意外事件而心烦意乱' },
      { title: '最近你觉得自己能够应对必须做的事情', reverse: true },
      { title: '最近你感到事情正按照自己的意愿发展', reverse: true },
      { title: '最近你因为无法完成所有事情而失眠' },
    ],
    scoringRule: {
      bands: [
        { min: 0, max: 6, label: '压力较低', suggestion: '近期压力处于可控范围，恢复力良好。保持运动与兴趣活动，为高强度阶段储备能量。' },
        { min: 7, max: 12, label: '压力中等', suggestion: '压力开始累积。建议梳理任务优先级，保证睡眠，每天留出 20 分钟属于自己的时间。' },
        { min: 13, max: 18, label: '压力偏高', suggestion: '压力已明显影响状态。建议与咨询师聊聊压力来源，学习情绪调节与边界设定。' },
      ],
    },
  },
];

/**
 * 量表种子（C1/P1）：按 code 幂等，已存在则跳过，避免覆盖运营侧修改。
 */
export async function seedScales(dataSource: DataSource): Promise<void> {
  const scales = dataSource.getRepository(BizScale);
  const questions = dataSource.getRepository(BizScaleQuestion);
  for (const item of SCALES) {
    const exists = await scales.findOne({ where: { code: item.code } });
    if (exists) {
      continue;
    }
    const scale = await scales.save(
      scales.create({
        scaleId: generateId(IdPrefix.scale),
        code: item.code,
        name: item.name,
        category: item.category,
        description: item.description,
        questionCount: item.questions.length,
        durationMin: item.durationMin,
        scoringRule: item.scoringRule,
        priceCent: item.priceCent,
        isPaid: item.isPaid,
        status: 'published',
        sort: item.sort,
      }),
    );
    const rows = item.questions.map((question, index) =>
      questions.create({
        questionId: generateId(IdPrefix.question),
        scaleId: scale.scaleId,
        seq: index + 1,
        title: question.title,
        type: 'single',
        options: question.options ?? item.options,
        dimension: question.dimension ?? null,
        reverse: question.reverse ?? false,
        required: true,
      }),
    );
    await questions.save(rows);
  }
}
