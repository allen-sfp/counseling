import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, IsNull, Not, Repository } from 'typeorm';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { BizNotification } from '../../database/entities/business-growth.entities';

export interface NotificationInput {
  userId: string;
  tenantId?: string;
  type: string;
  title: string;
  content: string;
  refType?: string | null;
  refId?: string | null;
}

/**
 * 站内通知（C6）：跨端统一出口。通知失败不影响主流程，仅告警。
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectRepository(BizNotification) private readonly notifications: Repository<BizNotification>,
  ) {}

  async push(input: NotificationInput): Promise<void> {
    try {
      await this.notifications.save(
        this.notifications.create({
          notificationId: generateId(IdPrefix.notification),
          userId: input.userId,
          tenantId: input.tenantId ?? '',
          type: input.type,
          title: input.title,
          content: input.content,
          refType: input.refType ?? null,
          refId: input.refId ?? null,
        }),
      );
    } catch (error) {
      this.logger.warn(`通知写入失败 user=${input.userId} type=${input.type}：${(error as Error).message}`);
    }
  }

  async pushMany(inputs: NotificationInput[]): Promise<void> {
    for (const input of inputs) {
      await this.push(input);
    }
  }

  /**
   * @param excludeTypes 不返回的通知类型（C 端通知中心用它屏蔽 AI 风险转接等后台留档类通知）
   */
  async list(
    userId: string,
    options: { unreadOnly?: boolean; page?: number; pageSize?: number; excludeTypes?: string[] },
  ) {
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? 20;
    const where: FindOptionsWhere<BizNotification> = { userId };
    if (options.unreadOnly) where.readAt = IsNull();
    if (options.excludeTypes?.length) where.type = Not(In(options.excludeTypes));
    const [rows, total] = await this.notifications.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items: rows, total, page, pageSize };
  }

  async unreadCount(userId: string, excludeTypes?: string[]): Promise<number> {
    const where: FindOptionsWhere<BizNotification> = { userId, readAt: IsNull() };
    if (excludeTypes?.length) where.type = Not(In(excludeTypes));
    return this.notifications.count({ where });
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    await this.notifications.update({ userId, notificationId }, { readAt: new Date() });
  }

  async markAllRead(userId: string): Promise<void> {
    await this.notifications.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }

  /** 幂等提醒：同 refType+refId+type 已存在则跳过（证书到期、预约提醒等） */
  async pushOnce(input: NotificationInput): Promise<void> {
    const exists = await this.notifications.findOne({
      where: {
        userId: input.userId,
        type: input.type,
        refType: input.refType ?? '',
        refId: input.refId ?? '',
      },
    });
    if (!exists) {
      await this.push(input);
    }
  }
}
