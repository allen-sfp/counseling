import { randomBytes } from 'crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizAssessment } from '../../database/entities/business-assessment.entities';
import {
  BizAttribution,
  BizChannel,
  BizEventLog,
} from '../../database/entities/business-growth.entities';
import { BizOrder } from '../../database/entities/business-order.entities';
import { AuditService } from '../audit/audit.service';
import {
  CreateChannelDto,
  ListChannelsQueryDto,
  TrackEventDto,
  UpdateChannelDto,
} from './growth.dto';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export interface ChannelRoiView {
  channelId: string;
  code: string;
  name: string;
  type: string;
  status: string;
  clickCount: number;
  registerCount: number;
  assessmentCount: number;
  orderCount: number;
  payAmountCent: number;
  costCent: number;
  registerRate: number;
  orderRate: number;
  avgOrderCent: number;
  /** ROI 百分比；无成本数据时为 null */
  roi: number | null;
}

export interface FunnelView {
  click: number;
  register: number;
  assessmentStart: number;
  assessmentDone: number;
  paidOrder: number;
  payAmountCent: number;
  rates: { clickToRegister: number; registerToAssessment: number; assessmentToPay: number };
}

/**
 * 增长归因（G-08 / P4 / X5）：
 * - 渠道码生成与落地解析，首触归因幂等（channel×user 唯一）；
 * - 埋点事件幂等写入，驱动漏斗；
 * - 测评开始/完成、下单、支付节点回调补全归因链路与渠道计数。
 */
@Injectable()
export class GrowthService {
  constructor(
    @InjectRepository(BizChannel) private readonly channels: Repository<BizChannel>,
    @InjectRepository(BizAttribution) private readonly attributions: Repository<BizAttribution>,
    @InjectRepository(BizEventLog) private readonly events: Repository<BizEventLog>,
    @InjectRepository(BizAssessment) private readonly assessments: Repository<BizAssessment>,
    @InjectRepository(BizOrder) private readonly orders: Repository<BizOrder>,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListChannelsQueryDto): Promise<PageResult<BizChannel>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.channels.createQueryBuilder('c');
    if (query.type) {
      qb.andWhere('c.type = :type', { type: query.type });
    }
    if (query.status) {
      qb.andWhere('c.status = :status', { status: query.status });
    }
    if (query.keyword) {
      qb.andWhere('(c.name LIKE :kw OR c.code LIKE :kw)', { kw: `%${query.keyword}%` });
    }
    const [items, total] = await qb
      .orderBy('c.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async create(
    dto: CreateChannelDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizChannel> {
    let code = this.generateCode();
    for (let i = 0; i < 3; i += 1) {
      const exists = await this.channels.findOne({ where: { code } });
      if (!exists) {
        break;
      }
      code = this.generateCode();
    }
    const channel = await this.channels.save(
      this.channels.create({
        channelId: generateId(IdPrefix.channel),
        code,
        name: dto.name,
        type: dto.type ?? 'other',
        noteId: dto.noteId ?? null,
        accountId: dto.accountId ?? null,
        landingType: dto.landingType ?? 'landing',
        landingRef: dto.landingRef ?? null,
        utm: dto.utm ?? null,
        costCent: dto.costCent ?? 0,
        remark: dto.remark ?? null,
        status: 'active',
      }),
    );
    await this.audit.record({
      actor: operator.sub,
      action: 'growth.channel_created',
      result: 'success',
      tenantId: operator.tid,
      target: channel.channelId,
      after: { code: channel.code, name: channel.name, type: channel.type },
      ...meta,
    });
    return channel;
  }

  async update(
    channelId: string,
    dto: UpdateChannelDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizChannel> {
    const channel = await this.channels.findOne({ where: { channelId } });
    if (!channel) {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '渠道不存在', 404);
    }
    Object.assign(channel, {
      name: dto.name ?? channel.name,
      status: dto.status ?? channel.status,
      costCent: dto.costCent ?? channel.costCent,
      landingType: dto.landingType ?? channel.landingType,
      landingRef: dto.landingRef ?? channel.landingRef,
      remark: dto.remark ?? channel.remark,
    });
    await this.channels.save(channel);
    await this.audit.record({
      actor: operator.sub,
      action: 'growth.channel_updated',
      result: 'success',
      tenantId: operator.tid,
      target: channelId,
      after: { ...dto },
      ...meta,
    });
    return channel;
  }

  /** 落地码解析：首触写入归因（幂等），渠道点击/注册计数 */
  async resolve(code: string, principal: AuthPrincipal): Promise<{
    code: string;
    channelId: string;
    channelName: string;
    landingType: string;
    landingRef: string | null;
    firstTouchAt: Date;
    firstTouch: boolean;
  }> {
    const channel = await this.channels.findOne({ where: { code: code.toUpperCase() } });
    if (!channel || channel.status !== 'active') {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '渠道码无效或已停用', 404);
    }
    const existing = await this.attributions.findOne({
      where: { channelId: channel.channelId, userId: principal.sub },
    });
    let attribution = existing;
    const now = new Date();
    if (!attribution) {
      attribution = await this.attributions.save(
        this.attributions.create({
          attributionId: generateId(IdPrefix.attribution),
          channelId: channel.channelId,
          code: channel.code,
          userId: principal.sub,
          firstTouchAt: now,
          registerAt: now,
          status: 'registered',
        }),
      );
      await this.channels.increment({ channelId: channel.channelId }, 'registerCount', 1);
    }
    return {
      code: channel.code,
      channelId: channel.channelId,
      channelName: channel.name,
      landingType: channel.landingType,
      landingRef: channel.landingRef,
      firstTouchAt: attribution.firstTouchAt,
      firstTouch: !existing,
    };
  }

