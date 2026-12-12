/**
 * 拾光心理 · 云库补齐「星座 / 智商 / 游戏」三套趣味测评题（2026-12-11）
 *
 * 背景：这三套题已于 12-10 进入本地库与 seed 源码（fun-quiz-v2-seed.ts v1.1），
 *       但云端库只执行过迁移、未执行种子数据，故小程序上看不到。
 *       生产镜像已裁掉 devDependencies，云端不能直接跑 pnpm seed（ts-node 不存在），
 *       本脚本只用 mysql2 + Node 原生能力，可在云托管 WebShell 直接执行。
 *
 * 内容：biz_quiz 3 条 + biz_quiz_question 15 条 + biz_badge_def 6 条（配套勋章）。
 * 幂等：三张表都有唯一键，重复执行只会更新、不会产生重复行；不删任何现有数据。
 *
 * 用法（云托管实例 WebShell，工作目录 /app）：
 *   DRY_RUN=1 node cloud-fun-quiz-fix-20261211.js   # 只核对现状，不改库
 *   node cloud-fun-quiz-fix-20261211.js             # 执行补齐并回查
 *
 * 环境变量从进程读取（与后端 data-source.ts 一致），WebShell 未继承时先 export：
 *   export DB_HOST=<云库内网地址> DB_PORT=3306 DB_USERNAME=<账号> DB_PASSWORD=<密码> DB_DATABASE=seeksoul
 */
let mysql;
try {
  mysql = require('mysql2/promise');
} catch {
  const path = require('path');
  const candidates = [
    process.cwd() + '/node_modules/mysql2/promise',
    path.join(__dirname, '../server/node_modules/mysql2/promise'),
  ];
  for (const p of candidates) {
    try { mysql = require(p); break; } catch {}
  }
  if (!mysql) throw new Error('mysql2 not found; run this script under /app on the cloud instance');
}

const cfg = {
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_DATABASE ?? 'seeksoul',
  charset: 'utf8mb4',
  connectTimeout: 8000,
};

const dryRun = process.env.DRY_RUN === '1';
const QUIZ_IDS = ['constellation_vibe', 'iq_style', 'game_persona'];
const BADGE_KEYS = ['star_first', 'star_collector', 'iq_first', 'iq_collector', 'game_first', 'game_collector'];

/** 来源：本地 seeksoul 库 2026-12-11 导出，与 fun-quiz-v2-seed.ts v1.1 一致 */
const QUIZZES = [
    {
      "tenant_id": "platform",
      "quiz_id": "constellation_vibe",
      "name": "星座气质解码",
      "category": "personality",
      "kind": "fun_text",
      "question_count": 5,
      "estimated_minutes": 3,
      "scoring_rule": {
        "method": "type_match",
        "typeLabels": {
          "air_weaver": "风象编织者",
          "earth_anchor": "土象基石",
          "fire_pioneer": "火象先锋",
          "water_sensor": "水象感知者"
        }
      },
      "status": "online",
      "sort": 30
    },
    {
      "tenant_id": "platform",
      "quiz_id": "game_persona",
      "name": "游戏人格鉴定",
      "category": "social",
      "kind": "fun_text",
      "question_count": 5,
      "estimated_minutes": 3,
      "scoring_rule": {
        "method": "type_match",
        "typeLabels": {
          "social_bond": "社交纽带",
          "explorer_poet": "探索诗人",
          "strategy_master": "策略大师",
          "achievement_hunter": "成就猎人"
        }
      },
      "status": "online",
      "sort": 30
    },
    {
      "tenant_id": "platform",
      "quiz_id": "iq_style",
      "name": "智商偏好图谱",
      "category": "personality",
      "kind": "fun_text",
      "question_count": 5,
      "estimated_minutes": 3,
      "scoring_rule": {
        "method": "type_match",
        "typeLabels": {
          "hands_on_solver": "实战问题解决者",
          "intuition_leaper": "直觉跳跃者",
          "knowledge_hoarder": "知识囤积者",
          "logic_deconstructor": "逻辑解构者"
        }
      },
      "status": "online",
      "sort": 30
    }
  ];

