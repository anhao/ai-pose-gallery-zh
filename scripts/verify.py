# -*- coding: utf-8 -*-
"""校验：文件是否存在、大小是否正常、图片头是否合法（覆盖全部 12,022 张本地图）。

用法（在仓库根目录）: python3 scripts/verify.py

覆盖范围:
    pose      2,878  thumbs/<id>.jpg (JPEG) + img/<id>.png (PNG)
    depth     2,878  thumbs/depth/<id>.webp + img/depth/<id>.webp (WebP)
    costume   2,814  thumbs/costume/<id>.webp + img/costume/<id>.webp (WebP)
    portrait  2,998  thumbs/portrait/<id>.webp + img/portrait/<id>.webp (WebP)
    shisei      454  data/shisei/images-manifest.json 逐条比对 bytes + sha256
"""
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JPEG = b"\xff\xd8\xff"
PNG = b"\x89PNG\r\n\x1a\n"
WEBP = b"RIFF"

checks = []

# 1. Pose（data/pose.json 的 サムネ / 原寸 即仓库内相对路径）
pose_path = os.path.join(ROOT, "data", "pose.json")
if os.path.exists(pose_path):
    with open(pose_path, encoding="utf-8") as f:
        for item in json.load(f):
            checks.append((os.path.join(ROOT, item["サムネ"]), JPEG, "thumbs"))
            checks.append((os.path.join(ROOT, item["原寸"]), PNG, "img"))

# 1b. Pose Depth：仓库存放 WebP 转码，路径由 pose-zh.json 的缩略图/原图换扩展名得到
pose_zh_path = os.path.join(ROOT, "data", "pose-zh.json")
if os.path.exists(pose_zh_path):
    with open(pose_zh_path, encoding="utf-8") as f:
        for item in json.load(f):
            stem = os.path.splitext(os.path.basename(item["缩略图"]))[0]
            checks.append((os.path.join(ROOT, "thumbs", "depth", f"{stem}.webp"), WEBP, "thumbs"))
            checks.append((os.path.join(ROOT, "img", "depth", f"{stem}.webp"), WEBP, "img"))

# 2. Costume
costume_path = os.path.join(ROOT, "data", "costume.json")
if os.path.exists(costume_path):
    with open(costume_path, encoding="utf-8") as f:
        for item in json.load(f):
            cid = item["id"]
            checks.append((os.path.join(ROOT, "thumbs", "costume", f"{cid}.webp"), WEBP, "thumbs"))
            checks.append((os.path.join(ROOT, "img", "costume", f"{cid}.webp"), WEBP, "img"))

# 3. Portrait
portrait_path = os.path.join(ROOT, "data", "portrait.json")
if os.path.exists(portrait_path):
    with open(portrait_path, encoding="utf-8") as f:
        for item in json.load(f):
            pid = item["id"]
            checks.append((os.path.join(ROOT, "thumbs", "portrait", f"{pid}.webp"), WEBP, "thumbs"))
            checks.append((os.path.join(ROOT, "img", "portrait", f"{pid}.webp"), WEBP, "img"))

# 4. Shisei：清单里带 bytes 与 sha256，做逐字节校验（比文件头更强）
shisei_manifest = os.path.join(ROOT, "data", "shisei", "images-manifest.json")
shisei_entries = []
if os.path.exists(shisei_manifest):
    with open(shisei_manifest, encoding="utf-8") as f:
        shisei_entries = json.load(f)

bad = []
total = 0
size_thumbs = size_img = 0
for p, magic, bucket in checks:
    total += 1
    if not os.path.exists(p):
        bad.append((p, "MISSING"))
        continue
    sz = os.path.getsize(p)
    if sz < 1024:
        bad.append((p, f"TOO_SMALL {sz}"))
        continue
    with open(p, "rb") as fh:
        head = fh.read(12)
    if magic == WEBP:
        if not (head.startswith(b"RIFF") and head[8:12] == b"WEBP"):
            bad.append((p, f"BAD_WEBP {head[:12]!r}"))
            continue
    elif not head.startswith(magic):
        bad.append((p, f"BAD_HEADER {head[:4]!r}"))
        continue
    if bucket == "thumbs":
        size_thumbs += sz
    else:
        size_img += sz

shisei_bytes = 0
for entry in shisei_entries:
    total += 1
    p = os.path.join(ROOT, entry["path"])
    if not os.path.exists(p):
        bad.append((p, "MISSING"))
        continue
    sz = os.path.getsize(p)
    if sz != entry["bytes"]:
        bad.append((p, f"SIZE_MISMATCH 期望 {entry['bytes']} 实际 {sz}"))
        continue
    with open(p, "rb") as fh:
        digest = hashlib.sha256(fh.read()).hexdigest()
    if digest != entry["sha256"]:
        bad.append((p, f"SHA256_MISMATCH 期望 {entry['sha256'][:16]} 实际 {digest[:16]}"))
        continue
    if "thumbs/" in entry["path"]:
        size_thumbs += sz
    else:
        size_img += sz
    shisei_bytes += sz

print(f"期望文件数 {total}，异常 {len(bad)}")
print(f"其中 shisei 清单 {len(shisei_entries)} 条（bytes + sha256 逐条比对，合计 {shisei_bytes/1048576:.1f} MB）")
print(f"thumbs 合计 {size_thumbs/1048576:.1f} MB，img 合计 {size_img/1048576:.1f} MB，"
      f"总计 {(size_thumbs+size_img)/1048576:.1f} MB")
if bad:
    for p, why in bad[:40]:
        print(" ", p, why)
    with open(os.path.join(ROOT, "verify_failed.txt"), "w", encoding="utf-8") as f:
        for p, why in bad:
            f.write(f"{p}\t{why}\n")
    print("完整清单 -> verify_failed.txt")
    sys.exit(1)
print("全部通过 ✅")
