import 'reflect-metadata';
import dataSource from '../data-source';
import { CryptoService } from '../../common/security/crypto.service';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { applyPresets } from '../../modules/permission/registry/apply-presets';
import { SysTenant } from '../entities/sys-tenant.entity';
import { SysUserIdentity } from '../entities/sys-user-identity.entity';
import { SysUserRole } from '../entities/sys-user-role.entity';
import { SysUser } from '../entities/sys-user.entity';
import { seedScales } from './scale-seed';
import { seedMiniappQuiz } from './miniapp-quiz-seed';
import { seedSkus } from './sku-seed';
import { DEMO_COUNSELOR_ID, seedDemoData } from './demo-seed';

/**
 * 种子数据：平台管理员 + 演示咨询师（含租户）。
 * 幂等：以手机号哈希为键，可重复执行。
 *
 * 用法：pnpm --filter @seeksoul/server seed
 */
const crypto = new CryptoService(
  process.env.DATA_ENCRYPTION_KEY ?? 'dev-32-bytes-encryption-key-0001',
  process.env.DATA_HASH_SECRET ?? 'dev_hash_secret_change_me',
);

const ADMIN_PHONE = process.env.SEED_ADMIN_PHONE ?? '13800000000';
const COUNSELOR_PHONE = process.env.SEED_COUNSELOR_PHONE ?? '13900000000';

async function upsertUserByPhone(phone: string, nickname: string): Promise<SysUser> {
  const users = dataSource.getRepository(SysUser);
  const phoneHash = crypto.hash(phone);

  const existing = await users.findOne({ where: { phoneHash } });
  if (existing) {
    return existing;
  }

  const user = users.create({
    userId: generateId(IdPrefix.user),
    phoneHash,
    phoneEnc: crypto.encrypt(phone),
    nickname,
    status: 'active',
  });
  return users.save(user);
}

async function ensureIdentity(
  userId: string,
  identityType: SysUserIdentity['identityType'],
  tenantId = '',
  counselorId: string | null = null,
): Promise<void> {
  const identities = dataSource.getRepository(SysUserIdentity);
  const existing = await identities.findOne({ where: { userId, identityType, tenantId } });
  if (existing) {
    return;
  }
  await identities.insert({ userId, identityType, tenantId, counselorId });
}

async function ensureUserRole(userId: string, roleCode: string, tenantId = ''): Promise<void> {
  const roles = dataSource.getRepository(SysUserRole);
  const existing = await roles.findOne({ where: { userId, roleCode, tenantId } });
  if (existing) {
    return;
  }
  await roles.insert({ userId, roleCode, tenantId });
}

async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    // 预置权限点 / 角色 / 菜单 / 资源（幂等，代码即清单）
    await applyPresets(dataSource);

    const admin = await upsertUserByPhone(ADMIN_PHONE, '平台管理员');
    await ensureIdentity(admin.userId, 'admin');
    await ensureUserRole(admin.userId, 'platform_admin');

    const counselor = await upsertUserByPhone(COUNSELOR_PHONE, '谭老师');
    const tenants = dataSource.getRepository(SysTenant);
    let tenant = await tenants.findOne({ where: { ownerUserId: counselor.userId } });
    if (!tenant) {
      tenant = await tenants.save(
        tenants.create({
          tenantId: generateId(IdPrefix.tenant),
          ownerUserId: counselor.userId,
          name: '演示咨询室',
          status: 'active',
        }),
      );
    }
    await ensureIdentity(counselor.userId, 'counselor', tenant.tenantId, DEMO_COUNSELOR_ID);
    await ensureUserRole(counselor.userId, 'external_counselor', tenant.tenantId);

    // 量表种子（C1/P1）：按 code 幂等
    await seedScales(dataSource);
    // 测试小程序题库（v1.4）：21 量表（含版权闸门/引导三段）+ 3 图片合辑 + 52 图片题
    await seedMiniappQuiz(dataSource);
    await seedSkus(dataSource);
    // 演示业务数据：上架咨询师、服务、班级与内容（C 端联调用）
    await seedDemoData(dataSource, {
      counselorUserId: counselor.userId,
      tenantId: tenant.tenantId,
      adminUserId: admin.userId,
    });

    console.log('种子数据完成（登录用短信验证码，无默认密码）：');
    console.log(`  平台管理员  ${crypto.maskPhone(ADMIN_PHONE)}  user_id=${admin.userId}  role=platform_admin`);
    console.log(
      `  谭老师（演示咨询师）  ${crypto.maskPhone(COUNSELOR_PHONE)}  user_id=${counselor.userId}  tenant_id=${tenant.tenantId}  role=external_counselor`,
    );
    console.log('  登录：POST /api/o/auth/sms-code → 取 devCode → POST /api/o/auth/login');
    console.log(`  谭老师已上架：counselor_id=${DEMO_COUNSELOR_ID}（C 端首页/预约/IM/学习可直接联调）`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error('种子数据执行失败：', error);
  process.exitCode = 1;
});
