<template>
  <view class="page">
    <view v-if="!user" class="login-box">
      <text class="login-t">登录后管理账号与安全</text>
      <text class="login-d">绑定手机号，接收预约提醒与服务通知</text>
      <button class="btn-primary login-btn" @click="goLogin">去登录</button>
    </view>

    <template v-else>
      <view class="card">
        <text class="card-t">账号资料</text>
        <view class="row">
          <text class="k">昵称</text>
          <text class="v">{{ user.nickname || '拾光来访者' }}</text>
        </view>
        <view class="row">
          <text class="k">手机号</text>
          <text v-if="user.phoneMasked" class="v">{{ user.phoneMasked }}</text>
          <text v-else class="v link" @click="binding = !binding">
            {{ binding ? '收起' : '去绑定' }}
          </text>
        </view>
        <view class="row">
          <text class="k">用户 ID</text>
          <text class="v small">{{ user.userId }}</text>
        </view>
        <view class="row">
          <text class="k">注册时间</text>
          <text class="v small">{{ formatTime(user.createdAt) }}</text>
        </view>
      </view>

      <view v-if="!user.phoneMasked && binding" class="card">
        <text class="card-t">绑定手机号</text>
        <text class="card-d">用于接收咨询提醒与服务通知（一号一账号）</text>
        <view class="field">
          <input v-model="phone" class="input" type="number" maxlength="11" placeholder="请输入 11 位手机号" />
        </view>
        <view class="field code-row">
          <input v-model="code" class="input" type="number" maxlength="6" placeholder="6 位验证码" />
          <button class="code-btn" :disabled="countdown > 0 || sending" @click="sendCode">
            {{ countdown > 0 ? `${countdown}s` : '获取验证码' }}
          </button>
        </view>
        <text v-if="devCode" class="dev">开发环境验证码：{{ devCode }}</text>
        <button class="btn-primary bind-btn" :loading="bindingBusy" @click="bindPhone">绑定</button>
      </view>

      <view class="card menu">
        <view class="menu-item" @click="goAgreement('user')">
          <text>用户服务协议</text>
          <text class="arrow">›</text>
        </view>
        <view class="menu-item" @click="goAgreement('privacy')">
          <text>隐私政策</text>
          <text class="arrow">›</text>
        </view>
        <view class="menu-item" @click="showAbout">
          <text>关于拾光心理</text>
          <text class="arrow">›</text>
        </view>
      </view>

      <button class="logout" @click="handleLogout">退出登录</button>

      <view class="foot">
        <text class="tiny">拾光心理 v0.1.0 · 心理咨询不替代医疗诊断</text>
        <text class="tiny">如遇紧急危机，请拨打 24 小时心理援助热线 12356</text>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { customerAuthApi, type MeView } from '../../api/auth';
import { clearTokens, loadTokens } from '../../api/http';
import { formatTime } from '../../utils/format';
import { refreshMessageBadge } from '../../utils/badge';

const user = ref<MeView | null>(null);
const phone = ref('');
const code = ref('');
const devCode = ref('');
const countdown = ref(0);
const sending = ref(false);
const binding = ref(false);
const bindingBusy = ref(false);

let timer: ReturnType<typeof setInterval> | null = null;

async function loadMe() {
  if (!loadTokens()) {
    user.value = null;
    return;
  }
  try {
    user.value = await customerAuthApi.me();
  } catch {
    user.value = null;
  }
}

