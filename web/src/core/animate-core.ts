/**
 * Procedural animation of recognized drawings. Pure and DOM-free.
 *
 * Meta's Animated Drawings recipe without its models: a mask, a 2D triangle mesh inside it, a rig, a deformation and a
 * motion. We already know what the drawing is (its label) and have its strokes as vectors, so the rig comes from the ink
 * geometry and the motion is procedural per family (walk, flap, swim, slither, hop, drive, fly, sail).
 *
 * Everything works in canvas pixels. The same binding deforms the mesh (the AI's painting, cut from the frame) and the
 * person's own strokes (the "lines" look), so the two always move together.
 */

export interface Pt {
  x: number;
  y: number;
}

export type Family =
  | 'person'
  | 'quadruped'
  | 'bird'
  | 'insect'
  | 'swimmer'
  | 'jelly'
  | 'crawler'
  | 'hopper'
  | 'wheeled'
  | 'aircraft'
  | 'boat'
  // Stationary animation families
  // these loop where they are for as long as the drawing lives instead of walking off
  | 'face'
  | 'flower'
  | 'sun';

/** Families that stay where they were drawn and loop. */
export const IN_PLACE: ReadonlySet<Family> = new Set<Family>(['face', 'flower', 'sun']);

// Multi-word keys are matched first. Plurals are folded to the singular before matching.
const FAMILY_WORDS: Record<Family, string[]> = {
  person: [
    'stick man', 'stick figure', 'stickman', 'stick person', 'person', 'man', 'woman', 'boy', 'girl', 'child', 'kid',
    'baby', 'people', 'couple', 'human', 'dancer', 'angel', 'alien', 'robot', 'skeleton', 'ninja', 'pirate', 'king',
    'queen', 'princess', 'prince', 'witch', 'wizard', 'clown', 'astronaut', 'superhero', 'zombie', 'family',
  ],
  quadruped: [
    'cat', 'kitten', 'dog', 'puppy', 'horse', 'pony', 'unicorn', 'cow', 'bull', 'ox', 'pig', 'sheep', 'lamb', 'goat',
    'lion', 'tiger', 'leopard', 'cheetah', 'bear', 'panda', 'elephant', 'giraffe', 'zebra', 'camel', 'llama', 'deer',
    'moose', 'reindeer', 'fox', 'wolf', 'mouse', 'rat', 'hedgehog', 'raccoon', 'squirrel', 'rhinoceros', 'rhino',
    'hippo', 'hippopotamus', 'dinosaur', 't-rex', 'crocodile', 'alligator', 'lizard', 'turtle', 'tortoise', 'monkey',
    'donkey', 'creature', 'animal', 'beast', 'monster',
  ],
  bird: [
    'bird', 'owl', 'parrot', 'eagle', 'hawk', 'duck', 'swan', 'goose', 'flamingo', 'seagull', 'gull', 'crow', 'raven',
    'pigeon', 'dove', 'hummingbird', 'robin', 'sparrow', 'pelican', 'dragon', 'phoenix', 'pterodactyl',
  ],
  insect: ['bee', 'bumblebee', 'butterfly', 'moth', 'dragonfly', 'mosquito', 'ladybug', 'ladybird', 'bat', 'fairy'],
  swimmer: [
    'sea turtle', 'fish', 'goldfish', 'anglerfish', 'shark', 'whale', 'dolphin', 'seahorse', 'stingray', 'manta ray',
    'mermaid', 'tadpole', 'koi',
  ],
  jelly: ['jellyfish', 'octopus', 'squid'],
  crawler: [
    'worm', 'snake', 'caterpillar', 'snail', 'slug', 'eel', 'centipede', 'millipede', 'ant', 'spider', 'scorpion', 'crab',
    'lobster', 'beetle', 'bug',
  ],
  hopper: ['bunny', 'rabbit', 'hare', 'frog', 'toad', 'kangaroo', 'penguin', 'chicken', 'hen', 'rooster', 'grasshopper', 'cricket'],
  wheeled: [
    'fire truck', 'police car', 'race car', 'pickup truck', 'school bus', 'car', 'bus', 'truck', 'van', 'taxi', 'train',
    'tractor', 'bicycle', 'bike', 'motorcycle', 'motorbike', 'scooter', 'skateboard', 'ambulance', 'firetruck',
    'bulldozer', 'tank', 'jeep', 'wagon', 'cart', 'tricycle', 'locomotive',
  ],
  aircraft: [
    'hot air balloon', 'flying saucer', 'airplane', 'aeroplane', 'plane', 'jet', 'helicopter', 'rocket', 'rocketship',
    'spaceship', 'space ship', 'ufo', 'blimp', 'zeppelin', 'drone',
  ],
  boat: [
    'cruise ship', 'pirate ship', 'boat', 'ship', 'sailboat', 'canoe', 'kayak', 'yacht', 'submarine', 'raft', 'speedboat',
    'ferry', 'sailing ship',
  ],
  face: ['smiley face', 'smiling face', 'happy face', 'smiley', 'face', 'emoji', 'head'],
  flower: [
    'palm tree', 'flower', 'rose', 'tulip', 'daisy', 'sunflower', 'dandelion', 'lily', 'poppy', 'tree', 'bush', 'plant',
    'grass', 'seaweed', 'reed', 'leaf', 'fern', 'vine',
  ],
  sun: ['sun', 'star', 'sunshine', 'asterisk', 'sunburst', 'starburst', 'sparkle'],
};

// A drawn part of a body does not walk off ("bird wing"); a face or head blinks instead ("cat head" → face)
// …and things an animal makes are not the animal ("spider web", "bird nest")
const PART_WORDS = new Set(['eye', 'paw', 'wing', 'tail', 'hand', 'foot', 'leg', 'mask', 'ear', 'skull', 'web', 'nest', 'egg', 'track', 'footprint', 'paint']);
const FACE_WORDS = new Set(['face', 'head', 'smiley']);

function singular(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
  return w;
}

const PHRASES: [string, Family][] = Object.entries(FAMILY_WORDS)
  .flatMap(([f, ws]) => ws.map((w) => [w, f as Family] as [string, Family]))
  .sort((a, b) => b[0].length - a[0].length);

