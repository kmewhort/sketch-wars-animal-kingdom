"""
SketchNet: causal transformer over drawing tokens with two heads sharing one trunk.

  * Semantic head: per-token embedding in a frozen CLIP text space -> open-vocabulary recognition
    of ANY noun list, at every point of the drawing (early recognition = read the last token).
  * Generative head: next token's (dx, dy) as a bivariate GMM in units of the running scale,
    pen state {continue, new stroke, end}, and log-dt -> next-stroke prediction / "AI keeps drawing".

Features are CAUSAL: positions/deltas are divided by the running bbox span of the prefix so far,
so a partial drawing at inference is featurized exactly as the same prefix was during training.
"""

from __future__ import annotations

import math

import torch
from torch import nn
import torch.nn.functional as F

N_FEAT = 8
DT_FEAT = 6  # index of log1p(dt)/6 in featurize()
PEN_CONTINUE, PEN_NEW_STROKE, PEN_END = 0, 1, 2


def featurize(tok: torch.Tensor, valid: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
    """tok: (B, T, 4) float [x, y, dt_ms, stroke_start]; valid: (B, T) bool.
    Returns features (B, T, N_FEAT) and running scale S (B, T)."""
    x, y, dt, st = tok.unbind(-1)
    big = torch.finfo(x.dtype).max
    xmin = torch.cummin(torch.where(valid, x, torch.full_like(x, big)), 1).values
    xmax = torch.cummax(torch.where(valid, x, torch.full_like(x, -big)), 1).values
    ymin = torch.cummin(torch.where(valid, y, torch.full_like(y, big)), 1).values
    ymax = torch.cummax(torch.where(valid, y, torch.full_like(y, -big)), 1).values
    S = torch.clamp(torch.maximum(xmax - xmin, ymax - ymin), min=16.0)
    x0, y0 = x[:, :1], y[:, :1]
    dx = torch.diff(x, dim=1, prepend=x[:, :1])
    dy = torch.diff(y, dim=1, prepend=y[:, :1])
    t_abs = torch.cumsum(dt, 1)
    feats = torch.stack(
        [
            (x - x0) / S,
            (y - y0) / S,
            (x - xmin) / S,  # position inside the running box
            (y - ymin) / S,
            dx / S * 4,
            dy / S * 4,
            torch.log1p(dt) / 6,
            st,
        ],
        -1,
    ) * valid[..., None]
    _ = t_abs
    return feats, S


class SketchNet(nn.Module):
    def __init__(self, d: int = 384, layers: int = 8, heads: int = 6, max_len: int = 256, text_dim: int = 768, n_mix: int = 20,
                 use_dt: bool = True) -> None:
        super().__init__()
        # use_dt=False: the recognizer never sees inter-point timing (timing ablation, plan S4c); the gen head still
        # predicts dt as a target. Stored in the checkpoint config, so eval / export / engine follow it.
        self.use_dt = use_dt
        self.max_len = max_len
        self.n_mix = n_mix
        self.inp = nn.Sequential(nn.Linear(N_FEAT, d), nn.GELU(), nn.Linear(d, d))
        self.pos = nn.Embedding(max_len, d)
        layer = nn.TransformerEncoderLayer(d, heads, 4 * d, dropout=0.1, activation="gelu", batch_first=True, norm_first=True)
        self.trunk = nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)
        self.norm = nn.LayerNorm(d)
        self.sem = nn.Sequential(nn.Linear(d, d), nn.GELU(), nn.Linear(d, text_dim))
        self.logit_scale = nn.Parameter(torch.tensor(math.log(1 / 0.07)))
        self.gen = nn.Linear(d, n_mix * 6 + 3 + 2)
        # Visual-semantic head distilled from CLIP image embeddings of the rendered FULL drawing:
        # carries "what this looks like" beyond the class name -> better transfer to unseen concepts.
        self.img = nn.Sequential(nn.Linear(d, d), nn.GELU(), nn.Linear(d, text_dim))
        # CLIP class-name embeddings all sit at cos ~0.7 to each other, which squashes the semantic
        # logits; anchors are centered on the TRAIN vocabulary mean (saved with the model, so any
        # open vocabulary at inference is centered identically).
        self.register_buffer("anchor_mean", torch.zeros(text_dim))
        self.gen_trunk_grad = 0.1

    def encode(self, feats: torch.Tensor, valid: torch.Tensor) -> torch.Tensor:
        T = feats.shape[1]
        if not self.use_dt:
            feats = feats.clone()
            feats[..., DT_FEAT] = 0
        h = self.inp(feats) + self.pos(torch.arange(T, device=feats.device))[None]
        causal = torch.triu(torch.full((T, T), float("-inf"), device=feats.device), 1)
        h = self.trunk(h, mask=causal, src_key_padding_mask=~valid, is_causal=True)
        return self.norm(h)

    def forward(self, feats: torch.Tensor, valid: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        h = self.encode(feats, valid)
        return F.normalize(self.sem(h), dim=-1), self.gen_out(h)

    def gen_out(self, h: torch.Tensor) -> torch.Tensor:
        """Generative head; its gradient into the shared trunk is scaled by `gen_trunk_grad` so the
        next-point objective can't dominate the representation the semantic head needs."""
        k = self.gen_trunk_grad
        return self.gen(h.detach() + k * (h - h.detach()))

    def img_embed(self, h: torch.Tensor) -> torch.Tensor:
        return F.normalize(self.img(h), dim=-1)

    def prep_anchors(self, anchors: torch.Tensor) -> torch.Tensor:
        return F.normalize(anchors.float() - self.anchor_mean, dim=-1)

    @torch.no_grad()
    def score(self, feats: torch.Tensor, valid: torch.Tensor, anchors: torch.Tensor, beta: float = 0.0,
              text_w: float = 1.0) -> torch.Tensor:
        """Open-vocab logits at the LAST valid token of each sequence: text_w * text head + beta * visual head
        (text_w=0, beta=1 scores the image-distillation head alone)."""
        h = self.encode(feats, valid)
        last = valid.sum(1) - 1
        hl = h[torch.arange(h.shape[0], device=h.device), last]
        cos = text_w * (F.normalize(self.sem(hl), dim=-1).float() @ self.prep_anchors(anchors).T)
        if beta:
            cos = cos + beta * (self.img_embed(hl).float() @ anchors.T)
        return self.logit_scale.exp().clamp(max=100) * cos

    # ---------- generative loss / sampling ----------
    def split_gen(self, g: torch.Tensor):
        M = self.n_mix
        pi, mx, my, sx, sy, rho = g[..., : 6 * M].split(M, -1)
        pen = g[..., 6 * M : 6 * M + 3]
        dt_mu, dt_ls = g[..., 6 * M + 3], g[..., 6 * M + 4]
        # sigma floor ~0.018 x running scale: coordinates are integers in a 0-255 box, so a lower floor
        # lets the mixture collapse onto exact pixel deltas, the NLL runs away, and its gradients
        # swamp the semantic head (measured: grad norm 2 -> 20, semantic accuracy stuck at chance).
        return pi, mx, my, sx.clamp(-4, 3), sy.clamp(-4, 3), torch.tanh(rho) * 0.95, pen, dt_mu, dt_ls.clamp(-5, 3)

    def gen_loss(self, g, tgt_dx, tgt_dy, tgt_pen, tgt_logdt, mask):
        pi, mx, my, sx, sy, rho, pen, dt_mu, dt_ls = self.split_gen(g)
        zx = (tgt_dx[..., None] - mx) / sx.exp()
        zy = (tgt_dy[..., None] - my) / sy.exp()
        z = zx**2 + zy**2 - 2 * rho * zx * zy
        one_m = 1 - rho**2
        log_n = -z / (2 * one_m) - (sx + sy) - 0.5 * torch.log(one_m) - math.log(2 * math.pi)
        lp = torch.logsumexp(F.log_softmax(pi, -1) + log_n, -1)
        has_xy = mask & (tgt_pen != PEN_END)
        l_xy = -(lp * has_xy).sum() / has_xy.sum().clamp(min=1)
        l_pen = (F.cross_entropy(pen.transpose(1, 2), tgt_pen, reduction="none") * mask).sum() / mask.sum()
        l_dt = (((tgt_logdt - dt_mu) / dt_ls.exp()) ** 2 / 2 + dt_ls)
        l_dt = (l_dt * has_xy).sum() / has_xy.sum().clamp(min=1)
        return l_xy, l_pen, l_dt
