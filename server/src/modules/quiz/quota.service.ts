import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { BizQuota, BizQuizResult } from '../../database/entities/miniapp-quiz.entities';
import { RewardQuotaDto } from './quiz.dto';

/** ISO 周键，如 2026-W48（周一为周首，跨年按 ISO 规则） */
export function isoWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

const DEFAULT_TOTAL = 3;
const DAILY_REWARD_CAP = 2;

@Injectable()
export class QuotaService {
  constructor(
    @InjectRepository(BizQuota)
    private readonly quotas: Repository<BizQuota>,
    @InjectRepository(BizQuizResult)
    private readonly results: Repository<BizQuizResult>,
    private readonly dataSource: DataSource,
  ) {}

  private userKey(principal: AuthPrincipal, deviceId?: string): string {
    return principal.sub ? `u:${principal.sub}` : `d:${deviceId ?? 'anon'}`;
  }

  /** 查询本周额度（服务端权威，前端只读展示 T-54） */
  async get(principal: AuthPrincipal, deviceId?: string) {
    const weekKey = isoWeekKey();
    const key = this.userKey(principal, deviceId);
    let row = await this.quotas.findOne({ where: { tenantId: principal.tid || 'platform', userKey: key, weekKey } });
    if (!row) {
      row = await this.quotas.save(
        this.quotas.create({
          tenantId: principal.tid || 'platform',
          userKey: key,
          weekKey,
          total: DEFAULT_TOTAL,
          used: 0,
          rewardUsed: 0,
        }),
      );
    }
    const earned = row.rewardUsed * 1;
    const total = row.total + earned;
    return {
      total,
      used: row.used,
      remain: Math.max(0, total - row.used),
      weekKey,
      rewardUsed: row.rewardUsed,
      dailyRewardCap: DAILY_REWARD_CAP,
    };
  }

  /**
   * 用额度解锁报告（T-50）：事务 + 行锁保证并发不超额；同报告重复解锁直接返回成功不重复扣。
   */
  async unlock(reportId: string, principal: AuthPrincipal) {
    const result = await this.results.findOne({ where: { reportId } });
    if (!result) throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    if (result.userId && result.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权解锁该报告', 403);
    }
    // 幂等：已解锁（额度/支付）直接返回
    if (result.unlockStatus !== 'basic') {
      return { unlocked: true, remain: (await this.get(principal)).remain, idempotent: true };
    }
    // 高风险报告不进入解锁链路（G-23/T-53）
    if (result.riskLevel === 'high') {
      throw new BusinessException(ErrorCode.FORBIDDEN, '该结果不适用付费或额度解锁', 403);
    }

    const weekKey = isoWeekKey();
    const key = result.userId ? `u:${result.userId}` : this.userKey(principal);
    const tenantId = result.tenantId || principal.tid || 'platform';

    return this.dataSource.transaction(async (manager) => {
      const quotaRepo = manager.getRepository(BizQuota);
      const resultRepo = manager.getRepository(BizQuizResult);

      // 行锁：确保同用户并发解锁串行化
      let quota = await quotaRepo.findOne({
        where: { tenantId, userKey: key, weekKey },
        lock: { mode: 'pessimistic_write' },
      });
      if (!quota) {
        quota = quotaRepo.create({ tenantId, userKey: key, weekKey, total: DEFAULT_TOTAL, used: 0, rewardUsed: 0 });
        await quotaRepo.save(quota);
      }
      const total = quota.total + quota.rewardUsed;
      if (quota.used >= total) {
        throw new BusinessException(ErrorCode.QUOTA_EXHAUSTED, '本周免费额度已用完', 400, {
          weekKey,
        });
      }
      quota.used += 1;
      await quotaRepo.save(quota);

      // 再查一次 result，避免并发下重复扣（首次检查后可能被其他事务解锁）
      const fresh = await resultRepo.findOne({ where: { reportId } });
      if (fresh && fresh.unlockStatus !== 'basic') {
        // 已由并发事务解锁：回滚本次扣减（抛异常触发事务回滚）
        throw new BusinessException(ErrorCode.BUSINESS_ERROR, '报告已被解锁', 409);
      }
      if (fresh) {
        fresh.unlockStatus = 'quota';
        await resultRepo.save(fresh);
      }
      return {
        unlocked: true,
        remain: Math.max(0, total - quota.used),
        weekKey,
        idempotent: false,
      };
    });
  }

  /** 看视频/分享补额度（T-51）：服务端校验凭证，每日上限 2（此处按周累计上限实现 MVP） */
  async reward(dto: RewardQuotaDto, principal: AuthPrincipal) {
    const weekKey = isoWeekKey();
    const key = this.userKey(principal);
    const tenantId = principal.tid || 'platform';
    // MVP 凭证校验：非空且带合法前缀占位；生产应对接微信广告/分享回调验签
    if (!/^(ad|share)_[a-z0-9]{6,}$/i.test(dto.receipt)) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '奖励凭证无效', 400);
    }
    const row = await this.quotas.findOne({ where: { tenantId, userKey: key, weekKey } });
    if (!row) throw new BusinessException(ErrorCode.BUSINESS_ERROR, '请先获取额度信息', 400);
    if (row.rewardUsed >= DEFAULT_TOTAL * DAILY_REWARD_CAP) {
      throw new BusinessException(ErrorCode.QUOTA_EXHAUSTED, '本周奖励次数已达上限', 400);
    }
    row.rewardUsed += 1;
    await this.quotas.save(row);
    return {
      rewardUsed: row.rewardUsed,
      remain: Math.max(0, row.total + row.rewardUsed - row.used),
      weekKey,
    };
  }
}