onShow(() => {
  void loadMe();
});

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent('/pages/settings/index')}`,
  });
}

function goAgreement(type: 'user' | 'privacy') {
  uni.navigateTo({ url: `/pages/agreement/index?type=${type}` });
}

function showAbout() {
  uni.showModal({
    title: '关于拾光心理',
    content:
      '拾光心理致力于提供有温度、可信赖的心理支持服务。平台咨询师均通过资质审核与伦理培训，测评与咨询记录加密存储。\n\n心理咨询不替代医疗诊断，如遇紧急情况请拨打 12356。',
    showCancel: false,
    confirmText: '我知道了',
  });
}

function startCountdown(seconds: number) {
  countdown.value = seconds;
  timer = setInterval(() => {
    countdown.value -= 1;
    if (countdown.value <= 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  }, 1000);
}

async function sendCode() {
  if (!/^1\d{10}$/.test(phone.value)) {
    uni.showToast({ title: '请输入正确的手机号', icon: 'none' });
    return;
  }
  sending.value = true;
  try {
    const result = await customerAuthApi.sendBindCode(phone.value);
    devCode.value = result.devCode ?? '';
    startCountdown(60);
    uni.showToast({ title: '验证码已发送', icon: 'none' });
  } catch {
    // 请求层已提示
  } finally {
    sending.value = false;
  }
}

async function bindPhone() {
  if (!/^1\d{10}$/.test(phone.value)) {
    uni.showToast({ title: '请输入正确的手机号', icon: 'none' });
    return;
  }
  if (!/^\d{6}$/.test(code.value)) {
    uni.showToast({ title: '请输入 6 位验证码', icon: 'none' });
    return;
  }
  bindingBusy.value = true;
  try {
    await customerAuthApi.bindPhone(phone.value, code.value);
    user.value = await customerAuthApi.me();
    devCode.value = '';
    code.value = '';
    binding.value = false;
    uni.showToast({ title: '绑定成功', icon: 'none' });
  } catch {
    // 冲突（30002）等已提示
  } finally {
    bindingBusy.value = false;
  }
}

async function handleLogout() {
  const tokens = loadTokens();
  try {
    if (tokens) await customerAuthApi.logout(tokens.refreshToken);
  } catch {
    // 忽略登出失败
  } finally {
    clearTokens();
    user.value = null;
    void refreshMessageBadge();
    uni.switchTab({ url: '/pages/mine/mine' });
  }
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 28rpx 28rpx 60rpx;
}

/* ---- 未登录 ---- */
.login-box {
  margin-top: 200rpx;
  padding: 40rpx;
  text-align: center;
}

.login-t {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
}

.login-d {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #9aa5a1;
}

.login-btn {
  margin-top: 36rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

/* ---- 卡片 ---- */
.card {
  background: #fff;
  border-radius: 20rpx;
  padding: 30rpx;
  margin-bottom: 24rpx;
}

.card-t {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  color: #22302c;
}

.card-d {
  display: block;
  margin-top: 8rpx;
  margin-bottom: 20rpx;
  font-size: 22rpx;
  color: #9aa5a1;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 0;
  border-bottom: 1rpx solid #f3f5f4;
}

.row:last-child {
  border-bottom: none;
  padding-bottom: 4rpx;
}

.k {
  font-size: 28rpx;
  color: #5f6b66;
}

.v {
  font-size: 28rpx;
  color: #22302c;
  max-width: 420rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.v.small {
  font-size: 24rpx;
  color: #8a9490;
}

.v.link {
  color: #2aa88c;
}

/* ---- 绑定手机号 ---- */
.field {
  margin-bottom: 18rpx;
}

.input {
  width: 100%;
  height: 88rpx;
  background: #f2f4f3;
  border-radius: 16rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
}

.code-row {
  display: flex;
  gap: 16rpx;
  align-items: center;
}

.code-row .input {
  flex: 1;
}

.code-btn {
  flex: 0 0 auto;
  height: 88rpx;
  line-height: 88rpx;
  padding: 0 28rpx;
  font-size: 24rpx;
  border-radius: 16rpx;
  background: #e5f8f1;
  color: #2aa88c;
  font-weight: 600;
}

.code-btn::after {
  border: none;
}

.code-btn[disabled] {
  opacity: 0.6;
}

.dev {
  display: block;
  margin-bottom: 16rpx;
  font-size: 22rpx;
  color: #2aa88c;
}

.bind-btn {
  height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
}

/* ---- 菜单 ---- */
.menu {
  padding: 6rpx 30rpx;
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 30rpx 0;
  border-bottom: 1rpx solid #f3f5f4;
  font-size: 28rpx;
  color: #22302c;
}

.menu-item:last-child {
  border-bottom: none;
}

.arrow {
  color: #c3cbc7;
}

/* ---- 退出 ---- */
.logout {
  margin-top: 8rpx;
  height: 88rpx;
  line-height: 88rpx;
  background: #fff;
  color: #e05a4a;
  font-size: 28rpx;
  border-radius: 18rpx;
}

.logout::after {
  border: none;
}

.foot {
  margin-top: 44rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.tiny {
  font-size: 20rpx;
  color: #a3aca8;
}
</style>
