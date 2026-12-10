import { DataScope, PermissionSystem } from '../../../database/entities/sys-role.entity';

export type PermissionLevel = 'menu' | 'action';
export type RiskLevel = 'normal' | 'sensitive';
export type MenuSystem = PermissionSystem;

export interface PresetPermission {
  code: string;
  name: string;
  level: PermissionLevel;
  system: PermissionSystem;
  description: string;
}

export interface PresetRole {
  code: string;
  name: string;
  dataScope: DataScope;
  system: PermissionSystem;
  description: string;
  /** 预置角色权限清单：代码即事实来源，启动时全量同步 */
  permissions: string[];
}

export interface PresetMenu {
  code: string;
  name: string;
  path: string;
  icon: string;
  sort: number;
  parentCode: string | null;
  system: MenuSystem;
  /** A4-02：菜单必须绑定菜单级权限点 */
  permCode: string;
}

export interface PresetResource {
  code: string;
  method: string;
  path: string;
  riskLevel: RiskLevel;
  permCode: string;
  description: string;
}

/** 平台管理员角色码：敏感接口仅此角色可访问（A5-04 / A6-04） */
export const PLATFORM_ADMIN_ROLE = 'platform_admin';

/** 身份 → 默认角色（A1-03 入驻/开通自动建号时兜底授权） */
export const DEFAULT_ROLE_BY_IDENTITY: Record<string, string | null> = {
  admin: PLATFORM_ADMIN_ROLE,
  operator: 'operator',
  counselor: 'external_counselor',
  client: null,
};

/**
 * 预置权限点（A3-03）：覆盖审核、配置、审批、导出、敏感查看五类。
 * code 全局唯一（A3-04），built_in=1 由种子写入。
 */
