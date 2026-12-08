/**
 * C 端 API 端点（全项目唯一来源，改地址只改这个文件）。
 *
 * 微信云托管对发布服务只有一个要求：**容器必须监听 80 端口**。
 * 平台对外用 HTTPS 443 反向代理到容器 80，因此：
 *
 *   · 体验版 / 正式版  → https://<云托管域名>/api
 *     （不写端口号：https 默认 443，平台内部转发到容器 80；
 *       若强行写成 https://host:80 反而会连不上）
 *   · 本地开发         → http://127.0.0.1:3100/api
 *     （本机 80 常被 Docker Desktop / IIS 占用，且 Windows 绑定 80 需管理员权限）
 *   · HTTP 直连某台服务器 → httpApiBase('192.168.x.x')，自动补 :80
 *
 * 云托管部署后，把控制台里的「公网域名」填到 API_ENDPOINT.cloudHost 即可，
 * 开发者工具（develop）仍走本地 3100，体验版/正式版自动切云端，无需改代码。
 *
 * 注意：这里刻意用**对象字段**而不是裸 const 字符串。若写成
 * `export const CLOUD_API_HOST = ''`，打包器会把空串当常量参与条件折叠，
 * 直接把云端分支判定为 false 删掉（实测产物里 if 会整段消失）。
 */
export const API_ENDPOINT = {
  /** 云托管公网域名（只填主机，**不带协议、不带端口、不带结尾斜杠**） */
  cloudHost: 'seeksoul-361416-6-1553007254.sh.run.tcloudbase.com',

  /** 后端服务端口：微信云托管固定 80，与根目录 Dockerfile 的 ENV PORT=80 一致 */
  port: 80,

  /** 本地联调后端（server/.env.local 的 PORT） */
  devHost: '127.0.0.1',
  devPort: 3100,

  /**
   * 微信云托管环境 ID + 服务名（v0.7.18 内网通道）。
   * 小程序体验版/正式版用 wx.cloud.callContainer 走微信内网，
   * 不消耗公网流量、无需配置服务器域名、天然免疫 DDoS。
   * 这两个值对应云托管控制台「环境 ID」和服务详情页「服务名称」。
   */
  cloudEnv: 'prod-d5gjcma9sd74f73fb',
  cloudService: 'seeksoul-016',
};

/** HTTP 直连（内网联调 / 未上 HTTPS 的临时入口），端口恒为 80 */
export function httpApiBase(host: string): string {
  return `http://${host}:${API_ENDPOINT.port}/api`;
}

type EnvVersion = 'develop' | 'trial' | 'release';

/** 小程序运行版本：开发者工具 develop、体验版 trial、正式版 release */
export function envVersion(): EnvVersion {
  try {
    const info = (uni as unknown as {
      getAccountInfoSync?: () => { miniProgram?: { envVersion?: EnvVersion } };
    }).getAccountInfoSync?.();
    return info?.miniProgram?.envVersion ?? 'develop';
  } catch {
    return 'develop';
  }
}

/**
 * 取云托管域名。优先读本地存储 `seeksoul.apiHost`（应急覆盖，改域名不必重新提审），
 * 否则用 API_ENDPOINT.cloudHost。
 *
 * 为什么包一层函数而不是直接读常量：打包器会把空串常量参与条件折叠，
 * 把 `if (envVersion() !== 'develop' && '')` 整段判假删掉（实测产物里云端分支消失）。
 * 经过一次不可静态求值的调用后，分支才能稳定保留。
 */
function cloudHost(): string {
  let host = API_ENDPOINT.cloudHost;
  try {
    const override = uni.getStorageSync('seeksoul.apiHost');
    if (typeof override === 'string' && override) host = override;
  } catch {
    /* 存储不可用时忽略 */
  }
  // 容错：即使误填了 https:// 前缀或结尾斜杠，也统一剥成纯主机，
  // 避免拼出 https://https://xxx//api 这种必然失败的地址。
  return host
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .replace(/:\d+$/, '');
}

/**
 * 解析 API 基地址（不含末尾斜杠），结果形如 `https://host/api`。
 * 各端条件编译后仅保留一个 return。
 */
export function resolveApiBase(): string {
  // #ifdef MP-WEIXIN
  // 体验版/正式版走云托管（443 → 容器 80）；未配置域名时兜底本地
  if (envVersion() !== 'develop') {
    const host = cloudHost();
    if (host) return `https://${host}/api`;
  }
  return `http://${API_ENDPOINT.devHost}:${API_ENDPOINT.devPort}/api`;
  // #endif
  // #ifndef MP-WEIXIN
  // H5 / App 走同源相对路径，由 vite 代理或网关转发
  return '/api';
  // #endif
}

/**
 * 是否走微信云托管内网通道（callContainer）。
 * 仅微信小程序体验版/正式版启用；开发者工具保留本地直连便于调试。
 * 与 resolveApiBase 的分流条件严格一致，避免「地址解析走云端、请求走本地」的错配。
 */
export function useCloudContainer(): boolean {
  // #ifdef MP-WEIXIN
  return envVersion() !== 'develop';
  // #endif
  // #ifndef MP-WEIXIN
  return false;
  // #endif
}

/** callContainer 的接口路径前缀（对应 uni.request 基地址里的 /api） */
export const CLOUD_API_PREFIX = '/api';