  /** 埋点写入：event_id 幂等，渠道点击累加 */
  async recordEvent(dto: TrackEventDto, principal: AuthPrincipal | undefined): Promise<{ accepted: boolean }> {
    let channelId: string | null = null;
    if (dto.channelCode) {
      const channel = await this.channels.findOne({ where: { code: dto.channelCode.toUpperCase() } });
      channelId = channel?.channelId ?? null;
    }
    await this.events
      .createQueryBuilder()
      .insert()
      .values({
        eventId: dto.eventId ?? generateId(IdPrefix.event, 20),
        eventName: dto.eventName,
        userId: principal?.sub ?? null,
        tenantId: principal?.tid ?? '',
        channelId,
        page: dto.page ?? null,
        refType: dto.refType ?? null,
        refId: dto.refId ?? null,
        payload: (dto.payload ?? null) as QueryDeepPartialEntity<Record<string, unknown>> | null,
      })
      .orIgnore()
      .execute();

    if (channelId && (dto.eventName === 'channel_click' || dto.eventName === 'landing_view')) {
      await this.channels.increment({ channelId }, 'clickCount', 1);
    }
    return { accepted: true };
  }

  /** 测评节点回调（C1）：补全归因链路并累计渠道测评数 */
  async linkAssessment(userId: string, assessmentId: string): Promise<void> {
    const attribution = await this.attributions.findOne({ where: { userId } });
    if (!attribution) {
      return;
    }
    attribution.assessmentId = assessmentId;
    if (attribution.status === 'registered') {
      attribution.status = 'assessed';
    }
    await this.attributions.save(attribution);
    await this.channels.increment({ channelId: attribution.channelId }, 'assessmentCount', 1);
  }

  /** 下单/支付节点回调（C3/O3）：支付成功累计渠道产值与归因金额 */
  async linkOrder(userId: string, orderId: string, payAmountCent: number): Promise<void> {
    const attribution = await this.attributions.findOne({ where: { userId } });
    if (!attribution) {
      return;
    }
    attribution.orderId = orderId;
    attribution.status = 'paid';
    attribution.payAmountCent += payAmountCent;
    await this.attributions.save(attribution);
    await this.channels.increment({ channelId: attribution.channelId }, 'orderCount', 1);
    await this.channels.increment({ channelId: attribution.channelId }, 'payAmountCent', payAmountCent);
  }

