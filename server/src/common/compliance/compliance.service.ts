import { Injectable } from '@nestjs/common';
import { ErrorCode } from '../constants/error-code';
import { BusinessException } from '../exceptions/business.exception';
import {
  ComplianceCategory,
  ComplianceHit,
  CURE_PROMISE_WORDS,
  CRISIS_WORDS,
  DIAGNOSIS_WORDS,
} from './compliance-lexicon';

export interface ComplianceScanResult {
  hits: ComplianceHit[];
  hasDiagnosis: boolean;
  hasCurePromise: boolean;
  hasCrisis: boolean;
  /** none=可发布；high=命中危机词需人工干预 */
  riskLevel: 'none' | 'high';
  /** 无诊断词与疗效承诺即可对外发布 */
  safe: boolean;
}

/**
 * 合规检测（G-21/G-22）：内容审核、小红书笔记、营销文案、IM 消息统一入口。
 * 纯内存词库匹配，O(n) 扫描，无外部依赖，保证审核链路可用性。
 */
@Injectable()
export class ComplianceService {
  scan(text: string | null | undefined): ComplianceScanResult {
    const content = text ?? '';
    const hits: ComplianceHit[] = [];

    const collect = (words: string[], category: ComplianceCategory): void => {
      for (const word of words) {
        if (content.includes(word)) {
          hits.push({ word, category });
        }
      }
    };
    collect(DIAGNOSIS_WORDS, 'diagnosis');
    collect(CURE_PROMISE_WORDS, 'cure_promise');
    collect(CRISIS_WORDS, 'crisis');

    const hasDiagnosis = hits.some((item) => item.category === 'diagnosis');
    const hasCurePromise = hits.some((item) => item.category === 'cure_promise');
    const hasCrisis = hits.some((item) => item.category === 'crisis');
    return {
      hits,
      hasDiagnosis,
      hasCurePromise,
      hasCrisis,
      riskLevel: hasCrisis ? 'high' : 'none',
      safe: !hasDiagnosis && !hasCurePromise,
    };
  }

  /** 对外发布内容强校验：命中诊断/疗效承诺直接拒绝 */
  assertContentSafe(text: string | null | undefined, scene = '内容'): ComplianceScanResult {
    const result = this.scan(text);
    if (!result.safe) {
      throw new BusinessException(
        ErrorCode.COMPLIANCE_WORD_HIT,
        `${scene}包含诊断性或疗效承诺表述，请修改后再提交`,
        400,
        { hits: result.hits },
      );
    }
    return result;
  }

  /** 危机信号识别：IM 与测评使用，命中不阻断发送但标记高风险 */
  detectCrisis(text: string | null | undefined): { level: 'none' | 'high'; hits: string[] } {
    const result = this.scan(text);
    return {
      level: result.hasCrisis ? 'high' : 'none',
      hits: result.hits.filter((item) => item.category === 'crisis').map((item) => item.word),
    };
  }
}
