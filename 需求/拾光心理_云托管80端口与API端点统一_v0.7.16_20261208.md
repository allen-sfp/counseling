# 微信云托管 80 端口与 C 端 API 端点统一（v0.7.16）

日期：2026-12-08

## 一、背景与结论

微信云托管发布服务只接受一个端口：**容器必须监听 80**，平台对外用 HTTPS **443** 反向代理到容器 80。

因此"把小程序访问端口统一改成 80"要分两层看：

| 层     | 端口                          | 说明                                                              |
| ----- | --------------------------- | --------------------------------------------------------------- |
| 容器内进程 | **80**                      | `Dockerfile` 的 `ENV PORT=80` / `EXPOSE 80`；云托管控制台「服务端口」也填 80    |
| 小程序请求 | **不带端口**（https 443 → 容器 80） | 写 `https://<公网域名>/api`；**不能**写 `https://域名:80/api`，会握手失败        |
| 本地开发  | 3100                        | Windows 上 80 被 Docker Desktop / IIS 占用，且绑定 80 需管理员权限，故与容器端口有意分离 |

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

| 运行版本      | envVersion      | 请求地址                        |
| --------- | --------------- | --------------------------- |
| 开发者工具     | develop         | `http://127.0.0.1:3100/api` |
| 真机调试      | develop         | 同上（把 devHost 改成局域网 IP）      |
| 体验版 / 正式版 | trial / release | `https://${cloudHost}/api`  |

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
4. 在云托管控制台开通 MySQL，从「MySQL → 网络信息 → **内网地址**」取地址（不是外网地址，端口按其显示填，通常 3306 而非本地 13306；数据库账号的「主机」填 `%` 放行云托管服务），把内网地址/账号/密码/库名填进服务环境变量，另加 `TZ=Asia/Shanghai`；首次部署设 `DB_AUTO_MIGRATE=true` 自动建表，之后置回 false；题库种子在实例终端执行 `node dist/database/seeds/run-seed.js`（幂等）；
5. 访问 `https://<公网域名>/api/health` 返回 200；
6. 把该域名回填到 `api-endpoint.ts` 的 `cloudHost` → `pnpm build:mp-weixin` → 上传体验版；
7. 微信公众平台「开发管理 → 服务器域名」把域名加入 request 合法域名。

## 五、验证结果

- `pnpm --filter @seeksoul/customer build:mp-weixin` 通过；产物 `config/api-endpoint.js` 中云端分支完整保留（含 `getAccountInfoSync` / `getStorageSync` / `https://` 模板）；
- `dist/dev/mp-weixin` 已刷新，未压缩产物可读，逻辑与源码一致；
- `build:h5` 通过，H5 产物内**无** `127.0.0.1:3100` 残留，基地址为 `/api`（走 vite 代理）；
- `pnpm --filter @seeksoul/server build` 通过；实测配置函数：production 无 PORT → 80，development 无 PORT → 3100，显式 PORT=8080 → 8080；
- 全仓已无 `127.0.0.1:3100` 源码引用（`apps/admin-web`、`counselor-web` 的 vite 代理仍指向 3100，属本地开发服务器，不影响云托管）。

## 六、部署失败实战：probe 报 connection refused（同日追加）

部署时平台报：

```
check_eks_virtual_service : process, 部署版本失败：
Liveness probe failed: dial tcp 10.37.10.131:80: connect: connection refused
Readiness probe failed: dial tcp 10.37.10.131:80: connect: connection refused
```

**判读**：`connection refused` 不是"健康检查返回 503"，而是"80 端口上没有任何进程在监听"。也就是容器进程根本没跑到 `app.listen()`。只有三种原因：

| 原因      | 表现                                                | 定位方法                                          |
| ------- | ------------------------------------------------- | --------------------------------------------- |
| 端口不是 80 | 进程 listen 3100，探针连 80 拒绝                          | 启动日志第一行 `[bootstrap] … port=…`                |
| 启动期崩了   | 最常见是 DB 不可达（`DB_HOST` 还是 127.0.0.1、账号无权限、云库未放行内网） | 日志 `[bootstrap] 启动失败: connect ECONNREFUSED …` |
| 镜像入口不对  | `node dist/main.js` 找不到模块                         | 日志 `Cannot find module '/app/dist/main.js'`   |

