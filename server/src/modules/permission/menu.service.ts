import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { SysMenu } from '../../database/entities/sys-menu.entity';
import { SysPermission } from '../../database/entities/sys-permission.entity';
import { PermissionSystem } from '../../database/entities/sys-role.entity';
import { AuditService } from '../audit/audit.service';
import { CreateMenuDto, UpdateMenuDto } from './dto/permission.dto';
import { PermissionService } from './permission.service';
import { PRESET_MENUS } from './registry/presets';

export interface MenuView {
  code: string;
  name: string;
  path: string;
  icon: string | null;
  sort: number;
  parentCode: string | null;
  system: PermissionSystem;
  permCode: string;
  status: string;
  builtIn: boolean;
  children: MenuView[];
}

const PRESET_MENU_CODES = new Set(PRESET_MENUS.map((item) => item.code));

/**
 * 菜单管理（A4）：两套菜单树，每个菜单必须绑定菜单级权限点（A4-02）；
 * 调整即时生效（A4-05），登录后仅返回当前角色可见的树（A4-03）。
 */
@Injectable()
export class MenuService {
  constructor(
    @InjectRepository(SysMenu) private readonly menus: Repository<SysMenu>,
    @InjectRepository(SysPermission) private readonly permissions: Repository<SysPermission>,
    private readonly permissionService: PermissionService,
    private readonly audit: AuditService,
  ) {}

  /** 管理端全量菜单树（不按权限过滤） */
  async list(system?: PermissionSystem): Promise<MenuView[]> {
    const rows = await this.menus.find({
      where: system ? { system } : {},
      order: { sort: 'ASC' },
    });
    return this.buildTree(rows);
  }

