/**
 * 一次性数据修复：给 PSS10/CESD 补子维度 + 扩充档位解读 + 回填历史报告维度。
 *
 * 背景：早期 seed 把 dimension 硬编码为 null，导致 PSS-10/CES-D 等量表报告的
 * 「维度分析」为空；档位 suggestion 也只有一句话。此脚本：
 *  1) 更新 biz_scale.scoring_rule（补 bands[].suggestion 详细解读）
 *  2) 更新 biz_scale_question.dimension（按题号打维度标签）
 *  3) 重算所有历史 biz_quiz_result 的 dimensions（用 session.answers + 题目维度）
 *
 * 幂等：可重复执行。用法：
 *   cd server && npx ts-node -r tsconfig-paths/register src/database/seeds/fix-quiz-dimensions.ts
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import AppDataSource from '../data-source';
import { BizScale, BizScaleQuestion } from '../entities/business-assessment.entities';
import { BizQuizSession, BizQuizResult } from '../entities/miniapp-quiz.entities';

const DIM_MAP: Record<string, Record<number, string>> = {
  PSS10: {
    1: '压力感知', 2: '压力感知', 3: '压力感知', 6: '压力感知', 9: '压力感知', 10: '压力感知',
    4: '应对效能', 5: '应对效能', 7: '应对效能', 8: '应对效能',
  },
  CESD: {
    1: '抑郁情绪', 3: '抑郁情绪', 6: '抑郁情绪', 9: '抑郁情绪', 10: '抑郁情绪', 17: '抑郁情绪', 18: '抑郁情绪',
    4: '正向情感缺失', 8: '正向情感缺失', 12: '正向情感缺失', 16: '正向情感缺失',
    2: '躯体与活动迟缓', 5: '躯体与活动迟缓', 7: '躯体与活动迟缓', 13: '躯体与活动迟缓', 20: '躯体与活动迟缓',
    11: '人际关系困扰', 14: '人际关系困扰', 15: '人际关系困扰', 19: '人际关系困扰',
  },
};

const SUGGESTIONS: Record<string, Record<string, string>> = {
  PSS10: {
    压力较低: '你近一个月的压力感知处于较低水平，面对生活中的变化，多数时候能保持掌控感和情绪稳定。\n这说明你当前的应对资源比较充足，压力来源多在可承受范围内。\n建议：继续保持规律作息与运动，维持现有的社会支持；把当前有效的应对方式沉淀成习惯，在压力突然升高时可以更快调用。',
    中等压力: '你近一个月感受到中等程度的压力：既有对事情失控、不堪重负的时刻，也保留着一定的应对信心。\n这通常与工作/学业负荷、多重角色切换或近期生活变化有关；压力本身不一定是坏事，关键在于是否有足够的恢复时间。\n成因上，往往是「要求持续偏高 + 恢复不充分」共同作用。\n建议：①识别最主要的 1-2 个压力源，先处理可控的部分；②每天安排固定的放松时段（散步、呼吸练习、兴趣爱好）；③把大任务拆成小步骤，累积掌控感；④与信任的人倾诉或寻求支持。若压力持续两周以上并影响睡眠、食欲或情绪，建议找专业咨询师聊聊。',
    压力较高: '你近一个月的压力感知处于较高水平，较多感到无法控制重要的事情、困难堆积、紧张不安，应对信心也被明显削弱。\n长期高压若得不到缓解，可能伴随睡眠问题、情绪低落、注意力下降或躯体不适。\n成因往往是压力源强度高、持续时间长，或支持与恢复资源不足。\n建议：①优先保证睡眠与基本生活节律，这是恢复的底线；②列出当前压力清单，区分「能控制」和「暂不能控制」，把精力放在前者；③主动向家人、朋友或专业人士求助，不必独自承担；④若已出现持续两周以上的情绪低落、失眠、明显功能受损，强烈建议尽快寻求专业心理咨询或就医评估。',
  },
  CESD: {
    无明显抑郁: '你近一周的抑郁情绪处于很低水平，整体情绪平稳，能感受到愉快与希望，日常功能良好。\n建议：继续保持规律作息、运动和人际连接；把让你状态好的因素固定下来，作为情绪波动时的缓冲。',
    轻度抑郁: '你近一周有一些抑郁情绪的迹象，比如偶尔情绪低落、兴趣下降或精力不足，但总体仍可维持日常功能。\n成因可能与近期压力、睡眠不足、人际摩擦或季节性因素有关。\n建议：①留意情绪变化的触发情境，记录一周情绪日记；②保证睡眠、规律运动（每周 3 次以上、每次 30 分钟）与日照；③增加与信任的人的互动；④若情绪持续低落超过两周或逐渐加重，建议寻求专业评估。',
    中度抑郁: '你近一周的抑郁情绪达到中度水平，可能明显感到情绪低落、兴趣与精力下降、睡眠或食欲改变，并开始影响学习、工作或人际。\n成因常是多因素的：持续压力、负性思维循环、活动减少导致的正性体验不足彼此强化。\n建议：①尽快安排一次专业心理咨询，系统评估当前状态；②行为上先做「最小可行活动」——每天保留一件能带来掌控感或愉悦的小事；③规律作息与运动是重要的基础干预；④避免用酒精、熬夜等方式自我麻痹；⑤如出现自伤念头，请立即联系家人/朋友并寻求专业帮助。',
    重度抑郁: '你近一周的抑郁情绪处于较高水平，多个维度（情绪、兴趣、精力、睡眠、自我评价）都受到明显影响，日常功能可能受到较大损害。\n这一结果提示需要认真对待，尽快获得专业支持。\n建议：①请尽快到正规医院心理科/精神科或专业心理咨询机构进行面诊评估；②不要独自承受，告知家人或信任的人你的状态；③若出现自伤、自杀想法，请立即联系身边人陪同就医，或拨打当地心理援助热线；④在专业指导下，药物治疗与心理咨询常被联合使用，遵医嘱即可。',
  },
};

interface QRow {
  no: number;
  dimension: string | null;
  reverse: boolean;
  options: { label: string; value?: string; score: number }[] | null;
}

async function main() {
  const ds: DataSource = AppDataSource;
  await ds.initialize();
  const scales = ds.getRepository(BizScale);
  const questions = ds.getRepository(BizScaleQuestion);
  const sessions = ds.getRepository(BizQuizSession);
  const results = ds.getRepository(BizQuizResult);

  // 1) 量表 scoring_rule 补 suggestion
  for (const code of Object.keys(DIM_MAP)) {
    const scale = await scales.findOne({ where: { code } });
    if (!scale?.scoringRule) continue;
    const rule = scale.scoringRule as { bands?: Record<string, unknown>[] };
    const bands = rule.bands ?? [];
    let changed = false;
    for (const band of bands) {
      // 数据库 scoring_rule 的档位名称字段可能是 label（seed）或 level（原始 JSON），都兼容
      const label = String(band.level ?? band.label ?? '');
      const sugg = SUGGESTIONS[code]?.[label];
      if (sugg && band.suggestion !== sugg) {
        band.suggestion = sugg;
        changed = true;
      }
    }
    if (changed) {
      await scales.update({ id: scale.id }, { scoringRule: rule as never });
      console.log(`[band] ${code} 档位解读已更新`);
    }
  }

  // 2) 题目 dimension 回填
  for (const code of Object.keys(DIM_MAP)) {
    const scale = await scales.findOne({ where: { code } });
    if (!scale) continue;
    const qs = await questions.find({ where: { scaleId: scale.scaleId } });
    const map = DIM_MAP[code];
    let n = 0;
    for (const q of qs) {
      const dim = map[q.seq];
      if (dim && q.dimension !== dim) {
        q.dimension = dim;
        await questions.update({ id: q.id }, { dimension: dim });
        n++;
      }
    }
    console.log(`[question] ${code} 题目维度回填 ${n} 题`);
  }

  // 3) 历史报告维度重算
  const allResults = await results.find({ where: {} });
  let recalculated = 0;
  for (const result of allResults) {
    if (!(result.quizId in DIM_MAP)) continue;
    const session = await sessions.findOne({ where: { sessionId: result.sessionId } });
    if (!session?.answers) continue;
    const scale = await scales.findOne({ where: { code: result.quizId } });
    if (!scale) continue;
    const qs = (await questions.find({ where: { scaleId: scale.scaleId } })) as unknown as QRow[];
    const answers = session.answers as Record<string, { option: string; score?: number }>;
    const dimScores: Record<string, { score: number; max: number }> = {};
    for (const q of qs) {
      if (!q.dimension) continue;
      const opts = q.options ?? [];
      const maxScore = opts.reduce((m, o) => Math.max(m, o.score ?? 0), 0);
      const picked = opts.find((o) => (o.value ?? o.label) === answers[String(q.no)]?.option);
      const raw = picked?.score ?? answers[String(q.no)]?.score ?? 0;
      const value = q.reverse ? Math.max(0, maxScore - raw) : raw;
      if (!dimScores[q.dimension]) dimScores[q.dimension] = { score: 0, max: 0 };
      dimScores[q.dimension].score += value;
      dimScores[q.dimension].max += maxScore;
    }
    const dimensions = Object.entries(dimScores).map(([key, v]) => ({ key, label: key, score: v.score, max: v.max }));
    if (dimensions.length) {
      await results.update({ id: result.id }, { dimensions: dimensions as never });
      recalculated++;
    }
  }
  console.log(`[result] 历史报告维度重算 ${recalculated} 份`);
  await ds.destroy();
  console.log('完成。');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
