#!/usr/bin/env python3
"""并发下载 POSE + COSTUME + PORTRAIT 三个站点的图片（断点续传、失败重试、内容类型与文件头校验）。

用法（在仓库根目录）:
    python3 scripts/download.py
    WORKERS=64 python3 scripts/download.py
    DATASET=costume python3 scripts/download.py   # 仅下载指定数据集 (pose|costume|portrait|all)

本脚本覆盖且仅覆盖「源站能字节级复现」的文件，共 7,191 个:
    pose      2,878  thumbs/<id>.jpg + img/<id>.png                 源站同路径，抽样实测字节一致
    costume   2,814  thumbs/costume/<id>.webp + img/costume/<id>.webp  源站抽样实测字节一致
    portrait  1,499  thumbs/portrait/<id>.webp                      源站抽样实测字节一致
（每类只抽样比对了 1 个文件的 sha256；全量只验证了本地文件头与扩展名一致，见 scripts/verify.py）

以下文件不在本脚本范围内，脚本结束时会打印说明:
    depth     2,878  源站只提供 thumbs/<id>.jpg 与 img/<id>.png（抽样实测 300x400 JPEG / 900x1200 PNG），
                    而仓库存放的是 WebP 转码（抽样实测 300x400 / 900x1200 WebP）。源站无法复现，
                    请从仓库 git 对象获取，不要把 JPEG/PNG 字节写进 .webp 文件名。
    portrait  1,499  img/portrait/<id>.webp 同理：源站 img/full/<id>.png 抽样实测为 1122x1402 PNG
                    （1,895,954 B），仓库的 WebP 转码为 1122x1402 / 80,510 B，内容不同。
    shisei      454  由 scripts/import_shisei_costumes.py --download-shisei 负责；该脚本带固定
                    快照哈希与 CC0 授权审核，在这里重复下载会绕过审核闸门。
    costume 原寸 1,407  源站 png/<id>.png 不在仓库布局内，应用也不请求（costume-zh.json 的
                    原图/预览图都指向 img/costume/<id>.webp），故不再下载。
                    scripts/import_gia_anime.py 虽读取「原寸」字段，但只用于拼远端 URL
                    （其文档写明「不下载或镜像图片」），不依赖本地 png/ 目录。

源站对未知路径会返回 HTML 兜底页（实测 450,540 B），远超旧版 1024 字节守卫，
因此每个响应都同时校验 content-type 与文件头。
"""
import json
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

POSE_BASE = "https://ai-pose-gallery.pages.dev/"
COSTUME_BASE = "https://ai-costume-gallery.pages.dev/"
PORTRAIT_BASE = "https://ai-portrait-gallery.pages.dev/"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKERS = int(os.environ.get("WORKERS", "48"))
DATASET = os.environ.get("DATASET", "all").lower()
RETRY = 4
TIMEOUT = 60

# 源站无法复现、必须从仓库 git 对象获取的数据集
UNAVAILABLE = {
    "depth": "2,878 张深度图：源站只有 JPEG/PNG，仓库存放 WebP 转码",
    "pose_depth": "2,878 张深度图：源站只有 JPEG/PNG，仓库存放 WebP 转码",
}


def sniff(head):
    """按文件头识别真实格式；HTML 兜底页与其它内容一律返回 None。"""
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if head.startswith(b"RIFF") and head[8:12] == b"WEBP":
        return "webp"
    return None


if DATASET in UNAVAILABLE:
    print(f"DATASET={DATASET} 无法从源站下载：{UNAVAILABLE[DATASET]}")
    print("请从仓库 git 对象获取（例如 git checkout / git cat-file blob <sha>）。")
    sys.exit(2)

tasks_fast = []
tasks_full = []

# 1. POSE：data/pose.json 的 サムネ / 原寸 就是仓库内的相对路径
if DATASET in ("all", "pose"):
    pose_path = os.path.join(ROOT, "data", "pose.json")
    if os.path.exists(pose_path):
        with open(pose_path, encoding="utf-8") as f:
            for item in json.load(f):
                tasks_fast.append((POSE_BASE + item["サムネ"], os.path.join(ROOT, item["サムネ"]), POSE_BASE, "jpeg"))
                tasks_full.append((POSE_BASE + item["原寸"], os.path.join(ROOT, item["原寸"]), POSE_BASE, "png"))

