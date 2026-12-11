import { MigrationInterface, QueryRunner } from 'typeorm';

/** 用户收藏表（C 端，仅测评）：user_id + quiz_id 唯一，重复收藏幂等 */
export class UserFavorite1795860000007 implements MigrationInterface {
  name = 'UserFavorite1795860000007';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
      ['biz_user_favorite'],
    );
    if (Number(rows?.[0]?.n ?? 0) > 0) return;

    await queryRunner.query(`CREATE TABLE \`biz_user_favorite\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT 'platform' COMMENT '租户',
      \`favorite_id\` VARCHAR(32) NOT NULL COMMENT '收藏业务ID',
      \`user_id\` VARCHAR(32) NOT NULL COMMENT '用户ID',
      \`quiz_id\` VARCHAR(64) NOT NULL COMMENT '测评ID（biz_quiz.quiz_id 或量表 code）',
      \`name\` VARCHAR(128) NOT NULL COMMENT '测评名称快照',
      \`kind\` VARCHAR(16) NOT NULL COMMENT 'fun_text|fun_image|scale',
      \`cover_url\` VARCHAR(512) NULL COMMENT '封面快照',
      \`description\` VARCHAR(512) NULL COMMENT '简介快照',
      \`question_count\` INT NOT NULL DEFAULT 0 COMMENT '题数快照',
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uk_favorite_id\` (\`favorite_id\`),
      UNIQUE KEY \`uk_user_quiz\` (\`user_id\`, \`quiz_id\`),
      KEY \`idx_user_time\` (\`user_id\`, \`created_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户收藏（测评）'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS `biz_user_favorite`');
  }
}
