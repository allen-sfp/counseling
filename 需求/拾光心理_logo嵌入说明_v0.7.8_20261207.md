# 拾光心理 · logo 嵌入说明 v0.7.8

日期：2026-12-07
素材：`资料/图标/拾光logo-144.png`（144×144，圆形青绿渐变 · 手掌托树）

---

## 一、嵌入位置

| # | 页面 | 文件 | 做法 |
|---|---|---|---|
| 1 | 登录页品牌区 | `pages/login/login.vue` | 用 logo 替换原「拾」字圆形占位，白色圆角底衬 + 96rpx 图片，下方保留「拾光心理 / SEEKSOUL」 |
| 2 | 分享海报 | `pages/quiz/t08.vue` | 海报品牌文字上方加 88rpx logo，白色圆角底 |
| 3 | 关于与合规页 | `pages/quiz/t17.vue` | 底部落款上方加 96rpx logo，居中 |
| 4 | 首页顶部 | `pages/quiz/t01.vue` | 问候语右侧 76rpx 小 logo，绝对定位不占文字布局 |

> 未嵌入处：底部 TabBar（emoji 功能图标，logo 是品牌标，混用会乱）、咨询师二维码卡片（咨询师自己的码，与品牌无关）。

## 二、代码改不了的部分

**小程序头像**（微信会话列表、系统「关于」页显示的图标）需在微信公众平台后台上传，代码内无法实现：

> 微信公众平台 → 设置 → 基本设置 → 小程序头像 → 上传 `拾光logo-144.png`（144×144，正好符合要求）

## 三、实现方式

- 图片资源：`apps/customer/src/static/logo.png`（从 `资料/图标/拾光logo-144.png` 复制）
- 引用方式：`<image src="/static/logo.png" mode="aspectFit" />`
- 样式：登录页用 scoped 样式；其余三处在 `styles/proto.css` 加 `.greeting-logo` / `.poster-logo` / `.about-logo*`
- 纯前端改动，不碰后端

## 四、设计说明

logo 主色为青绿（#48D6B6 系），小程序现主色为暖橙棕（#D98657）。为缓解色系跳跃，登录页与海报的 logo 均加**白色圆角底衬**过渡；首页与关于页尺寸较小，直接展示原图。如希望更统一，可后续做单色版 logo 适配暖色主题。

## 五、验收结果（2026-12-07）

| 项目 | 结果 |
|---|---|
| H5 编译 | 通过 |
| mp-weixin 编译 | 通过 |
| logo 打包到 `dist/build/mp-weixin/static/` | 通过 ✓ |
| logo 打包到 `dist/build/h5/static/` | 通过 ✓ |

## 六、查看方式

微信开发者工具需**重新导入** `dist/build/mp-weixin` 才能看到新 logo；H5 强刷 `http://localhost:5175/`。
