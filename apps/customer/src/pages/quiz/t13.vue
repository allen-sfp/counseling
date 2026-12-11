<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><view class="hd-back" @tap="onBack">‹</view><view class="hd-title">咨询师详情</view></view>
        <view class="card" style="text-align:center"><image v-if="counselorAvatar(counselor?.counselorId, counselor?.avatarUrl)" class="avatar avatar-img" style="margin:0 auto 16rpx;width:128rpx;height:128rpx" :src="counselorAvatar(counselor?.counselorId, counselor?.avatarUrl)" mode="aspectFill"/><view v-else class="avatar" style="margin:0 auto 16rpx;width:128rpx;height:128rpx;font-size:60rpx">👩‍⚕️</view><view class="bold" style="font-size:30rpx">{{ counselor?.realName || '心理咨询师' }}</view><view class="c-title">{{ counselor?.title || '心理咨询师' }} · {{ counselor?.years || 0 }}年经验</view><view class="tiny" style="margin-top:16rpx;line-height:1.7">{{ counselor?.intro || '专注情绪与成长议题，善于倾听与陪伴。' }}</view></view>
        <view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:16rpx">服务方向</view>
          <view class="tiny" style="margin-bottom:16rpx">{{ canBook ? '已默认选中第一项，点其他卡片可切换' : '以下为咨询师专注的服务方向，供你了解' }}</view>
          <view class="opt" v-for="(s, i) in services" :key="s.offeringId" @tap="onPick(s)" :class="canBook && selectedOffering?.offeringId === s.offeringId ? 'sel' : ''">
            <text class="k">{{ i+1 }}</text>{{ s.title }} · {{ s.durationMin }}分钟<text v-if="canPay"> · ¥{{ (s.priceCent/100).toFixed(0) }}</text>
          </view>
          <view v-if="!services.length" class="tiny" style="margin-top:16rpx">该咨询师暂未上架服务方向</view>
        </view>
        <view v-if="canBook && selectedOffering" class="tiny center" style="margin:0 0 16rpx">已选：{{ selectedOffering.title }}</view>
        <!-- 企业/个体户完整版：真实预约入口 -->
        <view v-if="canBook" class="btn btn-primary" @tap="onBook">
          {{ selectedOffering ? '立即预约 · ¥' + (selectedOffering.priceCent/100).toFixed(0) : '暂无可预约服务' }}
        </view>
        <!-- 个人主体瘦身版：保留咨询师展示，不引导预约/付费，给中性求助入口 -->
        <template v-else>
          <view class="info-box" style="text-align:left">
            当前版本仅提供咨询师信息展示，暂不开放在线预约与付费。如需专业支持，可拨打全国心理援助热线 12356，或先与 AI 倾听聊聊。
          </view>
          <!-- 咨询师对接二维码：总开关开启 + 该咨询师已授权且配置二维码时才下发 -->
          <view v-if="canContactQr && counselor?.contactQrUrl" class="card qr-card" style="text-align:center">
            <view class="bold" style="font-size:26rpx;margin-bottom:8rpx">扫码联系咨询师</view>
            <view class="tiny" style="margin-bottom:20rpx">长按识别二维码，添加工作微信进一步沟通</view>
            <image
              class="qr-img"
              :src="UNIFIED_CONTACT_QR"
              mode="widthFix"
              @tap="previewQr"
            />
            <view class="qr-notice">
              该二维码已经咨询师授权，平台仅作信息展示；后续沟通与服务由双方自行安排，平台不对站外沟通的内容与结果承担责任。
            </view>
            <view class="qr-crisis">如遇紧急情况，请立即拨打全国 24 小时心理援助热线 12356</view>
          </view>
        </template>
        <view v-if="canBook" class="disclaimer">咨询预约遵循平台服务协议与隐私政策</view>
        <view v-else class="disclaimer">信息展示仅供了解 · 不构成诊断或治疗建议</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { goWith, goCounselorList } from '@/utils/quiz-nav';
import { catalogApi, type CounselorCard, type Offering } from '@/api/business';
import { quizStore } from '@/utils/quiz-store';
import { canBook, canPay, canContactQr } from '@/utils/compliance';
import { counselorAvatar } from '@/utils/counselor-avatar';

const counselor = ref<CounselorCard | null>(null);
const services = ref<Offering[]>([]);
const selectedOffering = ref<Offering | null>(null);
const counselorId = ref('');
const booking = ref(false);
/** 统一展示的工作微信二维码；后端 contactQrUrl 仍作为展示门槛（授权+开关），不再逐咨询师取图 */
const UNIFIED_CONTACT_QR = '/static/contact-qr.png';

/** 真正的「返回上一页」：原先 go('T12') 会重新压一个列表页，视觉上像没反应 */
function onBack(): void {
  uni.navigateBack({ delta: 1, fail: () => goCounselorList() });
}
function onPick(s: Offering): void {
  selectedOffering.value = s;
}
/** 点击二维码放大预览，方便用户识别/保存 */
function previewQr(): void {
  // 与页面展示保持一致：统一预览同一张二维码
  uni.previewImage({ current: UNIFIED_CONTACT_QR, urls: [UNIFIED_CONTACT_QR] });
}
function onBook(): void {
  if (booking.value) return;
  const s = selectedOffering.value;
  if (!s) {
    uni.showToast({ title: '该咨询师暂未上架可预约服务', icon: 'none', duration: 2000 });
    return;
  }
  booking.value = true;
  goWith('T14', {
    counselorId: counselorId.value,
    offeringId: s.offeringId,
    price: String(s.priceCent),
    title: s.title,
    counselorName: counselor.value?.realName || '咨询师',
  });
  // 页面可能已销毁；兜底解锁防止本页复用时按钮失效
  setTimeout(() => { booking.value = false; }, 800);
}

async function load(): Promise<void> {
  try {
    const list = await catalogApi.counselors();
    counselor.value = list.find((c) => c.counselorId === counselorId.value) ?? list[0] ?? null;
    counselorId.value = counselor.value?.counselorId ?? '';
    if (counselorId.value) {
      const res = await catalogApi.services({ counselorId: counselorId.value });
      services.value = res.items ?? [];
      // 默认选中第一项：避免「立即预约」点了只弹一句轻提示，看起来像没反应
      selectedOffering.value = services.value[0] ?? null;
    }
  } catch (e) {
    console.error('[t13]', e);
  }
}

// 从 URL query 取 counselorId（原先只读 quizStore，跨入口进入会串到别的 id）
onLoad((options) => {
  counselorId.value = options?.counselorId || quizStore.state.current?.quizId || '';
  void load();
});
</script>

<style scoped>
.avatar-img { display: block; overflow: hidden; background: linear-gradient(135deg,#F8EDE3,#EAF2EE); }
</style>
