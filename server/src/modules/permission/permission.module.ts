import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysAuditLog } from '../../database/entities/sys-audit-log.entity';
import { SysMenu } from '../../database/entities/sys-menu.entity';
import { SysPermission } from '../../database/entities/sys-permission.entity';
import { SysResource } from '../../database/entities/sys-resource.entity';
import { SysRolePermission } from '../../database/entities/sys-role-permission.entity';
import { SysRole } from '../../database/entities/sys-role.entity';
import { SysUserIdentity } from '../../database/entities/sys-user-identity.entity';
import { SysUserRole } from '../../database/entities/sys-user-role.entity';
import { SysUser } from '../../database/entities/sys-user.entity';
import { AuditModule } from '../audit/audit.module';
import { UserModule } from '../user/user.module';
import { AdminUserService } from './admin-user.service';
import { AuditQueryService } from './audit-query.service';
import { AdminUserController } from './controllers/admin-user.controller';
import { AuditController } from './controllers/audit.controller';
import { MenuAuditController } from './controllers/menu-audit.controller';
import { MenuController } from './controllers/menu.controller';
import { PermissionController } from './controllers/permission.controller';
import { ResourceController } from './controllers/resource.controller';
import { RoleController } from './controllers/role.controller';
import { MenuService } from './menu.service';
import { PermissionDefService } from './permission-def.service';
import { PermissionService } from './permission.service';
import { ResourceService } from './resource.service';
import { RoleService } from './role.service';

/**
 * 权限中心（A1~A6）：角色、权限点、菜单、资源、后台账号、审计查询。
 * PermissionService 对外导出，认证与全局守卫复用。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      SysRole,
      SysPermission,
      SysRolePermission,
      SysUserRole,
      SysMenu,
      SysResource,
      SysUser,
      SysUserIdentity,
      SysAuditLog,
    ]),
    AuditModule,
    UserModule,
  ],
  controllers: [
    RoleController,
    PermissionController,
    MenuController,
    ResourceController,
    AdminUserController,
    AuditController,
    MenuAuditController,
  ],
  providers: [
    PermissionService,
    RoleService,
    PermissionDefService,
    MenuService,
    ResourceService,
    AdminUserService,
    AuditQueryService,
  ],
  exports: [PermissionService],
})
export class PermissionModule {}
