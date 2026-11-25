import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 测试小程序专有表（技术方案 §8 / 产品设计 v1.4 T-01～T-70）。
 * 新增 6 张表：quiz / quiz_question / quiz_session / quiz_result / quota / risk_event。
 * - 全部带 tenant_id（G-01），主键 BIGINT UNSIGNED 自增，含 deleted_at（风险审计表除外）。
 * - 金额/计数整型；JSON 字段存题目/答案/维度；风险审计只存触发规则与动作，不存答案内容（T-27/G-23）。
 * - 表前缀统一 biz_，与平台现有表命名一致。
 */
export class MiniappQuizCore1795133500000 implements MigrationInterface {
  name = 'MiniappQuizCore1795133500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 测试/内容定义
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_quiz\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform',
        \`quiz_id\` VARCHAR(64) NOT NULL COMMENT '业务ID，如 EMO_WEATHER',
        \`name\` VARCHAR(128) NOT NULL,
        \`category\` VARCHAR(32) NULL,
        \`kind\` ENUM('fun_text','fun_image','scale') NOT NULL,
        \`question_count\` INT NOT NULL DEFAULT 0,
        \`estimated_minutes\` INT NOT NULL DEFAULT 0,
        \`cover_url\` VARCHAR(512) NULL,
        \`metric\` VARCHAR(64) NULL COMMENT '吸睛角标：爆/热/新',
        \`tested_count\` INT NOT NULL DEFAULT 0,
        \`ab_titles\` JSON NULL COMMENT '{"A":"...","B":"..."}',
        \`status\` ENUM('online','offline') NOT NULL DEFAULT 'online',
        \`sort\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_quiz_tenant_id\` (\`tenant_id\`, \`quiz_id\`),
        KEY \`idx_biz_quiz_status_sort\` (\`tenant_id\`, \`status\`, \`sort\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测试定义（T-06/T-28/T-29/T-31）'
    `);

    // 题目（文字/图片统一）
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_quiz_question\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform',
        \`quiz_id\` VARCHAR(64) NOT NULL,
        \`no\` INT NOT NULL,
        \`type\` ENUM('scenario','likert','image') NOT NULL,
        \`text\` VARCHAR(512) NULL COMMENT '题干（图片题可为空，用 stem_image）',
        \`stem_image\` VARCHAR(512) NULL,
        \`option_images\` JSON NULL,
        \`options\` JSON NULL COMMENT '[{"label":"完全没有","score":0},...]',
        \`correct\` VARCHAR(8) NULL COMMENT '图片题正确答案字母',
        \`dimension\` VARCHAR(32) NULL,
        \`reverse\` TINYINT NOT NULL DEFAULT 0,
        \`explanation\` VARCHAR(512) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_quiz_q_no\` (\`tenant_id\`, \`quiz_id\`, \`no\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='题目（T-11/T-69）'
    `);

    // 答题会话
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_quiz_session\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform',
        \`session_id\` VARCHAR(64) NOT NULL,
        \`user_id\` VARCHAR(32) NULL,
        \`device_id\` VARCHAR(64) NULL,
        \`quiz_id\` VARCHAR(64) NOT NULL,
        \`kind\` ENUM('fun_text','fun_image','scale') NULL,
        \`status\` ENUM('ongoing','completed','interrupted','expired') NOT NULL DEFAULT 'ongoing',
        \`current_no\` INT NOT NULL DEFAULT 0,
        \`answers\` JSON NULL COMMENT '{"1":{"option":"A","score":0,"durationMs":3200}}',
        \`started_at\` DATETIME NULL,
        \`submitted_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_quiz_session_id\` (\`session_id\`),
        KEY \`idx_biz_quiz_session_user\` (\`tenant_id\`, \`user_id\`, \`status\`),
        KEY \`idx_biz_quiz_session_device\` (\`tenant_id\`, \`device_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='答题会话（T-07～T-10/T-27）'
    `);

    // 结果与计分
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_quiz_result\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform',
        \`report_id\` VARCHAR(64) NOT NULL,
        \`session_id\` VARCHAR(64) NOT NULL,
        \`user_id\` VARCHAR(32) NULL,
        \`quiz_id\` VARCHAR(64) NOT NULL,
        \`total\` INT NULL,
        \`total_max\` INT NULL,
        \`level\` VARCHAR(32) NULL,
        \`result_type\` VARCHAR(64) NULL,
        \`dimensions\` JSON NULL,
        \`risk_level\` ENUM('low','medium','high') NULL,
        \`unlock_status\` ENUM('basic','quota','paid') NOT NULL DEFAULT 'basic',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_quiz_result_report\` (\`report_id\`),
        KEY \`idx_biz_quiz_result_user_quiz\` (\`tenant_id\`, \`user_id\`, \`quiz_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测评结果（T-13～T-16/T-50/T-59）'
    `);

    // 每周免费额度
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_quota\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform',
        \`user_key\` VARCHAR(64) NOT NULL COMMENT 'user_id 或 device_id',
        \`week_key\` VARCHAR(16) NOT NULL COMMENT '如 2026-W48',
        \`total\` INT NOT NULL DEFAULT 3,
        \`used\` INT NOT NULL DEFAULT 0,
        \`reward_used\` INT NOT NULL DEFAULT 0 COMMENT '当日视频补充次数',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_quota_key_week\` (\`tenant_id\`, \`user_key\`, \`week_key\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='每周免费额度（T-49～T-54，3次/周，周一重置）'
    `);

    // 高风险事件审计（不存答案内容）
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_risk_event\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform',
        \`session_id\` VARCHAR(64) NOT NULL,
        \`user_id\` VARCHAR(32) NULL,
        \`quiz_id\` VARCHAR(64) NULL,
        \`trigger_rule\` VARCHAR(128) NULL,
        \`level\` ENUM('medium','high') NOT NULL DEFAULT 'high',
        \`action\` VARCHAR(64) NULL COMMENT 'interrupt/crisis_resource',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`idx_biz_risk_event_tenant_time\` (\`tenant_id\`, \`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='高风险事件审计（G-23/T-27/T-53，不含答案）'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`biz_risk_event\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`biz_quota\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`biz_quiz_result\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`biz_quiz_session\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`biz_quiz_question\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`biz_quiz\``);
  }
}
