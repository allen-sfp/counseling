import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 咨询师对接二维码（v0.7.7）：
 * - biz_counselor 增加 contact_qr_url / contact_qr_consent 两列；
 * - 种子咨询师预置占位二维码与「已授权」标记，便于联调跑通；
 *   正式上线前请由运营替换为咨询师本人授权的真实工作微信二维码。
 * 总开关由 CONTACT_QR_ENABLED 控制，默认关闭；此处仅备数据，不控制展示。
 */
export class CounselorContactQr1795860000003 implements MigrationInterface {
  name = 'CounselorContactQr1795860000003';

  private async hasColumn(queryRunner: QueryRunner, table: string, column: string): Promise<boolean> {
    const rows = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      [table, column],
    );
    return Number(rows?.[0]?.n ?? 0) > 0;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.hasColumn(queryRunner, 'biz_counselor', 'contact_qr_url'))) {
      await queryRunner.query(
        'ALTER TABLE `biz_counselor` ADD COLUMN `contact_qr_url` VARCHAR(512) NULL COMMENT \'咨询师对接二维码图片地址\' AFTER `is_listed`',
      );
    }
    if (!(await this.hasColumn(queryRunner, 'biz_counselor', 'contact_qr_consent'))) {
      await queryRunner.query(
        'ALTER TABLE `biz_counselor` ADD COLUMN `contact_qr_consent` TINYINT NOT NULL DEFAULT 0 COMMENT \'是否已取得书面授权展示二维码\' AFTER `contact_qr_url`',
      );
    }

    // 种子数据：所有已上架咨询师预置占位二维码 + 授权标记，便于本地跑通；
    // 生产环境上线前应复核：未取得书面授权的咨询师需手动置 contact_qr_consent=0。
    await queryRunner.query(
      "UPDATE `biz_counselor` SET `contact_qr_url` = '/static/contact-qr-placeholder.svg', `contact_qr_consent` = 1 WHERE `is_listed` = 1 AND `contact_qr_url` IS NULL",
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.hasColumn(queryRunner, 'biz_counselor', 'contact_qr_consent')) {
      await queryRunner.query('ALTER TABLE `biz_counselor` DROP COLUMN `contact_qr_consent`');
    }
    if (await this.hasColumn(queryRunner, 'biz_counselor', 'contact_qr_url')) {
      await queryRunner.query('ALTER TABLE `biz_counselor` DROP COLUMN `contact_qr_url`');
    }
  }
}