export const PRESET_PERMISSIONS: PresetPermission[] = [
  // ---- 运营系统：菜单级 ----
  { code: 'menu:dashboard', name: '数据大盘', level: 'menu', system: 'admin', description: '运营概览' },
  { code: 'menu:tenant', name: '租户与入驻', level: 'menu', system: 'admin', description: '租户与入驻管理' },
  { code: 'menu:tenant:review', name: '入驻审核', level: 'menu', system: 'admin', description: '咨询师入驻审核' },
  { code: 'menu:order', name: '订单与交易', level: 'menu', system: 'admin', description: '订单与交易管理' },
  { code: 'menu:order:refund', name: '退款审批', level: 'menu', system: 'admin', description: '退款审批' },
  { code: 'menu:content', name: '内容与运营', level: 'menu', system: 'admin', description: '内容运营' },
  { code: 'menu:counselor', name: '咨询师管理', level: 'menu', system: 'admin', description: '咨询师资质审核与续期' },
  { code: 'menu:marketing', name: '营销审批', level: 'menu', system: 'admin', description: '营销配置审批' },
  { code: 'menu:channel', name: '渠道与归因', level: 'menu', system: 'admin', description: '渠道码与 ROI 分析' },
  { code: 'menu:xhs', name: '小红书运营', level: 'menu', system: 'admin', description: '小红书引流内容矩阵' },
  { code: 'menu:feedback', name: '用户反馈', level: 'menu', system: 'admin', description: '小程序用户反馈查看与处理' },
  { code: 'menu:system', name: '系统管理', level: 'menu', system: 'admin', description: '系统管理目录' },
  { code: 'menu:system:user', name: '后台账号', level: 'menu', system: 'admin', description: '后台账号管理' },
  { code: 'menu:system:role', name: '角色管理', level: 'menu', system: 'admin', description: '角色管理' },
  { code: 'menu:system:permission', name: '权限点', level: 'menu', system: 'admin', description: '权限点管理' },
  { code: 'menu:system:menu', name: '菜单管理', level: 'menu', system: 'admin', description: '菜单管理' },
  { code: 'menu:system:resource', name: '接口资源', level: 'menu', system: 'admin', description: '接口资源登记' },
  { code: 'menu:system:audit', name: '审计日志', level: 'menu', system: 'admin', description: '审计日志查询' },

  // ---- 运营系统：操作级 ----
  { code: 'tenant:review:view', name: '查看入驻申请', level: 'action', system: 'admin', description: '审核类' },
  { code: 'tenant:review:approve', name: '审批入驻申请', level: 'action', system: 'admin', description: '审批类（G-29 建租户）' },
  { code: 'tenant:manage', name: '租户配置管理', level: 'action', system: 'admin', description: '配置类' },
  { code: 'order:view', name: '查看订单', level: 'action', system: 'admin', description: '订单查询' },
  { code: 'order:export', name: '导出订单', level: 'action', system: 'admin', description: '导出类' },
  { code: 'order:refund:approve', name: '退款审批', level: 'action', system: 'admin', description: '审批类' },
  { code: 'content:review', name: '内容审核', level: 'action', system: 'admin', description: '审核类' },
  { code: 'system:user:manage', name: '后台账号管理', level: 'action', system: 'admin', description: '配置类' },
  { code: 'system:role:manage', name: '角色管理', level: 'action', system: 'admin', description: '配置类' },
  { code: 'system:permission:manage', name: '权限点管理', level: 'action', system: 'admin', description: '配置类' },
  { code: 'system:menu:manage', name: '菜单管理', level: 'action', system: 'admin', description: '配置类' },
  { code: 'system:resource:manage', name: '接口资源管理', level: 'action', system: 'admin', description: '配置类' },
  { code: 'system:audit:view', name: '查看审计日志', level: 'action', system: 'admin', description: '审计类（仅平台管理员）' },
  { code: 'system:audit:export', name: '导出审计日志', level: 'action', system: 'admin', description: '导出类（仅平台管理员）' },
  { code: 'system:sensitive:view', name: '敏感信息查看', level: 'action', system: 'admin', description: '敏感查看类' },
  { code: 'counselor:view', name: '查看咨询师', level: 'action', system: 'admin', description: '资质审核查看' },
  { code: 'counselor:review:approve', name: '审核咨询师资质', level: 'action', system: 'admin', description: '审批类（G-03）' },
  { code: 'counselor:manage', name: '咨询师停用与续期', level: 'action', system: 'admin', description: '配置类' },
  { code: 'offering:review', name: '服务上架审核', level: 'action', system: 'admin', description: '审核类（Z7）' },
  { code: 'content:manage', name: '内容发布管理', level: 'action', system: 'admin', description: '配置类（O2）' },
  { code: 'marketing:view', name: '查看营销配置', level: 'action', system: 'admin', description: '营销查看' },
  { code: 'marketing:submit', name: '编辑与提交营销配置', level: 'action', system: 'admin', description: '配置类（P6）' },
  { code: 'marketing:approve', name: '审批营销配置', level: 'action', system: 'admin', description: '审批类（P6 创建人≠审批人）' },
  { code: 'xhs:view', name: '查看小红书运营', level: 'action', system: 'admin', description: '小红书查看（X1-X5）' },
  { code: 'xhs:manage', name: '管理小红书运营', level: 'action', system: 'admin', description: '小红书配置类' },
  { code: 'feedback:view', name: '查看用户反馈', level: 'action', system: 'admin', description: '用户反馈列表' },
  { code: 'feedback:manage', name: '处理用户反馈', level: 'action', system: 'admin', description: '标记反馈处理状态' },
  { code: 'channel:view', name: '查看渠道码', level: 'action', system: 'admin', description: '渠道查看' },
  { code: 'channel:manage', name: '管理渠道码', level: 'action', system: 'admin', description: '渠道配置类' },
  { code: 'attribution:view', name: '查看归因与 ROI', level: 'action', system: 'admin', description: '归因分析' },
  { code: 'settlement:manage', name: '结算与提现管理', level: 'action', system: 'admin', description: '结算审批（G5）' },
  { code: 'scale:manage', name: '量表管理', level: 'action', system: 'admin', description: '量表与题目维护（C1/P1）' },

  // ---- 咨询师系统：菜单级 ----
  { code: 'menu:workbench', name: '工作台', level: 'menu', system: 'counselor', description: '咨询师工作台' },
  { code: 'menu:client', name: '来访者', level: 'menu', system: 'counselor', description: '来访者管理' },
  { code: 'menu:schedule', name: '日程排班', level: 'menu', system: 'counselor', description: '日程与排班' },
  { code: 'menu:record', name: '咨询记录', level: 'menu', system: 'counselor', description: '咨询记录' },
  { code: 'menu:message', name: '消息', level: 'menu', system: 'counselor', description: '消息中心' },
  { code: 'menu:profile', name: '个人资料', level: 'menu', system: 'counselor', description: '个人资料' },
  { code: 'menu:settlement', name: '结算', level: 'menu', system: 'counselor', description: '结算中心' },

  // ---- 咨询师系统：操作级 ----
  { code: 'record:view', name: '查看咨询记录', level: 'action', system: 'counselor', description: '日常查看' },
  { code: 'record:view_sensitive', name: '查看记录敏感内容', level: 'action', system: 'counselor', description: '敏感查看类' },
  { code: 'settlement:view', name: '查看结算明细', level: 'action', system: 'counselor', description: '结算查询' },
  { code: 'settlement:withdraw', name: '发起提现申请', level: 'action', system: 'counselor', description: '结算申请' },
  { code: 'client:manage', name: '来访者档案管理', level: 'action', system: 'counselor', description: '档案增删改与标签（Z2）' },
  { code: 'assessment:assign', name: '发放测评', level: 'action', system: 'counselor', description: '生成专属链接（Z3）' },
  { code: 'assessment:interpret', name: '解读测评报告', level: 'action', system: 'counselor', description: '报告解读回写（Z3）' },
  { code: 'schedule:manage', name: '排班管理', level: 'action', system: 'counselor', description: '创建与关闭时段（Z4）' },
  { code: 'offering:manage', name: '服务上架管理', level: 'action', system: 'counselor', description: '创建与提交服务（Z7）' },
  { code: 'content:author', name: '内容创作', level: 'action', system: 'counselor', description: '创建班级与内容（C5）' },
];

