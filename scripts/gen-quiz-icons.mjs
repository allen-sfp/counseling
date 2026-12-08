/**
 * 拾光心理 · 测评 / 人群分类图标生成器
 * 统一「俏皮趣味风」：柔和渐变圆角底 + 主题图形 + 可爱表情 + 闪光点缀
 * 输出：apps/customer/src/static/quiz-icons/{id}.svg
 *   - 16 套测评：id = quizId
 *   - 5 个人群分类：id = teen_growth / youth_launch / career_energy / mom_time / silver_years
 *
 * 用法：node scripts/gen-quiz-icons.mjs
 * 以后要换风格，只改这里再跑一次即可，全部图标保持严格统一。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'apps', 'customer', 'src', 'static', 'quiz-icons');
mkdirSync(OUT, { recursive: true });

/* ---------- 通用零件 ---------- */
// 可爱表情：眼睛 + 腮红 + 嘴。cx/cy 为脸中心，r 为脸半径
function face(cx, cy, r, mood = 'happy') {
  const eyeY = cy - r * 0.12;
  const dx = r * 0.34;
  const eyeR = Math.max(3, r * 0.075);
  const eyes =
    mood === 'wink'
      ? `<path d="M${cx - dx - 5} ${eyeY} q5 -6 10 0" fill="none" stroke="#4A3B6B" stroke-width="3.5" stroke-linecap="round"/>
         <circle cx="${cx + dx}" cy="${eyeY}" r="${eyeR}" fill="#4A3B6B"/>`
      : mood === 'sleepy'
        ? `<path d="M${cx - dx - 6} ${eyeY} q6 6 12 0" fill="none" stroke="#4A3B6B" stroke-width="3.5" stroke-linecap="round"/>
           <path d="M${cx + dx - 6} ${eyeY} q6 6 12 0" fill="none" stroke="#4A3B6B" stroke-width="3.5" stroke-linecap="round"/>`
        : `<circle cx="${cx - dx}" cy="${eyeY}" r="${eyeR}" fill="#4A3B6B"/>
           <circle cx="${cx + dx}" cy="${eyeY}" r="${eyeR}" fill="#4A3B6B"/>`;
  const blush = `<ellipse cx="${cx - r * 0.62}" cy="${cy + r * 0.18}" rx="${r * 0.16}" ry="${r * 0.1}" fill="#F49AB2" opacity=".65"/>
                 <ellipse cx="${cx + r * 0.62}" cy="${cy + r * 0.18}" rx="${r * 0.16}" ry="${r * 0.1}" fill="#F49AB2" opacity=".65"/>`;
  const mouthY = cy + r * 0.26;
  const mouth =
    mood === 'sad'
      ? `<path d="M${cx - 9} ${mouthY + 6} q9 -10 18 0" fill="none" stroke="#4A3B6B" stroke-width="3.5" stroke-linecap="round"/>`
      : mood === 'wow'
        ? `<ellipse cx="${cx}" cy="${mouthY}" rx="5" ry="7" fill="#4A3B6B"/>`
        : `<path d="M${cx - 10} ${mouthY} q10 12 20 0" fill="none" stroke="#4A3B6B" stroke-width="3.5" stroke-linecap="round"/>`;
  return `${eyes}${blush}${mouth}`;
}
// 星星闪光
function sparkle(x, y, s, c = '#fff') {
  return `<path d="M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z" fill="${c}" opacity=".85"/>`;
}

