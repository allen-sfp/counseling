import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { DataSource, In, Repository } from 'typeorm';
import { CacheKeys } from '../../common/constants/cache-keys';
import { ErrorCode } from '../../common/constants/error-code';
import { SYSTEM_ACTOR } from '../../common/constants/platform';
import { CACHE_STORE } from '../../common/constants/tokens';
import { BusinessException } from '../../common/exceptions/business.exception';
import { IdentityType } from '../../common/types/auth-principal';
import { SysMenu } from '../../database/entities/sys-menu.entity';
import { SysPermission } from '../../database/entities/sys-permission.entity';
import { SysResource } from '../../database/entities/sys-resource.entity';
import { SysRolePermission } from '../../database/entities/sys-role-permission.entity';
import { PermissionSystem, SysRole } from '../../database/entities/sys-role.entity';
import { SysUserIdentity } from '../../database/entities/sys-user-identity.entity';
import { SysUserRole } from '../../database/entities/sys-user-role.entity';
import { CacheStore } from '../../infra/cache/cache.interface';
import { AuditService } from '../audit/audit.service';
import { matchResourcePath } from './permission.util';
import { applyPresets } from './registry/apply-presets';
import { DEFAULT_ROLE_BY_IDENTITY, PLATFORM_ADMIN_ROLE } from './registry/presets';

export interface MenuNode {
  code: string;
  name: string;
  path: string;
  icon: string | null;
  sort: number;
  children: MenuNode[];
}

export interface AssignRolesOptions {
  /** 内部兜底授权跳过越权校验（默认角色只授固定基线） */
  trusted?: boolean;
}

const RESOLVE_CACHE_TTL = 60;
const PLATFORM_IDENTITY: IdentityType[] = ['admin', 'operator'];

/**
 * 权限中心核心服务（A1~A6）：
 * - 角色解析带全局版本缓存，授权变更后旧缓存立即失效（A4-05/A5-03）；
 * - 每次请求都按当前角色实时校验，不信任令牌中的历史权限；
 * - 越权分配（A2-03/A2-06）与引用保护（A2-05/A3-05）在此收口。
 */
@Injectable()
export class PermissionService implements OnApplicationBootstrap {
  private readonly logger = new Logger(PermissionService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(SysRole) private readonly roles: Repository<SysRole>,
    @InjectRepository(SysPermission) private readonly permissions: Repository<SysPermission>,
    @InjectRepository(SysRolePermission)
    private readonly rolePermissions: Repository<SysRolePermission>,
    @InjectRepository(SysUserRole) private readonly userRoles: Repository<SysUserRole>,
    @InjectRepository(SysMenu) private readonly menus: Repository<SysMenu>,
    @InjectRepository(SysResource) private readonly resources: Repository<SysResource>,
    @Inject(CACHE_STORE) private readonly cache: CacheStore,
    private readonly audit: AuditService,
  ) {}