const ADMIN_PERMISSION_CODES = PRESET_PERMISSIONS.filter((item) => item.system === 'admin').map(
  (item) => item.code,
);
const COUNSELOR_MENU_CODES = PRESET_PERMISSIONS.filter(
  (item) => item.system === 'counselor' && item.level === 'menu',
).map((item) => item.code);

/**
 * 预置角色（A2-01）：built_in=1，不可删除（A2-04）；
 * data_scope 与身份匹配（A2-06）：平台角色 all、咨询师角色 tenant。
 */
export const PRESET_ROLES: PresetRole[] = [
  {
    code: PLATFORM_ADMIN_ROLE,
    name: '平台管理员',
    dataScope: 'all',
    system: 'admin',
    description: '拥有运营系统全部权限，审计与敏感接口仅此角色可访问',
    permissions: ADMIN_PERMISSION_CODES,
  },
  {
    code: 'operator',
    name: '运营专员',
    dataScope: 'all',
    system: 'admin',
    description: '负责租户运营与内容审核，无系统配置与审批权限',
    permissions: [
      'menu:dashboard',
      'menu:tenant',
      'menu:tenant:review',
      'menu:order',
      'menu:content',
      'menu:counselor',
      'menu:channel',
      'menu:xhs',
      'menu:feedback',
      'tenant:review:view',
      'tenant:manage',
      'order:view',
      'content:review',
      'content:manage',
      'counselor:view',
      'offering:review',
      'channel:view',
      'channel:manage',
      'attribution:view',
      'xhs:view',
      'xhs:manage',
      'feedback:view',
      'feedback:manage',
      'scale:manage',
    ],
  },
  {
    code: 'approver',
    name: '审批专员',
    dataScope: 'all',
    system: 'admin',
    description: '负责入驻与退款审批，无系统配置与导出权限',
    permissions: [
      'menu:dashboard',
      'menu:tenant',
      'menu:tenant:review',
      'menu:order',
      'menu:order:refund',
      'menu:counselor',
      'menu:marketing',
      'tenant:review:view',
      'tenant:review:approve',
      'order:view',
      'order:refund:approve',
      'counselor:view',
      'counselor:review:approve',
      'marketing:view',
      'marketing:approve',
    ],
  },
  {
    code: 'internal_counselor',
    name: '内部咨询师',
    dataScope: 'tenant',
    system: 'counselor',
    description: '平台自营咨询师，拥有咨询师系统全部权限',
    permissions: PRESET_PERMISSIONS.filter((item) => item.system === 'counselor').map((item) => item.code),
  },
  {
    code: 'external_counselor',
    name: '外部入驻咨询师',
    dataScope: 'tenant',
    system: 'counselor',
    description: '入驻咨询师，不含敏感记录查看',
    permissions: [
      ...COUNSELOR_MENU_CODES,
      'record:view',
      'settlement:view',
      'settlement:withdraw',
      'client:manage',
      'assessment:assign',
      'assessment:interpret',
      'schedule:manage',
      'offering:manage',
      'content:author',
    ],
  },
];

