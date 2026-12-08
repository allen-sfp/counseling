import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CryptoService } from '../../common/security/crypto.service';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizServiceOffering } from '../../database/entities/business-order.entities';
import { AuditService } from '../audit/audit.service';
import { PermissionService } from '../permission/permission.service';
import { NotificationService } from '../shared/notification.service';
import { TenantService } from '../tenant/tenant.service';
import { UserService } from '../user/user.service';
import {
  CreateOfferingDto,
  ListCounselorsQueryDto,
  ListOfferingsQueryDto,
  RenewCounselorDto,
  ReviewCounselorDto,
  ReviewOfferingDto,
  SuspendCounselorDto,
  UpdateOfferingDto,
  UpsertCounselorDto,
} from './counselor.dto';

/**
 * 咨询师资质（G-03 / Z6 / O1）与服务上架（Z7）：
 * - 状态机 draft→pending→approved(active)/rejected，active→suspended；
 * - 审核通过自动建租户、补身份、授角色并通知（A1-03）；
 * - 证书编号加密，仅敏感权限可解密查看；
 * - 服务上架需平台审核，通过后 C 端可见。
 */
@Injectable()
export class CounselorService {
  constructor(
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    @InjectRepository(BizServiceOffering) private readonly offerings: Repository<BizServiceOffering>,
    private readonly userService: UserService,
    private readonly tenantService: TenantService,
    private readonly permissionService: PermissionService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
    private readonly notifications: NotificationService,
    private readonly config: ConfigService,
  ) {}

  async myProfile(principal: AuthPrincipal): Promise<BizCounselor | null> {
    return this.counselors.findOne({ where: { userId: principal.sub } });
  }

