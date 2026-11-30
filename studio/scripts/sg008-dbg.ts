import {castAt} from '../src/episodes/sg008-heartbroken/plan';
const i = Number(process.argv[2] ?? 4);
const a = Number(process.argv[3] ?? 3.4), b = Number(process.argv[4] ?? 4.4);
for (let t = a; t <= b; t += 1 / 30) {
  const s = castAt(t)[i];
  console.log(t.toFixed(3), 'pel', s.rig.pel.map((v) => v.toFixed(3)).join(' '), 'root', s.root.map((v) => v.toFixed(2)).join(' '));
}
