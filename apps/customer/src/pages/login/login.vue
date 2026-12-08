<template>
  <view class="login">
    <view class="ambient" />

    <view class="brand">
      <view class="brand-mark"><image class="brand-logo" :src="BRAND_LOGO" mode="aspectFit" /></view>
      <text class="brand-name">拾光心理</text>
      <text class="brand-en">SEEKSOUL</text>
    </view>

    <view class="slogan">
      <text class="slogan-t">愿每一次倾诉</text>
      <text class="slogan-t">都被温柔接住</text>
      <text class="slogan-d">严格审核的咨询师团队 · 端到端加密 · 全程留痕</text>
    </view>

    <view class="actions">
      <button class="btn-primary login-btn" :loading="loading" @click="handleWxLogin">
        微信一键登录
      </button>
      <text class="notice">演示环境使用模拟微信授权（code=demo-customer）；正式环境接入微信开放平台</text>
    </view>

    <view class="agreement">
      <text class="tiny">登录即代表同意《用户协议》与《隐私政策》 · 心理咨询不替代医疗诊断</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { customerAuthApi } from '../../api/auth';
import { loadTokens } from '../../api/http';
import { BRAND_LOGO } from '../../utils/brand-logo';

const loading = ref(false);
const redirect = ref('');

function goAfterLogin() {
  if (redirect.value) {
    uni.reLaunch({ url: redirect.value });
    return;
  }
  // 原生 tabBar 已移除，测试小程序首页为 T01
  uni.reLaunch({ url: '/pages/quiz/t01' });
}

onLoad((options) => {
  const target = options?.redirect ? decodeURIComponent(options.redirect) : '';
  redirect.value = target && !target.startsWith('/pages/login') ? target : '';
  if (loadTokens()) {
    goAfterLogin();
  }
});

async function resolveWxCode(): Promise<string> {
  // 接入真实微信登录：.env 设置 VITE_WX_REAL_LOGIN=true（服务端关闭 WX_MOCK 并配置 AppID/Secret）
  if (import.meta.env.VITE_WX_REAL_LOGIN === 'true') {
    // #ifdef MP-WEIXIN
    const { code } = await uni.login({ provider: 'weixin' });
    if (code) return code;
    // #endif
  }
  // 固定 mock code：保证演示环境重复登录命中同一账号（G-27 幂等）
  return 'demo-customer';
}

async function handleWxLogin() {
  if (loading.value) return;
  loading.value = true;
  try {
    const code = await resolveWxCode();
    const session = await customerAuthApi.wxLogin(code, '拾光来访者');
    uni.showToast({
      title: session.isNewUser ? '欢迎加入拾光' : '欢迎回来',
      icon: 'none',
    });
    setTimeout(goAfterLogin, 400);
  } catch {
    // 错误已由请求层统一提示
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login {
  min-height: 100vh;
  padding: 160rpx 56rpx 60rpx;
  background:
    radial-gradient(circle at 85% 8%, rgba(72, 214, 182, 0.28), transparent 42%),
    linear-gradient(168deg, #f0fbf7 0%, #f6f7f9 58%, #e8f8f3 100%);
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12rpx;
}

.brand-mark {
  width: 108rpx;
  height: 108rpx;
  border-radius: 30rpx;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16rpx 40rpx rgba(72, 214, 182, 0.35);
}
.brand-logo {
  width: 96rpx;
  height: 96rpx;
}

.brand-name {
  font-size: 44rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  margin-top: 16rpx;
}

.brand-en {
  font-size: 20rpx;
  letter-spacing: 8rpx;
  color: #98a19d;
}

.slogan {
  margin-top: 112rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.slogan-t {
  font-size: 56rpx;
  font-weight: 700;
  line-height: 1.3;
  color: #22302c;
}

.slogan-d {
  margin-top: 24rpx;
  font-size: 24rpx;
  color: #7c8783;
}

.actions {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.login-btn {
  height: 100rpx;
  line-height: 100rpx;
  font-size: 32rpx;
}

.notice {
  font-size: 22rpx;
  color: #98a19d;
  text-align: center;
}

.agreement {
  margin-top: 32rpx;
  text-align: center;
}

.tiny {
  font-size: 20rpx;
  color: #98a19d;
}
</style>
