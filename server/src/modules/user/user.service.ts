import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CryptoService } from '../../common/security/crypto.service';
import { IdentityType } from '../../common/types/auth-principal';
import { ErrorCode } from '../../common/constants/error-code';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { BusinessException } from '../../common/exceptions/business.exception';
import { SysUserIdentity } from '../../database/entities/sys-user-identity.entity';
import { SysUser } from '../../database/entities/sys-user.entity';

export interface CreateClientUserInput {
  openid: string;
  unionId?: string | null;
  nickname?: string | null;
  avatarUrl?: string | null;
}

/**
 * 用户主数据服务（G-26~G-30）：
 * 所有 user_id 的创建、手机号绑定与冲突判定收敛在这里，
 * 其他模块不得自建用户表（PRD 2.2）。
 */
@Injectable()
export class UserService {
  constructor(
    @InjectRepository(SysUser) private readonly users: Repository<SysUser>,
    @InjectRepository(SysUserIdentity) private readonly identities: Repository<SysUserIdentity>,
    private readonly crypto: CryptoService,
  ) {}

  findById(userId: string): Promise<SysUser | null> {
    return this.users.findOne({ where: { userId } });
  }

  findByOpenId(openid: string): Promise<SysUser | null> {
    return this.users.findOne({ where: { openid } });
  }

  findByPhone(phone: string): Promise<SysUser | null> {
    return this.users.findOne({ where: { phoneHash: this.crypto.hash(phone) } });
  }

  /** 手机号脱敏展示（技术方案 7.3），需显式取出密文列 */
  async getMaskedPhone(userId: string): Promise<string | null> {
    const row = await this.users
      .createQueryBuilder('u')
      .addSelect('u.phoneEnc')
      .where('u.userId = :userId', { userId })
      .getOne();
    if (!row?.phoneEnc) {
      return null;
    }
    return this.crypto.maskPhone(this.crypto.decrypt(row.phoneEnc));
  }

  /**
   * 首次微信登录创建用户（G-27）。
   * openid 唯一索引兜底并发：重复插入时回读已存在账号。
   */
  async createClientUser(input: CreateClientUserInput): Promise<{ user: SysUser; isNew: boolean }> {
    const existing = await this.findByOpenId(input.openid);
    if (existing) {
      return { user: existing, isNew: false };
    }

    const user = this.users.create({
      userId: generateId(IdPrefix.user),
      openid: input.openid,
      unionId: input.unionId ?? null,
      nickname: input.nickname ?? null,
      avatarUrl: input.avatarUrl ?? null,
      status: 'active',
    });

    try {
      await this.users.save(user);
      await this.ensureIdentity(user.userId, 'client');
      return { user, isNew: true };
    } catch (error) {
      const duplicated = await this.findByOpenId(input.openid);
      if (duplicated) {
        return { user: duplicated, isNew: false };
      }
      throw error;
    }
  }

  /**
   * 手机号绑定（G-27/G-30）：
   * 一号一账号，命中他人账号时拒绝并提示人工核实，不做自动合并。
   */
  async bindPhone(userId: string, phone: string): Promise<SysUser> {
    const user = await this.findById(userId);
    if (!user) {
      throw new BusinessException(ErrorCode.USER_NOT_FOUND, '用户不存在');
    }

    const phoneHash = this.crypto.hash(phone);
    const occupied = await this.users.findOne({ where: { phoneHash } });
    if (occupied && occupied.userId !== userId) {
      throw new BusinessException(
        ErrorCode.PHONE_ALREADY_BOUND,
        '该手机号已绑定其他账号，请联系人工核实',
        409,
      );
    }

    if (user.phoneHash === phoneHash) {
      return user;
    }

    await this.users.update(
      { userId },
      { phoneHash, phoneEnc: this.crypto.encrypt(phone) },
    );

    return (await this.findById(userId)) as SysUser;
  }

  /**
   * 后台账号开通（A1-03）：按手机号幂等建号；已有账号只补登记，不做合并。
   */
  async ensureUserByPhone(phone: string, nickname?: string | null): Promise<{ user: SysUser; isNew: boolean }> {
    const existing = await this.findByPhone(phone);
    if (existing) {
      if (nickname && !existing.nickname) {
        await this.users.update({ userId: existing.userId }, { nickname });
        existing.nickname = nickname;
      }
      return { user: existing, isNew: false };
    }
    const user = this.users.create({
      userId: generateId(IdPrefix.user),
      phoneHash: this.crypto.hash(phone),
      phoneEnc: this.crypto.encrypt(phone),
      nickname: nickname ?? null,
      status: 'active',
    });
    try {
      await this.users.save(user);
      return { user, isNew: true };
    } catch (error) {
      const duplicated = await this.findByPhone(phone);
      if (duplicated) {
        return { user: duplicated, isNew: false };
      }
      throw error;
    }
  }

  /** 账号启停（A1-05）：即时生效由令牌侧停用标记配合完成 */
  async setStatus(userId: string, status: 'active' | 'disabled'): Promise<void> {
    await this.users.update({ userId }, { status });
  }

  async listIdentities(userId: string): Promise<SysUserIdentity[]> {
    return this.identities.find({ where: { userId }, order: { id: 'ASC' } });
  }

  async findIdentity(
    userId: string,
    identityType: IdentityType,
    tenantId = '',
  ): Promise<SysUserIdentity | null> {
    return this.identities.findOne({ where: { userId, identityType, tenantId } });
  }

  /** 幂等补建身份：并发下依赖唯一索引，不抛错 */
  async ensureIdentity(
    userId: string,
    identityType: IdentityType,
    tenantId = '',
    counselorId: string | null = null,
  ): Promise<void> {
    const existing = await this.findIdentity(userId, identityType, tenantId);
    if (existing) {
      return;
    }
    try {
      await this.identities.insert({
        userId,
        identityType,
        tenantId,
        counselorId,
      });
    } catch {
      // 唯一键冲突说明已被并发创建，忽略
    }
  }

  async touchIdentityLogin(userId: string, identityType: IdentityType, tenantId = ''): Promise<void> {
    await this.identities.update(
      { userId, identityType, tenantId },
      { lastLoginAt: new Date() },
    );
  }
}
