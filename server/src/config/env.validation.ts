import * as Joi from 'joi';

/**
 * 环境变量白名单与校验：非法配置在启动期失败，避免带病运行。
 * 生产环境必须覆盖密钥类变量（见 .env.example 注释）。
 */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  // 微信云托管要求容器监听 80；本地开发沿用 3100
  PORT: Joi.number()
    .port()
    .default(process.env.NODE_ENV === 'production' ? 80 : 3100),
  API_PREFIX: Joi.string().default('api'),

  DB_HOST: Joi.string().default('127.0.0.1'),
  DB_PORT: Joi.number().port().default(13306),
  DB_USERNAME: Joi.string().default('root'),
  DB_PASSWORD: Joi.string().allow('').default('seeksoul_dev_root'),
  DB_DATABASE: Joi.string().default('seeksoul'),
  DB_LOGGING: Joi.boolean().default(false),
  // 首次部署自动建表：true 时容器启动阶段执行 pending 迁移，跑完可置回 false
  DB_AUTO_MIGRATE: Joi.boolean().default(false),
  // 放行「容器内使用回环地址连接数据库」的例外开关（仅容器内自带 MySQL 等特殊情况）
  ALLOW_LOOPBACK_DB: Joi.boolean().default(false),

  REDIS_ENABLED: Joi.boolean().default(true),
  REDIS_HOST: Joi.string().default('127.0.0.1'),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').default('seeksoul_dev_redis'),
  REDIS_DB: Joi.number().min(0).default(0),
  REDIS_PREFIX: Joi.string().default('seeksoul:'),

  JWT_ACCESS_SECRET: Joi.string().min(16).default('dev_access_secret_change_me'),
  JWT_ACCESS_TTL: Joi.number().min(60).default(7200),
  JWT_REFRESH_SECRET: Joi.string().min(16).default('dev_refresh_secret_change_me'),
  JWT_REFRESH_TTL: Joi.number().min(3600).default(2592000),

  DATA_ENCRYPTION_KEY: Joi.string().length(32).default('dev-32-bytes-encryption-key-0001'),
  DATA_HASH_SECRET: Joi.string().min(16).default('dev_hash_secret_change_me'),

  WX_APP_ID: Joi.string().allow('').default(''),
  WX_APP_SECRET: Joi.string().allow('').default(''),
  WX_MOCK: Joi.boolean().default(true),

  SMS_MOCK: Joi.boolean().default(true),
  SMS_EXPOSE_CODE: Joi.boolean().default(false),
  SMS_CODE_TTL: Joi.number().min(60).default(300),
  SMS_SEND_INTERVAL: Joi.number().min(1).default(60),

  LOGIN_MAX_FAILURES: Joi.number().min(3).default(5),
  LOGIN_LOCK_SECONDS: Joi.number().min(60).default(900),

  // AI 助手（C 端心理情感陪伴）：密钥只在服务端使用，前端不得接触
  AI_PROVIDER: Joi.string().valid('deepseek', 'openai_compatible').default('deepseek'),
  AI_BASE_URL: Joi.string().uri().default('https://api.deepseek.com/v1'),
  AI_MODEL: Joi.string().default('deepseek-chat'),
  AI_API_KEY: Joi.string().allow('').default(''),
  AI_TIMEOUT_MS: Joi.number().min(1000).default(15000),
  AI_MOCK: Joi.boolean().default(false),

  // 主体合规模式：personal=个人主体瘦身版，business=企业/个体户完整版
  COMPLIANCE_MODE: Joi.string().valid('personal', 'business').default('personal'),

  // 广告（流量主）：默认全关，UV 达标+开通流量主后才逐项开启；广告位 ID 由后台下发，不在代码硬编码
  AD_ENABLED: Joi.boolean().default(false),
  AD_REWARDED_ID: Joi.string().allow('').default(''),
  AD_BANNER_ID: Joi.string().allow('').default(''),
  AD_INTERSTITIAL_ID: Joi.string().allow('').default(''),

  // 虚拟支付（企业/个体户专属）：默认关闭，个人主体下即使置 true 也不下发
  VIRTUAL_PAY_ENABLED: Joi.boolean().default(false),
});
