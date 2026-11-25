import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { SysPermission } from '../../database/entities/sys-permission.entity';
import { PermissionSystem } from '../../database/entities/sys-role.entity';
import { AuditService } from '../audit/audit.service';
import { CreatePermissionDto, UpdatePermissionDto } from './dto/permission.dto';
import { PermissionService } from './permission.service';

export interface PermissionView {
  code: string;
  name: string;
  level: string;
  system: PermissionSystem;
  builtIn: boolean;
  description: string | null;
}

/**
 * 权限点管理（A3）：menu 控制菜单可见、action 控制按钮与接口；
 * 业务码全局唯一（A3-04），被角色/菜单/资源引用时不可删（A3-05），
 * 预置权限点（built_in）不可删。
 */
@Injectable()
export class PermissionDefService {
  constructor(
    @InjectRepository(SysPermission) private readonly permissions: Repository<SysPermission>,
    private readonly permissionService: PermissionService,
    private readonly audit: AuditService,
  ) {}

  async list(filter: { system?: PermissionSystem; level?: 'menu' | 'action' }): Promise<PermissionView[]> {
    const rows = await this.permissionService.listPermissions(filter);
    return rows.map((row) => this.toView(row));
  }

  async create(
    dto: CreatePermissionDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<PermissionView> {
    const existing = await this.permissions.findOne({ where: { permCode: dto.code } });
    if (existing) {
      throw new BusinessException(ErrorCode.PERM_CODE_EXISTS, '权限码已存在', 409);
    }
    const saved = await this.permissions.save(
      this.permissions.create({
        permCode: dto.code,
        name: dto.name,
        level: dto.level,
        system: dto.system,
        description: dto.description ?? null,
        builtIn: 0,
      }),
    );
    await this.permissionService.bumpVersion('permission_created');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.permission_created',
      result: 'success',
      tenantId: operator.tid,
      target: dto.code,
      after: { ...dto },
      ...meta,
    });
    return this.toView(saved);
  }

  async update(
    code: string,
    dto: UpdatePermissionDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<PermissionView> {
    const permission = await this.requirePermission(code);
    const before = { name: permission.name, description: permission.description };
    await this.permissions.update(
      { permCode: code },
      {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      },
    );
    await this.permissionService.bumpVersion('permission_updated');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.permission_updated',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before,
      after: { ...before, ...dto },
      ...meta,
    });
    return this.toView(await this.requirePermission(code));
  }

  async remove(code: string, operator: AuthPrincipal, meta: RequestMeta): Promise<void> {
    const permission = await this.requirePermission(code);
    if (permission.builtIn === 1) {
      throw new BusinessException(ErrorCode.ROLE_BUILT_IN_PROTECTED, '预置权限点不可删除', 400);
    }
    if (await this.permissionService.isPermissionInUse(code)) {
      throw new BusinessException(
        ErrorCode.PERM_IN_USE,
        '权限点仍被角色、菜单或接口资源引用，请先解除引用',
        409,
      );
    }
    await this.permissions.delete({ permCode: code });
    await this.permissionService.bumpVersion('permission_deleted');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.permission_deleted',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before: { name: permission.name, level: permission.level, system: permission.system },
      ...meta,
    });
  }

  private async requirePermission(code: string): Promise<SysPermission> {
    const permission = await this.permissions.findOne({ where: { permCode: code } });
    if (!permission) {
      throw new BusinessException(ErrorCode.PERMISSION_NOT_FOUND, '权限点不存在', 404);
    }
    return permission;
  }

  private toView(permission: SysPermission): PermissionView {
    return {
      code: permission.permCode,
      name: permission.name,
      level: permission.level,
      system: permission.system,
      builtIn: permission.builtIn === 1,
      description: permission.description,
    };
  }
}