**本轮加固（server 端）**

1. `main.ts` 启动前先打印 `env / port / db=host:port/dbname / redis=…`，让日志第一行就能定性；
2. 新增 `resolvePort()`：检测到容器（`/.dockerenv`）或 `NODE_ENV=production` 时**强制 80**，若控制台把 `PORT` 写成 3100 会打告警并纠正；确需自定义端口可设 `ALLOW_NON_80_PORT=true`；
3. 启动失败时除堆栈外，再打印四步排查提示（端口 / DB 地址 / DB 账号 / 关 Redis 排除）；实测 EADDRINUSE 与 DB 拒绝都能给出可执行线索；
4. `DatabaseModule` 改为 `retryAttempts: 3`、`retryDelay: 1000`、`connectTimeout: 8000`，数据库不可达时快速失败，不再让探针长时间面对"没监听"；
5. 新增 `GET /api/health/live`：只返回进程存活，不查数据库/缓存，供平台存活探针使用；`/api/health` 仍保留依赖就绪语义（DBS/Redis 不可用返回 503）。避免数据库抖动导致平台反复重启容器。

**实测**

- `NODE_ENV=production PORT=3100` → 告警 + `port=80`；`NODE_ENV=production PORT=80` → `port=80`；`development` 无 PORT → `3100`；
- 真实配置启动后 `/api/health/live` 与 `/api/health` 均 200（database/cache 均 up）；
- 端口被占时日志输出 `[bootstrap] 启动失败: Error: listen EADDRINUSE …` + 排查顺序。

**控制台自查清单**：服务端口填 80；`NODE_ENV=production`；`DB_HOST/DB_PORT` 改成云数据库内网地址；`REDIS_ENABLED=false` 先跑通；健康检查路径改 `/api/health/live`。

### 实战 2：日志出现 `ECONNREFUSED 127.0.0.1:13306` / `127.0.0.1:6379`（同日再追加）

实际日志：

```
ERROR [TypeOrmModule] Unable to connect to the database. Retrying (1)...
Error: connect ECONNREFUSED 127.0.0.1:13306
WARN [RedisCacheStore] Redis 连接异常：connect ECONNREFUSED 127.0.0.1:6379
```

**根因**：控制台没有配置 `DB_*` / `REDIS_*`，服务使用了 `.env` 里的开发默认值。容器内的 `127.0.0.1` 指向容器自身，上面没有 MySQL 也没有 Redis——不是密码错，是地址根本不存在。这也正是上一轮 "80 refused" 的真正原因：TypeORM 反复重连后进程退出，一直没执行到 `app.listen()`。

**本轮加固**

1. 新增 `server/src/bootstrap/preflight.ts`，在 `NestFactory.create()` **之前**执行：
   - 容器/生产环境若 `DB_HOST` 未配置或是回环地址（`127.0.0.1` / `localhost` / `::1` / `0.0.0.0`），直接抛错，错误信息含「为什么连不上 + 去哪里取地址 + 首次部署要开 `DB_AUTO_MIGRATE=true`」；本地 `NODE_ENV=development` 完全不校验，不误伤 docker-compose；
   - Redis 地址是回环或未配置时，自动把 `REDIS_ENABLED` 改写为 `false` 并告警（内存缓存兜底），不再刷屏重连、也不阻塞启动；单实例部署可直接保持关闭。
   - 例外开关 `ALLOW_LOOPBACK_DB=true`（容器内自带 MySQL 的情况）。
2. 新增 `DB_AUTO_MIGRATE`：为 true 时 `migrationsRun=true`，容器启动阶段执行 pending 迁移。云数据库通常只允许内网访问，本地跑不了 `migration:run`，这是首次建表的可行路径；建完表建议置回 false。  
   |  |  |  
   | --- | --- |
3. 启动日志加 `migrate=on|off` 与 `redis=off(内存缓存)`，一眼可见是否走了降级。
4. `README.md` 6.4 部署流程改为「先创建云数据库 → 首次开自动迁移 → 实例终端跑 seed」，并补上 `ECONNREFUSED 127.0.0.1:13306` 的专条说明。

   **实测**：production 无 DB_HOST → 启动阶段被拦截并打印中文配置清单；production 有云库地址但无 Redis 主机 → 自动 `REDIS_ENABLED=false`；development 用 127.0.0.1 → 放行；`ALLOW_LOOPBACK_DB=true` → 放行；`nest build` 通过。

