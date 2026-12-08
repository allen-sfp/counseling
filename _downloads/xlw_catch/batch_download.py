# -*- coding: utf-8 -*-
"""
批量下载第三方小程序「心理测试题测评」全部量表题目
数据源:
  - 列表: list.php -> 分类 / 量表代码 / 名称
  - 题目: tm.php?id=<固定ID>&lj=<代码>&xcx=xl
用途: 仅作竞品题库结构研究/参考，禁止直接商用搬运。
"""
import json
import os
import re
import time
import urllib.request
import urllib.error

BASE = "https://xlw9.cn/qqxcx/Assets/xcx/xl"
FIXED_ID = "odtRL5KtcL3xzIwbkAMaoEFJJxxE"
HERE = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(HERE, "raw")

LIST_URL = f"{BASE}/list.php?lj=jl5&xcx=xl"
DELAY = 0.6  # 每次请求间隔，避免对对方服务器造成压力

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/120.0 Safari/537.36 MicroMessenger/8.0",
    "Referer": "https://xlw9.cn/",
}


def fetch(url, retries=2, timeout=15):
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode("utf-8", errors="replace")
        except Exception as e:  # noqa
            last = e
            if attempt < retries:
                time.sleep(1.0 * (attempt + 1))
    raise last


def clean_json(text):
    """去掉 PHP Warning / HTML 噪声，截取第一个 JSON 对象"""
    text = text.strip()
    # 去掉 <br /> / <b>...</b> 与 Warning 行
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    lines = [ln for ln in text.splitlines() if not re.search(r"Warning|failed to open stream|on line|\brequire_once\b", ln)]
    text = "\n".join(lines).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    candidate = text[start:end + 1]
    try:
        return json.loads(candidate)
    except Exception:
        # 尝试只取最内层 {...}（保险）
        return None


def main():
    os.makedirs(RAW_DIR, exist_ok=True)

    print("[1/3] 读取列表 ...")
    list_text = fetch(LIST_URL)
    with open(os.path.join(HERE, "list.json"), "w", encoding="utf-8") as f:
        f.write(list_text)
    catalog = json.loads(list_text)

    items = []
    for category, scales in catalog.items():
        if category == "客服说明" or not isinstance(scales, dict):
            continue
        for code, name in scales.items():
            items.append({"category": category, "code": code, "name": name})
    print(f"      共 {len(items)} 个量表, {len(catalog) - 1} 个分类")

    print("[2/3] 批量下载题目 ...")
    results = []
    ok = 0
    fail = 0
    for i, item in enumerate(items, 1):
        code = item["code"]
        url = f"{BASE}/tm.php?id={FIXED_ID}&lj={code}&xcx=xl"
        raw_path = os.path.join(RAW_DIR, f"{code}.json")
        rec = dict(item)
        rec["url"] = url
        try:
            text = fetch(url)
            with open(raw_path, "w", encoding="utf-8") as f:
                f.write(text)
            data = clean_json(text)
            if data and isinstance(data.get("tm"), list) and len(data["tm"]) > 0:
                rec["status"] = "ok"
                rec["questionCount"] = len(data["tm"])
                rec["optionCount"] = len(data.get("xx", [])) if isinstance(data.get("xx"), list) else 0
                rec["hasScoring"] = bool(data.get("ms") not in (None, "", "0")) or "ms" in data
                ok += 1
                print(f"  [{i:2d}/{len(items)}] OK  {code:6s} {item['name'][:22]:24s} {rec['questionCount']:3d}题")
            else:
                rec["status"] = "empty"
                rec["questionCount"] = 0
                fail += 1
                print(f"  [{i:2d}/{len(items)}] EMPTY {code:6s} {item['name'][:22]:24s} -> {text[:60]!r}")
        except Exception as e:  # noqa
            rec["status"] = "error"
            rec["error"] = str(e)
            fail += 1
            print(f"  [{i:2d}/{len(items)}] ERR  {code:6s} {item['name'][:22]:24s} -> {e}")
        results.append(rec)
        time.sleep(DELAY)

    print("[3/3] 汇总输出 ...")
    out = {
        "source": "第三方小程序「心理测试题测评」抓包接口",
        "listUrl": LIST_URL,
        "questionUrlTemplate": f"{BASE}/tm.php?id={FIXED_ID}&lj={{code}}&xcx=xl",
        "notice": "仅供研究/参考，题目版权归原权利方所有，禁止直接商用搬运。",
        "total": len(items),
        "success": ok,
        "failed": fail,
        "items": results,
    }
    with open(os.path.join(HERE, "catalog_result.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    print(f"完成: 成功 {ok} / 失败 {fail} / 总计 {len(items)}")
    print(f"原始题目: {RAW_DIR}")
    print(f"汇总索引: {os.path.join(HERE, 'catalog_result.json')}")


if __name__ == "__main__":
    main()