  /** 渠道 ROI（O4/X5）：投入产出比、转化率、客单价 */
  async roi(): Promise<{ items: ChannelRoiView[]; totals: ChannelRoiView }> {
    const channels = await this.channels.find({ order: { createdAt: 'DESC' }, take: 200 });
    const items = channels.map((channel) => this.toRoiView(channel));
    const total = items.reduce(
      (acc, item) => {
        acc.clickCount += item.clickCount;
        acc.registerCount += item.registerCount;
        acc.assessmentCount += item.assessmentCount;
        acc.orderCount += item.orderCount;
        acc.payAmountCent += item.payAmountCent;
        acc.costCent += item.costCent;
        return acc;
      },
      {
        channelId: 'total',
        code: '-',
        name: '合计',
        type: '-',
        status: '-',
        clickCount: 0,
        registerCount: 0,
        assessmentCount: 0,
        orderCount: 0,
        payAmountCent: 0,
        costCent: 0,
        registerRate: 0,
        orderRate: 0,
        avgOrderCent: 0,
        roi: null,
      } as ChannelRoiView,
    );
    total.registerRate = this.percent(total.registerCount, total.clickCount);
    total.orderRate = this.percent(total.orderCount, total.registerCount);
    total.avgOrderCent = total.orderCount > 0 ? Math.round(total.payAmountCent / total.orderCount) : 0;
    total.roi = total.costCent > 0 ? this.round2(((total.payAmountCent - total.costCent) / total.costCent) * 100) : null;
    return { items, totals: total };
  }

  /** 全站转化漏斗（O4）：点击→注册→测评→支付 */
  async funnel(): Promise<FunnelView> {
    const [channelSum, assessmentStart, assessmentDone, paidOrders] = await Promise.all([
      this.channels
        .createQueryBuilder('c')
        .select('COALESCE(SUM(c.clickCount),0)', 'click')
        .addSelect('COALESCE(SUM(c.registerCount),0)', 'register')
        .getRawOne<{ click: string; register: string }>(),
      this.assessments.count(),
      this.assessments
        .createQueryBuilder('a')
        .where('a.status IN (:...statuses)', { statuses: ['submitted', 'scored'] })
        .getCount(),
      this.orders
        .createQueryBuilder('o')
        .select('COUNT(1)', 'cnt')
        .addSelect('COALESCE(SUM(o.payAmountCent),0)', 'amount')
        .where("o.status IN ('paid','fulfilled')")
        .getRawOne<{ cnt: string; amount: string }>(),
    ]);
    const click = Number(channelSum?.click ?? 0);
    const register = Number(channelSum?.register ?? 0);
    const paidOrder = Number(paidOrders?.cnt ?? 0);
    const payAmountCent = Number(paidOrders?.amount ?? 0);
    return {
      click,
      register,
      assessmentStart,
      assessmentDone,
      paidOrder,
      payAmountCent,
      rates: {
        clickToRegister: this.percent(register, click),
        registerToAssessment: this.percent(assessmentDone, register),
        assessmentToPay: this.percent(paidOrder, assessmentDone),
      },
    };
  }

  private toRoiView(channel: BizChannel): ChannelRoiView {
    return {
      channelId: channel.channelId,
      code: channel.code,
      name: channel.name,
      type: channel.type,
      status: channel.status,
      clickCount: channel.clickCount,
      registerCount: channel.registerCount,
      assessmentCount: channel.assessmentCount,
      orderCount: channel.orderCount,
      payAmountCent: channel.payAmountCent,
      costCent: channel.costCent,
      registerRate: this.percent(channel.registerCount, channel.clickCount),
      orderRate: this.percent(channel.orderCount, channel.registerCount),
      avgOrderCent: channel.orderCount > 0 ? Math.round(channel.payAmountCent / channel.orderCount) : 0,
      roi: channel.costCent > 0 ? this.round2(((channel.payAmountCent - channel.costCent) / channel.costCent) * 100) : null,
    };
  }

  private percent(part: number, total: number): number {
    if (!total) {
      return 0;
    }
    return this.round2((part / total) * 100);
  }

  private round2(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private generateCode(): string {
    const bytes = randomBytes(8);
    let out = '';
    for (let i = 0; i < 8; i += 1) {
      out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return out;
  }
}
