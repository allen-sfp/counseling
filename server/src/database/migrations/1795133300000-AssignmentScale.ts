import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 测评发放改为引用量表而非测评实例（Z3）：
 * 发放时还不存在测评，打开专属链接后才创建草稿实例。
 */
export class AssignmentScale1795133300000 implements MigrationInterface {
  name = 'AssignmentScale1795133300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`biz_assessment_assignment\` MODIFY COLUMN \`assessment_id\` VARCHAR(32) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE \`biz_assessment_assignment\` ADD COLUMN \`scale_id\` VARCHAR(32) NOT NULL DEFAULT '' COMMENT '发放量表 ID' AFTER \`assessment_id\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`biz_assessment_assignment\` ADD KEY \`idx_biz_assignment_scale\` (\`scale_id\`)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \`biz_assessment_assignment\` DROP KEY \`idx_biz_assignment_scale\``);
    await queryRunner.query(`ALTER TABLE \`biz_assessment_assignment\` DROP COLUMN \`scale_id\``);
  }
}