### 实战 3：控制台"填了内网地址"但容器仍读到 127.0.0.1（同日再追加）

用户反馈已在云托管开通 MySQL 并拿到内网地址 `10.37.101.115:3306`，但部署仍报 `DB_HOST=127.0.0.1`。这**证明控制台的配置没有进入容器**，与代码无关。常见填错点：

1. **把内网地址填在了 MySQL 数据库页面，而不是服务的环境变量页面**——数据库页面只是展示地址，必须在「服务 → 服务设置 → 环境变量」里新增 `DB_HOST=10.37.101.115`（**不要带 `:3306`**）、`DB_PORT=3306`。
2. **变量名不对**——云托管开通 MySQL 后可能注入 `MYSQL_ADDRESS` 等模板变量，本项目读的是 `DB_HOST`，需要自己建同名变量。
3. **改完没重新部署**——环境变量不热更新，必须创建新版本。
4. **填到了别的服务 / 别的环境**（云托管按环境隔离）。

**加固**：`preflight.ts` 抛错时追加 `[部署诊断]` 三行——进程实际读到的 `NODE_ENV/DB_HOST/DB_PORT`、cwd、发现的 env 文件及其 `DB_HOST`。重新部署后即使启动失败也能看到容器真实拿到的值，一眼区分「控制台没注入」与「被 env 文件覆盖」。实测输出：

```
[部署诊断] 进程实际读到：NODE_ENV=production DB_HOST=127.0.0.1 DB_PORT=13306
[部署诊断] cwd=/app
[部署诊断] 未在常见位置发现环境文件（DB_HOST 只能来自控制台注入或代码默认值）
```

若诊断显示 `DB_HOST=(未设置)` → 控制台完全没注入；显示 `127.0.0.1` → 注入了旧值或没重新部署；显示内网 IP → 配置正确，后续错误再按账号/主机%/库名排查。

## 七、本地与云端配置隔离（方案 A，同日）

### 背景

云托管部署事故的根因不是环境判断缺失，而是**本地 `server/.env` 被整段粘贴到控制台**，把 `127.0.0.1:13306` 带上了云。方案 A 收紧配置入口：本地只认一个文件，云端只认注入变量，镜像里没有任何环境文件。

### 改动

1. `server/src/app.module.ts`：
   - `envFilePath: [resolve(__dirname, '../.env.local')]`，只加载本地文件，去掉 `.env` 兼容；
   - `ignoreEnvFile: isProduction`，生产/云托管完全不读环境文件；
   - 路径按 `__dirname` 解析，src 与 dist 阶段都指向 `server/.env.local`，不依赖启动 cwd；
   - 导出 `CONFIG_SOURCE = cloud-env | local-file | process-env`，供启动日志标注来源。
2. `server/src/database/data-source.ts`：迁移/种子脚本只在非 production 加载 `../../.env.local`；云端容器内只读控制台变量。
3. `server/src/main.ts`：启动日志加 `configSource=…`，一眼看出配置来自本地文件还是云端注入。
4. `server/.env` → `server/.env.local`（本地文件已迁移）；`.env.example` 头部写明"复制为 .env.local，禁止整段导入云托管"。
5. `.gitignore` / `.dockerignore`：保留 `.env.*` 排除规则并补充注释；镜像内不含任何环境文件。
6. `README.md` 5.2 / 6.4 / 八 / 上线清单与故障排查中的本地路径统一改为 `server/.env.local`，云端路径改为"控制台环境变量"。
7. 前端 `api-endpoint.ts` / `compliance.ts` 注释中的 `server/.env` 同步改为 `server/.env.local`。

> 旧版需求文档（v0.7.6 / v0.7.7 / AI 助手等）里出现的 `server/.env`，现在一律指 `server/.env.local`；云托管上对应位置是控制台环境变量。

### 验证

- `pnpm --filter @seeksoul/server build` 通过；产物含 `ignoreEnvFile`、绝对路径 `localEnvFile`、`configSource`；
- 本地启动：`configSource=local-file db=127.0.0.1:13306/seeksoul`，`/api/health` 200（database/cache 均 up）；
- 模拟生产（`NODE_ENV=production DB_HOST=10.37.101.115`）：`configSource=cloud-env db=10.37.101.115:3306/seeksoul`，**证实未读取本地文件**；
- `pnpm migration:show` 正常从 `.env.local` 读取连接信息并列出 13 条迁移。

