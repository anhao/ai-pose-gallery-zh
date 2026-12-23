#!/usr/bin/env python3
"""
Validate all generated 3D / Lineart / Depth pose WebPs against data/pose-roster.json
and rebuild:
  - data/pose-zh.json
  - data/meta-zh.json
  - data/i18n/en/poses.json
  - data/i18n/th/poses.json
  - data/i18n/en/terms.json (merges all new pose systems, categories, and angles)
  - data/i18n/th/terms.json (merges all new pose systems, categories, and angles)
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROSTER_PATH = ROOT / "data" / "pose-roster.json"
POSE_ZH_PATH = ROOT / "data" / "pose-zh.json"
META_ZH_PATH = ROOT / "data" / "meta-zh.json"
EN_POSES_PATH = ROOT / "data" / "i18n" / "en" / "poses.json"
TH_POSES_PATH = ROOT / "data" / "i18n" / "th" / "poses.json"
EN_TERMS_PATH = ROOT / "data" / "i18n" / "en" / "terms.json"
TH_TERMS_PATH = ROOT / "data" / "i18n" / "th" / "terms.json"

ANGLES = [
    ("front", "正面", "Front", "ด้านหน้า"),
    ("diag", "斜侧", "Diagonal", "เฉียงข้าง"),
    ("side", "侧面", "Side", "ด้านข้าง"),
    ("high", "俯视", "High Angle", "มุมสูง"),
    ("low", "仰视", "Low Angle", "มุมต่ำ"),
]


def is_valid_webp(path: Path, min_bytes: int = 1200) -> bool:
    if not path.exists() or path.stat().st_size < min_bytes:
        return False
    head = path.read_bytes()[:16]
    return head[:4] == b"RIFF" and head[8:12] == b"WEBP"


def main():
    parser = argparse.ArgumentParser(description="Build pose-zh.json and i18n JSON files from pose-roster.json")
    parser.add_argument("--strict", action="store_true", help="Fail if any of the 2,100 views is missing any file")
    parser.add_argument("--dry-run", action="store_true", help="Validate only without writing JSON files")
    args = parser.parse_args()

    roster = json.loads(ROSTER_PATH.read_text(encoding="utf-8"))
    pose_records = []
    systems_ordered: list[str] = []
    en_poses: dict[str, str] = {}
    th_poses: dict[str, str] = {}
    en_terms_add: dict[str, str] = {}
    th_terms_add: dict[str, str] = {}

    missing: list[str] = []

    for g in roster:
        gid = g["group_id"]
        sys_zh = g["system"]
        if sys_zh not in systems_ordered:
            systems_ordered.append(sys_zh)

        en_terms_add[sys_zh] = g["system_en"]
        th_terms_add[sys_zh] = g["system_th"]
        en_terms_add[g["category"]] = g["category_en"]
        th_terms_add[g["category"]] = g["category_th"]

        group_has_any = False
        for angle_key, angle_zh, angle_en, angle_th in ANGLES:
            en_terms_add[angle_zh] = angle_en
            th_terms_add[angle_zh] = angle_th

            pid = f"{gid}_{angle_key}"
            rel_img = f"img/pose/{pid}.webp"
            rel_thumb = f"thumbs/pose/{pid}.webp"
            rel_lineart = f"img/lineart/pose/{pid}.webp"
            rel_depth = f"img/depth/pose/{pid}.webp"

            ok_img = is_valid_webp(ROOT / rel_img, 3000)
            ok_thumb = is_valid_webp(ROOT / rel_thumb, 1200)
            ok_lineart = is_valid_webp(ROOT / rel_lineart, 2500)
            ok_depth = is_valid_webp(ROOT / rel_depth, 1200)

            if not (ok_img and ok_thumb and ok_lineart and ok_depth):
                miss_parts = []
                if not ok_img:
                    miss_parts.append("3d")
                if not ok_thumb:
                    miss_parts.append("thumb")
                if not ok_lineart:
                    miss_parts.append("lineart")
                if not ok_depth:
                    miss_parts.append("depth")
                missing.append(f"{pid} ({','.join(miss_parts)})")
                if args.strict:
                    continue
                if not (ok_img and ok_thumb):
                    continue

            group_has_any = True
            search_str = f"{pid} {sys_zh}{g['category']}{g['name_zh']}{angle_zh}"
            pose_records.append({
                "id": pid,
                "体系": sys_zh,
                "姿势编号": g["number"],
                "分类": g["category"],
                "姿势名称": g["name_zh"],
                "角度": angle_zh,
                "缩略图": rel_thumb,
                "原图": rel_img,
                "线稿图": rel_lineart,
                "深度图": rel_depth,
                "检索": search_str,
            })

        if group_has_any:
            en_poses[gid] = g["name_en"]
            th_poses[gid] = g["name_th"]

    print(
        f"Roster groups: {len(roster)} ({len(roster) * 5} expected views) | "
        f"Complete views: {len(pose_records)} | Missing views: {len(missing)}",
        flush=True,
    )
    if missing:
        print("First 25 missing:", flush=True)
        for m in missing[:25]:
            print("  -", m, flush=True)
        if args.strict:
            sys.exit(1)

    if args.dry_run:
        return

    POSE_ZH_PATH.write_text(json.dumps(pose_records, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    META_ZH_PATH.write_text(
        json.dumps({"体系分类": systems_ordered}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    EN_POSES_PATH.write_text(json.dumps(en_poses, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    TH_POSES_PATH.write_text(json.dumps(th_poses, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    for terms_path, updates in ((EN_TERMS_PATH, en_terms_add), (TH_TERMS_PATH, th_terms_add)):
        existing = json.loads(terms_path.read_text(encoding="utf-8"))
        existing.update(updates)
        sorted_terms = dict(sorted(existing.items(), key=lambda kv: kv[0]))
        terms_path.write_text(json.dumps(sorted_terms, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    print(
        f"Wrote {len(pose_records)} poses ({len(en_poses)} groups) across {len(systems_ordered)} systems -> "
        f"pose-zh.json, meta-zh.json, i18n/{{en,th}}/{{poses,terms}}.json",
        flush=True,
    )


if __name__ == "__main__":
    main()
