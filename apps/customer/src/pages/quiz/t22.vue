<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
<view class="hd"><text class="hd-back" @tap="go('T09')">‹</text><view class="hd-title">支付与安全说明</view><view class="hd-sub">1 分钟看懂</view></view>
<view class="card" style="text-align:center"><view style="font-size:72rpx">💳</view><view class="bold" style="font-size:28rpx;margin:12rpx 0">用微信支付，买断完整报告</view><view class="muted" style="line-height:1.7">作答与分数始终免费；想要永久保存的完整报告，可用每周免费额度解锁，或微信支付 ¥9.9 买断。</view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:20rpx">🧾 解锁方式</view>
<view class="rule-line"><text class="rl-dot">·</text><text><text class="b">免费额度</text>：每周 3 次，优先使用，不花钱。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text><text class="b">微信支付买断</text>：¥9.9 一次付费，永久保存、不限次数查看、含 PDF 报告。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text>同一份报告已解锁后不再重复扣费或扣额度。</text></view></view>
<view class="card"><view class="bold" style="font-size:26rpx;margin-bottom:20rpx">🔐 支付安全</view>
<view class="rule-line"><text class="rl-dot">·</text><text>支付由<text class="b">微信支付官方收银台</text>完成，平台不接触你的支付密码与银行卡信息。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text>下单与支付结果经服务端验签，支付成功后自动解锁，<text class="b">不会重复扣款</text>。</text></view>
<view class="rule-line"><text class="rl-dot">·</text><text>支付遇问题可在「我的-订单」查看，或联系客服处理退款。</text></view></view>
<view class="card" style="background:var(--alert-soft)"><view class="bold" style="font-size:24rpx;color:var(--alert);margin-bottom:12rpx">⚠️ 重要边界</view><view class="tiny" style="line-height:1.7;color:var(--ink2)">如果测评触及自伤、轻生等风险信号，系统会<text class="b">立即中断测试</text>，直接提供危机求助资源——这种情况<text class="b">不设付费墙、不消耗额度</text>，安全永远优先于商业化。</view></view>
<view class="btn btn-primary" @tap="go('T09')">我知道了，去解锁报告</view>
<view class="disclaimer">专业测评结果不能替代临床诊断 · 虚拟内容一经解锁不支持无理由退款</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { go } from '@/utils/quiz-nav'
const sel = ref(-1)
function pick(i: number) { sel.value = i }
function pickImg(i: number) { sel.value = i }
</script>
