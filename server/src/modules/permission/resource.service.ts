import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { SysPermission } from '../../database/entities/sys-permission.entity';
import { SysResource } from '../../database/entities/sys-resource.entity';
import { AuditService } from '../audit/audit.service';
import { CreateResourceDto, UpdateResourceDto } from './dto/permission.dto';
import { PermissionService } from './permission.service';
import { PRESET_RESOURCES } from './registry/presets';

export interface ResourceView {
  code: string;
  method: string;
  path: string;
  service: string;
  riskLevel: string;
  permCode: string;
  description: string | null;
  status: string;
  builtIn: boolean;
}

const PRESET_RESOURCE_CODES = new Set(PRESET_RESOURCES.map((item) => item.code));

/**
 * 接口资源登记（A5）：后台接口必须绑定操作级权限点（A5-02）；
 * 每次请求由 PermissionGuard 实时校验（A5-03）；
 * sensitive 资源仅平台管理员可访问（A5-04），变更留痕（A5-06）。
 */
@Injectable()
export class ResourceService {
  constructor(
    @InjectRepository(SysResource) private readonly resources: Repository<SysResource>,
    @InjectRepository(SysPermission) private readonly permissions: Repository<SysPermission>,
    private readonly permissionService: PermissionService,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<ResourceView[]> {
    const rows = await this.resources.find({ order: { resourceCode: 'ASC' } });
    return rows.map((row) => this.toView(row));
  }

  async create(dto: CreateResourceDto, operator: AuthPrincipal, meta: RequestMeta): Promise<ResourceView> {
    const existing = await this.resources.findOne({ where: { resourceCode: dto.code } });
    if (existing) {
      throw new BusinessException(ErrorCode.RESOURCE_CODE_EXISTS, '资源码已存在', 409);
    }
    this.assertApiPath(dto.path);
    await this.assertActionPermission(dto.permCode);
    await this.assertNoDuplicateRoute(dto.method, dto.path);

    const saved = await this.resources.save(
      this.resources.create({
        resourceCode: dto.code,
        method: dto.method,
        path: dto.path,
        service: 'seeksoul-server',
        riskLevel: dto.riskLevel ?? 'normal',
        permCode: dto.permCode,
        description: dto.description ?? null,
        status: 'enabled',
      }),
    );
    await this.permissionService.bumpVersion('resource_created');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.resource_created',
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
    dto: UpdateResourceDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<ResourceView> {
    const resource = await this.requireResource(code);
    if (dto.path) {
      this.assertApiPath(dto.path);
    }
    if (dto.permCode) {
      await this.assertActionPermission(dto.permCode);
    }
    if (dto.path || dto.method) {
      await this.assertNoDuplicateRoute(dto.method ?? resource.method, dto.path ?? resource.path, code);
    }

    const before = {
      method: resource.method,
      path: resource.path,
      permCode: resource.permCode,
      riskLevel: resource.riskLevel,
      status: resource.status,
    };
    await this.resources.update(
      { resourceCode: code },
      {
        ...(dto.method !== undefined ? { method: dto.method } : {}),
        ...(dto.path !== undefined ? { path: dto.path } : {}),
        ...(dto.permCode !== undefined ? { permCode: dto.permCode } : {}),
        ...(dto.riskLevel !== undefined ? { riskLevel: dto.riskLevel } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    );
    await this.permissionService.bumpVersion('resource_updated');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.resource_updated',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before,
      after: { ...before, ...dto },
      ...meta,
    });
    return this.toView(await this.requireResource(code));
  }

  async remove(code: string, operator: AuthPrincipal, meta: RequestMeta): Promise<void> {
    const resource = await this.requireResource(code);
    if (PRESET_RESOURCE_CODES.has(code)) {
      throw new BusinessException(ErrorCode.ROLE_BUILT_IN_PROTECTED, '预置接口资源不可删除', 400);
    }
    await this.resources.delete({ resourceCode: code });
    await this.permissionService.bumpVersion('resource_deleted');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.resource_deleted',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before: { method: resource.method, path: resource.path, permCode: resource.permCode },
      ...meta,
    });
  }

  private assertApiPath(path: string): void {
    if (!path.startsWith('/api/')) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '接口路径必须以 /api/ 开头', 400);
    }
  }

  private async assertActionPermission(permCode: string): Promise<void> {
    const permission = await this.permissions.findOne({ where: { permCode } });
    if (!permission) {
      throw new BusinessException(ErrorCode.PERMISSION_NOT_FOUND, '权限点不存在', 400);
    }
    if (permission.level !== 'action') {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '接口资源必须绑定操作级权限点', 400);
    }
  }

  private async assertNoDuplicateRoute(method: string, path: string, excludeCode?: string): Promise<void> {
    const existing = await this.resources.findOne({ where: { method: method.toUpperCase(), path } });
    if (existing && existing.resourceCode !== excludeCode) {
      throw new BusinessException(
        ErrorCode.RESOURCE_CODE_EXISTS,
        `接口已被资源 ${existing.resourceCode} 登记`,
        409,
      );
    }
  }

  private async requireResource(code: string): Promise<SysResource> {
    const resource = await this.resources.findOne({ where: { resourceCode: code } });
    if (!resource) {
      throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, '接口资源不存在', 404);
    }
    return resource;
  }

  private toView(resource: SysResource): ResourceView {
    return {
      code: resource.resourceCode,
      method: resource.method,
      path: resource.path,
      service: resource.service,
      riskLevel: resource.riskLevel,
      permCode: resource.permCode,
      description: resource.description,
      status: resource.status,
      builtIn: PRESET_RESOURCE_CODES.has(resource.resourceCode),
    };
  }
}
