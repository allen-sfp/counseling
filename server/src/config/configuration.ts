/**
 * 配置聚合：所有环境变量在此收敛为强类型结构，业务代码只读取此处的键。
 * 环境变量清单与默认值见 env.validation.ts（Joi 校验，缺失/非法直接启动失败）。
 */
export interface AppConfiguration {
  env: string;
  port: number;
  apiPrefix: string;
  database: {
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
    logging: boolean;
    /** 启动时自动执行 pending 迁移（云数据库仅内网可达，本地无法跑迁移时用） */
    autoMigrate: boolean;
  };
  redis: {
    enabled: boolean;
    host: string;
    port: number;
    password: string;
    db: number;
    keyPrefix: string;
  };
  jwt: {
    accessSecret: string;
    accessTtlSeconds: number;
    refreshSecret: string;
    refreshTtlSeconds: number;
  };
  security: {
    encryptionKey: string;
    hashSecret: string;
  };
  wx: {
    appId: string;
    appSecret: string;
    mock: boolean;
  };
  sms: {
    mock: boolean;
    exposeCode: boolean;
    codeTtlSeconds: number;
    sendIntervalSeconds: number;
  };
  login: {
    maxFailures: number;
    lockSeconds: number;
  };
  ai: {
    provider: string;
    baseUrl: string;
    model: string;
    apiKey: string;
    timeoutMs: number;
    /** 本地无密钥时自动降级为规则回复；生产环境必须显式配置 AI_API_KEY */
    mock: boolean;
  };
  /** 小程序主体合规模式：personal=个人主体瘦身版（隐藏预约/付费/入驻），business=完整版 */
  compliance: {
    mode: 'personal' | 'business';
    /** 咨询师对接二维码总开关：默认关闭，需显式开启且咨询师已书面授权才下发 */
    contactQr: boolean;
  };
  /** v0.9 流量主广告：默认全关；广告位 ID 由后台下发，不硬编码 */
  ads: {
    enabled: boolean;
    rewardedId: string;
    bannerId: string;
    interstitialId: string;
  };
  /** v0.9 虚拟支付：企业/个体户专属，默认关闭 */
  virtualPay: {
    enabled: boolean;
  };
}

const toNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * 微信云托管要求容器监听 80 端口，因此生产环境默认 80；
 * 本地开发保留 3100（本机 80 常被 Docker Desktop / IIS 占用，且 Windows 绑定需管理员权限）。
 * 显式设置 PORT 时始终以 PORT 为准。
 */
const defaultPort = process.env.NODE_ENV === 'production' ? 80 : 3100;

export default (): AppConfiguration => ({
  env: process.env.NODE_ENV ?? 'development',
  port: toNumber(process.env.PORT, defaultPort),
  apiPrefix: process.env.API_PREFIX ?? 'api',
  database: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: toNumber(process.env.DB_PORT, 13306),
    username: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? 'seeksoul_dev_root',
    database: process.env.DB_DATABASE ?? 'seeksoul',
    logging: process.env.DB_LOGGING === 'true',
    autoMigrate: process.env.DB_AUTO_MIGRATE === 'true',
  },
  redis: {
    enabled: process.env.REDIS_ENABLED !== 'false',
    host: process.env.REDIS_HOST ?? '127.0.0.1',
    port: toNumber(process.env.REDIS_PORT, 6379),
    password: process.env.REDIS_PASSWORD ?? 'seeksoul_dev_redis',
    db: toNumber(process.env.REDIS_DB, 0),
    keyPrefix: process.env.REDIS_PREFIX ?? 'seeksoul:',
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev_access_secret_change_me',
    accessTtlSeconds: toNumber(process.env.JWT_ACCESS_TTL, 7200),
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret_change_me',
    refreshTtlSeconds: toNumber(process.env.JWT_REFRESH_TTL, 2592000),
  },
  security: {
    encryptionKey: process.env.DATA_ENCRYPTION_KEY ?? 'dev-32-bytes-encryption-key-0001',
    hashSecret: process.env.DATA_HASH_SECRET ?? 'dev_hash_secret_change_me',
  },
  wx: {
    appId: process.env.WX_APP_ID ?? '',
    appSecret: process.env.WX_APP_SECRET ?? '',
    mock: process.env.WX_MOCK !== 'false',
  },
  sms: {
    mock: process.env.SMS_MOCK !== 'false',
    exposeCode: process.env.SMS_EXPOSE_CODE === 'true',
    codeTtlSeconds: toNumber(process.env.SMS_CODE_TTL, 300),
    sendIntervalSeconds: toNumber(process.env.SMS_SEND_INTERVAL, 60),
  },
  login: {
    maxFailures: toNumber(process.env.LOGIN_MAX_FAILURES, 5),
    lockSeconds: toNumber(process.env.LOGIN_LOCK_SECONDS, 900),
  },
  ai: {
    provider: process.env.AI_PROVIDER ?? 'deepseek',
    baseUrl: process.env.AI_BASE_URL ?? 'https://api.deepseek.com/v1',
    model: process.env.AI_MODEL ?? 'deepseek-chat',
    apiKey: process.env.AI_API_KEY ?? '',
    timeoutMs: toNumber(process.env.AI_TIMEOUT_MS, 15000),
    mock:
      process.env.AI_MOCK === 'true' ||
      (!process.env.AI_API_KEY && (process.env.NODE_ENV ?? 'development') !== 'production'),
  },
  compliance: {
    // 默认 personal：个人主体下不暴露预约/付费/入驻，等个体工商户下来后改成 business 即恢复全部功能
    mode: process.env.COMPLIANCE_MODE === 'business' ? 'business' : 'personal',
    // 咨询师对接二维码默认关闭；即使开启，仍需该咨询师 contactQrConsent=true 才下发
    contactQr: process.env.CONTACT_QR_ENABLED === 'true',
  },
  /** v0.9 流量主广告：默认全关；广告位 ID 从后台下发，代码不硬编码 */
  ads: {
    enabled: process.env.AD_ENABLED === 'true',
    rewardedId: process.env.AD_REWARDED_ID ?? '',
    bannerId: process.env.AD_BANNER_ID ?? '',
    interstitialId: process.env.AD_INTERSTITIAL_ID ?? '',
  },
  /** v0.9 虚拟支付：企业/个体户专属，默认关闭 */
  virtualPay: {
    enabled: process.env.VIRTUAL_PAY_ENABLED === 'true',
  },
});
