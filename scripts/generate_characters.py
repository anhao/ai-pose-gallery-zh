#!/usr/bin/env python3
"""
Batch-generate original character reference cards (outfit 3-view + breakdown sheets)
using OpenAI-compatible GPT Image API (e.g. gpt-image-2.6-cf / gpt-image-2.6-free),
convert them to WebP (full + thumb), and write data/character-zh.json & data/character-meta-zh.json.

Features:
- Checkpoint resume (skips existing valid WebP pairs unless --overwrite)
- Exponential backoff retries on transient HTTP/network errors
- Incremental index refresh every 50 newly generated cards
- Post-run completeness verification
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
ROSTER_PATH = ROOT / "data" / "character-roster.json"
OUT_JSON_PATH = ROOT / "data" / "character-zh.json"
OUT_META_PATH = ROOT / "data" / "character-meta-zh.json"
IMG_DIR = ROOT / "img" / "character"
THUMB_DIR = ROOT / "thumbs" / "character"

DEFAULT_BASE_URL = "https://link-ai.cc/v1/images/generations"
DEFAULT_MODEL = "gpt-image-2.6-cf"


def build_prompt(item: dict[str, Any]) -> str:
    is_anime = item.get("画风") == "二次元"
    style_header = (
        "创作一张横版 3:2 的成年原创二次元角色套装参考设定图，目标 2K 高清；顶级日系商业游戏原画与角色画册质感（精致干净的赛璐璐与厚涂结合画风，非真实照片），浅灰暖白无缝干净背景，均匀柔和无杂光。"
        if is_anime
        else "创作一张横版 3:2 的成年原创角色套装参考图，目标 2K 高清；干净的高端服装目录 / 时尚画册棚拍质感，浅灰暖白无缝摄影棚背景，柔和均匀的棚拍光。"
    )
    outfit_lines = "\n".join(f"  {i + 1}. {line}" for i, line in enumerate(item["服装细节"]))
    module_lines = "\n".join(f"- {m}" for m in item["拆解模块"])
    module_titles = "、".join(f"“{m.split('（')[0].strip()}”" for m in item["拆解模块"])
    palette_hint = "、".join(item.get("色卡", []))

    return f"""{style_header}

【版式】
左侧约 55% 放同一角色的正面、侧面、背面三张完整全身站姿，完整呈现从头顶到鞋底的套装、袜饰与鞋履，三张图等高、站姿自然放松、双脚落地；
右侧约 45% 放同一套装的拆解、局部细节与色卡，排成整齐清晰的细边框模块网格。

【原创角色设定（只作为外观依据，文字档案不印在画面）】
- 性别与年龄：{item["年龄"]} 岁成年{item["性别"]}性，身高 {item["身高"]}，匀称协调体型
- 外貌与妆发：{item["外貌描述"]}
- 完整套装穿搭（左侧三视图与右侧拆解必须 100% 一致）：
{outfit_lines}

【右侧拆解模块（必须与左侧穿着完全一致）】
{module_lines}

