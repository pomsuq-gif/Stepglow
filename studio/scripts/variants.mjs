// Render several (frame, props) variants of one composition with one bundle, plus a labelled contact sheet.
// Usage: node scripts/variants.mjs <compositionId> <outDir> '<json: [{"f":27,"label":"a","props":{...}}, ...]>'
// Env: SCALE (default 0.4), COLS (default 4)
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [id, outDir, json] = process.argv.slice(2);
const list = JSON.parse(json);
fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const files = [];
for (const [i, v] of list.entries()) {
  const inputProps = {withAudio: false, ...(v.props ?? {})};
  const composition = await selectComposition({serveUrl, id, inputProps});
  const output = path.join(outDir, `${String(i).padStart(2, '0')}.png`);
  await renderStill({composition, serveUrl, output, frame: v.f, inputProps, chromiumOptions: {gl: 'swangle'}, scale: Number(process.env.SCALE ?? 0.4), timeoutInMilliseconds: 120000});
  files.push([output, v.label ?? `${v.f}`]);
  console.log('still', i, v.f, v.label ?? '');
}
const sheet = path.join(outDir, 'sheet.jpg');
const cols = Math.min(Number(process.env.COLS ?? 4), files.length);
execFileSync('ffmpeg', ['-v', 'error', '-y', ...files.flatMap(([f]) => ['-i', f]), '-filter_complex',
  `${files.map(([, l], i) => `[${i}]drawtext=text='${String(l).replace(/[':]/g, ' ')}':x=10:y=10:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.6[v${i}]`).join(';')};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) ? Array.from({length: i % cols}, () => 'w0').join('+') : '0'}_${Math.floor(i / cols) ? Array.from({length: Math.floor(i / cols)}, () => 'h0').join('+') : '0'}`).join('|')}:fill=black`, sheet]);
console.log('sheet ->', sheet);
