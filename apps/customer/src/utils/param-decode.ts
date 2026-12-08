/**
 * URL 参数容错解码（v0.7.19）。
 *
 * 背景：小程序页面跳转传中文时，发送端常做 encodeURIComponent，
 * 而平台 onLoad(options) 是否自动解码、解几次，因端/基础库而异。
 * 裸用 decodeURIComponent 有两个坑：
 *   1. 参数已是中文（平台解过）时再解——纯中文幂等，但文案含孤立 %（如「50%」）会抛 URIError，
 *      导致整段 onLoad 中断，后续字段全部赋值失败；
 *   2. 二次编码（%25E4%25BD%25A0）只解一次仍是编码串，页面显示 %E4%BD%A0 乱码。
 *
 * 策略：只在值里出现合法 %XX 序列时才解码；解码失败或无变化即停止；
 * 最多解 3 层，兼容「平台解码 + 业务编码」叠加。纯中文/含孤立% 原样返回，绝不抛错。
 */
export function safeDecodeParam(value: string | undefined | null): string {
  if (!value) return '';
  let out = value;
  for (let i = 0; i < 3; i += 1) {
    if (!/%[0-9A-Fa-f]{2}/.test(out)) break;
    try {
      const next = decodeURIComponent(out);
      if (next === out) break;
      out = next;
    } catch {
      // v0.7.20：整串解码失败时，退化为「逐段解码」——
      // 形如 %K10%20%E5%87%AF...（字面 % 与合法转义混排）整体 decode 会抛错，
      // 但其中 %20、%E5%87%AF 等合法转义应被还原。
      const repaired = decodeSegments(out);
      if (repaired === out) break;
      out = repaired;
    }
  }
  return out;
}

/**
 * 逐段解码：只替换合法的 %XX 序列，非法的裸 % 原样保留。
 * 用于修复「字面 % + 合法编码混排」的串（如 %K10%20%E5%87%AF）。
 */
function decodeSegments(value: string): string {
  // 连续 %XX 必须整段一起解（UTF-8 中文是多字节，如 %E5%87%AF=凯，拆开解不出）
  return value.replace(/(?:%[0-9A-Fa-f]{2})+/g, (seg) => {
    try {
      return decodeURIComponent(seg);
    } catch {
      return seg;
    }
  });
}