  /** 启动即同步预置清单；迁移未执行时只告警不阻断（本地/测试可先起服务再迁移） */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const { changed } = await applyPresets(this.dataSource);
      if (changed) {
        await this.bumpVersion('preset_sync');
      }
      this.logger.log('权限中心预置数据就绪');
    } catch (error) {
      this.logger.warn(`权限中心预置数据同步失败（请确认迁移已执行）：${(error as Error).message}`);
    }
  }

  async currentVersion(): Promise<number> {
    const raw = await this.cache.get(CacheKeys.permissionVersion());
    if (raw) {
      return Number(raw);
    }
    await this.cache.set(CacheKeys.permissionVersion(), '1');
    return 1;
  }

  /** 权限数据变更后调用：全局版本 +1，所有解析缓存自然失效 */
  async bumpVersion(reason: string): Promise<number> {
    const version = await this.cache.incr(CacheKeys.permissionVersion());
    this.logger.log(`权限版本自增 → ${version}（${reason}）`);
    return version;
  }

  /**
   * 当前会话生效的角色码：
   * 平台身份只认 tenant_id='' 的 admin 角色，咨询师只认本租户 counselor 角色，
   * 防止同一账号多身份时跨系统越权。
   */
  async getRoleCodes(userId: string, tenantId: string, identity: IdentityType): Promise<string[]> {
    const system = this.systemOf(identity);
    if (!system) {
      return [];
    }
    const bindings = await this.userRoles.find({ where: { userId } });
    const codes = bindings
      .filter((item) => (system === 'admin' ? item.tenantId === '' : item.tenantId !== '' && item.tenantId === tenantId))
      .map((item) => item.roleCode);
    if (codes.length === 0) {
      return [];
    }
    const roles = await this.roles.find({ where: { roleCode: In(codes), status: 'enabled' } });
    return roles.filter((role) => role.system === system).map((role) => role.roleCode);
  }

  /**
   * 首次登录兜底授权（A1-03）：无任何角色时按身份授予默认预置角色，
   * 已有角色则保持不变。
   */
  async ensureDefaultRole(userId: string, tenantId: string, identity: IdentityType): Promise<string[]> {
    const existing = await this.getRoleCodes(userId, tenantId, identity);
    if (existing.length > 0) {
      return existing;
    }
    const roleCode = DEFAULT_ROLE_BY_IDENTITY[identity];
    if (!roleCode) {
      return [];
    }
    const role = await this.roles.findOne({ where: { roleCode, status: 'enabled' } });
    if (!role) {
      return [];
    }
    const bindingTenant = role.system === 'admin' ? '' : tenantId;
    try {
      await this.userRoles.insert({ userId, roleCode, tenantId: bindingTenant });
    } catch {
      // 并发下唯一键冲突说明已绑定
    }
    await this.bumpVersion('default_role');
    await this.audit.record({
      actor: SYSTEM_ACTOR,
      action: 'perm.default_role_granted',
      result: 'success',
      tenantId: bindingTenant,
      target: userId,
      after: { roleCode, identity },
    });
    return [roleCode];
  }

  /** 角色 → 权限点集合（带版本缓存，A4-05 调整即时生效） */
  async resolvePermissions(roleCodes: string[]): Promise<string[]> {
    if (roleCodes.length === 0) {
      return [];
    }
    const version = await this.currentVersion();
    const key = CacheKeys.permissionResolve(version, this.digestRoles(roleCodes));
    const cached = await this.cache.get(key);
    if (cached) {
      return JSON.parse(cached) as string[];
    }

    const enabledRoles = await this.roles.find({
      where: { roleCode: In(roleCodes), status: 'enabled' },
    });
    const enabledCodes = enabledRoles.map((role) => role.roleCode);
    let permissions: string[] = [];
    if (enabledCodes.length > 0) {
      const rows = await this.rolePermissions.find({ where: { roleCode: In(enabledCodes) } });
      permissions = [...new Set(rows.map((row) => row.permCode))].sort();
    }

    await this.cache.set(key, JSON.stringify(permissions), RESOLVE_CACHE_TTL);
    return permissions;
  }

  /** 当前身份可见菜单树（A4-03）：菜单必须持绑定权限点，父级不可见则整枝隐藏 */
  async menusFor(permissions: string[], system: PermissionSystem): Promise<MenuNode[]> {
    const rows = await this.menus.find({
      where: { system, status: 'enabled' },
      order: { sort: 'ASC' },
    });
    const granted = new Set(permissions);
    const visible = rows.filter((row) => granted.has(row.permCode));

    const nodes = new Map<string, MenuNode>();
    for (const row of visible) {
      nodes.set(row.menuCode, {
        code: row.menuCode,
        name: row.name,
        path: row.path,
        icon: row.icon,
        sort: row.sort,
        children: [],
      });
    }

    const roots: MenuNode[] = [];
    for (const row of visible) {
      const node = nodes.get(row.menuCode) as MenuNode;
      if (row.parentCode) {
        const parent = nodes.get(row.parentCode);
        if (parent) {
          parent.children.push(node);
        }
        continue;
      }
      roots.push(node);
    }
    return roots;
  }

  /** 匹配接口登记（A5-01）：返回 null 表示未登记 */
  async findResource(method: string, path: string): Promise<SysResource | null> {
    const rows = await this.resources.find({ where: { status: 'enabled' } });
    return (
      rows.find(
        (row) => row.method.toUpperCase() === method.toUpperCase() && matchResourcePath(row.path, path),
      ) ?? null
    );
  }

  isPlatformAdmin(roleCodes: string[]): boolean {
    return roleCodes.includes(PLATFORM_ADMIN_ROLE);
  }

  hasAllPermissions(granted: string[], required: string[]): boolean {
    if (required.length === 0) {
      return true;
    }
    if (granted.includes('*')) {
      return true;
    }
    const owned = new Set(granted);
    return required.every((code) => owned.has(code));
  }

  /** A2-06：平台角色只能 all、咨询师角色只能 tenant，不匹配拒绝并留痕 */
  assertScopeMatchesSystem(system: PermissionSystem, dataScope: string): void {
    const matched =
      (system === 'admin' && dataScope === 'all') ||
      (system === 'counselor' && dataScope === 'tenant');
    if (!matched) {
      throw new BusinessException(
        ErrorCode.DATA_SCOPE_MISMATCH,
        '数据范围与角色所属系统不匹配',
        400,
        { system, dataScope },
      );
    }
  }

  /** 用户可承接的角色：身份与角色系统必须匹配（A2-06） */
  async assertRoleAssignable(userId: string, roleCodes: string[]): Promise<SysRole[]> {
    if (roleCodes.length === 0) {
      return [];
    }
    const roles = await this.roles.find({ where: { roleCode: In(roleCodes) } });
    if (roles.length !== roleCodes.length) {
      throw new BusinessException(ErrorCode.ROLE_NOT_FOUND, '角色不存在');
    }
    const disabled = roles.find((role) => role.status !== 'enabled');
    if (disabled) {
      throw new BusinessException(ErrorCode.ROLE_NOT_FOUND, `角色 ${disabled.name} 已停用`);
    }

    const identities = await this.dataSource
      .getRepository(SysUserIdentity)
      .find({ where: { userId } });
    const hasPlatform = identities.some((item) => PLATFORM_IDENTITY.includes(item.identityType));
    const hasCounselor = identities.some((item) => item.identityType === 'counselor');

    for (const role of roles) {
      if (role.system === 'admin' && !hasPlatform) {
        throw new BusinessException(
          ErrorCode.DATA_SCOPE_MISMATCH,
          `账号缺少平台身份，不能分配角色 ${role.name}`,
          400,
          { roleCode: role.roleCode },
        );
      }
      if (role.system === 'counselor' && !hasCounselor) {
        throw new BusinessException(
          ErrorCode.USER_ROLE_MISMATCH,
          `账号缺少咨询师身份，不能分配角色 ${role.name}`,
          400,
          { roleCode: role.roleCode },
        );
      }
    }
    return roles;
  }

  /** A2-03：操作者不得授予超出自身权限的权限点（平台管理员天然全量） */
  async assertNoEscalation(operatorRoles: string[], permissionCodes: string[]): Promise<void> {
    if (permissionCodes.length === 0 || this.isPlatformAdmin(operatorRoles)) {
      return;
    }
    const owned = new Set(await this.resolvePermissions(operatorRoles));
    const exceeding = permissionCodes.filter((code) => !owned.has(code));
    if (exceeding.length > 0) {
      throw new BusinessException(
        ErrorCode.PRIVILEGE_ESCALATION,
        '授予的权限不能超出操作者自身权限',
        403,
        { exceeding },
      );
    }
  }

  /**
   * 全量替换用户在某租户下的角色绑定：
   * 平台角色 tenant_id=''，咨询师角色 tenant_id=当前租户。
   */
  async assignRoles(
    userId: string,
    tenantId: string,
    roleCodes: string[],
    options: AssignRolesOptions = {},
  ): Promise<string[]> {
    const unique = [...new Set(roleCodes)];
    const roles = await this.assertRoleAssignable(userId, unique);

    const platformRoles = roles.filter((role) => role.system === 'admin').map((role) => role.roleCode);
    const tenantRoles = roles.filter((role) => role.system === 'counselor').map((role) => role.roleCode);
    if (tenantRoles.length > 0 && !tenantId) {
      throw new BusinessException(
        ErrorCode.USER_ROLE_MISMATCH,
        '咨询师角色必须绑定到具体租户',
        400,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SysUserRole);
      await repository.delete({ userId, tenantId: '' });
      await repository.delete({ userId, tenantId });
      const rows = [
        ...platformRoles.map((roleCode) => ({ userId, roleCode, tenantId: '' })),
        ...tenantRoles.map((roleCode) => ({ userId, roleCode, tenantId })),
      ];
      if (rows.length > 0) {
        await repository.insert(rows);
      }
    });

    if (!options.trusted) {
      await this.bumpVersion('assign_roles');
    }
    return unique;
  }

  /** 权限点是否被角色/菜单/资源引用（A3-05 引用保护） */
  async isPermissionInUse(permCode: string): Promise<boolean> {
    const [roleCount, menuCount, resourceCount] = await Promise.all([
      this.rolePermissions.count({ where: { permCode } }),
      this.menus.count({ where: { permCode } }),
      this.resources.count({ where: { permCode } }),
    ]);
    return roleCount + menuCount + resourceCount > 0;
  }

  /** 角色是否仍有用户绑定（A2-05 引用保护） */
  async isRoleInUse(roleCode: string): Promise<boolean> {
    const count = await this.userRoles.count({ where: { roleCode } });
    return count > 0;
  }

  systemOf(identity: IdentityType): PermissionSystem | null {
    if (identity === 'admin' || identity === 'operator') {
      return 'admin';
    }
    if (identity === 'counselor') {
      return 'counselor';
    }
    return null;
  }

  listPermissions(filter: { system?: PermissionSystem; level?: 'menu' | 'action' }): Promise<SysPermission[]> {
    const where: Record<string, unknown> = {};
    if (filter.system) {
      where.system = filter.system;
    }
    if (filter.level) {
      where.level = filter.level;
    }
    return this.permissions.find({ where, order: { system: 'ASC', level: 'ASC', permCode: 'ASC' } });
  }

  private digestRoles(roleCodes: string[]): string {
    return createHash('md5').update([...roleCodes].sort().join(',')).digest('hex').slice(0, 16);
  }
}
