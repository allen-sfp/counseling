import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, LessThanOrEqual, Repository } from 'typeorm';
import { BizAssessment } from '../../database/entities/business-assessment.entities';
import { BizCareReminder, BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizMarketingConfig } from '../../database/entities/business-content.entities';
import { BizOrder } from '../../database/entities/business-order.entities';
import { BizAppointment } from '../../database/entities/business-schedule.entities';
import { NotificationService } from './notification.service';

/**
 * 轻量定时任务（不引入额外调度依赖）：
 * - 测评草稿 7 天过期作废（C1）；
 * - 关怀提醒到期发送（Z2）；
 * - 订单 15 分钟未支付自动关闭（P3）；
 * - 资质到期前 30 天提醒、到期自动停用（Z6/G-03）；
 * - 预约开始前 30 分钟提醒（Z4）；
 * - 营销配置按生效窗口自动生效/下架（P3）。
 * 单实例串行执行；异常只告警，不影响服务。
 */
@Injectable()
export class CronService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CronService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    @InjectRepository(BizAssessment) private readonly assessments: Repository<BizAssessment>,
    @InjectRepository(BizCareReminder) private readonly reminders: Repository<BizCareReminder>,
    @InjectRepository(BizOrder) private readonly orders: Repository<BizOrder>,
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    @InjectRepository(BizAppointment) private readonly appointments: Repository<BizAppointment>,
    @InjectRepository(BizMarketingConfig) private readonly marketing: Repository<BizMarketingConfig>,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.tick();
    }, 60_000);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async tick(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.expireDrafts();
      await this.sendDueReminders();
      await this.closeExpiredOrders();
      await this.checkCredentials();
      await this.remindUpcomingAppointments();
      await this.refreshMarketingStatus();
    } catch (error) {
      this.logger.warn(`定时任务执行失败：${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  private async expireDrafts(): Promise<void> {
    const result = await this.assessments
      .createQueryBuilder()
      .update(BizAssessment)
      .set({ status: 'interrupted' })
      .where('status = :status AND draft_expire_at IS NOT NULL AND draft_expire_at <= :now', {
        status: 'draft',
        now: new Date(),
      })
      .execute();
    if ((result.affected ?? 0) > 0) {
      this.logger.log(`过期测评草稿 ${result.affected} 条已作废`);
    }
  }

  private async sendDueReminders(): Promise<void> {
    const due = await this.reminders.find({
      where: { status: 'pending', remindAt: LessThanOrEqual(new Date()) },
      take: 50,
    });
    for (const reminder of due) {
      await this.notifications.push({
        userId: reminder.counselorId,
        tenantId: reminder.tenantId,
        type: 'care_reminder',
        title: `关怀提醒：${reminder.title}`,
        content: reminder.content,
        refType: 'care_reminder',
        refId: reminder.reminderId,
      });
      await this.reminders.update(reminder.id, { status: 'sent', sentAt: new Date() });
    }
  }

  private async closeExpiredOrders(): Promise<void> {
    const expired = await this.orders.find({
      where: { status: 'pending_payment', expireAt: LessThanOrEqual(new Date()) },
      take: 100,
    });
    for (const order of expired) {
      await this.orders.update(order.id, { status: 'closed', closedAt: new Date() });
      await this.notifications.push({
        userId: order.userId,
        tenantId: order.tenantId,
        type: 'order_closed',
        title: '订单已自动关闭',
        content: `订单 ${order.orderNo} 超时未支付，名额已释放，可重新下单`,
        refType: 'order',
        refId: order.orderId,
      });
    }
  }

  private async checkCredentials(): Promise<void> {
    const soon = new Date(Date.now() + 30 * 24 * 3600 * 1000);
    const expiring = await this.counselors.find({
      where: {
        status: In(['active', 'approved']),
        credentialExpireAt: Between(new Date(), soon),
      },
      take: 50,
    });
    for (const counselor of expiring) {
      await this.notifications.pushOnce({
        userId: counselor.userId,
        tenantId: counselor.tenantId,
        type: 'credential_expiring',
        title: '资质即将到期',
        content: `您的资质将于 ${counselor.credentialExpireAt?.toLocaleDateString('zh-CN') ?? '近期'} 到期，请及时提交续期材料`,
        refType: 'counselor_credential',
        refId: counselor.counselorId,
      });
    }

    const expired = await this.counselors.find({
      where: {
        status: In(['active', 'approved']),
        credentialExpireAt: LessThanOrEqual(new Date()),
      },
      take: 50,
    });
    for (const counselor of expired) {
      await this.counselors.update(counselor.id, { status: 'suspended', isListed: false });
      await this.notifications.push({
        userId: counselor.userId,
        tenantId: counselor.tenantId,
        type: 'credential_expired',
        title: '资质已到期，账号已停用',
        content: '您的资质已过期，服务已下架；提交续期材料并通过审核后可恢复',
        refType: 'counselor_credential',
        refId: counselor.counselorId,
      });
    }
  }

  private async remindUpcomingAppointments(): Promise<void> {
    const from = new Date(Date.now() + 25 * 60 * 1000);
    const to = new Date(Date.now() + 35 * 60 * 1000);
    const upcoming = await this.appointments.find({
      where: { status: 'confirmed', startAt: Between(from, to) },
      take: 50,
    });
    for (const appointment of upcoming) {
      const time = appointment.startAt.toLocaleString('zh-CN');
      await this.notifications.pushOnce({
        userId: appointment.userId,
        tenantId: appointment.tenantId,
        type: 'appointment_reminder',
        title: '咨询即将开始',
        content: `您与咨询师的预约将于 ${time} 开始，请提前进入`,
        refType: 'appointment',
        refId: appointment.appointmentId,
      });
      await this.notifications.pushOnce({
        userId: appointment.counselorId,
        tenantId: appointment.tenantId,
        type: 'appointment_reminder_counselor',
        title: '咨询即将开始',
        content: `您有一场咨询将于 ${time} 开始`,
        refType: 'appointment',
        refId: appointment.appointmentId,
      });
    }
  }

  private async refreshMarketingStatus(): Promise<void> {
    const now = new Date();
    await this.marketing
      .createQueryBuilder()
      .update()
      .set({ status: 'active' })
      .where("status = 'approved' AND (start_at IS NULL OR start_at <= :now)", { now })
      .execute();
    await this.marketing
      .createQueryBuilder()
      .update()
      .set({ status: 'offline' })
      .where("status = 'active' AND end_at IS NOT NULL AND end_at < :now", { now })
      .execute();
  }

  /** 诊断辅助：判断通知是否已存在（供测试与其他服务复用） */
  async countUnread(userId: string): Promise<number> {
    return this.notifications.unreadCount(userId);
  }
}
