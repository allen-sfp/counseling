import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BizUserFeedback } from '../../database/entities/business-feedback.entity';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { FeedbackCreateDto, FeedbackListQueryDto } from './feedback.dto';

@Injectable()
export class FeedbackService {
  constructor(
    @InjectRepository(BizUserFeedback)
    private readonly repo: Repository<BizUserFeedback>,
  ) {}

  /** C 端提交：只回执 feedbackId，不回显用户输入 */
  async submit(dto: FeedbackCreateDto, principal: AuthPrincipal): Promise<{ feedbackId: string }> {
    const feedbackId = generateId(IdPrefix.feedback);
    await this.repo.save(
      this.repo.create({
        feedbackId,
        tenantId: principal.tid || 'platform',
        userId: principal.sub || null,
        type: dto.type,
        content: dto.content.trim(),
        contact: dto.contact?.trim() || null,
        status: 'pending',
      }),
    );
    return { feedbackId };
  }

  /** 运营端分页列表 */
  async list(query: FeedbackListQueryDto) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const qb = this.repo
      .createQueryBuilder('f')
      .select([
        'f.feedbackId',
        'f.userId',
        'f.type',
        'f.content',
        'f.contact',
        'f.status',
        'f.createdAt',
        'f.updatedAt',
      ])
      .orderBy('f.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);
    if (query.status) qb.andWhere('f.status = :status', { status: query.status });

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, pageSize };
  }

  /** 运营端标记处理状态 */
  async updateStatus(feedbackId: string, status: string) {
    const row = await this.repo.findOne({ where: { feedbackId } });
    if (!row) throw new NotFoundException('反馈不存在');
    row.status = status;
    await this.repo.save(row);
    return { feedbackId, status };
  }
}