/**
 * The motion family for a recognized label, or null when nothing should move: not an animal, person, vehicle, face,
 * plant or sun; a body part; or several things at once ("cat and lizard": one of them cannot walk off alone).
 */
export function familyFor(label: string): Family | null {
  const words = label.toLowerCase().replace(/[^a-z\- ]+/g, ' ').split(/\s+/).filter(Boolean).map(singular);
  if (!words.length || words.includes('and') || words.includes('with')) return null;
  if (words.some((w) => PART_WORDS.has(w))) return null;
  if (words.some((w) => FACE_WORDS.has(w))) return 'face';
  const text = ` ${words.join(' ')} `;
  for (const [phrase, fam] of PHRASES) if (text.includes(` ${phrase} `)) return fam;
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Mask

/** A boolean grid over part of the canvas: cell (i, j) covers [x0 + i·cell, x0 + (i+1)·cell) × [y0 + j·cell, …). */
export interface Mask {
  x0: number;
  y0: number;
  cell: number;
  w: number;
  h: number;
  on: Uint8Array;
}

function strokesBounds(strokes: Pt[][]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of strokes) for (const p of s) {
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null;
}

/**
 * The drawing's area: the strokes drawn thick, every region they enclose filled (whatever the outside cannot reach), then
 * grown by one cell. `cells` is the grid resolution along the longer side.
 */
export function maskFromStrokes(
  strokes: Pt[][], opts: { cells?: number; strokeWidth?: number; padCells?: number } = {},
): Mask | null {
  const b = strokesBounds(strokes);
  if (!b) return null;
  const cells = opts.cells ?? 48;
  const span = Math.max(b.maxX - b.minX, b.maxY - b.minY, 1);
  const cell = Math.max(2, span / cells);
  const sw = opts.strokeWidth ?? Math.max(cell * 1.2, 6);
  const pad = (opts.padCells ?? 2) * cell + sw; // room for addDiffMask to grow into
  const x0 = b.minX - pad, y0 = b.minY - pad;
  const w = Math.ceil((b.maxX - b.minX + 2 * pad) / cell), h = Math.ceil((b.maxY - b.minY + 2 * pad) / cell);
  const ink = new Uint8Array(w * h);
  const r = Math.max(0.5, sw / 2 / cell);
  const stamp = (cx: number, cy: number) => {
    const i0 = Math.floor(cx - r), i1 = Math.ceil(cx + r), j0 = Math.floor(cy - r), j1 = Math.ceil(cy + r);
    for (let j = Math.max(0, j0); j <= Math.min(h - 1, j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(w - 1, i1); i++)
        if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= r * r + 0.25) ink[j * w + i] = 1;
  };
  for (const s of strokes) {
    for (let k = 0; k < s.length; k++) {
      const a = s[k], c = s[Math.min(k + 1, s.length - 1)];
      const ax = (a.x - x0) / cell, ay = (a.y - y0) / cell, cx = (c.x - x0) / cell, cy = (c.y - y0) / cell;
      const n = Math.max(1, Math.ceil(Math.hypot(cx - ax, cy - ay) * 2));
      for (let t = 0; t <= n; t++) stamp(ax + ((cx - ax) * t) / n, ay + ((cy - ay) * t) / n);
    }
  }
  // flood the outside from the border; everything it cannot reach is the drawing
  const out = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let i = 0; i < w; i++) stack.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) stack.push(j * w, j * w + w - 1);
  while (stack.length) {
    const q = stack.pop()!;
    if (out[q] || ink[q]) continue;
    out[q] = 1;
    const i = q % w, j = (q / w) | 0;
    if (i > 0) stack.push(q - 1);
    if (i < w - 1) stack.push(q + 1);
    if (j > 0) stack.push(q - w);
    if (j < h - 1) stack.push(q + w);
  }
  const on = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let hit = 0;
      for (let dj = -1; dj <= 1 && !hit; dj++)
        for (let di = -1; di <= 1 && !hit; di++) {
          const ii = i + di, jj = j + dj;
          if (ii >= 0 && jj >= 0 && ii < w && jj < h && !out[jj * w + ii]) hit = 1;
        }
      on[j * w + i] = hit;
    }
  return { x0, y0, cell, w, h, on };
}

/**
 * What the AI painted: pixels of `frame` that differ from the dream before the ink (`before`, the server's `cluster_bg`)
 * by more than `threshold` (0–255, max over RGB), sampled onto `mask`'s grid and OR-ed into a copy of it. Both images
 * are RGBA, `imgW` wide, in canvas pixels scaled by `scale` (image px per canvas px).
 */
export function addDiffMask(
  mask: Mask, frame: Uint8ClampedArray, before: Uint8ClampedArray, imgW: number, imgH: number, scale: number,
  threshold = 40, minShare = 0.35, maxGrow = 4,
): Mask {
  const on = mask.on.slice();
  // only within `maxGrow` cells of the ink: the rest of the dream drifts between frames too
  const near = new Uint8Array(mask.w * mask.h);
  for (let j = 0; j < mask.h; j++)
    for (let i = 0; i < mask.w; i++) {
      if (!mask.on[j * mask.w + i]) continue;
      for (let jj = Math.max(0, j - maxGrow); jj <= Math.min(mask.h - 1, j + maxGrow); jj++)
        for (let ii = Math.max(0, i - maxGrow); ii <= Math.min(mask.w - 1, i + maxGrow); ii++) near[jj * mask.w + ii] = 1;
    }
  for (let j = 0; j < mask.h; j++)
    for (let i = 0; i < mask.w; i++) {
      if (on[j * mask.w + i] || !near[j * mask.w + i]) continue;
      let hits = 0, n = 0;
      for (let sj = 0; sj < 3; sj++)
        for (let si = 0; si < 3; si++) {
          const x = Math.floor((mask.x0 + (i + (si + 0.5) / 3) * mask.cell) * scale);
          const y = Math.floor((mask.y0 + (j + (sj + 0.5) / 3) * mask.cell) * scale);
          if (x < 0 || y < 0 || x >= imgW || y >= imgH) continue;
          const o = (y * imgW + x) * 4;
          const d = Math.max(Math.abs(frame[o] - before[o]), Math.abs(frame[o + 1] - before[o + 1]), Math.abs(frame[o + 2] - before[o + 2]));
          n++;
          if (d > threshold) hits++;
        }
      if (n && hits / n >= minShare) on[j * mask.w + i] = 1;
    }
  return { ...mask, on: largestComponent({ ...mask, on }) };
}

