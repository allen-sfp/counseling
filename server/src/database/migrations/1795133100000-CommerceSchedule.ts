import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 服务上架 / SKU / 订单支付退款 / 分账结算提现 / 排班预约 / IM（Z7、P2、C3、O3、G5、Z5、G6、C6、Z8）。
 */
export class CommerceSchedule1795133100000 implements MigrationInterface {
  name = 'CommerceSchedule1795133100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_service_offering\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`offering_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`title\` VARCHAR(128) NOT NULL,
        \`type\` VARCHAR(16) NOT NULL DEFAULT 'single' COMMENT 'single/package/text',
        \`duration_min\` INT NOT NULL DEFAULT 50,
        \`price_cent\` INT NOT NULL,
        \`original_price_cent\` INT NULL,
        \`description\` VARCHAR(1024) NULL,
        \`cover_url\` VARCHAR(512) NULL,
        \`tags\` JSON NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'draft' COMMENT 'draft/pending/approved/rejected/offline',
        \`review_remark\` VARCHAR(512) NULL,
        \`reviewed_by\` VARCHAR(32) NULL,
        \`reviewed_at\` DATETIME NULL,
        \`sales_count\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_offering_id\` (\`offering_id\`),
        KEY \`idx_biz_offering_tenant\` (\`tenant_id\`, \`status\`),
        KEY \`idx_biz_offering_counselor\` (\`counselor_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='咨询服务上架（Z7）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_sku\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`sku_id\` VARCHAR(32) NOT NULL,
        \`code\` VARCHAR(32) NOT NULL,
        \`name\` VARCHAR(128) NOT NULL,
        \`type\` VARCHAR(16) NOT NULL COMMENT 'assessment/service/membership',
        \`ref_id\` VARCHAR(32) NULL,
        \`level\` VARCHAR(16) NOT NULL DEFAULT 'standard' COMMENT 'free/trial/standard/premium/anchor',
        \`price_cent\` INT NOT NULL DEFAULT 0,
        \`original_price_cent\` INT NULL,
        \`description\` VARCHAR(512) NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active',
        \`sort\` INT NOT NULL DEFAULT 0,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_sku_id\` (\`sku_id\`),
        UNIQUE KEY \`uk_biz_sku_code\` (\`code\`),
        KEY \`idx_biz_sku_type\` (\`type\`, \`status\`, \`sort\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='商品SKU（P2）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_order\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`order_id\` VARCHAR(32) NOT NULL,
        \`order_no\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '',
        \`counselor_id\` VARCHAR(32) NULL,
        \`sku_id\` VARCHAR(32) NOT NULL,
        \`sku_type\` VARCHAR(16) NOT NULL,
        \`title\` VARCHAR(128) NOT NULL,
        \`amount_cent\` INT NOT NULL,
        \`discount_cent\` INT NOT NULL DEFAULT 0,
        \`pay_amount_cent\` INT NOT NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending_payment',
        \`idempotency_key\` VARCHAR(64) NULL,
        \`channel_id\` VARCHAR(32) NULL,
        \`marketing_code\` VARCHAR(32) NULL,
        \`expire_at\` DATETIME NULL,
        \`paid_at\` DATETIME NULL,
        \`fulfilled_at\` DATETIME NULL,
        \`closed_at\` DATETIME NULL,
        \`remark\` VARCHAR(512) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_order_id\` (\`order_id\`),
        UNIQUE KEY \`uk_biz_order_no\` (\`order_no\`),
        UNIQUE KEY \`uk_biz_order_idempotency\` (\`idempotency_key\`),
        KEY \`idx_biz_order_user\` (\`user_id\`, \`status\`),
        KEY \`idx_biz_order_tenant\` (\`tenant_id\`, \`status\`, \`created_at\`),
        KEY \`idx_biz_order_counselor\` (\`counselor_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='订单（C3）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_payment\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`payment_id\` VARCHAR(32) NOT NULL,
        \`order_id\` VARCHAR(32) NOT NULL,
        \`order_no\` VARCHAR(32) NOT NULL,
        \`provider\` VARCHAR(16) NOT NULL DEFAULT 'mock_wechat',
        \`out_trade_no\` VARCHAR(64) NOT NULL,
        \`transaction_id\` VARCHAR(64) NULL,
        \`amount_cent\` INT NOT NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending/success/failed/refunded',
        \`paid_at\` DATETIME NULL,
        \`raw\` JSON NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_payment_id\` (\`payment_id\`),
        UNIQUE KEY \`uk_biz_payment_trade_no\` (\`out_trade_no\`),
        KEY \`idx_biz_payment_order\` (\`order_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='支付流水（C3）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_refund\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`refund_id\` VARCHAR(32) NOT NULL,
        \`refund_no\` VARCHAR(32) NOT NULL,
        \`order_id\` VARCHAR(32) NOT NULL,
        \`order_no\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL DEFAULT '',
        \`amount_cent\` INT NOT NULL,
        \`reason\` VARCHAR(512) NOT NULL,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending/approved/rejected/processing/success/failed/manual',
        \`applicant_role\` VARCHAR(16) NOT NULL DEFAULT 'client',
        \`reviewed_by\` VARCHAR(32) NULL,
        \`reviewed_at\` DATETIME NULL,
        \`review_remark\` VARCHAR(512) NULL,
        \`retry_count\` INT NOT NULL DEFAULT 0,
        \`provider_refund_id\` VARCHAR(64) NULL,
        \`refunded_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_refund_id\` (\`refund_id\`),
        UNIQUE KEY \`uk_biz_refund_no\` (\`refund_no\`),
        KEY \`idx_biz_refund_order\` (\`order_id\`),
        KEY \`idx_biz_refund_status\` (\`status\`, \`created_at\`),
        KEY \`idx_biz_refund_user\` (\`user_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='退款（O3）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_settlement\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`settlement_id\` VARCHAR(32) NOT NULL,
        \`settlement_no\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`period_start\` DATETIME NOT NULL,
        \`period_end\` DATETIME NOT NULL,
        \`order_count\` INT NOT NULL DEFAULT 0,
        \`gross_amount_cent\` INT NOT NULL DEFAULT 0,
        \`platform_fee_cent\` INT NOT NULL DEFAULT 0,
        \`counselor_amount_cent\` INT NOT NULL DEFAULT 0,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending/confirmed/paid',
        \`confirmed_at\` DATETIME NULL,
        \`paid_at\` DATETIME NULL,
        \`remark\` VARCHAR(256) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_settlement_id\` (\`settlement_id\`),
        UNIQUE KEY \`uk_biz_settlement_no\` (\`settlement_no\`),
        KEY \`idx_biz_settlement_counselor\` (\`counselor_id\`, \`status\`, \`period_end\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='分账结算单（G5）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_withdrawal\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`withdrawal_id\` VARCHAR(32) NOT NULL,
        \`withdrawal_no\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`amount_cent\` INT NOT NULL,
        \`fee_cent\` INT NOT NULL DEFAULT 0,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending/approved/paid/rejected',
        \`bank_account_enc\` VARBINARY(512) NULL,
        \`reviewer_id\` VARCHAR(32) NULL,
        \`reviewed_at\` DATETIME NULL,
        \`remark\` VARCHAR(256) NULL,
        \`paid_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_withdrawal_id\` (\`withdrawal_id\`),
        UNIQUE KEY \`uk_biz_withdrawal_no\` (\`withdrawal_no\`),
        KEY \`idx_biz_withdrawal_counselor\` (\`counselor_id\`, \`status\`),
        KEY \`idx_biz_withdrawal_status\` (\`status\`, \`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='提现（Z5）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_schedule_slot\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`slot_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`start_at\` DATETIME NOT NULL,
        \`end_at\` DATETIME NOT NULL,
        \`duration_min\` INT NOT NULL DEFAULT 50,
        \`mode\` VARCHAR(16) NOT NULL DEFAULT 'video' COMMENT 'video/voice/text',
        \`capacity\` INT NOT NULL DEFAULT 1,
        \`booked\` INT NOT NULL DEFAULT 0,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'open' COMMENT 'open/closed/full',
        \`release_notified_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_slot_id\` (\`slot_id\`),
        UNIQUE KEY \`uk_biz_slot_counselor_start\` (\`counselor_id\`, \`start_at\`),
        KEY \`idx_biz_slot_open\` (\`tenant_id\`, \`status\`, \`start_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='排班时段（G6）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_appointment\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`appointment_id\` VARCHAR(32) NOT NULL,
        \`order_id\` VARCHAR(32) NULL,
        \`slot_id\` VARCHAR(32) NOT NULL,
        \`user_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`start_at\` DATETIME NOT NULL,
        \`end_at\` DATETIME NOT NULL,
        \`mode\` VARCHAR(16) NOT NULL DEFAULT 'video',
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'pending' COMMENT 'pending/confirmed/completed/cancelled/no_show',
        \`cancel_reason\` VARCHAR(256) NULL,
        \`canceled_by\` VARCHAR(32) NULL,
        \`released_at\` DATETIME NULL,
        \`room_id\` VARCHAR(64) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_appointment_id\` (\`appointment_id\`),
        KEY \`idx_biz_appointment_user\` (\`user_id\`, \`status\`),
        KEY \`idx_biz_appointment_counselor\` (\`counselor_id\`, \`start_at\`),
        KEY \`idx_biz_appointment_slot\` (\`slot_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预约（G6）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_im_session\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`session_id\` VARCHAR(32) NOT NULL,
        \`tenant_id\` VARCHAR(32) NOT NULL,
        \`counselor_id\` VARCHAR(32) NOT NULL,
        \`client_user_id\` VARCHAR(32) NOT NULL,
        \`order_id\` VARCHAR(32) NULL,
        \`last_message_at\` DATETIME NULL,
        \`unread_counselor\` INT NOT NULL DEFAULT 0,
        \`unread_client\` INT NOT NULL DEFAULT 0,
        \`status\` VARCHAR(16) NOT NULL DEFAULT 'active',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_im_session_id\` (\`session_id\`),
        UNIQUE KEY \`uk_biz_im_session_pair\` (\`counselor_id\`, \`client_user_id\`),
        KEY \`idx_biz_im_session_client\` (\`client_user_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IM会话（C6）'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`biz_im_message\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`message_id\` VARCHAR(32) NOT NULL,
        \`session_id\` VARCHAR(32) NOT NULL,
        \`sender_id\` VARCHAR(32) NOT NULL,
        \`sender_role\` VARCHAR(16) NOT NULL COMMENT 'client/counselor/system',
        \`type\` VARCHAR(16) NOT NULL DEFAULT 'text',
        \`content_enc\` VARBINARY(8192) NULL,
        \`risk_flag\` JSON NULL,
        \`read_at\` DATETIME NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uk_biz_im_message_id\` (\`message_id\`),
        KEY \`idx_biz_im_message_session\` (\`session_id\`, \`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IM消息（C6）'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'biz_im_message',
      'biz_im_session',
      'biz_appointment',
      'biz_schedule_slot',
      'biz_withdrawal',
      'biz_settlement',
      'biz_refund',
      'biz_payment',
      'biz_order',
      'biz_sku',
      'biz_service_offering',
    ]) {
      await queryRunner.query(`DROP TABLE IF EXISTS \`${table}\``);
    }
  }
}
