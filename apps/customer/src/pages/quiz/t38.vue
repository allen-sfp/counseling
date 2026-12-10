<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd">
          <view class="hd-back" @tap="onBack">‹</view>
          <view class="hd-title">趣味图鉴</view>
        </view>

        <!-- 顶部主视觉 -->
        <view class="hero">
          <view class="hero-deco">🎈</view>
          <view class="hero-t">三分钟，认识另一个自己</view>
          <view class="hero-s">轻松有趣的自我探索，测完解锁专属动物图鉴与勋章</view>
          <view class="hero-tag">趣味参考 · 非心理诊断</view>
        </view>

        <!-- 六套测评直达（v1.1 新增星座/智商/游戏） -->
        <view class="sec-title"><text class="bar"></text>经典图鉴</view>
        <view class="quiz-card" v-for="q in classicQuizzes" :key="q.quizId" @tap="onQuiz(q)">
          <view class="qc-cover" :style="{ background: q.grad }">
            <view class="qc-emoji">{{ q.emoji }}</view>
            <view class="qc-count">{{ q.questionCount }}题 · 约{{ q.minutes }}分钟</view>
          </view>
          <view class="qc-body">
            <view class="qc-name">{{ q.name }}</view>
            <view class="qc-desc">{{ q.desc }}</view>
            <view class="qc-foot">
              <text class="qc-badge" v-for="t in q.tags" :key="t">{{ t }}</text>
              <text class="qc-go">开始测 ›</text>
            </view>
          </view>
        </view>

        <view class="sec-title sec-new"><text class="bar"></text>新上架 <text class="sec-new-tag">NEW</text></view>
        <view class="quiz-card" v-for="q in newQuizzes" :key="q.quizId" @tap="onQuiz(q)">
          <view class="qc-cover" :style="{ background: q.grad }">
            <view class="qc-emoji">{{ q.emoji }}</view>
            <view class="qc-count">{{ q.questionCount }}题 · 约{{ q.minutes }}分钟</view>
          </view>
          <view class="qc-body">
            <view class="qc-name">{{ q.name }}</view>
            <view class="qc-desc">{{ q.desc }}</view>
            <view class="qc-foot">
              <text class="qc-badge" v-for="t in q.tags" :key="t">{{ t }}</text>
              <text class="qc-go">开始测 ›</text>
            </view>
          </view>
        </view>

        <!-- 图鉴勋章入口 -->
        <view class="badge-entry" @tap="go('T37')">
          <view class="be-ic">🏅</view>
          <view class="be-body">
            <view class="be-title">我的图鉴 · 勋章墙</view>
            <view class="be-desc">每一次参与都是一枚小脚印，不做排名不分高低</view>
          </view>
          <view class="be-go">看看 ›</view>
        </view>

        <view class="info-box">以上为趣味自我探索工具，结果仅供参考，不构成心理诊断或治疗建议。</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { go, goWith, goHome } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import type { QuizItem } from '@/api/quiz';

// 六套测评静态清单：与服务端种子对齐（经典3套 + v1.1 新增星座/智商/游戏3套）。
// 用静态清单而非接口，保证任何环境下入口都可见；点进去答题仍走后端真实题目。
interface FunQuizCard {
  quizId: string;
  name: string;
  desc: string;
  emoji: string;
  grad: string;
  questionCount: number;
  minutes: number;
  tags: string[];
}

const classicQuizzes: FunQuizCard[] = [
  {
    quizId: 'exam_constitution',
    name: '考前体质图鉴',
    desc: '3分钟测出你的备考体质，看看你和谁最搭',
    emoji: '🐢',
    grad: 'linear-gradient(135deg,#9BCFB8,#5E9E86)',
    questionCount: 6,
    minutes: 3,
    tags: ['趣味', '预测型'],
  },
  {
    quizId: 'workplace_animal',
    name: '职场内耗动物图鉴',
    desc: '你在职场是哪种动物？3分钟看清你的内耗模式',
    emoji: '🦁',
    grad: 'linear-gradient(135deg,#F0B27A,#D98657)',
    questionCount: 6,
    minutes: 3,
    tags: ['趣味', '职场'],
  },
  {
    quizId: 'exam_state_dim',
    name: '备考状态自评',
    desc: '5维雷达，和好友一起看看你眼中的自己',
    emoji: '📊',
    grad: 'linear-gradient(135deg,#A9B8E8,#6E7FC0)',
    questionCount: 15,
    minutes: 4,
    tags: ['维度自评', '换位思考'],
  },
];

