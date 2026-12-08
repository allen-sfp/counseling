# 微信云托管 80 端口与 C 端 API 端点统一（v0.7.16）

日期：2026-12-08

## 一、背景与结论

微信云托管发布服务只接受一个端口：**容器必须监听 80**，平台对外用 HTTPS **443** 反向代理到容器 80。

因此"把小程序访问端口统一改成 80"要分两层看：

| 层 | 端口 | 说明 |
| --- | --- | --- |
| 容器内进程 | **80** | `Dockerfile` 的 `ENV PORT=80` / `EXPOSE 80`；云托管控制台「服务端口」也填 80 |
| 小程序请求 | **不带端口**（https 443 → 容器 80） | 写 `https://<公网域名>/api`；**不能**写 `https://域名:80/api`，会握手失败 |
| 本地开发 | 3100 | Windows 上 80 被 Docker Desktop / IIS 占用，且绑定 80 需管理员权限，故与容器端口有意分离 |

结论：**80 是唯一真实服务端口，只存在于服务端与镜像里；客户端不再硬编码任何端口，改为按运行版本单点解析。**

## 二、改动清单

### 1. 新增 `apps/customer/src/config/api-endpoint.ts`（唯一地址配置点）

```ts
export const API_ENDPOINT = {
  cloudHost: '',   // 部署后填云托管公网域名，不带协议/端口
  port: 80,        // 容器端口（HTTP 直连时用）
  devHost: '127.0.0.1',
  devPort: 3100,
};
```

`resolveApiBase()` 解析规则：

| 运行版本 | envVersion | 请求地址 |
| --- | --- | --- |
| 开发者工具 | develop | `http://127.0.0.1:3100/api` |
| 真机调试 | develop | 同上（把 devHost 改成局域网 IP） |
| 体验版 / 正式版 | trial / release | `https://${cloudHost}/api` |

同一份产物即可：开发者工具自动走本地，体验版自动走云端，不需要改代码重新编译。

另提供 `httpApiBase('192.168.x.x')` → `http://192.168.x.x:80/api`，供未上 HTTPS 的内网联调。

### 2. 请求层与图片地址收敛

- `apps/customer/src/api/http.ts`：原 `let BASE_URL = '/api'; #ifdef MP-WEIXIN BASE_URL='http://127.0.0.1:3100/api'` → 改为 `const BASE_URL = resolveApiBase()`。
- `apps/customer/src/utils/quiz-image.ts`：图片题地址改为 `${resolveApiBase()}/static/quiz-images/...`，与接口同源，不再单独写死 3100。

### 3. 后端端口按环境取默认值

- `server/src/config/configuration.ts`：新增 `defaultPort = NODE_ENV === 'production' ? 80 : 3100`。
- `server/src/config/env.validation.ts`：Joi `PORT` 默认值同上，避免生产缺省回退 3100。
- `server/src/main.ts`：`config.get('port') ?? (production ? 80 : 3100)`。
- 显式设置 `PORT` 时始终以 `PORT` 为准（云托管控制台可用环境变量覆盖）。

### 4. 配置与文档

- `server/.env.example`：`PORT=3100` 上方补充"本地 3100 / 云托管 80"说明。
- `Dockerfile`：头注释明确"云托管控制台服务端口也必须填 80"。
- `README.md`：
  - 6.3 请求地址整节重写（三种运行版本对照 + 为何不写 `:80`）；
  - 新增 6.4「微信云托管部署（端口 80）」六步流程；
  - 第八章 `PORT` 说明、第十五章上线清单同步。

## 三、踩坑记录（重要）

`API_ENDPOINT.cloudHost` 初版写成裸常量 `export const CLOUD_API_HOST = ''`，结果**打包器把空串当常量参与条件折叠**，`if (envVersion() !== 'develop' && '')` 整段判假被删除——产物里云端分支直接消失，`https://` 一次都没出现过。

修法：把取值包进 `cloudHost()` 函数，并在里面先读 `uni.getStorageSync('seeksoul.apiHost')` 作为应急覆盖。经过一次不可静态求值的调用后，分支才能稳定保留。

```ts
function cloudHost(): string {
  try {
    const override = uni.getStorageSync('seeksoul.apiHost');
    if (typeof override === 'string' && override) return override;
  } catch {}
  return API_ENDPOINT.cloudHost;
}
```

副产品：把 `seeksoul.apiHost` 写进本地存储即可临时切域名（灰度、切测试服不必重新提审）。

## 四、部署步骤（云托管）

1. 代码推仓库 → 云托管「新建服务 → 从代码仓库导入」，构建目录选**根目录**（必须检测到根目录 `Dockerfile`，`docker-compose.yml` 不被识别）；
2. **服务端口填 `80`**；健康检查 `/api/health`；
3. 环境变量逐项配置（`DB_*`、`REDIS_*`、`JWT_*`、`AI_*`、`COMPLIANCE_MODE`、`CONTACT_QR_ENABLED`），不要提交 `.env`；
4. 首次部署后**本地连云数据库**跑 `pnpm db:migrate && pnpm db:seed`（容器内不跑迁移）；
5. 访问 `https://<公网域名>/api/health` 返回 200；
6. 把该域名回填到 `api-endpoint.ts` 的 `cloudHost` → `pnpm build:mp-weixin` → 上传体验版；
7. 微信公众平台「开发管理 → 服务器域名」把域名加入 request 合法域名。

## 五、验证结果

- `pnpm --filter @seeksoul/customer build:mp-weixin` 通过；产物 `config/api-endpoint.js` 中云端分支完整保留（含 `getAccountInfoSync` / `getStorageSync` / `https://` 模板）；
- `dist/dev/mp-weixin` 已刷新，未压缩产物可读，逻辑与源码一致；
- `build:h5` 通过，H5 产物内**无** `127.0.0.1:3100` 残留，基地址为 `/api`（走 vite 代理）；
- `pnpm --filter @seeksoul/server build` 通过；实测配置函数：production 无 PORT → 80，development 无 PORT → 3100，显式 PORT=8080 → 8080；
- 全仓已无 `127.0.0.1:3100` 源码引用（`apps/admin-web`、`counselor-web` 的 vite 代理仍指向 3100，属本地开发服务器，不影响云托管）。

## 六、仍需处理

1. `cloudHost` 目前为空，部署拿到公网域名后**必须填写并重新构建**，否则体验版/正式版会回退到 `127.0.0.1:3100`（真机必然连不上）。
2. 两个 Web 后台（`admin-web`/`counselor-web`）若要独立部署，需另配生产 API 地址与 Nginx 反代，本次未涉及。
3. 内网 HTTP 直连场景若走 `httpApiBase()`，需保证小程序已关闭合法域名校验。
