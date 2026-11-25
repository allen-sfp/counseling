<style src="./styles/quiz.css"></style>

<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { refreshMessageBadge } from './utils/badge';

onLaunch(() => {
  // 启动时可在此恢复会话（C 端以微信登录 + 手机号绑定为主）
  console.log('[seeksoul-customer] launched');
});

onShow(() => {
  // 每次回到前台刷新「消息」tab 未读角标（C6-01）
  void refreshMessageBadge();
});
</script>

<style>
page {
  background: #f6f7f9;
  color: #22302c;
  font-family:
    -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 28rpx;
  line-height: 1.55;
}

view,
text,
button {
  box-sizing: border-box;
}

.btn-primary {
  background: linear-gradient(135deg, #48d6b6, #2fb99b);
  color: #fff;
  border-radius: 24rpx;
  font-weight: 600;
  box-shadow: 0 10rpx 28rpx rgba(52, 195, 162, 0.28);
}

.btn-primary::after {
  border: none;
}

.card {
  background: #fff;
  border-radius: 24rpx;
  padding: 30rpx;
  box-shadow: 0 6rpx 20rpx rgba(31, 76, 66, 0.05);
  margin-bottom: 24rpx;
}
</style>
