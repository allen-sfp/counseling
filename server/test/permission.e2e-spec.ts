import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureHttpApp } from '../src/bootstrap/configure-http-app';
import { CryptoService } from '../src/common/security/crypto.service';
import { IdentityType } from '../src/common/types/auth-principal';
import { IdPrefix, generateId } from '../src/common/utils/id.util';
import { SysTenant } from '../src/database/entities/sys-tenant.entity';
import { SysUserIdentity } from '../src/database/entities/sys-user-identity.entity';
import { SysUser } from '../src/database/entities/sys-user.entity';
import { applyPresets } from '../src/modules/permission/registry/apply-presets';

/**
 * 权限中心 e2e（A1~A6）：
 * 依赖真实 MySQL + Redis（测试库 seeksoul_test / Redis DB 15）。
 * 覆盖：后台账号、角色、权限点、菜单、接口资源、审计六块验收点。
 */
describe('Permission Center (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let crypto: CryptoService;
  let server: unknown;

  const adminPhone = '13700000101';
  const counselorPhone = '13700000102';
  const helperPhone = '13700000111';
  const mgrPhone = '13700000112';
  const viewerPhone = '13700000113';

  let adminToken: string;
  let helperToken: string;
  let mgrToken: string;
  let viewerToken: string;
  let counselorToken: string;

  let adminUserId: string;
  let helperUserId: string;

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function seedUser(
    phone: string,
    nickname: string,
    identityType: IdentityType,
    tenantId = '',
  ): Promise<SysUser> {
    const users = dataSource.getRepository(SysUser);
    const user = await users.save(
      users.create({
        userId: generateId(IdPrefix.user),
        phoneHash: crypto.hash(phone),
        phoneEnc: crypto.encrypt(phone),
        nickname,
        status: 'active',
      }),
    );
    await dataSource.getRepository(SysUserIdentity).insert({
      userId: user.userId,
      identityType,
      tenantId,
      counselorId: null,
    });
    return user;
  }

  async function requestSmsCode(phone: string, path: string): Promise<string> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await request(server as never).post(path).send({ phone });
      if (response.status === 200) {
        return response.body.data.devCode as string;
      }
      if (response.status === 429) {
        await sleep(1200);
        continue;
      }
      throw new Error(`获取验证码失败: ${response.status} ${JSON.stringify(response.body)}`);
    }
    throw new Error('获取验证码失败: 连续被限流');
  }

  async function backendLogin(
    loginPath: '/api/o/auth/login' | '/api/z/auth/login',
    phone: string,
  ) {
    const smsPath = loginPath.replace('/login', '/sms-code');
    const code = await requestSmsCode(phone, smsPath);
    const login = await request(server as never).post(loginPath).send({ phone, code }).expect(200);
    return login.body.data as {
      tokens: { accessToken: string; refreshToken: string };
      user: { userId: string };
    };
  }

  async function auditCount(action: string): Promise<number> {
    const rows = await dataSource.query(
      'SELECT COUNT(*) AS total FROM sys_audit_log WHERE action = ?',
      [action],
    );
    return Number(rows[0]?.total ?? 0);
  }

  beforeAll(async () => {
    const redis = new Redis({
      host: process.env.REDIS_HOST ?? '127.0.0.1',
      port: Number(process.env.REDIS_PORT ?? 6379),
      password: process.env.REDIS_PASSWORD ?? 'seeksoul_dev_redis',
      db: Number(process.env.REDIS_DB ?? 15),
    });
    await redis.flushdb();
    await redis.quit();

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureHttpApp(app as NestExpressApplication);
    await app.init();
    server = app.getHttpServer();

    dataSource = app.get(DataSource);
    crypto = app.get(CryptoService);
    await dataSource.runMigrations();

    for (const table of [
      'sys_audit_log',
      'sys_user_identity',
      'sys_user_role',
      'sys_role_permission',
      'sys_role',
      'sys_permission',
      'sys_menu',
      'sys_resource',
      'sys_tenant',
      'sys_user',
    ]) {
      await dataSource.query(`TRUNCATE TABLE \`${table}\``);
    }
    await applyPresets(dataSource);

    await seedUser(adminPhone, '平台管理员', 'admin');
    const counselor = await seedUser(counselorPhone, '演示咨询师', 'client');
    const tenants = dataSource.getRepository(SysTenant);
    const tenant = await tenants.save(
      tenants.create({
        tenantId: generateId(IdPrefix.tenant),
        ownerUserId: counselor.userId,
        name: '演示咨询室',
        status: 'active',
      }),
    );
    await dataSource.getRepository(SysUserIdentity).insert({
      userId: counselor.userId,
      identityType: 'counselor',
      tenantId: tenant.tenantId,
      counselorId: 'c_demo',
    });

    const adminSession = await backendLogin('/api/o/auth/login', adminPhone);
    adminToken = adminSession.tokens.accessToken;
    adminUserId = adminSession.user.userId;

    // 自定义角色：仅角色管理 / 仅审计查看（用于越权与敏感接口用例）
    await request(server as never)
      .post('/api/o/roles')
      .set(bearer(adminToken))
      .send({
        code: 'role_mgr',
        name: '角色管理员',
        system: 'admin',
        dataScope: 'all',
        permissions: ['menu:dashboard', 'system:role:manage'],
      })
      .expect(201);
    await request(server as never)
      .post('/api/o/roles')
      .set(bearer(adminToken))
      .send({
        code: 'audit_viewer',
        name: '审计查看员',
        system: 'admin',
        dataScope: 'all',
        permissions: ['menu:system', 'menu:system:audit', 'system:audit:view'],
      })
      .expect(201);

    const helper = await request(server as never)
      .post('/api/o/admin-users')
      .set(bearer(adminToken))
      .send({ phone: helperPhone, nickname: '普通运营', identityType: 'operator', roles: ['operator'] })
      .expect(201);
    helperUserId = helper.body.data.userId;
    await request(server as never)
      .post('/api/o/admin-users')
      .set(bearer(adminToken))
      .send({ phone: mgrPhone, nickname: '角色管理员', identityType: 'operator', roles: ['role_mgr'] })
      .expect(201);
    await request(server as never)
      .post('/api/o/admin-users')
      .set(bearer(adminToken))
      .send({ phone: viewerPhone, nickname: '审计查看员', identityType: 'operator', roles: ['audit_viewer'] })
      .expect(201);

    helperToken = (await backendLogin('/api/o/auth/login', helperPhone)).tokens.accessToken;
    mgrToken = (await backendLogin('/api/o/auth/login', mgrPhone)).tokens.accessToken;
    viewerToken = (await backendLogin('/api/o/auth/login', viewerPhone)).tokens.accessToken;
    counselorToken = (await backendLogin('/api/z/auth/login', counselorPhone)).tokens.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  // ---------- A2 角色管理 ----------

  it('A2-01 预置角色清单：五类角色存在且标记 builtIn', async () => {
    const response = await request(server as never)
      .get('/api/o/roles')
      .set(bearer(adminToken))
      .expect(200);
    const codes = response.body.data.map((item: { code: string }) => item.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        'platform_admin',
        'operator',
        'approver',
        'internal_counselor',
        'external_counselor',
      ]),
    );
    const platformAdmin = response.body.data.find(
      (item: { code: string }) => item.code === 'platform_admin',
    );
    expect(platformAdmin.builtIn).toBe(true);
    expect(platformAdmin.dataScope).toBe('all');
    expect(platformAdmin.permissionCount).toBeGreaterThan(20);
  });

  it('A2-06 角色数据范围必须与所属系统匹配', async () => {
    const adminBadScope = await request(server as never)
      .post('/api/o/roles')
      .set(bearer(adminToken))
      .send({ code: 'bad_scope_admin', name: '范围错误', system: 'admin', dataScope: 'tenant' })
      .expect(400);
    expect(adminBadScope.body.code).toBe(30018);

    const counselorBadScope = await request(server as never)
      .post('/api/o/roles')
      .set(bearer(adminToken))
      .send({ code: 'bad_scope_counselor', name: '范围错误', system: 'counselor', dataScope: 'all' })
      .expect(400);
    expect(counselorBadScope.body.code).toBe(30018);
  });

  it('A2-04 预置角色不可删除', async () => {
    const response = await request(server as never)
      .delete('/api/o/roles/operator')
      .set(bearer(adminToken))
      .expect(400);
    expect(response.body.code).toBe(30008);
  });

  it('A2-03 授权不得超出操作者自身权限', async () => {
    const escalate = await request(server as never)
      .post('/api/o/roles')
      .set(bearer(mgrToken))
      .send({
        code: 'escalate_role',
        name: '越权角色',
        system: 'admin',
        dataScope: 'all',
        permissions: ['system:audit:view'],
      })
      .expect(403);
    expect(escalate.body.code).toBe(30019);

    const allowed = await request(server as never)
      .post('/api/o/roles')
      .set(bearer(mgrToken))
      .send({
        code: 'mgr_clone',
        name: '同类角色',
        system: 'admin',
        dataScope: 'all',
        permissions: ['system:role:manage'],
      })
      .expect(201);
    expect(allowed.body.data.code).toBe('mgr_clone');
    await request(server as never)
      .delete('/api/o/roles/mgr_clone')
      .set(bearer(adminToken))
      .expect(200);
  });

  it('A2-05 角色仍被账号引用时不可删除', async () => {
    await request(server as never)
      .post('/api/o/roles')
      .set(bearer(adminToken))
      .send({
        code: 'temp_role',
        name: '临时角色',
        system: 'admin',
        dataScope: 'all',
        permissions: ['menu:dashboard'],
      })
      .expect(201);
    const account = await request(server as never)
      .post('/api/o/admin-users')
      .set(bearer(adminToken))
      .send({ phone: '13700000121', nickname: '临时账号', identityType: 'operator', roles: ['temp_role'] })
      .expect(201);
    const userId = account.body.data.userId as string;

    const blocked = await request(server as never)
      .delete('/api/o/roles/temp_role')
      .set(bearer(adminToken))
      .expect(409);
    expect(blocked.body.code).toBe(30009);

    await request(server as never)
      .put(`/api/o/admin-users/${userId}/roles`)
      .set(bearer(adminToken))
      .send({ roles: [] })
      .expect(200);
    await request(server as never)
      .delete('/api/o/roles/temp_role')
      .set(bearer(adminToken))
      .expect(200);
  });

  it('A2-06 账号身份与角色系统不匹配时拒绝分配', async () => {
    const response = await request(server as never)
      .post('/api/o/admin-users')
      .set(bearer(adminToken))
      .send({ phone: '13700000141', identityType: 'operator', roles: ['external_counselor'] })
      .expect(400);
    expect(response.body.code).toBe(30022);
  });

  // ---------- A3 权限点 ----------

  it('A3-04 权限码全局唯一', async () => {
    const response = await request(server as never)
      .post('/api/o/permissions')
      .set(bearer(adminToken))
      .send({ code: 'menu:dashboard', name: '重复权限', level: 'menu', system: 'admin' })
      .expect(409);
    expect(response.body.code).toBe(30011);
  });

  it('A3-05 权限点仍被角色引用时不可删除', async () => {
    await request(server as never)
      .post('/api/o/permissions')
      .set(bearer(adminToken))
      .send({ code: 'report:export', name: '报表导出', level: 'action', system: 'admin' })
      .expect(201);
    await request(server as never)
      .post('/api/o/roles')
      .set(bearer(adminToken))
      .send({
        code: 'report_viewer',
        name: '报表查看员',
        system: 'admin',
        dataScope: 'all',
        permissions: ['report:export'],
      })
      .expect(201);

    const blocked = await request(server as never)
      .delete('/api/o/permissions/report:export')
      .set(bearer(adminToken))
      .expect(409);
    expect(blocked.body.code).toBe(30012);

    await request(server as never)
      .delete('/api/o/roles/report_viewer')
      .set(bearer(adminToken))
      .expect(200);
    await request(server as never)
      .delete('/api/o/permissions/report:export')
      .set(bearer(adminToken))
      .expect(200);
  });

  // ---------- A1 后台账号 ----------

  it('A1-02 后台账号列表含角色与脱敏手机号', async () => {
    const response = await request(server as never)
      .get('/api/o/admin-users?page=1&pageSize=50')
      .set(bearer(adminToken))
      .expect(200);
    expect(response.body.data.total).toBeGreaterThanOrEqual(4);
    const helper = response.body.data.items.find(
      (item: { userId: string }) => item.userId === helperUserId,
    );
    expect(helper).toBeTruthy();
    expect(helper.roles).toEqual(['operator']);
    expect(helper.phoneMasked).toBe('137****0111');
  });

  it('A1-03/A1-04 开通后台账号并留痕，重复开通被拒', async () => {
    const created = await request(server as never)
      .post('/api/o/admin-users')
      .set(bearer(adminToken))
      .send({ phone: '13700000131', nickname: '新运营', identityType: 'operator', roles: ['operator'] })
      .expect(201);
    expect(created.body.data.roles).toEqual(['operator']);
    expect(created.body.data.phoneMasked).toBe('137****0131');
    expect(await auditCount('perm.admin_user_created')).toBeGreaterThan(0);

    const duplicate = await request(server as never)
      .post('/api/o/admin-users')
      .set(bearer(adminToken))
      .send({ phone: '13700000131', identityType: 'operator' })
      .expect(409);
    expect(duplicate.body.code).toBe(30020);
  });

  it('A1-05 停用账号即时拒绝访问，启用后恢复', async () => {
    await request(server as never)
      .patch(`/api/o/admin-users/${helperUserId}/status`)
      .set(bearer(adminToken))
      .send({ status: 'disabled' })
      .expect(200);

    const blocked = await request(server as never)
      .get('/api/o/roles')
      .set(bearer(helperToken))
      .expect(400);
    expect(blocked.body.code).toBe(20006);

    await request(server as never)
      .patch(`/api/o/admin-users/${helperUserId}/status`)
      .set(bearer(adminToken))
      .send({ status: 'active' })
      .expect(200);

    // 认证恢复后进入权限守卫：operator 无角色管理权限 → 20008
    const resumed = await request(server as never)
      .get('/api/o/roles')
      .set(bearer(helperToken))
      .expect(403);
    expect(resumed.body.code).toBe(20008);
  });

  it('A1-05 不能停用当前登录账号自身', async () => {
    const response = await request(server as never)
      .patch(`/api/o/admin-users/${adminUserId}/status`)
      .set(bearer(adminToken))
      .send({ status: 'disabled' })
      .expect(400);
    expect(response.body.code).toBe(30021);
  });

  // ---------- A4 菜单 ----------

  it('A4-02 菜单必须绑定菜单级权限点', async () => {
    const actionLevel = await request(server as never)
      .post('/api/o/menus')
      .set(bearer(adminToken))
      .send({ code: 'admin:report', name: '报表', path: '/reports', system: 'admin', permCode: 'order:view' })
      .expect(400);
    expect(actionLevel.body.code).toBe(30014);

    const wrongSystem = await request(server as never)
      .post('/api/o/menus')
      .set(bearer(adminToken))
      .send({
        code: 'admin:report',
        name: '报表',
        path: '/reports',
        system: 'admin',
        permCode: 'menu:workbench',
      })
      .expect(400);
    expect(wrongSystem.body.code).toBe(30014);

    const created = await request(server as never)
      .post('/api/o/menus')
      .set(bearer(adminToken))
      .send({
        code: 'admin:report',
        name: '报表',
        path: '/reports',
        system: 'admin',
        permCode: 'menu:dashboard',
      })
      .expect(201);
    expect(created.body.data.permCode).toBe('menu:dashboard');
    expect(created.body.data.builtIn).toBe(false);

    await request(server as never)
      .delete('/api/o/menus/admin:report')
      .set(bearer(adminToken))
      .expect(200);
  });

  it('A4-03 me 按角色返回可见菜单树（父级不可见整枝隐藏）', async () => {
    const adminMe = await request(server as never)
      .get('/api/g/auth/me')
      .set(bearer(adminToken))
      .expect(200);
    expect(adminMe.body.data.roles).toContain('platform_admin');
    expect(adminMe.body.data.permVer).toBeGreaterThanOrEqual(1);
    const system = adminMe.body.data.menus.find(
      (item: { code: string }) => item.code === 'admin:system',
    );
    expect(system).toBeTruthy();
    const systemChildren = system.children.map((item: { code: string }) => item.code);
    expect(systemChildren).toEqual(expect.arrayContaining(['admin:system:audit']));

    const helperMe = await request(server as never)
      .get('/api/g/auth/me')
      .set(bearer(helperToken))
      .expect(200);
    const helperRoots = helperMe.body.data.menus.map((item: { code: string }) => item.code);
    expect(helperRoots).toEqual(
      expect.arrayContaining(['admin:dashboard', 'admin:tenant', 'admin:order', 'admin:content']),
    );
    expect(helperRoots).not.toContain('admin:system');

    const counselorMe = await request(server as never)
      .get('/api/g/auth/me')
      .set(bearer(counselorToken))
      .expect(200);
    expect(counselorMe.body.data.roles).toContain('external_counselor');
    const counselorRoots = counselorMe.body.data.menus.map((item: { code: string }) => item.code);
    expect(counselorRoots).toEqual(
      expect.arrayContaining(['counselor:workbench', 'counselor:record', 'counselor:settlement']),
    );
    expect(counselorRoots.some((code: string) => code.startsWith('admin:'))).toBe(false);
  });

  it('A4-05 角色权限调整即时生效（版本缓存失效）', async () => {
    await request(server as never)
      .put('/api/o/roles/role_mgr/permissions')
      .set(bearer(adminToken))
      .send({ permissions: ['menu:dashboard'] })
      .expect(200);

    const denied = await request(server as never)
      .get('/api/o/roles')
      .set(bearer(mgrToken))
      .expect(403);
    expect(denied.body.code).toBe(20008);

    await request(server as never)
      .put('/api/o/roles/role_mgr/permissions')
      .set(bearer(adminToken))
      .send({ permissions: ['menu:dashboard', 'system:role:manage'] })
      .expect(200);

    await request(server as never)
      .get('/api/o/roles')
      .set(bearer(mgrToken))
      .expect(200);
    const me = await request(server as never)
      .get('/api/g/auth/me')
      .set(bearer(mgrToken))
      .expect(200);
    expect(me.body.data.permissions).toContain('system:role:manage');
  });

  it('A4-04 菜单越权访问上报留痕', async () => {
    await request(server as never)
      .post('/api/g/audit/menu-denied')
      .set(bearer(counselorToken))
      .send({ menuCode: 'admin:system:audit', path: '/system/audit-logs' })
      .expect(200);
    expect(await auditCount('perm.menu_denied')).toBeGreaterThan(0);
  });

  // ---------- A5 接口资源 ----------

  it('A5-02 接口资源必须绑定操作级权限点', async () => {
    const menuLevel = await request(server as never)
      .post('/api/o/resources')
      .set(bearer(adminToken))
      .send({ code: 'test:res', method: 'GET', path: '/api/o/test', permCode: 'menu:dashboard' })
      .expect(400);
    expect(menuLevel.body.code).toBe(10002);

    const missing = await request(server as never)
      .post('/api/o/resources')
      .set(bearer(adminToken))
      .send({ code: 'test:res', method: 'GET', path: '/api/o/test', permCode: 'order:not_exist' })
      .expect(400);
    expect(missing.body.code).toBe(30010);

    const created = await request(server as never)
      .post('/api/o/resources')
      .set(bearer(adminToken))
      .send({ code: 'test:res', method: 'GET', path: '/api/o/test', permCode: 'order:view' })
      .expect(201);
    expect(created.body.data.builtIn).toBe(false);

    const duplicateRoute = await request(server as never)
      .post('/api/o/resources')
      .set(bearer(adminToken))
      .send({ code: 'test:res2', method: 'GET', path: '/api/o/test', permCode: 'order:view' })
      .expect(409);
    expect(duplicateRoute.body.code).toBe(30017);

    await request(server as never)
      .delete('/api/o/resources/test:res')
      .set(bearer(adminToken))
      .expect(200);
  });

  it('A5-06 资源登记与权限声明漂移时拒绝并留痕', async () => {
    await dataSource.query(
      "UPDATE sys_resource SET perm_code = 'system:user:manage' WHERE resource_code = 'role:list'",
    );
    const drift = await request(server as never)
      .get('/api/o/roles')
      .set(bearer(adminToken))
      .expect(403);
    expect(drift.body.code).toBe(20008);
    expect(await auditCount('perm.resource_drift')).toBeGreaterThan(0);

    await dataSource.query(
      "UPDATE sys_resource SET perm_code = 'system:role:manage' WHERE resource_code = 'role:list'",
    );
    await request(server as never)
      .get('/api/o/roles')
      .set(bearer(adminToken))
      .expect(200);
  });

  it('A5-03/A5-05 权限不足拒绝并审计', async () => {
    const denied = await request(server as never)
      .get('/api/o/permissions')
      .set(bearer(helperToken))
      .expect(403);
    expect(denied.body.code).toBe(20008);
    expect(await auditCount('perm.api_denied')).toBeGreaterThan(0);
  });

  it('A5-04 敏感接口仅平台管理员可访问', async () => {
    const denied = await request(server as never)
      .get('/api/o/audit-logs')
      .set(bearer(viewerToken))
      .expect(403);
    expect(denied.body.code).toBe(20008);
    expect(await auditCount('perm.sensitive_denied')).toBeGreaterThan(0);

    await request(server as never)
      .get('/api/o/audit-logs')
      .set(bearer(adminToken))
      .expect(200);
  });

  // ---------- A6 审计 ----------

  it('A6-02 审计查询仅平台管理员，含 IP 与 before/after', async () => {
    const list = await request(server as never)
      .get('/api/o/audit-logs?page=1&pageSize=100')
      .set(bearer(adminToken))
      .expect(200);
    expect(list.body.data.total).toBeGreaterThan(0);
    const created = list.body.data.items.find(
      (item: { action: string }) => item.action === 'perm.role_created',
    );
    expect(created).toBeTruthy();
    expect(created.ip).toBeTruthy();
    expect(created.after).toBeTruthy();
    expect(created.result).toBe('success');

    const filtered = await request(server as never)
      .get('/api/o/audit-logs?action=perm.role_permissions_updated')
      .set(bearer(adminToken))
      .expect(200);
    expect(filtered.body.data.total).toBeGreaterThan(0);
    expect(
      filtered.body.data.items.every(
        (item: { action: string }) => item.action === 'perm.role_permissions_updated',
      ),
    ).toBe(true);
  });

  it('A6-03 审计导出 CSV 为敏感操作，导出本身留痕', async () => {
    const denied = await request(server as never)
      .get('/api/o/audit-logs/export')
      .set(bearer(viewerToken))
      .expect(403);
    expect(denied.body.code).toBe(20008);

    const csv = await request(server as never)
      .get('/api/o/audit-logs/export')
      .set(bearer(adminToken))
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('perm.role_created');
    expect(await auditCount('audit.exported')).toBeGreaterThan(0);
  });

  it('A6-04 审计只读：不存在删除/修改接口', async () => {
    await request(server as never)
      .delete('/api/o/audit-logs/1')
      .set(bearer(adminToken))
      .expect(404);
  });

  it('A6-01/A1-04 关键操作全部留痕', async () => {
    const rows = await dataSource.query(
      'SELECT action, COUNT(*) AS total FROM sys_audit_log GROUP BY action',
    );
    const actions = Object.fromEntries(
      rows.map((row: { action: string; total: number }) => [row.action, Number(row.total)]),
    );
    for (const action of [
      'perm.role_created',
      'perm.role_deleted',
      'perm.role_permissions_updated',
      'perm.admin_user_created',
      'perm.admin_user_disabled',
      'perm.admin_user_enabled',
      'perm.api_denied',
      'perm.sensitive_denied',
      'perm.resource_drift',
      'perm.menu_denied',
      'audit.exported',
    ]) {
      expect(actions[action]).toBeGreaterThan(0);
    }
  });
});
