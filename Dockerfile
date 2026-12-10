# syntax=docker/dockerfile:1
# 拾光心理后端服务（@seeksoul/server，NestJS）— 用于微信云托管部署
# 微信云托管要求容器监听 80 端口：镜像内 ENV PORT=80 / EXPOSE 80，
# 云托管控制台的「服务端口」也必须填 80，否则健康检查失败。
# 数据库/Redis/AI 等配置全部通过环境变量注入，不打进镜像。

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
# 图片题资源：pnpm deploy 只带 dist + node_modules，需显式把 seed 图片放进镜像
COPY --from=build /app/server/src/database/seeds/data/quiz_images /app/assets/quiz_images
EXPOSE 80
CMD ["node", "dist/main.js"]