const SHELL = (bg1, bg2, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
<rect x="6" y="6" width="188" height="188" rx="46" fill="url(#g)"/>
${body}
</svg>`;

/* ---------- 16 套测评主题 ---------- */
const icons = [
  {
    id: 'mood_weather', name: '情绪天气', bg: ['#C9D8F5', '#8FA9E8'],
    body: () => `
      <circle cx="140" cy="60" r="22" fill="#FBD46D"/>
      <g stroke="#FBD46D" stroke-width="4" stroke-linecap="round"><path d="M140 26v8M140 86v8M106 60h8M166 60h8M116 36l6 6M158 78l6 6M164 36l-6 6M122 78l-6 6"/></g>
      <ellipse cx="94" cy="104" rx="52" ry="38" fill="#fff"/>
      <circle cx="66" cy="92" r="26" fill="#fff"/><circle cx="120" cy="94" r="22" fill="#fff"/>
      ${face(94, 104, 34, 'happy')}
      <path d="M74 148 q4 12 0 20M96 150 q4 12 0 20M118 148 q4 12 0 20" stroke="#8FB8F0" stroke-width="6" stroke-linecap="round" fill="none"/>
      ${sparkle(160, 140, 9)}`,
  },
  {
    id: 'personality_seed', name: '治愈系人格', bg: ['#D8EFD0', '#A8D99A'],
    body: () => `
      <ellipse cx="100" cy="168" rx="46" ry="10" fill="#7FB86F" opacity=".5"/>
      <path d="M100 158 C74 158 66 128 78 110 C88 96 112 96 122 110 C134 128 126 158 100 158Z" fill="#F6D98A"/>
      ${face(100, 132, 26, 'happy')}
      <path d="M100 96 q-4 -26 12 -38 q-2 22 -12 38Z" fill="#6FBF73"/>
      <path d="M100 100 q6 -24 28 -28 q-10 20 -28 28Z" fill="#8FD48A"/>
      ${sparkle(150, 60, 10)} ${sparkle(48, 78, 7)}`,
  },
  {
    id: 'love_temperature', name: '恋爱温度', bg: ['#FBD9E2', '#F4A9BF'],
    body: () => `
      <path d="M100 158 C60 128 44 108 44 84 C44 62 62 50 82 50 C92 50 98 55 100 62 C102 55 108 50 118 50 C138 50 156 62 156 84 C156 108 140 128 100 158Z" fill="#FFF"/>
      ${face(100, 92, 30, 'happy')}
      <rect x="92" y="122" width="16" height="42" rx="8" fill="#F2809E"/>
      <circle cx="100" cy="168" r="13" fill="#F2809E"/>
      ${sparkle(150, 50, 8)} ${sparkle(44, 150, 7)}`,
  },
  {
    id: 'social_battery', name: '社交电量', bg: ['#FFE3C2', '#F7BE7E'],
    body: () => `
      <rect x="46" y="58" width="100" height="88" rx="20" fill="#FFF"/>
      <rect x="146" y="86" width="12" height="32" rx="6" fill="#FFF"/>
      <rect x="56" y="110" width="80" height="26" rx="10" fill="#7DD39B"/>
      <rect x="56" y="110" width="58" height="26" rx="10" fill="#4FBF7E"/>
      ${face(96, 88, 24, 'wink')}
      ${sparkle(158, 58, 9)} ${sparkle(38, 128, 7)}`,
  },
  {
    id: 'career_style', name: '职场风格', bg: ['#D6DEF5', '#A9BDE8'],
    body: () => `
      <rect x="52" y="104" width="96" height="60" rx="14" fill="#FFF"/>
      <path d="M84 104 q16 -22 32 0" fill="#FFF"/>
      <rect x="60" y="122" width="80" height="10" rx="5" fill="#7C8FD6"/>
      <path d="M94 98 l6 12 6 -12 -6 -6Z" fill="#F4B942"/>
      <circle cx="76" cy="88" r="4" fill="#5A6BB8"/><circle cx="124" cy="88" r="4" fill="#5A6BB8"/>
      ${sparkle(150, 74, 9)} ${sparkle(46, 74, 7)}`,
  },
  {
    id: 'FAMAPGAR', name: '家庭关怀度', bg: ['#FBE0CF', '#F3B68F'],
    body: () => `
      <path d="M100 46 L156 92 H136 V158 H64 V92 H44Z" fill="#FFF"/>
      <rect x="86" y="112" width="28" height="46" rx="6" fill="#E89A6C"/>
      <circle cx="100" cy="76" r="6" fill="#E89A6C"/>
      <circle cx="78" cy="128" r="11" fill="#F6C99B"/>${face(78, 128, 9, 'happy')}
      <circle cx="122" cy="128" r="11" fill="#F6C99B"/>${face(122, 128, 9, 'happy')}
      ${sparkle(150, 44, 8)}`,
  },
  {
    id: 'PSS10', name: '压力知觉', bg: ['#E4DAF6', '#BCA9E8'],
    body: () => `
      <circle cx="100" cy="106" r="52" fill="#FFF"/>
      ${face(100, 106, 46, 'wow')}
      <path d="M62 62 q-10 -18 4 -26 q-2 16 6 22" fill="#8E7BC9"/>
      <path d="M138 62 q10 -18 -4 -26 q2 16 -6 22" fill="#8E7BC9"/>
      <path d="M70 158 q6 -10 12 0M100 162 q6 -10 12 0M130 158 q6 -10 12 0" stroke="#8E7BC9" stroke-width="5" stroke-linecap="round" fill="none"/>
      ${sparkle(46, 96, 8)}`,
  },
  {
    id: 'PHQ9', name: '抑郁自评', bg: ['#CFD9E8', '#9AAEC8'],
    body: () => `
      <ellipse cx="100" cy="88" rx="50" ry="34" fill="#FFF"/>
      <circle cx="72" cy="80" r="26" fill="#FFF"/><circle cx="126" cy="80" r="24" fill="#FFF"/>
      ${face(100, 88, 32, 'sleepy')}
      <path d="M76 128 q4 12 0 22M100 130 q4 12 0 22M124 128 q4 12 0 22" stroke="#A8BCD8" stroke-width="6" stroke-linecap="round" fill="none"/>
      <circle cx="150" cy="44" r="16" fill="#F6E3A8" opacity=".9"/>
      ${sparkle(42, 140, 7)}`,
  },
  {
    id: 'GAD7', name: '焦虑自评', bg: ['#F9E1C8', '#EFB98A'],
    body: () => `
      <path d="M100 60 C140 60 156 84 148 112 C142 134 118 150 100 150 C82 150 58 134 52 112 C44 84 60 60 100 60Z" fill="#FFF"/>
      <path d="M76 74 q10 16 0 30 q-8 14 4 30M124 74 q-10 16 0 30 q8 14 -4 30" stroke="#E39B62" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
      ${face(100, 106, 38, 'wow')}
      ${sparkle(50, 60, 8)} ${sparkle(152, 146, 7)}`,
  },
  {
    id: 'K10', name: '心理困扰', bg: ['#D9D4EE', '#AFA6DA'],
    body: () => `
      <circle cx="100" cy="104" r="52" fill="#FFF"/>
      <path d="M100 104 m-38 0 a38 38 0 1 1 76 0 a30 30 0 1 1 -60 0 a22 22 0 1 1 44 0 a14 14 0 1 1 -28 0" fill="none" stroke="#9C8FD0" stroke-width="6" stroke-linecap="round"/>
      ${face(100, 104, 34, 'sad')}
      ${sparkle(46, 60, 9)}`,
  },
  {
    id: 'DASS21', name: '抑郁焦虑压力', bg: ['#FADCE6', '#EBA7BE'],
    body: () => `
      <circle cx="66" cy="80" r="26" fill="#FFF"/>${face(66, 80, 22, 'sad')}
      <circle cx="134" cy="80" r="26" fill="#FFF"/>${face(134, 80, 22, 'wow')}
      <circle cx="100" cy="132" r="28" fill="#FFF"/>${face(100, 132, 24, 'sleepy')}
      ${sparkle(100, 52, 8)}`,
  },
  {
    id: 'CESD', name: '流调中心抑郁', bg: ['#D3DCEC', '#9FB2CC'],
    body: () => `
      <path d="M124 44 a30 30 0 1 0 26 44 a26 26 0 1 1 -26 -44Z" fill="#F7E6A8"/>
      <ellipse cx="90" cy="104" rx="42" ry="34" fill="#FFF"/>
      ${face(90, 104, 36, 'sleepy')}
      <circle cx="150" cy="120" r="3" fill="#FFF" opacity=".8"/><circle cx="44" cy="66" r="3" fill="#FFF" opacity=".8"/>
      ${sparkle(146, 74, 7)}`,
  },
  {
    id: 'CBI', name: '职业倦怠', bg: ['#E0DED6', '#B9B4A6'],
    body: () => `
      <rect x="52" y="56" width="96" height="88" rx="20" fill="#FFF"/>
      <rect x="148" y="84" width="12" height="32" rx="6" fill="#FFF"/>
      <rect x="62" y="112" width="76" height="24" rx="8" fill="#E6E2D6"/>
      ${face(100, 88, 24, 'sleepy')}
      <path d="M78 40 q8 -12 18 -4" stroke="#9E9782" stroke-width="4" fill="none" stroke-linecap="round"/>
      ${sparkle(158, 52, 7)}`,
  },
  {
    id: 'AUDIT', name: '酒精使用筛查', bg: ['#F3DFC9', '#DDB58C'],
    body: () => `
      <path d="M70 56 H130 L122 150 q-2 10 -12 10 H84 q-10 0 -12 -10Z" fill="#FFF"/>
      <path d="M74 100 H126 L122 150 q-2 10 -12 10 H84 q-10 0 -12 -10Z" fill="#F0B86A"/>
      <ellipse cx="100" cy="56" rx="30" ry="9" fill="#F6CF96"/>
      ${face(100, 112, 24, 'wink')}
      ${sparkle(150, 60, 8)}`,
  },
  {
    id: 'MSPSS', name: '领悟社会支持', bg: ['#D5EEDD', '#9FD8B6'],
    body: () => `
      <path d="M100 152 C62 124 48 106 48 84 C48 64 64 54 82 54 C92 54 98 59 100 66 C102 59 108 54 118 54 C136 54 152 64 152 84 C152 106 138 124 100 152Z" fill="#FFF"/>
      ${face(100, 92, 28, 'happy')}
      <path d="M54 144 q-16 -6 -22 -20M146 144 q16 -6 22 -20" stroke="#5FB68A" stroke-width="8" fill="none" stroke-linecap="round"/>
      ${sparkle(150, 46, 9)} ${sparkle(48, 46, 7)}`,
  },
  {
    id: 'RAS', name: '关系评估', bg: ['#F6DCE6', '#E3A2BC'],
    body: () => `
      <circle cx="76" cy="104" r="34" fill="#FFF"/>
      <circle cx="124" cy="104" r="34" fill="#FFF"/>
      <path d="M84 78 q16 -14 32 0" stroke="#D982A6" stroke-width="6" fill="none" stroke-linecap="round"/>
      ${face(76, 104, 28, 'happy')}
      ${face(124, 104, 28, 'happy')}
      <path d="M100 138 l-5 -9 5 -9 5 9Z" fill="#D982A6"/>
      ${sparkle(100, 46, 10)}`,
  },
];

/* ---------- 5 个人生阶段人群分类 ---------- */
const audienceIcons = [
  {
    id: 'teen_growth', name: '少年成长', bg: ['#CDEFDF', '#93D8B6'],
    body: () => `
      <ellipse cx="100" cy="170" rx="46" ry="9" fill="#6FBE97" opacity=".5"/>
      <path d="M100 158 V104" stroke="#5FA982" stroke-width="8" stroke-linecap="round"/>
      <path d="M100 132 q-30 -6 -34 -30 q30 -2 34 22Z" fill="#7CCB9A"/>
      <path d="M100 122 q28 -8 32 -30 q-28 0 -32 22Z" fill="#A6E0B9"/>
      <circle cx="100" cy="86" r="34" fill="#FFF"/>
      ${face(100, 86, 30, 'wink')}
      ${sparkle(156, 62, 9)} ${sparkle(44, 78, 7)}`,
  },
  {
    id: 'youth_launch', name: '青春启航', bg: ['#CFE3F8', '#93BEEC'],
    body: () => `
      <path d="M46 138 l36 -34 22 16 44 -52 6 6 -48 58 20 14 -34 18Z" fill="#FFF"/>
      <circle cx="148" cy="70" r="18" fill="#FBD46D"/>
      <path d="M148 40v8M148 92v8M118 70h8M170 70h8" stroke="#FBD46D" stroke-width="4" stroke-linecap="round"/>
      <circle cx="70" cy="70" r="22" fill="#FFF"/>${face(70, 70, 18, 'wow')}
      ${sparkle(150, 132, 9)} ${sparkle(44, 118, 7)}`,
  },
  {
    id: 'career_energy', name: '职场能量', bg: ['#FBE0CF', '#F3B48C'],
    body: () => `
      <rect x="56" y="62" width="88" height="92" rx="18" fill="#FFF"/>
      <path d="M78 62 v-10 q0 -8 8 -8 h28 q8 0 8 8 v10" fill="none" stroke="#FFF" stroke-width="7"/>
      <rect x="66" y="86" width="68" height="14" rx="7" fill="#F0AE86"/>
      <rect x="66" y="110" width="46" height="12" rx="6" fill="#F7D4BC"/>
      ${face(100, 136, 26, 'wink')}
      <path d="M150 70 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2Z" fill="#F5A94E"/>
      ${sparkle(44, 140, 8)}`,
  },
  {
    id: 'mom_time', name: '妈妈时光', bg: ['#FADCE8', '#EFACCB'],
    body: () => `
      <path d="M100 150 C58 122 44 100 44 80 C44 60 60 50 78 50 C90 50 98 56 100 66 C104 56 112 50 124 50 C142 50 156 60 156 80 C156 100 142 122 100 150Z" fill="#FFF"/>
      ${face(100, 90, 30, 'happy')}
      <circle cx="68" cy="52" r="14" fill="#F49AB2"/>${face(68, 52, 11, 'happy')}
      ${sparkle(152, 48, 9)} ${sparkle(44, 132, 7)}`,
  },
  {
    id: 'silver_years', name: '银发岁月', bg: ['#F8EBCB', '#EBCB86'],
    body: () => `
      <circle cx="100" cy="102" r="42" fill="#FFF"/>
      ${face(100, 102, 36, 'happy')}
      <path d="M62 92 q38 -30 76 0" fill="none" stroke="#E3C58A" stroke-width="8" stroke-linecap="round"/>
      <circle cx="80" cy="94" r="12" fill="none" stroke="#C9A24E" stroke-width="4"/>
      <circle cx="120" cy="94" r="12" fill="none" stroke="#C9A24E" stroke-width="4"/>
      <path d="M92 94h16" stroke="#C9A24E" stroke-width="4"/>
      <path d="M56 92 q-8 -4 -12 -14M144 92 q8 -4 12 -14" stroke="#E3C58A" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${sparkle(160, 140, 9)} ${sparkle(40, 140, 7)}`,
  },
];

for (const it of [...icons, ...audienceIcons]) {
  const svg = SHELL(it.bg[0], it.bg[1], it.body());
  writeFileSync(join(OUT, `${it.id}.svg`), svg, 'utf8');
  console.log(`✓ ${it.id}.svg  (${it.name})`);
}
console.log(`\n共生成 ${icons.length + audienceIcons.length} 个图标 → ${OUT}`);
