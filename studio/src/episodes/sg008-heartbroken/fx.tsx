import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {clamp, fract, lerp, rnd} from '../nc001-work-smart/anim';
import type {V3} from '../nc001-work-smart/kit3d';
import {add, HB, mul, W3, type J3} from '../sg003-same-bar/rig3';
import {Bill, Spark} from './pbr';

/* ───────────── a flame sheet that faces the camera ───────────── */

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
precision highp float; varying vec2 vUv;
uniform float uT, uSeed, uA; uniform vec3 uOut, uMid, uIn;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++){ s += a * n(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  float y = vUv.y; float x = vUv.x - 0.5;
  vec2 q = vec2(x * 3.0 + uSeed, y * 2.2 - uT * 2.8);
  float nn = fbm(q);
  float n2 = fbm(q * 1.7 + 4.1);
  float px = x + (nn - 0.5) * 0.38 * y + sin(uT * 3.1 + uSeed + y * 4.0) * 0.04 * y;
  float w = 0.46 * pow(clamp(y / 0.2, 0.0, 1.0), 0.45) * pow(clamp(1.0 - y, 0.0, 1.0), 1.1);
  float d = abs(px) / max(w, 1e-3);
  float top = y + (n2 - 0.5) * 0.45;
  float flame = smoothstep(1.0, 0.5, d) * smoothstep(0.98, 0.6, top);
  float core = smoothstep(0.62, 0.05, d) * smoothstep(0.7, 0.15, top);
  vec3 c = mix(uOut, uMid, smoothstep(0.0, 0.7, flame));
  c = mix(c, uIn, core);
  float a = clamp(flame * 1.15, 0.0, 1.0) * uA;
  gl_FragColor = vec4(c * a * 1.4, a);
}`;
const PLANE = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0, 0.42, 0);
  return g;
})();

export const FIRE_PINK: [string, string, string] = ['#ff1a4a', '#ff5a7a', '#ffe0ea'];
export const FIRE_HOT: [string, string, string] = ['#ff2a1a', '#ff6a3a', '#fff0d0'];

export const Flame: React.FC<{p: V3; w: number; h: number; t: number; seed: number; a?: number; colors?: [string, string, string]; tilt?: number}> = ({p, w, h, t, seed, a = 1, colors = FIRE_PINK, tilt = 0}) => {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {uT: {value: 0}, uSeed: {value: seed}, uA: {value: a}, uOut: {value: new THREE.Color(colors[0])}, uMid: {value: new THREE.Color(colors[1])}, uIn: {value: new THREE.Color(colors[2])}},
      }),
    [seed, colors[0], colors[1], colors[2]],
  );
  useEffect(() => () => material.dispose(), [material]);
  material.uniforms.uT.value = t;
  material.uniforms.uA.value = a;
  if (h < 0.01 || a < 0.01) return null;
  return (
    <Bill p={p}>
      <mesh geometry={PLANE} material={material} scale={[w, h, 1]} rotation={[0, 0, tilt]} renderOrder={10} />
    </Bill>
  );
};

/** world-space segments of a solved figure (bones), for flames and trails */
export const bones = (j: J3, root: V3, k: number): [V3, V3][] => {
  const w = (p: V3) => W3(p, root, k);
  return [
    [w(j.shc), w(add(j.shc, mul(j.up, -HB.torso * 0.8)))],
    [w(j.sh[0]), w(j.el[0])],
    [w(j.el[0]), w(j.hd[0])],
    [w(j.sh[1]), w(j.el[1])],
    [w(j.el[1]), w(j.hd[1])],
    [w(j.hip[0]), w(j.kn[0])],
    [w(j.kn[0]), w(j.ft[0])],
    [w(j.hip[1]), w(j.kn[1])],
    [w(j.kn[1]), w(j.ft[1])],
  ];
};

/**
 * Heartbroken on fire: big flames bursting out of the crack in the chest, smaller ones licking off the limbs,
 * a glow round the body. amt 0..1.5; v = how fast he runs (flames lean back).
 */
export const BodyFire: React.FC<{t: number; j: J3; root: V3; k: number; amt: number; lean?: number}> = ({t, j, root, k, amt, lean = 0}) => {
  if (amt < 0.02) return null;
  const segs = bones(j, root, k);
  const chest = W3(add(add(j.shc, mul(j.up, -HB.torso * 0.4)), mul(j.fwd, HB.tr[1] * 0.9)), root, k);
  const head = W3(j.head, root, k);
  const tilt = -0.35 * lean;
  return (
    <>
      {/* the heart: a cluster of soft sheets out of the crack, flickering in size */}
      {Array.from({length: 6}, (_, i) => {
        const fl = 0.75 + 0.35 * Math.sin(t * (9 + i * 1.7) + i * 2.1);
        const off: V3 = [(rnd(i + 40) - 0.5) * 0.14, (rnd(i + 41) - 0.5) * 0.16 - 0.04, 0.02 + 0.02 * i];
        return <Flame key={`c${i}`} p={add(chest, off)} w={(0.34 + 0.16 * rnd(i + 42)) * (0.8 + 0.3 * amt)} h={(0.38 + 0.22 * rnd(i + 43)) * (0.8 + 0.45 * amt) * fl} t={t * (1 + 0.13 * i)} seed={11 + i * 7} a={clamp(amt) * 0.42} tilt={tilt + (rnd(i + 44) - 0.5) * 0.5} colors={i % 2 ? FIRE_PINK : FIRE_HOT} />;
      })}
      {/* licking off the body and limbs: several small soft tongues per bone */}
      {segs.flatMap(([a, b], i) =>
        [0, 1, 2].map((n) => {
          const u = fract(t * (0.5 + 0.2 * n) + rnd(i * 3 + n));
          const p: V3 = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
          const fl = 0.7 + 0.4 * Math.sin(t * (11 + n * 3) + i);
          return <Flame key={`l${i}-${n}`} p={p} w={(0.14 + 0.06 * amt) * fl} h={(0.22 + 0.16 * amt) * fl} t={t * 1.3 + n} seed={31 + i * 5 + n * 17} a={clamp(amt) * 0.32} tilt={tilt} colors={n === 1 ? FIRE_HOT : FIRE_PINK} />;
        }),
      )}
      <Flame p={add(head, [0, 0.02, 0])} w={0.34} h={0.32 * amt} t={t * 1.2} seed={77} a={clamp(amt) * 0.35} tilt={tilt} />
      {/* embers flying off backwards */}
      {Array.from({length: 22}, (_, i) => {
        const life = 0.7 + 0.5 * rnd(i + 3);
        const ph = fract(t / life + rnd(i));
        const s0 = segs[i % segs.length][0];
        const p: V3 = [s0[0] + (rnd(i + 5) - 0.5) * 0.2, s0[1] + ph * (0.6 + 0.6 * rnd(i + 7)), s0[2] - ph * (0.4 + 1.2 * lean) + (rnd(i + 9) - 0.5) * 0.2];
        return <Spark key={`e${i}`} p={p} w={0.035 * (1 - ph) + 0.01} color={i % 3 ? '#ff7a8a' : '#fff0c0'} a={1.2 * (1 - ph) * clamp(amt)} />;
      })}
      <Spark p={chest} w={1.6 + 0.6 * amt} color="#ff2a50" a={0.28 * clamp(amt)} pw={2.6} />
      <Spark p={add(chest, [0, 0.25, 0])} w={2.4 + 0.8 * amt} h={3.2} color="#ff3a6a" a={0.12 * clamp(amt)} pw={1.8} />
    </>
  );
};

/** sparks shooting off the back of a belt */
export const BeltSparks: React.FC<{t: number; p: V3; amt: number; seed?: number}> = ({t, p, amt, seed = 0}) => {
  if (amt < 0.02) return null;
  return (
    <>
      {Array.from({length: 26}, (_, i) => {
        const life = 0.35 + 0.3 * rnd(seed + i);
        const ph = fract(t / life + rnd(seed + i * 3));
        const vx = (rnd(seed + i * 5) - 0.5) * 1.6;
        const vz = -(1.5 + 2.5 * rnd(seed + i * 7));
        const vy = 0.6 + 1.6 * rnd(seed + i * 11);
        const tt = ph * life;
        const q: V3 = [p[0] + vx * tt, p[1] + vy * tt - 4.9 * tt * tt, p[2] + vz * tt];
        if (q[1] < 0) return null;
        return <Spark key={i} p={q} w={0.03 + 0.02 * (1 - ph)} color={i % 4 ? '#ffc070' : '#ffffff'} a={1.5 * (1 - ph) * amt} />;
      })}
    </>
  );
};

/* ───────────── smoke / dust: soft normally-blended puffs ───────────── */

const PV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PF = `precision highp float; varying vec2 vUv; uniform vec3 uC; uniform float uA, uSeed;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){ vec2 q = vUv - 0.5; float d = length(q) * 2.0; float nn = n(vUv * 4.0 + uSeed) * 0.6 + n(vUv * 9.0 - uSeed) * 0.4;
  float a = smoothstep(1.0, 0.25, d + (nn - 0.5) * 0.5) * uA; gl_FragColor = vec4(uC, a); }`;
const PUFF = new THREE.PlaneGeometry(1, 1);
const puffMats = new Map<string, THREE.ShaderMaterial>();
const puffMat = (c: string, a: number, seed: number) => {
  const k = `${c}|${Math.round(a * 40)}|${seed % 7}`;
  let m = puffMats.get(k);
  if (!m) {
    m = new THREE.ShaderMaterial({vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, uniforms: {uC: {value: new THREE.Color(c)}, uA: {value: Math.round(a * 40) / 40}, uSeed: {value: (seed % 7) * 3.7}}});
    puffMats.set(k, m);
  }
  return m;
};
export const Puff: React.FC<{p: V3; w: number; color: string; a: number; seed: number}> = ({p, w, color, a, seed}) =>
  a < 0.02 ? null : (
    <Bill p={p}>
      <mesh geometry={PUFF} material={puffMat(color, clamp(a), seed)} scale={[w, w, 1]} renderOrder={7} />
    </Bill>
  );

/** a burst of floor dust where something lands (at time at) */
export const Dust: React.FC<{t: number; at: number; p: V3; n?: number; size?: number; color?: string}> = ({t, at, p, n = 9, size = 0.5, color = '#8a8f9c'}) => {
  const s = t - at;
  if (s < 0 || s > 1.6) return null;
  return (
    <>
      {Array.from({length: n}, (_, i) => {
        const a = (i / n) * Math.PI * 2 + rnd(i) * 0.5;
        const r = (0.15 + 0.6 * (1 - Math.exp(-s * 3))) * (0.6 + 0.6 * rnd(i + 2));
        const q: V3 = [p[0] + Math.cos(a) * r, 0.08 + 0.25 * s * rnd(i + 4), p[2] + Math.sin(a) * r * 0.7];
        return <Puff key={i} p={q} w={size * (0.6 + s)} color={color} a={0.35 * (1 - s / 1.6)} seed={i + Math.floor(at * 10)} />;
      })}
    </>
  );
};

/** a column of smoke rising from p (amt 0..1) */
export const Smoke: React.FC<{t: number; p: V3; amt: number; color?: string; seed?: number; rise?: number}> = ({t, p, amt, color = '#3a3c44', seed = 0, rise = 1.6}) => {
  if (amt < 0.02) return null;
  return (
    <>
      {Array.from({length: 10}, (_, i) => {
        const life = 2.2 + rnd(seed + i);
        const ph = fract(t / life + i / 10);
        const q: V3 = [p[0] + Math.sin(ph * 4 + i) * 0.12 * ph, p[1] + ph * rise, p[2] - ph * 0.3];
        return <Puff key={i} p={q} w={0.25 + 0.7 * ph} color={color} a={amt * 0.45 * Math.sin(Math.PI * ph)} seed={seed + i} />;
      })}
    </>
  );
};
