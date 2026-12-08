/**
 * 导出小程序题库全部量表 → 工作区文件
 * 数据源：MySQL biz_scale / biz_scale_question（运行态真值）+ scales_v2.0.json（版权/引导文案）
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const WS = 'C:/Users/35750/WorkBuddy/2026-11-17-18-33-24';
const OUT_DIR = path.join(WS, '拾光心理_小程序量表导出_20261128');
const SEED_JSON = 'D:/code/counseling/server/src/database/seeds/data/scales_v2.0.json';

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const seed = JSON.parse(fs.readFileSync(SEED_JSON, 'utf8'));
  const seedByCode = {};
  for (const s of seed.scales || []) seedByCode[s.code || s.scale_id] = s;

  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: +process.env.DB_PORT,
    user: process.env.DB_USERNAME, password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
  });

  const [scales] = await c.query(
    'SELECT * FROM biz_scale ORDER BY category, code'
  );
  const [questions] = await c.query(
    'SELECT scale_id, seq, title, type, options, dimension, reverse, required, stem_image FROM biz_scale_question ORDER BY scale_id, seq'
  );
  await c.end();

  const qByScale = {};
  for (const q of questions) {
    (qByScale[q.scale_id] = qByScale[q.scale_id] || []).push({
      no: q.seq, title: q.title, type: q.type,
      options: typeof q.options === 'string' ? JSON.parse(q.options) : q.options,
      dimension: q.dimension, reverse: !!q.reverse, required: !!q.required,
      stemImage: q.stem_image,
    });
  }

  const exported = scales.map((s) => {
    const src = seedByCode[s.code] || {};
    return {
      code: s.code,
      name: s.name,
      category: s.category,
      status: s.status,                    // published / draft
      launchStatus: s.launch_status,       // ready / blocked_xxx
      onlineInMiniapp: s.status === 'published' && s.launch_status === 'ready',
      questionCount: s.question_count,
      durationMin: s.duration_min,
      description: s.description,
      timeframe: s.timeframe || src.timeframe || null,
      version: src.version || null,
      source: s.source || src.source || null,
      copyright: s.copyright || src.copyright || null,
      commercialUse: s.commercial_use || null,
      instruction: src.instruction || null,
      guideIntro: s.guide_intro || src.guide_intro || null,
      guideTheory: s.guide_theory || src.guide_theory || null,
      guideNotice: s.guide_notice || src.guide_notice || null,
      scoringRule: typeof s.scoring_rule === 'string' ? JSON.parse(s.scoring_rule) : s.scoring_rule,
      riskRule: src.risk_rule || null,
      questions: qByScale[s.scale_id] || [],
    };
  });

  // ---- 1) 完整 JSON ----
  const jsonPath = path.join(OUT_DIR, '拾光心理_小程序量表全量_20261128.json');
  fs.writeFileSync(jsonPath, JSON.stringify({
    exportedAt: new Date().toISOString(),
    source: 'seeksoul MySQL biz_scale + scales_v2.0.json',
    totalScales: exported.length,
    totalQuestions: exported.reduce((n, s) => n + s.questions.length, 0),
    onlineScales: exported.filter((s) => s.onlineInMiniapp).length,
    scales: exported,
  }, null, 2), 'utf8');

  // ---- 2) 人类可读清单 Markdown ----
  const catLabel = {
    emotion: '情绪', personality: '性格', relationship: '情感',
    social: '社交', career: '职场', wellbeing: '身心健康', stress: '压力',
  };
  const byCat = {};
  for (const s of exported) (byCat[s.category] = byCat[s.category] || []).push(s);

  let md = `# 拾光心理测试小程序 — 量表导出清单\n\n`;
  md += `导出时间：${new Date().toLocaleString('zh-CN')}\n\n`;
  md += `数据来源：小程序运行库（MySQL） + 题库主数据源 scales_v2.0.json\n\n`;
  md += `**共 ${exported.length} 个量表 / ${exported.reduce((n, s) => n + s.questions.length, 0)} 道题，其中 ${exported.filter((s) => s.onlineInMiniapp).length} 个在小程序实际展示。**\n\n`;
  md += `> 标注「未上线」的量表在数据库里，但被版权闸门或草稿状态挡住，小程序里看不到。\n\n`;
  md += `---\n\n`;

  for (const [cat, list] of Object.entries(byCat)) {
    md += `## ${catLabel[cat] || cat}（${list.length}）\n\n`;
    md += `| 代码 | 名称 | 题数 | 小程序展示 | 上线状态 | 版权 |\n`;
    md += `|---|---|---|---|---|---|\n`;
    for (const s of list) {
      md += `| ${s.code} | ${s.name} | ${s.questions.length} | ${s.onlineInMiniapp ? '✅' : '❌ 未上线'} | ${s.launchStatus} | ${(s.copyright || '未标注').slice(0, 40)} |\n`;
    }
    md += `\n`;
  }

  md += `---\n\n## 题目明细\n\n`;
  for (const s of exported) {
    md += `### ${s.name}（${s.code}）— ${s.questions.length} 题\n\n`;
    md += `- 分类：${catLabel[s.category] || s.category} ｜ 展示：${s.onlineInMiniapp ? '是' : '否'} ｜ 版权：${s.copyright || '未标注'}\n`;
    if (s.instruction) md += `- 指导语：${String(s.instruction).replace(/<[^>]+>/g, '').slice(0, 200)}\n`;
    md += `\n`;
    for (const q of s.questions) {
      md += `${q.no}. ${q.title}${q.reverse ? '（反向计分）' : ''}${q.dimension ? ` [维度:${q.dimension}]` : ''}\n`;
      const opts = (q.options || []).map((o) => `${o.label}(${o.score})`).join(' / ');
      md += `   - 选项：${opts || '—'}\n`;
    }
    md += `\n`;
    if (s.scoringRule && s.scoringRule.bands) {
      md += `**分级**：` + s.scoringRule.bands.map((b) => `${b.min}-${b.max} ${b.label}`).join('；') + `\n\n`;
    }
  }
  const mdPath = path.join(OUT_DIR, '拾光心理_小程序量表清单_20261128.md');
  fs.writeFileSync(mdPath, md, 'utf8');

  console.log('导出完成');
  console.log('JSON:', jsonPath);
  console.log('MD  :', mdPath);
  console.log('量表', exported.length, '题', exported.reduce((n, s) => n + s.questions.length, 0), '上线', exported.filter((s) => s.onlineInMiniapp).length);
})().catch((e) => { console.error('导出失败:', e); process.exit(1); });