# 2. COSTUME：源站 サムネ / 画像 为 webp，落到 thumbs/costume 与 img/costume
if DATASET in ("all", "costume"):
    costume_path = os.path.join(ROOT, "data", "costume.json")
    if os.path.exists(costume_path):
        with open(costume_path, encoding="utf-8") as f:
            for item in json.load(f):
                cid = item["id"]
                tasks_fast.append((
                    COSTUME_BASE + item["サムネ"],
                    os.path.join(ROOT, "thumbs", "costume", f"{cid}.webp"),
                    COSTUME_BASE,
                    "webp",
                ))
                tasks_fast.append((
                    COSTUME_BASE + item["画像"],
                    os.path.join(ROOT, "img", "costume", f"{cid}.webp"),
                    COSTUME_BASE,
                    "webp",
                ))

# 3. PORTRAIT：仅缩略图可字节级复现；原图见模块文档
if DATASET in ("all", "portrait"):
    portrait_path = os.path.join(ROOT, "data", "portrait.json")
    if os.path.exists(portrait_path):
        with open(portrait_path, encoding="utf-8") as f:
            for item in json.load(f):
                pid = item["id"]
                tasks_fast.append((
                    PORTRAIT_BASE + item["thumb"],
                    os.path.join(ROOT, "thumbs", "portrait", f"{pid}.webp"),
                    PORTRAIT_BASE,
                    "webp",
                ))

# 先下载缩略图与预览图，再下载体积较大的姿势原图 PNG
tasks = list(dict.fromkeys(tasks_fast + tasks_full))


def fetch(url, path, referer, expect):
    if os.path.exists(path) and os.path.getsize(path) > 1024:
        with open(path, "rb") as fh:
            if sniff(fh.read(12)) == expect:
                return "skip", path, os.path.getsize(path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    last = None
    for attempt in range(RETRY):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Referer": referer})
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                ctype = (r.headers.get("content-type") or "").split(";")[0].strip().lower()
                body = r.read()
            # 源站对未知路径返回 HTML 兜底页（实测 450,540 B），旧的 1024 字节守卫拦不住
            if not ctype.startswith("image/"):
                raise IOError("非图片响应 content-type=%r" % ctype)
            if len(body) < 1024:
                raise IOError("too small: %d" % len(body))
            kind = sniff(body[:12])
            if kind != expect:
                raise IOError("文件头 %r 与期望 %r 不符" % (kind, expect))
            tmp = path + ".part"
            with open(tmp, "wb") as f:
                f.write(body)
            os.replace(tmp, path)
            return "ok", path, len(body)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(0.4 * (attempt + 1))
    return "fail", path, str(last)


t0 = time.time()
ok = skip = fail = 0
fails = []
total_bytes = 0
print(f"启动下载任务: 共 {len(tasks)} 个文件 (WORKERS={WORKERS}, DATASET={DATASET})", flush=True)
with ThreadPoolExecutor(max_workers=WORKERS) as ex:
    futs = [ex.submit(fetch, u, p, ref, kind) for u, p, ref, kind in tasks]
    for i, fut in enumerate(as_completed(futs), 1):
        st, path, info = fut.result()
        if st == "ok":
            ok += 1
            total_bytes += info
        elif st == "skip":
            skip += 1
            if isinstance(info, int):
                total_bytes += info
        else:
            fail += 1
            fails.append((path, info))
        if i % 400 == 0 or i == len(tasks):
            el = max(time.time() - t0, 0.001)
            print(f"[{i}/{len(tasks)}] ok={ok} skip={skip} fail={fail} "
                  f"{total_bytes/1048576:.0f}MB {el:.0f}s ({i/el:.1f}/s)", flush=True)

print(f"DONE ok={ok} skip={skip} fail={fail} {time.time()-t0:.0f}s")
if fails:
    with open(os.path.join(ROOT, "download_failed.txt"), "w", encoding="utf-8") as f:
        for p, e in fails:
            f.write(f"{p}\t{e}\n")
    print("failed list -> download_failed.txt")

print()
print("本脚本不覆盖以下文件（源站无法字节级复现或另有专用流程）:")
print("  depth     2,878  源站仅 JPEG/PNG，仓库存 WebP 转码 -> 从仓库 git 对象获取")
print("  portrait  1,499  img/portrait/<id>.webp 为 PNG 的 WebP 转码 -> 从仓库 git 对象获取")
print("  shisei      454  运行 python3 scripts/import_shisei_costumes.py --download-shisei")
print("  costume 原寸 1,407  源站 png/<id>.png 不在仓库布局内，应用也不请求")
if fails:
    sys.exit(1)