/** 两套菜单树（A4-01）：每个菜单必绑菜单级权限点（A4-02） */
export const PRESET_MENUS: PresetMenu[] = [
  // 运营系统
  { code: 'admin:dashboard', name: '数据大盘', path: '/dashboard', icon: 'Odometer', sort: 10, parentCode: null, system: 'admin', permCode: 'menu:dashboard' },
  { code: 'admin:tenant', name: '租户与入驻', path: '/tenants', icon: 'OfficeBuilding', sort: 20, parentCode: null, system: 'admin', permCode: 'menu:tenant' },
  { code: 'admin:tenant:review', name: '入驻审核', path: '/tenants/review', icon: 'Checked', sort: 21, parentCode: 'admin:tenant', system: 'admin', permCode: 'menu:tenant:review' },
  { code: 'admin:order', name: '订单与交易', path: '/orders', icon: 'Tickets', sort: 30, parentCode: null, system: 'admin', permCode: 'menu:order' },
  { code: 'admin:order:refund', name: '退款审批', path: '/orders/refund', icon: 'RefreshLeft', sort: 31, parentCode: 'admin:order', system: 'admin', permCode: 'menu:order:refund' },
  { code: 'admin:content', name: '内容与运营', path: '/content', icon: 'Document', sort: 40, parentCode: null, system: 'admin', permCode: 'menu:content' },
  { code: 'admin:counselor', name: '咨询师管理', path: '/counselors', icon: 'UserFilled', sort: 22, parentCode: null, system: 'admin', permCode: 'menu:counselor' },
  { code: 'admin:marketing', name: '营销审批', path: '/marketing', icon: 'Discount', sort: 45, parentCode: null, system: 'admin', permCode: 'menu:marketing' },
  { code: 'admin:channel', name: '渠道与归因', path: '/attribution', icon: 'DataLine', sort: 50, parentCode: null, system: 'admin', permCode: 'menu:channel' },
  { code: 'admin:xhs', name: '小红书运营', path: '/xhs', icon: 'Promotion', sort: 60, parentCode: null, system: 'admin', permCode: 'menu:xhs' },
  { code: 'admin:feedback', name: '用户反馈', path: '/feedback', icon: 'ChatDotRound', sort: 70, parentCode: null, system: 'admin', permCode: 'menu:feedback' },
  { code: 'admin:system', name: '系统管理', path: '/system', icon: 'Setting', sort: 90, parentCode: null, system: 'admin', permCode: 'menu:system' },
  { code: 'admin:system:user', name: '后台账号', path: '/system/users', icon: 'User', sort: 91, parentCode: 'admin:system', system: 'admin', permCode: 'menu:system:user' },
  { code: 'admin:system:role', name: '角色管理', path: '/system/roles', icon: 'Avatar', sort: 92, parentCode: 'admin:system', system: 'admin', permCode: 'menu:system:role' },
  { code: 'admin:system:permission', name: '权限点', path: '/system/permissions', icon: 'Key', sort: 93, parentCode: 'admin:system', system: 'admin', permCode: 'menu:system:permission' },
  { code: 'admin:system:menu', name: '菜单管理', path: '/system/menus', icon: 'Menu', sort: 94, parentCode: 'admin:system', system: 'admin', permCode: 'menu:system:menu' },
  { code: 'admin:system:resource', name: '接口资源', path: '/system/resources', icon: 'Link', sort: 95, parentCode: 'admin:system', system: 'admin', permCode: 'menu:system:resource' },
  { code: 'admin:system:audit', name: '审计日志', path: '/system/audit-logs', icon: 'List', sort: 96, parentCode: 'admin:system', system: 'admin', permCode: 'menu:system:audit' },

  // 咨询师系统
  { code: 'counselor:workbench', name: '工作台', path: '/workbench', icon: 'HomeFilled', sort: 10, parentCode: null, system: 'counselor', permCode: 'menu:workbench' },
  { code: 'counselor:client', name: '来访者', path: '/clients', icon: 'User', sort: 20, parentCode: null, system: 'counselor', permCode: 'menu:client' },
  { code: 'counselor:schedule', name: '日程排班', path: '/schedule', icon: 'Calendar', sort: 30, parentCode: null, system: 'counselor', permCode: 'menu:schedule' },
  { code: 'counselor:record', name: '咨询记录', path: '/records', icon: 'Document', sort: 40, parentCode: null, system: 'counselor', permCode: 'menu:record' },
  { code: 'counselor:message', name: '消息', path: '/messages', icon: 'ChatDotRound', sort: 50, parentCode: null, system: 'counselor', permCode: 'menu:message' },
  { code: 'counselor:profile', name: '个人资料', path: '/profile', icon: 'Avatar', sort: 60, parentCode: null, system: 'counselor', permCode: 'menu:profile' },
  { code: 'counselor:settlement', name: '结算', path: '/settlement', icon: 'Money', sort: 70, parentCode: null, system: 'counselor', permCode: 'menu:settlement' },
];

/**
 * 接口资源登记（A5-01）：path 为带 global prefix 的完整路径，
 * :param 段按通配匹配；risk_level=sensitive 仅平台管理员可访问（A5-04）。
 */
