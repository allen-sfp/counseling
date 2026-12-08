import { MigrationInterface, QueryRunner } from 'typeorm';

/** 每日一问打卡表（v0.7.5）：用户每天一条，唯一索引防重复打卡 */
export class DailyCheckin1795860000002 implements MigrationInterface {
  name = 'DailyCheckin1795860000002';

  private async hasTable(queryRunner: QueryRunner, table: string): Promise<boolean> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
      [table],
    );
    return Number(rows?.[0]?.n ?? 0) > 0;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.hasTable(queryRunner, 'biz_daily_checkin'))) {
      await queryRunner.query(
        `CREATE TABLE \`biz_daily_checkin\` (
          \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
          \`checkin_id\` VARCHAR(32) NOT NULL COMMENT '打卡业务ID',
          \`user_id\` VARCHAR(32) NOT NULL COMMENT '用户ID',
          \`check_date\` VARCHAR(10) NOT NULL COMMENT '打卡自然日 YYYY-MM-DD',
          \`question_id\` VARCHAR(16) NOT NULL COMMENT '题目ID',
          \`option_index\` TINYINT NOT NULL DEFAULT 0 COMMENT '所选选项序号 0-3',
          \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uk_checkin_id\` (\`checkin_id\`),
          UNIQUE KEY \`uk_user_date\` (\`user_id\`, \`check_date\`),
          KEY \`idx_user_date\` (\`user_id\`, \`check_date\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='每日一问打卡'`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.hasTable(queryRunner, 'biz_daily_checkin')) {
      await queryRunner.query('DROP TABLE `biz_daily_checkin`');
    }
  }
}
