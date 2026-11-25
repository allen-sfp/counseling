import { DataSource } from 'typeorm';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { BizCounselor } from '../entities/business-counselor.entities';
import { BizContent, BizLearningClass } from '../entities/business-content.entities';
import { BizServiceOffering } from '../entities/business-order.entities';

interface DemoSeedOptions {
  /** 演示咨询师用户（z 端登录账号） */
  counselorUserId: string;
  /** 演示租户（咨询室） */
  tenantId: string;
  /** 平台管理员用户，作为审核人留痕 */
  adminUserId: string;
}

/** 与 sys_user_identity.counselor_id 保持一致的演示咨询师业务 ID */
export const DEMO_COUNSELOR_ID = 'c_demo';

const DEMO_CLASS_TITLE = '情绪自我照顾入门课';

/**
 * 演示数据（仅用于本地联调环境）：
 * - 已生效并上架的咨询师档案（C 端首页、预约、IM 均依赖）
 * - 已审核通过的单项咨询服务（预约下单时取价）
 * - 已发布的班级与内容（学习中心链路）
 * 幂等：按业务唯一键跳过已存在记录。
 */
export async function seedDemoData(dataSource: DataSource, options: DemoSeedOptions): Promise<void> {
  const counselors = dataSource.getRepository(BizCounselor);
  const offerings = dataSource.getRepository(BizServiceOffering);
  const classes = dataSource.getRepository(BizLearningClass);
  const contents = dataSource.getRepository(BizContent);

  const now = new Date();

  // 1. 咨询师档案：状态 active + 已上架，审核信息留痕
  let counselor = await counselors.findOne({ where: { userId: options.counselorUserId } });
  if (!counselor) {
    counselor = await counselors.save(
      counselors.create({
        counselorId: DEMO_COUNSELOR_ID,
        userId: options.counselorUserId,
        tenantId: options.tenantId,
        realName: '演示咨询师',
        gender: null,
        avatarUrl: null,
        phoneMasked: '139****0000',
        title: '国家二级心理咨询师',
        intro:
          '从业 8 年，累计个案时长 3000+ 小时。擅长以认知行为疗法陪伴来访者梳理焦虑、职场压力与亲密关系议题，相信每个人都具备自我修复的力量。',
        years: 8,
        style: '认知行为疗法（CBT）',
        tags: ['情绪压力', '婚姻情感'],
        certType: '国家二级心理咨询师',
        credentialNo: 'DEMO-2026-0001',
        credentialExpireAt: new Date(now.getTime() + 365 * 24 * 3_600_000),
        status: 'active',
        reviewRemark: '演示数据自动审核通过',
        reviewedBy: options.adminUserId,
        reviewedAt: now,
        submittedAt: now,
        activeAt: now,
        rating: 490,
        orderCount: 128,
        isListed: true,
      }),
    );
  }
  if (counselor.status !== 'active' || !counselor.isListed) {
    // 已存在但状态不可用（例如被演示操作停用）：恢复为可展示，保证联调可用
    counselor.status = 'active';
    counselor.isListed = true;
    counselor.activeAt = counselor.activeAt ?? now;
    await counselors.save(counselor);
  }
  if (!(counselor.tags ?? []).includes('情绪压力')) {
    // 首页分类 tab（C4）需要标签命中分类
    counselor.tags = ['情绪压力', '婚姻情感'];
    await counselors.save(counselor);
  }

  // 2. 上架服务：预约下单取最热 single 服务价格（P2）
  const offeringTitle = '个体心理咨询（单次 50 分钟）';
  const existsOffering = await offerings.findOne({
    where: { counselorId: counselor.counselorId, title: offeringTitle },
  });
  if (!existsOffering) {
    await offerings.save(
      offerings.create({
        offeringId: generateId(IdPrefix.offering),
        tenantId: options.tenantId,
        counselorId: counselor.counselorId,
        title: offeringTitle,
        type: 'single',
        durationMin: 50,
        priceCent: 39900,
        originalPriceCent: 49900,
        description: '聚焦一个议题的深度访谈，支持视频 / 语音 / 文字，含首次评估与咨询后小结。',
        coverUrl: null,
        tags: ['单次咨询', '视频/语音'],
        status: 'approved',
        reviewRemark: '演示数据自动审核通过',
        reviewedBy: options.adminUserId,
        reviewedAt: now,
        salesCount: 0,
      }),
    );
  }

  // 2.2 首页卡片流演示咨询师（C4）：覆盖情绪 / 亲子 / 婚姻 / 睡眠四类标签
  const extraCounselors: {
    counselorId: string;
    userId: string;
    realName: string;
    title: string;
    intro: string;
    years: number;
    style: string;
    tags: string[];
    rating: number;
    orderCount: number;
    offering: { title: string; priceCent: number; originalPriceCent: number };
  }[] = [
    {
      counselorId: 'c_meixing',
      userId: 'u_demo_meixing',
      realName: '美星心理',
      title: '国家二级心理咨询师',
      intro: '每一颗心都值得被治愈。擅长情绪压力与亲子沟通，陪你把紧绷慢慢放下。',
      years: 10,
      style: '认知行为疗法（CBT）',
      tags: ['情绪压力', '亲子教育'],
      rating: 500,
      orderCount: 623,
      offering: { title: '情绪梳理单次咨询（50 分钟）', priceCent: 990, originalPriceCent: 1990 },
    },
    {
      counselorId: 'c_diting',
      userId: 'u_demo_diting',
      realName: '谛听',
      title: '婚姻家庭咨询师',
      intro: '允许一切如其所是，接受一切事与愿违。擅长婚姻情感与家庭关系修复。',
      years: 12,
      style: '系统式家庭治疗',
      tags: ['婚姻情感', '亲子教育'],
      rating: 500,
      orderCount: 1088,
      offering: { title: '婚姻情感单次咨询（50 分钟）', priceCent: 1990, originalPriceCent: 2990 },
    },
    {
      counselorId: 'c_anxin',
      userId: 'u_demo_anxin',
      realName: '安心',
      title: '国家三级心理咨询师',
      intro: '把夜晚还给你，陪你慢慢安睡。擅长睡眠改善与情绪压力调节。',
      years: 6,
      style: '正念与接纳承诺疗法（ACT）',
      tags: ['睡眠改善', '情绪压力'],
      rating: 490,
      orderCount: 356,
      offering: { title: '睡眠改善单次咨询（50 分钟）', priceCent: 1290, originalPriceCent: 1990 },
    },
  ];

  for (const item of extraCounselors) {
    let extra = await counselors.findOne({ where: { counselorId: item.counselorId } });
    if (!extra) {
      extra = await counselors.save(
        counselors.create({
          counselorId: item.counselorId,
          userId: item.userId,
          tenantId: options.tenantId,
          realName: item.realName,
          gender: null,
          avatarUrl: null,
          phoneMasked: null,
          title: item.title,
          intro: item.intro,
          years: item.years,
          style: item.style,
          tags: item.tags,
          certType: item.title,
          credentialNo: `DEMO-2026-${item.counselorId.toUpperCase()}`,
          credentialExpireAt: new Date(now.getTime() + 365 * 24 * 3_600_000),
          status: 'active',
          reviewRemark: '演示数据自动审核通过',
          reviewedBy: options.adminUserId,
          reviewedAt: now,
          submittedAt: now,
          activeAt: now,
          rating: item.rating,
          orderCount: item.orderCount,
          isListed: true,
        }),
      );
    }
    const existsExtraOffering = await offerings.findOne({
      where: { counselorId: extra.counselorId, title: item.offering.title },
    });
    if (!existsExtraOffering) {
      await offerings.save(
        offerings.create({
          offeringId: generateId(IdPrefix.offering),
          tenantId: options.tenantId,
          counselorId: extra.counselorId,
          title: item.offering.title,
          type: 'single',
          durationMin: 50,
          priceCent: item.offering.priceCent,
          originalPriceCent: item.offering.originalPriceCent,
          description: item.intro,
          coverUrl: null,
          tags: item.tags,
          status: 'approved',
          reviewRemark: '演示数据自动审核通过',
          reviewedBy: options.adminUserId,
          reviewedAt: now,
          salesCount: Math.floor(item.orderCount / 3),
        }),
      );
    }
  }

  // 3. 班级 + 内容：已发布状态，C 端学习中心可直接进入
  let learningClass = await classes.findOne({
    where: { tenantId: options.tenantId, title: DEMO_CLASS_TITLE },
  });
  if (!learningClass) {
    learningClass = await classes.save(
      classes.create({
        classId: generateId(IdPrefix.learningClass),
        tenantId: options.tenantId,
        title: DEMO_CLASS_TITLE,
        description: '6 节轻量课程，面向初次接触心理咨询的你：认识情绪、安放焦虑、练习自我关怀。',
        coverUrl: null,
        counselorId: counselor.counselorId,
        startAt: now,
        endAt: new Date(now.getTime() + 90 * 24 * 3_600_000),
        status: 'published',
        sort: 10,
      }),
    );
  }

  const demoContents: {
    title: string;
    type: BizContent['type'];
    body?: string;
    mediaUrl?: string;
    durationSec: number;
  }[] = [
    {
      title: '认识焦虑：从身体信号开始',
      type: 'article',
      durationSec: 300,
      body: [
        '<h3>焦虑不是敌人</h3>',
        '<p>心跳加快、手心出汗、夜里翻来覆去——这些身体信号在提醒你：有些需要还没有被照顾到。</p>',
        '<p>试着做三件事：</p>',
        '<ol><li>把此刻的感受写下来，只描述、不评判；</li>',
        '<li>做 3 分钟缓慢呼吸，让呼气比吸气更长；</li>',
        '<li>给焦虑起一个名字，比如「着急的小雷达」，和它保持一点距离。</li></ol>',
        '<p>如果情绪持续两周以上影响生活，欢迎预约一次专业访谈。</p>',
      ].join(''),
    },
    {
      title: '睡前身体扫描练习（音频）',
      type: 'audio',
      durationSec: 600,
      mediaUrl: 'https://example.com/demo/body-scan.mp3',
      body: '<p>跟随引导，从头到脚逐步放松身体，适合睡前或焦虑来袭时使用。</p>',
    },
    {
      title: '三分钟呼吸空间（视频）',
      type: 'video',
      durationSec: 180,
      mediaUrl: 'https://example.com/demo/breathing-space.mp4',
      body: '<p>正念呼吸的入门练习：觉察、聚焦、扩展三步。</p>',
    },
  ];

  for (const item of demoContents) {
    const exists = await contents.findOne({ where: { title: item.title } });
    if (exists) {
      continue;
    }
    await contents.save(
      contents.create({
        contentId: generateId(IdPrefix.content),
        classId: learningClass.classId,
        tenantId: options.tenantId,
        title: item.title,
        type: item.type,
        body: item.body ?? null,
        mediaUrl: item.mediaUrl ?? null,
        durationSec: item.durationSec,
        status: 'published',
        riskHits: null,
        authorId: options.counselorUserId,
        reviewedBy: options.adminUserId,
        reviewedAt: now,
        reviewRemark: '演示数据自动审核通过',
        publishedAt: now,
        viewCount: 0,
      }),
    );
  }
}