export const PRESET_RESOURCES: PresetResource[] = [
  { code: 'role:list', method: 'GET', path: '/api/o/roles', riskLevel: 'normal', permCode: 'system:role:manage', description: '角色列表' },
  { code: 'role:create', method: 'POST', path: '/api/o/roles', riskLevel: 'normal', permCode: 'system:role:manage', description: '创建角色' },
  { code: 'role:update', method: 'PUT', path: '/api/o/roles/:code', riskLevel: 'normal', permCode: 'system:role:manage', description: '更新角色' },
  { code: 'role:delete', method: 'DELETE', path: '/api/o/roles/:code', riskLevel: 'normal', permCode: 'system:role:manage', description: '删除角色' },
  { code: 'role:permissions', method: 'PUT', path: '/api/o/roles/:code/permissions', riskLevel: 'normal', permCode: 'system:role:manage', description: '调整角色权限' },
  { code: 'permission:list', method: 'GET', path: '/api/o/permissions', riskLevel: 'normal', permCode: 'system:permission:manage', description: '权限点列表' },
  { code: 'permission:create', method: 'POST', path: '/api/o/permissions', riskLevel: 'normal', permCode: 'system:permission:manage', description: '创建权限点' },
  { code: 'permission:update', method: 'PUT', path: '/api/o/permissions/:code', riskLevel: 'normal', permCode: 'system:permission:manage', description: '更新权限点' },
  { code: 'permission:delete', method: 'DELETE', path: '/api/o/permissions/:code', riskLevel: 'normal', permCode: 'system:permission:manage', description: '删除权限点' },
  { code: 'menu:list', method: 'GET', path: '/api/o/menus', riskLevel: 'normal', permCode: 'system:menu:manage', description: '菜单树' },
  { code: 'menu:create', method: 'POST', path: '/api/o/menus', riskLevel: 'normal', permCode: 'system:menu:manage', description: '创建菜单' },
  { code: 'menu:update', method: 'PUT', path: '/api/o/menus/:code', riskLevel: 'normal', permCode: 'system:menu:manage', description: '更新菜单' },
  { code: 'menu:delete', method: 'DELETE', path: '/api/o/menus/:code', riskLevel: 'normal', permCode: 'system:menu:manage', description: '删除菜单' },
  { code: 'resource:list', method: 'GET', path: '/api/o/resources', riskLevel: 'normal', permCode: 'system:resource:manage', description: '接口资源列表' },
  { code: 'resource:create', method: 'POST', path: '/api/o/resources', riskLevel: 'normal', permCode: 'system:resource:manage', description: '登记接口资源' },
  { code: 'resource:update', method: 'PUT', path: '/api/o/resources/:code', riskLevel: 'normal', permCode: 'system:resource:manage', description: '更新接口资源' },
  { code: 'resource:delete', method: 'DELETE', path: '/api/o/resources/:code', riskLevel: 'normal', permCode: 'system:resource:manage', description: '删除接口资源' },
  { code: 'admin_user:list', method: 'GET', path: '/api/o/admin-users', riskLevel: 'normal', permCode: 'system:user:manage', description: '后台账号列表' },
  { code: 'admin_user:create', method: 'POST', path: '/api/o/admin-users', riskLevel: 'normal', permCode: 'system:user:manage', description: '开通后台账号' },
  { code: 'admin_user:status', method: 'PATCH', path: '/api/o/admin-users/:userId/status', riskLevel: 'normal', permCode: 'system:user:manage', description: '启停后台账号' },
  { code: 'admin_user:roles', method: 'PUT', path: '/api/o/admin-users/:userId/roles', riskLevel: 'normal', permCode: 'system:user:manage', description: '调整账号角色' },
  { code: 'audit:list', method: 'GET', path: '/api/o/audit-logs', riskLevel: 'sensitive', permCode: 'system:audit:view', description: '审计日志查询（仅平台管理员）' },
  { code: 'audit:export', method: 'GET', path: '/api/o/audit-logs/export', riskLevel: 'sensitive', permCode: 'system:audit:export', description: '审计日志导出（仅平台管理员）' },

  // ---- 渠道与归因（G-08/O4） ----
  { code: 'channel:list', method: 'GET', path: '/api/o/channels', riskLevel: 'normal', permCode: 'channel:view', description: '渠道列表' },
  { code: 'channel:create', method: 'POST', path: '/api/o/channels', riskLevel: 'normal', permCode: 'channel:manage', description: '创建渠道码' },
  { code: 'channel:update', method: 'PUT', path: '/api/o/channels/:channelId', riskLevel: 'normal', permCode: 'channel:manage', description: '更新渠道' },
  { code: 'attribution:roi', method: 'GET', path: '/api/o/attribution/roi', riskLevel: 'normal', permCode: 'attribution:view', description: '渠道 ROI 报表' },
  { code: 'attribution:funnel', method: 'GET', path: '/api/o/attribution/funnel', riskLevel: 'normal', permCode: 'attribution:view', description: '转化漏斗' },

  // ---- 咨询师资质（G3/O1） ----
  { code: 'counselor:list', method: 'GET', path: '/api/o/counselors', riskLevel: 'normal', permCode: 'counselor:view', description: '咨询师列表' },
  { code: 'counselor:detail', method: 'GET', path: '/api/o/counselors/:counselorId', riskLevel: 'normal', permCode: 'counselor:view', description: '咨询师详情' },
  { code: 'counselor:credential', method: 'GET', path: '/api/o/counselors/:counselorId/credential', riskLevel: 'sensitive', permCode: 'system:sensitive:view', description: '证件明文查看（仅平台管理员）' },
  { code: 'counselor:approve', method: 'POST', path: '/api/o/counselors/:counselorId/approve', riskLevel: 'normal', permCode: 'counselor:review:approve', description: '审核通过（建租户与账号）' },
  { code: 'counselor:reject', method: 'POST', path: '/api/o/counselors/:counselorId/reject', riskLevel: 'normal', permCode: 'counselor:review:approve', description: '驳回入驻' },
  { code: 'counselor:suspend', method: 'POST', path: '/api/o/counselors/:counselorId/suspend', riskLevel: 'normal', permCode: 'counselor:manage', description: '停用/恢复咨询师' },
  { code: 'counselor:renew', method: 'POST', path: '/api/o/counselors/:counselorId/renew', riskLevel: 'normal', permCode: 'counselor:review:approve', description: '续期审核' },

  // ---- 服务上架审核（Z7） ----
  { code: 'offering:list', method: 'GET', path: '/api/o/services', riskLevel: 'normal', permCode: 'offering:review', description: '服务审核列表' },
  { code: 'offering:approve', method: 'POST', path: '/api/o/services/:offeringId/approve', riskLevel: 'normal', permCode: 'offering:review', description: '服务审核通过' },
  { code: 'offering:reject', method: 'POST', path: '/api/o/services/:offeringId/reject', riskLevel: 'normal', permCode: 'offering:review', description: '服务审核驳回' },
  { code: 'offering:offline', method: 'POST', path: '/api/o/services/:offeringId/offline', riskLevel: 'normal', permCode: 'offering:review', description: '服务下架' },

  // ---- 订单与退款（C3/O3） ----
  { code: 'order:list', method: 'GET', path: '/api/o/orders', riskLevel: 'normal', permCode: 'order:view', description: '订单列表' },
  { code: 'order:detail', method: 'GET', path: '/api/o/orders/:orderId', riskLevel: 'normal', permCode: 'order:view', description: '订单详情' },
  { code: 'order:export', method: 'GET', path: '/api/o/orders/export', riskLevel: 'normal', permCode: 'order:export', description: '订单导出（CSV）' },
  { code: 'refund:list', method: 'GET', path: '/api/o/refunds', riskLevel: 'normal', permCode: 'order:view', description: '退款申请列表' },
  { code: 'refund:approve', method: 'POST', path: '/api/o/refunds/:refundId/approve', riskLevel: 'normal', permCode: 'order:refund:approve', description: '退款审批通过' },
  { code: 'refund:reject', method: 'POST', path: '/api/o/refunds/:refundId/reject', riskLevel: 'normal', permCode: 'order:refund:approve', description: '退款驳回' },

  // ---- 分账结算与提现（G5/Z5） ----
  { code: 'settlement:list', method: 'GET', path: '/api/o/settlements', riskLevel: 'normal', permCode: 'settlement:manage', description: '结算单列表' },
  { code: 'settlement:confirm', method: 'POST', path: '/api/o/settlements/:settlementId/confirm', riskLevel: 'normal', permCode: 'settlement:manage', description: '确认结算单' },
  { code: 'settlement:paid', method: 'POST', path: '/api/o/settlements/:settlementId/paid', riskLevel: 'normal', permCode: 'settlement:manage', description: '标记打款完成' },
  { code: 'settlement:generate', method: 'POST', path: '/api/o/settlements/generate', riskLevel: 'normal', permCode: 'settlement:manage', description: '生成账期结算单' },
  { code: 'settlement:export', method: 'GET', path: '/api/o/settlements/export', riskLevel: 'normal', permCode: 'settlement:manage', description: '对账导出' },
  { code: 'withdrawal:list', method: 'GET', path: '/api/o/withdrawals', riskLevel: 'normal', permCode: 'settlement:manage', description: '提现申请列表' },
  { code: 'withdrawal:approve', method: 'POST', path: '/api/o/withdrawals/:withdrawalId/approve', riskLevel: 'normal', permCode: 'settlement:manage', description: '提现审批通过' },
  { code: 'withdrawal:reject', method: 'POST', path: '/api/o/withdrawals/:withdrawalId/reject', riskLevel: 'normal', permCode: 'settlement:manage', description: '提现驳回' },
  { code: 'withdrawal:paid', method: 'POST', path: '/api/o/withdrawals/:withdrawalId/paid', riskLevel: 'normal', permCode: 'settlement:manage', description: '提现打款完成' },

  // ---- 内容审核（O2） ----
  { code: 'content:admin_list', method: 'GET', path: '/api/o/contents', riskLevel: 'normal', permCode: 'content:review', description: '内容审核列表' },
  { code: 'content:admin_detail', method: 'GET', path: '/api/o/contents/:contentId', riskLevel: 'normal', permCode: 'content:review', description: '内容详情' },
  { code: 'content:approve', method: 'POST', path: '/api/o/contents/:contentId/approve', riskLevel: 'normal', permCode: 'content:review', description: '内容审核通过' },
  { code: 'content:reject', method: 'POST', path: '/api/o/contents/:contentId/reject', riskLevel: 'normal', permCode: 'content:review', description: '内容审核驳回' },
  { code: 'content:publish', method: 'POST', path: '/api/o/contents/:contentId/publish', riskLevel: 'normal', permCode: 'content:manage', description: '内容发布' },
  { code: 'content:offline', method: 'POST', path: '/api/o/contents/:contentId/offline', riskLevel: 'normal', permCode: 'content:manage', description: '内容下架' },

  // ---- 营销配置审批（P3/P6） ----
  { code: 'marketing:list', method: 'GET', path: '/api/o/marketing-configs', riskLevel: 'normal', permCode: 'marketing:view', description: '营销配置列表' },
  { code: 'marketing:create', method: 'POST', path: '/api/o/marketing-configs', riskLevel: 'normal', permCode: 'marketing:submit', description: '创建营销配置' },
  { code: 'marketing:update', method: 'PUT', path: '/api/o/marketing-configs/:configId', riskLevel: 'normal', permCode: 'marketing:submit', description: '更新营销配置' },
  { code: 'marketing:submit', method: 'POST', path: '/api/o/marketing-configs/:configId/submit', riskLevel: 'normal', permCode: 'marketing:submit', description: '提交营销审批' },
  { code: 'marketing:approve', method: 'POST', path: '/api/o/marketing-configs/:configId/approve', riskLevel: 'normal', permCode: 'marketing:approve', description: '营销审批通过（创建人≠审批人）' },
  { code: 'marketing:reject', method: 'POST', path: '/api/o/marketing-configs/:configId/reject', riskLevel: 'normal', permCode: 'marketing:approve', description: '营销审批驳回' },
  { code: 'marketing:offline', method: 'POST', path: '/api/o/marketing-configs/:configId/offline', riskLevel: 'normal', permCode: 'marketing:approve', description: '营销配置下架' },

  // ---- 小红书运营（X1-X5） ----
  { code: 'feedback:list', method: 'GET', path: '/api/o/feedbacks', riskLevel: 'normal', permCode: 'feedback:view', description: '用户反馈列表' },
  { code: 'feedback:status', method: 'PUT', path: '/api/o/feedbacks/:feedbackId/status', riskLevel: 'normal', permCode: 'feedback:manage', description: '标记反馈处理状态' },

  { code: 'xhs:overview', method: 'GET', path: '/api/o/xhs/overview', riskLevel: 'normal', permCode: 'xhs:view', description: '小红书运营概览' },
  { code: 'xhs:keyword_list', method: 'GET', path: '/api/o/xhs/keywords', riskLevel: 'normal', permCode: 'xhs:view', description: '关键词列表' },
  { code: 'xhs:keyword_create', method: 'POST', path: '/api/o/xhs/keywords', riskLevel: 'normal', permCode: 'xhs:manage', description: '新增关键词' },
  { code: 'xhs:keyword_update', method: 'PUT', path: '/api/o/xhs/keywords/:keywordId', riskLevel: 'normal', permCode: 'xhs:manage', description: '更新关键词' },
  { code: 'xhs:keyword_delete', method: 'DELETE', path: '/api/o/xhs/keywords/:keywordId', riskLevel: 'normal', permCode: 'xhs:manage', description: '删除关键词' },
  { code: 'xhs:topic_list', method: 'GET', path: '/api/o/xhs/topics', riskLevel: 'normal', permCode: 'xhs:view', description: '选题列表' },
  { code: 'xhs:topic_create', method: 'POST', path: '/api/o/xhs/topics', riskLevel: 'normal', permCode: 'xhs:manage', description: '新增选题' },
  { code: 'xhs:topic_update', method: 'PUT', path: '/api/o/xhs/topics/:topicId', riskLevel: 'normal', permCode: 'xhs:manage', description: '更新选题' },
  { code: 'xhs:topic_generate', method: 'POST', path: '/api/o/xhs/topics/:topicId/generate-note', riskLevel: 'normal', permCode: 'xhs:manage', description: 'AI 生成笔记草稿' },
  { code: 'xhs:note_list', method: 'GET', path: '/api/o/xhs/notes', riskLevel: 'normal', permCode: 'xhs:view', description: '笔记列表' },
  { code: 'xhs:note_create', method: 'POST', path: '/api/o/xhs/notes', riskLevel: 'normal', permCode: 'xhs:manage', description: '新建笔记' },
  { code: 'xhs:note_update', method: 'PUT', path: '/api/o/xhs/notes/:noteId', riskLevel: 'normal', permCode: 'xhs:manage', description: '编辑笔记' },
  { code: 'xhs:note_submit', method: 'POST', path: '/api/o/xhs/notes/:noteId/submit', riskLevel: 'normal', permCode: 'xhs:manage', description: '提交笔记审核' },
  { code: 'xhs:note_review', method: 'POST', path: '/api/o/xhs/notes/:noteId/review', riskLevel: 'normal', permCode: 'xhs:manage', description: '笔记审核' },
  { code: 'xhs:note_publish', method: 'POST', path: '/api/o/xhs/notes/:noteId/publish', riskLevel: 'normal', permCode: 'xhs:manage', description: '发布笔记并生成渠道码' },
  { code: 'xhs:note_metrics', method: 'POST', path: '/api/o/xhs/notes/:noteId/metrics', riskLevel: 'normal', permCode: 'xhs:manage', description: '回填笔记数据' },
  { code: 'xhs:account_list', method: 'GET', path: '/api/o/xhs/accounts', riskLevel: 'normal', permCode: 'xhs:view', description: '账号矩阵列表' },
  { code: 'xhs:account_create', method: 'POST', path: '/api/o/xhs/accounts', riskLevel: 'normal', permCode: 'xhs:manage', description: '新增账号' },
  { code: 'xhs:account_update', method: 'PUT', path: '/api/o/xhs/accounts/:accountId', riskLevel: 'normal', permCode: 'xhs:manage', description: '更新账号' },
  { code: 'xhs:script_list', method: 'GET', path: '/api/o/xhs/scripts', riskLevel: 'normal', permCode: 'xhs:view', description: '话术库列表' },
  { code: 'xhs:script_create', method: 'POST', path: '/api/o/xhs/scripts', riskLevel: 'normal', permCode: 'xhs:manage', description: '新增话术' },
  { code: 'xhs:script_update', method: 'PUT', path: '/api/o/xhs/scripts/:scriptId', riskLevel: 'normal', permCode: 'xhs:manage', description: '更新话术' },
  { code: 'xhs:script_delete', method: 'DELETE', path: '/api/o/xhs/scripts/:scriptId', riskLevel: 'normal', permCode: 'xhs:manage', description: '删除话术' },

  // ---- 量表管理（C1/P1） ----
  { code: 'scale:list', method: 'GET', path: '/api/o/scales', riskLevel: 'normal', permCode: 'scale:manage', description: '量表列表' },
  { code: 'scale:upsert', method: 'POST', path: '/api/o/scales', riskLevel: 'normal', permCode: 'scale:manage', description: '新建/覆盖量表' },
  { code: 'scale:update', method: 'PUT', path: '/api/o/scales/:scaleId', riskLevel: 'normal', permCode: 'scale:manage', description: '更新量表' },
  { code: 'scale:status', method: 'POST', path: '/api/o/scales/:scaleId/status', riskLevel: 'normal', permCode: 'scale:manage', description: '量表上下架' },

  // ---- IM 会话与风险干预（C6/Z8/O2） ----
  { code: 'im:session_list', method: 'GET', path: '/api/o/im/sessions', riskLevel: 'normal', permCode: 'content:review', description: '会话列表' },
  { code: 'im:risk_messages', method: 'GET', path: '/api/o/im/risk-messages', riskLevel: 'normal', permCode: 'content:review', description: '危机消息预警' },

  // ---- 数据看板（O4） ----
  { code: 'dashboard:overview', method: 'GET', path: '/api/o/dashboard/overview', riskLevel: 'normal', permCode: 'menu:dashboard', description: '运营看板聚合' },

  // ---- 租户（G-01/O1） ----
  { code: 'tenant:list', method: 'GET', path: '/api/o/tenants', riskLevel: 'normal', permCode: 'menu:tenant', description: '租户列表' },
];
