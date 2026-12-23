#!/usr/bin/env python3
"""
High-concurrency generator for the 100% original 3-version multi-angle pose library.

Pipeline per pose group (420 groups x 5 camera angles = 2,100 views):
  Phase 1 (`front`):   Text-to-Image hero 3D matte porcelain articulated mannequin
                       -> img/pose/<group>_front.webp (800x1200)
                       -> thumbs/pose/<group>_front.webp (360x540)
  Phase 2 (`angles`):  Image-to-Image camera rotation from `<group>_front.webp`
                       for `diag` (斜侧), `side` (侧面), `high` (俯视), `low` (仰视)
                       -> img/pose/<id>.webp (800x1200)
                       -> thumbs/pose/<id>.webp (360x540)
  Phase 3 (`lineart`): Image-to-Image 1:1 pixel-aligned manga mannequin line-art
                       from each 3D view `<id>.webp`
                       -> img/lineart/pose/<id>.webp (800x1200)

Model routing:
  - Primary model:  gpt-image-2.6-free (0 CNY / image)
  - Fallback model: gpt-image-2.6-cf   (0.01 CNY / image) on repeated error / 429 / filter

Depth maps (`img/depth/pose/<id>.webp`) are generated locally on Apple Silicon MPS
by scripts/generate_pose_depths.py.

Usage:
  LINKAI_API_KEY="sk-..." python3 scripts/generate_poses.py --concurrency 24
  LINKAI_API_KEY="sk-..." python3 scripts/generate_poses.py --groups full_single_P001,couple_P001 --concurrency 12
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import random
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
ROSTER_PATH = ROOT / "data" / "pose-roster.json"
IMG_POSE_DIR = ROOT / "img" / "pose"
THUMB_POSE_DIR = ROOT / "thumbs" / "pose"
LINEART_POSE_DIR = ROOT / "img" / "lineart" / "pose"

API_BASE = "https://link-ai.cc/v1"
DEFAULT_PRIMARY_MODEL = "gpt-image-2.6-free"
DEFAULT_FALLBACK_MODEL = "gpt-image-2.6-cf"
IMAGE_SIZE = "1024x1536"
USER_AGENT = "curl/8.7.1"

ANGLES = [
    ("front", "正面"),
    ("diag", "斜侧"),
    ("side", "侧面"),
    ("high", "俯视"),
    ("low", "仰视"),
]

FIGURE_SPECS = {
    "female": {
        "subject": (
            "an attractive stylized 7.5-head feminine articulated drawing mannequin "
            "(Body-chan / Figma art reference figure style) in smooth matte warm off-white porcelain resin, "
            "with a sculpted hourglass silhouette, slender neck, slim waist, graceful curves, slender long legs, "
            "and delicate articulated 5-finger hands and feet"
        ),
        "short_subject": "matte warm off-white articulated feminine porcelain drawing mannequin (faceless oval head with thin incised crosshairs, exact same ball-joint seams and 7.5-head feminine proportions)",
        "framing": "Full-body head-to-toe studio framing centered cleanly in portrait 2:3 canvas with comfortable headroom and foot margin.",
        "count_label": "drawing mannequin",
    },
    "male": {
        "subject": (
            "an attractive stylized 8-head athletic male articulated drawing mannequin "
            "(Body-kun / Figma male art reference figure style) in smooth matte light cool-gray/off-white porcelain resin, "
            "with broad sculpted shoulders, lean defined torso, balanced athletic musculature, long legs, "
            "and well-proportioned articulated 5-finger hands and feet"
        ),
        "short_subject": "matte light cool-gray/off-white articulated male porcelain drawing mannequin (faceless oval head with thin incised crosshairs, exact same ball-joint seams and 8-head athletic male proportions)",
        "framing": "Full-body head-to-toe studio framing centered cleanly in portrait 2:3 canvas with comfortable headroom and foot margin.",
        "count_label": "drawing mannequin",
    },
    "upper_female": {
        "subject": (
            "an attractive stylized feminine articulated drawing mannequin "
            "(Body-chan / Figma art reference figure style) in smooth matte warm off-white porcelain resin, "
            "with slender shoulders, graceful torso, and highly clear articulated 5-finger hands"
        ),
        "short_subject": "matte warm off-white articulated feminine porcelain drawing mannequin (faceless oval head with thin incised crosshairs, exact same ball-joint seams and slim feminine upper-body proportions)",
        "framing": "Medium close-up upper-body studio portrait framing from waist/hips up to above the head, centered cleanly in portrait 2:3 canvas so head, shoulders, arms, and hands are large and crystal clear.",
        "count_label": "upper-body drawing mannequin",
    },
    "upper_male": {
        "subject": (
            "an attractive stylized athletic male articulated drawing mannequin "
            "(Body-kun / Figma male art reference figure style) in smooth matte light cool-gray/off-white porcelain resin, "
            "with broad sculpted shoulders, lean chest, and highly clear articulated 5-finger hands"
        ),
        "short_subject": "matte light cool-gray/off-white articulated male porcelain drawing mannequin (faceless oval head with thin incised crosshairs, exact same ball-joint seams and athletic male upper-body proportions)",
        "framing": "Medium close-up upper-body studio portrait framing from waist/hips up to above the head, centered cleanly in portrait 2:3 canvas so head, shoulders, arms, and hands are large and crystal clear.",
        "count_label": "upper-body drawing mannequin",
    },
    "couple_mf": {
        "subject": (
            "TWO articulated drawing mannequins interacting together — "
            "one tall broad-shouldered male drawing mannequin (Body-kun style, matte light cool-gray resin) "
            "and one slender 7.5-head feminine drawing mannequin (Body-chan style, matte warm off-white porcelain) — "
            "with accurate anatomy, 5 fingers per hand, and NO merged, fused, or extra limbs"
        ),
        "short_subject": "TWO articulated drawing mannequins (the taller matte light cool-gray male Body-kun mannequin and the slender matte warm off-white female Body-chan mannequin, both with faceless oval heads and thin incised crosshairs)",
        "framing": "Full-body studio framing capturing both figures completely head-to-toe with clean visual separation and comfortable canvas margin.",
        "count_label": "pair of drawing mannequins",
    },
    "couple_ff": {
        "subject": (
            "TWO slender 7.5-head feminine articulated drawing mannequins (Body-chan style) interacting together — "
            "one in matte warm off-white porcelain and the other in matte soft cool light-gray porcelain so both figures read clearly — "
            "with accurate anatomy, 5 fingers per hand, and NO merged, fused, or extra limbs"
        ),
        "short_subject": "TWO articulated feminine drawing mannequins (one matte warm off-white porcelain and one matte soft cool light-gray porcelain, both with faceless oval heads and thin incised crosshairs)",
        "framing": "Full-body studio framing capturing both figures completely head-to-toe with clean visual separation and comfortable canvas margin.",
        "count_label": "pair of drawing mannequins",
    },
}

ANGLE_ROTATIONS = {
    "diag": (
        "rotate the camera clearly 45 degrees to the right around the figure into a distinct front-three-quarter diagonal oblique view "
        "(clearly turned off-axis from the straight front view, showing rich three-dimensional depth across torso, shoulders, and limbs)"
    ),
    "side": (
        "rotate the camera a full 85-90 degrees around the figure into a true full side-profile view "
        "(figure facing cleanly sideways across the frame, clearly revealing the complete side profile of the head, chest, spinal S-curve, hips, and legs)"
    ),
    "high": (
        "move the camera sharply upward to a distinct high-angle bird's-eye oblique view looking down at ~40 degrees from above "
        "(strong natural downward perspective while keeping the full pose clearly readable inside the frame)"
    ),
    "low": (
        "move the camera down near floor level to a distinct low-angle heroic view looking upward at ~25 degrees from below "
        "(giving sleek dramatic upward perspective while keeping the full pose completely in frame)"
    ),
}


def build_front_prompt(group: dict[str, Any]) -> str:
    spec = FIGURE_SPECS[group["figure_type"]]
    is_upper = group["figure_type"].startswith("upper_")
    backdrop = (
        "on a clean minimal seamless light-gray studio backdrop with soft studio softbox lighting"
        if is_upper
        else "on a clean minimal seamless light-gray studio backdrop with soft grounded floor shadow and soft studio softbox lighting"
    )
    return (
        f"Clean studio 3D matte porcelain articulated drawing mannequin pose reference featuring {spec['subject']} {backdrop}. "
        f"CRITICAL HEAD & JOINTS: completely smooth blank faceless oval egg-shaped mannequin head(s) with ONLY crisp thin incised cross (+) guidelines — "
        f"ZERO eyes, ZERO eye sockets, ZERO nose, ZERO mouth, ZERO ears, ZERO hair; "
        f"clean rounded articulated ball-joint seams at shoulders, elbows, wrists, hips, knees, and ankles. "
        f"Pose (clean front / slight front-facing hero camera view): {group['pose_prompt']} "
        f"{spec['framing']} "
        f"Clean minimalist studio aesthetic, zero clothing, zero props unless essential simple minimal white cube/stool implied by a seated pose, zero text, zero watermarks."
    )


def build_angle_prompt(group: dict[str, Any], angle_key: str) -> str:
    spec = FIGURE_SPECS[group["figure_type"]]
    is_upper = group["figure_type"].startswith("upper_")
    rot = ANGLE_ROTATIONS[angle_key]
    if is_upper:
        if angle_key == "high":
            rot = "move the camera to a clean high-angle portrait view looking down at ~35 degrees from above, keeping the upper body from waist up cleanly framed"
        elif angle_key == "low":
            rot = "move the camera to a clean low-angle portrait view looking upward at ~20 degrees from slightly below chest level, keeping the upper body from waist up cleanly framed"
    studio_note = (
        "in the exact same minimal light-gray seamless studio backdrop"
        if is_upper
        else "in the exact same minimal light-gray seamless studio with soft floor shadow, keeping full body/bodies completely inside the frame"
    )
    return (
        f"Keep the EXACT same {spec['short_subject']} and the EXACT same frozen pose ({group['pose_prompt']}) from the reference image without altering limb positions, "
        f"but {rot} {studio_note}. "
        f"Same matte porcelain material, same soft studio lighting, smooth blank faceless oval head(s) with ONLY thin incised (+) crosshairs, zero text, zero watermarks."
    )


def build_lineart_prompt(group: dict[str, Any]) -> str:
    is_duo = group["figure_type"].startswith("couple_")
    subject_phrase = "TWO 3D matte porcelain drawing mannequins" if is_duo else "3D matte porcelain drawing mannequin"
    return (
        f"Convert this exact {subject_phrase} studio photo into a clean, pixel-aligned black-and-white Japanese manga artist drawing mannequin line-art illustration on a pure solid white (#FFFFFF) background. "
        f"Keep the EXACT same pose, exact camera angle, exact framing and scale, exact head crosshairs (+), and exact ball-joint seam positions from the reference image without moving any limb. "
        f"Bold crisp black outer silhouette ink lines, thin delicate inner joint seams and torso/limb anatomical centerlines, pure solid white fill with ZERO gray shading, ZERO background floor shadow, ZERO screentone, ZERO text, ZERO watermarks."
    )


def read_webp_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise RuntimeError(f"Invalid WebP: {path}")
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


def is_valid_webp(path: Path, min_bytes: int = 3500) -> bool:
    if not path.exists() or path.stat().st_size < min_bytes:
        return False
    try:
        w, h = read_webp_size(path)
        return w >= 200 and h >= 200
    except Exception:
        return False


def webp_to_png_data_url(webp_path: Path) -> str:
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
        tmp_png = Path(tmp.name)
    try:
        subprocess.run(
            ["dwebp", "-quiet", str(webp_path), "-o", str(tmp_png)],
            check=True,
        )
        png_bytes = tmp_png.read_bytes()
    finally:
        tmp_png.unlink(missing_ok=True)
    return "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii")


def save_3d_webp_pair(raw_bytes: bytes, pose_id: str) -> tuple[int, int, int]:
    IMG_POSE_DIR.mkdir(parents=True, exist_ok=True)
    THUMB_POSE_DIR.mkdir(parents=True, exist_ok=True)

    ext = ".jpg" if raw_bytes[:2] == b"\xff\xd8" else ".png"
    full_path = IMG_POSE_DIR / f"{pose_id}.webp"
    thumb_path = THUMB_POSE_DIR / f"{pose_id}.webp"
    full_tmp = IMG_POSE_DIR / f".{pose_id}.{threading.get_ident()}.tmp.webp"
    thumb_tmp = THUMB_POSE_DIR / f".{pose_id}.{threading.get_ident()}.tmp.webp"

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(raw_bytes)
        tmp_src = Path(tmp.name)

    try:
        subprocess.run(
            ["cwebp", "-quiet", "-q", "84", "-m", "5", "-resize", "800", "1200", str(tmp_src), "-o", str(full_tmp)],
            check=True,
        )
        subprocess.run(
            ["cwebp", "-quiet", "-q", "78", "-m", "5", "-resize", "360", "540", str(tmp_src), "-o", str(thumb_tmp)],
            check=True,
        )
        full_tmp.replace(full_path)
        thumb_tmp.replace(thumb_path)
    finally:
        tmp_src.unlink(missing_ok=True)
        full_tmp.unlink(missing_ok=True)
        thumb_tmp.unlink(missing_ok=True)

    w, h = read_webp_size(full_path)
    return w, h, full_path.stat().st_size


def save_lineart_webp(raw_bytes: bytes, pose_id: str) -> tuple[int, int, int]:
    LINEART_POSE_DIR.mkdir(parents=True, exist_ok=True)

    ext = ".jpg" if raw_bytes[:2] == b"\xff\xd8" else ".png"
    out_path = LINEART_POSE_DIR / f"{pose_id}.webp"
    out_tmp = LINEART_POSE_DIR / f".{pose_id}.{threading.get_ident()}.tmp.webp"

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(raw_bytes)
        tmp_src = Path(tmp.name)

    try:
        subprocess.run(
            ["cwebp", "-quiet", "-q", "82", "-m", "5", "-resize", "800", "1200", str(tmp_src), "-o", str(out_tmp)],
            check=True,
        )
        out_tmp.replace(out_path)
    finally:
        tmp_src.unlink(missing_ok=True)
        out_tmp.unlink(missing_ok=True)

    w, h = read_webp_size(out_path)
    return w, h, out_path.stat().st_size


def _decode_api_image(data: dict[str, Any]) -> bytes:
    items = data.get("data", [])
    if not items:
        raise RuntimeError(f"Empty data response: {json.dumps(data, ensure_ascii=False)[:240]}")
    first = items[0]
    if first.get("b64_json"):
        return base64.b64decode(first["b64_json"])
    if first.get("url"):
        req2 = urllib.request.Request(first["url"], headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req2, timeout=90) as r2:
            return r2.read()
    raise RuntimeError(f"Unexpected item format: {json.dumps(first, ensure_ascii=False)[:240]}")


def call_t2i(api_key: str, model: str, prompt: str, timeout: int = 200) -> bytes:
    body = {
        "model": model,
        "prompt": prompt,
        "size": IMAGE_SIZE,
        "n": 1,
    }
    req = urllib.request.Request(
        f"{API_BASE}/images/generations",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.load(resp)
    return _decode_api_image(data)


def call_edit(api_key: str, model: str, prompt: str, ref_data_url: str, timeout: int = 200) -> bytes:
    body = {
        "model": model,
        "prompt": prompt,
        "images": [{"image_url": ref_data_url}],
        "size": IMAGE_SIZE,
        "quality": "auto",
    }
    req = urllib.request.Request(
        f"{API_BASE}/images/edits",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.load(resp)
    return _decode_api_image(data)


class RunStats:
    def __init__(self, total: int, phase_name: str):
        self.lock = threading.Lock()
        self.total = total
        self.phase_name = phase_name
        self.done = 0
        self.skipped = 0
        self.free_ok = 0
        self.fallback_ok = 0
        self.failed = 0
        self.rate_limited = 0
        self.fallback_reasons_logged = 0
        self.t0 = time.time()
        self.last_print = self.t0
        self.failures: list[str] = []

    def record(self, status: str, label: str, err: str = "", force_print: bool = False):
        with self.lock:
            self.done += 1
            if status == "skip":
                self.skipped += 1
            elif status == "free":
                self.free_ok += 1
            elif status == "fallback":
                self.fallback_ok += 1
            else:
                self.failed += 1
                self.failures.append(f"{label}: {err}")

            now = time.time()
            should_print = (
                force_print
                or self.done == self.total
                or status == "fail"
                or (self.done % 20 == 0)
                or (now - self.last_print >= 15.0)
            )
            if should_print:
                self.last_print = now
                elapsed = max(0.1, now - self.t0)
                generated = self.free_ok + self.fallback_ok
                rate = generated / elapsed * 60.0 if generated > 0 else 0.0
                rem = self.total - self.done
                eta_min = (rem / (generated / elapsed) / 60.0) if generated > 0 else 0.0
                cost = self.fallback_ok * 0.01
                extra = f" | ERR {label}: {err[:120]}" if status == "fail" else ""
                print(
                    f"[{self.phase_name}] {self.done}/{self.total} "
                    f"(free={self.free_ok} cf={self.fallback_ok} skip={self.skipped} fail={self.failed} 429={self.rate_limited}) "
                    f"rate={rate:.1f}/min ETA={eta_min:.1f}m cost=¥{cost:.2f}{extra}",
                    flush=True,
                )

    def bump_429(self):
        with self.lock:
            self.rate_limited += 1

    def log_fallback_reason(self, reason: str):
        with self.lock:
            if self.fallback_reasons_logged < 5:
                self.fallback_reasons_logged += 1
                print(f"[{self.phase_name}] fallback reason #{self.fallback_reasons_logged}: {reason[:220]}", flush=True)


def call_with_fallback(
    api_key: str,
    primary_model: str,
    fallback_model: str,
    fn_kind: str,
    prompt: str,
    stats: RunStats,
    free_sem: threading.Semaphore | None = None,
    ref_data_url: str | None = None,
    primary_attempts: int = 1,
    fallback_attempts: int = 4,
) -> tuple[bytes, str]:
    last_err = ""

    # Lane 1: Try free primary model only if a free concurrency slot is immediately available
    # (prevents hammering free upstream past its ~6-slot cap and hanging for 120s).
    use_free = False
    if free_sem is None:
        use_free = True
    else:
        use_free = free_sem.acquire(blocking=False)

    if use_free:
        try:
            for attempt in range(1, primary_attempts + 1):
                try:
                    if fn_kind == "t2i":
                        raw = call_t2i(api_key, primary_model, prompt, timeout=75)
                    else:
                        assert ref_data_url is not None
                        raw = call_edit(api_key, primary_model, prompt, ref_data_url, timeout=75)
                    if len(raw) < 5000:
                        raise RuntimeError(f"Response image too small ({len(raw)} bytes)")
                    return raw, "free"
                except urllib.error.HTTPError as e:
                    err_body = e.read().decode("utf-8", errors="replace")[:260]
                    last_err = f"{primary_model} HTTP {e.code}: {err_body}"
                    if e.code == 429:
                        stats.bump_429()
                    break
                except Exception as e:
                    last_err = f"{primary_model} {type(e).__name__}: {str(e)[:200]}"
                    break
        finally:
            if free_sem is not None:
                free_sem.release()

        if fallback_model and fallback_model != primary_model:
            stats.log_fallback_reason(last_err)
        elif last_err:
            raise RuntimeError(last_err)

    # Lane 2: High-concurrency fallback model (gpt-image-2.6-cf)
    target_model = fallback_model if (fallback_model and fallback_model != primary_model) else primary_model
    tier = "fallback" if target_model != primary_model else "free"

    for attempt in range(1, fallback_attempts + 1):
        try:
            if fn_kind == "t2i":
                raw = call_t2i(api_key, target_model, prompt, timeout=150)
            else:
                assert ref_data_url is not None
                raw = call_edit(api_key, target_model, prompt, ref_data_url, timeout=150)
            if len(raw) < 5000:
                raise RuntimeError(f"Response image too small ({len(raw)} bytes)")
            return raw, tier
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")[:260]
            last_err = f"{target_model} HTTP {e.code}: {err_body}"
            if e.code == 429:
                stats.bump_429()
                time.sleep(random.uniform(2.5, 6.0) * attempt)
                continue
            if e.code in (401, 403):
                break
            time.sleep(random.uniform(1.5, 4.0) * attempt)
        except Exception as e:
            last_err = f"{target_model} {type(e).__name__}: {str(e)[:200]}"
            time.sleep(random.uniform(1.5, 4.0) * attempt)

    raise RuntimeError(last_err)


def run_phase_front(
    groups: list[dict[str, Any]],
    api_key: str,
    primary_model: str,
    fallback_model: str,
    concurrency: int,
    free_slots: int,
    overwrite: bool,
) -> RunStats:
    stats = RunStats(len(groups), "P1:FRONT-3D")
    free_sem = threading.Semaphore(free_slots) if free_slots > 0 else None

    def worker(group: dict[str, Any]):
        pose_id = f"{group['group_id']}_front"
        full_path = IMG_POSE_DIR / f"{pose_id}.webp"
        thumb_path = THUMB_POSE_DIR / f"{pose_id}.webp"
        if not overwrite and is_valid_webp(full_path, 4000) and is_valid_webp(thumb_path, 1500):
            stats.record("skip", pose_id)
            return
        try:
            prompt = build_front_prompt(group)
            raw, tier = call_with_fallback(
                api_key, primary_model, fallback_model, "t2i", prompt, stats, free_sem=free_sem
            )
            save_3d_webp_pair(raw, pose_id)
            stats.record(tier, pose_id)
        except Exception as e:
            stats.record("fail", pose_id, str(e))

    print(
        f"=== Starting Phase 1 (FRONT 3D): {len(groups)} jobs @ concurrency={concurrency} (free_slots={free_slots}) ===",
        flush=True,
    )
    with ThreadPoolExecutor(max_workers=concurrency) as ex:
        futs = [ex.submit(worker, g) for g in groups]
        for fut in as_completed(futs):
            fut.result()
    return stats


def run_phase_angles(
    groups: list[dict[str, Any]],
    api_key: str,
    primary_model: str,
    fallback_model: str,
    concurrency: int,
    free_slots: int,
    overwrite: bool,
) -> RunStats:
    # Build jobs across all 4 rotated angles for groups whose front 3D exists
    jobs: list[tuple[dict[str, Any], str]] = []
    for g in groups:
        front_path = IMG_POSE_DIR / f"{g['group_id']}_front.webp"
        if not is_valid_webp(front_path, 4000):
            continue
        for angle_key in ("diag", "side", "high", "low"):
            jobs.append((g, angle_key))

    # Cache base64 PNG per front image safely across threads
    ref_cache: dict[str, str] = {}
    ref_locks: dict[str, threading.Lock] = {}
    cache_guard = threading.Lock()

    def get_front_ref(group_id: str) -> str:
        with cache_guard:
            if group_id in ref_cache:
                return ref_cache[group_id]
            lk = ref_locks.setdefault(group_id, threading.Lock())
        with lk:
            with cache_guard:
                if group_id in ref_cache:
                    return ref_cache[group_id]
            url = webp_to_png_data_url(IMG_POSE_DIR / f"{group_id}_front.webp")
            with cache_guard:
                ref_cache[group_id] = url
            return url

    stats = RunStats(len(jobs), "P2:ANGLES-3D")
    free_sem = threading.Semaphore(free_slots) if free_slots > 0 else None

    def worker(job: tuple[dict[str, Any], str]):
        group, angle_key = job
        pose_id = f"{group['group_id']}_{angle_key}"
        full_path = IMG_POSE_DIR / f"{pose_id}.webp"
        thumb_path = THUMB_POSE_DIR / f"{pose_id}.webp"
        if not overwrite and is_valid_webp(full_path, 4000) and is_valid_webp(thumb_path, 1500):
            stats.record("skip", pose_id)
            return
        try:
            ref_url = get_front_ref(group["group_id"])
            prompt = build_angle_prompt(group, angle_key)
            raw, tier = call_with_fallback(
                api_key, primary_model, fallback_model, "edit", prompt, stats, free_sem=free_sem, ref_data_url=ref_url
            )
            save_3d_webp_pair(raw, pose_id)
            stats.record(tier, pose_id)
        except Exception as e:
            stats.record("fail", pose_id, str(e))

    print(
        f"=== Starting Phase 2 (4 ANGLES 3D): {len(jobs)} jobs @ concurrency={concurrency} (free_slots={free_slots}) ===",
        flush=True,
    )
    with ThreadPoolExecutor(max_workers=concurrency) as ex:
        futs = [ex.submit(worker, j) for j in jobs]
        for fut in as_completed(futs):
            fut.result()
    return stats


def run_phase_lineart(
    groups: list[dict[str, Any]],
    api_key: str,
    primary_model: str,
    fallback_model: str,
    concurrency: int,
    free_slots: int,
    overwrite: bool,
) -> RunStats:
    jobs: list[tuple[dict[str, Any], str]] = []
    for g in groups:
        for angle_key, _ in ANGLES:
            pose_id = f"{g['group_id']}_{angle_key}"
            if is_valid_webp(IMG_POSE_DIR / f"{pose_id}.webp", 4000):
                jobs.append((g, pose_id))

    stats = RunStats(len(jobs), "P3:LINEART")
    free_sem = threading.Semaphore(free_slots) if free_slots > 0 else None

    def worker(job: tuple[dict[str, Any], str]):
        group, pose_id = job
        out_path = LINEART_POSE_DIR / f"{pose_id}.webp"
        if not overwrite and is_valid_webp(out_path, 3500):
            stats.record("skip", pose_id)
            return
        try:
            ref_url = webp_to_png_data_url(IMG_POSE_DIR / f"{pose_id}.webp")
            prompt = build_lineart_prompt(group)
            raw, tier = call_with_fallback(
                api_key, primary_model, fallback_model, "edit", prompt, stats, free_sem=free_sem, ref_data_url=ref_url
            )
            save_lineart_webp(raw, pose_id)
            stats.record(tier, pose_id)
        except Exception as e:
            stats.record("fail", pose_id, str(e))

    print(
        f"=== Starting Phase 3 (1:1 LINEART): {len(jobs)} jobs @ concurrency={concurrency} (free_slots={free_slots}) ===",
        flush=True,
    )
    with ThreadPoolExecutor(max_workers=concurrency) as ex:
        futs = [ex.submit(worker, j) for j in jobs]
        for fut in as_completed(futs):
            fut.result()
    return stats


def main():
    parser = argparse.ArgumentParser(description="High-concurrency 3D + Lineart pose library generator")
    parser.add_argument("--concurrency", type=int, default=32, help="Max concurrent API requests (default: 32)")
    parser.add_argument("--free-slots", type=int, default=6, help="Concurrent slots reserved for free primary model (default: 6)")
    parser.add_argument("--phases", default="front,angles,lineart", help="Comma-separated phases to run")
    parser.add_argument("--groups", default="", help="Optional comma-separated group_ids to process")
    parser.add_argument("--limit", type=int, default=0, help="Optional limit on number of groups")
    parser.add_argument("--primary-model", default=DEFAULT_PRIMARY_MODEL)
    parser.add_argument("--fallback-model", default=DEFAULT_FALLBACK_MODEL)
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()

    api_key = os.environ.get("LINKAI_API_KEY", "").strip()
    if not api_key:
        print("ERROR: LINKAI_API_KEY environment variable is required.", file=sys.stderr)
        sys.exit(2)

    roster: list[dict[str, Any]] = json.loads(ROSTER_PATH.read_text(encoding="utf-8"))
    if args.groups:
        wanted = {g.strip() for g in args.groups.split(",") if g.strip()}
        roster = [g for g in roster if g["group_id"] in wanted]
    if args.limit > 0:
        roster = roster[: args.limit]

    phases = [p.strip() for p in args.phases.split(",") if p.strip()]
    print(
        f"Loaded {len(roster)} pose groups ({len(roster) * 5} views) | "
        f"primary={args.primary_model} (free_slots={args.free_slots}) fallback={args.fallback_model} "
        f"concurrency={args.concurrency} phases={phases}",
        flush=True,
    )

    t_all = time.time()
    all_stats: list[RunStats] = []
    if "front" in phases:
        all_stats.append(
            run_phase_front(
                roster, api_key, args.primary_model, args.fallback_model, args.concurrency, args.free_slots, args.overwrite
            )
        )
    if "angles" in phases:
        all_stats.append(
            run_phase_angles(
                roster, api_key, args.primary_model, args.fallback_model, args.concurrency, args.free_slots, args.overwrite
            )
        )
    if "lineart" in phases:
        all_stats.append(
            run_phase_lineart(
                roster, api_key, args.primary_model, args.fallback_model, args.concurrency, args.free_slots, args.overwrite
            )
        )

    total_free = sum(s.free_ok for s in all_stats)
    total_cf = sum(s.fallback_ok for s in all_stats)
    total_skip = sum(s.skipped for s in all_stats)
    total_fail = sum(s.failed for s in all_stats)
    total_429 = sum(s.rate_limited for s in all_stats)
    elapsed_min = (time.time() - t_all) / 60.0

    print("\n================ SUMMARY ================", flush=True)
    print(
        f"Elapsed: {elapsed_min:.2f} min | free_ok={total_free} | cf_fallback={total_cf} (¥{total_cf * 0.01:.2f}) | "
        f"skipped={total_skip} | failed={total_fail} | http_429={total_429}",
        flush=True,
    )
    if total_fail > 0:
        print("Failures (first 30):", flush=True)
        for s in all_stats:
            for msg in s.failures[:30]:
                print("  -", msg, flush=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
