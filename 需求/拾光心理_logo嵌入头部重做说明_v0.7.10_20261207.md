# 拾光心理 · logo 嵌入头部重做说明 v0.7.10

日期：2026-12-07
**本方案取代 v0.7.9**：`拾光心理_统一品牌条说明_v0.7.9_20261207.md` 的「统一品牌条」已全部作废、代码已回退。
前序保留：`拾光心理_logo嵌入说明_v0.7.8_20261207.md`（登录页 / 海报 / 关于页三处不变）

---

## 一、为什么要重做

v0.7.9 把四页顶部加了一条独立的 68rpx 品牌条，实际效果不好看：

- 状态栏与页面原有头部之间被硬插一行，顶部信息被切成三段，显得割裂、占地方。
- 四页统一 48rpx 固定尺寸，与各页头部元素（32rpx 标题、112rpx 头像）不在同一尺度，像"贴上去的"。

用户反馈的思路：**logo 应该是头部元素的一部分，不是头部上方的一行**。

> 修正上一轮判断：v0.7.9 曾认为 `.me-head` 是用户身份卡片、不宜放 logo。但那个 🙂 本就是泛指占位（非真实用户头像），换成品牌 logo 反而更像平台身份位，用户判断正确。

## 二、决策（已确认）

- **四页全改**：删掉全部独立品牌条，logo 嵌入各页现有头部。
- **不保留品牌名文字**：删品牌条后「拾光心理 / SEEKSOUL」不再出现在 Tab 页，品牌名仍由登录页 / 分享海报 / 关于页承载。
- **尺寸自适应**：不写死统一尺寸，按各页头部元素尺度分别设定。

## 三、四页落点

| 页面 | 文件 | logo 落点 | 尺寸 | 自适应依据 |
|---|---|---|---|---|
| 首页 T01 | `t01.vue` | `.greeting` 问候语**文字左侧** | 68rpx | 跟随两行文字（34rpx + 22rpx）总高 |
| 分类 T02 | `t02.vue` | 「分类」标题左侧 | 44rpx | 跟随 32rpx 标题行高 |
| AI 助手 T32 | `t32.vue` | 「AI 助手」标题左侧 | 44rpx | 与标题 + 「在线」徽章同一行 |
| 我的 T11 | `t11.vue` | **替换 🙂 笑脸** | 112rpx | 撑满原 `.me-avatar` 圆形头像位 |

首页顺带解决了 v0.7.8 遗留的疑问：logo 回到左边，但作为 greeting 内部元素而非独立品牌条；文字块 `flex:1; min-width:0`，长句自然折行、不撑破布局。

## 四、技术实现

### 统一外观、分散尺寸

```css
.proto-page .head-logo {width:var(--logo-size,44rpx);height:var(--logo-size,44rpx);flex:none;border-radius:22%;background:#FFFFFF;padding:4rpx}
.proto-page .head-logo.round {border-radius:50%}
```

`--logo-size` 由各页头部容器自己设（`.greeting` 68rpx / `.hd-brand` 44rpx / `.ai-hd` 44rpx / `.me-head` 112rpx），外观集中在一处、尺寸各自贴合，改一处即可全站调整。

### 关键隔离点

1. **不能改通用 `.hd`**：`.hd` / `.hd-title` 被 20+ 页面共用，分类页使用专属修饰类 `.hd-brand` 设变量，通用样式一行未动。
2. **与登录页 `.brand-logo` 区分**：`login.vue` 已有一个 scoped 的 `.brand-logo`（96rpx 品牌大图，根节点无 `.proto-page`）。虽然技术上不会串样式，但同名易混淆，本次新类统一命名为 **`.head-logo`**，两套完全隔离。
3. **我的页白圆底衬**：青绿 logo 压在 `.me-head` 暖橙渐变上，用 `.head-logo.round` 纯白圆形底衬；原 `.me-avatar` 规则已移除（不再引用）。
4. **品牌文字移除**：`拾光心理 / SEEKSOUL` 从四页删除，只剩 logo 图标。

### 布局说明

删掉品牌条后，`.proto-page` 恢复为 `statusbar(80rpx) + screen-scroll(flex:1) + tabbar(116rpx)`；AI 助手页 `.ai-hd` 左侧改为 `.ai-hd-main`（flex 横排：logo + 文字列），右侧「清空」不动，`.ai-scroll` 仍 `flex:1`，不破版。

## 五、保持不变

- 登录页品牌区（`.brand-logo`，96rpx）、分享海报（`.poster-logo`）、关于与合规页（`.about-logo`）三处 v0.7.8 已做，本次未动
- 底部 TabBar 不放 logo；咨询师二维码卡片不放 logo
- 小程序头像仍需微信公众平台后台上传 144×144 图
- 纯前端改动，不碰后端、数据库与接口

## 六、验收结果（2026-12-07）

| 项目 | 结果 |
|---|---|
| H5 编译 | 通过 |
| mp-weixin 编译 | 通过 |
| 四页 wxml 各含 1 个 `head-logo` | 通过 ✓ |
| 四页 wxml 中 `brand-bar` / `greeting-logo` 残留 | 0 ✓ |
| `app.wxss` 含 `.head-logo` / `.head-logo.round` 与 `--logo-size` | 通过 ✓ |
| 登录页 `brand-logo` 未受影响 | 通过 ✓ |
| `logo.png` 打包进 mp-weixin / h5 产物 | 通过 ✓ |

## 七、查看方式

微信开发者工具需**重新导入** `dist/build/mp-weixin`；H5 强刷 `http://localhost:5175/`。

如需微调尺寸：改 `proto.css` 中对应头部容器的 `--logo-size`（`.greeting` / `.hd-brand` / `.ai-hd` / `.me-head`），不必逐个改模板。

## 八、后续注意

「我的」页这块现在是「品牌 logo + 昵称」。将来若上线**用户自定义头像**，建议把该位置换回用户头像、logo 移到昵称旁或卡片角标，避免品牌标识与用户身份混淆。