  /** 保存入驻资料：待审核/生效中不允许修改，避免审核中对不上材料 */
  async upsertProfile(
    dto: UpsertCounselorDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizCounselor> {
    let counselor = await this.counselors.findOne({ where: { userId: principal.sub } });
    if (counselor && (counselor.status === 'pending' || counselor.status === 'active')) {
      throw new BusinessException(
        ErrorCode.COUNSELOR_STATUS_INVALID,
        counselor.status === 'pending' ? '资料审核中，暂不可修改' : '资质已生效，修改请联系平台',
        409,
      );
    }
    if (!counselor) {
      counselor = this.counselors.create({
        counselorId: generateId(IdPrefix.counselor),
        userId: principal.sub,
        tenantId: 'platform',
        realName: dto.realName,
        status: 'draft',
      });
    }
    counselor.realName = dto.realName;
    counselor.gender = dto.gender ?? counselor.gender;
    counselor.avatarUrl = dto.avatarUrl ?? counselor.avatarUrl;
    counselor.title = dto.title ?? counselor.title;
    counselor.intro = dto.intro ?? counselor.intro;
    counselor.years = dto.years ?? counselor.years;
    counselor.style = dto.style ?? counselor.style;
    counselor.tags = dto.tags ?? counselor.tags;
    counselor.certType = dto.certType ?? counselor.certType;
    counselor.certFiles = dto.certFiles ?? counselor.certFiles;
    counselor.credentialNo = dto.credentialNo ?? counselor.credentialNo;
    counselor.credentialExpireAt = dto.credentialExpireAt
      ? new Date(dto.credentialExpireAt)
      : counselor.credentialExpireAt;
    if (dto.certNo) {
      counselor.certNoEnc = this.crypto.encrypt(dto.certNo);
    }
    counselor.phoneMasked = await this.userService.getMaskedPhone(principal.sub);
    if (counselor.status === 'rejected') {
      counselor.status = 'draft';
    }
    const saved = await this.counselors.save(counselor);
    await this.audit.record({
      actor: principal.sub,
      action: 'counselor.profile_saved',
      result: 'success',
      tenantId: principal.tid,
      target: saved.counselorId,
      after: { realName: saved.realName, status: saved.status },
      ...meta,
    });
    return saved;
  }

  /** 提交审核：draft/rejected/suspended → pending */
  async submit(principal: AuthPrincipal, meta: RequestMeta): Promise<BizCounselor> {
    const counselor = await this.counselors.findOne({ where: { userId: principal.sub } });
    if (!counselor) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '请先填写入驻资料', 404);
    }
    if (!['draft', 'rejected', 'suspended'].includes(counselor.status)) {
      throw new BusinessException(ErrorCode.COUNSELOR_STATUS_INVALID, '当前状态不可提交审核', 409, {
        status: counselor.status,
      });
    }
    counselor.status = 'pending';
    counselor.submittedAt = new Date();
    counselor.reviewRemark = null;
    await this.counselors.save(counselor);
    await this.audit.record({
      actor: principal.sub,
      action: 'counselor.submitted',
      result: 'success',
      tenantId: principal.tid,
      target: counselor.counselorId,
      after: { status: 'pending' },
      ...meta,
    });
    return counselor;
  }

  /** 续期申请：更新证书信息并进入待审核 */
  async renew(dto: RenewCounselorDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizCounselor> {
    const counselor = await this.counselors.findOne({ where: { userId: principal.sub } });
    if (!counselor) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '咨询师档案不存在', 404);
    }
    counselor.credentialNo = dto.credentialNo;
    counselor.credentialExpireAt = new Date(dto.credentialExpireAt);
    if (dto.certFiles && dto.certFiles.length > 0) {
      counselor.certFiles = dto.certFiles;
    }
    counselor.status = 'pending';
    counselor.submittedAt = new Date();
    counselor.reviewRemark = null;
    await this.counselors.save(counselor);
    await this.audit.record({
      actor: principal.sub,
      action: 'counselor.renew_submitted',
      result: 'success',
      tenantId: principal.tid,
      target: counselor.counselorId,
      after: { credentialExpireAt: dto.credentialExpireAt },
      ...meta,
    });
    return counselor;
  }

  async list(query: ListCounselorsQueryDto): Promise<PageResult<BizCounselor>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.counselors.createQueryBuilder('c');
    if (query.status) {
      qb.andWhere('c.status = :status', { status: query.status });
    }
    if (query.keyword) {
      qb.andWhere('(c.realName LIKE :kw OR c.phoneMasked LIKE :kw OR c.counselorId = :exact)', {
        kw: `%${query.keyword}%`,
        exact: query.keyword,
      });
    }
    const [items, total] = await qb
      .orderBy('c.submittedAt', 'DESC')
      .addOrderBy('c.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async detail(counselorId: string): Promise<BizCounselor> {
    const counselor = await this.counselors.findOne({ where: { counselorId } });
    if (!counselor) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '咨询师不存在', 404);
    }
    return counselor;
  }

  /** 证件明文查看：敏感接口，仅平台管理员，全部留痕（O1） */
  async credential(
    counselorId: string,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<{ certNo: string | null; certFiles: string[] | null }> {
    const row = await this.counselors
      .createQueryBuilder('c')
      .addSelect('c.certNoEnc')
      .where('c.counselorId = :counselorId', { counselorId })
      .getOne();
    if (!row) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '咨询师不存在', 404);
    }
    await this.audit.record({
      actor: operator.sub,
      action: 'counselor.credential_viewed',
      result: 'success',
      tenantId: operator.tid,
      target: counselorId,
      ...meta,
    });
    return {
      certNo: row.certNoEnc ? this.crypto.decrypt(row.certNoEnc) : null,
      certFiles: row.certFiles,
    };
  }

  /** 审核通过（A1-03）：建租户 → 补身份 → 授角色 → 生效中 → 通知 */
  async approve(
    counselorId: string,
    dto: ReviewCounselorDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizCounselor> {
    const counselor = await this.detail(counselorId);
    if (counselor.status !== 'pending') {
      throw new BusinessException(ErrorCode.COUNSELOR_STATUS_INVALID, '仅待审核状态可通过', 409, {
        status: counselor.status,
      });
    }
    const tenant = await this.tenantService.createForCounselor(counselor.userId, `${counselor.realName}的咨询室`);
    await this.userService.ensureIdentity(counselor.userId, 'counselor', tenant.tenantId, counselor.counselorId);
    await this.permissionService.assignRoles(counselor.userId, tenant.tenantId, ['external_counselor']);

    counselor.tenantId = tenant.tenantId;
    counselor.status = 'active';
    counselor.isListed = true;
    counselor.activeAt = new Date();
    counselor.reviewedBy = operator.sub;
    counselor.reviewedAt = new Date();
    counselor.reviewRemark = dto.remark ?? null;
    await this.counselors.save(counselor);

    await this.notifications.push({
      userId: counselor.userId,
      tenantId: tenant.tenantId,
      type: 'counselor_approved',
      title: '入驻审核通过',
      content: '您的咨询师资质已通过审核，可登录咨询师工作台开始服务',
      refType: 'counselor',
      refId: counselor.counselorId,
    });
    await this.audit.record({
      actor: operator.sub,
      action: 'counselor.approved',
      result: 'success',
      tenantId: operator.tid,
      target: counselorId,
      before: { status: 'pending' },
      after: { status: 'active', tenantId: tenant.tenantId },
      ...meta,
    });
    return counselor;
  }

  async reject(
    counselorId: string,
    dto: ReviewCounselorDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizCounselor> {
    const counselor = await this.detail(counselorId);
    if (counselor.status !== 'pending') {
      throw new BusinessException(ErrorCode.COUNSELOR_STATUS_INVALID, '仅待审核状态可驳回', 409);
    }
    if (!dto.remark) {
      throw new BusinessException(ErrorCode.PARAM_MISSING, '驳回必须填写审核意见');
    }
    counselor.status = 'rejected';
    counselor.reviewedBy = operator.sub;
    counselor.reviewedAt = new Date();
    counselor.reviewRemark = dto.remark;
    counselor.isListed = false;
    await this.counselors.save(counselor);
    await this.notifications.push({
      userId: counselor.userId,
      tenantId: counselor.tenantId,
      type: 'counselor_rejected',
      title: '入驻审核未通过',
      content: `审核意见：${dto.remark}`,
      refType: 'counselor',
      refId: counselor.counselorId,
    });
    await this.audit.record({
      actor: operator.sub,
      action: 'counselor.rejected',
      result: 'success',
      tenantId: operator.tid,
      target: counselorId,
      after: { status: 'rejected', remark: dto.remark },
      ...meta,
    });
    return counselor;
  }

  /** 停用/恢复（Z6）：停用即时下架首页展示 */
  async setSuspended(
    counselorId: string,
    dto: SuspendCounselorDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizCounselor> {
    const counselor = await this.detail(counselorId);
    if (dto.action === 'suspend') {
      if (counselor.status !== 'active') {
        throw new BusinessException(ErrorCode.COUNSELOR_STATUS_INVALID, '仅生效中咨询师可停用', 409);
      }
      counselor.status = 'suspended';
      counselor.isListed = false;
    } else {
      if (counselor.status !== 'suspended') {
        throw new BusinessException(ErrorCode.COUNSELOR_STATUS_INVALID, '仅已停用咨询师可恢复', 409);
      }
      counselor.status = 'active';
      counselor.isListed = true;
      counselor.activeAt = new Date();
    }
    await this.counselors.save(counselor);
    await this.audit.record({
      actor: operator.sub,
      action: dto.action === 'suspend' ? 'counselor.suspended' : 'counselor.resumed',
      result: 'success',
      tenantId: operator.tid,
      target: counselorId,
      after: { status: counselor.status, remark: dto.remark ?? null },
      ...meta,
    });
    return counselor;
  }

  // ---------------- 服务上架（Z7） ----------------

  async myOfferings(principal: AuthPrincipal): Promise<BizServiceOffering[]> {
    const counselor = await this.counselors.findOne({ where: { userId: principal.sub } });
    if (!counselor) {
      return [];
    }
    return this.offerings.find({
      where: { counselorId: counselor.counselorId },
      order: { createdAt: 'DESC' },
    });
  }

  async createOffering(
    dto: CreateOfferingDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizServiceOffering> {
    const counselor = await this.requireActive(principal);
    const offering = await this.offerings.save(
      this.offerings.create({
        offeringId: generateId(IdPrefix.offering),
        tenantId: counselor.tenantId,
        counselorId: counselor.counselorId,
        title: dto.title,
        type: dto.type ?? 'single',
        durationMin: dto.durationMin ?? 50,
        priceCent: dto.priceCent,
        originalPriceCent: dto.originalPriceCent ?? null,
        description: dto.description ?? null,
        coverUrl: dto.coverUrl ?? null,
        tags: dto.tags ?? null,
        status: 'draft',
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'offering.created',
      result: 'success',
      tenantId: counselor.tenantId,
      target: offering.offeringId,
      after: { title: offering.title, priceCent: offering.priceCent },
      ...meta,
    });
    return offering;
  }

  async updateOffering(
    offeringId: string,
    dto: UpdateOfferingDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizServiceOffering> {
    const counselor = await this.requireActive(principal);
    const offering = await this.ownOffering(offeringId, counselor.counselorId);
    if (offering.status === 'pending') {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '审核中不可修改', 409);
    }
    Object.assign(offering, {
      title: dto.title ?? offering.title,
      type: dto.type ?? offering.type,
      durationMin: dto.durationMin ?? offering.durationMin,
      priceCent: dto.priceCent ?? offering.priceCent,
      originalPriceCent: dto.originalPriceCent ?? offering.originalPriceCent,
      description: dto.description ?? offering.description,
      coverUrl: dto.coverUrl ?? offering.coverUrl,
      tags: dto.tags ?? offering.tags,
      status: offering.status === 'approved' ? 'pending' : offering.status,
    });
    await this.offerings.save(offering);
    await this.audit.record({
      actor: principal.sub,
      action: 'offering.updated',
      result: 'success',
      tenantId: counselor.tenantId,
      target: offeringId,
      after: { ...dto },
      ...meta,
    });
    return offering;
  }

  async submitOffering(offeringId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizServiceOffering> {
    const counselor = await this.requireActive(principal);
    const offering = await this.ownOffering(offeringId, counselor.counselorId);
    if (!['draft', 'rejected', 'offline'].includes(offering.status)) {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '当前状态不可提交审核', 409);
    }
    offering.status = 'pending';
    await this.offerings.save(offering);
    await this.audit.record({
      actor: principal.sub,
      action: 'offering.submitted',
      result: 'success',
      tenantId: counselor.tenantId,
      target: offeringId,
      after: { status: 'pending' },
      ...meta,
    });
    return offering;
  }

  async offlineOffering(offeringId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizServiceOffering> {
    const counselor = await this.requireActive(principal);
    const offering = await this.ownOffering(offeringId, counselor.counselorId);
    offering.status = 'offline';
    await this.offerings.save(offering);
    await this.audit.record({
      actor: principal.sub,
      action: 'offering.offlined',
      result: 'success',
      tenantId: counselor.tenantId,
      target: offeringId,
      ...meta,
    });
    return offering;
  }

  async listOfferings(query: ListOfferingsQueryDto): Promise<PageResult<BizServiceOffering>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.offerings.createQueryBuilder('o');
    if (query.status) {
      qb.andWhere('o.status = :status', { status: query.status });
    }
    if (query.counselorId) {
      qb.andWhere('o.counselorId = :counselorId', { counselorId: query.counselorId });
    }
    if (query.keyword) {
      qb.andWhere('o.title LIKE :kw', { kw: `%${query.keyword}%` });
    }
    const [items, total] = await qb
      .orderBy('o.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async reviewOffering(
    offeringId: string,
    action: 'approve' | 'reject' | 'offline',
    dto: ReviewOfferingDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizServiceOffering> {
    const offering = await this.offerings.findOne({ where: { offeringId } });
    if (!offering) {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '服务不存在', 404);
    }
    if (action === 'approve' && offering.status !== 'pending') {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '仅待审核服务可通过', 409);
    }
    if (action === 'reject' && offering.status !== 'pending') {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '仅待审核服务可驳回', 409);
    }
    offering.status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'offline';
    offering.reviewRemark = dto.remark ?? null;
    offering.reviewedBy = operator.sub;
    offering.reviewedAt = new Date();
    await this.offerings.save(offering);
    const counselor = await this.counselors.findOne({ where: { counselorId: offering.counselorId } });
    if (counselor) {
      await this.notifications.push({
        userId: counselor.userId,
        tenantId: offering.tenantId,
        type: 'offering_reviewed',
        title: action === 'approve' ? '服务已上架' : '服务审核未通过',
        content:
          action === 'approve'
            ? `「${offering.title}」已通过审核并上架`
            : `「${offering.title}」${action === 'reject' ? '审核未通过' : '已被下架'}${dto.remark ? `：${dto.remark}` : ''}`,
        refType: 'offering',
        refId: offering.offeringId,
      });
    }
    await this.audit.record({
      actor: operator.sub,
      action: `offering.${action}`,
      result: 'success',
      tenantId: operator.tid,
      target: offeringId,
      after: { status: offering.status, remark: dto.remark ?? null },
      ...meta,
    });
    return offering;
  }

  /** C 端服务列表（仅已审核通过） */
  async publicServices(options: {
    counselorId?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PageResult<BizServiceOffering>> {
    const { page, pageSize } = normalizePage(options.page, options.pageSize);
    const qb = this.offerings
      .createQueryBuilder('o')
      .where('o.status = :status', { status: 'approved' })
      .andWhere('o.deletedAt IS NULL');
    if (options.counselorId) {
      qb.andWhere('o.counselorId = :counselorId', { counselorId: options.counselorId });
    }
    const [items, total] = await qb
      .orderBy('o.salesCount', 'DESC')
      .addOrderBy('o.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  /** C 端首页咨询师卡片（C4）：仅生效中且已上架 */
  async publicCounselors(): Promise<
    {
      counselorId: string;
      realName: string;
      avatarUrl: string | null;
      title: string | null;
      style: string | null;
      years: number;
      tags: string[] | null;
      rating: number;
      orderCount: number;
      intro: string | null;
      /** 对接二维码：仅在总开关开启 + 已书面授权 + 已配置图片时下发，否则为 null */
      contactQrUrl: string | null;
    }[]
  > {
    const contactQrEnabled = this.config.get<boolean>('compliance.contactQr') ?? false;
    const rows = await this.counselors.find({
      where: { status: In(['active', 'approved']), isListed: true },
      order: { orderCount: 'DESC', rating: 'DESC' },
      take: 20,
    });
    return rows.map((row) => ({
      counselorId: row.counselorId,
      realName: row.realName,
      avatarUrl: row.avatarUrl,
      title: row.title,
      style: row.style,
      years: row.years,
      tags: row.tags,
      rating: row.rating,
      orderCount: row.orderCount,
      intro: row.intro,
      contactQrUrl:
        contactQrEnabled && row.contactQrConsent && row.contactQrUrl ? row.contactQrUrl : null,
    }));
  }

  private async requireActive(principal: AuthPrincipal): Promise<BizCounselor> {
    const counselor = await this.counselors.findOne({ where: { userId: principal.sub } });
    if (!counselor) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '咨询师档案不存在', 404);
    }
    if (counselor.status !== 'active' && counselor.status !== 'approved') {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_ACTIVE, '资质未生效，暂不可操作', 403);
    }
    return counselor;
  }

  private async ownOffering(offeringId: string, counselorId: string): Promise<BizServiceOffering> {
    const offering = await this.offerings.findOne({ where: { offeringId } });
    if (!offering) {
      throw new BusinessException(ErrorCode.BUSINESS_ERROR, '服务不存在', 404);
    }
    if (offering.counselorId !== counselorId) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作他人服务', 403);
    }
    return offering;
  }
}
