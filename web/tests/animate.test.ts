import { describe, expect, it } from 'vitest';
import {
  bind,
  dilateMask,
  pushPullFill,
  sceneDrift,
  blinkAt,
  buildRig,
  familyFor,
  glowAt,
  landingOffset,
  maskFromStrokes,
  meshFromMask,
  pathEnvelope,
  spriteAlpha,
  planPath,
  pose,
  type Pt,
} from '../src/core/animate-core';

const circle = (cx: number, cy: number, r: number, n = 24): Pt[] =>
  Array.from({ length: n + 1 }, (_, k) => ({ x: cx + r * Math.cos((2 * Math.PI * k) / n), y: cy + r * Math.sin((2 * Math.PI * k) / n) }));
const line = (x0: number, y0: number, x1: number, y1: number, n = 8): Pt[] =>
  Array.from({ length: n + 1 }, (_, k) => ({ x: x0 + ((x1 - x0) * k) / n, y: y0 + ((y1 - y0) * k) / n }));
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  ...line(x0, y0, x1, y0), ...line(x1, y0, x1, y1), ...line(x1, y1, x0, y1), ...line(x0, y1, x0, y0),
];
const inMask = (m: ReturnType<typeof maskFromStrokes>, p: Pt) => {
  const i = Math.floor((p.x - m!.x0) / m!.cell), j = Math.floor((p.y - m!.y0) / m!.cell);
  return i >= 0 && j >= 0 && i < m!.w && j < m!.h && m!.on[j * m!.w + i] === 1;
};

// a cat: body box, head raised on the right, four legs, a tail on the left
const cat: Pt[][] = [
  rect(100, 100, 220, 150), circle(240, 85, 22), line(110, 150, 110, 195), line(135, 150, 135, 195),
  line(185, 150, 185, 195), line(210, 150, 210, 195), line(100, 110, 70, 95),
];
// a stick man: head, spine, arms, two legs
const stickMan: Pt[][] = [circle(300, 100, 18), line(300, 118, 300, 190), line(260, 140, 340, 140), line(300, 190, 278, 245), line(300, 190, 322, 245)];
// a car: body and two wheels
const car: Pt[][] = [rect(100, 300, 260, 340), rect(130, 275, 220, 300), circle(135, 345, 14), circle(225, 345, 14)];
// a smiley: outline, two eyes, a mouth
const smiley: Pt[][] = [circle(500, 300, 60), circle(478, 285, 6, 10), circle(522, 285, 6, 10), line(475, 325, 525, 325)];
// a sun: disc and eight rays
const sun: Pt[][] = [
  circle(500, 100, 30),
  ...Array.from({ length: 8 }, (_, k) => {
    const a = (2 * Math.PI * k) / 8;
    return line(500 + 38 * Math.cos(a), 100 + 38 * Math.sin(a), 500 + 70 * Math.cos(a), 100 + 70 * Math.sin(a), 4);
  }),
];
// a flower: stem and a round head
const flower: Pt[][] = [line(700, 400, 700, 300), circle(700, 280, 22)];

describe('familyFor', () => {
  it('sorts labels into motion families, plurals and phrases included', () => {
    expect(familyFor('cat')).toBe('quadruped');
    expect(familyFor('Giraffes')).toBe('quadruped');
    expect(familyFor('stick man')).toBe('person');
    expect(familyFor('stitck man')).toBe('person'); // the review's typo still has "man"
    expect(familyFor('fire truck')).toBe('wheeled');
    expect(familyFor('rocketship')).toBe('aircraft');
    expect(familyFor('hot air balloon')).toBe('aircraft');
    expect(familyFor('sea turtle')).toBe('swimmer');
    expect(familyFor('turtle')).toBe('quadruped');
    expect(familyFor('jellyfish')).toBe('jelly');
    expect(familyFor('bunny')).toBe('hopper');
    expect(familyFor('butterflies')).toBe('insect');
    expect(familyFor('sailboat')).toBe('boat');
  });

  it('faces and heads blink; plants sway; suns and stars flicker; sunflower is a flower', () => {
    expect(familyFor('smiley face')).toBe('face');
    expect(familyFor('eyes')).toBeNull(); // eyes alone: nothing to blink with
    expect(familyFor('cat head')).toBe('face');
    expect(familyFor('flowers')).toBe('flower');
    expect(familyFor('palm tree')).toBe('flower');
    expect(familyFor('sunflower')).toBe('flower');
    expect(familyFor('sun')).toBe('sun');
    expect(familyFor('asterisk')).toBe('sun'); // the recognizer's word for a rayed sun or flower head
    expect(familyFor('star')).toBe('sun');
  });

  it('leaves alone what should not move: objects, body parts, several things at once', () => {
    for (const l of ['house', 'heart', 'clock', 'bird wing', 'cat and lizard', 'boat and face', '', 'spiral', 'spider web', 'face paint']) expect(familyFor(l)).toBeNull();
  });
});

