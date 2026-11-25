/**
 * e2e 环境变量：必须在 AppModule 加载前生效。
 * 使用独立测试库与独立 Redis DB，避免污染开发数据。
 */
process.env.NODE_ENV = 'test';
process.env.DB_DATABASE = process.env.DB_DATABASE ?? 'seeksoul_test';
process.env.REDIS_DB = process.env.REDIS_DB ?? '15';
process.env.WX_MOCK = 'true';
process.env.SMS_MOCK = 'true';
process.env.SMS_EXPOSE_CODE = 'true';
process.env.SMS_SEND_INTERVAL = '1';
process.env.LOGIN_MAX_FAILURES = '5';
process.env.LOGIN_LOCK_SECONDS = '60';
