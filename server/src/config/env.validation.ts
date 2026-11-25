import * as Joi from 'joi';

/**
 * 环境变量白名单与校验：非法配置在启动期失败，避免带病运行。
 * 生产环境必须覆盖密钥类变量（见 .env.example 注释）。
 */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3100),
  API_PREFIX: Joi.string().default('api'),

  DB_HOST: Joi.string().default('127.0.0.1'),
  DB_PORT: Joi.number().port().default(13306),
  DB_USERNAME: Joi.string().default('root'),
  DB_PASSWORD: Joi.string().allow('').default('seeksoul_dev_root'),
  DB_DATABASE: Joi.string().default('seeksoul'),
  DB_LOGGING: Joi.boolean().default(false),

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
});