describe('mask and mesh', () => {
  it('fills what a closed outline encloses but not the inside of an open arc', () => {
    const closed = maskFromStrokes([circle(100, 100, 40)])!;
    expect(inMask(closed, { x: 100, y: 100 })).toBe(true);
    const arc = Array.from({ length: 19 }, (_, k) => ({ x: 100 + 40 * Math.cos((Math.PI * 1.5 * k) / 18), y: 100 + 40 * Math.sin((Math.PI * 1.5 * k) / 18) }));
    const open = maskFromStrokes([arc])!;
    expect(inMask(open, { x: 100, y: 100 })).toBe(false);
    expect(inMask(open, arc[5])).toBe(true);
  });

  it('meshes only the mask, two triangles per cell', () => {
    const m = maskFromStrokes(cat)!;
    const mesh = meshFromMask(m);
    const cells = m.on.reduce((a, v) => a + v, 0);
    expect(mesh.tris.length).toBe(cells * 6);
    for (let k = 0; k < mesh.tris.length; k += 3) {
      const [a, b, c] = [mesh.verts[mesh.tris[k]], mesh.verts[mesh.tris[k + 1]], mesh.verts[mesh.tris[k + 2]]];
      expect(inMask(m, { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 })).toBe(true);
    }
  });
});

describe('cut-out edges', () => {
  it('is opaque inside the ink, see-through away from it, and soft in between', () => {
    const m = maskFromStrokes([circle(100, 100, 40)], { padCells: 6 })!;
    const W = 300, H = 200, img = new Uint8ClampedArray(W * H * 4);
    const sa = spriteAlpha(m, m, img, null, W, H, 1);
    const at = (x: number, y: number) => sa.alpha[(y - sa.y) * sa.w + (x - sa.x)];
    expect(at(100, 100)).toBe(255);
    expect(at(sa.x + 1, sa.y + 1)).toBe(0);
    const rim = Array.from({ length: 30 }, (_, k) => at(100 + 30 + k, 100));
    expect(rim.some((v) => v > 0 && v < 255)).toBe(true); // a soft rim, not a staircase
    for (let k = 1; k < rim.length; k++) expect(rim[k]).toBeLessThanOrEqual(rim[k - 1]);
  });
});

describe('rigs from the ink', () => {
  it('finds a cat\'s four legs and that its head is on the right', () => {
    const rig = buildRig('quadruped', cat, maskFromStrokes(cat)!);
    expect(rig.limbs.filter((l) => l.kind === 'leg')).toHaveLength(4);
    expect(rig.facing).toBe(1);
    // diagonal gait: the outer front and back legs swing together, the inner pair opposite
    const ph = rig.limbs.map((l) => l.phase);
    expect(ph[0]).toBe(ph[3]);
    expect(ph[1]).toBe(ph[2]);
    expect(ph[0]).not.toBe(ph[1]);
  });

  it('finds a stick man\'s two legs and two arms', () => {
    const rig = buildRig('person', stickMan, maskFromStrokes(stickMan)!);
    expect(rig.limbs.filter((l) => l.kind === 'leg')).toHaveLength(2);
    expect(rig.limbs.filter((l) => l.kind === 'arm')).toHaveLength(2);
  });

  it('finds a car\'s wheels, a smiley\'s eyes and a sun\'s disc', () => {
    expect(buildRig('wheeled', car, maskFromStrokes(car)!).wheels).toHaveLength(2);
    const face = buildRig('face', smiley, maskFromStrokes(smiley)!);
    expect(face.eyes).toHaveLength(2);
    expect(face.eyes.map((e) => Math.round(e.c.x)).sort()).toEqual([478, 522]);
    const s = buildRig('sun', sun, maskFromStrokes(sun)!);
    expect(s.disc!.r).toBeGreaterThan(25);
    expect(s.disc!.r).toBeLessThan(35);
  });
});

