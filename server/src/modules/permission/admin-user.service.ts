import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CryptoService } from '../../common/security/crypto.service';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { SysUserIdentity } from '../../database/entities/sys-user-identity.entity';
import { SysUserRole } from '../../database/entities/sys-user-role.entity';
import { SysUser } from '../../database/entities/sys-user.entity';
import { TokenService } from '../../infra/token/token.service';
import { AuditService } from '../audit/audit.service';
import { UserService } from '../user/user.service';
import {
  CreateAdminUserDto,
  ListAdminUsersQueryDto,
  UpdateAdminUserRolesDto,
} from './dto/permission.dto';
import { PermissionService } from './permission.service';
import { DEFAULT_ROLE_BY_IDENTITY } from './registry/presets';

export interface AdminUserView {
  userId: string;
  nickname: string | null;
  phoneMasked: string | null;
  status: string;
  identityType: string;
  roles: string[];
  lastLoginAt: Date | null;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

const BACKEND_IDENTITIES = ['admin', 'operator'] as const;

/**
 * 后台账号管理（A1）：
 * - 开通账号幂等建号并授予角色（A1-02/A1-03），审计留痕（A1-04）；
 * - 停用即时拒绝访问（A1-05），通过令牌停用标记实现；
 * - 分配角色受数据范围匹配（A2-06）与操作者权限上限（A2-03）约束。
 */
@Injectable()
export class AdminUserService {
  constructor(
    @InjectRepository(SysUser) private readonly users: Repository<SysUser>,
    @InjectRepository(SysUserIdentity) private readonly identities: Repository<SysUserIdentity>,
    @InjectRepository(SysUserRole) private readonly userRoles: Repository<SysUserRole>,
    private readonly userService: UserService,
    private readonly permissionService: PermissionService,
    private readonly tokenService: TokenService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
  ) {}

