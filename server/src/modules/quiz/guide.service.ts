import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code';
import { BizScale } from '../../database/entities/business-assessment.entities';

/** 引导页三段（介绍/理论/须知），对齐模板 01/02/03 结构 */
interface GuideSection {
  title?: string;
  paragraphs?: string[];
  [key: string]: unknown;
}

@Injectable()
export class GuideService {
  constructor(
    @InjectRepository(BizScale)
    private readonly scales: Repository<BizScale>,
  ) {}

  /**
   * 量表引导页内容下发（T-67/T-68）：三段式文案由服务端下发，前端不写死。
   * 版权闸门：未授权/未上线量表不下发（T-70）。
   */
  async get(scaleIdOrCode: string) {
    const scale = await this.scales
      .createQueryBuilder('s')
      .where('s.code = :id OR s.scale_id = :id', { id: scaleIdOrCode })
      .getOne();
    if (!scale) throw new BusinessException(ErrorCode.SCALE_NOT_FOUND, '量表不存在', 404);

    const ready =
      scale.launchStatus === 'ready' &&
      ['allowed', 'allowed_with_attribution', 'allowed_with_caution'].includes(scale.commercialUse);
    if (!ready) {
      throw new BusinessException(ErrorCode.SCALE_NOT_LAUNCHED, '该量表暂不可查看（版权或上线状态限制）', 403);
    }

    const scoring = (scale.scoringRule ?? {}) as { bands?: { label: string; suggestion?: string }[] };
    return {
      scaleId: scale.scaleId,
      code: scale.code,
      name: scale.name,
      description: scale.description,
      questionCount: scale.questionCount,
      durationMin: scale.durationMin,
      timeframe: scale.timeframe,
      source: scale.source,
      copyright: scale.copyright,
      commercialUse: scale.commercialUse,
      // 三段式：01 测评介绍 / 02 测评理论 / 03 测评须知
      sections: [
        { no: 1, key: 'intro', ...(scale.guideIntro as GuideSection ?? {}) },
        { no: 2, key: 'theory', ...(scale.guideTheory as GuideSection ?? {}) },
        { no: 3, key: 'notice', ...(scale.guideNotice as GuideSection ?? {}) },
      ],
      bands: (scoring.bands ?? []).map((b) => ({ label: b.label })),
      // 合规边界：筛查工具不作诊断（T-70）
      disclaimer: '本测评为自我觉察与筛查工具，不作医学诊断，结果需结合专业访谈综合判断。',
      freeToAnswer: true,
      unlockRequired: false,
    };
  }
}