/**
 * Soft see-through edges for the cut-out (in image pixels), so the mesh's square cells don't drag scenery along: fully
 * opaque inside the ink's own area (`ink`), fading with how much the AI changed each pixel in the area it grew into
 * (`grown`, from `addDiffMask`; pass `before` null to use the ink area alone), then blurred a little. Returns the alpha
 * for the image rectangle covering `grown`.
 */
export function spriteAlpha(
  ink: Mask, grown: Mask, frame: Uint8ClampedArray, before: Uint8ClampedArray | null, imgW: number, imgH: number,
  scale: number, lo = 35, hi = 85,
): { x: number; y: number; w: number; h: number; alpha: Uint8ClampedArray } {
  const x = Math.max(0, Math.floor(grown.x0 * scale)), y = Math.max(0, Math.floor(grown.y0 * scale));
  const x1 = Math.min(imgW, Math.ceil((grown.x0 + grown.w * grown.cell) * scale));
  const y1 = Math.min(imgH, Math.ceil((grown.y0 + grown.h * grown.cell) * scale));
  const w = Math.max(0, x1 - x), h = Math.max(0, y1 - y);
  let a = new Float32Array(w * h);
  const cellAt = (m: Mask, px: number, py: number) => {
    const i = Math.floor(((px + 0.5) / scale - m.x0) / m.cell), j = Math.floor(((py + 0.5) / scale - m.y0) / m.cell);
    return i >= 0 && j >= 0 && i < m.w && j < m.h && m.on[j * m.w + i] === 1;
  };
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      const px = x + xx, py = y + yy;
      if (cellAt(ink, px, py)) { a[yy * w + xx] = 1; continue; }
      if (!before || !cellAt(grown, px, py)) continue;
      const o = (py * imgW + px) * 4;
      const d = Math.max(Math.abs(frame[o] - before[o]), Math.abs(frame[o + 1] - before[o + 1]), Math.abs(frame[o + 2] - before[o + 2]));
      a[yy * w + xx] = clamp01((d - lo) / (hi - lo));
    }
  // two passes of a 5x5 box blur: a soft rim instead of the cells' staircase
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(w * h);
    for (let yy = 0; yy < h; yy++)
      for (let xx = 0; xx < w; xx++) {
        let sum = 0, n = 0;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const u = xx + dx, v = yy + dy;
            if (u >= 0 && v >= 0 && u < w && v < h) { sum += a[v * w + u]; n++; }
          }
        b[yy * w + xx] = sum / n;
      }
    a = b;
  }
  const alpha = new Uint8ClampedArray(w * h);
  for (let k = 0; k < a.length; k++) alpha[k] = Math.round(a[k] * 255);
  return { x, y, w, h, alpha };
}

/**
 * How far the dream drifted between `before` and `frame` away from the drawing: the mean max-over-RGB difference (0–255)
 * on a band `bandCells` wide just outside `mask`'s rectangle, which is scenery, not the drawing. Big when the scene
 * morphed since the ink arrived: then `before` no longer shows what is behind the drawing, and its difference from
 * `frame` is not the AI's painting of it.
 */
export function sceneDrift(
  mask: Mask, frame: Uint8ClampedArray, before: Uint8ClampedArray, imgW: number, imgH: number, scale: number, bandCells = 3,
): number {
  const x0 = mask.x0 * scale, y0 = mask.y0 * scale;
  const x1 = (mask.x0 + mask.w * mask.cell) * scale, y1 = (mask.y0 + mask.h * mask.cell) * scale;
  const band = bandCells * mask.cell * scale;
  const step = Math.max(2, Math.round(band / 6));
  let sum = 0, n = 0;
  for (let y = Math.max(0, Math.floor(y0 - band)); y < Math.min(imgH, y1 + band); y += step)
    for (let x = Math.max(0, Math.floor(x0 - band)); x < Math.min(imgW, x1 + band); x += step) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) continue;
      const o = (Math.floor(y) * imgW + Math.floor(x)) * 4;
      sum += Math.max(Math.abs(frame[o] - before[o]), Math.abs(frame[o + 1] - before[o + 1]), Math.abs(frame[o + 2] - before[o + 2]));
      n++;
    }
  return n ? sum / n : 0;
}

/** The mask grown by `cells` in every direction (a square neighbourhood). */
export function dilateMask(m: Mask, cells: number): Mask {
  const on = new Uint8Array(m.on.length);
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++) {
      if (!m.on[j * m.w + i]) continue;
      for (let jj = Math.max(0, j - cells); jj <= Math.min(m.h - 1, j + cells); jj++)
        for (let ii = Math.max(0, i - cells); ii <= Math.min(m.w - 1, i + cells); ii++) on[jj * m.w + ii] = 1;
    }
  return { ...m, on };
}

/**
 * Fills in what is behind a drawing from what is around it (push-pull): `known` (0–1 per pixel) says how much each
 * pixel of the RGBA image `rgba` can be trusted; the rest is filled by smooth interpolation from the known pixels.
 * Returns opaque RGBA. Used to cover the place a walker left when the dream from before the ink is out of date.
 */
