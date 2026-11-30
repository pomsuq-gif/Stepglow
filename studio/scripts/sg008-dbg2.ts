import {castAt} from '../src/episodes/sg008-heartbroken/plan';
import {solve3} from '../src/episodes/sg003-same-bar/rig3';
const i = Number(process.argv[2] ?? 1);
const a = Number(process.argv[3]), b = Number(process.argv[4]);
for (let t = a; t <= b; t += 1 / 60) {
  const s = castAt(t)[i];
  const j = solve3(s.rig);
  const f = (v: number[]) => v.map((x) => x.toFixed(2)).join(',');
  console.log(t.toFixed(3), 'hand1', f(s.rig.hand[1]), 'el1', f(j.el[1]), 'pole1', f(s.rig.elbow?.[1] ?? [0, 0, 0]), 'sh1', f(j.sh[1]));
}
