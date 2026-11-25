import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 咨询师 / 来访者档案 / 测评与报告 / 渠道归因与埋点 / 通知（G3、C1-C2、Z2-Z3、G8、G-33）。
 * 金额一律整型分；敏感字段（证件、笔记、建议）VARBINARY 存 AES-256-GCM 密文。
 */
export class CounselorAssessment1795133000000 implements MigrationInterface {
  name = 'CounselorAssessment1795133000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_counselor\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform',
        \`real_name\` VARCHAR(32) NOT NULL,
        \`gender\` VARCHAR(8) NULL,
        \`avatar_url\` VARCHAR(512) NULL,
        \`phone_masked\` VARCHAR(16) NULL,
        \`title\` VARCHAR(64) NULL COMMENT '职称',
        \`intro\` TEXT NULL,
        \`years\` INT NOT NULL DEFAULT 0,
        \`style\` VARCHAR(128) NULL COMMENT '流派',
        \`tags\` JSON NULL,
        \`cert_type\` VARCHAR(32) NULL,
        \`cert_no_enc\` VARBINARY(256) NULL COMMENT '证书编号密文',
        \`cert_files\` JSON NULL,
        \`credential_no\` VARCHAR(64) NULL,
        \`credential_expire_at\` DATETIME NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/pending/approved/rejected/active/suspended',
        \`review_remark\` VARCHAR(512) NULL,
        \`reviewed_by\` VARCHAR(32) NULL,
        \`reviewed_at\` DATETIME NULL,
        \`submitted_at\` DATETIME NULL,
        \`active_at\` DATETIME NULL,
        \`rating\` INT NOT NULL DEFAULT 500 COMMENT '评分x100',
        \`order_count\` INT NOT NULL DEFAULT 0,
        \`is_listed\` TINYINT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_counselor_id\` (\`counselor_id\`),
        UNIQUE KEY \`uk_biz_counselor_user\` (\`user_id\`),
        KEY \`idx_biz_counselor_tenant\` (\`tenant_id\`, \`status\`),
        KEY \`idx_biz_counselor_listed\` (\`status\`, \`is_listed\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='咨询师档案与资质（G-03）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_client_profile\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`profile_id\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`name\` VARCHAR(32) NOT NULL,
        \`gender\` VARCHAR(8) NULL,
        \`birth_year\` INT NULL,
        \`phone_masked\` VARCHAR(16) NULL,
        \`source_channel_id\` VARCHAR(32) NULL,
        \`tags\` JSON NULL,
        \`main_issues\` VARCHAR(512) NULL,
        \`risk_level\` VARCHAR(16) NOT NULL DEFAULT 'normal',
        \`emergency_contact_enc\` VARBINARY(256) NULL,
        \`note_enc\` VARBINARY(4096) NULL COMMENT '咨询笔记密文',
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active',
        \`last_contact_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_profile_id\` (\`profile_id\`),
        UNIQUE KEY \`uk_biz_profile_tenant_user\` (\`tenant_id\`, \`user_id\`),
        KEY \`idx_biz_profile_counselor\` (\`tenant_id\`, \`counselor_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='来访者档案（C2/Z2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_profile_event\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`event_id\` VARCHAR(32) NOT NULL,
        \`profile_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`type\` VARCHAR(32) NOT NULL COMMENT 'note/assessment/appointment/order/reminder/system',
        \`title\` VARCHAR(128) NOT NULL,
        \`content_enc\` VARBINARY(4096) NULL,
        \`ref_type\` VARCHAR(32) NULL,
        \`ref_id\` VARCHAR(32) NULL,
        \`occurred_at\` DATETIME NOT NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_profile_event\` (\`event_id\`),
        KEY \`idx_biz_profile_event_timeline\` (\`profile_id\`, \`occurred_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='来访者时间线（Z2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_care_reminder\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`reminder_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`profile_id\` VARCHAR(32) NOT NULL,
        \`title\` VARCHAR(128) NOT NULL,
        \`content\` VARCHAR(512) NOT NULL,
        \`remind_at\` DATETIME NOT NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending/sent/cancelled',
        \`channels\` JSON NULL,
        \`sent_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_reminder_id\` (\`reminder_id\`),
        KEY \`idx_biz_reminder_due\` (\`status\`, \`remind_at\`),
        KEY \`idx_biz_reminder_counselor\` (\`tenant_id\`, \`counselor_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='关怀提醒（Z2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_channel\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`channel_id\` VARCHAR(32) NOT NULL,
        \`code\` VARCHAR(32) NOT NULL COMMENT '落地短码',
        \`name\` VARCHAR(128) NOT NULL,
        \`type\` VARCHAR(16) NOT NULL DEFAULT 'other' COMMENT 'xhs/douyin/wechat/other',
        \`note_id\` VARCHAR(32) NULL,
        \`account_id\` VARCHAR(32) NULL,
        \`landing_type\` VARCHAR(16) NOT NULL DEFAULT 'landing',
        \`landing_ref\` VARCHAR(32) NULL,
        \`utm\` JSON NULL,
        \`click_count\` INT NOT NULL DEFAULT 0,
        \`register_count\` INT NOT NULL DEFAULT 0,
        \`assessment_count\` INT NOT NULL DEFAULT 0,
        \`order_count\` INT NOT NULL DEFAULT 0,
        \`pay_amount_cent\` INT NOT NULL DEFAULT 0,
        \`cost_cent\` INT NOT NULL DEFAULT 0 COMMENT '渠道投入成本（分）',
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active',
        \`remark\` VARCHAR(256) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_channel_id\` (\`channel_id\`),
        UNIQUE KEY \`uk_biz_channel_code\` (\`code\`),
        KEY \`idx_biz_channel_type\` (\`type\`, \`status\`),
        KEY \`idx_biz_channel_note\` (\`note_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='渠道码（G-08）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_attribution\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`attribution_id\` VARCHAR(32) NOT NULL,
        \`channel_id\` VARCHAR(32) NOT NULL,
        \`code\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`first_touch_at\` DATETIME NOT NULL,
        \`register_at\` DATETIME NULL,
        \`assessment_id\` VARCHAR(32) NULL,
        \`order_id\` VARCHAR(32) NULL,
        \`pay_amount_cent\` INT NOT NULL DEFAULT 0,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'registered' COMMENT 'registered/assessed/ordered/paid',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_attr_id\` (\`attribution_id\`),
        UNIQUE KEY \`uk_biz_attr_channel_user\` (\`channel_id\`, \`user_id\`),
        KEY \`idx_biz_attr_user\` (\`user_id\`),
        KEY \`idx_biz_attr_channel_status\` (\`channel_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='首触归因（G-08）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_event_log\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`event_id\` VARCHAR(48) NOT NULL,
        \`event_name\` VARCHAR(64) NOT NULL,
        \`user_id\` VARCHAR(32) NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '',
        \`channel_id\` VARCHAR(32) NULL,
        \`trace_id\` VARCHAR(64) NULL,
        \`page\` VARCHAR(128) NULL,
        \`ref_type\` VARCHAR(32) NULL,
        \`ref_id\` VARCHAR(32) NULL,
        \`payload\` JSON NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_event_id\` (\`event_id\`),
        KEY \`idx_biz_event_name_time\` (\`event_name\`, \`created_at\`),
        KEY \`idx_biz_event_user\` (\`user_id\`),
        KEY \`idx_biz_event_channel\` (\`channel_id\`),
        KEY \`idx_biz_event_tenant\` (\`tenant_id\`, \`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='埋点事件（G-33）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_notification\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`notification_id\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '',
        \`type\` VARCHAR(32) NOT NULL,
        \`title\` VARCHAR(128) NOT NULL,
        \`content\` VARCHAR(512) NOT NULL,
        \`ref_type\` VARCHAR(32) NULL,
        \`ref_id\` VARCHAR(32) NULL,
        \`read_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_notification_id\` (\`notification_id\`),
        KEY \`idx_biz_notification_user\` (\`user_id\`, \`read_at\`),
        KEY \`idx_biz_notification_tenant\` (\`tenant_id\`, \`type\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='站内通知（C6）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_scale\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`scale_id\` VARCHAR(32) NOT NULL,
        \`code\` VARCHAR(32) NOT NULL,
        \`name\` VARCHAR(64) NOT NULL,
        \`category\` VARCHAR(32) NOT NULL DEFAULT 'emotion',
        \`description\` VARCHAR(512) NULL,
        \`question_count\` INT NOT NULL DEFAULT 0,
        \`duration_min\` INT NOT NULL DEFAULT 5,
        \`scoring_rule\` JSON NULL,
        \`price_cent\` INT NOT NULL DEFAULT 0,
        \`is_paid\` TINYINT NOT NULL DEFAULT 0,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'published',
        \`sort\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_scale_id\` (\`scale_id\`),
        UNIQUE KEY \`uk_biz_scale_code\` (\`code\`),
        KEY \`idx_biz_scale_status\` (\`status\`, \`sort\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='量表（C1）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_scale_question\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`question_id\` VARCHAR(32) NOT NULL,
        \`scale_id\` VARCHAR(32) NOT NULL,
        \`seq\` INT NOT NULL,
        \`title\` VARCHAR(512) NOT NULL,
        \`type\` VARCHAR(16) NOT NULL DEFAULT 'single',
        \`options\` JSON NOT NULL,
        \`dimension\` VARCHAR(32) NULL,
        \`reverse\` TINYINT NOT NULL DEFAULT 0,
        \`required\` TINYINT NOT NULL DEFAULT 1,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_question_id\` (\`question_id\`),
        UNIQUE KEY \`uk_biz_question_scale_seq\` (\`scale_id\`, \`seq\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='量表题目（C1）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_assessment\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`assessment_id\` VARCHAR(32) NOT NULL,
        \`scale_id\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`profile_id\` VARCHAR(32) NULL,
        \`counselor_id\` VARCHAR(32) NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '',
        \`channel_id\` VARCHAR(32) NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/submitted/scored/interrupted',
        \`answers\` JSON NULL,
        \`score\` INT NULL,
        \`dimensions\` JSON NULL,
        \`band\` VARCHAR(32) NULL,
        \`risk_flag\` VARCHAR(16) NOT NULL DEFAULT 'none',
        \`risk_hit_word\` VARCHAR(128) NULL,
        \`draft_expire_at\` DATETIME NULL,
        \`submitted_at\` DATETIME NULL,
        \`duration_sec\` INT NULL,
        \`unlocked\` TINYINT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_assessment_id\` (\`assessment_id\`),
        KEY \`idx_biz_assessment_user\` (\`user_id\`, \`status\`),
        KEY \`idx_biz_assessment_counselor\` (\`counselor_id\`, \`status\`),
        KEY \`idx_biz_assessment_tenant\` (\`tenant_id\`, \`status\`),
        KEY \`idx_biz_assessment_draft\` (\`status\`, \`draft_expire_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测评实例（C1）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_assessment_assignment\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`assignment_id\` VARCHAR(32) NOT NULL,
        \`assessment_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`profile_id\` VARCHAR(32) NULL,
        \`token\` VARCHAR(64) NOT NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending/viewed/submitted/expired',
        \`expires_at\` DATETIME NULL,
        \`viewed_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_assignment_id\` (\`assignment_id\`),
        UNIQUE KEY \`uk_biz_assignment_token\` (\`token\`),
        KEY \`idx_biz_assignment_counselor\` (\`counselor_id\`, \`status\`),
        KEY \`idx_biz_assignment_assessment\` (\`assessment_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测评发放（Z3）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_report\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`report_id\` VARCHAR(32) NOT NULL,
        \`assessment_id\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`summary\` VARCHAR(512) NOT NULL,
        \`bands\` JSON NULL,
        \`suggestions_enc\` VARBINARY(4096) NULL,
        \`interpretation_enc\` VARBINARY(4096) NULL,
        \`interpreted_by\` VARCHAR(32) NULL,
        \`interpreted_at\` DATETIME NULL,
        \`risk_level\` VARCHAR(16) NOT NULL DEFAULT 'none',
        \`share_token\` VARCHAR(64) NULL,
        \`view_count\` INT NOT NULL DEFAULT 0,
        \`unlocked\` TINYINT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_report_id\` (\`report_id\`),
        UNIQUE KEY \`uk_biz_report_assessment\` (\`assessment_id\`),
        UNIQUE KEY \`uk_biz_report_share\` (\`share_token\`),
        KEY \`idx_biz_report_user\` (\`user_id\`, \`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测评报告（C1/Z3）'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'biz_report',
      'biz_assessment_assignment',
      'biz_assessment',
      'biz_scale_question',
      'biz_scale',
      'biz_notification',
      'biz_event_log',
      'biz_attribution',
      'biz_channel',
      'biz_care_reminder',
      'biz_profile_event',
      'biz_client_profile',
      'biz_counselor',
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS \`${table}\``);
    }
  }
}
