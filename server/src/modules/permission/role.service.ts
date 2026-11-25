import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { SysPermission } from '../../database/entities/sys-permission.entity';
import { SysRolePermission } from '../../database/entities/sys-role-permission.entity';
import { PermissionSystem, SysRole } from '../../database/entities/sys-role.entity';
import { SysUserRole } from '../../database/entities/sys-user-role.entity';
import { AuditService } from '../audit/audit.service';
import { CreateRoleDto, UpdateRoleDto } from './dto/permission.dto';
import { PermissionService } from './permission.service';

export interface RoleView {
  code: string;
  name: string;
  dataScope: string;
  system: PermissionSystem;
  builtIn: boolean;
  description: string | null;
  status: string;
  permissionCount: number;
  userCount: number;
}

export interface RoleDetailView extends RoleView {
  permissions: string[];
}

/**
 * 角色管理（A2）：预置角色不可删（A2-04），被引用不可删（A2-05），
 * 授权不得超越操作者自身（A2-03），数据范围必须与系统匹配（A2-06）。
 */
@Injectable()
export class RoleService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(SysRole) private readonly roles: Repository<SysRole>,
    @InjectRepository(SysRolePermission)
    private readonly rolePermissions: Repository<SysRolePermission>,
    @InjectRepository(SysPermission) private readonly permissions: Repository<SysPermission>,
    @InjectRepository(SysUserRole) private readonly userRoles: Repository<SysUserRole>,
    private readonly permissionService: PermissionService,
    private readonly audit: AuditService,
  ) {}

  async list(system?: PermissionSystem): Promise<RoleView[]> {
    const roles = await this.roles.find({
      where: system ? { system } : {},
      order: { builtIn: 'DESC', roleCode: 'ASC' },
    });
    if (roles.length === 0) {
      return [];
    }

    const permCounts = await this.rolePermissions
      .createQueryBuilder('rp')
      .select('rp.role_code', 'roleCode')
      .addSelect('COUNT(1)', 'count')
      .groupBy('rp.role_code')
      .getRawMany<{ roleCode: string; count: string }>();
    const userCounts = await this.userRoles
      .createQueryBuilder('ur')
      .select('ur.role_code', 'roleCode')
      .addSelect('COUNT(1)', 'count')
      .groupBy('ur.role_code')
      .getRawMany<{ roleCode: string; count: string }>();

    const permMap = new Map(permCounts.map((row) => [row.roleCode, Number(row.count)]));
    const userMap = new Map(userCounts.map((row) => [row.roleCode, Number(row.count)]));

    return roles.map((role) => this.toView(role, permMap.get(role.roleCode) ?? 0, userMap.get(role.roleCode) ?? 0));
  }

  async detail(code: string): Promise<RoleDetailView> {
    const role = await this.requireRole(code);
    const rows = await this.rolePermissions.find({ where: { roleCode: code } });
    const view = this.toView(role, rows.length, await this.userRoles.count({ where: { roleCode: code } }));
    return { ...view, permissions: rows.map((row) => row.permCode).sort() };
  }

  async create(dto: CreateRoleDto, operator: AuthPrincipal, meta: RequestMeta): Promise<RoleDetailView> {
    this.permissionService.assertScopeMatchesSystem(dto.system, dto.dataScope);

    const existing = await this.roles.findOne({ where: { roleCode: dto.code } });
    if (existing) {
      throw new BusinessException(ErrorCode.ROLE_CODE_EXISTS, '角色码已存在', 409);
    }

    const permissionCodes = dto.permissions ?? [];
    await this.assertPermissionsExist(permissionCodes);
    await this.assertNoEscalation(operator, permissionCodes);

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(SysRole).insert({
        roleCode: dto.code,
        name: dto.name,
        system: dto.system,
        dataScope: dto.dataScope,
        builtIn: 0,
        description: dto.description ?? null,
        status: 'enabled',
      });
      if (permissionCodes.length > 0) {
        await manager
          .getRepository(SysRolePermission)
          .insert(permissionCodes.map((permCode) => ({ roleCode: dto.code, permCode })));
      }
    });

    await this.permissionService.bumpVersion('role_created');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.role_created',
      result: 'success',
      tenantId: operator.tid,
      target: dto.code,
      after: { ...dto, permissions: permissionCodes },
      ...meta,
    });
    return this.detail(dto.code);
  }

  async update(
    code: string,
    dto: UpdateRoleDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<RoleDetailView> {
    const role = await this.requireRole(code);

    if (dto.dataScope && dto.dataScope !== role.dataScope) {
      if (role.builtIn === 1) {
        throw new BusinessException(
          ErrorCode.ROLE_BUILT_IN_PROTECTED,
          '预置角色的数据范围不允许修改',
          400,
        );
      }
      this.permissionService.assertScopeMatchesSystem(role.system, dto.dataScope);
    }

    const before = { name: role.name, dataScope: role.dataScope, description: role.description };
    await this.roles.update(
      { roleCode: code },
      {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.dataScope && role.builtIn !== 1 ? { dataScope: dto.dataScope } : {}),
      },
    );
    await this.permissionService.bumpVersion('role_updated');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.role_updated',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before,
      after: { ...before, ...dto },
      ...meta,
    });
    return this.detail(code);
  }

  async remove(code: string, operator: AuthPrincipal, meta: RequestMeta): Promise<void> {
    const role = await this.requireRole(code);
    if (role.builtIn === 1) {
      throw new BusinessException(ErrorCode.ROLE_BUILT_IN_PROTECTED, '预置角色不可删除', 400);
    }
    if (await this.permissionService.isRoleInUse(code)) {
      throw new BusinessException(ErrorCode.ROLE_IN_USE, '角色仍有账号引用，请先解除绑定', 409);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(SysRolePermission).delete({ roleCode: code });
      await manager.getRepository(SysRole).delete({ roleCode: code });
    });

    await this.permissionService.bumpVersion('role_deleted');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.role_deleted',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before: { code: role.roleCode, name: role.name },
      ...meta,
    });
  }

  async setPermissions(
    code: string,
    permissionCodes: string[],
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<RoleDetailView> {
    const role = await this.requireRole(code);
    const unique = [...new Set(permissionCodes)];
    await this.assertPermissionsExist(unique);
    await this.assertNoEscalation(operator, unique);

    const beforeRows = await this.rolePermissions.find({ where: { roleCode: code } });
    const before = beforeRows.map((row) => row.permCode).sort();

    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(SysRolePermission);
      await repository.delete({ roleCode: code });
      if (unique.length > 0) {
        await repository.insert(unique.map((permCode) => ({ roleCode: code, permCode })));
      }
    });

    await this.permissionService.bumpVersion('role_permissions_updated');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.role_permissions_updated',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before: { permissions: before },
      after: { permissions: [...unique].sort(), roleName: role.name },
      ...meta,
    });
    return this.detail(code);
  }

  private async requireRole(code: string): Promise<SysRole> {
    const role = await this.roles.findOne({ where: { roleCode: code } });
    if (!role) {
      throw new BusinessException(ErrorCode.ROLE_NOT_FOUND, '角色不存在', 404);
    }
    return role;
  }

  private async assertPermissionsExist(permissionCodes: string[]): Promise<void> {
    if (permissionCodes.length === 0) {
      return;
    }
    const rows = await this.permissions.find({ where: { permCode: In(permissionCodes) } });
    if (rows.length !== permissionCodes.length) {
      const found = new Set(rows.map((row) => row.permCode));
      const missing = permissionCodes.filter((code) => !found.has(code));
      throw new BusinessException(ErrorCode.PERMISSION_NOT_FOUND, '权限点不存在', 400, { missing });
    }
  }

  /** A2-03：以操作者当前角色（非令牌快照）为准，避免降权后仍可超权分配 */
  private async assertNoEscalation(operator: AuthPrincipal, permissionCodes: string[]): Promise<void> {
    const operatorRoles = await this.permissionService.getRoleCodes(
      operator.sub,
      operator.tid,
      operator.ident,
    );
    await this.permissionService.assertNoEscalation(operatorRoles, permissionCodes);
  }

  private toView(role: SysRole, permissionCount: number, userCount: number): RoleView {
    return {
      code: role.roleCode,
      name: role.name,
      dataScope: role.dataScope,
      system: role.system,
      builtIn: role.builtIn === 1,
      description: role.description,
      status: role.status,
      permissionCount,
      userCount,
    };
  }
}
