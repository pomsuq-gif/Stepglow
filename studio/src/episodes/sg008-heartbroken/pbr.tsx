import React, {useEffect, useMemo, useRef} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {capsuleGeo, torsoGeo, type V3} from '../nc001-work-smart/kit3d';
import {clamp} from '../nc001-work-smart/anim';
import {add, HB, mix3, mul, type J3} from '../sg003-same-bar/rig3';

/**
 * SG008: physically lit set (PBR, soft shadows, filmic tone mapping, a room environment for reflections) and the
 * channel's porcelain stickman rebuilt for it: glossy glaze that takes the real lights and shadows, and the chest light
 * still glowing through the body — now also lighting the world around it.
 */

/* ───────────── renderer ───────────── */

export const Setup: React.FC<{exposure: number; envAmt: number}> = ({exposure, envAmt}) => {
  const {gl, scene} = useThree();
  useMemo(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);
  const env = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return tex;
  }, [gl]);
  useEffect(
    () => () => {
      scene.environment = null;
    },
    [scene],
  );
  scene.environment = env;
  scene.environmentIntensity = envAmt;
  gl.toneMappingExposure = exposure;
  return null;
};

/* ───────────── material cache ───────────── */

const cache = new Map<string, THREE.Material>();
export const P = <M extends THREE.Material>(key: string, make: () => M): M => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as M;
};
export const std = (color: string, rough = 0.6, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  P(`s${color}${rough}${metal}${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({color, roughness: rough, metalness: metal, ...extra}));
/** an unlit glowing colour (screens, LEDs): pushed over 1 so the bloom picks it up */
export const glowM = (color: string, k = 2) => P(`g${color}${k}`, () => new THREE.MeshBasicMaterial({color: new THREE.Color(color).multiplyScalar(k), toneMapped: false}));

export const CYL = new THREE.CylinderGeometry(1, 1, 1, 16, 1);
export const SPH = new THREE.SphereGeometry(1, 30, 20);
export const BOX = new THREE.BoxGeometry(1, 1, 1);
const Y = new THREE.Vector3(0, 1, 0);

export const Seg: React.FC<{a: V3; b: V3; r: number; m: THREE.Material; cast?: boolean; outline?: boolean}> = ({a, b, r, m, cast = true, outline = false}) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length();
  if (L < 1e-5) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
  const pos: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return (
    <>
      <mesh geometry={CYL} material={m} position={pos} quaternion={q} scale={[r, L, r]} castShadow={cast} receiveShadow />
      {outline ? <mesh geometry={CYL} material={OUTLINE} position={pos} quaternion={q} scale={[r, L, r]} /> : null}
    </>
  );
};
export const Sph: React.FC<{p: V3; r: number | V3; m: THREE.Material; q?: THREE.Quaternion; cast?: boolean; outline?: boolean}> = ({p, r, m, q, cast = true, outline = false}) => (
  <>
    <mesh geometry={SPH} material={m} position={p} quaternion={q} scale={typeof r === 'number' ? [r, r, r] : r} castShadow={cast} receiveShadow />
    {outline ? <mesh geometry={SPH} material={OUTLINE} position={p} quaternion={q} scale={typeof r === 'number' ? [r, r, r] : r} /> : null}
  </>
);
export const Bx: React.FC<{p: V3; s: V3; m: THREE.Material; rx?: number; ry?: number; rz?: number; cast?: boolean; receive?: boolean}> = ({p, s, m, rx = 0, ry = 0, rz = 0, cast = true, receive = true}) => (
  <mesh geometry={BOX} material={m} position={p} rotation={[rx, ry, rz]} scale={s} castShadow={cast} receiveShadow={receive} />
);

/** a group that turns to face the camera every frame (sprites, flames) */
export const Bill: React.FC<{p: V3; children: React.ReactNode}> = ({p, children}) => {
  const ref = useRef<THREE.Group>(null);
  const {camera} = useThree();
  useFrame(() => {
    if (ref.current) ref.current.quaternion.copy(camera.quaternion);
  }, 0);
  return (
    <group ref={ref} position={p} quaternion={camera.quaternion.clone()}>
      {children}
    </group>
  );
};

/* ───────────── additive light sprites ───────────── */

const GV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GF = `precision highp float; varying vec2 vUv; uniform vec3 uC; uniform float uA; uniform float uP;
void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(clamp(1.0 - d, 0.0, 1.0), uP); gl_FragColor = vec4(uC * a * uA, a * uA); }`;
const PLANE = new THREE.PlaneGeometry(1, 1);
const spriteMats = new Map<string, THREE.ShaderMaterial>();
const spriteMat = (color: string, a: number, pw: number) => {
  const k = `${color}|${Math.round(a * 50)}|${pw}`;
  let m = spriteMats.get(k);
  if (!m) {
    m = new THREE.ShaderMaterial({vertexShader: GV, fragmentShader: GF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: {uC: {value: new THREE.Color(color)}, uA: {value: Math.round(a * 50) / 50}, uP: {value: pw}}});
    spriteMats.set(k, m);
  }
  return m;
};
/** a soft additive blob that faces the camera */
export const Spark: React.FC<{p: V3; w: number; h?: number; color: string; a: number; pw?: number; rot?: number}> = ({p, w, h, color, a, pw = 2.2, rot = 0}) =>
  a < 0.02 || w < 0.002 ? null : (
    <Bill p={p}>
      <mesh geometry={PLANE} material={spriteMat(color, clamp(a, 0, 3), pw)} scale={[w, h ?? w, 1]} rotation={[0, 0, rot]} renderOrder={9} />
    </Bill>
  );

/* ───────────── cartoon outline: an inverted hull pushed out in screen space ───────────── */

const OUT_V = /* glsl */ `
uniform float uW; uniform vec2 uRes;
void main(){
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vec2 d = (projectionMatrix * vec4(n, 0.0)).xy;
  float l = length(d);
  d = l > 1e-5 ? d / l : vec2(0.0);
  clip.xy += d * uW * clip.w * 2.0 / uRes;
  gl_Position = clip;
}`;
const OUT_F = /* glsl */ `uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.0); }`;
/** the ink line round every part of the figures; width in pixels of the 1080-wide frame */
export const OUTLINE = new THREE.ShaderMaterial({
  vertexShader: OUT_V,
  fragmentShader: OUT_F,
  side: THREE.BackSide,
  toneMapped: false,
  uniforms: {uW: {value: 4.5}, uRes: {value: new THREE.Vector2(1080, 1920)}, uC: {value: new THREE.Color('#05060c')}},
});
export const OUTLINE_PX = 7;
/** keeps the line the same thickness at any render scale */
export const OutlineSync: React.FC = () => {
  const {gl} = useThree();
  useFrame(() => {
    const v = new THREE.Vector2();
    gl.getDrawingBufferSize(v);
    OUTLINE.uniforms.uRes.value.copy(v);
    OUTLINE.uniforms.uW.value = OUTLINE_PX * (v.x / 1080);
  }, 0);
  return null;
};

/* ───────────── the porcelain stickman ───────────── */

type CoreU = {uCore: {value: THREE.Color}; uCoreAmt: {value: number}; uCoreY: {value: number}; uCoreR: {value: number}};

/** glossy porcelain; with core set, a light inside it that shows through the glaze */
const makeBody = (color: string, core: boolean) => {
  const m = new THREE.MeshPhysicalMaterial({color, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.16, sheen: 0.2, sheenColor: new THREE.Color('#c8d8f0'), sheenRoughness: 0.6});
  if (core) {
    const u: CoreU = {uCore: {value: new THREE.Color('#ffffff')}, uCoreAmt: {value: 0}, uCoreY: {value: HB.torso * 0.52}, uCoreR: {value: 0.12}};
    m.userData.u = u;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nuniform vec3 uCore; uniform float uCoreAmt, uCoreY, uCoreR;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            float cd = (vObj.y - uCoreY) / uCoreR;
            float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
            float gl = exp(-cd * cd) * pow(ndv, 1.3) * uCoreAmt;
            diffuseColor.rgb = mix(diffuseColor.rgb, uCore, clamp(gl, 0.0, 1.0) * 0.6);
            totalEmissiveRadiance += uCore * gl * 1.25;
          }`,
        );
    };
    m.customProgramCacheKey = () => 'sg008core';
  }
  return m;
};

