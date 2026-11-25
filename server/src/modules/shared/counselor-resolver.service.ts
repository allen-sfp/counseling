import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { BizCounselor } from '../../database/entities/business-counselor.entities';

/**
 * 咨询师上下文（Z 端通用）：JWT 只带 user_id，
 * 业务上还要拿到 counselor_id 与租户，并校验资质处于可用状态。
 */
@Injectable()
export class CounselorResolver {
  constructor(
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
  ) {}

  findByUserId(userId: string): Promise<BizCounselor | null> {
    return this.counselors.findOne({ where: { userId } });
  }

  async resolve(principal: AuthPrincipal): Promise<BizCounselor | null> {
    return this.findByUserId(principal.sub);
  }

  /** 要求资质已通过且未停用（G-03 状态机终态） */
  async require(principal: AuthPrincipal): Promise<BizCounselor> {
    const counselor = await this.findByUserId(principal.sub);
    if (!counselor) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '咨询师档案不存在，请先提交入驻资料', 404);
    }
    if (counselor.status !== 'active' && counselor.status !== 'approved') {
      throw new BusinessException(
        ErrorCode.COUNSELOR_NOT_ACTIVE,
        '咨询师资质未生效，请等待审核通过或续期',
        403,
        { status: counselor.status },
      );
    }
    return counselor;
  }

  async counselorId(principal: AuthPrincipal): Promise<string> {
    return (await this.require(principal)).counselorId;
  }
}