export function pushPullFill(rgba: Uint8ClampedArray, w: number, h: number, known: Float32Array): Uint8ClampedArray {
  interface Level { w: number; h: number; c: Float32Array; k: Float32Array } // premultiplied colour, weight 0–1
  const first: Level = { w, h, c: new Float32Array(w * h * 3), k: new Float32Array(w * h) };
  for (let q = 0; q < w * h; q++) {
    const k = clamp01(known[q]);
    first.k[q] = k;
    for (let ch = 0; ch < 3; ch++) first.c[q * 3 + ch] = rgba[q * 4 + ch] * k;
  }
  const levels = [first];
  let cur = first;
  while (cur.w > 1 || cur.h > 1) {
    const nw = Math.max(1, Math.ceil(cur.w / 2)), nh = Math.max(1, Math.ceil(cur.h / 2));
    const nx: Level = { w: nw, h: nh, c: new Float32Array(nw * nh * 3), k: new Float32Array(nw * nh) };
    for (let y = 0; y < nh; y++)
      for (let x = 0; x < nw; x++) {
        let k = 0, r = 0, g = 0, b = 0;
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const sx = 2 * x + dx, sy = 2 * y + dy;
            if (sx >= cur.w || sy >= cur.h) continue;
            const q = sy * cur.w + sx;
            k += cur.k[q]; r += cur.c[3 * q]; g += cur.c[3 * q + 1]; b += cur.c[3 * q + 2];
          }
        const q = y * nw + x;
        const kk = Math.min(1, k);
        if (k > 0) { nx.c[3 * q] = (r / k) * kk; nx.c[3 * q + 1] = (g / k) * kk; nx.c[3 * q + 2] = (b / k) * kk; }
        nx.k[q] = kk;
      }
    levels.push(nx);
    cur = nx;
  }
  // pull: each level's unknown part from the (complete) coarser level, sampled bilinearly
  let coarse = new Float32Array(3); // colour of the 1x1 top level
  const top = levels[levels.length - 1];
  for (let ch = 0; ch < 3; ch++) coarse[ch] = top.k[0] > 0 ? top.c[ch] / top.k[0] : 128;
  let cw = 1, chh = 1;
  for (let li = levels.length - 2; li >= 0; li--) {
    const L = levels[li];
    const out = new Float32Array(L.w * L.h * 3);
    for (let y = 0; y < L.h; y++)
      for (let x = 0; x < L.w; x++) {
        const fx = Math.min(cw - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), fy = Math.min(chh - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
        const xa = Math.floor(fx), ya = Math.floor(fy), xb = Math.min(cw - 1, xa + 1), yb = Math.min(chh - 1, ya + 1);
        const tx = fx - xa, ty = fy - ya;
        const q = y * L.w + x;
        for (let ch = 0; ch < 3; ch++) {
          const v = (1 - ty) * ((1 - tx) * coarse[(ya * cw + xa) * 3 + ch] + tx * coarse[(ya * cw + xb) * 3 + ch])
            + ty * ((1 - tx) * coarse[(yb * cw + xa) * 3 + ch] + tx * coarse[(yb * cw + xb) * 3 + ch]);
          out[3 * q + ch] = L.c[3 * q + ch] + (1 - L.k[q]) * v;
        }
      }
    coarse = out; cw = L.w; chh = L.h;
  }
  const res = new Uint8ClampedArray(w * h * 4);
  for (let q = 0; q < w * h; q++) {
    for (let ch = 0; ch < 3; ch++) res[q * 4 + ch] = Math.round(coarse[3 * q + ch]);
    res[q * 4 + 3] = 255;
  }
  return res;
}

function largestComponent(m: Mask): Uint8Array {
  const lab = new Int32Array(m.w * m.h).fill(-1);
  let best = -1, bestN = 0, id = 0;
  for (let q0 = 0; q0 < lab.length; q0++) {
    if (!m.on[q0] || lab[q0] >= 0) continue;
    let n = 0;
    const st = [q0];
    lab[q0] = id;
    while (st.length) {
      const q = st.pop()!;
      n++;
      const i = q % m.w, j = (q / m.w) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj, qq = jj * m.w + ii;
        if (ii >= 0 && jj >= 0 && ii < m.w && jj < m.h && m.on[qq] && lab[qq] < 0) { lab[qq] = id; st.push(qq); }
      }
    }
    if (n > bestN) { bestN = n; best = id; }
    id++;
  }
  const out = new Uint8Array(m.on.length);
  for (let q = 0; q < out.length; q++) out[q] = lab[q] === best ? 1 : 0;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Mesh

export interface Mesh {
  verts: Pt[];
  tris: number[]; // vertex index triples
}

/** Two triangles per mask cell, sharing corners: the rest positions double as texture coordinates. */
export function meshFromMask(m: Mask): Mesh {
  const index = new Map<number, number>();
  const verts: Pt[] = [];
  const tris: number[] = [];
  const corner = (i: number, j: number) => {
    const key = j * (m.w + 1) + i;
    let v = index.get(key);
    if (v === undefined) {
      v = verts.length;
      index.set(key, v);
      verts.push({ x: m.x0 + i * m.cell, y: m.y0 + j * m.cell });
    }
    return v;
  };
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++) {
      if (!m.on[j * m.w + i]) continue;
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1);
      tris.push(a, b, c, a, c, d);
    }
  return { verts, tris };
}

// ---------------------------------------------------------------------------------------------------------------------
// Rig

export interface Limb {
  kind: 'leg' | 'arm';
  pivot: Pt; // joint (hip / shoulder) the limb swings about
  length: number;
  phase: number; // radians
  cells: Set<number>; // mask cells belonging to it
}

export interface Wheel {
  c: Pt;
  r: number;
}

export interface Rig {
  family: Family;
  mask: Mask;
  center: Pt;
  top: number;
  bottom: number;
  left: number;
  right: number;
  size: number; // longer side, px
  axis: Pt; // body axis (unit), for swimmers and crawlers
  limbs: Limb[];
  wheels: Wheel[];
  facing: 1 | -1 | 0; // +1: the head / front is toward +x; 0 unknown
  eyes: Wheel[]; // faces: each eye's centre and radius
  disc: Wheel | null; // suns: the round middle; what lies beyond it is rays
}

function cellsOf(m: Mask): { i: number; j: number }[] {
  const out: { i: number; j: number }[] = [];
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (m.on[j * m.w + i]) out.push({ i, j });
  return out;
}

