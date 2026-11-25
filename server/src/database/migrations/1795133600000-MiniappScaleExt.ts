import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 扩展现有量表/题目/报告表以支撑测试小程序（技术方案 §8.7 / T-37/T-68/T-70）。
 * - biz_scale：引导页三段文案（介绍/理论/须知）+ 版权闸门字段（commercial_use/launch_status/copyright/source/timeframe）。
 * - biz_scale_question：题干图（stem_image）支撑李克特之外的图片题呈现。
 * - biz_report：unlock_status 与 biz_quiz_result 对齐（basic/quota/paid）。
 * MySQL 8.0 不支持 ADD COLUMN IF NOT EXISTS，故用 information_schema 判断后再 ALTER（幂等）。
 */
export class MiniappScaleExt1795133600000 implements MigrationInterface {
  name = 'MiniappScaleExt1795133600000';

  /** 判断列是否存在 */
  private async hasColumn(queryRunner: QueryRunner, table: string, column: string): Promise<boolean> {
    const db = process.env.DB_DATABASE ?? 'seeksoul';
    const rows: unknown[] = await queryRunner.query(
      `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [db, table, column],
    );
    const first = rows[0] as { cnt: number } | undefined;
    return Number(first?.cnt ?? 0) > 0;
  }

  /** 判断索引是否存在 */
  private async hasIndex(queryRunner: QueryRunner, table: string, index: string): Promise<boolean> {
    const db = process.env.DB_DATABASE ?? 'seeksoul';
    const rows: unknown[] = await queryRunner.query(
      `SELECT COUNT(*) AS cnt FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?`,
      [db, table, index],
    );
    const first = rows[0] as { cnt: number } | undefined;
    return Number(first?.cnt ?? 0) > 0;
  }

  private async addColumnIfMissing(
    queryRunner: QueryRunner,
    table: string,
    column: string,
    ddl: string,
  ): Promise<void> {
    if (!(await this.hasColumn(queryRunner, table, column))) {
      await queryRunner.query(`ALTER TABLE \`${table}\` ADD COLUMN ${ddl}`);
    }
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 量表：引导页三段文案（T-67/T-68）
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'guide_intro',
      '`guide_intro` JSON NULL COMMENT \'01 测评介绍\'');
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'guide_theory',
      '`guide_theory` JSON NULL COMMENT \'02 测评理论（来源/编制者/信效度）\'');
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'guide_notice',
      '`guide_notice` JSON NULL COMMENT \'03 测评须知\'');

    // 量表：版权闸门（T-37/T-70）
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'commercial_use',
      '`commercial_use` VARCHAR(32) NOT NULL DEFAULT \'pending_verification\' COMMENT \'商用授权状态\'');
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'launch_status',
      '`launch_status` VARCHAR(32) NOT NULL DEFAULT \'blocked_pending_verification\' COMMENT \'上线状态\'');
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'copyright',
      '`copyright` VARCHAR(64) NULL');
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'source',
      '`source` VARCHAR(256) NULL');
    await this.addColumnIfMissing(queryRunner, 'biz_scale', 'timeframe',
      '`timeframe` VARCHAR(64) NULL COMMENT \'作答时间窗\'');
    if (!(await this.hasIndex(queryRunner, 'biz_scale', 'idx_biz_scale_launch'))) {
      await queryRunner.query(
        'ALTER TABLE `biz_scale` ADD KEY `idx_biz_scale_launch` (`launch_status`, `commercial_use`)',
      );
    }

    // 量表题目：题干图（图片题呈现，T-11）
    await this.addColumnIfMissing(queryRunner, 'biz_scale_question', 'stem_image',
      '`stem_image` VARCHAR(512) NULL');

    // 报告：解锁状态与小程序结果表对齐（T-50/T-59）
    await this.addColumnIfMissing(queryRunner, 'biz_report', 'unlock_status',
      '`unlock_status` VARCHAR(16) NOT NULL DEFAULT \'basic\' COMMENT \'basic/quota/paid\'');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const drops: [string, string][] = [
      ['biz_report', 'unlock_status'],
      ['biz_scale_question', 'stem_image'],
      ['biz_scale', 'timeframe'],
      ['biz_scale', 'source'],
      ['biz_scale', 'copyright'],
      ['biz_scale', 'launch_status'],
      ['biz_scale', 'commercial_use'],
      ['biz_scale', 'guide_notice'],
      ['biz_scale', 'guide_theory'],
      ['biz_scale', 'guide_intro'],
    ];
    for (const [table, column] of drops) {
      if (await this.hasColumn(queryRunner, table, column)) {
        await queryRunner.query(`ALTER TABLE \`${table}\` DROP COLUMN \`${column}\``);
      }
    }
    if (await this.hasIndex(queryRunner, 'biz_scale', 'idx_biz_scale_launch')) {
      await queryRunner.query('ALTER TABLE `biz_scale` DROP INDEX `idx_biz_scale_launch`');
    }
  }
}