## 八、补充：环境变量填写位置（用户反馈"不知道在哪里填"）

经查微信云托管官方文档，环境变量是**按「环境 + 服务」两级隔离**的，且**在创建版本时锁定进版本**，运行中的旧版本不会读取新配置。手把手路径（已同步写入 README 6.4）：

1. 控制台 https://cloud.weixin.qq.com/cloudrun → 微信扫码；
2. 顶部选**环境**（多环境时必须在部署服务的那个环境里操作）；
3. 左侧「服务」→ 点开服务名 → 服务详情；
4.「服务设置」（或「服务配置」）→「环境变量」（部分版本在「基础信息」内）→ 新增/批量导入；
5. 保存后**必须重新部署新版本**才生效；
6. 内网地址取自控制台「MySQL」→ 实例 →「网络信息」，只填 IP 到 `DB_HOST`，端口单独填 `DB_PORT=3306`。

**关键认知**：在 MySQL 实例页看地址/改账号，不会自动写入服务的环境变量——那个页面只做展示。本次用户声称"没填过"，正好吻合容器读到默认 `127.0.0.1` 的现象，属配置缺失而非代码问题。

## 九、补充：Back-off restarting failed container（同日）

报错 `Back-off restarting failed container` + 80 探针 refused = **容器进程反复崩溃重启**，与「配置没注入」不同类：本轮自检已通过（否则会打印 `数据库地址不可用`），崩在启动后段。

修复的真实问题：`main.ts` 启动失败时原本只设 `process.exitCode = 1`，若 Redis 重连/定时器等句柄仍在，Node 进程会「活着但不监听 80」→ 探针持续 refused → 平台判不健康反复重启。改为 `setTimeout(() => process.exit(1), 150)`（延时让日志刷入采集管道）后立即退出。

**仍崩溃时按容器日志第一段 `[bootstrap]` 之后的报错定位**：① DB 账号/密码错或主机未放行（Access denied）→ 账号主机填 `%`；② 库不存在（Unknown database）→ MySQL 控制台建 `seeksoul`；③ `DB_AUTO_MIGRATE=true` 但账号无建表权限/迁移脚本失败 → 看 TypeORM migration 报错；④ Joi 校验失败（如 `DATA_ENCRYPTION_KEY` 非 32 位、`JWT_*` 短于 16 位）→ 改密钥长度；⑤ 容器内存规格过小被 OOM kill → 升规格到 512MB。平台探针失败信息本身不含根因，**必须看服务日志页**（云托管控制台 → 服务 → 日志）。

## 十、补充：Unknown database 'seeksoul'（同日）

日志 `[bootstrap] env=production ... db=10.37.101.115:3306/seeksoul migrate=on` 之后报 `Error: Unknown database 'seeksoul'` → 配置已全部正确，**只缺业务库本身**：微信云托管开通 MySQL 只创建实例，不会自动建 `seeksoul` 库。

修复：`server/src/bootstrap/ensure-database.ts` —— 仅当 `DB_AUTO_MIGRATE=true` 时，在 Nest 启动前用 mysql2 **不指定 database** 连到服务器，幂等执行 `CREATE DATABASE IF NOT EXISTS seeksoul CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`，成功后再进入 TypeORM 迁移建表。库名做白名单校验；失败时打印账号/主机/库名及「控制台 MySQL → 数据库管理 → 新建数据库」的兜底路径。默认开关关闭，不要求生产账号长期具备全局 CREATE DATABASE 权限。本地实测：已存在的库重复执行不报错；开关关闭时不尝试连库；`tsc` 编译通过。

## 十一、仍需处理

1. `cloudHost` 目前为空，部署拿到公网域名后**必须填写并重新构建**，否则体验版/正式版会回退到 `127.0.0.1:3100`（真机必然连不上）。
2. 两个 Web 后台（`admin-web`/`counselor-web`）若要独立部署，需另配生产 API 地址与 Nginx 反代，本次未涉及。
3. 内网 HTTP 直连场景若走 `httpApiBase()`，需保证小程序已关闭合法域名校验。
