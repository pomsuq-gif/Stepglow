import {clamp, easeInOut, lerp, seg} from '../nc001-work-smart/anim';
import type {Cam} from '../nc001-work-smart/kit3d';
import {hit, K, SECONDS, shake} from './grid';
import {egoTimes, motHit, TX} from './plan';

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
  // the row, high and long: all five stacked, Heartbroken nearest with his phone
  {from: 0, to: K.up12, a: c({cx: -2.2, cy: 1.0, cz: 0.2, viewH: 5.0, yaw: 68, pitch: 18, fov: 30}), b: c({cx: -2.0, cy: 1.05, cz: 0.2, viewH: 4.6, yaw: 66, pitch: 17, fov: 30})},
  // Motivation in profile from his open side: he runs right, the belt throws him left, into the plates
  {from: K.up12, to: K.cutTal, a: c({cx: TX(4), cy: 1.0, cz: -0.25, viewH: 3.0, yaw: -88, pitch: 6, fov: 50}), b: c({cx: TX(4), cy: 0.72, cz: -1.75, viewH: 4.3, yaw: -78, pitch: 12, fov: 56})},
  // Talent over the shoulder, high: the feed on his phone while he runs; he steps off and wanders back
  {from: K.cutTal, to: K.cutEgo, a: c({cx: TX(3) + 0.06, cy: 1.32, cz: 0.22, viewH: 2.0, yaw: -150, pitch: 28, fov: 40}), b: c({cx: TX(3) + 0.4, cy: 1.0, cz: -0.4, viewH: 3.6, yaw: -148, pitch: 20, fov: 44})},
  // Ego and his ring light, high front-right: the taps, the flex
  {from: K.cutEgo, to: K.egoTrip + 0.12, a: c({cx: TX(2), cy: 1.3, cz: 0.3, viewH: 2.7, yaw: 40, pitch: 22, fov: 36}), b: c({cx: TX(2) - 0.05, cy: 1.25, cz: 0.2, viewH: 2.4, yaw: 34, pitch: 20, fov: 36})},
  // ...and the belt wins: high and wide, he is launched back across the floor
  {from: K.egoTrip + 0.12, to: K.cutHB, a: c({cx: TX(2), cy: 0.6, cz: -1.2, viewH: 4.4, yaw: 24, pitch: 40, fov: 40}), b: c({cx: TX(2), cy: 0.4, cz: -2.0, viewH: 4.8, yaw: 20, pitch: 44, fov: 40})},
  // Heartbroken: slow push from above the console while the music stutters
  {from: K.cutHB, to: K.drop, a: c({cx: 0, cy: 1.55, cz: 0.1, viewH: 2.3, yaw: 26, pitch: 20, fov: 34}), b: c({cx: 0, cy: 1.55, cz: 0.12, viewH: 1.75, yaw: 22, pitch: 17, fov: 34})},
  // the drop: low hero angle from the side, fist on MAX, the first strides
  {from: K.drop, to: K.run + 0.75, a: c({cx: 0.05, cy: 1.35, cz: 0.0, viewH: 2.8, yaw: 62, pitch: -6, fov: 42, roll: -4}), b: c({cx: 0.05, cy: 1.3, cz: 0.0, viewH: 3.1, yaw: 70, pitch: -4, fov: 42, roll: -2})},
  // the two who are left, from above, side by side
  {from: K.run + 0.75, to: K.err, a: c({cx: -0.65, cy: 1.1, cz: 0.0, viewH: 3.8, yaw: 42, pitch: 22, fov: 36}), b: c({cx: -0.6, cy: 1.1, cz: 0.0, viewH: 3.5, yaw: 34, pitch: 22, fov: 36})},
  // ERR on the board, sparks off the back
  {from: K.err, to: K.err + 0.7, a: c({cx: 0.0, cy: 1.12, cz: 0.72, viewH: 1.25, yaw: 6, pitch: 4, fov: 30}), b: c({cx: 0.0, cy: 1.1, cz: 0.72, viewH: 1.05, yaw: 3, pitch: 3, fov: 30})},
  // Discipline checks his watch, steps off, towel round his neck; Heartbroken burns on
  {from: K.err + 0.7, to: K.never, a: c({cx: -0.75, cy: 1.1, cz: 0.3, viewH: 3.4, yaw: 18, pitch: 16, fov: 36}), b: c({cx: -0.6, cy: 1.15, cz: 0.3, viewH: 3.2, yaw: 12, pitch: 15, fov: 36})},
  // the wide one under the line: the console blows off, the fallen, the quitter, Discipline with his towel, the fire
  {from: K.never, to: K.next, a: c({cx: -1.4, cy: 1.05, cz: -0.3, viewH: 5.4, yaw: 34, pitch: 16, fov: 36}), b: c({cx: -1.2, cy: 1.1, cz: -0.3, viewH: 4.9, yaw: 28, pitch: 20, fov: 36})},
  // next day: Discipline running again by the burnt-out treadmill
  {from: K.next, to: K.ping - 0.1, a: c({cx: -0.6, cy: 1.05, cz: 0.2, viewH: 3.9, yaw: 30, pitch: 12, fov: 36}), b: c({cx: -0.4, cy: 0.95, cz: 0.4, viewH: 3.6, yaw: 28, pitch: 15, fov: 36})},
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
  const punch = 0.08 * hit(t, motHit(), 6) + 0.07 * hit(t, egoTimes().land, 6) + 0.1 * hit(t, K.drop, 4) + 0.05 * hit(t, K.wave, 5);
  const [sx, sy] = shake(t, 0.012 * hit(t, K.drop, 3) + 0.014 * hit(t, K.wave, 4) + 0.01 * hit(t, motHit(), 6) + 0.008 * hit(t, egoTimes().land, 6) + (t > K.run && t < K.next ? 0.0015 : 0));
  return {viewH: v.viewH * (1 - punch), cx: v.cx + sx, cy: v.cy + sy, cz: v.cz, pitch: v.pitch, yaw: v.yaw, fov: v.fov, roll: v.roll};
};
