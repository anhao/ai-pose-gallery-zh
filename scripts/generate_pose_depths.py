#!/usr/bin/env python3
"""
Local Depth Anything V2 batch generator for 3D pose renders.
Reads all `img/pose/*.webp` and generates 1:1 pixel-aligned depth maps at `img/depth/pose/<id>.webp`
using `depth-anything/Depth-Anything-V2-Base-hf` on Apple Silicon MPS (or CUDA / CPU fallback).

Run via uv (with cached torch/transformers/pillow/numpy):
  /Users/anhao/.local/bin/uv run --with torch --with transformers --with pillow --with numpy \
    python scripts/generate_pose_depths.py
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation

ROOT = Path(__file__).resolve().parent.parent
IMG_POSE_DIR = ROOT / "img" / "pose"
DEPTH_POSE_DIR = ROOT / "img" / "depth" / "pose"
MODEL_ID = "depth-anything/Depth-Anything-V2-Base-hf"


def is_valid_webp(path: Path, min_bytes: int = 1500) -> bool:
    if not path.exists() or path.stat().st_size < min_bytes:
        return False
    try:
        with Image.open(path) as im:
            return im.width >= 200 and im.height >= 200
    except Exception:
        return False


def main():
    parser = argparse.ArgumentParser(description="Generate local Depth Anything V2 WebP maps for img/pose/*.webp")
    parser.add_argument("--batch-size", type=int, default=4, help="Inference batch size (default: 4)")
    parser.add_argument("--groups", default="", help="Optional comma-separated group_id prefixes")
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()

    DEPTH_POSE_DIR.mkdir(parents=True, exist_ok=True)
    all_sources = sorted(IMG_POSE_DIR.glob("*.webp"))
    if args.groups:
        prefixes = tuple(f"{g.strip()}_" for g in args.groups.split(",") if g.strip())
        all_sources = [p for p in all_sources if p.name.startswith(prefixes)]

    todo = []
    skipped = 0
    for src in all_sources:
        dst = DEPTH_POSE_DIR / src.name
        if not args.overwrite and is_valid_webp(dst):
            skipped += 1
        else:
            todo.append((src, dst))

    print(
        f"Depth Anything V2: found {len(all_sources)} 3D poses | skipped={skipped} | todo={len(todo)}",
        flush=True,
    )
    if not todo:
        print("All depth maps already exist!", flush=True)
        return

    if torch.backends.mps.is_available():
        device = torch.device("mps")
    elif torch.cuda.is_available():
        device = torch.device("cuda")
    else:
        device = torch.device("cpu")
    print(f"Loading {MODEL_ID} on device={device} ...", flush=True)

    t_load = time.time()
    processor = AutoImageProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForDepthEstimation.from_pretrained(MODEL_ID).to(device)
    model.eval()
    print(f"Model ready in {time.time() - t_load:.1f}s", flush=True)

    t0 = time.time()
    done = 0
    bs = max(1, args.batch_size)

    with torch.no_grad():
        for i in range(0, len(todo), bs):
            batch = todo[i : i + bs]
            pil_images = []
            orig_sizes = []
            for src, _ in batch:
                im = Image.open(src).convert("RGB")
                orig_sizes.append(im.size)  # (W, H)
                pil_images.append(im)

            inputs = processor(images=pil_images, return_tensors="pt")
            inputs = {k: v.to(device) for k, v in inputs.items()}
            outputs = model(**inputs)
            predicted = outputs.predicted_depth  # [B, H', W']

            for idx, (src, dst) in enumerate(batch):
                orig_w, orig_h = orig_sizes[idx]
                depth_t = torch.nn.functional.interpolate(
                    predicted[idx : idx + 1].unsqueeze(1),
                    size=(orig_h, orig_w),
                    mode="bicubic",
                    align_corners=False,
                ).squeeze()
                arr = depth_t.detach().cpu().numpy()
                d_min = float(arr.min())
                d_max = float(arr.max())
                if d_max - d_min > 1e-6:
                    norm = ((arr - d_min) / (d_max - d_min) * 255.0).clip(0, 255).astype(np.uint8)
                else:
                    norm = np.zeros((orig_h, orig_w), dtype=np.uint8)

                tmp_dst = dst.with_name(f".{dst.name}.tmp.webp")
                Image.fromarray(norm, mode="L").save(tmp_dst, format="WEBP", quality=85, method=5)
                tmp_dst.replace(dst)
                done += 1

            if done % 40 == 0 or done == len(todo):
                elapsed = max(0.01, time.time() - t0)
                rate = done / elapsed
                eta_min = (len(todo) - done) / rate / 60.0 if rate > 0 else 0.0
                print(
                    f"[DEPTH] {done}/{len(todo)} ({rate:.2f} img/s, {elapsed/done:.2f}s/img, ETA={eta_min:.1f}m)",
                    flush=True,
                )

    print(f"Done! Generated {done} depth maps in {(time.time() - t0) / 60.0:.2f} min.", flush=True)


if __name__ == "__main__":
    main()
