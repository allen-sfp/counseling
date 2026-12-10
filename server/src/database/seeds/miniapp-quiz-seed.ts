import { DataSource } from 'typeorm';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import {
  BizScale,
  BizScaleQuestion,
} from '../entities/business-assessment.entities';
import { BizBadgeDef, BizQuiz, BizQuizQuestion } from '../entities/miniapp-quiz.entities';
import {
  SCALE_SEED_ROWS,
  QUIZ_PACK_SEED_ROWS,
  IMAGE_QUESTION_SEED_ROWS,
} from './data/generated/quiz-seed-data';
import {
  FUN_TEXT_PACK_SEED_ROWS,
  FUN_TEXT_QUESTION_SEED_ROWS,
} from './data/fun-text-quiz-seed';
import { canonicalQuizCategory, QUIZ_CATEGORY } from './data/quiz-category-map';
import {
  FUN_V2_PACK_SEED_ROWS,
  FUN_V2_QUESTION_SEED_ROWS,
  BADGE_SEED_ROWS,
} from './data/fun-quiz-v2-seed';

/**
 * 测试小程序题库种子（v1.4 / T-37 / T-70）。
 * - 量表：21 个全部入库，按 code 幂等；已存在则补齐版权闸门与引导三段字段（不覆盖运营侧修改的题目）。
 * - 图片题：3 个趣味合辑 + 52 道图片题全集（quiz_id=IMAGE_ALL），图片路径先为本地相对路径，上线时由运营传 COS 替换。
 * - 版权：launch_status != 'ready' 的量表标记为不可上线，服务端按此闸门过滤，不下发给前端。
 *
 * 用法：pnpm --filter @seeksoul/server seed（由 run-seed 调用）
 */
