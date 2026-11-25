import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CryptoService } from '../../common/security/crypto.service';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { BizProfileEvent } from '../../database/entities/business-counselor.entities';

export interface TimelineInput {
  profileId: string;
  tenantId: string;
  counselorId: string;
  type: BizProfileEvent['type'];
  title: string;
  content?: string | null;
  refType?: string | null;
  refId?: string | null;
  occurredAt?: Date;
}

/**
 * 来访者时间线（Z2）：笔记/测评/预约/订单/提醒统一落时间轴。
 * 内容加密存储；写入失败只告警，不阻断主流程。
 */
@Injectable()
export class TimelineService {
  private readonly logger = new Logger(TimelineService.name);

  constructor(
    @InjectRepository(BizProfileEvent) private readonly events: Repository<BizProfileEvent>,
    private readonly crypto: CryptoService,
  ) {}

  async add(input: TimelineInput): Promise<void> {
    try {
      await this.events.save(
        this.events.create({
          eventId: generateId(IdPrefix.profileEvent),
          profileId: input.profileId,
          tenantId: input.tenantId,
          counselorId: input.counselorId,
          type: input.type,
          title: input.title,
          contentEnc: input.content ? this.crypto.encrypt(input.content) : null,
          refType: input.refType ?? null,
          refId: input.refId ?? null,
          occurredAt: input.occurredAt ?? new Date(),
        }),
      );
    } catch (error) {
      this.logger.warn(`时间线写入失败 profile=${input.profileId}：${(error as Error).message}`);
    }
  }
}
