<template>
  <view class="proto-page ai-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>

    <view class="ai-hd">
      <text class="hd-back" @tap="onBack">‹</text>
      <view class="ai-hd-main">
        <image class="head-logo" :src="BRAND_LOGO" mode="aspectFit" />
        <view class="ai-hd-tx">
          <view class="hd-title">AI 倾听 <text class="ai-online">在线</text></view>
          <view class="hd-sub">心理与情感陪伴 · 不评判，慢慢说</view>
        </view>
      </view>
      <view class="ai-clear" @tap="onClear">清空</view>
    </view>

    <view class="ai-disclaimer">🤍 {{ disclaimer }}</view>

    <scroll-view class="ai-scroll" scroll-y :scroll-into-view="scrollTarget">
      <view v-if="!messages.length" class="ai-welcome">
        <view class="aw-emoji">🌿</view>
        <view class="aw-t1">嗨，我在这里听你说</view>
        <view class="aw-t2">可以聊情绪、关系、压力，也可以只是想找个人说说话。</view>
        <view class="aw-t3">我不会做诊断，也不会替代咨询师；如果有紧急危险，请马上联系身边可信的人或拨打 12356。</view>
      </view>

      <view
        v-for="(m, i) in messages"
        :key="i"
        :id="'ai-msg-' + i"
        class="ai-msg"
        :class="m.role"
      >
        <view class="ai-avatar">{{ m.role === 'user' ? '🙂' : '🌿' }}</view>
        <view class="ai-bubble">{{ m.content }}</view>
      </view>

      <view v-if="sending" class="ai-msg assistant">
        <view class="ai-avatar">🌿</view>
        <view class="ai-bubble ai-typing">正在认真听…</view>
      </view>

      <view v-if="handoff" class="ai-handoff">
        <view class="ah-ic">🤝</view>
        <view class="ah-body">
          <view class="ah-title">{{ handoff.title }}</view>
          <view class="ah-note">{{ handoff.note }}</view>
          <view class="ah-btn" @tap="onCounselor">{{ handoff.actionLabel }} →</view>
        </view>
      </view>

      <view id="ai-bottom"></view>
    </scroll-view>

    <scroll-view class="ai-quick" scroll-x>
      <view v-for="q in quicks" :key="q" class="ai-quick-item" @tap="onQuick(q)">{{ q }}</view>
    </scroll-view>

    <view class="ai-inputbar">
      <input
        v-model="draft"
        class="ai-input"
        :disabled="sending"
        placeholder="说说你现在的心情…"
        confirm-type="send"
        @confirm="onInputConfirm"
      />
      <view class="ai-send" :class="{ disabled: !draft.trim() || sending }" @tap="onSend">发送</view>
    </view>

  </view>
</template>

<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { aiApi, type AiChatMessage, type AiHandoff } from '@/api/ai';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { go, goCounselorList } from '@/utils/quiz-nav';
import { BRAND_LOGO } from '@/utils/brand-logo';

interface ChatMessage extends AiChatMessage {
  blocked?: boolean;
}

/** AI 倾听入口已在全站隐藏；页面与后端能力保留，仅拦截旧缓存/深链直接进入 */
const AI_LISTEN_VISIBLE = false;
onLoad(() => {
  if (!AI_LISTEN_VISIBLE) uni.reLaunch({ url: '/pages/quiz/t01' });
});

const disclaimer = 'AI 倾听仅提供心理与情感支持，不做诊断、不开药、不替代专业咨询。遇到紧急情况请及时求助。';
const quicks = ['最近总是有点焦虑', '和伴侣沟通很累', '睡不着，脑子停不下来', '想梳理一下情绪'];

const messages = ref<ChatMessage[]>([]);
const draft = ref('');
const sending = ref(false);
const sessionId = ref('');
const handoff = ref<AiHandoff | null>(null);
const scrollTarget = ref('');

function scrollToBottom(): void {
  nextTick(() => {
    scrollTarget.value = '';
    nextTick(() => {
      scrollTarget.value = 'ai-bottom';
    });
  });
}

/** AI 倾听已不是底部 Tab，进入后给明确的返回入口 */
function onBack(): void {
  uni.navigateBack({ fail: () => go('T11') });
}

function onClear(): void {
  messages.value = [];
  draft.value = '';
  sessionId.value = '';
  handoff.value = null;
  scrollToBottom();
}

function onQuick(text: string): void {
  void send(text);
}

function onInputConfirm(): void {
  void send();
}

function onCounselor(): void {
  goCounselorList();
}

async function send(preset?: string): Promise<void> {
  const content = (preset ?? draft.value).trim();
  if (!content || sending.value) return;

  draft.value = '';
  messages.value.push({ role: 'user', content });
  handoff.value = null;
  scrollToBottom();
  sending.value = true;

  try {
    await ensureQuizLogin();
    const history = messages.value.slice(-9, -1).map((m) => ({ role: m.role, content: m.content }));
    const res = await aiApi.chat({
      sessionId: sessionId.value || undefined,
      message: content,
      history,
    });
    sessionId.value = res.sessionId;
    messages.value.push({ role: 'assistant', content: res.reply, blocked: res.blocked });
    handoff.value = res.handoff;
  } catch (error) {
    console.error('[t32] ai chat failed', error);
    messages.value.push({
      role: 'assistant',
      content: '刚才连接有点不稳定，请再试一次。如果很着急，也可以从「我的」页找咨询师。',
    });
  } finally {
    sending.value = false;
    scrollToBottom();
  }
}
</script>