export async function seedMiniappQuiz(dataSource: DataSource): Promise<void> {
  const scales = dataSource.getRepository(BizScale);
  const questions = dataSource.getRepository(BizScaleQuestion);
  const quizzes = dataSource.getRepository(BizQuiz);
  const quizQuestions = dataSource.getRepository(BizQuizQuestion);
  const badges = dataSource.getRepository(BizBadgeDef);

  // ---------- 量表（21 个，按 code 幂等）----------
  for (const row of SCALE_SEED_ROWS) {
    let scale = await scales.findOne({ where: { code: row.code } });
    if (!scale) {
      scale = scales.create({
        scaleId: generateId(IdPrefix.scale),
        code: row.code,
        name: row.name,
        category: canonicalQuizCategory(row.category),
        description: row.description,
        questionCount: row.questionCount,
        durationMin: row.durationMin,
        scoringRule: row.scoringRule as BizScale['scoringRule'],
        priceCent: 0,
        isPaid: false,
        status: row.launchStatus === 'ready' ? 'published' : 'draft',
        sort: 100,
        commercialUse: row.commercialUse,
        launchStatus: row.launchStatus,
        copyright: row.copyright,
        source: row.source,
        timeframe: row.timeframe,
        guideIntro: row.guideIntro,
        guideTheory: row.guideTheory,
        guideNotice: row.guideNotice,
      });
      scale = await scales.save(scale);
    } else {
      // 已存在（如旧 seed 的 PHQ9/GAD7）：补齐新字段，不动已有题目与运营修改。
      // 注意：迁移给这些列填了默认值（非空），故用"值等于迁移默认值"判断是否需要用 v2 授权数据覆盖。
      // 运营若手动改成其它值则不会被覆盖。
      const patch: Partial<BizScale> = {};
      const canonical = canonicalQuizCategory(row.category);
      if (scale.category !== canonical) patch.category = canonical;
      if (!scale.commercialUse || scale.commercialUse === 'pending_verification') patch.commercialUse = row.commercialUse;
      if (!scale.launchStatus || scale.launchStatus === 'blocked_pending_verification') patch.launchStatus = row.launchStatus;
      if (!scale.copyright) patch.copyright = row.copyright;
      if (!scale.source) patch.source = row.source;
      if (!scale.timeframe) patch.timeframe = row.timeframe;
      if (!scale.guideIntro) patch.guideIntro = row.guideIntro;
      if (!scale.guideTheory) patch.guideTheory = row.guideTheory;
      if (!scale.guideNotice) patch.guideNotice = row.guideNotice;
      if (Object.keys(patch).length > 0) {
        await scales.update({ id: scale.id }, patch);
      }
    }

    // 补齐题目：仅当该量表题目数为 0 时写入（避免覆盖旧 seed 或运营修改）
    const existingCount = await questions.count({ where: { scaleId: scale.scaleId } });
    if (existingCount === 0) {
      const optionValues = (row.options ?? []) as { label: string; score: number }[];
      const rows = row.questions.map(
        (q: { no: number; text: string; reverse: boolean; dimension?: string }, index: number) =>
          questions.create({
            questionId: generateId(IdPrefix.question),
            scaleId: scale.scaleId,
            seq: q.no ?? index + 1,
            title: q.text,
            type: 'single',
            options: optionValues.map((o) => ({
              label: o.label,
              value: String(o.score),
              score: o.score,
            })),
            // v2：量表子维度（PSS10/CESD/DASS21 等）；单维量表为 null。
            dimension: q.dimension ?? null,
            reverse: q.reverse ?? false,
            required: true,
          }),
      );
      await questions.save(rows);
    }
  }

  // ---------- 趣味图片合辑（3 个，统一 category=brain）----------
  for (const pack of QUIZ_PACK_SEED_ROWS) {
    const existing = await quizzes.findOne({
      where: { tenantId: 'platform', quizId: pack.quizId },
    });
    const payload = {
      name: pack.name,
      category: QUIZ_CATEGORY.brain,
      kind: 'fun_image' as const,
      questionCount: pack.questionCount,
      estimatedMinutes: pack.estimatedMinutes,
      status: 'online' as const,
      scoringRule: ((pack as unknown as { scoring?: Record<string, unknown> }).scoring ?? null) as Record<string, unknown> | null,
    };
    if (existing) {
      // TypeORM DeepPartial 对 json 列推断为函数类型，此处为已知类型缺陷，断言后写入
      await quizzes.update({ id: existing.id }, payload as Parameters<typeof quizzes.update>[1]);
      continue;
    }
    await quizzes.save(quizzes.create({ tenantId: 'platform', quizId: pack.quizId, sort: 10, ...payload }));
  }

  // ---------- 趣味文字题（5 类，category 统一编码）----------
  for (const pack of FUN_TEXT_PACK_SEED_ROWS) {
    const existing = await quizzes.findOne({
      where: { tenantId: 'platform', quizId: pack.quizId },
    });
    const payload = {
      name: pack.name,
      category: pack.category,
      kind: 'fun_text' as const,
      questionCount: pack.questionCount,
      estimatedMinutes: pack.estimatedMinutes,
      status: 'online' as const,
      scoringRule: pack.scoringRule as unknown as Record<string, unknown>,
    };
    if (existing) {
      await quizzes.update({ id: existing.id }, payload as Parameters<typeof quizzes.update>[1]);
      continue;
    }
    await quizzes.save(quizzes.create({ tenantId: 'platform', quizId: pack.quizId, sort: 20, ...payload }));
  }

  for (const q of FUN_TEXT_QUESTION_SEED_ROWS) {
    const existing = await quizQuestions.findOne({
      where: { tenantId: 'platform', quizId: q.quizId, no: q.no },
    });
    const payload = {
      type: 'scenario' as const,
      text: q.text,
      options: q.options,
      dimension: null,
      reverse: false,
    };
    if (existing) {
      await quizQuestions.update({ id: existing.id }, payload);
      continue;
    }
    await quizQuestions.save(
      quizQuestions.create({ tenantId: 'platform', quizId: q.quizId, no: q.no, ...payload }),
    );
  }

  // ---------- 趣味玩法 v1.0：考前体质 / 职场动物 / 备考状态维度题 ----------
  for (const pack of FUN_V2_PACK_SEED_ROWS) {
    const existing = await quizzes.findOne({
      where: { tenantId: 'platform', quizId: pack.quizId },
    });
    const payload = {
      name: pack.name,
      category: canonicalQuizCategory(pack.category),
      kind: 'fun_text' as const,
      questionCount: pack.questionCount,
      estimatedMinutes: pack.estimatedMinutes,
      status: 'online' as const,
      scoringRule: pack.scoringRule as Record<string, unknown>,
    };
    if (existing) {
      await quizzes.update({ id: existing.id }, payload as Parameters<typeof quizzes.update>[1]);
      continue;
    }
    await quizzes.save(quizzes.create({ tenantId: 'platform', quizId: pack.quizId, sort: 30, ...payload }));
  }

  for (const q of FUN_V2_QUESTION_SEED_ROWS) {
    const existing = await quizQuestions.findOne({
      where: { tenantId: 'platform', quizId: q.quizId, no: q.no },
    });
    const payload = {
      type: q.type,
      text: q.text,
      options: q.options,
      dimension: q.dimension ?? null,
      reverse: q.reverse ?? false,
    };
    if (existing) {
      await quizQuestions.update({ id: existing.id }, payload);
      continue;
    }
    await quizQuestions.save(
      quizQuestions.create({ tenantId: 'platform', quizId: q.quizId, no: q.no, ...payload }),
    );
  }

  // ---------- 图片题全集（52 题，quiz_id = IMAGE_ALL）----------
  const imageAllCount = await quizQuestions.count({
    where: { tenantId: 'platform', quizId: 'IMAGE_ALL' },
  });
  if (imageAllCount === 0) {
    const rows = IMAGE_QUESTION_SEED_ROWS.map((q) =>
      quizQuestions.create({
        tenantId: 'platform',
        quizId: 'IMAGE_ALL',
        no: q.no,
        type: 'image',
        stemImage: q.stemImage,
        optionImages: q.optionImages as unknown as string[],
        correct: q.correct,
        dimension: q.dimension,
        explanation: q.explanation,
      }),
    );
    await quizQuestions.save(rows);
  }

  // ---------- 勋章定义（v1.0，只作参与纪念，无等级/排名）----------
  for (let i = 0; i < BADGE_SEED_ROWS.length; i += 1) {
    const b = BADGE_SEED_ROWS[i];
    const existing = await badges.findOne({ where: { badgeKey: b.badgeKey } });
    const payload = {
      name: b.name,
      emoji: b.emoji,
      category: b.category,
      eventType: b.eventType,
      needCount: b.needCount,
      description: b.description,
      sort: i,
    };
    if (existing) {
      await badges.update({ id: existing.id }, payload);
      continue;
    }
    await badges.save(badges.create({ tenantId: 'platform', badgeKey: b.badgeKey, ...payload }));
  }

  console.log(
    `  题库种子：量表 ${SCALE_SEED_ROWS.length} 个、图片合辑 ${QUIZ_PACK_SEED_ROWS.length} 个、图片题 ${IMAGE_QUESTION_SEED_ROWS.length} 道、趣味文字题 ${FUN_TEXT_PACK_SEED_ROWS.length} 套/${FUN_TEXT_QUESTION_SEED_ROWS.length} 道、趣味玩法v1 ${FUN_V2_PACK_SEED_ROWS.length} 套/${FUN_V2_QUESTION_SEED_ROWS.length} 道、勋章 ${BADGE_SEED_ROWS.length} 枚（版权闸门按 launch_status 生效）`,
  );
}
