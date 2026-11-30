import type {V3} from '../nc001-work-smart/kit3d';
import {clamp, easeInOut, fract, lerp} from '../nc001-work-smart/anim';
import {add, ANK, ARM, HB, LEG, mixRig, mul, norm, STANDY, sub, type Rig} from '../sg003-same-bar/rig3';

/**
 * SG008: running on a treadmill and falling off it, for the 3D stickman of rig3.
 * Figure-local units (root on the belt under the runner, x across, y up, +z = the way he runs, toward the console).
 */
export const SHC = HB.torso * 0.92;

/* ───────────── rigid moves ───────────── */

export const rotV = (v: V3, ax: V3, a: number): V3 => {
  const k = norm(ax);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
  const cr: V3 = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
  return [v[0] * c + cr[0] * s + k[0] * d * (1 - c), v[1] * c + cr[1] * s + k[1] * d * (1 - c), v[2] * c + cr[2] * s + k[2] * d * (1 - c)];
};
/** rotate a rig about a pivot, then move it */
export const moveRig = (r: Rig, pivot: V3, ax: V3, a: number, d: V3 = [0, 0, 0]): Rig => {
  const P = (p: V3) => add(add(pivot, rotV(sub(p, pivot), ax, a)), d);
  const Vv = (v: V3) => rotV(v, ax, a);
  return {
    pel: P(r.pel),
    up: Vv(r.up),
    fwd: Vv(r.fwd ?? [0, 0, 1]),
    head: Vv(r.head ?? [0, 0, 0]),
    hand: [P(r.hand[0]), P(r.hand[1])],
    elbow: r.elbow ? [Vv(r.elbow[0]), Vv(r.elbow[1])] : undefined,
    foot: [P(r.foot[0]), P(r.foot[1])],
    knee: r.knee ? [Vv(r.knee[0]), Vv(r.knee[1])] : undefined,
  };
};
export const shift = (r: Rig, d: V3) => moveRig(r, [0, 0, 0], [0, 1, 0], 0, d);
/** turn a rig about the vertical through its pelvis */
export const turn = (r: Rig, a: number) => moveRig(r, [r.pel[0], 0, r.pel[2]], [0, 1, 0], a);

/* ───────────── the gait ───────────── */

export type Gait = {
  /** distance a foot travels on the belt while it is down (local units): 0.45 jog … 0.85 sprint */
  stride: number;
  /** share of the cycle each foot is down: ~0.36 running, ~0.6 walking */
  duty: number;
  /** foot lift in the swing (heel kick) */
  lift: number;
  /** torso lean, degrees forward */
  lean: number;
  bob: number;
  /** arm swing 0..1.4 */
  arm: number;
  /** pelvis offset along the belt (+ forward), across */
  z: number;
  x: number;
  head: V3;
  /** flailing arms (losing it) 0..1 */
  flail: number;
};
export const JOG: Gait = {stride: 0.5, duty: 0.38, lift: 0.2, lean: 8, bob: 0.025, arm: 0.8, z: 0, x: 0, head: [0, 0, 0], flail: 0};
export const WALK: Gait = {stride: 0.36, duty: 0.6, lift: 0.08, lean: 3, bob: 0.012, arm: 0.35, z: 0, x: 0, head: [0, 0, 0], flail: 0};
export const SPRINT: Gait = {stride: 0.8, duty: 0.33, lift: 0.3, lean: 15, bob: 0.03, arm: 1.25, z: 0.02, x: 0, head: [0, -0.02, 0.03], flail: 0};

export const mixGait = (a: Gait, b: Gait, k: number): Gait => {
  const c = clamp(k);
  return {
    stride: lerp(a.stride, b.stride, c),
    duty: lerp(a.duty, b.duty, c),
    lift: lerp(a.lift, b.lift, c),
    lean: lerp(a.lean, b.lean, c),
    bob: lerp(a.bob, b.bob, c),
    arm: lerp(a.arm, b.arm, c),
    z: lerp(a.z, b.z, c),
    x: lerp(a.x, b.x, c),
    head: [lerp(a.head[0], b.head[0], c), lerp(a.head[1], b.head[1], c), lerp(a.head[2], b.head[2], c)],
    flail: lerp(a.flail, b.flail, c),
  };
};

const LMAX = LEG * 0.985;

/** foot i of the cycle (phase in cycles), relative to the pelvis track */
const footAt = (ph: number, i: number, g: Gait): [V3, boolean] => {
  const D = g.duty;
  const d = g.stride;
  const f = fract(ph + i * 0.5);
  const s = i ? 1 : -1;
  const x = g.x + s * HB.hipZ * 1.05;
  if (f < D) {
    // down: the belt carries it back, under the body
    return [[x, ANK, g.z + 0.03 + d / 2 - (d * f) / D], true];
  }
  const u = (f - D) / (1 - D);
  const z = g.z + 0.03 - d / 2 + d * easeInOut(u);
  // heel kicks up behind first, then the knee drives it forward and down
  const y = ANK + g.lift * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 1.2);
  return [[x, y, z], false];
};