const capCache = new Map<string, THREE.BufferGeometry>();
const cap = (len: number, r0: number, r1: number) => {
  const k = `${len.toFixed(3)}|${r0}|${r1}`;
  let g = capCache.get(k);
  if (!g) {
    g = capsuleGeo(len, r0, r1, 16);
    capCache.set(k, g);
  }
  return g;
};
const TORSO = torsoGeo(HB.tr[0], HB.tr[1], HB.torso - 0.06);
const qUp = (a: V3, b: V3) => new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize());
const dist = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

const Bone: React.FC<{a: V3; b: V3; r0: number; r1: number; m: THREE.Material}> = ({a, b, r0, r1, m}) => {
  const L = Math.round(dist(a, b) * 200) / 200;
  const g = cap(Math.max(0.01, L), r0, r1);
  const q = qUp(a, b);
  return (
    <>
      <mesh geometry={g} material={m} position={a} quaternion={q} castShadow receiveShadow />
      <mesh geometry={g} material={OUTLINE} position={a} quaternion={q} />
    </>
  );
};

/** the heart crack: a jagged line down through the chest light, with branches. (angle from the front, height 0..1) */
const CRACK: [number, number][][] = [
  [[0.22, 0.96], [0.08, 0.84], [0.2, 0.72], [-0.04, 0.6], [0.1, 0.48], [-0.08, 0.37], [0.04, 0.22], [-0.02, 0.1]],
  [[0.2, 0.72], [0.42, 0.66], [0.58, 0.7], [0.72, 0.62]],
  [[-0.04, 0.6], [-0.28, 0.55], [-0.4, 0.44], [-0.62, 0.4]],
  [[0.1, 0.48], [0.32, 0.42], [0.4, 0.32]],
  [[-0.08, 0.37], [-0.24, 0.28]],
];
const torsoProf = (u: number) => HB.tr[0] + (HB.tr[1] - HB.tr[0]) * (u * u * (3 - 2 * u));