/** Connected groups of the mask cells for which `keep(i, j)` holds (4-neighbour). */
function components(m: Mask, keep: (i: number, j: number) => boolean): Set<number>[] {
  const seen = new Uint8Array(m.w * m.h);
  const out: Set<number>[] = [];
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++) {
      const q0 = j * m.w + i;
      if (!m.on[q0] || seen[q0] || !keep(i, j)) continue;
      const comp = new Set<number>();
      const st = [q0];
      seen[q0] = 1;
      while (st.length) {
        const q = st.pop()!;
        comp.add(q);
        const ci = q % m.w, cj = (q / m.w) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = ci + di, jj = cj + dj, qq = jj * m.w + ii;
          if (ii >= 0 && jj >= 0 && ii < m.w && jj < m.h && m.on[qq] && !seen[qq] && keep(ii, jj)) { seen[qq] = 1; st.push(qq); }
        }
      }
      out.push(comp);
    }
  return out;
}

/** Closed, round strokes in the lower half: the wheels a vehicle drawing almost always has. */
export function findWheels(strokes: Pt[][], midY: number, size: number): Wheel[] {
  const out: Wheel[] = [];
  for (const s of strokes) {
    if (s.length < 6) continue;
    let len = 0;
    for (let k = 1; k < s.length; k++) len += Math.hypot(s[k].x - s[k - 1].x, s[k].y - s[k - 1].y);
    const gap = Math.hypot(s[0].x - s[s.length - 1].x, s[0].y - s[s.length - 1].y);
    if (len < size * 0.08 || gap > len * 0.2) continue;
    const c = { x: s.reduce((a, p) => a + p.x, 0) / s.length, y: s.reduce((a, p) => a + p.y, 0) / s.length };
    const d = s.map((p) => Math.hypot(p.x - c.x, p.y - c.y));
    const mean = d.reduce((a, v) => a + v, 0) / d.length;
    const sd = Math.sqrt(d.reduce((a, v) => a + (v - mean) ** 2, 0) / d.length);
    if (mean > 0 && sd / mean < 0.25 && c.y > midY && mean < size * 0.35) out.push({ c, r: mean });
  }
  return out;
}

/**
 * Eyes: small marks (dots, circles, short strokes) in the upper two thirds of a face, away from its outline, taken in
 * pairs by height. Up to two are kept (the pair closest in height).
 */
export function findEyes(strokes: Pt[][], box: { top: number; bottom: number; left: number; right: number }, size: number): Wheel[] {
  const H = box.bottom - box.top, W = box.right - box.left;
  const marks: Wheel[] = [];
  for (const s of strokes) {
    const b = strokesBounds([s]);
    if (!b) continue;
    const ext = Math.max(b.maxX - b.minX, b.maxY - b.minY);
    const c = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    if (ext > size * 0.3) continue;
    if (c.y > box.top + 0.65 * H || c.y < box.top + 0.12 * H) continue;
    if (c.x < box.left + 0.12 * W || c.x > box.right - 0.12 * W) continue;
    marks.push({ c, r: Math.max(ext / 2, size * 0.03) });
  }
  if (marks.length <= 2) return marks;
  let best: [number, number] = [0, 1], bestD = Infinity;
  for (let a = 0; a < marks.length; a++)
    for (let b2 = a + 1; b2 < marks.length; b2++) {
      const dy = Math.abs(marks[a].c.y - marks[b2].c.y), dx = Math.abs(marks[a].c.x - marks[b2].c.x);
      const d = dy - 0.2 * dx; // level, and apart
      if (dx > W * 0.15 && d < bestD) { bestD = d; best = [a, b2]; }
    }
  return [marks[best[0]], marks[best[1]]];
}

/** A sun's disc: its largest closed round stroke, else a circle of a third of its size around the middle. */
export function findDisc(strokes: Pt[][], center: Pt, size: number): Wheel {
  const round = findWheels(strokes, -Infinity, size * 3).sort((a, b) => b.r - a.r)[0];
  return round ?? { c: center, r: size / 6 };
}

