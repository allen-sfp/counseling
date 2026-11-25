import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 内容学习 / 营销审批 / 小红书运营（C5、O2、P3、P6、X1-X5）。
 */
export class ContentMarketingXhs1795133200000 implements MigrationInterface {
  name = 'ContentMarketingXhs1795133200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_learning_class\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`class_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`title\` VARCHAR(128) NOT NULL,
        \`description\` VARCHAR(512) NULL,
        \`cover_url\` VARCHAR(512) NULL,
        \`counselor_id\` VARCHAR(32) NULL,
        \`start_at\` DATETIME NULL,
        \`end_at\` DATETIME NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/published/closed',
        \`sort\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_class_id\` (\`class_id\`),
        KEY \`idx_biz_class_tenant\` (\`tenant_id\`, \`status\`, \`sort\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学习班级（C5）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_content\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`content_id\` VARCHAR(32) NOT NULL,
        \`class_id\` VARCHAR(32) NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '',
        \`title\` VARCHAR(128) NOT NULL,
        \`type\` VARCHAR(16) NOT NULL DEFAULT 'article' COMMENT 'article/audio/video',
        \`body\` MEDIUMTEXT NULL,
        \`media_url\` VARCHAR(512) NULL,
        \`duration_sec\` INT NOT NULL DEFAULT 0,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/pending/approved/rejected/published/offline',
        \`risk_hits\` JSON NULL,
        \`author_id\` VARCHAR(32) NULL,
        \`reviewed_by\` VARCHAR(32) NULL,
        \`reviewed_at\` DATETIME NULL,
        \`review_remark\` VARCHAR(512) NULL,
        \`published_at\` DATETIME NULL,
        \`view_count\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_content_id\` (\`content_id\`),
        KEY \`idx_biz_content_status\` (\`status\`, \`created_at\`),
        KEY \`idx_biz_content_class\` (\`class_id\`, \`status\`),
        KEY \`idx_biz_content_tenant\` (\`tenant_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='内容（C5/O2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_learning_progress\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`progress_id\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`content_id\` VARCHAR(32) NOT NULL,
        \`class_id\` VARCHAR(32) NULL,
        \`position_sec\` INT NOT NULL DEFAULT 0,
        \`percent\` INT NOT NULL DEFAULT 0,
        \`completed_at\` DATETIME NULL,
        \`last_at\` DATETIME NOT NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_progress_id\` (\`progress_id\`),
        UNIQUE KEY \`uk_biz_progress_user_content\` (\`user_id\`, \`content_id\`),
        KEY \`idx_biz_progress_class\` (\`class_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学习进度（C5）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_marketing_config\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`config_id\` VARCHAR(32) NOT NULL,
        \`code\` VARCHAR(32) NOT NULL,
        \`name\` VARCHAR(128) NOT NULL,
        \`type\` VARCHAR(16) NOT NULL COMMENT 'first_order/limited_time/quota/bundle',
        \`rules\` JSON NOT NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/pending_approval/approved/rejected/active/offline',
        \`created_by\` VARCHAR(32) NOT NULL,
        \`updated_by\` VARCHAR(32) NULL,
        \`submitted_at\` DATETIME NULL,
        \`reviewed_by\` VARCHAR(32) NULL,
        \`reviewed_at\` DATETIME NULL,
        \`review_remark\` VARCHAR(512) NULL,
        \`start_at\` DATETIME NULL,
        \`end_at\` DATETIME NULL,
        \`version\` INT NOT NULL DEFAULT 1,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_marketing_id\` (\`config_id\`),
        UNIQUE KEY \`uk_biz_marketing_code\` (\`code\`),
        KEY \`idx_biz_marketing_status\` (\`status\`, \`type\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='营销配置（P3/P6）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_xhs_keyword\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`keyword_id\` VARCHAR(32) NOT NULL,
        \`word\` VARCHAR(64) NOT NULL,
        \`category\` VARCHAR(32) NULL,
        \`search_volume\` INT NOT NULL DEFAULT 0,
        \`competition\` VARCHAR(16) NOT NULL DEFAULT 'medium',
        \`intent\` VARCHAR(16) NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active',
        \`note\` VARCHAR(256) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_xhs_keyword_id\` (\`keyword_id\`),
        KEY \`idx_biz_xhs_keyword_word\` (\`word\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='小红书关键词（X1）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_xhs_topic\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`topic_id\` VARCHAR(32) NOT NULL,
        \`title\` VARCHAR(128) NOT NULL,
        \`keyword_ids\` JSON NULL,
        \`angle\` VARCHAR(64) NULL,
        \`audience\` VARCHAR(128) NULL,
        \`pain_points\` VARCHAR(512) NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/ready/used',
        \`score\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_xhs_topic_id\` (\`topic_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='小红书选题（X1）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_xhs_account\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`account_id\` VARCHAR(32) NOT NULL,
        \`nickname\` VARCHAR(64) NOT NULL,
        \`xhs_user_id\` VARCHAR(64) NULL,
        \`persona\` VARCHAR(64) NULL,
        \`category\` VARCHAR(32) NULL,
        \`follower_count\` INT NOT NULL DEFAULT 0,
        \`note_count\` INT NOT NULL DEFAULT 0,
        \`health_score\` INT NOT NULL DEFAULT 100,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active' COMMENT 'active/paused/banned',
        \`daily_limit\` INT NOT NULL DEFAULT 3,
        \`last_publish_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_xhs_account_id\` (\`account_id\`),
        KEY \`idx_biz_xhs_account_status\` (\`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='小红书账号矩阵（X3）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_xhs_note\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`note_id\` VARCHAR(32) NOT NULL,
        \`title\` VARCHAR(128) NOT NULL,
        \`body\` MEDIUMTEXT NULL,
        \`topic_id\` VARCHAR(32) NULL,
        \`account_id\` VARCHAR(32) NULL,
        \`keyword_ids\` JSON NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/ai_draft/pending_review/approved/rejected/published/platform_rejected',
        \`risk_hits\` JSON NULL,
        \`channel_id\` VARCHAR(32) NULL,
        \`channel_code\` VARCHAR(32) NULL,
        \`published_at\` DATETIME NULL,
        \`review_remark\` VARCHAR(512) NULL,
        \`views\` INT NOT NULL DEFAULT 0,
        \`likes\` INT NOT NULL DEFAULT 0,
        \`comments\` INT NOT NULL DEFAULT 0,
        \`collects\` INT NOT NULL DEFAULT 0,
        \`dms\` INT NOT NULL DEFAULT 0,
        \`leads\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_xhs_note_id\` (\`note_id\`),
        KEY \`idx_biz_xhs_note_status\` (\`status\`, \`created_at\`),
        KEY \`idx_biz_xhs_note_account\` (\`account_id\`),
        KEY \`idx_biz_xhs_note_channel\` (\`channel_code\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='小红书笔记（X2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_xhs_script\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`script_id\` VARCHAR(32) NOT NULL,
        \`scene\` VARCHAR(32) NOT NULL COMMENT 'greeting/quote/objection/close',
        \`title\` VARCHAR(64) NOT NULL,
        \`content\` VARCHAR(1024) NOT NULL,
        \`tags\` JSON NULL,
        \`use_count\` INT NOT NULL DEFAULT 0,
        \`conversion_rate\` INT NOT NULL DEFAULT 0 COMMENT '转化率x100',
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_xhs_script_id\` (\`script_id\`),
        KEY \`idx_biz_xhs_script_scene\` (\`scene\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='话术库（X4）'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'biz_xhs_script',
      'biz_xhs_note',
      'biz_xhs_account',
      'biz_xhs_topic',
      'biz_xhs_keyword',
      'biz_marketing_config',
      'biz_learning_progress',
      'biz_content',
      'biz_learning_class',
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS \`${table}\``);
    }
  }
}
