import {clamp, easeInOut, lerp, seg} from '../nc001-work-smart/anim';
import type {Cam} from '../nc001-work-smart/kit3d';
import {hit, K, SECONDS, shake} from './grid';
import {TX} from './plan';

/**
 * SG008 shot list: one shot per contender, cut on the beat; a slow push on Heartbroken before the drop, a low hero
 * angle on the drop, a moving two-shot of the two who are left, the ERR insert on the board, the wide shot under the
 * line, then the morning. Each shot is a start and end camera (eased), plus punches on the impacts.
 */
type C = {viewH: number; cx: number; cy: number; cz: number; pitch: number; yaw: number; fov: number; roll: number};
const mixC = (a: C, b: C, k: number): C => ({
  viewH: lerp(a.viewH, b.viewH, k),
  cx: lerp(a.cx, b.cx, k),
  cy: lerp(a.cy, b.cy, k),
  cz: lerp(a.cz, b.cz, k),
  pitch: lerp(a.pitch, b.pitch, k),
  yaw: lerp(a.yaw, b.yaw, k),
  fov: lerp(a.fov, b.fov, k),
  roll: lerp(a.roll, b.roll, k),
});
const c = (o: Partial<C> & {cx: number}): C => ({viewH: 3, cy: 1.1, cz: 0, pitch: 8, yaw: 30, fov: 34, roll: 0, ...o});

export type Shot = {from: number; to: number; a: C; b: C; ease?: (k: number) => number};

export const SHOTS: Shot[] = [
  // the row, Heartbroken nearest with his phone; the others already running
  {from: 0, to: K.up12, a: c({cx: -2.2, cy: 1.0, cz: 0.2, viewH: 5.0, yaw: 68, pitch: 15, fov: 30}), b: c({cx: -2.0, cy: 1.05, cz: 0.2, viewH: 4.7, yaw: 66, pitch: 14, fov: 30})},
  // Motivation, from his open side: the fall off the back reads side-on
  {from: K.up12, to: K.cutTal, a: c({cx: TX(4) - 0.05, cy: 1.05, cz: -0.15, viewH: 3.5, yaw: -66, pitch: 9, fov: 34}), b: c({cx: TX(4) + 0.05, cy: 0.75, cz: -1.7, viewH: 4.3, yaw: -72, pitch: 13, fov: 34})},
  // Talent from the front-left, scrolling; hops off and wanders to the back
  {from: K.cutTal, to: K.cutEgo, a: c({cx: TX(3) + 0.1, cy: 1.2, cz: 0.1, viewH: 2.9, yaw: -24, pitch: 7, fov: 32}), b: c({cx: TX(3) + 0.35, cy: 1.05, cz: -0.4, viewH: 3.5, yaw: -18, pitch: 9, fov: 32})},
  // Ego and his ring light: performs, taps, flexes — then the belt wins
  {from: K.cutEgo, to: K.cutHB, a: c({cx: TX(2), cy: 1.3, cz: 0.4, viewH: 2.9, yaw: 34, pitch: 6, fov: 32}), b: c({cx: TX(2) - 0.1, cy: 0.95, cz: -0.5, viewH: 4.1, yaw: 40, pitch: 9, fov: 32})},
  // Heartbroken: slow push while the music stutters
  {from: K.cutHB, to: K.drop, a: c({cx: 0, cy: 1.5, cz: 0.1, viewH: 2.5, yaw: 32, pitch: 16, fov: 34}), b: c({cx: 0, cy: 1.52, cz: 0.12, viewH: 1.9, yaw: 26, pitch: 14, fov: 34})},
  // the drop: low hero angle, fist on MAX, the first strides
  {from: K.drop, to: K.run + 0.75, a: c({cx: 0.05, cy: 1.35, cz: 0.1, viewH: 2.7, yaw: 30, pitch: -10, fov: 40, roll: -4}), b: c({cx: 0.05, cy: 1.3, cz: 0.1, viewH: 3.0, yaw: 38, pitch: -7, fov: 40, roll: -2})},
  // the two who are left, side by side, dolly across
  {from: K.run + 0.75, to: K.err, a: c({cx: -0.65, cy: 1.15, cz: 0.1, viewH: 4.0, yaw: 34, pitch: 8, fov: 36}), b: c({cx: -0.6, cy: 1.15, cz: 0.1, viewH: 3.7, yaw: 26, pitch: 8, fov: 36})},
  // ERR on the board, sparks off the back
  {from: K.err, to: K.err + 0.7, a: c({cx: 0.0, cy: 1.2, cz: 0.72, viewH: 1.25, yaw: 6, pitch: 2, fov: 30}), b: c({cx: 0.0, cy: 1.18, cz: 0.72, viewH: 1.05, yaw: 3, pitch: 1, fov: 30})},
  // Discipline checks his watch, steps off, nods; Heartbroken burns on
  {from: K.err + 0.7, to: K.never, a: c({cx: -0.7, cy: 1.1, cz: 0.3, viewH: 3.4, yaw: 20, pitch: 5, fov: 36}), b: c({cx: -0.55, cy: 1.15, cz: 0.3, viewH: 3.2, yaw: 12, pitch: 5, fov: 36})},
  // the wide one under the line: the fallen, the quitter, Discipline with his towel, the fire
  {from: K.never, to: K.next, a: c({cx: -1.6, cy: 1.0, cz: -0.6, viewH: 5.6, yaw: 36, pitch: 13, fov: 36}), b: c({cx: -1.3, cy: 1.15, cz: -0.6, viewH: 5.0, yaw: 30, pitch: 17, fov: 36})},
  // next day: Discipline running again by the burnt-out treadmill
  {from: K.next, to: K.ping - 0.1, a: c({cx: -0.6, cy: 1.05, cz: 0.2, viewH: 3.9, yaw: 30, pitch: 9, fov: 36}), b: c({cx: -0.4, cy: 0.95, cz: 0.4, viewH: 3.6, yaw: 28, pitch: 12, fov: 36})},
  // the phone on the floor: "Can we talk?"
  {from: K.ping - 0.1, to: SECONDS + 0.1, a: c({cx: 0.95, cy: 0.05, cz: 1.55, viewH: 1.3, yaw: 18, pitch: 48, fov: 30}), b: c({cx: 0.95, cy: 0.04, cz: 1.55, viewH: 0.85, yaw: 14, pitch: 52, fov: 30})},
];

export const shotAt = (t: number) => SHOTS.findIndex((s) => t >= s.from && t < s.to);

export const cam = (t: number): Cam => {
  const i = Math.max(0, shotAt(t));
  const s = SHOTS[i];
  const k = (s.ease ?? easeInOut)(clamp(seg(t, s.from, s.to)));
  const v = mixC(s.a, s.b, k);
  // punches on the impacts, a shake on the drop
  const punch = 0.07 * hit(t, K.motTrip + 0.78, 6) + 0.07 * hit(t, K.egoTrip + 0.78, 6) + 0.1 * hit(t, K.drop, 4) + 0.05 * hit(t, K.wave, 5);
  const [sx, sy] = shake(t, 0.012 * hit(t, K.drop, 3) + 0.006 * hit(t, K.wave, 4) + (t > K.run && t < K.next ? 0.0015 : 0));
  return {viewH: v.viewH * (1 - punch), cx: v.cx + sx, cy: v.cy + sy, cz: v.cz, pitch: v.pitch, yaw: v.yaw, fov: v.fov, roll: v.roll};
};