export type Fig = {
  /** chest light colour, brightness (0..1.5) */
  core: string;
  energy: number;
  /** 0..1 grown crack */
  crack?: number;
  crackColor?: string;
  /** 0..1: greyed out (fallen, spent) */
  spent?: number;
  /** chest light point-light strength multiplier */
  spill?: number;
};

/** the figure, from a solved rig, in world space (root: world point of the figure origin, k: scale) */
export const Porcelain: React.FC<{j: J3; root: V3; k: number; f: Fig; id: string; children?: React.ReactNode}> = ({j, root, k, f, id, children}) => {
  const b = HB;
  const sp = clamp(f.spent ?? 0);
  const col = new THREE.Color('#d9dee8').lerp(new THREE.Color('#7d8598'), sp * 0.7);
  const body = useMemo(() => makeBody('#f3f5fa', false), []);
  const torsoM = useMemo(() => makeBody('#f3f5fa', true), []);
  useEffect(
    () => () => {
      body.dispose();
      torsoM.dispose();
    },
    [body, torsoM],
  );
  body.color.copy(col);
  torsoM.color.copy(col);
  const u = torsoM.userData.u as CoreU;
  u.uCore.value.set(f.core);
  u.uCoreAmt.value = 0.15 + 0.95 * f.energy;
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...j.side), new THREE.Vector3(...j.up), new THREE.Vector3(...j.fwd)));
  const tPos = add(j.shc, mul(j.up, -b.torso * 0.92 + 0.02));
  const chestP = add(add(tPos, mul(j.up, b.torso * 0.52)), mul(j.fwd, 0.16));
  const tl = b.torso - 0.06;
  const cr = clamp(f.crack ?? 0);
  const crackM = glowM(f.crackColor ?? '#ff3a5a', 2.6);
  void id;
  return (
    <group position={root} scale={[k, k, k]}>
      {[0, 1].map((i) => (
        <React.Fragment key={i}>
          <Bone a={j.hip[i]} b={j.kn[i]} r0={b.lr[0]} r1={b.lr[1]} m={body} />
          <Bone a={j.kn[i]} b={j.ft[i]} r0={b.lr[1]} r1={b.lr[2]} m={body} />
          <Bone a={j.sh[i]} b={j.el[i]} r0={b.ar[0]} r1={b.ar[1]} m={body} />
          <Bone a={j.el[i]} b={j.hd[i]} r0={b.ar[1]} r1={b.ar[2]} m={body} />
        </React.Fragment>
      ))}
      <mesh geometry={TORSO} material={torsoM} position={tPos} quaternion={q} scale={[b.tr[2], 1, 1]} castShadow receiveShadow />
      <mesh geometry={TORSO} material={OUTLINE} position={tPos} quaternion={q} scale={[b.tr[2], 1, 1]} />
      {cr > 0 ? (
        <group position={tPos} quaternion={q}>
          {CRACK.flatMap((line, li) => {
            const grow = clamp(cr * 1.7 - li * 0.17) * (line.length - 1);
            const pts = line.map(([a, uu]): V3 => {
              const y = 0.04 + uu * (tl - 0.02);
              const r = torsoProf(y / tl) * 1.012;
              return [Math.sin(a) * r * b.tr[2], y, Math.cos(a) * r];
            });
            return pts.slice(0, -1).map((p, s) => {
              const g = clamp(grow - s);
              if (g <= 0) return null;
              return <Seg key={`${li}-${s}`} a={p} b={mix3(p, pts[s + 1], g)} r={li ? 0.006 : 0.0095} m={crackM} cast={false} />;
            });
          })}
        </group>
      ) : null}
      <mesh geometry={SPH} material={body} position={j.head} scale={[b.headR * b.headS[0], b.headR * b.headS[1], b.headR * b.headS[2]]} castShadow receiveShadow />
      <mesh geometry={SPH} material={OUTLINE} position={j.head} scale={[b.headR * b.headS[0], b.headR * b.headS[1], b.headR * b.headS[2]]} />
      {f.spill !== 0 ? <pointLight position={chestP} color={f.core} intensity={(0.08 + 0.55 * f.energy) * (f.spill ?? 1)} distance={2.6} decay={2} /> : null}
      {children}
    </group>
  );
};