【严格约束】
- 左侧三张图必须是同一个人的正面、侧面、背面完整全身，同一张脸、同一发型、同一套服装，不得出现第二个人、重复人物、错误手指或多余肢体。
- 右侧只放服装、鞋袜、套装配饰、面料和色卡；服装展示全部采用纯浮空隐形人台（无任何塑料假人躯干、脖颈或腿部）；不要人体比例线稿、身高尺、人体五官或皮肤特写、表情格。
- 每个模块仅保留左上角一个简短清晰的中文无衬线大标题（依次为：{module_titles}），图片底部不要添加任何注释小字；配色色卡为 5 个干净纯色块（参考主色：{palette_hint}），色块旁不印文字。
- 无水印、无 logo、无品牌标、无乱码；不要出现手机、包、杯子、工牌等手持杂物。
- 成年人，完整着装，自然健康。"""


def call_image_api(
    base_url: str,
    api_key: str,
    model: str,
    prompt: str,
    size: str,
    timeout: int = 240,
) -> bytes:
    body = {
        "model": model,
        "prompt": prompt,
        "size": size,
        "n": 1,
    }
    req = urllib.request.Request(
        base_url,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "curl/8.7.1",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.load(resp)

    items = data.get("data", [])
    if not items:
        raise RuntimeError(f"Empty data response: {json.dumps(data, ensure_ascii=False)[:300]}")
    first = items[0]
    if first.get("b64_json"):
        return base64.b64decode(first["b64_json"])
    if first.get("url"):
        req2 = urllib.request.Request(first["url"], headers={"User-Agent": "curl/8.7.1"})
        with urllib.request.urlopen(req2, timeout=90) as r2:
            return r2.read()
    raise RuntimeError(f"Unexpected item format: {json.dumps(first, ensure_ascii=False)[:300]}")


def read_webp_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise RuntimeError(f"Invalid WebP file: {path}")
    chunk = data[12:16]
    if chunk == b"VP8X":
        w = int.from_bytes(data[24:27], "little") + 1
        h = int.from_bytes(data[27:30], "little") + 1
        return w, h
    if chunk == b"VP8 ":
        w = int.from_bytes(data[26:28], "little") & 0x3FFF
        h = int.from_bytes(data[28:30], "little") & 0x3FFF
        return w, h
    if chunk == b"VP8L":
        bits = int.from_bytes(data[21:25], "little")
        w = (bits & 0x3FFF) + 1
        h = ((bits >> 14) & 0x3FFF) + 1
        return w, h
    raise RuntimeError(f"Unsupported WebP chunk {chunk!r} in {path}")


def is_valid_webp(path: Path, min_bytes: int = 5000) -> bool:
    if not path.exists() or path.stat().st_size < min_bytes:
        return False
    try:
        w, h = read_webp_size(path)
        return w > 100 and h > 100
    except Exception:
        return False


def save_webp_pair(raw_bytes: bytes, char_id: str) -> tuple[int, int, int]:
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    THUMB_DIR.mkdir(parents=True, exist_ok=True)

    ext = ".jpg" if raw_bytes[:2] == b"\xff\xd8" else ".png"
    full_path = IMG_DIR / f"{char_id}.webp"
    thumb_path = THUMB_DIR / f"{char_id}.webp"
    full_tmp = IMG_DIR / f".{char_id}.tmp.webp"
    thumb_tmp = THUMB_DIR / f".{char_id}.tmp.webp"

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(raw_bytes)
        tmp_path = Path(tmp.name)

    try:
        subprocess.run(
            ["cwebp", "-quiet", "-q", "90", "-m", "6", str(tmp_path), "-o", str(full_tmp)],
            check=True,
        )
        subprocess.run(
            ["cwebp", "-quiet", "-q", "82", "-m", "6", "-resize", "600", "0", str(tmp_path), "-o", str(thumb_tmp)],
            check=True,
        )
        full_tmp.replace(full_path)
        thumb_tmp.replace(thumb_path)
    finally:
        tmp_path.unlink(missing_ok=True)
        full_tmp.unlink(missing_ok=True)
        thumb_tmp.unlink(missing_ok=True)

    width, height = read_webp_size(full_path)
    return width, height, full_path.stat().st_size


def generate_one(
    item: dict[str, Any],
    base_url: str,
    api_key: str,
    model: str,
    size: str,
    overwrite: bool,
    retries: int = 4,
) -> tuple[str, str, bool]:
    char_id = item["id"]
    full_path = IMG_DIR / f"{char_id}.webp"
    thumb_path = THUMB_DIR / f"{char_id}.webp"

    if not overwrite and is_valid_webp(full_path, 20000) and is_valid_webp(thumb_path, 3000):
        return char_id, f"SKIP {char_id}", False

    prompt = build_prompt(item)
    last_err = ""
    for attempt in range(1, retries + 2):
        t0 = time.time()
        try:
            raw = call_image_api(base_url, api_key, model, prompt, size)
            w, h, nbytes = save_webp_pair(raw, char_id)
            elapsed = time.time() - t0
            return (
                char_id,
                f"OK {char_id} ({item['姓名']} · {item['分类']}) {w}x{h} {nbytes // 1024}KB in {elapsed:.1f}s",
                True,
            )
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")[:300]
            last_err = f"HTTP {e.code}: {err_body}"
            if e.code == 400 and size == "3:2" and "1536x1024" in err_body:
                size = "1536x1024"
                continue
            if e.code in (401, 403):
                # Hard auth/quota failure: don't burn retries blindly
                break
        except Exception as e:
            last_err = str(e)
        if attempt <= retries:
            time.sleep(min(20, 2 * (2 ** (attempt - 1))))

    return char_id, f"FAIL {char_id} ({item['姓名']} · {item['分类']}): {last_err}", False


def write_gallery_index(roster: list[dict[str, Any]]) -> int:
    records: list[dict[str, Any]] = []
    cat_counts: dict[str, int] = {}
    style_counts: dict[str, int] = {}
    gender_counts: dict[str, int] = {}

    for item in roster:
        char_id = item["id"]
        full_path = IMG_DIR / f"{char_id}.webp"
        thumb_path = THUMB_DIR / f"{char_id}.webp"
        if not is_valid_webp(full_path, 20000) or not is_valid_webp(thumb_path, 3000):
            continue

        w, h = read_webp_size(full_path)
        nbytes = full_path.stat().st_size

        cat = item["分类"]
        style = item["画风"]
        gender = item["性别"]
        cat_counts[cat] = cat_counts.get(cat, 0) + 1
        style_counts[style] = style_counts.get(style, 0) + 1
        gender_counts[gender] = gender_counts.get(gender, 0) + 1

        tags = item.get("标签", [])
        search_text = " ".join(
            [
                char_id,
                item["姓名"],
                gender,
                style,
                cat,
                item["发型"],
                item["标题"],
                item["穿搭摘要"],
                *tags,
            ]
        )
        records.append(
            {
                "id": char_id,
                "姓名": item["姓名"],
                "性别": gender,
                "年龄": item["年龄"],
                "身高": item["身高"],
                "画风": style,
                "分类": cat,
                "发型": item["发型"],
                "标题": item["标题"],
                "标签": tags,
                "穿搭摘要": item["穿搭摘要"],
                "色卡": item.get("色卡", []),
                "宽": w,
                "高": h,
                "字节数": nbytes,
                "缩略图": f"thumbs/character/{char_id}.webp",
                "原图": f"img/character/{char_id}.webp",
                "检索": search_text,
            }
        )

    tmp_json = OUT_JSON_PATH.with_suffix(".json.tmp")
    tmp_meta = OUT_META_PATH.with_suffix(".json.tmp")
    tmp_json.write_text(json.dumps(records, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    meta = {
        "total": len(records),
        "分类列表": list(cat_counts.keys()),
        "各分类数量": cat_counts,
        "画风列表": list(style_counts.keys()),
        "各画风数量": style_counts,
        "性别列表": list(gender_counts.keys()),
        "各性别数量": gender_counts,
    }
    tmp_meta.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp_json.replace(OUT_JSON_PATH)
    tmp_meta.replace(OUT_META_PATH)
    return len(records)


def main() -> int:
    parser = argparse.ArgumentParser(description="Batch generate original character cards.")
    parser.add_argument("--base-url", default=os.environ.get("LINKAI_BASE_URL", DEFAULT_BASE_URL))
    parser.add_argument("--api-key", default=os.environ.get("LINKAI_API_KEY", ""))
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--size", default=None, help="Override size (default: 1536x1024 for -free, 3:2 otherwise)")
    parser.add_argument("--ids", default="", help="Comma-separated IDs to generate")
    parser.add_argument("--start", type=int, default=0, help="Start slice index in roster")
    parser.add_argument("--limit", type=int, default=0, help="Max items to process (0 = all)")
    parser.add_argument("--concurrency", type=int, default=8)
    parser.add_argument("--retries", type=int, default=4)
    parser.add_argument("--overwrite", action="store_true")
    parser.add_argument("--index-only", action="store_true", help="Only rebuild character-zh.json from existing images")
    args = parser.parse_args()

    roster = json.loads(ROSTER_PATH.read_text(encoding="utf-8"))
    if args.index_only:
        total = write_gallery_index(roster)
        print(f"Wrote {total} records -> {OUT_JSON_PATH.relative_to(ROOT)} & {OUT_META_PATH.relative_to(ROOT)}")
        return 0

    if not args.api_key:
        print("Error: set LINKAI_API_KEY env var or pass --api-key", file=sys.stderr)
        return 2

    size = args.size or ("1536x1024" if args.model.endswith("-free") else "3:2")
    targets = roster
    if args.ids:
        wanted = {x.strip() for x in args.ids.split(",") if x.strip()}
        targets = [x for x in roster if x["id"] in wanted]
    else:
        if args.start > 0:
            targets = targets[args.start :]
        if args.limit > 0:
            targets = targets[: args.limit]

    # Pre-filter already valid items unless overwrite, so progress bar reflects actual work
    pending = []
    skipped = 0
    for item in targets:
        cid = item["id"]
        if not args.overwrite and is_valid_webp(IMG_DIR / f"{cid}.webp", 20000) and is_valid_webp(THUMB_DIR / f"{cid}.webp", 3000):
            skipped += 1
        else:
            pending.append(item)

    print(
        f"Roster targets={len(targets)} (already valid={skipped}, pending={len(pending)}) "
        f"via {args.model} (size={size}, concurrency={args.concurrency})",
        flush=True,
    )

    if not pending:
        total = write_gallery_index(roster)
        print(f"Nothing to generate. Index synced: {total} records.")
        return 0

    t_start = time.time()
    ok_count = 0
    fail_ids: list[str] = []
    index_lock = threading.Lock()

    with ThreadPoolExecutor(max_workers=max(1, args.concurrency)) as ex:
        futs = [
            ex.submit(generate_one, item, args.base_url, args.api_key, args.model, size, args.overwrite, args.retries)
            for item in pending
        ]
        done = 0
        for fut in as_completed(futs):
            cid, msg, generated = fut.result()
            done += 1
            if msg.startswith("FAIL"):
                fail_ids.append(cid)
            elif generated:
                ok_count += 1
            elapsed = time.time() - t_start
            rate = done / elapsed if elapsed > 0 else 0.0
            eta = (len(pending) - done) / rate if rate > 0 else 0.0
            print(f"[{done}/{len(pending)} | ETA {eta / 60:.1f}m] {msg}", flush=True)
            if ok_count > 0 and ok_count % 50 == 0:
                with index_lock:
                    cnt = write_gallery_index(roster)
                    print(f"  >> Checkpoint index synced: {cnt} records", flush=True)

    total = write_gallery_index(roster)
    elapsed_total = time.time() - t_start
    print(
        f"DONE in {elapsed_total / 60:.1f}m: generated={ok_count}, failed={len(fail_ids)}, total_indexed={total}",
        flush=True,
    )
    if fail_ids:
        print("FAILED_IDS:", ",".join(sorted(fail_ids)), flush=True)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
