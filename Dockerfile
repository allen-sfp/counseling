# syntax=docker/dockerfile:1
# 拾光心理后端服务（@seeksoul/server，NestJS）— 用于微信云托管部署
# 监听端口默认 80（可用环境变量 PORT 覆盖），数据库/Redis/AI 等配置全部通过环境变量注入，不打进镜像

FROM node:20.11-alpine AS build
WORKDIR /app
RUN corepack enable

# 先复制清单文件，充分利用 Docker 层缓存
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/customer/package.json apps/customer/
COPY apps/counselor-web/package.json apps/counselor-web/
COPY apps/admin-web/package.json apps/admin-web/
COPY server/package.json server/
RUN pnpm fetch || pnpm install --frozen-lockfile --ignore-scripts

# 再复制源码并构建后端
COPY . .
RUN pnpm install --frozen-lockfile --ignore-scripts \
  && pnpm --filter @seeksoul/server build \
  && pnpm --filter @seeksoul/server deploy --prod /out

FROM node:20.11-alpine AS runtime
ENV NODE_ENV=production \
    PORT=80
WORKDIR /app
COPY --from=build /out /app
EXPOSE 80
CMD ["node", "dist/main.js"]
