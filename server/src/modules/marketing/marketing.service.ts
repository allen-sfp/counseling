import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ComplianceService } from '../../common/compliance/compliance.service';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { generateId, IdPrefix } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizMarketingConfig } from '../../database/entities/business-content.entities';
import { AuditService } from '../audit/audit.service';
import {
  ApproveMarketingDto,
  CreateMarketingConfigDto,
  ListMarketingConfigsQueryDto,
  RejectMarketingDto,
  UpdateMarketingConfigDto,
} from './marketing.dto';

/**
 * 营销配置独立审批流（P3/P6）：
 * - 创建 → 提交 → 审批（创建人≠审批人）→ 生效 → 下架；
 * - 每次提交/审批均过合规词检测，诊断与疗效承诺文案直接拦截；
 * - 生效窗口由定时任务驱动（approved → active → offline）。
 */
@Injectable()
export class MarketingService {
  constructor(
    @InjectRepository(BizMarketingConfig) private readonly configs: Repository<BizMarketingConfig>,
    private readonly compliance: ComplianceService,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListMarketingConfigsQueryDto): Promise<PageResult<BizMarketingConfig>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.configs.createQueryBuilder('m');
    if (query.status) {
      qb.andWhere('m.status = :status', { status: query.status });
    }
    if (query.type) {
      qb.andWhere('m.type = :type', { type: query.type });
    }
    if (query.keyword) {
      qb.andWhere('m.name LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [items, total] = await qb
      .orderBy('m.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  /** C 端可见的生效中活动 */
  async activeOffers(): Promise<Array<Pick<BizMarketingConfig, 'code' | 'name' | 'type' | 'rules' | 'startAt' | 'endAt'>>> {
    const now = new Date();
    const rows = await this.configs.find({
      where: { status: 'active' },
      order: { createdAt: 'DESC' },
      take: 20,
    });
    return rows
      .filter((row) => (!row.startAt || row.startAt <= now) && (!row.endAt || row.endAt >= now))
      .map((row) => ({
        code: row.code,
        name: row.name,
        type: row.type,
        rules: row.rules,
        startAt: row.startAt,
        endAt: row.endAt,
      }));
  }

  async create(dto: CreateMarketingConfigDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizMarketingConfig> {
    const code = dto.code ?? generateId('mk_', 10);
    const exists = await this.configs.findOne({ where: { code } });
    if (exists) {
      throw new BusinessException(ErrorCode.MARKETING_STATUS_INVALID, '配置编码已存在', 409);
    }
    this.assertCompliant(dto.name, dto.rules);
    const config = await this.configs.save(
      this.configs.create({
        configId: generateId(IdPrefix.marketing),
        code,
        name: dto.name,
        type: dto.type,
        rules: dto.rules,
        status: 'draft',
        createdBy: operator.sub,
        updatedBy: operator.sub,
        startAt: this.parseOptionalDate(dto.startAt, '生效开始时间不合法'),
        endAt: this.parseOptionalDate(dto.endAt, '生效结束时间不合法'),
        version: 1,
      }),
    );
    await this.audit.record({
      actor: operator.sub,
      action: 'marketing.created',
      result: 'success',
      tenantId: operator.tid,
      target: config.configId,
      after: { code, name: dto.name, type: dto.type },
      ...meta,
    });
    return config;
  }

  async update(
    configId: string,
    dto: UpdateMarketingConfigDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizMarketingConfig> {
    const config = await this.require(configId);
    if (config.status !== 'draft' && config.status !== 'rejected') {
      throw new BusinessException(ErrorCode.MARKETING_STATUS_INVALID, '仅草稿或已驳回配置可编辑', 409);
    }
    if (dto.name !== undefined) config.name = dto.name;
    if (dto.type !== undefined) config.type = dto.type;
    if (dto.rules !== undefined) config.rules = dto.rules;
    if (dto.startAt !== undefined) config.startAt = this.parseOptionalDate(dto.startAt, '生效开始时间不合法');
    if (dto.endAt !== undefined) config.endAt = this.parseOptionalDate(dto.endAt, '生效结束时间不合法');
    this.assertCompliant(config.name, config.rules);
    config.updatedBy = operator.sub;
    if (config.status === 'rejected') {
      config.status = 'draft';
    }
    await this.configs.save(config);
    await this.audit.record({
      actor: operator.sub,
      action: 'marketing.updated',
      result: 'success',
      tenantId: operator.tid,
      target: config.configId,
      after: { status: config.status },
      ...meta,
    });
    return config;
  }

  /** 提交审批：合规扫描通过才进入待审批，版本号 +1 */
  async submit(configId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<BizMarketingConfig> {
    const config = await this.require(configId);
    if (config.status !== 'draft' && config.status !== 'rejected') {
      throw new BusinessException(ErrorCode.MARKETING_STATUS_INVALID, '仅草稿或已驳回配置可提交审批', 409);
    }
    this.assertCompliant(config.name, config.rules);
    config.status = 'pending_approval';
    config.submittedAt = new Date();
    config.updatedBy = operator.sub;
    config.version += 1;
    await this.configs.save(config);
    await this.audit.record({
      actor: operator.sub,
      action: 'marketing.submitted',
      result: 'success',
      tenantId: operator.tid,
      target: config.configId,
      after: { version: config.version },
      ...meta,
    });
    return config;
  }

  /** 审批通过：创建人不能审批自己的配置（P6） */
  async approve(
    configId: string,
    dto: ApproveMarketingDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizMarketingConfig> {
    const config = await this.require(configId);
    if (config.status !== 'pending_approval') {
      throw new BusinessException(ErrorCode.MARKETING_STATUS_INVALID, '仅待审批配置可审批', 409);
    }
    if (config.createdBy === operator.sub) {
      await this.audit.record({
        actor: operator.sub,
        action: 'marketing.self_approval_denied',
        result: 'denied',
        tenantId: operator.tid,
        target: config.configId,
        ...meta,
      });
      throw new BusinessException(ErrorCode.MARKETING_SELF_APPROVAL, '创建人不能审批自己提交的营销配置', 403);
    }
    this.assertCompliant(config.name, config.rules);
    const now = new Date();
    if (config.endAt && config.endAt < now) {
      throw new BusinessException(ErrorCode.MARKETING_STATUS_INVALID, '活动结束时间已过，请调整后重新提交', 409);
    }
    config.status = config.startAt && config.startAt > now ? 'approved' : 'active';
    config.reviewedBy = operator.sub;
    config.reviewedAt = now;
    config.reviewRemark = dto.remark ?? null;
    await this.configs.save(config);
    await this.audit.record({
      actor: operator.sub,
      action: 'marketing.approved',
      result: 'success',
      tenantId: operator.tid,
      target: config.configId,
      after: { status: config.status, remark: dto.remark ?? null },
      ...meta,
    });
    return config;
  }

  async reject(
    configId: string,
    dto: RejectMarketingDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizMarketingConfig> {
    const config = await this.require(configId);
    if (config.status !== 'pending_approval') {
      throw new BusinessException(ErrorCode.MARKETING_STATUS_INVALID, '仅待审批配置可审批', 409);
    }
    if (config.createdBy === operator.sub) {
      throw new BusinessException(ErrorCode.MARKETING_SELF_APPROVAL, '创建人不能审批自己提交的营销配置', 403);
    }
    config.status = 'rejected';
    config.reviewedBy = operator.sub;
    config.reviewedAt = new Date();
    config.reviewRemark = dto.remark;
    await this.configs.save(config);
    await this.audit.record({
      actor: operator.sub,
      action: 'marketing.rejected',
      result: 'success',
      tenantId: operator.tid,
      target: config.configId,
      after: { remark: dto.remark },
      ...meta,
    });
    return config;
  }

  /** 下架：生效中/已通过配置停止投放 */
  async offline(configId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<BizMarketingConfig> {
    const config = await this.require(configId);
    if (config.status !== 'active' && config.status !== 'approved') {
      throw new BusinessException(ErrorCode.MARKETING_STATUS_INVALID, '仅生效中或已通过配置可下架', 409);
    }
    config.status = 'offline';
    await this.configs.save(config);
    await this.audit.record({
      actor: operator.sub,
      action: 'marketing.offline',
      result: 'success',
      tenantId: operator.tid,
      target: config.configId,
      ...meta,
    });
    return config;
  }

  /** 定时任务：按生效窗口切换状态 */
  async refreshStatus(): Promise<void> {
    const now = new Date();
    await this.configs
      .createQueryBuilder()
      .update()
      .set({ status: 'active' })
      .where("status = 'approved' AND (start_at IS NULL OR start_at <= :now)", { now })
      .execute();
    await this.configs
      .createQueryBuilder()
      .update()
      .set({ status: 'offline' })
      .where("status = 'active' AND end_at IS NOT NULL AND end_at < :now", { now })
      .execute();
  }

  /** 取生效中的营销配置（下单计价使用） */
  async findActiveByCode(code: string): Promise<BizMarketingConfig | null> {
    const config = await this.configs.findOne({ where: { code, status: 'active' } });
    if (!config) {
      return null;
    }
    const now = new Date();
    if (config.startAt && config.startAt > now) {
      return null;
    }
    if (config.endAt && config.endAt < now) {
      return null;
    }
    return config;
  }

  private async require(configId: string): Promise<BizMarketingConfig> {
    const config = await this.configs.findOne({ where: { configId } });
    if (!config) {
      throw new BusinessException(ErrorCode.MARKETING_NOT_FOUND, '营销配置不存在', 404);
    }
    return config;
  }

  private assertCompliant(name: string, rules: Record<string, unknown>): void {
    this.compliance.assertContentSafe(`${name}\n${JSON.stringify(rules ?? {})}`, '营销配置');
  }

  private parseOptionalDate(value: string | undefined, message: string): Date | null {
    if (!value) {
      return null;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, message, 400);
    }
    return date;
  }
}
