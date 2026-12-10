import { MigrationInterface, QueryRunner } from 'typeorm';

/** 情绪日记表（v0.8.0）：每用户每天一条，唯一索引防重复、重复保存覆盖 */
export class EmotionJournal1795860000004 implements MigrationInterface {
  name = 'EmotionJournal1795860000004';

  private async hasTable(queryRunner: QueryRunner, table: string): Promise<boolean> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
      [table],
    );
    return Number(rows?.[0]?.n ?? 0) > 0;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.hasTable(queryRunner, 'biz_emotion_journal'))) {
      await queryRunner.query(
        `CREATE TABLE \`biz_emotion_journal\` (
          \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
          \`journal_id\` VARCHAR(32) NOT NULL COMMENT '日记业务ID',
          \`user_id\` VARCHAR(32) NOT NULL COMMENT '用户ID',
          \`journal_date\` VARCHAR(10) NOT NULL COMMENT '自然日 YYYY-MM-DD',
          \`emotion\` VARCHAR(16) NOT NULL COMMENT '情绪 key',
          \`intensity\` TINYINT NOT NULL DEFAULT 1 COMMENT '强度 1-5',
          \`content\` TEXT NULL COMMENT '一句话记录',
          \`tags\` VARCHAR(255) NOT NULL DEFAULT '[]' COMMENT '标签 JSON 数组',
          \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_journal_id\` (\`journal_id\`),
          UNIQUE KEY \`uk_user_date\` (\`user_id\`, \`journal_date\`),
          KEY \`idx_user_date\` (\`user_id\`, \`journal_date\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='情绪日记'`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.hasTable(queryRunner, 'biz_emotion_journal')) {
      await queryRunner.query('DROP TABLE `biz_emotion_journal`');
    }
  }
}
