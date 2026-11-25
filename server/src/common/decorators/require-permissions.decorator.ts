import { SetMetadata } from '@nestjs/common';

export const REQUIRE_PERMISSIONS_KEY = 'permission:required';

/**
 * 声明接口所需权限点（A5-02）：后台接口必须显式声明，
 * 未声明的 /api/o/* 接口由 PermissionGuard 默认拒绝并审计。
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRE_PERMISSIONS_KEY, permissions);
