# 拾光心理 seeksoul

> 在线心理咨询平台：C 端微信小程序 / H5 + 咨询师 Web 工作台 + 运营 Web 后台 + NestJS 共享后端。

[![Node](https://img.shields.io/badge/Node-%3E%3D20.11-339933)](https://nodejs.org/)
[![pnpm](https://img.shields.io/badge/pnpm-9.15.9-F69220)](https://pnpm.io/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E)](https://nestjs.com/)
[![uni-app](https://img.shields.io/badge/uni--app-Vue3-2B9939)](https://uniapp.dcloud.net.cn/)

| 项目 | 当前状态 |
| --- | --- |
| 需求主文档 | `需求/在线心理咨询平台_PRD_v0.5.md`（199 条 EARS，含权限中心 A1-A6） |
| C 端实现说明 | 已迭代至 v0.7.10（AI 助手、每日一问、个人主体瘦身版、咨询师二维码、品牌 logo） |
| 主体模式 | 代码默认 `COMPLIANCE_MODE=personal`（个人主体瘦身版） |
| 本地形态 | Mock 登录 + Docker MySQL 8 / Redis 7 + NestJS API（3100） |
| 生产状态 | 真实支付、正式域名、生产密钥、CDN 等 P0 项尚未全部完成，见[上线清单](#十五生产上线前必做) |

---

## 一、项目是什么

拾光心理是一个「自营 + 外部咨询师入驻」的多租户心理服务平台，由三套系统共享一套后端底座：

| 系统 | 端 | 代码 | 主要职责 |
| --- | --- | --- | --- |
| C 端用户系统 | 微信小程序 / H5 | `apps/customer` | 趣味/专业测评、报告、每日一问、AI 助手、咨询师展示、通知、个人中心 |
| 咨询师入口 | Web 后台 | `apps/counselor-web` | 来访者档案、测评发放与解读、排班预约、收入提现、入驻资质、服务上架 |
| 运营系统 | Web 后台 | `apps/admin-web` | 咨询师/内容审核、订单分账、数据看板、小红书内容生产与归因、统一权限中心 |

C 端当前四个 Tab 为：**首页 / 分类 / AI助手 / 我的**。原「消息」页已改为 AI 助手，通知入口迁移到「我的」右上角铃铛。

### 当前主体模式说明

小程序当前为**个人主体**，因此默认运行瘦身版：

- 咨询师列表与详情**保留展示**；
- 隐藏价格、预约、付费、咨询师入驻入口；
- 测评、每日一问、AI 助手、通知不受影响；
- 预约/付费/入驻的页面、接口、数据表与代码**全部保留**，待个体工商户资质下来后通过配置恢复。

完整说明见 [`需求/拾光心理_个人主体瘦身版与切换说明_v0.7.6_20261207.md`](需求/拾光心理_个人主体瘦身版与切换说明_v0.7.6_20261207.md)。

---

## 二、技术栈

| 层 | 技术 |
| --- | --- |
| C 端 | uni-app、Vue 3、TypeScript、Vite；目标端 H5 / mp-weixin |
| 咨询师 Web | Vue 3、TypeScript、Vite、Element Plus、Pinia、Vue Router、Axios |
| 运营 Web | Vue 3、TypeScript、Vite、Element Plus、Pinia、Vue Router、Axios |
| 后端 | NestJS 11、TypeORM 0.3、MySQL 8、Redis 7、JWT、Swagger、Pino |
| 工程化 | pnpm 9 workspace、Docker Compose、Jest / Supertest |
| AI 助手 | 后端代理大模型，默认 DeepSeek OpenAI 兼容接口；密钥仅服务端持有 |

后端为**模块化单体**，认证、租户、权限、审计、统一响应与异常出口作为全局能力注册，各业务模块不重复实现。

---

## 三、目录结构

```text
counseling/
├── apps/
│   ├── customer/                 # C 端：uni-app（H5 + 微信小程序）
│   │   └── src/
│   │       ├── pages/quiz/       # T01～T33 业务页（测评/报告/AI/每日一问/咨询师等）
│   │       ├── components/       # TabBar 等公共组件
│   │       ├── api/              # 请求层与统一响应解包
│   │       ├── utils/            # 导航、测评状态、合规开关、图标映射等
│   │       ├── static/           # logo、测评图标、占位二维码等静态资源
│   │       └── styles/           # proto.css 原型样式与品牌样式
│   ├── counselor-web/            # Z 端：咨询师工作台（Vite 5173）
│   └── admin-web/                # O 端：运营后台（Vite 5174）
├── server/
│   ├── src/
│   │   ├── modules/              # 业务模块：quiz/ai/auth/counselor/order/permission/xhs...
│   │   ├── database/
│   │   │   ├── entities/         # TypeORM 实体
│   │   │   ├── migrations/       # 数据库迁移（synchronize 永久关闭）
│   │   │   └── seeds/            # 幂等种子数据、题库主数据、图片资源
│   │   ├── config/               # 配置聚合与 Joi 环境变量校验
│   │   ├── common/               # 守卫、拦截器、异常过滤器、加密、日志、审计
│   │   ├── infra/                # 缓存、令牌等基础设施
│   │   └── main.ts               # 启动入口、Swagger、HTTP 配置
│   └── test/                     # Jest e2e + 测评/前端契约冒烟脚本
├── 需求/                          # PRD、技术方案、测试/部署方案、v0.6～v0.7.10 实现说明
├── 资料/                          # 原始参考资料、图标与下载题库（不直接等同上线题库）
├── scripts/                       # 图标生成等辅助脚本
├── docker-compose.yml             # 本地 MySQL(13306) + Redis(6379)
├── .env.example                   # Docker Compose 本地凭据示例
├── server/.env.example            # 后端完整环境变量示例
├── pnpm-workspace.yaml
└── 启动后端服务.bat                # Windows 一键检查 Docker、编译产物并启动 3100
```

---

## 四、环境要求

| 工具 | 要求 |
| --- | --- |
| Node.js | >= 20.11 |
| pnpm | 9.15.9（仓库已声明 `packageManager`） |
| Docker + Docker Compose | 本地启动 MySQL / Redis |
| Git | 版本管理 |
| 微信开发者工具 | 仅微信小程序联调需要 |

> 本仓库使用 pnpm workspace。请先执行 `corepack enable` 或按官方文档安装 pnpm，不要直接使用 npm 安装根目录依赖。

---

## 五、本地快速开始

以下命令均在**仓库根目录**执行，除非另有说明。

### 5.1 安装依赖

```bash
pnpm install
```

### 5.2 准备环境变量

```bash
# 根目录 .env：仅 Docker Compose 本地基础设施读取（MySQL/Redis 容器）
cp .env.example .env

# 后端本地配置：只复制为 .env.local，由 NestJS / 迁移脚本在 development/test 加载
cp server/.env.example server/.env.local
```

**本地与云端配置隔离（方案 A）**：后端本地只认 `server/.env.local`；`NODE_ENV=production` 时完全忽略环境文件，只读控制台注入的变量。不要把 `server/.env.local` 整段复制到云托管——里面的 `127.0.0.1` / `13306` / `6379` 都是本机地址。启动日志的 `configSource` 会标明当前来源：`local-file` / `process-env` / `cloud-env`。

本地默认配置已足够跑通 Mock 流程：

- `WX_MOCK=true`：微信登录使用 mock openid；
- `SMS_MOCK=true` + `SMS_EXPOSE_CODE=true`：短信验证码随接口响应返回，仅限开发/测试；
- `AI_API_KEY` 为空且非 production 时，AI 助手自动降级为规则回复；配置 Key 并设 `AI_MOCK=false` 后使用真实模型；
- `COMPLIANCE_MODE=personal`：个人主体瘦身版。

**`.env`、`.env.*`（除 `.env.example`）已加入 `.gitignore`。禁止提交真实密钥。**

### 5.3 启动基础设施

```bash
pnpm infra:up
docker compose ps
```

| 服务 | 容器 | 宿主机端口 |
| --- | --- | --- |
| MySQL 8 | `seeksoul-mysql` | 13306 |
| Redis 7 | `seeksoul-redis` | 6379 |

### 5.4 初始化数据库

```bash
pnpm db:migrate   # 按顺序执行 TypeORM migration
pnpm db:seed      # 幂等写入权限预设、演示账号、量表/测评/SKU 等种子数据
```

数据库采用**迁移驱动**，`synchronize=false`。新增字段必须写 migration，不要依赖自动同步。

### 5.5 启动后端

开发模式（热更新）：

```bash
pnpm dev:server
```

或先编译再运行：

```bash
pnpm --filter @seeksoul/server build
node server/dist/main.js
```

Windows 也可双击根目录 `启动后端服务.bat`。脚本会检查/启动 Docker、检查 3100 端口，并使用 `server/dist/main.js` 启动；**若未编译，需先执行上面的 build**。

默认地址：

| 用途 | 地址 |
| --- | --- |
| API 前缀 | `http://127.0.0.1:3100/api` |
| 健康检查 | `http://127.0.0.1:3100/api/health` |
| Swagger 文档 | `http://127.0.0.1:3100/api/docs` |

健康检查会同时探测数据库与缓存；依赖不可用时返回 503。

### 5.6 启动 C 端 H5

```bash
pnpm dev:customer
```

打开 `http://127.0.0.1:5175`。Vite 已配置 `/api` 代理到 `http://127.0.0.1:3100`，无需改后端地址。

### 5.7 启动两个 Web 后台

```bash
pnpm dev:counselor   # http://127.0.0.1:5173
pnpm dev:admin       # http://127.0.0.1:5174
```

两者同样通过 Vite 将 `/api` 代理到 3100。

### 5.8 一键并行启动

```bash
pnpm dev            # 后端 + 咨询师 Web + 运营 Web
pnpm dev:customer   # 另开终端启动 C 端 H5
```

注意：`customer` 包没有 `dev` 脚本，`pnpm dev` 不会启动 C 端，需单独执行 `pnpm dev:customer`。首次建议分终端启动，便于定位问题。

---

## 六、微信小程序

### 6.1 编译

```bash
# 开发模式（热更新）
pnpm --filter @seeksoul/customer dev:mp-weixin

# 发布构建
pnpm --filter @seeksoul/customer build:mp-weixin
```

产物目录：

- 开发模式：`apps/customer/dist/dev/mp-weixin`
- 发布构建：`apps/customer/dist/build/mp-weixin`

### 6.2 导入微信开发者工具

1. 选择上面任一产物目录导入；
2. **AppID 选择「测试号」**（当前 manifest 使用 `touristappid`，填写真实 AppID 会校验失败）；
3. 本地联调勾选「不校验合法域名」；
4. 代码更新后重新导入产物，必要时清除开发者工具缓存。

### 6.3 请求地址（v0.7.18 起：体验版/正式版走微信内网，不配服务器域名）

所有后端地址**只在一处配置**：`apps/customer/src/config/api-endpoint.ts`（`api/http.ts` 与 `utils/quiz-image.ts` 共用）。按小程序运行版本自动切换：

| 运行版本 | `envVersion` | 传输方式 | 实际请求地址 |
| --- | --- | --- | --- |
| 开发者工具 | `develop` | `uni.request` | `http://127.0.0.1:3100/api`（本地后端） |
| 真机调试 | `develop` | `uni.request` | 同上，需把 `API_ENDPOINT.devHost` 改成电脑局域网 IP，手机与电脑同一网络 |
| 体验版 / 正式版 | `trial` / `release` | **`wx.cloud.callContainer`** | 微信内网 `/api/*`，**无公网域名、不配服务器域名** |

**为什么不配 request 合法域名**：微信官方明确「云托管默认公网域名仅供接口测试、小程序后台无法配置」。因此体验版/正式版统一改用 `wx.cloud.callContainer` 走微信内网私有协议——不消耗公网流量、天然免疫 DDoS/DNS 劫持、无需买域名备案。`API_ENDPOINT.cloudEnv`（环境 ID）与 `cloudService`（服务名）在 `api-endpoint.ts` 一处配置；后端图片题由 `GET /q/quiz-image` 返回 base64，前端拼 data URI 供 `<image>` 使用，绕开 downloadFile 域名限制。

部署前需确认三件事：

1. 云托管环境 ID / 服务名与 `API_ENDPOINT.cloudEnv` / `cloudService` 一致（当前 `prod-d5gjcma9sd74f73fb` / `seeksoul`）；
2. 微信公众平台「设置 → 功能设置 → 基础库最低版本设置」≥ `2.23.0`（callContainer 最低要求）；
3. 云托管服务设置里**关闭公网访问**（内网通道不依赖公网，关闭后彻底杜绝 DDoS/爬刷）。若 H5/App 或其他客户端也要访问同一后端，则需保留公网并绑定已备案自定义域名。

> **为什么正式地址不写端口**：微信云托管要求容器监听 **80**，平台对外用 HTTPS **443** 反向代理到容器 80。若手动写成 `https://域名:80/api`，握手会失败。只有 HTTP 直连（内网联调）才用 `httpApiBase('192.168.x.x')`，它会自动补 `:80`。

### 6.4 微信云托管部署（端口 80）

根目录 `Dockerfile` 已按云托管要求准备好：两阶段构建、`ENV PORT=80`、`EXPOSE 80`、`CMD node dist/main.js`，`.env` / `.env.local` 等环境文件均由 `.dockerignore` 排除，不会打进镜像。

部署步骤：

1. 代码推到 Git 仓库，云托管「新建服务 → 从代码仓库导入」，构建目录选**根目录**（必须能检测到根目录 `Dockerfile`；`docker-compose.yml` 不被识别）；
2. **服务端口填 `80`**（与容器 `PORT` 一致，否则健康检查失败）；
3. 健康检查路径建议填 `/api/health/live`（只验证端口在监听，不查数据库）；就绪/依赖状态看 `/api/health`；
4. 环境变量在控制台逐个配置（**手把手路径见下方专节**），本地 `.env.local` 不入库、也不要整段导入云端；
5. **先准备云数据库**：在微信云托管控制台「数据库」页新建 MySQL（或使用已有腾讯云 MySQL），记录**内网地址、端口、账号、密码、库名**；本地 `docker-compose` 起的 MySQL 只供本机开发，云端容器连不到；
6. **首次部署设置 `DB_AUTO_MIGRATE=true`**，启动时自动执行 pending 迁移建表（云数据库通常只允许内网访问，本地跑不了 `pnpm db:migrate`）；建表日志正常且探针通过后，可把该变量改回 `false`；种子数据仍需单独导入；
7. 发布后确认 `https://<公网域名>/api/health/live` 返回 200、`/api/health` 返回 200（依赖均 up），再把域名回填到 `api-endpoint.ts` 的 `cloudHost` 并重新构建小程序；
8. 首次初始化题库/管理员：云托管控制台进入实例终端（WebShell）执行 `node dist/database/seeds/run-seed.js`（幂等，量表与趣味题库都在这里）。**生产环境务必先覆盖 `SEED_ADMIN_PHONE` / `SEED_COUNSELOR_PHONE`，或导入后删除演示账号**。详细步骤见下方专节。

#### 云端怎么执行种子脚本（WebShell）

服务部署成功（健康探针 200）后：

1. 云托管控制台 → 你的服务 → 左侧「**实例部署**」/「**实例**」→ 点运行中的实例 →「**WebShell**」（实例终端）；
2. 终端里工作目录已是 `/app`（即镜像 `WORKDIR`，里面有 `dist/`），直接执行：

   ```bash
   node dist/database/seeds/run-seed.js
   ```

3. 成功会打印题库数量与管理员/演示咨询师手机号；脚本**幂等**，重复执行不会重复插入（按 code / 手机号哈希去重）；
4. 生产环境建议先带真实手机号执行（避免留下演示账号）：

   ```bash
   SEED_ADMIN_PHONE=你的手机号 SEED_COUNSELOR_PHONE=咨询师手机号 node dist/database/seeds/run-seed.js
   ```

5. 若 WebShell 里读不到环境变量（脚本报 `ECONNREFUSED 127.0.0.1:13306`），说明该终端没有继承服务变量，先在终端里 `export` 再执行：

   ```bash
   export DB_HOST=<内网地址> DB_PORT=3306 DB_USERNAME=<账号> DB_PASSWORD=<密码> DB_DATABASE=seeksoul
   export DATA_ENCRYPTION_KEY=<32位密钥> DATA_HASH_SECRET=<随机长字符串>
   node dist/database/seeds/run-seed.js
   ```

本地开发对应命令是 `pnpm db:seed`（读 `server/.env.local`）；云端用上面的 `node dist/...`（`NODE_ENV=production` 时不读任何 env 文件，只认注入变量）。

#### 环境变量到底在哪里填（手把手）

微信云托管的环境变量是**按「环境 + 服务」两级隔离**的，填对位置才会注入到容器：

1. 浏览器打开控制台 **https://cloud.weixin.qq.com/cloudrun**，微信扫码登录。
2. 页面顶部选择**环境**（初次使用一般只有一个默认环境；若创建了「测试/正式」多个环境，要在你部署服务的那个环境里操作）。
3. 左侧菜单进入「**服务**」→ 点开你的服务名（如 `seeksoul-server`）→ 进入服务详情。
4. 在服务详情里找到「**服务设置**」（部分版本叫「服务配置」）→ 点「**环境变量**」标签页（有的在「基础信息」内）。
5. 点「**新增**」/「批量导入」，逐条填入下表的 key/value；密码类建议勾选「加密配置」。
6. **保存后必须重新部署一个新版本**：微信云托管在「创建版本」时把环境变量锁定进版本，运行中的旧版本不会读取新配置。只点保存、不重新发布 = 容器拿到的还是旧值。

数据库内网地址从哪里取：控制台 →「**MySQL**」→ 点开你的实例 →「**网络信息**」/「连接信息」→ 复制**内网地址**（形如 `10.37.101.115`，端口单独填 `3306`）。**不要**填外网地址，也**不要**把端口拼进 `DB_HOST`。

> 常见误区：在「MySQL 实例页」改账号/看地址，不会自动写进服务的环境变量。MySQL 页面只负责**展示**地址，配置必须回到上面第 4 步的「服务设置 → 环境变量」里填。

生产环境变量最小集：

| 变量 | 说明 |
| --- | --- |
| `NODE_ENV=production` | 镜像已内置，控制台不要改成 development |
| `PORT=80` | 镜像已内置，**若控制台写成 3100 会被强制纠正为 80 并告警** |
| `DB_HOST` / `DB_PORT` / `DB_USERNAME` / `DB_PASSWORD` / `DB_DATABASE` | **必须是云托管内网可达的地址**；本地 `127.0.0.1:13306` 在容器里连不上。漏配或填回环地址会在启动自检阶段被拦截并打印配置清单。云托管 MySQL：控制台 → MySQL → 网络信息 → **内网地址**（别用外网地址），端口按其显示填写（通常 `3306`），数据库账号的「主机」填 `%` 允许云托管服务访问 |
| `TZ=Asia/Shanghai` | 云托管容器默认 UTC，建议显式设置，避免业务时间戳比数据库时间（`+08:00`）晚 8 小时 |
| `DB_AUTO_MIGRATE` | 首次部署设 `true`，容器启动阶段自动执行迁移建表；建完表建议置回 `false`（默认） |
| `REDIS_ENABLED` / `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` | 无 Redis 时设 `REDIS_ENABLED=false`（进程内缓存）；**未配置 `REDIS_HOST` 时生产/容器环境会自动降级并告警** |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` / `DATA_ENCRYPTION_KEY`（32 位）/ `DATA_HASH_SECRET` | 必换成随机长密钥 |
| `WX_APP_ID` / `WX_APP_SECRET` / `WX_MOCK=false` | 正式小程序凭据 |
| `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` | AI 陪伴，Key 只在服务端 |
| `COMPLIANCE_MODE=personal｜business` | 主体能力开关 |

**控制台「批量导入环境变量」模板**（先替换 `<…>`，只粘贴这一段；**不要把本地 `server/.env.local` 整段复制上去**，里面的 `127.0.0.1` / `13306` / `6379` 都是本机地址）：

```dotenv
NODE_ENV=production
PORT=80
TZ=Asia/Shanghai
DB_HOST=<云托管MySQL内网地址>
DB_PORT=3306
DB_USERNAME=<数据库账号>
DB_PASSWORD=<数据库密码>
DB_DATABASE=seeksoul
DB_AUTO_MIGRATE=true
REDIS_ENABLED=false
JWT_ACCESS_SECRET=<随机长字符串>
JWT_REFRESH_SECRET=<另一个随机长字符串>
DATA_ENCRYPTION_KEY=<32位密钥>
DATA_HASH_SECRET=<随机长字符串>
```

> 变量名注意：微信云托管 MySQL 开通页可能展示 `MYSQL_ADDRESS` / `MYSQL_USERNAME` 等模板变量，但**本项目读取的是 `DB_*`**，必须按上面的名字手动配置；开通数据库不等于变量已经注入。

**部署报 `Liveness probe failed: dial tcp <ip>:80: connect: connection refused`** 表示「80 端口上没有任何进程在监听」，只有三种原因，按顺序排查容器日志第一行：

1. **端口不对**：控制台把 `PORT` 或 `NODE_ENV` 改错了（`NODE_ENV=development` + 无 `PORT` 会退回 3100）。现在容器内启动会打印 `[bootstrap] env=… port=… db=…`，port 不是 80 一眼可见；生产/容器环境已强制 80。
2. **进程启动即崩溃**：最常见是**数据库连不上**（`DB_HOST` 仍指向本地、账号无权限、云数据库未放行内网）。日志会打印 `[bootstrap] 启动失败: connect ECONNREFUSED …` 加排查顺序提示。数据库连接已改为 3 次重试、8 秒超时，快速失败而不是长时间卡住。
3. **镜像入口不对**：`pnpm deploy --prod /out` 后 `node dist/main.js` 找不到模块。日志会直接报 `Cannot find module '/app/dist/main.js'`。

**若日志出现 `Unable to connect to the database … ECONNREFUSED 127.0.0.1:13306`**：这不是数据库密码错误，而是**根本不存在这个地址**——容器内的 `127.0.0.1` 是容器自身。两种情况：① 控制台完全没配 `DB_*`，服务使用了 `.env` 默认值；② 把本机 `docker-compose` 的地址照抄上去了。到云托管控制台「数据库」创建/打开 MySQL，把**内网地址 + 账号 + 密码 + 库名**填进服务环境变量，首次部署加 `DB_AUTO_MIGRATE=true`，再重新部署。代码侧的部署自检现在会在启动时直接指出这一点，不再等 TypeORM 反复重试。

本地开发仍是 3100：Windows 上 80 端口常被 Docker Desktop / IIS 占用，且绑定 80 需要管理员权限，因此本地端口与容器端口有意分离——容器内（`/.dockerenv` 存在）或 `NODE_ENV=production` 时固定 80，可用 `ALLOW_NON_80_PORT=true` 例外放行。

---

## 七、演示账号与 Mock 登录

### C 端

`WX_MOCK=true` 时，调用 `POST /api/c/auth/wx-login`，传入任意非空 `code` 即可获得稳定 mock 用户，例如：

```json
{ "code": "mock:demo-client" }
```

### 咨询师 / 运营后台

种子账号手机号由环境变量控制，默认：

| 角色 | 手机号 | 入口 |
| --- | --- | --- |
| 平台管理员 | `13800000000` | 运营后台 `/api/o/auth` |
| 演示咨询师 | `13900000000` | 咨询师工作台 `/api/z/auth` |

后台使用**手机验证码登录**，没有固定密码。`SMS_MOCK=true` 且 `SMS_EXPOSE_CODE=true` 时，调用 `sms-code` 接口会在响应中获得 `devCode`，再用该验证码调用登录接口。

> 以上均为本地演示凭据。生产环境必须关闭 `WX_MOCK`、`SMS_MOCK`、`SMS_EXPOSE_CODE`。

---

## 八、环境变量说明

完整清单以 [`server/.env.example`](server/.env.example) 为准，启动时由 `server/src/config/env.validation.ts` 做 Joi 校验，非法配置直接启动失败。

| 分组 | 变量 | 说明 |
| --- | --- | --- |
| 服务 | `NODE_ENV`、`PORT`、`API_PREFIX` | 默认 development / 3100（production 默认 80，云托管固定 80）/ api |
| 数据库 | `DB_HOST`、`DB_PORT`、`DB_USERNAME`、`DB_PASSWORD`、`DB_DATABASE`、`DB_LOGGING` | 本地默认连接 127.0.0.1:13306；容器内禁止回环地址（`ALLOW_LOOPBACK_DB=true` 可例外放行） |
| 数据库迁移 | `DB_AUTO_MIGRATE` | `true` 时启动阶段执行 pending 迁移（云托管内网库首次建表用），默认 false |
| 时区 | `TZ=Asia/Shanghai` | 云托管容器默认 UTC，部署时建议显式设置 |
| Redis | `REDIS_ENABLED`、`REDIS_HOST`、`REDIS_PORT`、`REDIS_PASSWORD`、`REDIS_DB`、`REDIS_PREFIX` | 本地默认 6379；关闭后退化为进程内缓存；容器内地址不可达时自动关闭并告警 |
| JWT | `JWT_ACCESS_SECRET`、`JWT_ACCESS_TTL`、`JWT_REFRESH_SECRET`、`JWT_REFRESH_TTL` | 生产必须替换为随机长密钥 |
| 加密 | `DATA_ENCRYPTION_KEY`、`DATA_HASH_SECRET` | 加密 Key 必须 32 位；生产走密钥管理 |
| 微信 | `WX_APP_ID`、`WX_APP_SECRET`、`WX_MOCK` | 本地 mock；生产配置真实凭据并关闭 mock |
| 短信 | `SMS_MOCK`、`SMS_EXPOSE_CODE`、`SMS_CODE_TTL`、`SMS_SEND_INTERVAL` | `EXPOSE_CODE` 仅限开发/测试 |
| 登录锁定 | `LOGIN_MAX_FAILURES`、`LOGIN_LOCK_SECONDS` | 默认 5 次失败锁定 900 秒 |
| AI | `AI_PROVIDER`、`AI_BASE_URL`、`AI_MODEL`、`AI_API_KEY`、`AI_TIMEOUT_MS`、`AI_MOCK` | 默认 DeepSeek 兼容接口；Key 仅服务端 |
| 合规 | `COMPLIANCE_MODE`、`CONTACT_QR_ENABLED` | personal/business；二维码总开关默认关闭 |
| 种子 | `SEED_ADMIN_PHONE`、`SEED_COUNSELOR_PHONE` | `pnpm db:seed` 使用 |

### 接入真实 AI

```dotenv
AI_PROVIDER=deepseek
AI_BASE_URL=https://api.deepseek.com/v1
AI_MODEL=deepseek-chat
AI_API_KEY=<你的服务端密钥>
AI_MOCK=false
```

更换其他 OpenAI 兼容厂商时，修改 `AI_BASE_URL` / `AI_MODEL` 即可。**禁止把 Key 写进前端代码或下发到小程序。**

---

## 九、主体合规模式与对接二维码

### 9.1 模式切换

后端通过公开接口 `GET /api/q/runtime` 下发能力开关：

```json
{
  "mode": "personal",
  "booking": false,
  "payment": false,
  "onboarding": false,
  "contactQr": false
}
```

- `personal`：预约、付费、入驻全部关闭；
- `business`：恢复完整版；
- 前端默认取安全侧（全关），接口失败也不会误暴露付费入口。

个体工商户资质下来后：

1. 本地：将 `server/.env.local` 中 `COMPLIANCE_MODE=personal` 改为 `business` 并重启后端；云托管：在控制台环境变量中修改并重新部署；
2. 重启后端；
3. 验证 `/api/q/runtime` 返回 `mode=business` 且三个能力为 `true`。

前端无需改代码或重新提审，但**主体变更、微信支付商户号、小程序类目与资质仍需在微信公众平台单独办理**。

### 9.2 咨询师对接二维码

二维码展示需同时满足：

1. `CONTACT_QR_ENABLED=true`；
2. 该咨询师 `contact_qr_consent=true`（已取得书面授权）；
3. 该咨询师 `contact_qr_url` 非空。

后端 `/api/c/counselors` 做最终兜底，关闭时不会向 C 端下发二维码；business 模式下不展示站外引流二维码。C 端统一展示 `apps/customer/src/static/contact-qr.png`（平台工作微信二维码，二值化索引 PNG，约 12KB），后端下发的 `contact_qr_url` 仅作为授权/开关门槛；**上线前必须确认所有展示该二维码的咨询师均已书面授权，并保留 12356 危机提示**。原占位图 `contact-qr-placeholder.svg` 仅留档。

---

## 十、API 约定

### 10.1 统一响应

```json
{
  "code": 0,
  "message": "success",
  "data": {},
  "traceId": null,
  "timestamp": 1760000000000
}
```

错误码分段：`1xxxx` 参数 / `2xxxx` 认证授权 / `3xxxx` 业务 / `4xxxx` 限流 / `5xxxx` 系统。

### 10.2 路由前缀

| 前缀 | 用途 |
| --- | --- |
| `/api/c` | C 端用户 |
| `/api/q` | 测评小程序（题库、会话、报告、每日一问、runtime） |
| `/api/z` | 咨询师工作台 |
| `/api/o` | 运营后台 |
| `/api/g` | 三系统共享底座（通知、支付回调、审计等） |

### 10.3 常用接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查 |
| GET | `/api/q/runtime` | 主体模式与能力开关 |
| GET | `/api/q/home` | 首页数据（分类、咨询师、每日一问等） |
| GET | `/api/q/daily` | 今日一问详情与打卡状态 |
| POST | `/api/q/daily/checkin` | 每日一问打卡（幂等） |
| POST | `/api/c/ai/chat` | AI 助手对话（双向过滤 + 高风险转人工） |
| POST | `/api/c/auth/wx-login` | C 端登录 |
| GET | `/api/c/counselors` | 咨询师列表 |

完整接口以 Swagger `/api/docs` 和对应 controller 为准。

---

## 十一、测试

### 11.1 单元测试与 Jest E2E

```bash
pnpm test        # server/src 下的 *.spec.ts
pnpm test:e2e    # server/test 下的 *.e2e-spec.ts
```

Jest E2E 使用独立测试库 `seeksoul_test` 与 Redis DB 15，避免污染开发数据。`globalSetup` 会自动创建测试库，但**不会自动建表**；首次运行前需对测试库执行 migration：

```bash
# Linux / macOS
DB_DATABASE=seeksoul_test pnpm db:migrate
pnpm test:e2e
```

Windows PowerShell：

```powershell
$env:DB_DATABASE="seeksoul_test"
pnpm db:migrate
pnpm test:e2e
```

### 11.2 测评全链路冒烟

```bash
cd server
pnpm exec ts-node -r tsconfig-paths/register test/quiz-e2e-smoke.ts
pnpm exec ts-node -r tsconfig-paths/register test/frontend-contract-e2e.ts
```

这两个脚本会在进程内启动 Nest 测试实例，通过 Supertest 走真实 HTTP + MySQL/Redis，**不需要预先启动 3100 服务**，但需要基础设施已启动、migration 与 seed 已完成。覆盖登录、首页、引导、答题、计分、报告、额度、风险硬中断、图片题与前端调用契约。

---

## 十二、常用构建命令

```bash
# 后端 + 两个 Web 后台（customer 无 build 脚本，需单独构建）
pnpm build

# 后端
pnpm --filter @seeksoul/server build

# C 端
pnpm --filter @seeksoul/customer build:h5
pnpm --filter @seeksoul/customer build:mp-weixin

# 两个 Web 后台
pnpm --filter @seeksoul/counselor-web build
pnpm --filter @seeksoul/admin-web build
```

H5 产物位于 `apps/customer/dist/build/h5`，小程序产物位于 `apps/customer/dist/build/mp-weixin`。构建产物已加入 `.gitignore`。

---

## 十三、测评题库与版权红线

- **当前主数据源**：`server/src/database/seeds/data/scales_v2.0.json`，共 **21 个量表 / 384 道题 / 37 条版权目录**；
- v1 `scales.json` 仅留档，不再作为主数据源；
- `资料/心理测试题` 是下载整理的原始题库，**不代表已获商业授权、也不等于当前产品 seed**；
- 版权状态以题库中的 `catalog` 与各量表 `launch_status` / `commercial_use` 为准，商业上线前必须逐项核验授权并留存凭证；
- 未获授权的商业量表不得下发、不得上线；
- 哈佛繁荣量表为 CC BY-NC 4.0，商业使用需另行取得许可；
- 所有结果定位为**自评参考，非医疗诊断**。高风险表达优先触发 G-23 危机干预流程，优先级高于任何营销或付费逻辑。

---

## 十四、文档导航

### 当前开发基准

| 文档 | 说明 |
| --- | --- |
| [`在线心理咨询平台_PRD_v0.5.md`](需求/在线心理咨询平台_PRD_v0.5.md) | 当前需求主文档，199 条 EARS，含统一权限中心 |
| [`拾光心理_技术方案_v1.0.md`](需求/拾光心理_技术方案_v1.0.md) | 平台总体技术方案 |
| [`拾光心理测试小程序_产品设计_v1.4.md`](需求/拾光心理测试小程序_产品设计_v1.4.md) | C 端 70 条 EARS、30 页地图（历史开发基准之一） |
| [`拾光心理测试小程序_技术方案_v1.0.md`](需求/拾光心理测试小程序_技术方案_v1.0.md) | C 端表结构、支付、埋点与改造方案 |
| [`拾光心理测试小程序_测试方案_v1.0.md`](需求/拾光心理测试小程序_测试方案_v1.0.md) | 测试策略与用例 |
| [`拾光心理测试小程序_部署方案_v1.0.md`](需求/拾光心理测试小程序_部署方案_v1.0.md) | Mock 演示 / 生产部署与生产化清单 |
| [`拾光心理_云托管上线清单_v0.7.17_20261208.md`](需求/拾光心理_云托管上线清单_v0.7.17_20261208.md) | 云托管初始化后到小程序体验版的可勾选上线清单 |
| [`拾光心理_微信云托管内网通道改造_v0.7.18_20261208.md`](需求/拾光心理_微信云托管内网通道改造_v0.7.18_20261208.md) | **现行**：体验版/正式版改走 callContainer 内网，不再配服务器域名 |

### v0.6 ～ v0.7.10 实现说明

| 版本 | 文档 | 状态 |
| --- | --- | --- |
| v0.6 | [`拾光心理小程序_v0.6实现说明_20261202.md`](需求/拾光心理小程序_v0.6实现说明_20261202.md) | 历史实现记录 |
| v0.7 | [`拾光心理_AI助手MVP实现说明_v0.7_20261203.md`](需求/拾光心理_AI助手MVP实现说明_v0.7_20261203.md) | AI 助手当前主说明 |
| v0.7.3 | [`拾光心理_测评图标映射表_v0.7.3_20261207.md`](需求/拾光心理_测评图标映射表_v0.7.3_20261207.md) | 图标映射 |
| v0.7.5 | [`拾光心理_每日一问实现说明_v0.7.5_20261207.md`](需求/拾光心理_每日一问实现说明_v0.7.5_20261207.md) | 每日一问当前主说明 |
| v0.7.6 | [`拾光心理_个人主体瘦身版与切换说明_v0.7.6_20261207.md`](需求/拾光心理_个人主体瘦身版与切换说明_v0.7.6_20261207.md) | 主体切换当前主说明 |
| v0.7.7 | [`拾光心理_咨询师对接二维码说明_v0.7.7_20261207.md`](需求/拾光心理_咨询师对接二维码说明_v0.7.7_20261207.md) | 二维码当前主说明 |
| v0.7.8 | [`拾光心理_logo嵌入说明_v0.7.8_20261207.md`](需求/拾光心理_logo嵌入说明_v0.7.8_20261207.md) | 登录页/海报/关于页仍有效；首页部分已被 v0.7.10 取代 |
| v0.7.9 | [`拾光心理_统一品牌条说明_v0.7.9_20261207.md`](需求/拾光心理_统一品牌条说明_v0.7.9_20261207.md) | **已作废**，仅历史留档 |
| v0.7.10 | [`拾光心理_logo嵌入头部重做说明_v0.7.10_20261207.md`](需求/拾光心理_logo嵌入头部重做说明_v0.7.10_20261207.md) | **现行**：logo 嵌入四页头部、尺寸自适应 |
| v0.7.21 | [`拾光心理_咨询师头像修复说明_v0.7.21_20261208.md`](需求/拾光心理_咨询师头像修复说明_v0.7.21_20261208.md) | 咨询师头像修复：改对了真正首页 t01/t12/t13（旧链路 index/search/detail 未生效） |
| v0.8.0 | [`拾光心理_首页改版与情绪日记方案_v0.1_20261209.md`](需求/拾光心理_首页改版与情绪日记方案_v0.1_20261209.md) | 首页去测评化 + 情绪日记（内嵌每日一问、标准记录、轻量洞察、G-23 合规） |
| v0.9 | [`拾光心理_广告接入与虚拟支付预留方案_v0.9_20261209.md`](需求/拾光心理_广告接入与虚拟支付预留方案_v0.9_20261209.md) | 流量主广告四种形式（已按要求全开）+ 虚拟支付预留（个人主体硬闸、默认关） |
| v0.10（方案） | [`拾光心理_趣味玩法与社交增长方案_v0.1_20261209.md`](需求/拾光心理_趣味玩法与社交增长方案_v0.1_20261209.md) | 待评审：趣味化包装+结果卡 / 好友互测+换位思考雷达图 / 图鉴勋章；题库待用户提供 |
| 填报模板 | [`题库填报模板_趣味玩法_v0.1_20261209.md`](需求/题库填报模板_趣味玩法_v0.1_20261209.md) | 趣味主题/维度/对比文案/勋章定义填空模板，供内容方填写 |

> **注意**：`需求/README_需求版本说明.md` 与 `需求/本地运行指南_v1.0.md` 是 2026-11 的历史文档，其中「静态原型、未接后端」等描述已过时。涉及当前运行方式与功能状态，以本 README 和当前代码为准。

---

## 十五、生产上线前必做

当前代码可运行 Mock 演示与个人主体瘦身版，但正式生产仍需完成：

- [ ] 接入真实微信支付 v3（验签、回调、退款、对账），移除 mock 支付
- [ ] 配置正式小程序 AppID（callContainer 通道无需备案域名/微信合法域名；如同时服务 H5/App 才需要）
- [ ] 云托管服务端口设为 `80`；核对 `apps/customer/src/config/api-endpoint.ts` 的 `cloudEnv` / `cloudService` 与控制台一致；关闭公网访问（如无 H5/App 客户端）；基础库最低版本 ≥ `2.23.0`
- [ ] 替换全部 JWT、加密、数据库、Redis、微信、AI 密钥，关闭所有 mock 与验证码暴露
- [ ] 图片资源迁移 OSS / CDN
- [ ] 配置数据库备份、binlog、慢查询/内存告警、集中日志与审计
- [ ] 逐项核测量表商业授权，未授权内容不得上线
- [ ] 完成个人主体 → 企业/个体工商户主体变更、支付商户号与服务类目调整
- [ ] 咨询师对接二维码取得书面授权、替换真实工作微信二维码、保留 12356 提示
- [ ] AI 助手配置正式服务端 Key，并完成安全评审
- [ ] 真机验证登录、测评、报告、每日一问、AI、通知与弱网/异常流程

---

## 十六、常见问题

| 现象 | 优先检查 |
| --- | --- |
| `ERR_CONNECTION_REFUSED` | 后端是否启动；Docker 是否启动；3100 是否被旧进程占用 |
| 健康检查 503 | MySQL / Redis 是否正常；本地看 `server/.env.local`、云端看控制台环境变量的连接信息 |
| 数据库报表/列不存在 | 是否执行 `pnpm db:migrate`；是否使用了新的 migration |
| AI 只回固定话术 | 是否未配置 `AI_API_KEY` 或 `AI_MOCK=true`；配置后需重启后端 |
| 微信开发者工具 `WAWorker` 报错 | 清除工具缓存、重新导入 `dist/build/mp-weixin`、切换基础库后重试 |
| 看不到新页面/新 logo | 使用了旧产物或开发者工具缓存，重新导入最新构建目录 |
| H5 打开 5175 失败 | 端口被占用；当前 Vite 为 `strictPort`，关闭旧进程后重启 |
| 小程序请求被拦截 | 本地需勾选「不校验合法域名」；真机需局域网 IP；体验版/正式版走 callContainer 无需合法域名（若报 `Cloud API isn't enabled` 检查基础库 ≥2.23.0 与环境 ID/服务名） |
| 公众平台提示「云托管域名仅用作测试使用」 | 这是正常的——默认公网域名不能填进 request 合法域名。体验版/正式版已改走 `wx.cloud.callContainer` 内网通道，无需任何域名配置，不要填默认域名 |

---

## 十七、协作约定

- 需求描述遵循 **EARS** 原则，编号前缀：`G` 底座 / `C` C 端 / `Z` 咨询师 / `O` 运营 / `X` 小红书 / `P` 付费转化；
- 需求与技术文档**版本另存**，不覆盖历史版本；交叉引用改动后同步修正章节号；
- 数据库变更必须新增 migration，禁止依赖 `synchronize`；
- 新增环境变量必须同步 `server/.env.example` 与 Joi 校验；
- 密钥、真实用户数据、咨询师授权材料不得提交到代码仓库；
- 高风险干预优先于商业化：危机场景不展示营销、不引导付费；
- 文档交付后上传资料库，并建立评审事项，按技术 / 设计 / 测试 / 运营 / 合规法务分工确认。

---

## 十八、许可证与免责声明

本项目为拾光心理内部研发项目。代码、文档、图标与题库的版权归属分别遵循其各自授权；第三方量表版权状态见题库 `catalog`。平台内容仅提供心理自评与信息参考，**不构成医疗诊断、处方或治疗建议**。如遇紧急危险，请立即联系身边可信的人或拨打 12356 / 110 / 120。