/** a runner on the belt at phase ph (cycles; one cycle = two steps) */
export const run = (ph: number, g: Gait): Rig => {
  const D = g.duty;
  const lean = (g.lean * Math.PI) / 180;
  const feet = [footAt(ph, 0, g), footAt(ph, 1, g)];
  // pelvis: as high as the stance legs allow at touch-down, lowest mid-stance
  const base = ANK + Math.sqrt(Math.max(0.1, LMAX * LMAX - (g.stride / 2) ** 2)) - 0.012;
  let py = base - g.bob * (0.5 + 0.5 * Math.cos(4 * Math.PI * (ph - D / 2)));
  for (const [p, down] of feet) {
    if (!down) continue;
    const dz = p[2] - g.z;
    const dx = p[0] - g.x;
    const reach = ANK + Math.sqrt(Math.max(0.05, LMAX * LMAX - dz * dz - dx * dx)) - 0.004;
    py = Math.min(py, reach);
  }
  const sway = Math.sin(2 * Math.PI * ph) * 0.012;
  const pel: V3 = [g.x + sway, py, g.z];
  const up = norm([sway * 1.5, Math.cos(lean), Math.sin(lean)]);
  const tw = Math.sin(2 * Math.PI * ph) * 0.1;
  const fwd: V3 = [Math.sin(tw), 0, Math.cos(tw)];
  const shc = add(pel, mul(up, SHC));
  const hand = (i: number): V3 => {
    const s = i ? 1 : -1;
    const f = fract(ph + i * 0.5);
    // arm forward while the same-side foot is back
    const a = Math.cos(2 * Math.PI * (f - D * 0.8));
    const sw = g.arm * a;
    const fl = g.flail;
    const wind = Math.sin(2 * Math.PI * ph * 0.7 + i * 1.7);
    const hx = s * (0.19 - 0.04 * Math.max(0, sw)) + s * fl * (0.25 + 0.1 * wind);
    const hy = -0.36 + 0.13 * Math.max(0, sw) + 0.03 * Math.min(0, sw) + fl * (0.35 + 0.25 * wind);
    const hz = 0.07 + 0.24 * sw * (1 - 0.5 * fl) + fl * 0.12 * Math.cos(2 * Math.PI * ph * 0.7 + i);
    return add(shc, [hx, hy, hz]);
  };
  return {
    pel,
    up,
    fwd,
    head: g.head,
    hand: [hand(0), hand(1)],
    elbow: [
      [-0.35 - 0.5 * g.flail, -0.3, -1 + 0.4 * g.flail],
      [0.35 + 0.5 * g.flail, -0.3, -1 + 0.4 * g.flail],
    ],
    foot: [feet[0][0], feet[1][0]],
    knee: [
      [-0.1, 0, 1],
      [0.1, 0, 1],
    ],
  };
};

/** belt speed (local units / s) that keeps a down foot stuck to the belt */
export const beltSpeed = (g: Gait, cycle: number) => g.stride / (g.duty * cycle);

/* ───────────── standing ───────────── */

export const standR = (o: {z?: number; x?: number; lean?: number; slump?: number; head?: V3; feet?: number} = {}): Rig => {
  const z = o.z ?? 0;
  const x = o.x ?? 0;
  const sl = o.slump ?? 0;
  const pel: V3 = [x, STANDY - 0.01 - 0.03 * sl, z];
  const up = norm([0, 1, Math.tan(((o.lean ?? 2) + 10 * sl) * (Math.PI / 180))]);
  const shc = add(pel, mul(up, SHC));
  const fw = o.feet ?? 0.1;
  return {
    pel,
    up,
    head: o.head ?? [0, -0.04 * sl, 0.03 * sl],
    hand: [add(shc, [-0.23 + 0.05 * sl, -ARM * 0.92, 0.04 + 0.04 * sl]), add(shc, [0.23 - 0.05 * sl, -ARM * 0.92, 0.04 + 0.04 * sl])],
    elbow: [
      [-0.5, -0.3, -1],
      [0.5, -0.3, -1],
    ],
    foot: [
      [x - fw, ANK, z + 0.02],
      [x + fw, ANK, z - 0.01],
    ],
    knee: [
      [-0.1, 0, 1],
      [0.1, 0, 1],
    ],
  };
};

/** standing, looking down at a phone held in both hands at the chest */
export const phoneR = (o: {z?: number; slump?: number; low?: number; head?: V3} = {}): Rig => {
  const r = standR({z: o.z, slump: o.slump ?? 1, lean: 4});
  const shc = add(r.pel, mul(r.up, SHC));
  const lo = o.low ?? 0;
  const hp: V3 = add(shc, [0, -0.2 - 0.14 * lo, 0.26 - 0.04 * lo]);
  return {
    ...r,
    head: o.head ?? [0, -0.07 + 0.08 * lo, 0.07 - 0.04 * lo],
    hand: [add(hp, [-0.064, -0.02, 0]), add(hp, [0.064, -0.02, 0])],
    elbow: [
      [-1, -0.8, -0.2],
      [1, -0.8, -0.2],
    ],
  };
};

