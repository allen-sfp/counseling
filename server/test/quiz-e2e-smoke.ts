/**
 * 测试小程序后端核心链路联调（真实 HTTP + 真实 MySQL/Redis）。
 * 覆盖：登录 → 首页/列表 → 量表引导 → 专业会话/答题/计分/报告/额度解锁 → 高风险硬中断 → 图片题链路。
 * 运行：pnpm exec ts-node -r tsconfig-paths/register test/quiz-e2e-smoke.ts
 */
import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import { configureHttpApp } from '../src/bootstrap/configure-http-app';
import supertestPkg from 'supertest';
const request = (supertestPkg as unknown as { default?: typeof supertestPkg }).default ?? supertestPkg;

const BASE = ''; // supertest 直接用 app 实例

function ok(cond: boolean, label: string, extra?: unknown): void {
  if (cond) {
    console.log(`  ✅ ${label}`);
  } else {
    console.error(`  ❌ ${label}`, extra ?? '');
    throw new Error(`断言失败：${label}`);
  }
}

async function main(): Promise<void> {
  const app: NestExpressApplication = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn'],
  });
  configureHttpApp(app);
  await app.init();
  const api = () => request(app.getHttpServer());

  let token = '';
  try {
    // ---------- 1. 登录 ----------
    console.log('\n[1] C端登录（WX_MOCK）');
    // 每次用独立 code，避免历史额度/订单污染断言（WX_MOCK 下 code 即用户标识）
    const loginCode = `smoke-quiz-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const login = await api().post('/api/c/auth/wx-login').send({ code: loginCode });
    ok(login.status === 200, `登录返回 200 (实际 ${login.status})`, login.body);
    token =
      login.body?.data?.tokens?.accessToken ??
      login.body?.data?.accessToken ??
      login.body?.accessToken ??
      '';
    ok(!!token, '拿到 accessToken', login.body);
    const auth = { Authorization: `Bearer ${token}` };

    // ---------- 2. 公开接口 ----------
    console.log('\n[2] 首页与测试列表（Public）');
    const home = await api().get('/api/q/home');
    ok(home.status === 200, '首页 200', home.body);
    ok(Array.isArray(home.body?.data?.imagePacks), '首页含图片合辑', home.body?.data);
    ok(Array.isArray(home.body?.data?.professional), '首页含专业量表', home.body?.data);

    const list = await api().get('/api/q/quizzes');
    ok(list.status === 200, '列表 200', list.body);
    const items = list.body?.data?.items ?? [];
    ok(items.some((i: { kind: string }) => i.kind === 'scale'), '列表含专业量表');
    ok(items.some((i: { kind: string }) => i.kind === 'fun_image'), '列表含图片合辑');

    // ---------- 3. 量表引导页 ----------
    console.log('\n[3] 量表引导页三段（T-67/T-68）');
    const guide = await api().get('/api/q/scales/PHQ9/guide');
    ok(guide.status === 200, '引导页 200', guide.body);
    const sections = guide.body?.data?.sections ?? [];
    ok(sections.length === 3, '引导页含三段', sections);
    ok(sections[0]?.key === 'intro' && sections[1]?.key === 'theory' && sections[2]?.key === 'notice', '三段顺序 intro/theory/notice', sections.map((s: { key: string }) => s.key));

    // 版权闸门：HFS（哈佛12题）应被拒
    const blockedGuide = await api().get('/api/q/scales/HFS/guide');
    ok(blockedGuide.status === 403, `未授权量表引导页被拒 (实际 ${blockedGuide.status})`, blockedGuide.body);

    // ---------- 4. 专业量表完整链路（GAD-7，作答免费）----------
    console.log('\n[4] 专业量表 GAD-7 答题→计分→报告');
    const start = await api().post('/api/q/sessions').set(auth).send({ quizId: 'GAD7' });
    ok(start.status === 201 || start.status === 200, `创建会话成功 (${start.status})`, start.body);
    const sid = start.body?.data?.sessionId;
    const qs = start.body?.data?.questions ?? [];
    ok(!!sid, '拿到 sessionId', start.body);
    ok(qs.length === 7, `GAD-7 下发 7 题 (实际 ${qs.length})`);
    ok(qs[0]?.options && qs[0].options[0]?.score === undefined, '下发题目不含分值（防篡改）', qs[0]);

    // 逐题答 0 分（最低风险）
    for (const q of qs) {
      const r = await api().post(`/api/q/sessions/${sid}/answers`).set(auth).send({ no: q.no, option: '0' });
      ok(r.status === 201 || r.status === 200, `第 ${q.no} 题作答成功`, r.body);
      ok(r.body?.data?.interrupt === false, `第 ${q.no} 题未中断`);
    }
    const submit = await api().post(`/api/q/sessions/${sid}/submit`).set(auth).send({});
    ok(submit.status === 201 || submit.status === 200, '提交成功', submit.body);
    ok(submit.body?.data?.interrupt === false, '提交未中断');
    const reportId = submit.body?.data?.reportId;
    ok(!!reportId, '拿到 reportId', submit.body?.data);
    ok(submit.body?.data?.total === 0, `全 0 分总分 0 (实际 ${submit.body?.data?.total})`);

    // 报告：未解锁仅概览
    const report = await api().get(`/api/q/reports/${reportId}`).set(auth);
    ok(report.status === 200, '报告详情 200', report.body);
    ok(report.body?.data?.unlocked === false, '初始未解锁');
    ok(report.body?.data?.suggestion === null, '未解锁无建议文案');

    // ---------- 4b. mock 支付买断（T-55~T-62，另一份报告）----------
    console.log('\n[4b] mock 微信支付买断完整报告');
    // 先造第二份未解锁报告（GAD-7 再测一次）
    const payS = await api().post('/api/q/sessions').set(auth).send({ quizId: 'GAD7' });
    const paySid = payS.body?.data?.sessionId;
    for (const q of (payS.body?.data?.questions ?? [])) {
      await api().post(`/api/q/sessions/${paySid}/answers`).set(auth).send({ no: q.no, option: '1' });
    }
    const paySub = await api().post(`/api/q/sessions/${paySid}/submit`).set(auth).send({});
    const payReportId = paySub.body?.data?.reportId;
    ok(!!payReportId, '支付链路拿到报告ID', paySub.body?.data);
    const idemKey = `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const payOrder = await api().post('/api/g/payments/order').set(auth).send({
      reportId: payReportId,
      idempotencyKey: idemKey,
    });
    ok(payOrder.status === 201 || payOrder.status === 200, '创建买断订单成功', payOrder.body);
    ok(payOrder.body?.data?.amountCent === 990, `金额服务端锁定 990 分 (实际 ${payOrder.body?.data?.amountCent})`);
    ok(payOrder.body?.data?.provider === 'mock_wechat', 'provider=mock_wechat');
    ok(!!payOrder.body?.data?.payParams?.package, '返回模拟收银台参数');
    const outTradeNo = payOrder.body?.data?.outTradeNo;

    // 幂等：同幂等键不重复建单（outTradeNo 应一致）
    const payOrderAgain = await api().post('/api/g/payments/order').set(auth).send({
      reportId: payReportId,
      idempotencyKey: idemKey,
    });
    ok(
      payOrderAgain.body?.data?.outTradeNo === outTradeNo,
      '同幂等键复用不重复建单',
      payOrderAgain.body?.data,
    );

    // 模拟支付成功
    const payConfirm = await api().post('/api/g/payments/mock/confirm').set(auth).send({
      outTradeNo,
      success: true,
    });
    ok(payConfirm.body?.data?.paid === true, '模拟支付成功', payConfirm.body?.data);
    ok(payConfirm.body?.data?.unlocked === true, '支付后解锁报告');
    // 幂等：同订单再次回调不再记账
    const payConfirm2 = await api().post('/api/g/payments/mock/confirm').set(auth).send({
      outTradeNo,
      success: true,
    });
    ok(payConfirm2.body?.data?.idempotent === true, '重复回调幂等', payConfirm2.body?.data);
    const payReport = await api().get(`/api/q/reports/${payReportId}`).set(auth);
    ok(payReport.body?.data?.unlockStatus === 'paid', '报告状态=paid', payReport.body?.data);
    // 订单状态查询
    const payQuery = await api().get(`/api/g/payments/order/${outTradeNo}`).set(auth);
    ok(payQuery.body?.data?.paid === true, '订单查询显示已支付', payQuery.body?.data);

    // ---------- 5. 额度解锁 ----------
    console.log('\n[5] 每周免费额度解锁（T-49~T-54）');
    const quotaBefore = await api().get('/api/q/quota').set(auth);
    ok(quotaBefore.status === 200, '查询额度 200', quotaBefore.body);
    ok(quotaBefore.body?.data?.total === 3, `本周总额度 3 (实际 ${quotaBefore.body?.data?.total})`);
    const unlock = await api().post('/api/q/quota/unlock').set(auth).send({ reportId });
    ok(unlock.status === 201 || unlock.status === 200, '额度解锁成功', unlock.body);
    ok(unlock.body?.data?.unlocked === true, '解锁标志 true');
    ok(unlock.body?.data?.remain === 2, `解锁后剩余 2 (实际 ${unlock.body?.data?.remain})`);

    // 幂等：重复解锁不再扣
    const unlock2 = await api().post('/api/q/quota/unlock').set(auth).send({ reportId });
    ok(unlock2.body?.data?.idempotent === true, '重复解锁幂等（不重复扣）', unlock2.body?.data);
    const report2 = await api().get(`/api/q/reports/${reportId}`).set(auth);
    ok(report2.body?.data?.unlocked === true, '解锁后报告可见完整');

    // ---------- 6. 高风险硬中断（PHQ-9 第9题>0）----------
    console.log('\n[6] 高风险硬中断（G-23/T-27）');
    const rs = await api().post('/api/q/sessions').set(auth).send({ quizId: 'PHQ9' });
    const riskSid = rs.body?.data?.sessionId;
    const riskQs = rs.body?.data?.questions ?? [];
    ok(!!riskSid && riskQs.length === 9, `PHQ-9 会话 9 题 (实际 ${riskQs.length})`);
    // 前 8 题答 0
    for (const q of riskQs.filter((x: { no: number }) => x.no < 9)) {
      await api().post(`/api/q/sessions/${riskSid}/answers`).set(auth).send({ no: q.no, option: '0' });
    }
    // 第 9 题答 1（阳性）→ 立即中断
    const riskAns = await api().post(`/api/q/sessions/${riskSid}/answers`).set(auth).send({ no: 9, option: '1' });
    ok(riskAns.body?.data?.interrupt === true, '第9题阳性立即中断', riskAns.body?.data);
    ok(riskAns.body?.data?.level === 'high', '中断级别 high');
    // 中断后额度未被消耗
    const quotaAfter = await api().get('/api/q/quota').set(auth);
    ok(quotaAfter.body?.data?.remain === 2, '高风险不消耗额度（仍为2）', quotaAfter.body?.data);

    // ---------- 7. 图片题链路 ----------
    console.log('\n[7] 图片脑力题链路（T-11）');
    const imgStart = await api().post('/api/q/sessions').set(auth).send({ quizId: 'focus_mini' });
    ok(imgStart.status === 201 || imgStart.status === 200, '图片合辑会话创建成功', imgStart.body?.data ? '' : imgStart.body);
    const imgQs = imgStart.body?.data?.questions ?? [];
    ok(imgQs.length > 0 && imgQs.length <= 12, `focus_mini 下发 1~12 题 (实际 ${imgQs.length})`);
    ok(!!imgQs[0]?.stemImage && imgQs[0].optionImages?.length === 4, '图片题含题面图+4选项图', imgQs[0]);
    ok(imgQs[0]?.correct === undefined, '图片题不含正确答案（防泄题）', imgQs[0]);
    // 全部答 A 提交（计分引擎服务端比对）
    for (const q of imgQs) {
      await api().post(`/api/q/sessions/${imgStart.body.data.sessionId}/answers`).set(auth).send({ no: q.no, option: 'A' });
    }
    const imgSubmit = await api().post(`/api/q/sessions/${imgStart.body.data.sessionId}/submit`).set(auth).send({});
    ok(imgSubmit.body?.data?.interrupt === false, '图片题提交成功', imgSubmit.body?.data);
    ok(Array.isArray(imgSubmit.body?.data?.dimensions), '图片题返回维度分', imgSubmit.body?.data);

    console.log('\n===== ✅ 全部联调用例通过 =====');
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? error.stack ?? error.message : String(error);
  console.error('\n===== ❌ 联调失败 =====\n' + detail);
  process.exitCode = 1;
});