/** The rig for a drawing of `family`: its body box and axis, limbs, wheels and facing, all from the ink geometry. */
export function buildRig(family: Family, strokes: Pt[][], mask: Mask): Rig {
  const cells = cellsOf(mask);
  const cx = (i: number) => mask.x0 + (i + 0.5) * mask.cell;
  const cy = (j: number) => mask.y0 + (j + 0.5) * mask.cell;
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, sx = 0, sy = 0;
  for (const { i, j } of cells) {
    const x = cx(i), y = cy(j);
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    sx += x; sy += y;
  }
  const n = Math.max(1, cells.length);
  const center = { x: sx / n, y: sy / n };
  // principal axis of the area
  let xx = 0, yy = 0, xy = 0;
  for (const { i, j } of cells) {
    const dx = cx(i) - center.x, dy = cy(j) - center.y;
    xx += dx * dx; yy += dy * dy; xy += dx * dy;
  }
  const ang = 0.5 * Math.atan2(2 * xy, xx - yy);
  let axis = { x: Math.cos(ang), y: Math.sin(ang) };
  if (axis.x < 0) axis = { x: -axis.x, y: -axis.y };
  const size = Math.max(right - left, bottom - top, mask.cell);
  const rig: Rig = {
    family, mask, center, top, bottom, left, right, size, axis, limbs: [], wheels: [], facing: 0, eyes: [], disc: null,
  };
  const H = bottom - top, W = right - left;

  if (family === 'quadruped' || family === 'hopper') {
    // Legs: below the belly line the figure splits into separate parts. Scan from 40 % of the height down for the line
    // giving the most parts (2–4, each at least 2 cells), preferring the highest such line (the longest legs). The old
    // rule (below the lowest row at least half the widest) found 0–2 legs on most live animals, so they slid.
    let belly = -1;
    let legs: Set<number>[] = [];
    for (let j = Math.floor((top + 0.4 * H - mask.y0) / mask.cell); cy(j) < bottom - 1.5 * mask.cell; j++) {
      const parts = components(mask, (_i, jj) => jj > j).filter((c) => c.size >= 2);
      if (parts.length >= 2 && parts.length <= 6 && Math.min(parts.length, 4) > Math.min(legs.length, 4)) { belly = j; legs = parts; }
    }
    if (legs.length > 4) legs = legs.sort((a, b) => b.size - a.size).slice(0, 4);
    if (belly < 0) {
      // no separate legs (a sitting or blob-shaped animal): the front and back of the underside step as two blocks
      belly = Math.floor((top + 0.7 * H - mask.y0) / mask.cell);
      const under = components(mask, (_i, jj) => jj > belly)[0];
      if (under && under.size >= 2) {
        const midX = center.x;
        const front = new Set<number>(), back = new Set<number>();
        for (const q of under) (cx(q % mask.w) < midX ? front : back).add(q);
        legs = [front, back].filter((c) => c.size >= 1);
      }
    }
    const legLen = (bottom - cy(belly)) || mask.cell;
    legs
      .map((c) => ({ c, x: [...c].reduce((a, q) => a + cx(q % mask.w), 0) / c.size }))
      .sort((a, b) => a.x - b.x)
      .forEach(({ c, x }, k, all) => rig.limbs.push({
        kind: 'leg', pivot: { x, y: cy(belly) }, length: legLen,
        // diagonal gait with four (front-left with back-right); alternating with two or three
        phase: all.length === 4 ? ((k % 2 === 0) === (k < 2) ? 0 : Math.PI) : k % 2 ? Math.PI : 0, cells: c,
      }));
    // the head stands higher than the tail end: compare the top of the outer thirds
    const third = W / 3;
    let topL = Infinity, topR = Infinity;
    for (const { i, j } of cells) {
      const x = cx(i), y = cy(j);
      if (x < left + third) topL = Math.min(topL, y);
      if (x > right - third) topR = Math.min(topR, y);
    }
    if (Math.abs(topL - topR) > 0.08 * H) rig.facing = topL < topR ? -1 : 1;
  } else if (family === 'person') {
    const torsoHalf = Math.max(mask.cell * 1.5, 0.12 * H);
    const shoulderY = top + 0.28 * H;
    // the crotch: the highest line from mid-height down below which the figure splits into two or more legs
    let hipY = top + 0.55 * H;
    let legs = components(mask, (_i, j) => cy(j) > hipY).filter((c) => c.size >= 2);
    for (let y = hipY; legs.length < 2 && y < bottom - 2 * mask.cell; y += mask.cell) {
      const split = components(mask, (_i, j) => cy(j) > y).filter((c) => c.size >= 2);
      if (split.length >= 2) { hipY = y; legs = split; }
    }
    legs
      .map((c) => ({ c, x: [...c].reduce((a, q) => a + cx(q % mask.w), 0) / c.size }))
      .sort((a, b) => a.x - b.x)
      .forEach(({ c }, k) => rig.limbs.push({
        kind: 'leg', pivot: { x: center.x, y: hipY }, length: bottom - hipY, phase: k % 2 ? Math.PI : 0, cells: c,
      }));
    const arms = components(mask, (i, j) => cy(j) > top + 0.18 * H && cy(j) < hipY && Math.abs(cx(i) - center.x) > torsoHalf)
      .filter((c) => c.size >= 2);
    for (const c of arms) {
      const ax = [...c].reduce((a, q) => a + cx(q % mask.w), 0) / c.size;
      const side = ax < center.x ? -1 : 1;
      rig.limbs.push({
        kind: 'arm', pivot: { x: center.x + side * torsoHalf, y: shoulderY }, length: Math.abs(ax - center.x) * 2,
        phase: side < 0 ? Math.PI : 0, cells: c,
      });
    }
  } else if (family === 'wheeled') {
    rig.wheels = findWheels(strokes, center.y, size);
  } else if (family === 'face') {
    rig.eyes = findEyes(strokes, { top, bottom, left, right }, size);
  } else if (family === 'sun') {
    rig.disc = findDisc(strokes, center, size);
  }
  return rig;
}

// ---------------------------------------------------------------------------------------------------------------------
// Motion: a path across the scene, and the body's own movement along it

export interface Path {
  strideHz?: number; // fixed cadence for continuously walking game sprites
  dx: number; // total travel
  dy: number;
  duration: number; // s
  flip: boolean; // mirror the drawing so its front leads
  exits: boolean; // leaves the canvas (vehicles): released at the end instead of landing
  hops: number; // hoppers: number of hops
  bank: number; // aircraft: radians
  loop: boolean; // in place: no travel; `duration` is only the ease-in, and it runs until the drawing fades
}

const SPEED: Record<Family, number> = {
  // Body lengths per second
  person: 0.15, quadruped: 0.2, bird: 0.37, insect: 0.3, swimmer: 0.23, jelly: 0.08, crawler: 0.07, hopper: 0.3,
  wheeled: 0.47, aircraft: 0.53, boat: 0.1, face: 0, flower: 0, sun: 0,
};

/**
 * Where the drawing goes: toward its front if there is room, else the other way (mirrored when its front is known), at
 * its family's pace for `seconds`, staying `margin` px inside the canvas unless it is a vehicle that may drive off.
 * `rand` in [0, 1) picks the details.
 */
