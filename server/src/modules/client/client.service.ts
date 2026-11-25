import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CryptoService } from '../../common/security/crypto.service';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  BizCareReminder,
  BizClientProfile,
  BizProfileEvent,
} from '../../database/entities/business-counselor.entities';
import { AuditService } from '../audit/audit.service';
import { CounselorResolver } from '../shared/counselor-resolver.service';
import { TimelineService } from '../shared/timeline.service';
import {
  AddTimelineDto,
  CreateClientDto,
  CreateReminderDto,
  ListClientsQueryDto,
  ListRemindersQueryDto,
  UpdateClientDto,
} from './client.dto';

export interface ClientDetailView extends Omit<BizClientProfile, 'noteEnc' | 'emergencyContactEnc'> {
  note: string | null;
  emergencyContact: string | null;
}

export interface TimelineEventView {
  eventId: string;
  type: string;
  title: string;
  content: string | null;
  refType: string | null;
  refId: string | null;
  occurredAt: Date;
}

/**
 * 来访者档案（C2 / Z2）：租户内隔离，仅归属咨询师可访问；
 * 笔记与紧急联系人 AES 加密，敏感查看写审计；关怀提醒由定时任务统一发送。
 */
@Injectable()
export class ClientService {
  constructor(
    @InjectRepository(BizClientProfile) private readonly profiles: Repository<BizClientProfile>,
    @InjectRepository(BizProfileEvent) private readonly events: Repository<BizProfileEvent>,
    @InjectRepository(BizCareReminder) private readonly reminders: Repository<BizCareReminder>,
    private readonly counselorResolver: CounselorResolver,
    private readonly timeline: TimelineService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  async list(principal: AuthPrincipal, query: ListClientsQueryDto): Promise<PageResult<BizClientProfile>> {
    const counselor = await this.counselorResolver.require(principal);
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.profiles
      .createQueryBuilder('p')
      .where('p.counselorId = :counselorId', { counselorId: counselor.counselorId });
    if (query.status) {
      qb.andWhere('p.status = :status', { status: query.status });
    } else {
      qb.andWhere('p.status = :status', { status: 'active' });
    }
    if (query.riskLevel) {
      qb.andWhere('p.riskLevel = :riskLevel', { riskLevel: query.riskLevel });
    }
    if (query.keyword) {
      qb.andWhere('(p.name LIKE :kw OR p.phoneMasked LIKE :kw OR p.mainIssues LIKE :kw)', {
        kw: `%${query.keyword}%`,
      });
    }
    if (query.tag) {
      qb.andWhere('JSON_CONTAINS(p.tags, :tag)', { tag: JSON.stringify(query.tag) });
    }
    const [items, total] = await qb
      .orderBy('p.lastContactAt', 'DESC')
      .addOrderBy('p.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async detail(profileId: string, principal: AuthPrincipal, meta?: RequestMeta): Promise<ClientDetailView> {
    const counselor = await this.counselorResolver.require(principal);
    const profile = await this.profiles
      .createQueryBuilder('p')
      .addSelect('p.noteEnc')
      .addSelect('p.emergencyContactEnc')
      .where('p.profileId = :profileId AND p.counselorId = :counselorId', {
        profileId,
        counselorId: counselor.counselorId,
      })
      .getOne();
    if (!profile) {
      throw new BusinessException(ErrorCode.PROFILE_NOT_FOUND, '来访者档案不存在', 404);
    }
    const { noteEnc, emergencyContactEnc, ...rest } = profile;
    if (noteEnc) {
      await this.audit.record({
        actor: principal.sub,
        action: 'client.note_viewed',
        result: 'success',
        tenantId: counselor.tenantId,
        target: profileId,
        ...(meta ?? {}),
      });
    }
    return {
      ...rest,
      note: noteEnc ? this.crypto.decrypt(noteEnc) : null,
      emergencyContact: emergencyContactEnc ? this.crypto.decrypt(emergencyContactEnc) : null,
    };
  }

  async create(dto: CreateClientDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizClientProfile> {
    const counselor = await this.counselorResolver.require(principal);
    const profile = await this.profiles.save(
      this.profiles.create({
        profileId: generateId(IdPrefix.profile),
        userId: dto.userId ?? '',
        tenantId: counselor.tenantId,
        counselorId: counselor.counselorId,
        name: dto.name,
        gender: dto.gender ?? null,
        birthYear: dto.birthYear ?? null,
        phoneMasked: dto.phone ? this.crypto.maskPhone(dto.phone) : null,
        sourceChannelId: dto.sourceChannelId ?? null,
        tags: dto.tags ?? null,
        mainIssues: dto.mainIssues ?? null,
        riskLevel: dto.riskLevel ?? 'normal',
        emergencyContactEnc: dto.emergencyContact ? this.crypto.encrypt(dto.emergencyContact) : null,
        noteEnc: dto.note ? this.crypto.encrypt(dto.note) : null,
        status: 'active',
      }),
    );
    await this.timeline.add({
      profileId: profile.profileId,
      tenantId: profile.tenantId,
      counselorId: profile.counselorId,
      type: 'system',
      title: '建立来访者档案',
      content: dto.mainIssues ?? null,
    });
    await this.audit.record({
      actor: principal.sub,
      action: 'client.created',
      result: 'success',
      tenantId: counselor.tenantId,
      target: profile.profileId,
      after: { name: profile.name, riskLevel: profile.riskLevel },
      ...meta,
    });
    return profile;
  }

  async update(
    profileId: string,
    dto: UpdateClientDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<ClientDetailView> {
    const counselor = await this.counselorResolver.require(principal);
    const profile = await this.ownedProfile(profileId, counselor.counselorId);
    if (dto.name !== undefined) profile.name = dto.name;
    if (dto.gender !== undefined) profile.gender = dto.gender;
    if (dto.birthYear !== undefined) profile.birthYear = dto.birthYear;
    if (dto.phone !== undefined) profile.phoneMasked = this.crypto.maskPhone(dto.phone);
    if (dto.tags !== undefined) profile.tags = dto.tags;
    if (dto.mainIssues !== undefined) profile.mainIssues = dto.mainIssues;
    if (dto.riskLevel !== undefined) profile.riskLevel = dto.riskLevel;
    if (dto.emergencyContact !== undefined) {
      profile.emergencyContactEnc = dto.emergencyContact ? this.crypto.encrypt(dto.emergencyContact) : null;
    }
    if (dto.note !== undefined) {
      profile.noteEnc = dto.note ? this.crypto.encrypt(dto.note) : null;
    }
    const saved = await this.profiles.save(profile);
    await this.audit.record({
      actor: principal.sub,
      action: 'client.updated',
      result: 'success',
      tenantId: counselor.tenantId,
      target: profileId,
      after: { riskLevel: saved.riskLevel, tags: saved.tags },
      ...meta,
    });
    return this.detail(profileId, principal, meta);
  }

  /** 归档：仅状态变更，不做物理删除（档案留痕要求） */
  async archive(profileId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizClientProfile> {
    const counselor = await this.counselorResolver.require(principal);
    const profile = await this.ownedProfile(profileId, counselor.counselorId);
    profile.status = 'archived';
    await this.profiles.save(profile);
    await this.audit.record({
      actor: principal.sub,
      action: 'client.archived',
      result: 'success',
      tenantId: counselor.tenantId,
      target: profileId,
      ...meta,
    });
    return profile;
  }

  async timelineOf(
    profileId: string,
    principal: AuthPrincipal,
    type?: string,
  ): Promise<TimelineEventView[]> {
    const counselor = await this.counselorResolver.require(principal);
    await this.ownedProfile(profileId, counselor.counselorId);
    const qb = this.events
      .createQueryBuilder('e')
      .addSelect('e.contentEnc')
      .where('e.profileId = :profileId', { profileId });
    if (type) {
      qb.andWhere('e.type = :type', { type });
    }
    const rows = await qb.orderBy('e.occurredAt', 'DESC').take(200).getMany();
    return rows.map((row) => ({
      eventId: row.eventId,
      type: row.type,
      title: row.title,
      content: row.contentEnc ? this.crypto.decrypt(row.contentEnc) : null,
      refType: row.refType,
      refId: row.refId,
      occurredAt: row.occurredAt,
    }));
  }

  async addTimeline(
    profileId: string,
    dto: AddTimelineDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<TimelineEventView> {
    const counselor = await this.counselorResolver.require(principal);
    const profile = await this.ownedProfile(profileId, counselor.counselorId);
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    await this.timeline.add({
      profileId,
      tenantId: profile.tenantId,
      counselorId: profile.counselorId,
      type: dto.type,
      title: dto.title,
      content: dto.content ?? null,
      refType: dto.refType ?? null,
      refId: dto.refId ?? null,
      occurredAt,
    });
    profile.lastContactAt = occurredAt;
    await this.profiles.save(profile);
    await this.audit.record({
      actor: principal.sub,
      action: 'client.timeline_added',
      result: 'success',
      tenantId: counselor.tenantId,
      target: profileId,
      after: { type: dto.type, title: dto.title },
      ...meta,
    });
    return {
      eventId: '',
      type: dto.type,
      title: dto.title,
      content: dto.content ?? null,
      refType: dto.refType ?? null,
      refId: dto.refId ?? null,
      occurredAt,
    };
  }

  // ---------------- 关怀提醒（Z2） ----------------

  async listReminders(principal: AuthPrincipal, query: ListRemindersQueryDto): Promise<BizCareReminder[]> {
    const counselor = await this.counselorResolver.require(principal);
    const qb = this.reminders.createQueryBuilder('r').where('r.counselorId = :counselorId', {
      counselorId: counselor.counselorId,
    });
    if (query.status) {
      qb.andWhere('r.status = :status', { status: query.status });
    }
    if (query.profileId) {
      qb.andWhere('r.profileId = :profileId', { profileId: query.profileId });
    }
    return qb.orderBy('r.remindAt', 'ASC').take(200).getMany();
  }

  async createReminder(dto: CreateReminderDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizCareReminder> {
    const counselor = await this.counselorResolver.require(principal);
    const profile = await this.ownedProfile(dto.profileId, counselor.counselorId);
    const remindAt = new Date(dto.remindAt);
    if (Number.isNaN(remindAt.getTime()) || remindAt.getTime() < Date.now()) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '提醒时间必须晚于当前时间', 400);
    }
    const reminder = await this.reminders.save(
      this.reminders.create({
        reminderId: generateId(IdPrefix.reminder),
        tenantId: profile.tenantId,
        counselorId: profile.counselorId,
        profileId: profile.profileId,
        title: dto.title,
        content: dto.content,
        remindAt,
        status: 'pending',
        channels: dto.channels ?? ['inbox'],
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'client.reminder_created',
      result: 'success',
      tenantId: counselor.tenantId,
      target: reminder.reminderId,
      after: { remindAt: remindAt.toISOString() },
      ...meta,
    });
    return reminder;
  }

  async cancelReminder(reminderId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizCareReminder> {
    const counselor = await this.counselorResolver.require(principal);
    const reminder = await this.reminders.findOne({ where: { reminderId, counselorId: counselor.counselorId } });
    if (!reminder) {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '提醒不存在', 404);
    }
    if (reminder.status !== 'pending') {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '该提醒已发送或已取消', 409);
    }
    reminder.status = 'cancelled';
    await this.reminders.save(reminder);
    await this.audit.record({
      actor: principal.sub,
      action: 'client.reminder_cancelled',
      result: 'success',
      tenantId: counselor.tenantId,
      target: reminderId,
      ...meta,
    });
    return reminder;
  }

  /** 供其他模块按 profileId 取档案（校验归属） */
  async ownedProfile(profileId: string, counselorId: string): Promise<BizClientProfile> {
    const profile = await this.profiles.findOne({ where: { profileId, counselorId } });
    if (!profile) {
      throw new BusinessException(ErrorCode.PROFILE_NOT_FOUND, '来访者档案不存在或无权访问', 404);
    }
    return profile;
  }

  async countByRisk(counselorId: string): Promise<{ total: number; high: number }> {
    const [total, high] = await Promise.all([
      this.profiles.count({ where: { counselorId, status: 'active' } }),
      this.profiles.count({ where: { counselorId, status: 'active', riskLevel: 'high' } }),
    ]);
    return { total, high };
  }
}
