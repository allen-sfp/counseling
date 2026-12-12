<style src="./styles/proto.css"></style>

<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { refreshMessageBadge } from './utils/badge';
import { warmupLogin } from './utils/quiz-auth';
import { loadCompliance } from './utils/compliance';
import { initCloudContainer } from './api/cloud-container';

onLaunch(() => {
  // 注意：小程序码的参数在 query.scene，不是 options.scene（后者是微信场景值数字）
  const scene = (options as any)?.query?.scene;
  if (scene) {
    // scene 就是渠道 code，调后端归因解析落库
    attributionApi.resolve(scene).catch(() => {});
  }

  // v0.7.18：初始化微信云托管内网通道（仅小程序端生效，H5 为空操作）
  initCloudContainer();
  // 启动即预热 mock 登录（WX_MOCK=true，无需真实授权码），确保测评 API 有 token
  warmupLogin();
  // v0.7.6：拉取主体合规模式能力开关（个人主体隐藏预约/付费/入驻）
  void loadCompliance();
});

onShow(() => {
  // 每次回到前台刷新「我的」tab 未读角标（C6-01，消息入口已迁移到我的页）
  void refreshMessageBadge();
});
</script>

<style>
page {
  background: #f6f2ec;
  color: #3a3531;
  font-family:
    -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 26rpx;
  line-height: 1.5;
}

view,
text,
button {
  box-sizing: border-box;
}

button::after {
  border: none;
}
</style>
