import { http, request } from './http';

/** 权限中心 API（A1~A6），与后端 controllers 一一对应 */
export type PermissionSystem = 'admin' | 'counselor';
export type DataScope = 'all' | 'tenant';

export interface RoleView {
  code: string;
  name: string;
  dataScope: DataScope;
  system: PermissionSystem;
  builtIn: boolean;
  description: string | null;
  status: 'enabled' | 'disabled';
  permissionCount: number;
  userCount: number;
}

export interface RoleDetailView extends RoleView {
  permissions: string[];
}

export interface PermissionView {
  code: string;
  name: string;
  level: 'menu' | 'action';
  system: PermissionSystem;
  builtIn: boolean;
  description: string | null;
}

export interface MenuView {
  code: string;
  name: string;
  path: string;
  icon: string | null;
  sort: number;
  parentCode: string | null;
  system: PermissionSystem;
  permCode: string;
  status: 'enabled' | 'disabled';
  builtIn: boolean;
  children: MenuView[];
}

export interface ResourceView {
  code: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  service: string;
  riskLevel: 'normal' | 'sensitive';
  permCode: string;
  description: string | null;
  status: 'enabled' | 'disabled';
  builtIn: boolean;
}

export interface AdminUserView {
  userId: string;
  nickname: string | null;
  phoneMasked: string | null;
  status: 'active' | 'disabled';
  identityType: 'admin' | 'operator';
  roles: string[];
  lastLoginAt: string | null;
}

export interface AuditLogView {
  id: string;
  tenantId: string;
  actor: string;
  action: string;
  target: string | null;
  result: 'success' | 'denied' | 'failed';
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  traceId: string | null;
  createdAt: string;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
}

export interface AuditLogQuery extends PageQuery {
  action?: string;
  actor?: string;
  result?: 'success' | 'denied' | 'failed';
  from?: string;
  to?: string;
}

export interface CreateRoleInput {
  code: string;
  name: string;
  system: PermissionSystem;
  dataScope: DataScope;
  description?: string;
  permissions?: string[];
}

export interface UpdateRoleInput {
  name?: string;
  dataScope?: DataScope;
  description?: string;
}

export interface CreatePermissionInput {
  code: string;
  name: string;
  level: 'menu' | 'action';
  system: PermissionSystem;
  description?: string;
}

export interface CreateMenuInput {
  code: string;
  name: string;
  path: string;
  icon?: string;
  sort?: number;
  parentCode?: string;
  system: PermissionSystem;
  permCode: string;
}

export interface CreateResourceInput {
  code: string;
  method: ResourceView['method'];
  path: string;
  permCode: string;
  riskLevel?: 'normal' | 'sensitive';
  description?: string;
}

export interface CreateAdminUserInput {
  phone: string;
  nickname?: string;
  identityType: 'admin' | 'operator';
  roles?: string[];
}

export const permissionApi = {
  // ---------- 角色 ----------
  roles: (system?: PermissionSystem) =>
    request<RoleView[]>({ url: '/o/roles', params: { system } }),

  roleDetail: (code: string) => request<RoleDetailView>({ url: `/o/roles/${code}` }),

  createRole: (data: CreateRoleInput) =>
    request<RoleDetailView>({ url: '/o/roles', method: 'POST', data }),

  updateRole: (code: string, data: UpdateRoleInput) =>
    request<RoleDetailView>({ url: `/o/roles/${code}`, method: 'PUT', data }),

  setRolePermissions: (code: string, permissions: string[]) =>
    request<RoleDetailView>({
      url: `/o/roles/${code}/permissions`,
      method: 'PUT',
      data: { permissions },
    }),

  deleteRole: (code: string) => request<void>({ url: `/o/roles/${code}`, method: 'DELETE' }),

  // ---------- 权限点 ----------
  permissions: (filter?: { system?: PermissionSystem; level?: 'menu' | 'action' }) =>
    request<PermissionView[]>({ url: '/o/permissions', params: filter }),

  createPermission: (data: CreatePermissionInput) =>
    request<PermissionView>({ url: '/o/permissions', method: 'POST', data }),

  updatePermission: (code: string, data: { name?: string; description?: string }) =>
    request<PermissionView>({ url: `/o/permissions/${code}`, method: 'PUT', data }),

  deletePermission: (code: string) =>
    request<void>({ url: `/o/permissions/${code}`, method: 'DELETE' }),

  // ---------- 菜单 ----------
  menus: (system?: PermissionSystem) =>
    request<MenuView[]>({ url: '/o/menus', params: { system } }),

  createMenu: (data: CreateMenuInput) =>
    request<MenuView>({ url: '/o/menus', method: 'POST', data }),

  updateMenu: (
    code: string,
    data: Partial<Omit<CreateMenuInput, 'code' | 'system'>> & { status?: 'enabled' | 'disabled' },
  ) => request<MenuView>({ url: `/o/menus/${code}`, method: 'PUT', data }),

  deleteMenu: (code: string) => request<void>({ url: `/o/menus/${code}`, method: 'DELETE' }),

  // ---------- 接口资源 ----------
  resources: () => request<ResourceView[]>({ url: '/o/resources' }),

  createResource: (data: CreateResourceInput) =>
    request<ResourceView>({ url: '/o/resources', method: 'POST', data }),

  updateResource: (
    code: string,
    data: Partial<Omit<CreateResourceInput, 'code'>> & { status?: 'enabled' | 'disabled' },
  ) => request<ResourceView>({ url: `/o/resources/${code}`, method: 'PUT', data }),

  deleteResource: (code: string) =>
    request<void>({ url: `/o/resources/${code}`, method: 'DELETE' }),

  // ---------- 后台账号 ----------
  adminUsers: (params: PageQuery & { keyword?: string; status?: 'active' | 'disabled' }) =>
    request<PageResult<AdminUserView>>({ url: '/o/admin-users', params }),

  createAdminUser: (data: CreateAdminUserInput) =>
    request<AdminUserView>({ url: '/o/admin-users', method: 'POST', data }),

  updateAdminUserStatus: (userId: string, status: 'active' | 'disabled') =>
    request<AdminUserView>({
      url: `/o/admin-users/${userId}/status`,
      method: 'PATCH',
      data: { status },
    }),

  updateAdminUserRoles: (userId: string, roles: string[]) =>
    request<AdminUserView>({
      url: `/o/admin-users/${userId}/roles`,
      method: 'PUT',
      data: { roles },
    }),

  // ---------- 审计 ----------
  auditLogs: (params: AuditLogQuery) =>
    request<PageResult<AuditLogView>>({ url: '/o/audit-logs', params }),

  /** A6-03：导出走原生响应（CSV），需带令牌；由浏览器触发下载 */
  exportAuditLogs: async (params: AuditLogQuery): Promise<void> => {
    const response = await http.get<Blob>('/o/audit-logs/export', {
      params,
      responseType: 'blob',
    });
    const filename = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  },
};
