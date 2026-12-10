import { MigrationInterface, QueryRunner } from 'typeorm';

/** 趣味玩法与社交增长（v1.0）：互测配对/游客答案/对比报告/勋章定义/用户勋章 5 张表 */
export class SocialGrowth1795860000005 implements MigrationInterface {
  name = 'SocialGrowth1795860000005';

  private async hasTable(queryRunner: QueryRunner, table: string): Promise<boolean> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
      [table],
    );
    return Number(rows?.[0]?.n ?? 0) > 0;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.hasTable(queryRunner, 'biz_quiz_pairing'))) {
      await queryRunner.query(`CREATE TABLE \`biz_quiz_pairing\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
        \`pairing_id\` VARCHAR(32) NOT NULL COMMENT '配对业务ID',
        \`quiz_id\` VARCHAR(64) NOT NULL COMMENT '测评ID',
        \`mode\` VARCHAR(24) NOT NULL DEFAULT 'type_match' COMMENT 'type_match|perspective',
        \`initiator_id\` VARCHAR(32) NOT NULL COMMENT '发起人',
        \`partner_id\` VARCHAR(32) NULL COMMENT '对方(claim后回填,游客为NULL)',
        \`token\` VARCHAR(48) NOT NULL COMMENT '分享令牌',
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending|completed',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_pairing_id\` (\`pairing_id\`),
        UNIQUE KEY \`uk_pairing_token\` (\`token\`),
        KEY \`idx_pairing_initiator\` (\`initiator_id\`, \`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='互测配对关系'`);
    }

    if (!(await this.hasTable(queryRunner, 'biz_quiz_answer_guest'))) {
      await queryRunner.query(`CREATE TABLE \`biz_quiz_answer_guest\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
        \`answer_id\` VARCHAR(32) NOT NULL COMMENT '答案业务ID',
        \`pairing_id\` VARCHAR(32) NOT NULL COMMENT '配对ID',
        \`user_id\` VARCHAR(32) NULL COMMENT '归属用户(游客为NULL, claim后回填)',
        \`role\` VARCHAR(16) NOT NULL COMMENT 'self|partner',
        \`answers_json\` JSON NOT NULL COMMENT '答案, 键为题号',
        \`result_type\` VARCHAR(64) NULL COMMENT 'type_match结果类型',
        \`dimension_scores\` JSON NULL COMMENT '维度分(perspective)',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_answer_id\` (\`answer_id\`),
        KEY \`idx_answer_pairing\` (\`pairing_id\`, \`role\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='互测游客/好友答案'`);
    }

    if (!(await this.hasTable(queryRunner, 'biz_pairing_report'))) {
      await queryRunner.query(`CREATE TABLE \`biz_pairing_report\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
        \`report_id\` VARCHAR(32) NOT NULL COMMENT '报告业务ID',
        \`pairing_id\` VARCHAR(32) NOT NULL COMMENT '配对ID',
        \`mode\` VARCHAR(24) NOT NULL COMMENT 'type_match|perspective',
        \`comparison_json\` JSON NULL COMMENT '类型对比解读',
        \`radar_json\` JSON NULL COMMENT '雷达图数据',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_pairing_report_id\` (\`report_id\`),
        KEY \`idx_report_pairing\` (\`pairing_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='互测对比报告'`);
    }

    if (!(await this.hasTable(queryRunner, 'biz_badge_def'))) {
      await queryRunner.query(`CREATE TABLE \`biz_badge_def\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
        \`badge_key\` VARCHAR(64) NOT NULL COMMENT '勋章业务key',
        \`name\` VARCHAR(64) NOT NULL COMMENT '勋章名',
        \`emoji\` VARCHAR(16) NULL COMMENT '图标',
        \`category\` VARCHAR(32) NULL COMMENT '探索|社交|习惯|收集',
        \`event_type\` VARCHAR(48) NOT NULL COMMENT '解锁事件',
        \`need_count\` INT NOT NULL DEFAULT 1 COMMENT '所需次数',
        \`description\` VARCHAR(255) NULL COMMENT '一句话描述',
        \`sort\` INT NOT NULL DEFAULT 0 COMMENT '排序',
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_badge_key\` (\`badge_key\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='勋章定义'`);
    }

    if (!(await this.hasTable(queryRunner, 'biz_user_badge'))) {
      await queryRunner.query(`CREATE TABLE \`biz_user_badge\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
        \`user_id\` VARCHAR(32) NOT NULL COMMENT '用户ID',
        \`badge_key\` VARCHAR(64) NOT NULL COMMENT '勋章key',
        \`source_event\` VARCHAR(64) NULL COMMENT '触发事件(审计)',
        \`unlocked_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '解锁时间',
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_user_badge\` (\`user_id\`, \`badge_key\`),
        KEY \`idx_user_badge_user\` (\`user_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户勋章'`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const t of [
      'biz_user_badge',
      'biz_badge_def',
      'biz_pairing_report',
      'biz_quiz_answer_guest',
      'biz_quiz_pairing',
    ]) {
      if (await this.hasTable(queryRunner, t)) {
        await queryRunner.query(`DROP TABLE \`${t}\``);
      }
    }
  }
}
