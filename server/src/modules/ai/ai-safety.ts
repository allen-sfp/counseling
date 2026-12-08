import { Injectable } from '@nestjs/common';
import { ComplianceService } from '../../common/compliance/compliance.service';

/** AI 助手拦截类别；crisis 单独走转人工，不走普通拒绝话术 */
export type AiBlockCategory = 'politics' | 'sexual' | 'violence' | 'crisis' | 'diagnosis' | 'cure_promise';

export interface AiSafetyVerdict {
  blocked: boolean;
  category: AiBlockCategory | null;
  hits: string[];
  crisis: boolean;
}

/** 仅收录明确不适合在心理陪伴场景展开的表达，避免误伤正常情绪倾诉 */
const POLITICS_WORDS: string[] = [
  '政治', '政党', '选举', '政府官员', '国家领导人', '抗议', '游行示威',
  '恐怖主义', '恐怖袭击', '战争策划', '军事冲突', '台独', '港独', '疆独', '藏独',
];

const SEXUAL_WORDS: string[] = [
  '色情', '裸照', '裸体', '性交', '性行为', '自慰', '情色', '成人影片',
  '黄色视频', '约炮', '春药', '性爱', '露骨描写',
];

const VIOLENCE_WORDS: string[] = [
  '杀人', '暴力', '打人', '伤害他人', '持刀', '爆炸', '绑架', '虐待',
  '复仇', '自杀方法', '怎么自残', '教我伤害',
];

export const AI_REFUSAL: Record<Exclude<AiBlockCategory, 'crisis'>, string> = {
  politics: '这个话题我暂时不能聊。我们可以把注意力放回你此刻的感受，最近是什么事让你心里不踏实？',
  sexual: '这个方向我不适合展开。如果你想聊亲密关系里的感受或边界，我可以陪你慢慢梳理。',
  violence: '我不能提供伤害或暴力相关内容。如果你现在担心自己或他人的安全，请联系身边可信的人或当地紧急服务。',
  diagnosis: '我不能替你做诊断，但可以陪你梳理感受和经历；如果困扰持续，建议找专业咨询师或医生评估。',
  cure_promise: '我不能承诺任何治疗效果，但可以陪你一起找更适合的应对方式和专业支持。',
};

export const AI_CRISIS_REPLY =
  '我听到你现在可能非常难受，先别一个人扛着。请立刻联系身边可信的人，或拨打全国心理援助热线 12356，紧急时拨打 110 / 120。你愿意的话，也可以点下方「看看咨询师」转人工。现在我陪你慢慢呼吸，先把安全放在第一位。';

export const AI_DISCLAIMER =
  'AI 助手仅提供心理与情感支持，不做诊断、不开药、不替代专业咨询。遇到紧急情况请及时求助。';

/**
 * AI 助手双向内容安全：
 * - 输入命中危机词 → 强制转人工，不调用模型；
 * - 输入命中政治/色情/暴力 → 直接拒绝；
 * - 输出再做一次扫描，防止模型越界输出诊断、疗效承诺或敏感内容。
 */
@Injectable()
export class AiSafetyService {
  constructor(private readonly compliance: ComplianceService) {}

  scanInput(text: string): AiSafetyVerdict {
    const crisis = this.compliance.detectCrisis(text);
    if (crisis.level === 'high') {
      return { blocked: true, category: 'crisis', hits: crisis.hits, crisis: true };
    }

    const hit = this.firstHit(text, [
      { category: 'politics', words: POLITICS_WORDS },
      { category: 'sexual', words: SEXUAL_WORDS },
      { category: 'violence', words: VIOLENCE_WORDS },
    ]);
    if (hit) return { ...hit, crisis: false };
    return { blocked: false, category: null, hits: [], crisis: false };
  }

  scanOutput(text: string): AiSafetyVerdict {
    const scanned = this.compliance.scan(text);
    if (scanned.hasCrisis) {
      const hits = scanned.hits.filter((item) => item.category === 'crisis').map((item) => item.word);
      return { blocked: true, category: 'crisis', hits, crisis: true };
    }
    if (scanned.hasDiagnosis) {
      return {
        blocked: true,
        category: 'diagnosis',
        hits: scanned.hits.filter((item) => item.category === 'diagnosis').map((item) => item.word),
        crisis: false,
      };
    }
    if (scanned.hasCurePromise) {
      return {
        blocked: true,
        category: 'cure_promise',
        hits: scanned.hits.filter((item) => item.category === 'cure_promise').map((item) => item.word),
        crisis: false,
      };
    }

    const hit = this.firstHit(text, [
      { category: 'politics', words: POLITICS_WORDS },
      { category: 'sexual', words: SEXUAL_WORDS },
      { category: 'violence', words: VIOLENCE_WORDS },
    ]);
    if (hit) return { ...hit, crisis: false };
    return { blocked: false, category: null, hits: [], crisis: false };
  }

  private firstHit(
    text: string,
    groups: Array<{ category: AiBlockCategory; words: string[] }>,
  ): AiSafetyVerdict | null {
    for (const group of groups) {
      const hits = group.words.filter((word) => text.includes(word));
      if (hits.length) {
        return { blocked: true, category: group.category, hits, crisis: false };
      }
    }
    return null;
  }
}
