import { MigrationInterface, QueryRunner } from 'typeorm';

/** 用户反馈表（C 端提交 / 运营端查看） */
export class UserFeedback1795860000006 implements MigrationInterface {
  name = 'UserFeedback1795860000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
      ['biz_user_feedback'],
    );
    if (Number(rows?.[0]?.n ?? 0) > 0) return;

    await queryRunner.query(`CREATE TABLE \`biz_user_feedback\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
      \`feedback_id\` VARCHAR(32) NOT NULL COMMENT '反馈业务ID',
      \`user_id\` VARCHAR(32) NULL COMMENT '提交用户（游客为NULL）',
      \`type\` VARCHAR(16) NOT NULL COMMENT 'problem|suggestion|other',
      \`content\` VARCHAR(500) NOT NULL COMMENT '反馈内容',
      \`contact\` VARCHAR(64) NULL COMMENT '可选联系方式',
      \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending|resolved|ignored',
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uk_feedback_id\` (\`feedback_id\`),
      KEY \`idx_feedback_status_time\` (\`status\`, \`created_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户反馈'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS `biz_user_feedback`');
  }
}