export function planPath(rig: Rig, canvasW: number, canvasH: number, seconds = 5, rand = 0.5, margin = 24): Path {
  const f = rig.family;
  if (IN_PLACE.has(f)) return { dx: 0, dy: 0, duration: 1.2, flip: false, exits: false, hops: 0, bank: 0, loop: true };
  const want = SPEED[f] * rig.size * seconds;
  const roomR = canvasW - margin - rig.right, roomL = rig.left - margin;
  let dir: 1 | -1 = rig.facing !== 0 ? rig.facing : roomR >= roomL ? 1 : -1;
  if ((dir > 0 ? roomR : roomL) < Math.min(want, rig.size)) dir = dir > 0 ? -1 : 1;
  const flip = rig.facing !== 0 && dir !== rig.facing;
  const room = Math.max(0, dir > 0 ? roomR : roomL);
  const exits = (f === 'wheeled' || f === 'aircraft') && rand < 0.5;
  let dx = dir * (exits ? Math.max(want, room + rig.size + 2 * margin) : Math.min(want, room));
  let dy = 0;
  if (f === 'aircraft') dy = -Math.abs(dx) * (exits ? 0.35 : 0.15);
  if (f === 'bird' || f === 'insect') dy = (rand - 0.5) * 0.4 * Math.abs(dx);
  if (!exits) dy = Math.max(margin - rig.top, Math.min(canvasH - margin - rig.bottom, dy));
  if (f === 'jelly') { dx *= 0.3; dy = -Math.min(rig.top - margin, rig.size * 0.6); }
  const hops = f === 'hopper' ? Math.max(1, Math.round(Math.abs(dx) / (rig.size * 0.8))) : 0;
  return { dx, dy, duration: seconds, flip, exits, hops, bank: f === 'aircraft' ? -0.12 * dir : 0, loop: false };
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Movement strength over the trip: 0 at both ends so the drawing leaves and lands at rest. */
export function envelope(t: number, duration: number, ramp = 0.6): number {
  const r = Math.min(ramp, duration / 3);
  return smooth(clamp01(t / r)) * smooth(clamp01((duration - t) / r));
}

/** Movement strength for a path at time t: in place it eases in and then stays on. */
export function pathEnvelope(path: Path, t: number): number {
  return path.loop ? smooth(clamp01(t / path.duration)) : envelope(t, path.duration);
}

/**
 * Brightness multiplier at time t (1 = as painted). Suns flicker: two slow waves and a faster shimmer, within ±12 %.
 */
export function glowAt(rig: Rig, path: Path, t: number): number {
  if (rig.family !== 'sun') return 1;
  const w = Math.sin(t * 2.1) * 0.5 + Math.sin(t * 3.7 + 1.3) * 0.3 + Math.sin(t * 11.3) * 0.2;
  return 1 + 0.12 * w * pathEnvelope(path, t);
}

/** Eyelid closure at time t, 0 open … 1 shut: a quick blink every 2.5–4.5 s, now and then a double blink. */
export function blinkAt(t: number, seed = 0): number {
  const period = 2.5 + 2 * ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const k = Math.floor(t / period);
  const local = t - k * period;
  const one = (x: number) => (x >= 0 && x < 0.16 ? Math.sin((Math.PI * x) / 0.16) : 0);
  return Math.max(one(local - (period - 0.4)), k % 3 === 2 ? one(local - (period - 0.15)) : 0);
}

/** Root offset at time t: eased travel, plus hops / bobs. */
/** Steps taken by time t: legs move with the ground covered (a stride is ~a fifth of the body). */
export function strideCycle(rig: Rig, path: Path, t: number): number {
  if (path.strideHz) return t * path.strideHz;
  return (Math.abs(path.dx) * smooth(clamp01(t / path.duration))) / Math.max(1, rig.size * 0.22);
}

export function rootAt(rig: Rig, path: Path, t: number): { x: number; y: number; angle: number } {
  if (path.loop) return { x: 0, y: 0, angle: 0 };
  const u = clamp01(t / path.duration);
  const e = envelope(t, path.duration);
  const travel = path.exits ? u * u : smooth(u);
  let x = path.dx * travel, y = path.dy * travel, angle = 0;
  const f = rig.family;
  if (f === 'hopper' && path.hops) {
    const k = u * path.hops;
    y -= Math.abs(Math.sin(Math.PI * k)) * rig.size * 0.35;
    x = path.dx * (Math.floor(k) + smooth(k - Math.floor(k))) / path.hops;
  }
  if (f === 'bird' || f === 'insect') y += Math.sin(t * 2 * Math.PI * 0.8) * rig.size * 0.08 * e;
  if (f === 'swimmer') y += Math.sin(t * 2 * Math.PI * 0.4) * rig.size * 0.06 * e;
  if (f === 'boat') { y += Math.sin(t * 2 * Math.PI * 0.5) * rig.size * 0.04 * e; angle = Math.sin(t * 2 * Math.PI * 0.5 + 1) * 0.07 * e; }
  if (f === 'wheeled') y -= Math.abs(Math.sin(t * 2 * Math.PI * 2.2)) * rig.size * 0.015 * e;
  if (f === 'aircraft') angle = path.bank * e;
  // a bob in time with the steps (twice per stride: each footfall)
  if (f === 'person' || f === 'quadruped') y -= Math.abs(Math.sin(2 * Math.PI * strideCycle(rig, path, t))) * rig.size * 0.03 * e;
  return { x, y, angle };
}

// ---------------------------------------------------------------------------------------------------------------------
// Binding and posing

export interface Binding {
  rest: Pt[];
  limb: Int16Array; // limb index or -1
  weight: Float32Array; // how much of the limb's swing applies (0 at the joint)
  wheel: Int16Array; // wheel index or -1
  along: Float32Array; // swimmers / crawlers: position along the body axis, -1 (rear) … 1 (front)
  across: Float32Array; // insects: signed distance from the centre line / half width
  height: Float32Array; // 0 at the bottom … 1 at the top
}

/** Binds points (mesh vertices or stroke points) to the rig once; posing is then a cheap per-frame loop. */
export function bind(rig: Rig, pts: Pt[]): Binding {
  const m = rig.mask;
  const N = pts.length;
  const b: Binding = {
    rest: pts.map((p) => ({ x: p.x, y: p.y })), limb: new Int16Array(N).fill(-1), weight: new Float32Array(N),
    wheel: new Int16Array(N).fill(-1), along: new Float32Array(N), across: new Float32Array(N), height: new Float32Array(N),
  };
  const halfLen = Math.max(1, Math.abs(rig.right - rig.left) / 2, Math.abs(rig.bottom - rig.top) / 2);
  const front = rig.facing !== 0 ? rig.facing : 1;
  for (let k = 0; k < N; k++) {
    const p = pts[k];
    const i = Math.min(m.w - 1, Math.max(0, Math.floor((p.x - m.x0) / m.cell)));
    const j = Math.min(m.h - 1, Math.max(0, Math.floor((p.y - m.y0) / m.cell)));
    // a mesh corner touches up to four cells: take the first limb among them
    for (const [di, dj] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
      const q = (j + dj) * m.w + (i + di);
      const li = rig.limbs.findIndex((l) => l.cells.has(q));
      if (li >= 0) {
        const l = rig.limbs[li];
        b.limb[k] = li;
        b.weight[k] = clamp01(Math.hypot(p.x - l.pivot.x, p.y - l.pivot.y) / Math.max(1, l.length * 0.35));
        break;
      }
    }
    rig.wheels.forEach((w, wi) => { if (Math.hypot(p.x - w.c.x, p.y - w.c.y) <= w.r * 1.15) b.wheel[k] = wi; });
    const dx = p.x - rig.center.x, dy = p.y - rig.center.y;
    b.along[k] = Math.max(-1, Math.min(1, ((dx * rig.axis.x + dy * rig.axis.y) / halfLen) * front));
    b.across[k] = Math.max(-1.5, Math.min(1.5, dx / Math.max(1, (rig.right - rig.left) / 2)));
    b.height[k] = clamp01((rig.bottom - p.y) / Math.max(1, rig.bottom - rig.top));
  }
  return b;
}

const c0 = (rig: Rig): Pt => rig.center;

const rot = (p: Pt, c: Pt, a: number): Pt => {
  const s = Math.sin(a), co = Math.cos(a), dx = p.x - c.x, dy = p.y - c.y;
  return { x: c.x + dx * co - dy * s, y: c.y + dx * s + dy * co };
};

/**
 * Positions at time t (seconds since the walk began), written into `out` as x, y pairs. At t = 0 and t = duration every
 * point is at rest (plus the root offset), so the drawing leaves and lands without a jump.
 */
export function pose(rig: Rig, b: Binding, path: Path, t: number, out: Float32Array): void {
  const e = pathEnvelope(path, t);
  const root = rootAt(rig, path, t);
  const blink = rig.family === 'face' ? blinkAt(t) * e : 0;
  const sway = rig.family === 'flower' ? (Math.sin(2 * Math.PI * t * 0.35) * 0.7 + Math.sin(2 * Math.PI * t * 0.83 + 2) * 0.3) * 0.09 * e : 0;
  const base = { x: c0(rig).x, y: rig.bottom };
  const f = rig.family;
  const cycle = strideCycle(rig, path, t); // legs move with the ground covered
  const c = rig.center;
  const flipX = path.flip ? -1 : 1;
  for (let k = 0; k < b.rest.length; k++) {
    let p = b.rest[k];
    const li = b.limb[k];
    if (li >= 0) {
      const l = rig.limbs[li];
      const amp = l.kind === 'leg' ? 0.45 : 0.6;
      p = rot(p, l.pivot, Math.sin(2 * Math.PI * cycle + l.phase) * amp * b.weight[k] * e);
    }
    if (b.wheel[k] >= 0) {
      const w = rig.wheels[b.wheel[k]];
      p = rot(p, w.c, (path.dx * smooth(clamp01(t / path.duration))) / Math.max(1, w.r) * flipX);
    }
    if (f === 'swimmer' || f === 'crawler') {
      // a wave travelling from front to rear; swimmers wag mostly the rear half
      const a = b.along[k];
      const reach = f === 'swimmer' ? Math.pow((1 - a) / 2, 1.5) : 0.6;
      const off = Math.sin(2 * Math.PI * (t * (f === 'swimmer' ? 1.6 : 0.9)) + a * 3) * rig.size * 0.09 * reach * e;
      p = { x: p.x - rig.axis.y * off, y: p.y + rig.axis.x * off };
    }
    if (f === 'jelly') {
      const s = 1 + Math.sin(2 * Math.PI * t * 0.9) * 0.12 * e;
      p = { x: c.x + (p.x - c.x) / Math.sqrt(s), y: rig.top + (p.y - rig.top) * s };
    }
    if (f === 'insect') {
      // front view: the wings (outer parts) fold toward the centre line and back
      const fold = (1 - Math.abs(Math.cos(2 * Math.PI * t * 4))) * 0.55 * e * Math.min(1, Math.abs(b.across[k]));
      p = { x: c.x + (p.x - c.x) * (1 - fold), y: p.y };
    }
    if (f === 'bird') {
      // profile: what is above the body flaps up and down about the centre line
      if (p.y < c.y) p = { x: p.x, y: c.y + (p.y - c.y) * (1 - Math.sin(2 * Math.PI * t * 2.5) * 0.6 * e) };
    }
    if (f === 'hopper' && path.hops) {
      const k2 = clamp01(t / path.duration) * path.hops;
      const crouch = Math.max(0, Math.cos(2 * Math.PI * k2)) * 0.18 * e; // squat between hops
      p = { x: c.x + (p.x - c.x) * (1 + crouch * 0.5), y: rig.bottom - (rig.bottom - p.y) * (1 - crouch) };
    }
    if (blink) {
      // the eye closes toward its middle line
      for (const eye of rig.eyes) {
        const d = Math.hypot(p.x - eye.c.x, p.y - eye.c.y), r = eye.r * 1.5;
        if (d < r) { const fall = 1 - d / r; p = { x: p.x, y: eye.c.y + (p.y - eye.c.y) * (1 - 0.9 * blink * Math.min(1, fall * 2)) }; }
      }
    }
    if (sway) {
      // bends from the stem's foot: the higher the point, the more it leans
      p = rot(p, base, sway * Math.pow(b.height[k], 1.5));
    }
    if (rig.family === 'sun' && rig.disc) {
      // the rays (beyond the disc) lengthen and shorten in a ripple running round the sun
      const d = rig.disc, dx = p.x - d.c.x, dy = p.y - d.c.y, r = Math.hypot(dx, dy);
      if (r > d.r * 1.1) {
        const a = Math.atan2(dy, dx);
        const s = 1 + 0.14 * Math.sin(2 * Math.PI * t * 0.7 + a * 3) * e;
        const r2 = d.r * 1.1 + (r - d.r * 1.1) * s;
        p = { x: d.c.x + (dx / r) * r2, y: d.c.y + (dy / r) * r2 };
      }
    }
    if (flipX < 0) p = { x: 2 * c.x - p.x, y: p.y };
    if (root.angle) p = rot(p, c, root.angle);
    out[2 * k] = p.x + root.x;
    out[2 * k + 1] = p.y + root.y;
  }
}

/** Where the drawing ends up: the offset to move its strokes by when it lands, or null when it left the canvas. */
export function landingOffset(rig: Rig, path: Path): Pt | null {
  if (path.exits) return null;
  const r = rootAt(rig, path, path.duration);
  return { x: r.x, y: r.y };
}
