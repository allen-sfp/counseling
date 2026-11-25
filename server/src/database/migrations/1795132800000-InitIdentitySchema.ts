import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 基线迁移：身份与审计底座（G1/G2/G-26~G-30、A6）。
 * 所有业务表后续迁移均基于此结构；索引与唯一约束的定义以本脚本为准。
 */
export class InitIdentitySchema1795132800000 implements MigrationInterface {
  name = 'InitIdentitySchema1795132800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_user\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`user_id\` VARCHAR(32) NOT NULL COMMENT '全局唯一用户ID',
        \`openid\` VARCHAR(64) NULL COMMENT '微信openid',
        \`union_id\` VARCHAR(64) NULL COMMENT '微信unionid',
        \`phone_enc\` VARBINARY(256) NULL COMMENT '手机号AES-256-GCM密文',
        \`phone_hash\` VARCHAR(64) NULL COMMENT '手机号HMAC检索哈希',
        \`nickname\` VARCHAR(64) NULL,
        \`avatar_url\` VARCHAR(512) NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active' COMMENT 'active/disabled',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_user_user_id\` (\`user_id\`),
        UNIQUE KEY \`uk_sys_user_openid\` (\`openid\`),
        KEY \`idx_sys_user_phone_hash\` (\`phone_hash\`),
        KEY \`idx_sys_user_status\` (\`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='全局用户（G-26~G-28）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_tenant\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`owner_user_id\` VARCHAR(32) NOT NULL COMMENT '咨询师user_id',
        \`name\` VARCHAR(64) NOT NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active' COMMENT 'active/suspended/closed',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_tenant_tenant_id\` (\`tenant_id\`),
        KEY \`idx_sys_tenant_owner\` (\`owner_user_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='租户（G-01）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_user_identity\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`identity_type\` VARCHAR(24) NOT NULL COMMENT 'client/counselor/operator/admin',
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '' COMMENT '平台级身份为空串',
        \`counselor_id\` VARCHAR(32) NULL,
        \`last_login_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_user_identity\` (\`user_id\`, \`identity_type\`, \`tenant_id\`),
        KEY \`idx_sys_user_identity_tenant\` (\`tenant_id\`),
        KEY \`idx_sys_user_identity_type\` (\`identity_type\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户身份映射（G-28）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_audit_log\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '',
        \`actor\` VARCHAR(64) NOT NULL COMMENT '操作账号',
        \`action\` VARCHAR(64) NOT NULL COMMENT '动作',
        \`target\` VARCHAR(128) NULL COMMENT '对象',
        \`result\` VARCHAR(16) NOT NULL COMMENT 'success/denied/failed',
        \`before_value\` JSON NULL,
        \`after_value\` JSON NULL,
        \`ip\` VARCHAR(64) NULL,
        \`trace_id\` VARCHAR(64) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`idx_sys_audit_log_actor\` (\`actor\`),
        KEY \`idx_sys_audit_log_action\` (\`action\`),
        KEY \`idx_sys_audit_log_tenant\` (\`tenant_id\`),
        KEY \`idx_sys_audit_log_created\` (\`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='审计日志（A6）'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS `sys_audit_log`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_user_identity`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_tenant`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_user`');
  }
}
