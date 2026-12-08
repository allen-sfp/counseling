import { MigrationInterface, QueryRunner } from 'typeorm';

/** 趣味文字题服务端计分规则（type_match 类型标签等） */
export class QuizScoringRule1795860000000 implements MigrationInterface {
  name = 'QuizScoringRule1795860000000';

  private async hasColumn(queryRunner: QueryRunner, table: string, column: string): Promise<boolean> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      [table, column],
    );
    return Number(rows?.[0]?.n ?? 0) > 0;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.hasColumn(queryRunner, 'biz_quiz', 'scoring_rule'))) {
      await queryRunner.query(
        'ALTER TABLE `biz_quiz` ADD COLUMN `scoring_rule` JSON NULL COMMENT \'趣味题计分规则（服务端权威）\' AFTER `cover_url`',
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.hasColumn(queryRunner, 'biz_quiz', 'scoring_rule')) {
      await queryRunner.query('ALTER TABLE `biz_quiz` DROP COLUMN `scoring_rule`');
    }
  }
}
