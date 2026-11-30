import type {V3} from '../nc001-work-smart/kit3d';
import {clamp, easeInOut, easeOut, lerp, rnd, seg, ss} from '../nc001-work-smart/anim';
import {add, ANK, HB, mixRig, mul, norm, phone as sitPhone, rigAt, solve3, type Rig} from '../sg003-same-bar/rig3';
import {BEAT, K, SECONDS} from './grid';
import {JOG, logPose, mixGait, moveRig, phoneR, prone, run, SHC, shift, SPRINT, standR, supine, trip, turn, WALK, type Gait} from './run';

/**
 * SG008 plan: every character as a function of time → pose (figure-local), where the figure stands in the world,
 * chest light, the treadmill under him (belt travel, display).
 * World: metres. Treadmills in a row along −x, all facing +z; Heartbroken nearest the camera at x = 0.
 */
export const K3 = HB.s;
export const GAP = 1.35;
export const DECK = 0.2;
export const TX = (i: number) => -GAP * i;
/** deck ends (world z, from the treadmill centre) and the console */
export const DECK_Z: [number, number] = [-0.85, 0.85];
export const CONSOLE: V3 = [0, 1.0, 0.66];
/** buttons, world offsets from the treadmill centre */
export const BTN_PLUS: V3 = [0.17, 1.1, 0.61];
export const BTN_MAX: V3 = [0.05, 1.1, 0.61];
/** a world point (relative to treadmill i) → figure-local of the runner on it */
export const toLocal = (p: V3): V3 => [p[0] / K3, (p[1] - DECK) / K3, p[2] / K3];

export const NAMES = ['HEARTBROKEN', 'DISCIPLINE', 'EGO', 'TALENT', 'MOTIVATION'];
export const CORE = ['#ff4f9a', '#38c8ff', '#ff4545', '#ffd84a', '#ff9a3c'];
export const HOT = '#ff2a4a';

export type St = {
  rig: Rig;
  /** world position of the figure origin */
  root: V3;
  core: string;
  energy: number;
  crack: number;
  fire: number;
  spent: number;
  /** belt travel, metres (texture offset) and speed m/s */
  belt: number;
  /** what the console shows */
  board: string;
  boardHot: number;
  /** visible at all */
  on: boolean;
  /** props */
  /** p: the gripping hand (or between both hands), face: the point the screen looks at (the head), q: free spin when thrown */
  phone?: {p: V3; q?: V3[]; lit: number; face?: V3; two?: boolean} | null;
  crown?: V3 | null;
  towel?: boolean;
  towelHeld?: boolean;
};

/* ───────────── integrating a gait: phase (cycles) and belt travel ───────────── */

const HZ = 240;
const N = Math.ceil((SECONDS + 1) * HZ) + 2;
type Drive = (t: number) => {cycle: number; v: number};
type Track = {ph: Float32Array; belt: Float32Array};
const makeTrack = (f: Drive): Track => {
  const ph = new Float32Array(N);
  const belt = new Float32Array(N);
  for (let i = 1; i < N; i++) {
    const t = (i - 0.5) / HZ;
    const {cycle, v} = f(t);
    ph[i] = ph[i - 1] + 1 / (cycle * HZ);
    belt[i] = belt[i - 1] + v / HZ;
  }
  return {ph, belt};
};
const at = (a: Float32Array, t: number) => {
  const x = clamp(t * HZ, 0, N - 1.001);
  const i = Math.floor(x);
  return lerp(a[i], a[i + 1], x - i);
};
const lazy = <T,>(make: () => T) => {
  let v: T | null = null;
  return () => (v ??= make());
};
/** belt speed in world m/s that keeps the feet stuck for this gait */
const vb = (g: Gait, cycle: number) => (g.stride / (g.duty * cycle)) * K3;

/* ───────────── falling off the back ───────────── */

const FALL = 0.42;
const EDGE = (DECK_Z[0] + 0.05) / K3; // local z of the rear end
/**
 * the runner trips at tTrip; frozen = his pose that moment; v = belt speed (world m/s).
 * Returns the pose (local) and how far below the deck he is (local y).
 */
