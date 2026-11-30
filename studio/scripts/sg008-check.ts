/**
 * SG008 pose check, every frame at 60 fps:
 * (1) body parts below the surface they stand on: the belt/deck (y = DECK, within the deck footprint) or the floor;
 * (2) body parts inside the console box;
 * (3) joint jumps larger than 0.08 m in one frame (pops), outside the cuts.
 * Build: node_modules/.bin/esbuild scripts/sg008-check.ts --bundle --platform=node --outfile=out/check8.cjs --jsx=automatic --loader:.woff2=empty && node out/check8.cjs
 */
import {castAt, DECK, NAMES, TX} from '../src/episodes/sg008-heartbroken/plan';
import {SECONDS} from '../src/episodes/sg008-heartbroken/grid';
import {SHOTS} from '../src/episodes/sg008-heartbroken/shots';
import {HB, K3, solve3, W3} from '../src/episodes/sg003-same-bar/rig3';
import type {V3} from '../src/episodes/nc001-work-smart/kit3d';

const FPS = 60;
const NF = Math.round(SECONDS * FPS);
const cuts = SHOTS.map((s) => s.from);
const nearCut = (t: number) => cuts.some((c) => Math.abs(t - c) < 1.5 / FPS);

type P = {name: string; p: V3; r: number};
const parts = (t: number, i: number): P[] | null => {
  const s = castAt(t)[i];
  if (!s.on) return null;
  const j = solve3(s.rig);
  const w = (p: V3) => W3(p, s.root, K3);
  const k = K3;
  const out: P[] = [{name: 'head', p: w(j.head), r: HB.headR * k}, {name: 'chest', p: w(j.chest), r: HB.tr[1] * k * 0.86}];
  for (const n of [0, 1]) {
    out.push({name: `elbow${n}`, p: w(j.el[n]), r: HB.ar[1] * k});
    out.push({name: `hand${n}`, p: w(j.hd[n]), r: HB.ar[2] * k});
    out.push({name: `knee${n}`, p: w(j.kn[n]), r: HB.lr[1] * k});
    out.push({name: `foot${n}`, p: w(j.ft[n]), r: HB.lr[2] * k});
    out.push({name: `hip${n}`, p: w(j.hip[n]), r: HB.lr[0] * k});
  }
  return out;
};

/** top of what is under (x, z): a deck or the floor */
const surface = (x: number, z: number) => {
  for (let i = 0; i < 5; i++) if (Math.abs(x - TX(i)) < 0.42 && z > -0.93 && z < 0.93) return DECK;
  return 0;
};
/** inside a console box (rough, axis-aligned around the tilted panel) */
const inConsole = (q: V3, r: number) => {
  for (let i = 0; i < 5; i++) {
    const dx = Math.abs(q[0] - TX(i));
    if (dx < 0.36 + r && q[1] > 0.92 - r && q[1] < 1.22 + r && q[2] > 0.58 - r && q[2] < 0.76 + r) return true;
  }
  return false;
};

type Issue = {from: number; to: number; worst: number; n: number};
const issues = new Map<string, Issue>();
const note = (key: string, t: number, depth: number) => {
  const e = issues.get(key);
  if (e && t - e.to < 0.05) {
    e.to = t;
    e.worst = Math.max(e.worst, depth);
    e.n++;
  } else {
    if (e) issues.set(`${key}@${e.from.toFixed(2)}`, e);
    issues.set(key, {from: t, to: t, worst: depth, n: 1});
  }
};

let prev: (P[] | null)[] = [];
for (let f = 0; f < NF; f++) {
  const t = f / FPS;
  const cur = [0, 1, 2, 3, 4].map((i) => parts(t, i));
  cur.forEach((ps, i) => {
    if (!ps) return;
    for (const q of ps) {
      const d = surface(q.p[0], q.p[2]) - (q.p[1] - q.r);
      if (d > 0.015) note(`${NAMES[i]} ${q.name} under surface`, t, d);
      if (inConsole(q.p, q.r * 0.6)) note(`${NAMES[i]} ${q.name} in console`, t, 0);
      const pp = prev[i]?.find((o) => o.name === q.name);
      if (pp && !nearCut(t)) {
        const jump = Math.hypot(q.p[0] - pp.p[0], q.p[1] - pp.p[1], q.p[2] - pp.p[2]);
        if (jump > 0.08) note(`${NAMES[i]} ${q.name} jump`, t, jump);
      }
    }
  });
  prev = cur;
}
const rows = [...issues.entries()].sort((a, b) => a[1].from - b[1].from);
for (const [k, e] of rows) console.log(`${k.replace(/@.*$/, '').padEnd(36)} ${e.from.toFixed(2)}–${e.to.toFixed(2)} s  worst ${(e.worst * 100).toFixed(1)} cm  (${e.n} fr)`);
console.log(rows.length ? `${rows.length} issue runs` : 'clean');