  async list(query: ListAdminUsersQueryDto): Promise<PageResult<AdminUserView>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const qb = this.users
      .createQueryBuilder('u')
      .where(
        'EXISTS (SELECT 1 FROM sys_user_identity i WHERE i.user_id = u.userId AND i.identity_type IN (:...identityTypes))',
        { identityTypes: [...BACKEND_IDENTITIES] },
      );
    if (query.status) {
      qb.andWhere('u.status = :status', { status: query.status });
    }
    if (query.keyword) {
      if (/^1[3-9]\d{9}$/.test(query.keyword)) {
        qb.andWhere('(u.phoneHash = :hash OR u.nickname LIKE :kw)', {
          hash: this.crypto.hash(query.keyword),
          kw: `%${query.keyword}%`,
        });
      } else {
        qb.andWhere('(u.nickname LIKE :kw OR u.userId = :uid)', {
          kw: `%${query.keyword}%`,
          uid: query.keyword,
        });
      }
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy('u.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();
    if (rows.length === 0) {
      return { items: [], total, page, pageSize };
    }

    const userIds = rows.map((row) => row.userId);
    const identities = await this.identities.find({
      where: { userId: In(userIds), identityType: In([...BACKEND_IDENTITIES]) },
    });
    const bindings = await this.userRoles.find({ where: { userId: In(userIds), tenantId: '' } });

    const items: AdminUserView[] = [];
    for (const user of rows) {
      const identity = identities.find((item) => item.userId === user.userId);
      items.push({
        userId: user.userId,
        nickname: user.nickname,
        phoneMasked: await this.userService.getMaskedPhone(user.userId),
        status: user.status,
        identityType: identity?.identityType ?? 'operator',
        roles: bindings.filter((item) => item.userId === user.userId).map((item) => item.roleCode),
        lastLoginAt: identity?.lastLoginAt ?? null,
      });
    }
    return { items, total, page, pageSize };
  }

  /** 开通后台账号（A1-03）：驻地入驻流程与人工开通共用此入口 */
  async create(
    dto: CreateAdminUserDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<AdminUserView> {
    const { user, isNew } = await this.userService.ensureUserByPhone(dto.phone, dto.nickname ?? null);
    const existingIdentities = await this.userService.listIdentities(user.userId);
    const alreadyBackend = existingIdentities.some((item) =>
      (BACKEND_IDENTITIES as readonly string[]).includes(item.identityType),
    );
    if (alreadyBackend) {
      throw new BusinessException(ErrorCode.ADMIN_ACCOUNT_EXISTS, '该手机号已开通后台账号', 409, {
        userId: user.userId,
      });
    }

    await this.userService.ensureIdentity(user.userId, dto.identityType);

    const roles =
      dto.roles && dto.roles.length > 0
        ? dto.roles
        : [DEFAULT_ROLE_BY_IDENTITY[dto.identityType]].filter((code): code is string => !!code);
    await this.assertGrantable(operator, roles);
    await this.permissionService.assignRoles(user.userId, '', roles);

    await this.audit.record({
      actor: operator.sub,
      action: 'perm.admin_user_created',
      result: 'success',
      tenantId: operator.tid,
      target: user.userId,
      after: { phone: this.crypto.maskPhone(dto.phone), identityType: dto.identityType, roles, isNew },
      ...meta,
    });
    return (await this.detail(user.userId)) as AdminUserView;
  }

  /** 停用/启用账号（A1-05）：停用即写令牌停用标记，守卫下一请求即拒绝 */
  async updateStatus(
    userId: string,
    status: 'active' | 'disabled',
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<AdminUserView> {
    if (userId === operator.sub) {
      throw new BusinessException(ErrorCode.SELF_OPERATION_FORBIDDEN, '不能停用或启用当前登录账号', 400);
    }
    const before = await this.detail(userId);
    if (!before) {
      throw new BusinessException(ErrorCode.USER_NOT_FOUND, '后台账号不存在', 404);
    }
    await this.userService.setStatus(userId, status);
    if (status === 'disabled') {
      await this.tokenService.markUserDisabled(userId);
    } else {
      await this.tokenService.clearUserDisabled(userId);
    }
    await this.audit.record({
      actor: operator.sub,
      action: status === 'disabled' ? 'perm.admin_user_disabled' : 'perm.admin_user_enabled',
      result: 'success',
      tenantId: operator.tid,
      target: userId,
      before: before ? { status: before.status } : null,
      after: { status },
      ...meta,
    });
    return (await this.detail(userId)) as AdminUserView;
  }

  /** 调整账号角色（A2-03/A2-06）：全量替换，平台级绑定 */
  async updateRoles(
    userId: string,
    dto: UpdateAdminUserRolesDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<AdminUserView> {
    const before = await this.detail(userId);
    if (!before) {
      throw new BusinessException(ErrorCode.USER_NOT_FOUND, '后台账号不存在', 404);
    }
    await this.assertGrantable(operator, dto.roles);
    await this.permissionService.assignRoles(userId, '', dto.roles);
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.admin_user_roles_updated',
      result: 'success',
      tenantId: operator.tid,
      target: userId,
      before: { roles: before.roles },
      after: { roles: dto.roles },
      ...meta,
    });
    return (await this.detail(userId)) as AdminUserView;
  }

  private async detail(userId: string): Promise<AdminUserView | null> {
    const [user, identities, bindings] = await Promise.all([
      this.userService.findById(userId),
      this.identities.find({ where: { userId, identityType: In([...BACKEND_IDENTITIES]) } }),
      this.userRoles.find({ where: { userId, tenantId: '' } }),
    ]);
    if (!user || identities.length === 0) {
      return null;
    }
    return {
      userId: user.userId,
      nickname: user.nickname,
      phoneMasked: await this.userService.getMaskedPhone(userId),
      status: user.status,
      identityType: identities[0].identityType,
      roles: bindings.map((item) => item.roleCode),
      lastLoginAt: identities[0].lastLoginAt ?? null,
    };
  }

  /** A2-03：待分配角色的权限并集不得超出操作者当前权限 */
  private async assertGrantable(operator: AuthPrincipal, roleCodes: string[]): Promise<void> {
    if (roleCodes.length === 0) {
      return;
    }
    const operatorRoles = await this.permissionService.getRoleCodes(
      operator.sub,
      operator.tid,
      operator.ident,
    );
    const grantedPermissions = await this.permissionService.resolvePermissions(roleCodes);
    await this.permissionService.assertNoEscalation(operatorRoles, grantedPermissions);
  }
}
