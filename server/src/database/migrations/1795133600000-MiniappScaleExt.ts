import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 扩展现有量表/题目/报告表以支撑测试小程序（技术方案 §8.7 / T-37/T-68/T-70）。
 * - biz_scale：引导页三段文案（介绍/理论/须知）+ 版权闸门字段（commercial_use/launch_status/copyright/source）。
 * - biz_scale_question：题干图（stem_image）支撑李克特之外的图片题呈现。
 * - biz_report：unlock_status 与 biz_quiz_result 对齐（basic/quota/paid）。
 * 采用 MySQL 8 的 ADD COLUMN IF NOT EXISTS 幂等写法，重复执行不报错。
 */
export class MiniappScaleExt1795133600000 implements MigrationInterface {
  name = 'MiniappScaleExt1795133600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 量表：引导页三段文案（T-67/T-68）
    await queryRunner.query(`
      ALTER TABLE \`biz_scale\`
        ADD COLUMN IF NOT EXISTS \`guide_intro\` JSON NULL COMMENT '01 测评介绍',
        ADD COLUMN IF NOT EXISTS \`guide_theory\` JSON NULL COMMENT '02 测评理论（来源/编制者/信效度）',
        ADD COLUMN IF NOT EXISTS \`guide_notice\` JSON NULL COMMENT '03 测评须知'
    `);

    // 量表：版权闸门（T-37/T-70）
    await queryRunner.query(`
      ALTER TABLE \`biz_scale\`
        ADD COLUMN IF NOT EXISTS \`commercial_use\` VARCHAR(32) NOT NULL DEFAULT 'pending_verification' COMMENT 'allowed/allowed_with_attribution/allowed_with_caution/license_required/pending_verification',
        ADD COLUMN IF NOT EXISTS \`launch_status\` VARCHAR(32) NOT NULL DEFAULT 'blocked_pending_verification' COMMENT 'ready/ready_with_translation_review/blocked_pending_license/blocked_pending_verification',
        ADD COLUMN IF NOT EXISTS \`copyright\` VARCHAR(64) NULL,
        ADD COLUMN IF NOT EXISTS \`source\` VARCHAR(256) NULL,
        ADD COLUMN IF NOT EXISTS \`timeframe\` VARCHAR(64) NULL COMMENT '作答时间窗，如近两周'
    `);
    await queryRunner.query(`
      ALTER TABLE \`biz_scale\`
        ADD KEY IF NOT EXISTS \`idx_biz_scale_launch\` (\`launch_status\`, \`commercial_use\`)
    `);

    // 量表题目：题干图（图片题呈现，T-11）
    await queryRunner.query(`
      ALTER TABLE \`biz_scale_question\`
        ADD COLUMN IF NOT EXISTS \`stem_image\` VARCHAR(512) NULL
    `);

    // 报告：解锁状态与小程序结果表对齐（T-50/T-59）
    await queryRunner.query(`
      ALTER TABLE \`biz_report\`
        ADD COLUMN IF NOT EXISTS \`unlock_status\` VARCHAR(16) NOT NULL DEFAULT 'basic' COMMENT 'basic/quota/paid'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \`biz_report\` DROP COLUMN IF EXISTS \`unlock_status\``);
    await queryRunner.query(`ALTER TABLE \`biz_scale_question\` DROP COLUMN IF EXISTS \`stem_image\``);
    await queryRunner.query(`ALTER TABLE \`biz_scale\` DROP INDEX IF EXISTS \`idx_biz_scale_launch\``);
    await queryRunner.query(`
      ALTER TABLE \`biz_scale\`
        DROP COLUMN IF EXISTS \`timeframe\`,
        DROP COLUMN IF EXISTS \`source\`,
        DROP COLUMN IF EXISTS \`copyright\`,
        DROP COLUMN IF EXISTS \`launch_status\`,
        DROP COLUMN IF EXISTS \`commercial_use\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`biz_scale\`
        DROP COLUMN IF EXISTS \`guide_notice\`,
        DROP COLUMN IF EXISTS \`guide_theory\`,
        DROP COLUMN IF EXISTS \`guide_intro\`
    `);
  }
}
