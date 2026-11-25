import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 订单履约对象（C3）：支付成功后按 ref_type/ref_id 解锁报告或确认预约。
 */
export class OrderRef1795133400000 implements MigrationInterface {
  name = 'OrderRef1795133400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`biz_order\` ADD COLUMN \`ref_type\` VARCHAR(16) NULL COMMENT 'assessment/appointment/offering' AFTER \`marketing_code\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`biz_order\` ADD COLUMN \`ref_id\` VARCHAR(32) NULL COMMENT '履约对象 ID' AFTER \`ref_type\``,
    );
    await queryRunner.query(`ALTER TABLE \`biz_order\` ADD KEY \`idx_biz_order_ref\` (\`ref_type\`, \`ref_id\`)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \`biz_order\` DROP KEY \`idx_biz_order_ref\``);
    await queryRunner.query(`ALTER TABLE \`biz_order\` DROP COLUMN \`ref_id\``);
    await queryRunner.query(`ALTER TABLE \`biz_order\` DROP COLUMN \`ref_type\``);
  }
}
