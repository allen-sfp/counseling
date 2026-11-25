import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CryptoService } from '../../common/security/crypto.service';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizSettlement, BizWithdrawal } from '../../database/entities/business-order.entities';
import { AuditService } from '../audit/audit.service';
import { OrderService, PLATFORM_FEE_RATE } from '../order/order.service';
import { NotificationService } from '../shared/notification.service';
import {
  CreateWithdrawalDto,
  ListSettlementsQueryDto,
  ListWithdrawalsQueryDto,
  ReconcileExportQueryDto,
  WithdrawalReviewDto,
} from './settlement.dto';

/** 提现门槛：100 元 */
export const WITHDRAW_THRESHOLD_CENT = 10000;

export interface SettlementSummary {
  grossAmountCent: number;
  platformFeeCent: number;
  counselorAmountCent: number;
  confirmedAmountCent: number;
  paidAmountCent: number;
  pendingWithdrawalCent: number;
  availableCent: number;
}

/**
 * 分账结算与提现（G5/Z5）：
 * - 按账期归集已履约订单，平台抽成 20% 生成结算单；
 * - 结算单确认后进入可提现余额，满 100 元可申请提现；
 * - 提现审批通过后打款，账户信息加密存储。
 */
@Injectable()
export class SettlementService {
  private readonly logger = new Logger(SettlementService.name);