describe('paths across the scene', () => {
  it('walks toward its head when there is room, stays inside the canvas and lands where the path ends', () => {
    const rig = buildRig('quadruped', cat, maskFromStrokes(cat)!);
    const path = planPath(rig, 1920, 1080, 5);
    expect(path.dx).toBeGreaterThan(0);
    expect(path.flip).toBe(false);
    expect(rig.right + path.dx).toBeLessThanOrEqual(1920 - 24 + 1e-6);
    expect(landingOffset(rig, path)!.x).toBeCloseTo(path.dx, 5);
  });

  it('turns round (mirrored) when its front faces a wall', () => {
    const rig = buildRig('quadruped', cat, maskFromStrokes(cat)!);
    const path = planPath(rig, 280, 400, 5); // canvas ends just right of the cat
    expect(path.dx).toBeLessThan(0);
    expect(path.flip).toBe(true);
  });

  it('lets a vehicle drive off the canvas, then it is released instead of landing', () => {
    const rig = buildRig('wheeled', car, maskFromStrokes(car)!);
    const path = planPath(rig, 1920, 1080, 5, 0.1);
    expect(path.exits).toBe(true);
    expect(Math.abs(path.dx)).toBeGreaterThan(Math.min(rig.left, 1920 - rig.right));
    expect(landingOffset(rig, path)).toBeNull();
  });

  it('keeps faces, flowers and suns in place, looping', () => {
    for (const [fam, ink] of [['face', smiley], ['flower', flower], ['sun', sun]] as const) {
      const path = planPath(buildRig(fam, ink, maskFromStrokes(ink)!), 1920, 1080);
      expect(path.loop).toBe(true);
      expect(path.dx).toBe(0);
      expect(pathEnvelope(path, 60)).toBe(1);
    }
  });
});

