import { MigrationInterface, QueryRunner } from 'typeorm';

/** 趣味题结果中文标签持久化：提交时固化 result_label，刷新报告不丢失中文标签 */
export class QuizResultLabel1795860000001 implements MigrationInterface {
  name = 'QuizResultLabel1795860000001';

  private async hasColumn(queryRunner: QueryRunner, table: string, column: string): Promise<boolean> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      [table, column],
    );
    return Number(rows?.[0]?.n ?? 0) > 0;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.hasColumn(queryRunner, 'biz_quiz_result', 'result_label'))) {
      await queryRunner.query(
        "ALTER TABLE `biz_quiz_result` ADD COLUMN `result_label` VARCHAR(128) NULL COMMENT '趣味题结果中文标签' AFTER `result_type`",
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.hasColumn(queryRunner, 'biz_quiz_result', 'result_label')) {
      await queryRunner.query('ALTER TABLE `biz_quiz_result` DROP COLUMN `result_label`');
    }
  }
}