  constructor(
    @InjectRepository(BizSettlement) private readonly settlements: Repository<BizSettlement>,
    @InjectRepository(BizWithdrawal) private readonly withdrawals: Repository<BizWithdrawal>,
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    private readonly orderService: OrderService,
    private readonly notifications: NotificationService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  /** 生成账期结算单：同咨询师同账期幂等 */
  async generate(
    periodStart: string,
    periodEnd: string,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<{ created: number; skipped: number; totalCounselorAmountCent: number }> {
    const start = new Date(`${periodStart} 00:00:00`);
    const end = new Date(`${periodEnd} 23:59:59`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '账期区间不合法', 400);
    }
    const orders = await this.orderService.fulfilledBetween(start, end);
    const grouped = new Map<string, { tenantId: string; gross: number; count: number }>();
    for (const order of orders) {
      if (!order.counselorId) {
        continue;
      }
      const current = grouped.get(order.counselorId) ?? { tenantId: order.tenantId, gross: 0, count: 0 };
      current.gross += order.payAmountCent;
      current.count += 1;
      grouped.set(order.counselorId, current);
    }
    let created = 0;
    let skipped = 0;
    let totalCounselorAmountCent = 0;
    for (const [counselorId, item] of grouped) {
      const exists = await this.settlements.findOne({ where: { counselorId, periodStart: start } });
      if (exists) {
        skipped += 1;
        continue;
      }
      const platformFeeCent = Math.round(item.gross * PLATFORM_FEE_RATE);
      const counselorAmountCent = item.gross - platformFeeCent;
      totalCounselorAmountCent += counselorAmountCent;
      await this.settlements.save(
        this.settlements.create({
          settlementId: generateId(IdPrefix.settlement),
          settlementNo: this.nextNo('ST'),
          tenantId: item.tenantId,
          counselorId,
          periodStart: start,
          periodEnd: end,
          orderCount: item.count,
          grossAmountCent: item.gross,
          platformFeeCent,
          counselorAmountCent,
          status: 'pending',
        }),
      );
      created += 1;
      const counselor = await this.counselors.findOne({ where: { counselorId } });
      if (counselor) {
        await this.notifications.push({
          userId: counselor.userId,
          tenantId: item.tenantId,
          type: 'settlement_generated',
          title: '新结算单已生成',
          content: `账期 ${periodStart} ~ ${periodEnd} 结算金额 ${(counselorAmountCent / 100).toFixed(2)} 元，待平台确认`,
          refType: 'settlement',
          refId: counselorId,
        });
      }
    }
    await this.audit.record({
      actor: operator.sub,
      action: 'settlement.generated',
      result: 'success',
      tenantId: operator.tid,
      target: `${periodStart}~${periodEnd}`,
      after: { created, skipped, totalCounselorAmountCent },
      ...meta,
    });
    return { created, skipped, totalCounselorAmountCent };
  }

  async adminList(query: ListSettlementsQueryDto): Promise<PageResult<BizSettlement>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.settlements.createQueryBuilder('s');
    if (query.status) {
      qb.andWhere('s.status = :status', { status: query.status });
    }
    if (query.counselorId) {
      qb.andWhere('s.counselorId = :counselorId', { counselorId: query.counselorId });
    }
    const [items, total] = await qb
      .orderBy('s.periodStart', 'DESC')
      .addOrderBy('s.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async confirm(settlementId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<BizSettlement> {
    const settlement = await this.requireSettlement(settlementId);
    if (settlement.status !== 'pending') {
      throw new BusinessException(ErrorCode.SETTLEMENT_NOT_FOUND, '仅待确认结算单可确认', 409);
    }
    settlement.status = 'confirmed';
    settlement.confirmedAt = new Date();
    await this.settlements.save(settlement);
    await this.notifyCounselor(settlement, 'settlement_confirmed', '结算单已确认', '结算金额已进入可提现余额');
    await this.audit.record({
      actor: operator.sub,
      action: 'settlement.confirmed',
      result: 'success',
      tenantId: operator.tid,
      target: settlementId,
      after: { counselorAmountCent: settlement.counselorAmountCent },
      ...meta,
    });
    return settlement;
  }

  async markPaid(settlementId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<BizSettlement> {
    const settlement = await this.requireSettlement(settlementId);
    if (settlement.status !== 'confirmed') {
      throw new BusinessException(ErrorCode.SETTLEMENT_NOT_FOUND, '仅已确认结算单可标记打款', 409);
    }
    settlement.status = 'paid';
    settlement.paidAt = new Date();
    await this.settlements.save(settlement);
    await this.notifyCounselor(settlement, 'settlement_paid', '结算已打款', '结算金额已打款至你的账户');
    await this.audit.record({
      actor: operator.sub,
      action: 'settlement.paid',
      result: 'success',
      tenantId: operator.tid,
      target: settlementId,
      after: { status: 'paid' },
      ...meta,
    });
    return settlement;
  }

  // ---------------- 咨询师端（Z5） ----------------

  async counselorSettlements(principal: AuthPrincipal): Promise<{ items: BizSettlement[]; summary: SettlementSummary }> {
    const counselor = await this.requireCounselor(principal);
    const items = await this.settlements.find({
      where: { counselorId: counselor.counselorId },
      order: { periodStart: 'DESC' },
      take: 100,
    });
    const withdrawals = await this.withdrawals.find({
      where: { counselorId: counselor.counselorId },
    });
    const summary: SettlementSummary = {
      grossAmountCent: 0,
      platformFeeCent: 0,
      counselorAmountCent: 0,
      confirmedAmountCent: 0,
      paidAmountCent: 0,
      pendingWithdrawalCent: 0,
      availableCent: 0,
    };
    for (const item of items) {
      summary.grossAmountCent += item.grossAmountCent;
      summary.platformFeeCent += item.platformFeeCent;
      summary.counselorAmountCent += item.counselorAmountCent;
      if (item.status === 'confirmed') {
        summary.confirmedAmountCent += item.counselorAmountCent;
      }
      if (item.status === 'paid') {
        summary.paidAmountCent += item.counselorAmountCent;
      }
    }
    let withdrawnCent = 0;
    for (const withdrawal of withdrawals) {
      if (withdrawal.status === 'pending' || withdrawal.status === 'approved') {
        summary.pendingWithdrawalCent += withdrawal.amountCent;
      }
      if (withdrawal.status === 'paid') {
        withdrawnCent += withdrawal.amountCent;
      }
    }
    summary.paidAmountCent -= withdrawnCent;
    summary.availableCent = summary.confirmedAmountCent + summary.paidAmountCent - summary.pendingWithdrawalCent;
    return { items, summary };
  }

  async myWithdrawals(principal: AuthPrincipal): Promise<BizWithdrawal[]> {
    const counselor = await this.requireCounselor(principal);
    return this.withdrawals.find({
      where: { counselorId: counselor.counselorId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async createWithdrawal(dto: CreateWithdrawalDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizWithdrawal> {
    const counselor = await this.requireCounselor(principal);
    const { summary } = await this.counselorSettlements(principal);
    if (dto.amountCent < WITHDRAW_THRESHOLD_CENT) {
      throw new BusinessException(ErrorCode.WITHDRAWAL_BELOW_THRESHOLD, '提现金额不得低于 100 元', 409);
    }
    if (dto.amountCent > summary.availableCent) {
      throw new BusinessException(ErrorCode.BALANCE_INSUFFICIENT, '可提现余额不足', 409, {
        availableCent: summary.availableCent,
      });
    }
    const withdrawal = await this.withdrawals.save(
      this.withdrawals.create({
        withdrawalId: generateId(IdPrefix.withdrawal),
        withdrawalNo: this.nextNo('WD'),
        tenantId: counselor.tenantId,
        counselorId: counselor.counselorId,
        amountCent: dto.amountCent,
        feeCent: 0,
        status: 'pending',
        bankAccountEnc: this.crypto.encrypt(dto.bankAccount),
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'withdrawal.applied',
      result: 'success',
      tenantId: counselor.tenantId,
      target: withdrawal.withdrawalId,
      after: { amountCent: dto.amountCent },
      ...meta,
    });
    return withdrawal;
  }

  // ---------------- 运营端提现审批（G5） ----------------

  async adminWithdrawals(query: ListWithdrawalsQueryDto): Promise<PageResult<BizWithdrawal>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.withdrawals.createQueryBuilder('w');
    if (query.status) {
      qb.andWhere('w.status = :status', { status: query.status });
    }
    if (query.counselorId) {
      qb.andWhere('w.counselorId = :counselorId', { counselorId: query.counselorId });
    }
    const [items, total] = await qb
      .orderBy('w.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async reviewWithdrawal(
    withdrawalId: string,
    action: 'approve' | 'reject',
    dto: WithdrawalReviewDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizWithdrawal> {
    const withdrawal = await this.withdrawals.findOne({ where: { withdrawalId } });
    if (!withdrawal) {
      throw new BusinessException(ErrorCode.WITHDRAWAL_NOT_FOUND, '提现申请不存在', 404);
    }
    if (withdrawal.status !== 'pending') {
      throw new BusinessException(ErrorCode.WITHDRAWAL_NOT_FOUND, '该提现已处理', 409);
    }
    withdrawal.status = action === 'approve' ? 'approved' : 'rejected';
    withdrawal.reviewerId = operator.sub;
    withdrawal.reviewedAt = new Date();
    withdrawal.remark = dto.remark ?? null;
    await this.withdrawals.save(withdrawal);
    await this.notifyWithdrawal(withdrawal, action);
    await this.audit.record({
      actor: operator.sub,
      action: `withdrawal.${action}`,
      result: 'success',
      tenantId: operator.tid,
      target: withdrawalId,
      after: { status: withdrawal.status },
      ...meta,
    });
    return withdrawal;
  }

  async markWithdrawalPaid(
    withdrawalId: string,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizWithdrawal> {
    const withdrawal = await this.withdrawals.findOne({ where: { withdrawalId } });
    if (!withdrawal) {
      throw new BusinessException(ErrorCode.WITHDRAWAL_NOT_FOUND, '提现申请不存在', 404);
    }
    if (withdrawal.status !== 'approved') {
      throw new BusinessException(ErrorCode.WITHDRAWAL_NOT_FOUND, '仅已通过的提现可标记打款', 409);
    }
    withdrawal.status = 'paid';
    withdrawal.paidAt = new Date();
    await this.withdrawals.save(withdrawal);
    await this.notifyWithdrawal(withdrawal, 'paid');
    await this.audit.record({
      actor: operator.sub,
      action: 'withdrawal.paid',
      result: 'success',
      tenantId: operator.tid,
      target: withdrawalId,
      after: { status: 'paid' },
      ...meta,
    });
    return withdrawal;
  }

  /** 对账导出（G5）：结算单 + 提现 CSV */
  async reconcileExport(query: ReconcileExportQueryDto): Promise<{ fileName: string; content: string }> {
    const range =
      query.startDate && query.endDate
        ? Between(new Date(`${query.startDate} 00:00:00`), new Date(`${query.endDate} 23:59:59`))
        : undefined;
    const rows = await this.settlements.find({
      where: range ? { periodStart: range } : {},
      order: { periodStart: 'DESC' },
      take: 5000,
    });
    const header = '结算单号,咨询师,账期开始,账期结束,订单数,流水(元),平台抽成(元),咨询师应得(元),状态,确认时间,打款时间';
    const lines = rows.map((row) =>
      [
        row.settlementNo,
        row.counselorId,
        row.periodStart.toISOString().slice(0, 10),
        row.periodEnd.toISOString().slice(0, 10),
        row.orderCount,
        (row.grossAmountCent / 100).toFixed(2),
        (row.platformFeeCent / 100).toFixed(2),
        (row.counselorAmountCent / 100).toFixed(2),
        row.status,
        row.confirmedAt?.toISOString() ?? '',
        row.paidAt?.toISOString() ?? '',
      ].join(','),
    );
    return { fileName: `settlement_${Date.now()}.csv`, content: [header, ...lines].join('\n') };
  }

  // ---------------- 内部 ----------------

  private async requireSettlement(settlementId: string): Promise<BizSettlement> {
    const settlement = await this.settlements.findOne({ where: { settlementId } });
    if (!settlement) {
      throw new BusinessException(ErrorCode.SETTLEMENT_NOT_FOUND, '结算单不存在', 404);
    }
    return settlement;
  }

  private async requireCounselor(principal: AuthPrincipal): Promise<BizCounselor> {
    const counselor = await this.counselors.findOne({ where: { userId: principal.sub } });
    if (!counselor) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '咨询师档案不存在', 404);
    }
    return counselor;
  }

  private async notifyCounselor(
    settlement: BizSettlement,
    type: string,
    title: string,
    content: string,
  ): Promise<void> {
    const counselor = await this.counselors.findOne({ where: { counselorId: settlement.counselorId } });
    if (!counselor) {
      return;
    }
    await this.notifications.push({
      userId: counselor.userId,
      tenantId: settlement.tenantId,
      type,
      title,
      content: `${content}：${(settlement.counselorAmountCent / 100).toFixed(2)} 元`,
      refType: 'settlement',
      refId: settlement.settlementId,
    });
  }

  private async notifyWithdrawal(withdrawal: BizWithdrawal, action: 'approve' | 'reject' | 'paid'): Promise<void> {
    const counselor = await this.counselors.findOne({ where: { counselorId: withdrawal.counselorId } });
    if (!counselor) {
      return;
    }
    const text =
      action === 'approve'
        ? '提现申请已通过，平台将安排打款'
        : action === 'reject'
          ? `提现申请被驳回${withdrawal.remark ? `：${withdrawal.remark}` : ''}`
          : '提现已打款到账';
    await this.notifications.push({
      userId: counselor.userId,
      tenantId: withdrawal.tenantId,
      type: `withdrawal_${action}`,
      title: '提现进度更新',
      content: `${text}（${(withdrawal.amountCent / 100).toFixed(2)} 元）`,
      refType: 'withdrawal',
      refId: withdrawal.withdrawalId,
    });
  }

  private nextNo(prefix: string): string {
    const now = new Date();
    const pad = (value: number, size = 2) => String(value).padStart(size, '0');
    return `${prefix}${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(
      now.getHours(),
    )}${pad(now.getMinutes())}${pad(now.getSeconds())}${pad(Math.floor(Math.random() * 9000) + 1000, 4)}`;
  }
}
