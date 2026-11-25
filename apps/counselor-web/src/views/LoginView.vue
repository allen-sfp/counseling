<template>
  <div class="login-page">
    <section class="brand-panel">
      <div class="brand-head">
        <div class="brand-mark">拾</div>
        <div>
          <div class="brand-title">拾光心理</div>
          <div class="brand-sub">SeekSoul · Counselor Studio</div>
        </div>
      </div>

      <h1>把每一次咨询<br />都变成可沉淀的专业成长</h1>
      <p class="intro">
        工作台为入驻咨询师提供排班日程、个案记录、来访沟通与结算管理。
        数据加密存储、操作全程留痕，专注于咨询本身。
      </p>

      <ul class="points">
        <li>来访与预约一目了然，日程冲突自动提醒</li>
        <li>个案记录结构化管理，支持受训督导复盘</li>
        <li>结算透明，按次结清与提现全程可追溯</li>
      </ul>
    </section>

    <section class="form-panel">
      <el-card class="login-card" shadow="never">
        <h2>咨询师登录</h2>
        <p class="hint">使用入驻手机号接收验证码登录</p>

        <el-form :model="form" label-position="top" @submit.prevent="handleLogin">
          <el-form-item label="手机号">
            <el-input
              v-model="form.phone"
              maxlength="11"
              placeholder="请输入 11 位手机号"
              clearable
              size="large"
              @keyup.enter="handleLogin"
            />
          </el-form-item>

          <el-form-item label="验证码">
            <div class="code-row">
              <el-input
                v-model="form.code"
                maxlength="6"
                placeholder="6 位验证码"
                size="large"
                @keyup.enter="handleLogin"
              />
              <el-button
                class="code-btn"
                size="large"
                :disabled="countdown > 0 || sending"
                :loading="sending"
                @click="handleSendCode"
              >
                {{ countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
              </el-button>
            </div>
          </el-form-item>

          <el-alert
            v-if="devCode"
            class="dev-alert"
            type="success"
            :closable="false"
            :title="`开发环境验证码：${devCode}`"
          />

          <el-button
            class="submit"
            type="primary"
            size="large"
            :loading="auth.loading"
            @click="handleLogin"
          >
            登录工作台
          </el-button>
        </el-form>

        <p class="foot">
          演示账号：13900000000（种子咨询师）· 管理员请使用运营后台
        </p>
      </el-card>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { onBeforeUnmount, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const form = reactive({ phone: '', code: '' });
const sending = ref(false);
const countdown = ref(0);
const devCode = ref('');
let timer: ReturnType<typeof setInterval> | null = null;

if (route.query.reason === 'identity') {
  ElMessage.warning('该账号不具备咨询师身份，请联系运营开通入驻');
}

function validPhone(phone: string): boolean {
  return /^1\d{10}$/.test(phone);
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

async function handleSendCode() {
  if (!validPhone(form.phone)) {
    ElMessage.warning('请输入正确的手机号');
    return;
  }
  sending.value = true;
  try {
    const result = await auth.sendSmsCode(form.phone);
    devCode.value = result.devCode ?? '';
    startCountdown(60);
    ElMessage.success('验证码已发送');
  } catch {
    // 频控等错误已由 request 层统一提示
  } finally {
    sending.value = false;
  }
}

async function handleLogin() {
  if (!validPhone(form.phone)) {
    ElMessage.warning('请输入正确的手机号');
    return;
  }
  if (!/^\d{6}$/.test(form.code)) {
    ElMessage.warning('请输入 6 位验证码');
    return;
  }

  try {
    await auth.login(form.phone, form.code);
    if (!auth.hasCounselorIdentity) {
      await auth.logout();
      ElMessage.error('该账号不是咨询师账号，请前往对应系统登录');
      return;
    }
    ElMessage.success('登录成功');
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/';
    await router.replace(redirect);
  } catch {
    // 登录错误（锁定/验证码错误）已统一提示
  }
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  background: var(--bg);
}

.brand-panel {
  flex: 1.1;
  padding: 56px 64px;
  background:
    radial-gradient(circle at 80% 20%, rgba(228, 180, 106, 0.25), transparent 45%),
    linear-gradient(150deg, #3a3531 0%, #4f463e 55%, #6b5544 100%);
  color: #f8ede3;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 22px;
}

.brand-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 1px;
}

.brand-sub {
  font-size: 11px;
  color: rgba(248, 237, 227, 0.6);
  letter-spacing: 1.5px;
}

h1 {
  font-size: 34px;
  line-height: 1.35;
  margin: 18px 0 0;
  font-weight: 700;
}

.intro {
  max-width: 460px;
  font-size: 14px;
  line-height: 1.8;
  color: rgba(248, 237, 227, 0.78);
}

.points {
  margin: 8px 0 0;
  padding-left: 18px;
  display: grid;
  gap: 10px;
  font-size: 13px;
  color: rgba(248, 237, 227, 0.85);
}

.form-panel {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.login-card {
  width: 400px;
  border-radius: var(--radius);
  border: 1px solid var(--line);
  box-shadow: var(--shadow);
}

.login-card h2 {
  margin: 0;
  font-size: 22px;
}

.hint {
  margin: 6px 0 22px;
  color: var(--ink3);
  font-size: 12px;
}

.code-row {
  display: flex;
  gap: 10px;
  width: 100%;
}

.code-btn {
  flex: 0 0 auto;
  min-width: 112px;
}

.dev-alert {
  margin-bottom: 16px;
}

.submit {
  width: 100%;
  margin-top: 4px;
}

.foot {
  margin: 18px 0 0;
  font-size: 11px;
  color: var(--ink3);
  line-height: 1.7;
}

@media (max-width: 960px) {
  .brand-panel {
    display: none;
  }
}
</style>