const QUESTIONS = [
    {
      "tenant_id": "platform",
      "quiz_id": "constellation_vibe",
      "no": 1,
      "type": "scenario",
      "text": "朋友半夜发来一个\"要不要裸辞去旅行\"的念头，你的第一反应是",
      "options": [
        {
          "label": "先冲啊人生苦短",
          "value": "fire_pioneer"
        },
        {
          "label": "先问TA现在难不难受",
          "value": "water_sensor"
        },
        {
          "label": "先帮TA算账算存款",
          "value": "earth_anchor"
        },
        {
          "label": "先拉个群听听多方意见",
          "value": "air_weaver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "constellation_vibe",
      "no": 2,
      "type": "scenario",
      "text": "周末突然空出两天，你最想做的是",
      "options": [
        {
          "label": "说走就走去个没去过的地方",
          "value": "fire_pioneer"
        },
        {
          "label": "找个安静角落独处或陪亲近的人",
          "value": "water_sensor"
        },
        {
          "label": "把攒了很久的待办清单清掉",
          "value": "earth_anchor"
        },
        {
          "label": "约不同的人聊各种新鲜事",
          "value": "air_weaver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "constellation_vibe",
      "no": 3,
      "type": "scenario",
      "text": "团队讨论卡住了，你通常会",
      "options": [
        {
          "label": "拍板先做再改",
          "value": "fire_pioneer"
        },
        {
          "label": "先照顾大家情绪再推进",
          "value": "water_sensor"
        },
        {
          "label": "列出步骤和资源再决定",
          "value": "earth_anchor"
        },
        {
          "label": "换个角度重新定义问题",
          "value": "air_weaver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "constellation_vibe",
      "no": 4,
      "type": "scenario",
      "text": "别人形容你时最常出现的词是",
      "options": [
        {
          "label": "有冲劲、直接",
          "value": "fire_pioneer"
        },
        {
          "label": "细腻、懂人",
          "value": "water_sensor"
        },
        {
          "label": "靠谱、踏实",
          "value": "earth_anchor"
        },
        {
          "label": "有意思、想法多",
          "value": "air_weaver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "constellation_vibe",
      "no": 5,
      "type": "scenario",
      "text": "遇到可能失败的冒险，你的态度是",
      "options": [
        {
          "label": "失败也是故事",
          "value": "fire_pioneer"
        },
        {
          "label": "怕让在乎的人失望",
          "value": "water_sensor"
        },
        {
          "label": "先评估最坏结果",
          "value": "earth_anchor"
        },
        {
          "label": "换个玩法再试一次",
          "value": "air_weaver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "game_persona",
      "no": 1,
      "type": "scenario",
      "text": "打开一款新游戏，你第一件事是",
      "options": [
        {
          "label": "看成就和排行榜",
          "value": "achievement_hunter"
        },
        {
          "label": "看看有没有朋友在玩",
          "value": "social_bond"
        },
        {
          "label": "先到处跑到处看",
          "value": "explorer_poet"
        },
        {
          "label": "研究数值和机制",
          "value": "strategy_master"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "game_persona",
      "no": 2,
      "type": "scenario",
      "text": "让你最有成就感的瞬间是",
      "options": [
        {
          "label": "全收集/满星通关",
          "value": "achievement_hunter"
        },
        {
          "label": "带新人打过一关",
          "value": "social_bond"
        },
        {
          "label": "找到隐藏彩蛋",
          "value": "explorer_poet"
        },
        {
          "label": "算准一次翻盘",
          "value": "strategy_master"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "game_persona",
      "no": 3,
      "type": "scenario",
      "text": "队友坑了你，你会",
      "options": [
        {
          "label": "自己carry把结果撑住",
          "value": "achievement_hunter"
        },
        {
          "label": "安慰一句继续打",
          "value": "social_bond"
        },
        {
          "label": "换个区先逛地图",
          "value": "explorer_poet"
        },
        {
          "label": "复盘谁在哪步错了",
          "value": "strategy_master"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "game_persona",
      "no": 4,
      "type": "scenario",
      "text": "你玩得最久的游戏往往是",
      "options": [
        {
          "label": "有明确目标线的",
          "value": "achievement_hunter"
        },
        {
          "label": "能和朋友一起的",
          "value": "social_bond"
        },
        {
          "label": "世界好看的",
          "value": "explorer_poet"
        },
        {
          "label": "深度够算得过来的",
          "value": "strategy_master"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "game_persona",
      "no": 5,
      "type": "scenario",
      "text": "如果只能选一种乐趣",
      "options": [
        {
          "label": "通关与排名",
          "value": "achievement_hunter"
        },
        {
          "label": "组队与聊天",
          "value": "social_bond"
        },
        {
          "label": "探索与剧情",
          "value": "explorer_poet"
        },
        {
          "label": "策略与最优解",
          "value": "strategy_master"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "iq_style",
      "no": 1,
      "type": "scenario",
      "text": "学一个新东西时，你最舒服的入口是",
      "options": [
        {
          "label": "先看整体框架和原理",
          "value": "logic_deconstructor"
        },
        {
          "label": "先看别人做出来的成品",
          "value": "intuition_leaper"
        },
        {
          "label": "先查资料把概念搞全",
          "value": "knowledge_hoarder"
        },
        {
          "label": "直接上手做一个糙版",
          "value": "hands_on_solver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "iq_style",
      "no": 2,
      "type": "scenario",
      "text": "面对一道难题卡了半小时，你会",
      "options": [
        {
          "label": "拆成更小的子问题",
          "value": "logic_deconstructor"
        },
        {
          "label": "放下它去做别的，等灵感回来",
          "value": "intuition_leaper"
        },
        {
          "label": "翻书翻资料找类似案例",
          "value": "knowledge_hoarder"
        },
        {
          "label": "换个方法乱试直到跑通",
          "value": "hands_on_solver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "iq_style",
      "no": 3,
      "type": "scenario",
      "text": "你在小组里通常承担的角色是",
      "options": [
        {
          "label": "梳理逻辑和方案",
          "value": "logic_deconstructor"
        },
        {
          "label": "提出意想不到的新方向",
          "value": "intuition_leaper"
        },
        {
          "label": "提供背景知识和事实",
          "value": "knowledge_hoarder"
        },
        {
          "label": "把方案变成能用的东西",
          "value": "hands_on_solver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "iq_style",
      "no": 4,
      "type": "scenario",
      "text": "别人夸你时最常说的是",
      "options": [
        {
          "label": "想得清楚",
          "value": "logic_deconstructor"
        },
        {
          "label": "想法很妙",
          "value": "intuition_leaper"
        },
        {
          "label": "懂得真多",
          "value": "knowledge_hoarder"
        },
        {
          "label": "真能解决事",
          "value": "hands_on_solver"
        }
      ],
      "dimension": null,
      "reverse": 0
    },
    {
      "tenant_id": "platform",
      "quiz_id": "iq_style",
      "no": 5,
      "type": "scenario",
      "text": "做决定时你更依赖",
      "options": [
        {
          "label": "因果推演",
          "value": "logic_deconstructor"
        },
        {
          "label": "当下直觉",
          "value": "intuition_leaper"
        },
        {
          "label": "过往积累的参照",
          "value": "knowledge_hoarder"
        },
        {
          "label": "试一试的结果",
          "value": "hands_on_solver"
        }
      ],
      "dimension": null,
      "reverse": 0
    }
  ];

const BADGES = [
    {
      "tenant_id": "platform",
      "badge_key": "star_first",
      "name": "星象初见",
      "emoji": "✨",
      "category": "探索",
      "event_type": "quiz_submit_constellation_vibe",
      "need_count": 1,
      "description": "你认出了自己的那团火",
      "sort": 8
    },
    {
      "tenant_id": "platform",
      "badge_key": "star_collector",
      "name": "四象集齐",
      "emoji": "🪐",
      "category": "收集",
      "event_type": "quiz_submit_constellation_vibe",
      "need_count": 4,
      "description": "你走到过四象的每一处",
      "sort": 9
    },
    {
      "tenant_id": "platform",
      "badge_key": "iq_first",
      "name": "思维地图",
      "emoji": "🧠",
      "category": "探索",
      "event_type": "quiz_submit_iq_style",
      "need_count": 1,
      "description": "你知道自己习惯怎么思考",
      "sort": 10
    },
    {
      "tenant_id": "platform",
      "badge_key": "iq_collector",
      "name": "解题多面手",
      "emoji": "🔀",
      "category": "收集",
      "event_type": "quiz_submit_iq_style",
      "need_count": 4,
      "description": "四种解题思路都体验过了",
      "sort": 11
    },
    {
      "tenant_id": "platform",
      "badge_key": "game_first",
      "name": "开局玩家",
      "emoji": "🎮",
      "category": "探索",
      "event_type": "quiz_submit_game_persona",
      "need_count": 1,
      "description": "你认出了自己的游戏动机",
      "sort": 12
    },
    {
      "tenant_id": "platform",
      "badge_key": "game_collector",
      "name": "全能玩家",
      "emoji": "🏆",
      "category": "收集",
      "event_type": "quiz_submit_game_persona",
      "need_count": 4,
      "description": "四种玩法都试过了",
      "sort": 13
    }
  ];

async function readState(conn) {
  const [q] = await conn.execute(
    'SELECT quiz_id, name, status, question_count FROM biz_quiz WHERE quiz_id IN (?,?,?) ORDER BY quiz_id',
    QUIZ_IDS,
  );
  const [qq] = await conn.execute(
    'SELECT quiz_id, COUNT(*) AS n FROM biz_quiz_question WHERE quiz_id IN (?,?,?) GROUP BY quiz_id',
    QUIZ_IDS,
  );
  const [b] = await conn.execute(
    'SELECT badge_key FROM biz_badge_def WHERE badge_key IN (?,?,?,?,?,?) ORDER BY badge_key',
    BADGE_KEYS,
  );
  return {
    quizzes: q.length,
    quizDetail: q.map((r) => r.quiz_id + '=' + r.name + '/' + r.status + '/' + r.question_count + '题').join(', ') || '(none)',
    questions: qq.map((r) => r.quiz_id + '=' + r.n).join(', ') || '(none)',
    badges: b.length + '/6 ' + b.map((r) => r.badge_key).join(','),
  };
}

const columnCache = new Map();

/** 读取表实际列（带缓存），避免因云端表结构与本地不一致而写不存在的列 */
async function getColumns(conn, table) {
  if (columnCache.has(table)) return columnCache.get(table);
  const [rows] = await conn.execute('SHOW COLUMNS FROM `' + table + '`');
  const set = new Set(rows.map((r) => r.Field));
  columnCache.set(table, set);
  return set;
}

/**
 * 自适应表结构的 UPSERT：
 * - 只写目标表实际存在的列（云端旧库可能缺列，如 biz_badge_def 无时间戳列）；
 * - created_at / updated_at 仅当表存在该列时才写；
 * - JSON 列由调用方指定，显式 stringify；
 * - 唯一键冲突时更新数据列，时间戳用 NOW()。
 */
async function upsertRow(conn, table, row, jsonCols = []) {
  const columns = await getColumns(conn, table);
  const names = [];
  const marks = [];
  const params = [];
  for (const [key, value] of Object.entries(row)) {
    if (!columns.has(key)) continue;
    names.push('`' + key + '`');
    marks.push('?');
    params.push(jsonCols.includes(key) && value != null ? JSON.stringify(value) : value);
  }
  const hasCreated = columns.has('created_at');
  const hasUpdated = columns.has('updated_at');
  if (hasCreated) { names.push('created_at'); marks.push('NOW()'); }
  if (hasUpdated) { names.push('updated_at'); marks.push('NOW()'); }

  const updates = names
    .filter((n) => n !== '`created_at`' && n !== '`updated_at`')
    .map((n) => n + '=VALUES(' + n + ')');
  if (hasUpdated) updates.push('updated_at=NOW()');

  const sql =
    'INSERT INTO `' + table + '` (' + names.join(',') + ') VALUES (' + marks.join(',') + ') ' +
    'ON DUPLICATE KEY UPDATE ' + updates.join(',');
  await conn.execute(sql, params);
  return names.length;
}

(async () => {
  let conn;
  try {
    conn = await mysql.createConnection(cfg);
    console.log('[funquiz] connected ' + cfg.host + ':' + cfg.port + '/' + cfg.database);

    const before = await readState(conn);
    console.log('[funquiz] BEFORE quizzes  :', before.quizzes + '/3', before.quizDetail);
    console.log('[funquiz] BEFORE questions:', before.questions);
    console.log('[funquiz] BEFORE badges   :', before.badges);

    if (dryRun) {
      console.log('[funquiz] DRY_RUN=1, no changes applied.');
      await conn.end();
      return;
    }

    await conn.beginTransaction();

    for (const q of QUIZZES) {
      const row = { ...q, scoring_rule: q.scoring_rule };
      const n = await upsertRow(conn, 'biz_quiz', row, ['scoring_rule']);
      console.log('[funquiz] UPSERT quiz ' + q.quiz_id + ' (' + q.name + ') cols=' + n);
    }

    for (const q of QUESTIONS) {
      await upsertRow(conn, 'biz_quiz_question', { ...q, reverse: q.reverse ? 1 : 0 }, ['options']);
    }
    console.log('[funquiz] UPSERT questions ' + QUESTIONS.length + ' rows');

    for (const b of BADGES) {
      await upsertRow(conn, 'biz_badge_def', b);
      console.log('[funquiz] UPSERT badge ' + b.badge_key + ' (' + b.name + ')');
    }

    await conn.commit();

    const after = await readState(conn);
    console.log('[funquiz] AFTER  quizzes  :', after.quizzes + '/3', after.quizDetail);
    console.log('[funquiz] AFTER  questions:', after.questions);
    console.log('[funquiz] AFTER  badges   :', after.badges);
    console.log('[funquiz] DONE. 无需重启服务；小程序下拉刷新列表即可看到。');
    await conn.end();
  } catch (e) {
    if (conn) { try { await conn.rollback(); await conn.end(); } catch {} }
    console.error('[funquiz] FAILED:', e.message);
    process.exitCode = 1;
  }
})();
