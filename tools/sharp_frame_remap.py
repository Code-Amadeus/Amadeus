"""Write sharp_frame_remap.json for a SpriteForge character pack.

Some clips are frame-doubled with soft interpolated in-betweens, so playback
alternates sharp and blurry frames. This finds the soft frames by their edge
energy and maps each one to a sharp neighbour. The runtime reads the file from
the pack root (render/spriteforge_animator.py); without it clips play unchanged.

Input is a directory of decoded frames named <clip>_NNNN.png (1-based), e.g.

    ffmpeg -i video/<clip>/color.ivf -i video/<clip>/alpha.ivf \
        -filter_complex "[0:v]format=rgb24[c];[1:v]format=gray[a];[c][a]alphamerge" \
        frames/<clip>_%04d.png

Usage: python tools/sharp_frame_remap.py <frames dir> <pack root>/sharp_frame_remap.json
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image

SOFT_RATIO = 0.72  # a frame is soft when its edge energy is below this share of both neighbours
FRAME_NAME = re.compile(r"^(?P<clip>.+)_(?P<index>\d{4})\.png$")


def edge_energy(path: Path) -> float:
    a = np.asarray(Image.open(path).convert("L"), dtype=np.float32)
    lap = 4 * a[1:-1, 1:-1] - a[:-2, 1:-1] - a[2:, 1:-1] - a[1:-1, :-2] - a[1:-1, 2:]
    return float((lap ** 2).mean())


def clip_remap(energies: list[float]) -> list[int]:
    n = len(energies)
    soft = [energies[i] < SOFT_RATIO * min(energies[j] for j in (i - 1, i + 1) if 0 <= j < n)
            if n > 1 else False for i in range(n)]
    remap = list(range(n))
    for i in range(n):
        if soft[i]:
            if i > 0 and not soft[i - 1]:
                remap[i] = i - 1
            elif i + 1 < n and not soft[i + 1]:
                remap[i] = i + 1
    return remap


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("frames", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    clips: dict[str, list[Path]] = {}
    for path in sorted(args.frames.glob("*.png")):
        match = FRAME_NAME.match(path.name)
        if match:
            clips.setdefault(match["clip"], []).append(path)
    result = {}
    for clip, frames in sorted(clips.items()):
        remap = clip_remap([edge_energy(p) for p in frames])
        soft = sum(1 for i, j in enumerate(remap) if i != j)
        print(f"{clip:>24} frames={len(frames):4d} soft={soft:4d}")
        if soft:
            result[clip] = remap
    args.output.write_text(json.dumps({"schema": "amadeus.sharp-frame-remap.v1", "clips": result},
                                      separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
