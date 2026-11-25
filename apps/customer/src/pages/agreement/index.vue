<template>
  <view class="page">
    <view class="head">
      <text class="head-t">{{ title }}</text>
      <text class="head-d">更新日期：2026 年 11 月</text>
    </view>

    <view v-for="(section, index) in sections" :key="index" class="section">
      <text class="section-t">{{ section.title }}</text>
      <text v-for="(line, i) in section.lines" :key="i" class="section-p">{{ line }}</text>
    </view>

    <view class="foot">
      <text class="tiny">如对协议内容有疑问，可通过「我的 - 联系我们」与平台客服沟通。</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';

const AGREE_TITLE = '用户服务协议';
const PRIVACY_TITLE = '隐私政策';
const MALL_TITLE = '好物购买须知';

const type = ref<'user' | 'privacy' | 'mall'>('user');

interface Section {
  title: string;
  lines: string[];
}

const USER_SECTIONS: Section[] = [
  {
    title: '一、服务内容',
    lines: [
      '拾光心理为来访者提供心理咨询预约、心理测评、学习内容与好物推荐等服务。平台咨询师均需通过资质审核，咨询过程遵循保密与伦理规范。',
      '心理咨询不替代精神科诊断与治疗。如你正经历强烈痛苦或有伤害自己的想法，请立即拨打全国心理援助热线 12356，或拨打 110 / 120。',
    ],
  },
  {
    title: '二、账号与安全',
    lines: [
      '你需使用真实有效的信息完成注册与手机号绑定，并妥善保管账号。账号仅限本人使用，不得出借、转让或用于违法用途。',
      '如发现账号异常，请及时联系平台客服处理。',
    ],
  },
  {
    title: '三、预约与退订',
    lines: [
      '预约成功后请按约定时间参与咨询；如需取消或改期，请尽量提前 24 小时操作，以便咨询师安排时间。',
      '订单支持在约定规则内申请退款，退款进度可在「我的订单」中查看。',
    ],
  },
  {
    title: '四、内容与知识产权',
    lines: [
      '平台内的测评量表、课程内容与图文资料仅用于个人学习与自我了解，未经授权不得复制、传播或用于商业用途。',
    ],
  },
  {
    title: '五、风险提示',
    lines: [
      '心理测评结果仅供自我参考，不作为医疗诊断依据。咨询效果因人而异，请与咨询师保持充分沟通。',
    ],
  },
];

const PRIVACY_SECTIONS: Section[] = [
  {
    title: '一、我们收集的信息',
    lines: [
      '为提供服务，我们会收集你的微信标识、昵称、手机号（绑定后）、咨询与测评记录、订单信息及必要的设备信息。',
      '聊天内容与测评报告仅你与对应咨询师可见，平台仅在保障安全与处理纠纷的必要范围内按制度调阅并留痕。',
    ],
  },
  {
    title: '二、信息的使用',
    lines: [
      '我们使用上述信息完成身份识别、预约与订单履约、消息通知、服务改进与安全风控，不会将你的个人信息用于与服务无关的用途。',
    ],
  },
  {
    title: '三、信息的存储与保护',
    lines: [
      '你的信息存储于境内服务器，采用加密传输与访问控制等措施保护。达到法定或约定保存期限后，我们将删除或匿名化处理。',
    ],
  },
  {
    title: '四、信息共享',
    lines: [
      '除法律法规要求或取得你的明确同意外，我们不会向第三方共享你的个人信息。支付环节由持牌支付机构完成，平台不存储你的支付密码。',
    ],
  },
  {
    title: '五、你的权利',
    lines: [
      '你可以查询、更正个人资料，或通过「我的 - 联系我们」申请注销账号与删除个人信息。',
    ],
  },
];

const MALL_SECTIONS: Section[] = [
  {
    title: '一、商品说明',
    lines: [
      '好物推荐中的商品由平台精选合作方提供，图片与描述仅供参考，请以实物为准。',
    ],
  },
  {
    title: '二、下单与支付',
    lines: [
      '下单后请在订单有效期内完成支付，超时订单将自动关闭。支付成功后可在「我的订单」查看订单状态。',
    ],
  },
  {
    title: '三、发货与售后',
    lines: [
      '实物商品将在支付后按约定时间发货；如遇质量问题，可在订单详情中申请退款或联系客服处理。',
    ],
  },
];

const title = computed(() => {
  if (type.value === 'privacy') return PRIVACY_TITLE;
  if (type.value === 'mall') return MALL_TITLE;
  return AGREE_TITLE;
});

const sections = computed(() => {
  if (type.value === 'privacy') return PRIVACY_SECTIONS;
  if (type.value === 'mall') return MALL_SECTIONS;
  return USER_SECTIONS;
});

onLoad((options) => {
  const value = options?.type as string;
  if (value === 'privacy' || value === 'mall') type.value = value;
  uni.setNavigationBarTitle({ title: title.value });
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 40rpx 36rpx 80rpx;
  background: #fff;
}

.head {
  padding-bottom: 24rpx;
  border-bottom: 1rpx solid #eef1f0;
}

.head-t {
  display: block;
  font-size: 40rpx;
  font-weight: 700;
  color: #1d2b27;
}

.head-d {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #a3aca8;
}

.section {
  margin-top: 36rpx;
}

.section-t {
  display: block;
  margin-bottom: 14rpx;
  font-size: 30rpx;
  font-weight: 700;
  color: #22302c;
}

.section-p {
  display: block;
  margin-bottom: 14rpx;
  font-size: 26rpx;
  color: #5f6b66;
  line-height: 1.85;
}

.foot {
  margin-top: 44rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid #eef1f0;
}

.tiny {
  font-size: 22rpx;
  color: #a3aca8;
  line-height: 1.8;
}
</style>