// v1.1 新增三套：星座气质 / 智商偏好 / 游戏人格（questionCount 为计分题数，第6题多选不计分）
const newQuizzes: FunQuizCard[] = [
  {
    quizId: 'constellation_vibe',
    name: '星座气质解码',
    desc: '不看你生日，只看你做事的方式——你是四象里的哪一种气质？',
    emoji: '🌟',
    grad: 'linear-gradient(135deg,#F4C98C,#E0935B)',
    questionCount: 5,
    minutes: 2,
    tags: ['星座', '气质'],
  },
  {
    quizId: 'iq_style',
    name: '智商偏好图谱',
    desc: '不是测你多聪明，而是看你习惯用哪种方式解决问题。',
    emoji: '🧠',
    grad: 'linear-gradient(135deg,#9DC8E8,#5E86B8)',
    questionCount: 5,
    minutes: 2,
    tags: ['思维', '偏好'],
  },
  {
    quizId: 'game_persona',
    name: '游戏人格鉴定',
    desc: '你玩游戏的方式，暴露了你现实中的动机偏好。',
    emoji: '🎮',
    grad: 'linear-gradient(135deg,#C9B8E8,#8E6EC0)',
    questionCount: 5,
    minutes: 2,
    tags: ['游戏', '人格'],
  },
];

function onBack() {
  // 从首页入口进入时用 reLaunch 回首页，避免返回到已结束的流程页
  const pages = getCurrentPages();
  if (pages.length > 1) uni.navigateBack();
  else goHome();
}

function onQuiz(q: FunQuizCard) {
  const item: QuizItem = {
    quizId: q.quizId,
    name: q.name,
    kind: 'fun_text',
    questionCount: q.questionCount,
    estimatedMinutes: q.minutes,
    description: q.desc,
  };
  quizStore.setCurrent(item);
  goWith('T03', { quizId: q.quizId });
}
</script>

<style scoped>
.hd {display:flex;align-items:center;gap:16rpx;padding:8rpx 0 20rpx}
.hd-back {width:56rpx;height:56rpx;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:44rpx;color:var(--brand);box-shadow:0 4rpx 16rpx rgba(0,0,0,.05)}
.hd-title {font-size:32rpx;font-weight:800;color:#3B2A20}

.hero {position:relative;overflow:hidden;background:linear-gradient(135deg,#F6D8B8,#E5A878);border-radius:28rpx;padding:36rpx 30rpx 30rpx;margin-bottom:28rpx}
.hero-deco {position:absolute;right:24rpx;top:18rpx;font-size:96rpx;opacity:.35}
.hero-t {position:relative;font-size:34rpx;font-weight:800;color:#5A3418}
.hero-s {position:relative;font-size:23rpx;color:#7A5234;line-height:1.6;margin-top:12rpx;max-width:80%}
.hero-tag {position:relative;display:inline-block;font-size:19rpx;color:#8A5A34;background:rgba(255,255,255,.6);border-radius:20rpx;padding:5rpx 16rpx;margin-top:18rpx}

.sec-title {display:flex;align-items:center;gap:12rpx;font-size:28rpx;font-weight:800;color:#3B2A20;margin:8rpx 0 20rpx}
.sec-title .bar {width:8rpx;height:28rpx;border-radius:4rpx;background:var(--brand)}
.sec-new {margin-top:36rpx}
.sec-new-tag {font-size:18rpx;font-weight:700;color:#fff;background:#E0794B;border-radius:12rpx;padding:3rpx 12rpx;letter-spacing:1rpx}

.quiz-card {display:flex;gap:20rpx;background:#fff;border-radius:24rpx;padding:18rpx;margin-bottom:20rpx;box-shadow:0 6rpx 24rpx rgba(93,62,40,.06)}
.qc-cover {position:relative;flex:0 0 150rpx;height:150rpx;border-radius:18rpx;display:flex;align-items:center;justify-content:center}
.qc-emoji {font-size:76rpx}
.qc-count {position:absolute;left:0;right:0;bottom:8rpx;text-align:center;font-size:18rpx;color:#fff;text-shadow:0 1rpx 4rpx rgba(0,0,0,.35)}
.qc-body {flex:1;min-width:0;display:flex;flex-direction:column}
.qc-name {font-size:27rpx;font-weight:800;color:#3B2A20}
.qc-desc {font-size:21rpx;color:#8A7666;line-height:1.5;margin-top:8rpx;flex:1}
.qc-foot {display:flex;align-items:center;gap:10rpx;margin-top:10rpx}
.qc-badge {font-size:18rpx;color:#9A6B45;background:#FBF0E6;border-radius:16rpx;padding:3rpx 12rpx}
.qc-go {margin-left:auto;font-size:21rpx;color:var(--brand);font-weight:700;white-space:nowrap}

.badge-entry {display:flex;align-items:center;gap:18rpx;background:#EAF2EE;border:2rpx solid #CFE3D8;border-radius:24rpx;padding:22rpx;margin:8rpx 0 24rpx}
.be-ic {width:72rpx;height:72rpx;border-radius:20rpx;background:#fff;display:flex;align-items:center;justify-content:center;font-size:40rpx;flex:0 0 72rpx}
.be-body {flex:1;min-width:0}
.be-title {font-size:26rpx;font-weight:800;color:#2F6B52}
.be-desc {font-size:20rpx;color:#5A6B61;line-height:1.5;margin-top:6rpx}
.be-go {font-size:21rpx;color:#2F6B52;font-weight:600;white-space:nowrap}

.info-box {font-size:19rpx;color:#9A8B7A;line-height:1.6;background:#FAF6F1;border-radius:16rpx;padding:18rpx 20rpx}
</style>