/* ───────────── falling ───────────── */

/** lying face down on the belt / floor, head toward +z, body centred on z */
export const prone = (o: {z?: number; x?: number; y?: number; spread?: number; arms?: number; jit?: number} = {}): Rig => {
  const z = o.z ?? 0;
  const x = o.x ?? 0;
  const y0 = o.y ?? 0;
  const sp = o.spread ?? 1;
  const ar = o.arms ?? 1;
  const j = o.jit ?? 0;
  const pel: V3 = [x, y0 + 0.17, z - 0.24];
  const up = norm([0.02, 0.13, 1]);
  const shc = add(pel, mul(up, SHC));
  return {
    pel,
    up,
    fwd: [0, -1, 0.12],
    head: [0.02, 0.0, 0],
    hand: [add(shc, [-0.3 * sp - 0.05 * j, -0.12 - y0 * 0 + 0.0, 0.3 * ar]), add(shc, [0.32 * sp + 0.04 * j, -0.12, 0.22 * ar + 0.05 * j])],
    elbow: [
      [-1, 0.2, -0.35],
      [1, 0.2, -0.35],
    ],
    foot: [
      [x - 0.12 * sp, y0 + ANK + 0.012, z - 0.94],
      [x + 0.15 * sp, y0 + ANK + 0.012, z - 0.93 + 0.03 * j],
    ],
    knee: [
      [-0.6, -0.4, 0],
      [0.6, -0.4, 0],
    ],
  };
};

/** rolling along the floor like a log: body level at the height of its own radius, arms tucked on the chest, legs together */
export const logPose = (o: {z?: number; x?: number; h?: number} = {}): Rig => {
  const z = o.z ?? 0;
  const x = o.x ?? 0;
  const h = o.h ?? 0.21;
  const pel: V3 = [x, h, z - 0.24];
  const up: V3 = [0, 0, 1];
  const shc = add(pel, mul(up, SHC));
  return {
    pel,
    up,
    fwd: [0, -1, 0],
    head: [0, 0, 0],
    hand: [add(shc, [-0.05, -0.1, -0.2]), add(shc, [0.05, -0.1, -0.19])],
    elbow: [
      [-1, 0, -0.35],
      [1, 0, -0.35],
    ],
    foot: [
      [x - 0.06, h - 0.02, z - 0.95],
      [x + 0.06, h - 0.02, z - 0.95],
    ],
    knee: [
      [-0.1, -1, 0],
      [0.1, -1, 0],
    ],
  };
};

/** lying on the back, head toward +z, knees up a little, arms out on the floor */
export const supine = (o: {z?: number; x?: number; y?: number; spread?: number} = {}): Rig => {
  const z = o.z ?? 0;
  const x = o.x ?? 0;
  const y0 = o.y ?? 0;
  const sp = o.spread ?? 1;
  const pel: V3 = [x, y0 + 0.16, z - 0.24];
  const up = norm([0.0, 0.1, 1]);
  const shc = add(pel, mul(up, SHC));
  return {
    pel,
    up,
    fwd: [0, 1, -0.1],
    head: [0, 0.01, 0],
    hand: [add(shc, [-0.42 * sp, -0.15, -0.08]), add(shc, [0.44 * sp, -0.15, 0.02])],
    elbow: [
      [-1, -0.2, -0.35],
      [1, -0.2, -0.35],
    ],
    foot: [
      [x - 0.16 * sp, y0 + ANK + 0.01, z - 0.86],
      [x + 0.13 * sp, y0 + ANK + 0.01, z - 0.9],
    ],
    knee: [
      [-0.3, 1, 0.2],
      [0.3, 1, 0.2],
    ],
  };
};

/**
 * a trip: the runner (frozen at the trip) pitches forward over his feet and lands flat on the belt.
 * k: 0 → 1 over the fall
 */
export const trip = (from: Rig, k: number): Rig => {
  const fz = Math.max(from.foot[0][2], from.foot[1][2]);
  const pivot: V3 = [from.pel[0], ANK, fz];
  const a = 1.0 * Math.pow(clamp(k / 0.7), 1.7);
  // arms thrown out in front, knees giving way
  const sh = add(from.pel, mul(from.up, SHC));
  const thrown: Rig = {
    ...from,
    hand: [add(sh, [-0.32, 0.05, 0.42]), add(sh, [0.32, 0.1, 0.38])],
    elbow: [
      [-1, 0.3, 0],
      [1, 0.3, 0],
    ],
  };
  const tilted = moveRig(mixRig(from, thrown, clamp(k * 2.5)), pivot, [1, 0, 0], a);
  const flat = prone({z: from.pel[2] + 0.38, x: from.pel[0]});
  return mixRig(tilted, flat, easeInOut(clamp((k - 0.4) / 0.6)));
};
