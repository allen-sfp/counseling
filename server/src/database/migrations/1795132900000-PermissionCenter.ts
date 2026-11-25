import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 权限中心基线（A1~A6）：
 * 角色 / 权限点 / 角色权限 / 用户角色 / 菜单 / 接口资源 六张表。
 * 预置数据不在此处插入，由 PermissionService.ensurePresets() 幂等同步（代码即清单）。
 */
export class PermissionCenter1795132900000 implements MigrationInterface {
  name = 'PermissionCenter1795132900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_role\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`role_code\` VARCHAR(64) NOT NULL COMMENT '角色码',
        \`name\` VARCHAR(64) NOT NULL,
        \`data_scope\` VARCHAR(16) NOT NULL DEFAULT 'tenant' COMMENT 'all/tenant（A2-02）',
        \`system\` VARCHAR(16) NOT NULL DEFAULT 'admin' COMMENT 'admin/counselor',
        \`built_in\` TINYINT NOT NULL DEFAULT 0 COMMENT '预置角色不可删（A2-04）',
        \`description\` VARCHAR(255) NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'enabled' COMMENT 'enabled/disabled',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_role_code\` (\`role_code\`),
        KEY \`idx_sys_role_system\` (\`system\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色（A2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_permission\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`perm_code\` VARCHAR(96) NOT NULL COMMENT '权限码，全局唯一（A3-04）',
        \`name\` VARCHAR(64) NOT NULL,
        \`level\` VARCHAR(16) NOT NULL COMMENT 'menu/action（A3-01）',
        \`system\` VARCHAR(16) NOT NULL COMMENT 'admin/counselor',
        \`description\` VARCHAR(255) NULL,
        \`built_in\` TINYINT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_permission_code\` (\`perm_code\`),
        KEY \`idx_sys_permission_system\` (\`system\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='权限点（A3）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_role_permission\` (
        \`role_code\` VARCHAR(64) NOT NULL,
        \`perm_code\` VARCHAR(96) NOT NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`role_code\`, \`perm_code\`),
        KEY \`idx_sys_role_permission_perm\` (\`perm_code\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色权限关联（A2/A3）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_user_role\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`role_code\` VARCHAR(64) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '' COMMENT '租户级绑定携带 tenant_id，平台级为空串',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_user_role\` (\`user_id\`, \`role_code\`, \`tenant_id\`),
        KEY \`idx_sys_user_role_user\` (\`user_id\`),
        KEY \`idx_sys_user_role_role\` (\`role_code\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户角色绑定（A1-02/A2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_menu\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`menu_code\` VARCHAR(96) NOT NULL,
        \`name\` VARCHAR(64) NOT NULL,
        \`path\` VARCHAR(128) NOT NULL,
        \`icon\` VARCHAR(64) NULL,
        \`sort\` INT NOT NULL DEFAULT 0,
        \`parent_code\` VARCHAR(96) NULL,
        \`system\` VARCHAR(16) NOT NULL COMMENT 'admin/counselor（A4-01）',
        \`perm_code\` VARCHAR(96) NOT NULL COMMENT '菜单级权限点（A4-02）',
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'enabled',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_menu_code\` (\`menu_code\`),
        KEY \`idx_sys_menu_system\` (\`system\`),
        KEY \`idx_sys_menu_perm\` (\`perm_code\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜单（A4）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sys_resource\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`resource_code\` VARCHAR(96) NOT NULL,
        \`method\` VARCHAR(8) NOT NULL,
        \`path\` VARCHAR(160) NOT NULL COMMENT '接口路径，支持 :param 占位',
        \`service\` VARCHAR(32) NOT NULL DEFAULT 'seeksoul-server',
        \`risk_level\` VARCHAR(16) NOT NULL DEFAULT 'normal' COMMENT 'normal/sensitive（A5-04）',
        \`perm_code\` VARCHAR(96) NOT NULL COMMENT '绑定的操作级权限点（A5-02）',
        \`description\` VARCHAR(255) NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'enabled',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_sys_resource_code\` (\`resource_code\`),
        KEY \`idx_sys_resource_perm\` (\`perm_code\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='接口资源（A5）'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS `sys_resource`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_menu`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_user_role`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_role_permission`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_permission`');
    await queryRunner.query('DROP TABLE IF EXISTS `sys_role`');
  }
}
