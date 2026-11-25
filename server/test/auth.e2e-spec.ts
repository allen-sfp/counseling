import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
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
 * 认证链路 e2e（C9 / Z6 / A1-07 / G-26~G-30）：
 * 依赖真实 MySQL + Redis（测试库 seeksoul_test / Redis DB 15）。
 */
describe('Auth (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let crypto: CryptoService;
  let server: unknown;

  const adminPhone = '13700000001';
  const counselorPhone = '13700000002';
  const lockedPhone = '13700000009';
  const clientCode = 'demo-client-e2e';

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

  async function requestSmsCode(phone: string, path: '/api/o/auth/sms-code' | '/api/z/auth/sms-code') {
    // 测试环境频控 1 秒：遇到 429 时等待后重试，避免用例间时序耦合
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
    await seedUser(lockedPhone, '待锁定账号', 'admin');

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('健康检查：数据库与缓存均可用', async () => {
    const response = await request(server as never).get('/api/health').expect(200);
    expect(response.body.code).toBe(0);
    expect(response.body.data.checks).toEqual({ database: 'up', cache: 'up' });
    expect(response.headers['x-trace-id']).toBeTruthy();
  });

  it('未登录访问受保护接口返回 401 统一错误体', async () => {
    const response = await request(server as never).get('/api/g/auth/me').expect(401);
    expect(response.body.code).toBe(20001);
    expect(response.body.traceId).toBeTruthy();
  });

  it('运营后台登录：验证码 → 令牌 → 当前账号', async () => {
    const code = await requestSmsCode(adminPhone, '/api/o/auth/sms-code');

    const login = await request(server as never)
      .post('/api/o/auth/login')
      .send({ phone: adminPhone, code })
      .expect(200);

    expect(login.body.data.tokens.accessToken).toBeTruthy();
    expect(login.body.data.user.identities[0]).toEqual({ identityType: 'admin', tenantId: '' });
    expect(login.body.data.user.phoneMasked).toBe('137****0001');

    const me = await request(server as never)
      .get('/api/g/auth/me')
      .set('Authorization', `Bearer ${login.body.data.tokens.accessToken}`)
      .expect(200);

    expect(me.body.data.userId).toBe(login.body.data.user.userId);
  });

  it('验证码错误返回 30003 并计数', async () => {
    // 先取一次新验证码（使该手机号在有效期内有可用验证码），再提交错误验证码
    await requestSmsCode(adminPhone, '/api/o/auth/sms-code');
    const response = await request(server as never)
      .post('/api/o/auth/login')
      .send({ phone: adminPhone, code: '000000' })
      .expect(400);
    expect(response.body.code).toBe(30003);
  });

  it('连续 5 次失败锁定账号（A1-07）', async () => {
    await requestSmsCode(lockedPhone, '/api/o/auth/sms-code');

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await request(server as never)
        .post('/api/o/auth/login')
        .send({ phone: lockedPhone, code: '000000' })
        .expect(400);
      expect(response.body.code).toBe(30003);
    }

    const fifth = await request(server as never)
      .post('/api/o/auth/login')
      .send({ phone: lockedPhone, code: '000000' })
      .expect(423);
    expect(fifth.body.code).toBe(20005);

    const blocked = await request(server as never)
      .post('/api/o/auth/login')
      .send({ phone: lockedPhone, code: '123456' })
      .expect(423);
    expect(blocked.body.code).toBe(20005);
  });

  it('刷新令牌轮换：旧 refresh 不可重放', async () => {
    const code = await requestSmsCode(adminPhone, '/api/o/auth/sms-code');
    const login = await request(server as never)
      .post('/api/o/auth/login')
      .send({ phone: adminPhone, code })
      .expect(200);
    const refreshToken = login.body.data.tokens.refreshToken;

    const refreshed = await request(server as never)
      .post('/api/g/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    expect(refreshed.body.data.tokens.refreshToken).not.toBe(refreshToken);

    const replay = await request(server as never)
      .post('/api/g/auth/refresh')
      .send({ refreshToken })
      .expect(400);
    expect(replay.body.code).toBe(20003);
  });

  it('登出后 access 立即失效', async () => {
    const code = await requestSmsCode(adminPhone, '/api/o/auth/sms-code');
    const login = await request(server as never)
      .post('/api/o/auth/login')
      .send({ phone: adminPhone, code })
      .expect(200);
    const { accessToken, refreshToken } = login.body.data.tokens;

    await request(server as never)
      .post('/api/g/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ refreshToken })
      .expect(200);

    const me = await request(server as never)
      .get('/api/g/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);
    expect(me.body.code).toBe(20001);
  });

  it('C 端微信登录幂等：同一 code 复用同一账号（G-27）', async () => {
    const first = await request(server as never)
      .post('/api/c/auth/wx-login')
      .send({ code: clientCode, nickname: '演示来访者' })
      .expect(200);
    expect(first.body.data.isNewUser).toBe(true);

    const second = await request(server as never)
      .post('/api/c/auth/wx-login')
      .send({ code: clientCode })
      .expect(200);
    expect(second.body.data.isNewUser).toBe(false);
    expect(second.body.data.user.userId).toBe(first.body.data.user.userId);
  });

  it('手机号一号一账号：绑定冲突返回 30002（G-30）', async () => {
    const userA = await request(server as never)
      .post('/api/c/auth/wx-login')
      .send({ code: 'bind-user-a' })
      .expect(200);
    const userB = await request(server as never)
      .post('/api/c/auth/wx-login')
      .send({ code: 'bind-user-b' })
      .expect(200);

    const bindPhone = '13700000077';
    const codeA = (
      await request(server as never)
        .post('/api/c/auth/bind-phone/code')
        .send({ phone: bindPhone, scene: 'bind' })
        .expect(200)
    ).body.data.devCode;

    const bound = await request(server as never)
      .post('/api/c/auth/bind-phone')
      .set('Authorization', `Bearer ${userA.body.data.tokens.accessToken}`)
      .send({ phone: bindPhone, code: codeA })
      .expect(200);
    expect(bound.body.data.phoneMasked).toBe('137****0077');

    await sleep(1200);
    const codeB = (
      await request(server as never)
        .post('/api/c/auth/bind-phone/code')
        .send({ phone: bindPhone, scene: 'bind' })
        .expect(200)
    ).body.data.devCode;

    const conflict = await request(server as never)
      .post('/api/c/auth/bind-phone')
      .set('Authorization', `Bearer ${userB.body.data.tokens.accessToken}`)
      .send({ phone: bindPhone, code: codeB })
      .expect(409);
    expect(conflict.body.code).toBe(30002);
  });

  it('审计留痕：登录成功/失败/锁定均落库（A6）', async () => {
    const rows = await dataSource.query(
      `SELECT action, COUNT(*) AS total FROM sys_audit_log GROUP BY action`,
    );
    const actions = Object.fromEntries(
      rows.map((row: { action: string; total: number }) => [row.action, Number(row.total)]),
    );
    expect(actions['auth.admin_login']).toBeGreaterThan(0);
    expect(actions['auth.login_failed']).toBeGreaterThan(0);
    expect(actions['auth.login_locked']).toBe(1);
    expect(actions['auth.bind_phone_conflict']).toBe(1);
  });
});
