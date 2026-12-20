"""
Shared drawing -> token conversion for SketchNet training AND live inference (must stay identical).

Token = (x, y, dt_ms, flags) where x, y are in the drawing's own 0..255 box (top-left aligned,
max-dimension scaled to 255, like Google's simplified format), dt is ms since the previous token,
and flags bit0 = first point of a stroke (pen just went down).
Points closer than `eps` (in 0..255 units) to the last kept point of a stroke are dropped; eps
grows until the drawing fits `max_tokens`.
"""

from __future__ import annotations

import numpy as np

MAX_TOKENS = 250
FLAG_STROKE_START = 1


def normalize_points(strokes: list[np.ndarray]) -> tuple[list[np.ndarray], float]:
    allp = np.concatenate(strokes, axis=0)
    mn = allp[:, :2].min(axis=0)
    span = float(max(1e-6, (allp[:, :2].max(axis=0) - mn).max()))
    sc = 255.0 / span
    out = []
    for s in strokes:
        s2 = s.astype(np.float64).copy()
        s2[:, :2] = (s2[:, :2] - mn) * sc
        out.append(s2)
    return out, sc


def thin(strokes: list[np.ndarray], eps: float) -> list[np.ndarray]:
    out = []
    for s in strokes:
        keep = [0]
        for i in range(1, len(s)):
            if np.hypot(*(s[i, :2] - s[keep[-1], :2])) >= eps:
                keep.append(i)
        if keep[-1] != len(s) - 1 and len(s) > 1:
            keep.append(len(s) - 1)
        out.append(s[keep])
    return out


def drawing_to_tokens(strokes: list[np.ndarray], max_tokens: int = MAX_TOKENS) -> np.ndarray:
    """strokes: list of (n, 3) arrays (x, y, t_ms absolute or relative). Returns (T, 4) uint16."""
    strokes = [s for s in strokes if len(s)]
    norm, _ = normalize_points(strokes)
    eps = 2.0
    th = thin(norm, eps)
    while sum(len(s) for s in th) > max_tokens and eps < 64:
        eps *= 1.4
        th = thin(norm, eps)
    rows = []
    prev_t = None
    for s in th:
        for j, (x, y, t) in enumerate(s):
            dt = 0.0 if prev_t is None else max(0.0, t - prev_t)
            prev_t = t
            rows.append((round(x), round(y), min(65535, round(dt)), FLAG_STROKE_START if j == 0 else 0))
    tok = np.asarray(rows[:max_tokens], dtype=np.int64)
    tok[:, :2] = np.clip(tok[:, :2], 0, 255)
    return tok.astype(np.uint16)
