import { DataSource, In } from 'typeorm';
import { SysMenu } from '../../../database/entities/sys-menu.entity';
import { SysPermission } from '../../../database/entities/sys-permission.entity';
import { SysResource } from '../../../database/entities/sys-resource.entity';
import { SysRolePermission } from '../../../database/entities/sys-role-permission.entity';
import { SysRole } from '../../../database/entities/sys-role.entity';
import {
  PLATFORM_ADMIN_ROLE,
  PRESET_MENUS,
  PRESET_PERMISSIONS,
  PRESET_RESOURCES,
  PRESET_ROLES,
} from './presets';

export interface ApplyPresetsResult {
  /** 是否有预置数据发生变化（用于决定是否自增权限版本） */
  changed: boolean;
}

/**
 * 预置数据幂等同步（代码即清单）：
 * - 权限点 / 菜单 / 资源：按业务码 upsert，不覆盖管理员调整的 status；
 * - 预置角色：首次创建时写入基线权限，后续由管理后台维护；
 * - 平台管理员角色：每次启动全量对齐，保证敏感接口不会因误配置而失联（A5-04）。
 * 服务启动与 seed 脚本共用，失败时由调用方决定是否阻断。
 */
export async function applyPresets(dataSource: DataSource): Promise<ApplyPresetsResult> {
  let changed = false;

  const permissions = dataSource.getRepository(SysPermission);
  await permissions.upsert(
    PRESET_PERMISSIONS.map((item) => ({
      permCode: item.code,
      name: item.name,
      level: item.level,
      system: item.system,
      description: item.description,
      builtIn: 1,
    })),
    ['permCode'],
  );

  const menus = dataSource.getRepository(SysMenu);
  await menus.upsert(
    PRESET_MENUS.map((item) => ({
      menuCode: item.code,
      name: item.name,
      path: item.path,
      icon: item.icon,
      sort: item.sort,
      parentCode: item.parentCode,
      system: item.system,
      permCode: item.permCode,
    })),
    ['menuCode'],
  );

  const resources = dataSource.getRepository(SysResource);
  await resources.upsert(
    PRESET_RESOURCES.map((item) => ({
      resourceCode: item.code,
      method: item.method,
      path: item.path,
      service: 'seeksoul-server',
      riskLevel: item.riskLevel,
      permCode: item.permCode,
      description: item.description,
    })),
    ['resourceCode'],
  );

  const roles = dataSource.getRepository(SysRole);
  const rolePermissions = dataSource.getRepository(SysRolePermission);

  for (const preset of PRESET_ROLES) {
    const existing = await roles.findOne({ where: { roleCode: preset.code } });

    if (!existing) {
      await roles.insert({
        roleCode: preset.code,
        name: preset.name,
        dataScope: preset.dataScope,
        system: preset.system,
        builtIn: 1,
        description: preset.description,
        status: 'enabled',
      });
      if (preset.permissions.length > 0) {
        await rolePermissions.insert(
          preset.permissions.map((permCode) => ({ roleCode: preset.code, permCode })),
        );
      }
      changed = true;
      continue;
    }

    await roles.update(
      { roleCode: preset.code },
      { name: preset.name, description: preset.description, builtIn: 1 },
    );

    // 平台管理员始终全量对齐；其他预置角色权限由管理后台维护
    if (preset.code === PLATFORM_ADMIN_ROLE) {
      const current = await rolePermissions.find({ where: { roleCode: preset.code } });
      const desired = new Set(preset.permissions);
      const stale = current.filter((item) => !desired.has(item.permCode)).map((item) => item.permCode);
      if (stale.length > 0) {
        await rolePermissions.delete({ roleCode: preset.code, permCode: In(stale) });
        changed = true;
      }
      const currentCodes = new Set(current.map((item) => item.permCode));
      const missing = preset.permissions.filter((code) => !currentCodes.has(code));
      if (missing.length > 0) {
        await rolePermissions.insert(missing.map((permCode) => ({ roleCode: preset.code, permCode })));
        changed = true;
      }
    }
  }

  return { changed };
}