describe('posing', () => {
  const run = (fam: Parameters<typeof buildRig>[0], ink: Pt[][], t: number, seconds = 5) => {
    const m = maskFromStrokes(ink)!;
    const rig = buildRig(fam, ink, m);
    const mesh = meshFromMask(m);
    const b = bind(rig, mesh.verts);
    const path = planPath(rig, 1920, 1080, seconds, 0.9);
    const out = new Float32Array(mesh.verts.length * 2);
    pose(rig, b, path, t, out);
    return { rig, mesh, path, out };
  };

  it('starts and lands exactly at rest, so nothing jumps', () => {
    for (const [fam, ink] of [['quadruped', cat], ['person', stickMan], ['wheeled', car]] as const) {
      const { mesh, out, path, rig } = run(fam, ink, 0);
      mesh.verts.forEach((v, k) => { expect(out[2 * k]).toBeCloseTo(v.x, 4); expect(out[2 * k + 1]).toBeCloseTo(v.y, 4); });
      const end = run(fam, ink, path.duration);
      const off = landingOffset(rig, path) ?? { x: 0, y: 0 };
      if (fam !== 'wheeled') mesh.verts.forEach((v, k) => expect(end.out[2 * k]).toBeCloseTo(v.x + off.x, 3));
    }
  });

  it('moves the legs mid-walk but keeps every point near the body', () => {
    const { mesh, out, rig, path } = run('quadruped', cat, 2.2); // not 2.5: a whole number of strides there
    const root = landingOffset(rig, path)!; // used only for scale
    let moved = 0;
    mesh.verts.forEach((v, k) => {
      const dx = out[2 * k] - v.x, dy = out[2 * k + 1] - v.y;
      expect(Math.hypot(dx, dy)).toBeLessThan(Math.abs(root.x) + rig.size);
      if (Math.abs(dy) > 1) moved++;
    });
    expect(moved).toBeGreaterThan(0);
  });

  it('blinks: the eyes squash shut briefly while the outline stays put', () => {
    const m = maskFromStrokes(smiley)!;
    const rig = buildRig('face', smiley, m);
    const pts = [smiley[1][0], smiley[0][0]]; // a point on the left eye's rim, a point on the outline
    const b = bind(rig, pts);
    const path = planPath(rig, 1920, 1080);
    let shut = -1;
    for (let t = 1.2; t < 12 && shut < 0; t += 0.01) if (blinkAt(t) > 0.95) shut = t;
    expect(shut).toBeGreaterThan(0);
    const out = new Float32Array(4);
    pose(rig, b, path, shut, out);
    expect(Math.abs(out[1] - rig.eyes[0].c.y)).toBeLessThan(Math.abs(pts[0].y - rig.eyes[0].c.y) + 1e-6);
    expect(out[2]).toBeCloseTo(pts[1].x, 5);
    expect(out[3]).toBeCloseTo(pts[1].y, 5);
  });

  it('sways a flower more at its head than at its foot, and flickers a sun', () => {
    const m = maskFromStrokes(flower)!;
    const rig = buildRig('flower', flower, m);
    const b = bind(rig, [{ x: 700, y: 395 }, { x: 700, y: 260 }]);
    const path = planPath(rig, 1920, 1080);
    let maxFoot = 0, maxHead = 0;
    const out = new Float32Array(4);
    for (let t = 1.5; t < 6; t += 0.1) {
      pose(rig, b, path, t, out);
      maxFoot = Math.max(maxFoot, Math.abs(out[0] - 700));
      maxHead = Math.max(maxHead, Math.abs(out[2] - 700));
    }
    expect(maxHead).toBeGreaterThan(5);
    expect(maxHead).toBeGreaterThan(5 * maxFoot);
    const s = buildRig('sun', sun, maskFromStrokes(sun)!);
    const sp = planPath(s, 1920, 1080);
    const glows = Array.from({ length: 50 }, (_, k) => glowAt(s, sp, 2 + k * 0.1));
    expect(Math.max(...glows) - Math.min(...glows)).toBeGreaterThan(0.05);
    expect(Math.max(...glows)).toBeLessThan(1.13);
  });
});

describe('covering the place a walker left', () => {
  const W = 120, H = 80;
  const img = (f: (x: number, y: number) => number) => {
    const a = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; a[o] = a[o + 1] = a[o + 2] = f(x, y); a[o + 3] = 255; }
    return a;
  };
  const mask = maskFromStrokes([[{ x: 100, y: 60 }, { x: 140, y: 100 }]], { cells: 8, padCells: 1 })!;

  it('measures drift only away from the drawing', () => {
    const before = img(() => 100);
    const drawnOn = img((x, y) => (x > 45 && x < 75 && y > 25 && y < 55 ? 250 : 100)); // the AI painted only the drawing
    expect(sceneDrift(mask, drawnOn, before, W, H, 0.5)).toBeLessThan(5);
    const morphed = img((x) => 100 + x); // the whole scene changed
    expect(sceneDrift(mask, morphed, before, W, H, 0.5)).toBeGreaterThan(20);
  });

  it('dilates a mask', () => {
    const d = dilateMask(mask, 1);
    expect(d.on.reduce((s, v) => s + v, 0)).toBeGreaterThan(mask.on.reduce((s, v) => s + v, 0));
  });

  it('fills a hole from its surroundings', () => {
    const src = img((x) => (x < 60 ? 40 : 200));
    const known = new Float32Array(W * H).fill(1);
    for (let y = 30; y < 50; y++) for (let x = 20; x < 40; x++) { known[y * W + x] = 0; src[(y * W + x) * 4] = 255; } // a red-ish blot to hide
    const out = pushPullFill(src, W, H, known);
    expect(Math.abs(out[(40 * W + 30) * 4] - 40)).toBeLessThan(12); // filled with the dark side's colour, not the blot
    expect(out[(10 * W + 100) * 4]).toBe(200); // known pixels unchanged
    expect(out[(40 * W + 30) * 4 + 3]).toBe(255);
  });
});
