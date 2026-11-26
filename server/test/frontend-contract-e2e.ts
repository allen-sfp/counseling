/**
 * 前端契约 E2E：以「前端页面实际调用顺序」验证后端接口契约。
 * 覆盖：mock登录 → 首页 → 列表 → 引导 → 量表答题(value??label提交) →
 *       计分 → 报告 → 额度解锁 → 报告刷新 → 趣味答题 → 图片题(A-D)。
 * 与 quiz-e2e-smoke.ts 的区别：本脚本严格模拟前端 use-quiz-play / t01 / t09 的数据流。
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import { configureHttpApp } from '../src/bootstrap/configure-http-app';
import supertestPkg from 'supertest';

const request = (supertestPkg as any).default ?? supertestPkg;
let passed = 0;
let failed = 0;

function ok(cond: boolean, label: string, extra?: unknown): void {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${label}`, extra ? JSON.stringify(extra)?.slice(0, 300) : '');
  }
}

async function main(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error'] });
  configureHttpApp(app);
  await app.init();
  const api = () => request(app.getHttpServer());

  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // 1. 前端 mock 登录（quiz-auth.ts ensureQuizLogin）
  console.log('\n[1] 前端 mock 登录');
  const login = await api().post('/api/c/auth/wx-login').send({ code: `seeksoul-mp-${stamp}` });
  ok(login.status === 201 || login.status === 200, 'wx-login 成功', login.body);
  const token = login.body?.data?.tokens?.accessToken;
  ok(!!token, '拿到 accessToken', login.body);
  const auth = { Authorization: `Bearer ${token}` };

  // 2. 首页（t01 load）
  console.log('\n[2] 首页 home + quota');
  const home = await api().get('/api/q/home');
  ok(home.body?.code === 0 && !!home.body?.data, 'home 返回成功');
  const homeData = home.body.data;
  ok(Array.isArray(homeData.hot) && homeData.hot.length > 0, '热门列表非空', homeData.hot);
  ok(Array.isArray(homeData.professional) && homeData.professional.length > 0, '专业量表列表非空');
  ok(Array.isArray(homeData.imagePacks), '图片合辑字段存在');
  const quota0 = await api().get('/api/q/quota').set(auth);
  ok(quota0.body?.code === 0 && typeof quota0.body.data.remain === 'number', 'quota 可读', quota0.body?.data);

  // 3. 专业量表列表（t10）
  console.log('\n[3] 专业量表列表');
  const scales = await api().get('/api/q/quizzes').query({ kind: 'scale' });
  const scaleItems = scales.body?.data?.items ?? [];
  ok(scaleItems.length > 0, '量表列表非空', { count: scaleItems.length });
  const gad7 = scaleItems.find((i: any) => String(i.quizId).toLowerCase().includes('gad')) ?? scaleItems[0];

  // 4. 引导页（t30）
  console.log('\n[4] 量表引导页三段');
  const guide = await api().get(`/api/q/scales/${gad7.quizId}/guide`);
  ok(guide.body?.code === 0, '引导页读取成功', guide.body?.message);
  ok((guide.body?.data?.sections ?? []).length >= 3, '引导页含三段', guide.body?.data?.sections?.length);

  // 5. 量表答题（t31 / use-quiz-play）——重点验证 value??label 提交
  console.log('\n[5] 量表答题（前端 value??label 提交契约）');
  const start = await api().post('/api/q/sessions').set(auth).send({ quizId: gad7.quizId });
  ok(start.body?.code === 0, '创建会话成功', start.body?.message);
  const sessionId = start.body.data.sessionId;
  const questions = start.body.data.questions;
  ok(questions.length > 0, '下发题目非空', { count: questions.length });
  ok(!('score' in questions[0]) && !('correct' in questions[0]), '题目不含分值/答案（防泄题）', questions[0]);

  for (const q of questions) {
    // 模拟前端 optionValue(op, i) = op.value ?? op.label ?? label(i)
    const first = (q.options ?? [])[0] ?? {};
    const submitValue = first.value ?? first.label ?? 'A';
    const ans = await api()
      .post(`/api/q/sessions/${sessionId}/answers`)
      .set(auth)
      .send({ no: q.no, option: submitValue, durationMs: 1000 });
    ok(ans.body?.code === 0, `第 ${q.no} 题提交被接受(${submitValue})`, ans.body?.message);
    if (ans.body?.data?.interrupt) {
      console.log('  → 命中风险中断，跳转 T15（合规路径）');
      break;
    }
  }

  // 6. 提交计分（use-quiz-play submit）
  console.log('\n[6] 提交计分生成报告');
  const submit = await api().post(`/api/q/sessions/${sessionId}/submit`).set(auth).send({});
  ok(submit.body?.code === 0, '提交计分成功', submit.body?.message);
  const score = submit.body.data;
  const reportId = score.reportId;
  ok(!!reportId, '生成 reportId', score);
  ok(typeof score.total === 'number' && !!score.level, '返回总分与等级', score);

  // 7. 报告详情（t07）
  console.log('\n[7] 报告详情 + 维度分');
  const report = await api().get(`/api/q/reports/${reportId}`).set(auth);
  ok(report.body?.code === 0, '报告读取成功', report.body?.message);
  ok(report.body.data.unlocked === false, '初始未解锁');
  ok(report.body.data.suggestion === null, '未解锁无建议文案（防泄题）');

  // 8. 额度解锁（t09）
  console.log('\n[8] 免费额度解锁 + 报告刷新');
  const unlock = await api().post('/api/q/quota/unlock').set(auth).send({ reportId });
  ok(unlock.body?.code === 0 && unlock.body.data.unlocked, '额度解锁成功', unlock.body);
  const report2 = await api().get(`/api/q/reports/${reportId}`).set(auth);
  ok(report2.body.data.unlocked === true, '解锁后报告已开放');

  // 9. 趣味图片题完整答题+计分（t05：当前题库唯一趣味类型为 fun_image）
  console.log('\n[9] 趣味图片题完整答题+计分链路');
  const funItems = homeData.imagePacks ?? [];
  if (funItems.length) {
    const fs = await api().post('/api/q/sessions').set(auth).send({ quizId: funItems[0].quizId });
    ok(fs.body?.code === 0, '趣味图片题会话创建成功', fs.body?.message);
    const fq = fs.body.data.questions;
    ok(fq.length > 0 && fq[0].type === 'image', '下发图片题', fq[0]);
    for (const q of fq) {
      // 图片题前端固定提交 A-D（use-quiz-play label(i)）
      const r = await api().post(`/api/q/sessions/${fs.body.data.sessionId}/answers`).set(auth).send({ no: q.no, option: 'A' });
      ok(r.body?.code === 0, `图片题第${q.no}题提交(A)`, r.body?.message);
    }
    const fsub = await api().post(`/api/q/sessions/${fs.body.data.sessionId}/submit`).set(auth).send({});
    ok(fsub.body?.code === 0 && !!fsub.body.data.reportId, '图片题计分生成报告', fsub.body?.message);
  } else {
    console.log('  (跳过：题库暂无图片题)');
  }

  // 10. 图片题（t05）
  console.log('\n[10] 图片题 A-D 提交契约');
  const img = await api().get('/api/q/quizzes').query({ kind: 'fun_image' });
  const imgItems = img.body?.data?.items ?? [];
  if (imgItems.length) {
    const is = await api().post('/api/q/sessions').set(auth).send({ quizId: imgItems[0].quizId });
    if (is.body?.code === 0) {
      const iq = is.body.data.questions;
      const r = await api()
        .post(`/api/q/sessions/${is.body.data.sessionId}/answers`)
        .set(auth)
        .send({ no: iq[0].no, option: 'A' });
      ok(r.body?.code === 0, '图片题 option=A 被接受', r.body?.message);
    }
  } else {
    console.log('  (跳过：暂无图片题)');
  }

  await app.close();

  console.log(`\n========== 结果：${passed} 通过 / ${failed} 失败 ==========`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e.stack ?? e);
  process.exitCode = 1;
});