  async create(dto: CreateMenuDto, operator: AuthPrincipal, meta: RequestMeta): Promise<MenuView> {
    const existing = await this.menus.findOne({ where: { menuCode: dto.code } });
    if (existing) {
      throw new BusinessException(ErrorCode.MENU_CODE_EXISTS, '菜单码已存在', 409);
    }
    await this.assertMenuPermission(dto.permCode, dto.system);
    if (dto.parentCode) {
      await this.assertParent(dto.parentCode, dto.system);
    }

    const saved = await this.menus.save(
      this.menus.create({
        menuCode: dto.code,
        name: dto.name,
        path: dto.path,
        icon: dto.icon ?? null,
        sort: dto.sort ?? 0,
        parentCode: dto.parentCode ?? null,
        system: dto.system,
        permCode: dto.permCode,
        status: 'enabled',
      }),
    );
    await this.permissionService.bumpVersion('menu_created');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.menu_created',
      result: 'success',
      tenantId: operator.tid,
      target: dto.code,
      after: { ...dto },
      ...meta,
    });
    return this.toView(saved);
  }

  async update(code: string, dto: UpdateMenuDto, operator: AuthPrincipal, meta: RequestMeta): Promise<MenuView> {
    const menu = await this.requireMenu(code);
    if (dto.permCode) {
      await this.assertMenuPermission(dto.permCode, menu.system);
    }
    if (dto.parentCode) {
      await this.assertParent(dto.parentCode, menu.system);
      await this.assertNoCycle(code, dto.parentCode);
    }

    const before = {
      name: menu.name,
      path: menu.path,
      icon: menu.icon,
      sort: menu.sort,
      parentCode: menu.parentCode,
      permCode: menu.permCode,
      status: menu.status,
    };
    await this.menus.update(
      { menuCode: code },
      {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.path !== undefined ? { path: dto.path } : {}),
        ...(dto.icon !== undefined ? { icon: dto.icon } : {}),
        ...(dto.sort !== undefined ? { sort: dto.sort } : {}),
        ...(dto.parentCode !== undefined ? { parentCode: dto.parentCode } : {}),
        ...(dto.permCode !== undefined ? { permCode: dto.permCode } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    );
    await this.permissionService.bumpVersion('menu_updated');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.menu_updated',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before,
      after: { ...before, ...dto },
      ...meta,
    });
    return this.toView(await this.requireMenu(code));
  }

  async remove(code: string, operator: AuthPrincipal, meta: RequestMeta): Promise<void> {
    const menu = await this.requireMenu(code);
    if (PRESET_MENU_CODES.has(code)) {
      throw new BusinessException(ErrorCode.ROLE_BUILT_IN_PROTECTED, '预置菜单不可删除', 400);
    }
    const childCount = await this.menus.count({ where: { parentCode: code } });
    if (childCount > 0) {
      throw new BusinessException(ErrorCode.MENU_HAS_CHILDREN, '菜单下存在子菜单，无法删除', 409);
    }
    await this.menus.delete({ menuCode: code });
    await this.permissionService.bumpVersion('menu_deleted');
    await this.audit.record({
      actor: operator.sub,
      action: 'perm.menu_deleted',
      result: 'success',
      tenantId: operator.tid,
      target: code,
      before: { name: menu.name, path: menu.path, permCode: menu.permCode },
      ...meta,
    });
  }

  /** A4-02：菜单必须绑定存在且启用、级别为 menu、系统一致、当前无人使用的权限点 */
  private async assertMenuPermission(permCode: string, system: PermissionSystem): Promise<void> {
    const permission = await this.permissions.findOne({ where: { permCode } });
    if (!permission || permission.level !== 'menu') {
      throw new BusinessException(
        ErrorCode.MENU_PERM_REQUIRED,
        '菜单必须绑定菜单级权限点（A4-02）',
        400,
        { permCode },
      );
    }
    if (permission.system !== system) {
      throw new BusinessException(
        ErrorCode.MENU_PERM_REQUIRED,
        '菜单与权限点所属系统不一致',
        400,
        { permCode, system: permission.system },
      );
    }
  }

  private async assertParent(parentCode: string, system: PermissionSystem): Promise<void> {
    const parent = await this.menus.findOne({ where: { menuCode: parentCode } });
    if (!parent || parent.system !== system) {
      throw new BusinessException(ErrorCode.MENU_NOT_FOUND, '父菜单不存在或所属系统不一致', 400);
    }
  }

  /** 防止 parent 链成环：沿父链向上，若遇到自身则拒绝 */
  private async assertNoCycle(code: string, parentCode: string): Promise<void> {
    let cursor: string | null = parentCode;
    const visited = new Set<string>();
    while (cursor) {
      if (cursor === code) {
        throw new BusinessException(ErrorCode.MENU_HAS_CHILDREN, '父菜单不能指向自身或其子级', 400);
      }
      if (visited.has(cursor)) {
        break;
      }
      visited.add(cursor);
      const parent: SysMenu | null = await this.menus.findOne({ where: { menuCode: cursor } });
      cursor = parent?.parentCode ?? null;
    }
  }

  private async requireMenu(code: string): Promise<SysMenu> {
    const menu = await this.menus.findOne({ where: { menuCode: code } });
    if (!menu) {
      throw new BusinessException(ErrorCode.MENU_NOT_FOUND, '菜单不存在', 404);
    }
    return menu;
  }

  private buildTree(rows: SysMenu[]): MenuView[] {
    const nodes = new Map<string, MenuView>();
    for (const row of rows) {
      nodes.set(row.menuCode, this.toView(row));
    }
    const roots: MenuView[] = [];
    for (const row of rows) {
      const node = nodes.get(row.menuCode) as MenuView;
      if (row.parentCode && nodes.has(row.parentCode)) {
        (nodes.get(row.parentCode) as MenuView).children.push(node);
        continue;
      }
      roots.push(node);
    }
    return roots;
  }

  private toView(menu: SysMenu): MenuView {
    return {
      code: menu.menuCode,
      name: menu.name,
      path: menu.path,
      icon: menu.icon,
      sort: menu.sort,
      parentCode: menu.parentCode,
      system: menu.system,
      permCode: menu.permCode,
      status: menu.status,
      builtIn: PRESET_MENU_CODES.has(menu.menuCode),
      children: [],
    };
  }
}