export type FallOpts = {
  /** upward kick off the rear roller (m/s), extra backward speed (×), turns rolled after the first impact (radians), a wall it stops against (world z) */
  vy0?: number;
  kick?: number;
  roll?: number;
  stopZ?: number;
  /** floor friction (1/s) */
  fr?: number;
};
/** the moments of a fall, for sound and effects: off the roller, first impact, the stop */
export const fallTimes = (tTrip: number, frozen: Rig, v0: number, o: FallOpts = {}) => {
  const v = Math.min(v0, 3.4);
  const vl = v / K3;
  const flat0 = prone({z: frozen.pel[2] + 0.38, x: frozen.pel[0]});
  const sOff = Math.max(0, (flat0.pel[2] + 1.02 - EDGE) / vl);
  const g = 9.8 / K3;
  const vy = (o.vy0 ?? 0.8) / K3;
  const DROP = DECK / K3;
  const uLand = (vy + Math.sqrt(vy * vy + 2 * g * DROP)) / g;
  return {off: tTrip + sOff, land: tTrip + sOff + uLand};
};

const fallOff = (t: number, tTrip: number, frozen: Rig, v0: number, side = 0, o: FallOpts = {}): {rig: Rig; spent: number; off: number} => {
  const s = t - tTrip;
  const v = Math.min(v0, 3.4);
  const vl = v / K3;
  const carry = (u: number) => -vl * Math.max(0, u);
  if (s < FALL) return {rig: shift(trip(frozen, s / FALL), [0, 0, carry(s)]), spent: 0, off: 0};
  const zp = frozen.pel[2] + 0.38;
  const flat0 = prone({z: zp, x: frozen.pel[0]});
  // the middle of the body passes the rear roller first (legs droop over it), the hands last (then he goes)
  const sCom = Math.max(0, (flat0.pel[2] + 0.25 - EDGE) / vl);
  const sOff = Math.max(0, (flat0.pel[2] + 1.02 - EDGE) / vl);
  const DROP = DECK / K3;
  const g = 9.8 / K3;
  const droopMax = Math.min(0.42, (sOff - sCom) * 2.6);
  const footZ = (dzz: number) => zp - 0.94 + dzz;
  const floorDroop = (dzz: number) => Math.asin(Math.min(1, (DROP * 0.9) / Math.max(0.05, EDGE - footZ(dzz))));
  const vy = (o.vy0 ?? 0.8) / K3;
  const vz = vl * (o.kick ?? 1);
  const uLand = (vy + Math.sqrt(vy * vy + 2 * g * DROP)) / g;
  let dz: number;
  let dy = 0;
  let droop = 0;
  let spent = 0;
  let phi = 0;
  let spread = 1;
  if (s < sOff) {
    dz = carry(s);
    droop = s > sCom ? Math.min(floorDroop(dz), droopMax * Math.min(1, (s - sCom) / Math.max(0.01, sOff - sCom))) : 0;
  } else {
    const u = s - sOff;
    const z0 = carry(sOff);
    if (u < uLand) {
      // launched off the roller
      dz = z0 - vz * u;
      dy = vy * u - 0.5 * g * u * u;
      droop = Math.min(floorDroop(z0), droopMax) * (1 - u / uLand);
      spread = 1 + 0.4 * Math.sin(Math.PI * (u / uLand));
    } else {
      // impact, one short bounce, sliding and rolling to a stop (or against the wall)
      const w = u - uLand;
      const zl = z0 - vz * uLand;
      const fr = o.fr ?? 3.6;
      dz = zl - (vz * (1 - Math.exp(-fr * w))) / fr;
      const vb = 0.32 * (g * uLand - vy);
      const tb = (2 * vb) / g;
      dy = -DROP + (w < tb ? vb * w - 0.5 * g * w * w : 0);
      phi = (o.roll ?? 0) * (1 - Math.exp(-w * 4.2));
      const rolling = (o.roll ?? 0) > 0 ? Math.exp(-w * 3) : 0;
      spread = 1 - 0.55 * rolling * (1 - Math.exp(-w * 20)) + 0.25 * (1 - rolling);
      spent = ss(w, 0.3, 1.3);
    }
  }
  // the wall / the plates: the feet stop there (local z of the feet = zp − 0.94 + dz)
  if (o.stopZ !== undefined) {
    const lim = o.stopZ / K3 - zp + 0.94;
    if (dz < lim) dz = lim + 0.03 * Math.max(0, Math.sin((s - sOff) * 18)) * Math.exp(-(s - sOff) * 4);
  }
  const jit = Math.sin(s * 19) * Math.exp(-Math.max(0, s - FALL) * 2.5);
  // the roll about the body's long axis: a tucked log rotated by phi, blended out to the final pose as it stops
  const roll = o.roll ?? 0;
  const lying = (ang: number) => {
    const k = ((ang % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return Math.abs(k - Math.PI) < Math.PI / 2 ? supine({z: zp, x: frozen.pel[0] + side * 0.1, spread}) : prone({z: zp, x: frozen.pel[0] + side * 0.1, spread, jit});
  };
  let r: Rig;
  if (roll > 0 && s >= sOff + uLand) {
    const w = s - sOff - uLand;
    const lg = logPose({z: zp, x: frozen.pel[0] + side * 0.1, h: 0.28});
    const into = easeInOut(clamp(w / 0.2));
    // blend into the tucked log unrotated (both face down), then turn the whole body
    const base = mixRig(prone({z: zp, x: frozen.pel[0] + side * 0.1, spread: 1, jit}), lg, into);
    const rolled = moveRig(base, [lg.pel[0], lg.pel[1], 0], [0, 0, 1], -phi * Math.sign(side || 1));
    const out = easeInOut(clamp((w - 0.55) / 0.35));
    r = mixRig(rolled, lying(roll), out);
  } else r = lying(0);
  r = shift(r, [0, dy, dz]);
  // on the floor, nothing goes through it: lift the body by however far its lowest part sinks
  if (s >= sOff + uLand) {
    const j = solve3(r);
    const low = Math.min(
      j.head[1] - HB.headR,
      ...[0, 1].flatMap((i) => [j.el[i][1] - HB.ar[1], j.hd[i][1] - HB.ar[2], j.kn[i][1] - HB.lr[1], j.ft[i][1] - HB.lr[2], j.sh[i][1] - HB.ar[0]]),
    );
    const floorY = -DROP + 0.004;
    if (low < floorY) r = shift(r, [0, floorY - low, 0]);
  }
  // legs hanging over the roller: pivot about the rear edge (feet go down, the front stays on the belt)
  if (droop > 0) r = moveRig(r, [0, dy, EDGE], [1, 0, 0], -droop);
  return {rig: r, spent, off: dy};
};

/* ───────────── helpers ───────────── */

const shcOf = (r: Rig) => add(r.pel, mul(norm(r.up), SHC));
/** replace one hand (and its elbow pole) */
const withHand = (r: Rig, i: number, p: V3, pole?: V3, k = 1): Rig => {
  if (k <= 0) return r;
  const hand: [V3, V3] = [r.hand[0], r.hand[1]];
  hand[i] = [lerp(r.hand[i][0], p[0], k), lerp(r.hand[i][1], p[1], k), lerp(r.hand[i][2], p[2], k)];
  const elbow: [V3, V3] = [r.elbow?.[0] ?? [-1, -0.4, -0.5], r.elbow?.[1] ?? [1, -0.4, -0.5]];
  if (pole) {
    const o = elbow[i];
    const c = clamp(k);
    elbow[i] = [lerp(o[0], pole[0], c), lerp(o[1], pole[1], c), lerp(o[2], pole[2], c)];
  }
  return {...r, hand, elbow};
};
const display = (n: number) => (n >= 100 ? 'ERR' : n.toFixed(1));
const blink = (t: number, hz = 4) => (Math.sin(t * Math.PI * 2 * hz) > 0 ? 1 : 0);

/* ───────────── 0. HEARTBROKEN ───────────── */

const HB_RUN: Gait = {...SPRINT, stride: 0.74, lean: 17, arm: 1.25, lift: 0.26};
/** sprint: one cycle per beat, so every footfall lands on an eighth note */
const hbCycle = (t: number) => lerp(1.0, BEAT, easeOut(seg(t, K.run, K.run + 0.9)));
const hbGait = (t: number) => mixGait({...JOG, stride: 0.25, lean: 12, arm: 0.6}, HB_RUN, easeOut(seg(t, K.run, K.run + 0.9)));
const hbTrack = lazy(() => makeTrack((t) => (t < K.run ? {cycle: 1, v: 0} : {cycle: hbCycle(t), v: vb(hbGait(t), hbCycle(t))})));

/** where the thrown phone ends up (world, relative to Heartbroken's treadmill) */
export const PHONE_REST: V3 = [0.95, 0.012, 1.55];
const RELEASE = K.drop + 0.16;

/** the throw (right hand) and the fist on MAX, between the drop and the first stride */
const hbAction = (t: number): Rig => {
  const base = standR({lean: 6, slump: 0});
  const sh = shcOf(base);
  const wind: V3 = add(sh, [0.28, 0.12, -0.18]);
  const rel: V3 = add(sh, [0.42, 0.18, 0.42]);
  const fol: V3 = add(sh, [0.25, -0.2, 0.38]);
  const press: V3 = add(toLocal(BTN_MAX), [0, 0.06, 0]);
  const lean = standR({lean: 16, z: 0.06});
  const s = t - K.drop;
  let r: Rig;
  if (t < K.max) {
    const k1 = clamp(s / 0.1);
    const k2 = clamp((s - 0.1) / 0.08);
    const p = k2 > 0 ? add(mul(rel, k2), mul(wind, 1 - k2)) : add(mul(wind, k1), mul(add(sh, [0.05, -0.2, 0.26]), 1 - k1));
    r = withHand(base, 1, k2 >= 1 ? add(mul(fol, clamp((s - 0.18) / 0.06)), mul(rel, 1 - clamp((s - 0.18) / 0.06))) : p, [1, 0.2, -0.5]);
    r = withHand(r, 0, add(sh, [-0.22, -0.42, 0.05]), [-1, -0.3, -0.4]);
  } else {
    const k = easeOut(clamp((t - K.max) / 0.07));
    r = mixRig(base, lean, k);
    r = withHand(r, 1, add(mul(press, k), mul(fol, 1 - k)), [1, 0.6, -0.3]);
    r = withHand(r, 0, add(shcOf(r), [-0.22, -0.4, 0.08]), [-1, -0.3, -0.4]);
  }
  return r;
};

const heartbroken = (t: number): St => {
  const tr = hbTrack();
  const belt = at(tr.belt, t);
  const root: V3 = [TX(0), DECK, 0];
  let rig: Rig;
  let phone: St['phone'] = null;
  const crack = ss(t, K.crack, K.crack + 0.14);
  if (t < K.drop) {
    const low = ss(t, K.hbLook, K.hbLook + 0.7);
    const breathe = Math.sin(t * 2.2) * 0.006;
    rig = phoneR({slump: 1 - 0.4 * low, low, head: [0, -0.07 + 0.09 * low, 0.07 - 0.05 * low]});
    rig = shift(rig, [0, breathe, 0]);
    // the hands tremble in the silence
    const tr2 = ss(t, K.hush - 0.2, K.hush + 0.3) * 0.006;
    rig = {...rig, hand: [add(rig.hand[0], [Math.sin(t * 71) * tr2, Math.sin(t * 53) * tr2, 0]), add(rig.hand[1], [Math.sin(t * 67) * tr2, Math.cos(t * 59) * tr2, 0])]};
    const hp = mul(add(rig.hand[0], rig.hand[1]), 0.5);
    phone = {p: hp, lit: 1, face: solve3(rig).head, two: true};
  } else if (t < K.run) {
    rig = hbAction(t);
  } else {
    // shift the phase so footfalls (phase 0 / 0.5) sit on the grid once he is up to speed
    const ref = at(tr.ph, K.wave);
    const ph = at(tr.ph, t) - (ref - Math.floor(ref * 2) / 2);
    rig = run(ph, hbGait(t));
    // the first strides come out of the press
    const k = easeInOut(seg(t, K.run, K.run + 0.32));
    if (k < 1) rig = mixRig(hbAction(K.run - 1e-3), rig, k);
  }
  // the phone: in the hands, then flying, then smashed on the floor
  if (t >= K.drop && t < RELEASE) {
    phone = {p: rig.hand[1], lit: 1, face: solve3(rig).head};
  } else if (t >= RELEASE) {
    const u = t - RELEASE;
    const T = 0.42;
    const start = toLocal([0.5, 1.45, 0.45]);
    const end = toLocal(PHONE_REST);
    if (u < T) {
      const k = u / T;
      phone = {p: [lerp(start[0], end[0], k), lerp(start[1], end[1], k) + 1.1 * k * (1 - k), lerp(start[2], end[2], k)], q: [[u * 21, u * 13, u * 7]], lit: 1};
    } else phone = {p: end, q: [[Math.PI / 2, 0, 0.6]], lit: 0.6 * (1 - ss(u, T, T + 0.5))};
  }
  const sp = t < K.drop ? 0 : t < K.run ? 0 : at(tr.belt, t) - at(tr.belt, t - 0.05);
  void sp;
  const flick = crack > 0 && t < K.drop ? 0.55 + 0.45 * Math.abs(Math.sin(t * 23) * Math.sin(t * 7.3)) : 1;
  const energy = t < K.crack ? 0.75 : t < K.drop ? (0.9 * hitDecay(t, K.crack, 5) + 0.28) * flick : 1.5 + 0.15 * Math.sin(t * 17);
  const core = t < K.drop ? CORE[0] : HOT;
  const fire = t < K.drop ? 0 : Math.min(1.25, 3 * (t - K.drop)) * (1 - 0.25 * ss(t, K.drop + 0.4, K.drop + 1)) + 0.08 * Math.sin(t * 13) + 0.9 * hitDecay(t, K.drop + 0.05, 2.5) + 0.5 * hitDecay(t, K.wave, 3);
  // the board
  let board = '0.0';
  let boardHot = 0;
  if (t >= K.max && t < K.run + 0.4) {
    board = 'MAX';
    boardHot = 1;
  } else if (t >= K.run + 0.4) {
    const n = lerp(18, 99, Math.pow(seg(t, K.run + 0.4, K.err), 1.6));
    board = t >= K.wave ? (t < K.wave + 1.4 || blink(t, 2) ? 'ERR' : '') : t >= K.err ? (t < K.err + 0.9 || blink(t, 3) ? 'ERR' : '') : display(n);
    boardHot = clamp(seg(t, K.run, K.err));
  }
  return {rig, root, core, energy, crack, fire, spent: 0, belt, board, boardHot, on: t < K.next, phone};
};
const hitDecay = (t: number, h: number, d: number) => (t < h ? 0 : Math.exp(-(t - h) * d));

/* ───────────── 1. DISCIPLINE ───────────── */

const D_CYCLE = BEAT * 1.5;
const D_GAIT: Gait = {...JOG, stride: 0.5, lean: 8, arm: 0.8, bob: 0.02};
const discSlow = (t: number) => seg(t, K.watch + 0.35, K.discOff - 0.15);
const discCycle = (t: number) => (t >= K.next ? D_CYCLE : lerp(D_CYCLE, 1.15, easeInOut(discSlow(t))));
const discGait = (t: number): Gait => (t >= K.next ? D_GAIT : mixGait(D_GAIT, {...WALK, stride: 0.04, arm: 0.1}, easeInOut(discSlow(t))));
const discTrack = lazy(() => makeTrack((t) => ({cycle: discCycle(t), v: t >= K.discOff && t < K.next ? 0 : vb(discGait(t), discCycle(t))})));
/** where Discipline stands after stepping off: in the gap toward Heartbroken (world) */
export const DISC_SPOT: V3 = [TX(1) + 0.68, 0, 0.35];

/** Discipline on the belt: his steady stride, a glance at the fire next door, the watch */
const discRun = (t: number): Rig => {
  let rig = run(at(discTrack().ph, t), discGait(t));
  const look = t < K.next ? ss(t, K.drop + 0.3, K.drop + 0.8) * (1 - ss(t, K.drop + 2.2, K.drop + 2.8)) : 0;
  rig = {...rig, head: add(rig.head ?? [0, 0, 0], [0.05 * look, 0, -0.01 * look])};
  const w = t < K.next ? ss(t, K.watch, K.watch + 0.2) * (1 - ss(t, K.watch + 0.75, K.watch + 1.0)) : 0;
  if (w > 0) {
    rig = withHand(rig, 0, add(shcOf(rig), [0.06, -0.1, 0.27]), [-1, -0.2, 0.1], w);
    rig = {...rig, head: add(rig.head ?? [0, 0, 0], [-0.015 * w, -0.035 * w, 0.03 * w])};
  }
  return rig;
};

const discipline = (t: number): St => {
  const tr = discTrack();
  const ph = at(tr.ph, t);
  const belt = at(tr.belt, t);
  let root: V3 = [TX(1), DECK, 0];
  let rig: Rig;
  const towel = false;
  const held = false;
  if (t < K.discOff || t >= K.next) {
    rig = discRun(t);
  } else {
    // off the treadmill: a step down to the side, towel off the rail and onto the shoulder, a nod, then he stands
    const s = t - K.discOff;
    const hopK = clamp(s / 0.5);
    const hop = easeInOut(hopK);
    const spot: V3 = [DISC_SPOT[0] - TX(1), 0, DISC_SPOT[2]];
    root = [TX(1) + spot[0] * hop, DECK * (1 - ss(hopK, 0.55, 1)) + 0.1 * Math.sin(Math.PI * hopK), spot[2] * hop];
    // towel off the rail, round the neck, both hands on its ends; weight on one leg, turned to Heartbroken; a nod
    const st = standR({lean: 2});
    const pose: Rig = {
      ...st,
      pel: add(st.pel, [0.035, -0.012, 0]),
      up: norm([-0.045, 1, 0.02]),
      head: [0.012, 0.004, 0.01],
      foot: [
        [-0.14, ANK, 0.07],
        [0.07, ANK, -0.02],
      ],
      knee: [
        [-0.25, 0, 1],
        [0.1, 0, 1],
      ],
    };
    const sh = shcOf(pose);
    // a wipe of the forehead with the back of the right hand, then arms crossed, watching Heartbroken
    const crossed: Rig = {
      ...pose,
      hand: [add(sh, [0.13, -0.2, 0.17]), add(sh, [-0.13, -0.16, 0.21])],
      elbow: [
        [-1, -0.5, 0.15],
        [1, -0.5, 0.15],
      ],
    };
    const ang = -0.95 * easeInOut(clamp((s - 0.25) / 0.55));
    rig = mixRig(pose, crossed, easeInOut(clamp((s - 0.85) / 0.5)));
    const wUp = clamp((s - 0.1) / 0.35);
    const wDown = clamp((s - 0.52) / 0.3);
    const wipe = easeInOut(wUp) * (1 - easeInOut(wDown));
    if (wipe > 0) {
      const head = solve3(rig).head;
      // the hand travels in an arc out in front of the chest, never folding against the shoulder
      const arc = 0.28 * Math.sin(Math.PI * (wDown > 0 ? 1 - wDown : wUp));
      rig = withHand(rig, 1, add(head, [0.05 - 0.1 * clamp((s - 0.3) / 0.25), 0.06 - 0.3 * (1 - wipe), 0.2 + arc]), [1, -0.2, -0.4], wipe);
    }
    rig = turn(rig, ang);
    const nodT = t - K.nod;
    const nod = nodT > 0 && nodT < 0.7 ? Math.sin((nodT / 0.7) * Math.PI) : 0;
    rig = {...rig, head: add(rig.head ?? [0, 0, 0], [0, -0.05 * nod, 0.045 * nod])};
    // out of his last stride
    const lastRun = discRun(K.discOff);
    rig = mixRig(lastRun, rig, easeInOut(clamp(s / 0.3)));
  }
  let board = '10.0';
  if (t >= K.watch && t < K.next) board = display(lerp(10, 0, discSlow(t)));
  if (t >= K.discOff && t < K.next) board = '0.0';
  return {rig, root, core: CORE[1], energy: 0.95, crack: 0, fire: 0, spent: 0, belt, board, boardHot: 0, on: true, towel, towelHeld: held};
};

/* ───────────── 2. EGO ───────────── */

const egoPlus = (t: number) => K.egoPlus.reduce((n, p) => n + ss(t, p + 0.08, p + 0.3), 0);
const egoCycle = (t: number) => lerp(0.6, 0.43, egoPlus(t) / 3);
const egoGait = (t: number): Gait => {
  const n = egoPlus(t) / 3;
  const lose = ss(t, K.egoPlus[2] + 0.2, K.egoTrip);
  return {...mixGait({...JOG, lean: 3, arm: 1.0, head: [0, 0.012, -0.012]}, {...SPRINT, stride: 0.7, lift: 0.24, lean: 10, arm: 1.15}, n), z: -0.32 * lose, flail: 0.7 * ss(t, K.egoTrip - 0.35, K.egoTrip)};
};
const egoTrack = lazy(() => makeTrack((t) => {
  const tt = Math.min(t, K.egoTrip);
  return {cycle: egoCycle(tt), v: vb(egoGait(tt), egoCycle(tt))};
}));
const egoFrozen = lazy(() => run(at(egoTrack().ph, K.egoTrip), egoGait(K.egoTrip)));
const CROWN_FLY = 0.6;
/** Ego is launched high, rolls half a turn and ends up on his back */
export const EGO_FALL: FallOpts = {vy0: 1.5, kick: 0.9, roll: Math.PI, fr: 5.5};

const ego = (t: number): St => {
  const tr = egoTrack();
  const belt = at(tr.belt, t);
  const root: V3 = [TX(2), DECK, 0];
  let rig: Rig;
  let spent = 0;
  let crown: V3 | null = null;
  if (t < K.egoTrip) {
    rig = run(at(tr.ph, t), egoGait(t));
    // + + + : the right hand taps the button for the camera
    for (const p of K.egoPlus) {
      const k = ss(t, p - 0.14, p) * (1 - ss(t, p + 0.08, p + 0.24));
      if (k > 0) {
        const b = toLocal(BTN_PLUS);
        rig = withHand(rig, 1, add(b, [0, 0.05 + 0.03 * (1 - ss(t, p - 0.04, p)), 0]), [1, 0.4, -0.4], k);
      }
    }
    // a flex for the ring light between the taps and the end
    const fx = ss(t, K.egoPlus[2] + 0.25, K.egoPlus[2] + 0.45) * (1 - ss(t, K.egoTrip - 0.3, K.egoTrip - 0.1));
    if (fx > 0) {
      const sh = shcOf(rig);
      rig = withHand(rig, 0, add(sh, [-0.36, 0.18, 0.06]), [-1, 0.1, 0], fx);
      rig = {...rig, head: add(rig.head ?? [0, 0, 0], [-0.02 * fx, 0.01 * fx, 0.02 * fx])};
    }
    const j = solve3(rig);
    crown = add(j.head, mul(j.up, HB.headR * 0.72));
  } else {
    const v = vb(egoGait(K.egoTrip), egoCycle(K.egoTrip));
    const f = fallOff(t, K.egoTrip, egoFrozen(), v, 1, EGO_FALL);
    rig = f.rig;
    spent = f.spent;
    // the crown flies off forward-up, lands on the floor and rolls
    const s = t - K.egoTrip;
    const j0 = solve3(egoFrozen());
    const c0 = add(j0.head, mul(j0.up, HB.headR * 0.72));
    if (s < CROWN_FLY) {
      const u = s / CROWN_FLY;
      crown = [c0[0] + 0.35 * u, c0[1] + 0.9 * u * (1 - u) * 1.6 - (c0[1] + DECK / K3 - 0.05) * u * u, c0[2] - 1.6 * u];
    } else {
      const u = s - CROWN_FLY;
      crown = [c0[0] + 0.35 + 0.25 * (1 - Math.exp(-u * 3)), -DECK / K3 + 0.05, c0[2] - 1.6 - 0.4 * (1 - Math.exp(-u * 3))];
    }
  }
  const n = egoPlus(t);
  const board = display(12 + 4 * n);
  return {rig, root, core: CORE[2], energy: t < K.egoTrip ? 1 : 0.9 - 0.6 * spent, crack: 0, fire: 0, spent, belt, board, boardHot: t > K.egoTrip ? blink(t, 2) * 0.6 : 0, on: t < K.next, crown};
};

/* ───────────── 3. TALENT ───────────── */

const T_GAIT: Gait = {...JOG, stride: 0.46, lean: 5, arm: 0.45, lift: 0.14, bob: 0.018};
const talTrack = lazy(() => makeTrack(() => ({cycle: 0.64, v: vb(T_GAIT, 0.64)})));
const RAIL = 0.335 / K3;

const talent = (t: number): St => {
  const tr = talTrack();
  const belt = at(tr.belt, t);
  let root: V3 = [TX(3), DECK, 0];
  let rig: Rig;
  let phone: St['phone'] = null;
  const ph = at(tr.ph, t);
  if (t < K.talStep) {
    rig = run(ph, T_GAIT);
    // bored: scrolling the phone while he runs
    const p = 1;
    rig = withHand(rig, 1, add(shcOf(rig), [0.05, -0.06, 0.3]), [1, -0.7, -0.2], p);
    rig = {...rig, head: add(rig.head ?? [0, 0, 0], [0, -0.04 * p, 0.05 * p])};
    phone = {p: rig.hand[1], lit: 1, face: solve3(rig).head};
  } else {
    const s = t - K.talStep;
    // up onto the side rails (feet apart), phone up; a hop off to the side; turn round, walk to the back, sit with the phone
    const st = standR({lean: 3, feet: RAIL});
    const railR: Rig = {...st, foot: [[-RAIL, ANK + 0.035 / K3, st.foot[0][2]], [RAIL, ANK + 0.035 / K3, st.foot[1][2]]]};
    rig = s < 0.25 ? mixRig(run(ph, T_GAIT), railR, easeInOut(s / 0.25)) : railR;
    const off = clamp((s - 0.5) / 0.5);
    let ang = 0;
    if (off > 0) {
      const e = easeInOut(off);
      root = [TX(3) + 0.68 * e, DECK * (1 - ss(off, 0.55, 1)) + 0.12 * Math.sin(Math.PI * off), 0];
      rig = mixRig(railR, standR({lean: 3}), e);
    }
    const walkT = s - 1.0;
    if (walkT > 0) {
      ang = Math.PI * easeInOut(clamp(walkT / 0.45));
      const wk = clamp((walkT - 0.15) / 1.6);
      root = [TX(3) + 0.68, 0, -1.6 * easeInOut(wk)];
      const moving = clamp(walkT / 0.2) * (1 - ss(walkT, 1.6, 1.8));
      const base = mixRig(standR({lean: 2}), run(walkT / 0.62, WALK), moving);
      rig = turn(base, ang);
      const sit = easeInOut(clamp((walkT - 1.8) / 0.55));
      if (sit > 0) rig = mixRig(rig, turn(sitPhone(0), Math.PI), sit);
    }
    const sitting = walkT > 1.8 ? easeInOut(clamp((walkT - 1.8) / 0.55)) : 0;
    rig = withHand(rig, 1, add(shcOf(rig), turnV([0.05, -0.08, 0.3], ang)), turnV([1, -0.7, -0.2], ang), 1 - sitting);
    phone = {p: sitting > 0.5 ? mul(add(rig.hand[0], rig.hand[1]), 0.5) : rig.hand[1], lit: 1, face: solve3(rig).head, two: sitting > 0.5};
  }
  return {rig, root, core: CORE[3], energy: 0.8, crack: 0, fire: 0, spent: 0, belt, board: '10.0', boardHot: 0, on: t < K.next, phone};
};
const turnV = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];

/* ───────────── 4. MOTIVATION ───────────── */

const motLose = (t: number) => ss(t, K.up12 + 0.1, K.motTrip);
const motCycle = (t: number) => lerp(0.56, 0.4, motLose(t));
const motGait = (t: number): Gait => ({...mixGait({...JOG, arm: 1.1, bob: 0.035, lean: 10, lift: 0.26}, {...SPRINT, lean: 18}, motLose(t)), z: -0.38 * ss(t, K.up12 + 0.4, K.motTrip), flail: ss(t, K.motTrip - 0.5, K.motTrip)});
const motTrack = lazy(() => makeTrack((t) => {
  const tt = Math.min(t, K.motTrip);
  return {cycle: motCycle(tt), v: vb(motGait(tt), motCycle(tt))};
}));
const motFrozen = lazy(() => run(at(motTrack().ph, K.motTrip), motGait(K.motTrip)));
/** the stack of weight plates behind Motivation's treadmill (world z) */
export const PLATES_Z = -3.35;
/** Motivation: off the roller, a full roll along the floor, straight into the plates */
export const MOT_FALL: FallOpts = {vy0: 1.1, kick: 1.3, roll: 2 * Math.PI, stopZ: PLATES_Z + 0.25};
export const motTimes = lazy(() => fallTimes(K.motTrip, motFrozen(), vb(motGait(K.motTrip), motCycle(K.motTrip)), MOT_FALL));
/** the moment Motivation's feet hit the plates (first frame his slide is stopped) */
export const motHit = lazy(() => {
  for (let t = K.motTrip + FALL; t < K.motTrip + 2.5; t += 1 / 240) {
    const r = motivation(t).rig;
    if (Math.min(r.foot[0][2], r.foot[1][2]) <= PLATES_Z / K3 + 0.26 / K3 + 0.002) return t;
  }
  return K.motTrip + 0.8;
});
export const egoTimes = lazy(() => fallTimes(K.egoTrip, egoFrozen(), vb(egoGait(K.egoTrip), egoCycle(K.egoTrip)), EGO_FALL));

const motivation = (t: number): St => {
  const tr = motTrack();
  const belt = at(tr.belt, t);
  const root: V3 = [TX(4), DECK, 0];
  let rig: Rig;
  let spent = 0;
  if (t < K.motTrip) {
    rig = run(at(tr.ph, t), motGait(t));
    // a fist pump at the start (eager)
    const fp = ss(t, 0.5, 0.85) * (1 - ss(t, 1.15, 1.55));
    if (fp > 0) rig = withHand(rig, 1, add(shcOf(rig), [0.18, 0.42, 0.08]), [1, -0.3, -0.6], fp);
  } else {
    const f = fallOff(t, K.motTrip, motFrozen(), vb(motGait(K.motTrip), motCycle(K.motTrip)), -1, MOT_FALL);
    rig = f.rig;
    spent = f.spent;
  }
  const board = display(t < K.up12 ? 8 : 12);
  return {rig, root, core: CORE[4], energy: t < K.motTrip ? 1.05 : 0.9 - 0.65 * spent, crack: 0, fire: 0, spent, belt, board, boardHot: t >= K.up12 && t < K.up12 + 0.5 ? blink(t, 6) : 0, on: t < K.next};
};

export const CAST = [heartbroken, discipline, ego, talent, motivation];
export const castAt = (t: number) => CAST.map((f) => f(t));
void rnd;
void rigAt;
