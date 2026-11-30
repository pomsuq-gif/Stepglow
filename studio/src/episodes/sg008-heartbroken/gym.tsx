import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {clamp, rnd, ss} from '../nc001-work-smart/anim';
import type {V3} from '../nc001-work-smart/kit3d';
import {add, HB, mul, solve3} from '../sg003-same-bar/rig3';
import {BeltSparks, BodyFire, Dust, Smoke} from './fx';
import {K} from './grid';
import {Bx, glowM, P, Porcelain, Seg, Spark, Sph, std} from './pbr';
import {CORE, DECK, DISC_SPOT, K3, PHONE_REST, TX, type St} from './plan';

/* ───────────── canvas textures ───────────── */

const texCache = new Map<string, THREE.CanvasTexture>();
const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) => {
  let t = texCache.get(key);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!, w, h);
    t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
  }
  return t;
};
const R = (i: number) => rnd(i * 1.37 + 0.11);

/** the night city behind the glass (or the same city at dawn) */
const cityDraw = (dawn: boolean) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  if (dawn) {
    sky.addColorStop(0, '#6f98d0');
    sky.addColorStop(0.4, '#a9c6ea');
    sky.addColorStop(0.62, '#ffd6ae');
    sky.addColorStop(1, '#ffe8c8');
  } else {
    sky.addColorStop(0, '#03050d');
    sky.addColorStop(0.5, '#0b1230');
    sky.addColorStop(0.75, '#26204a');
    sky.addColorStop(1, '#4a2a50');
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (!dawn) {
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + 0.6 * R(i)})`;
      g.fillRect(R(i + 1) * w, R(i + 2) * h * 0.5, 1.5, 1.5);
    }
    // the moon
    const mx = w * 0.72;
    const my = h * 0.2;
    const mg = g.createRadialGradient(mx, my, 0, mx, my, 140);
    mg.addColorStop(0, 'rgba(220,230,255,0.5)');
    mg.addColorStop(1, 'rgba(220,230,255,0)');
    g.fillStyle = mg;
    g.fillRect(mx - 140, my - 140, 280, 280);
    g.fillStyle = '#eef2ff';
    g.beginPath();
    g.arc(mx, my, 34, 0, Math.PI * 2);
    g.fill();
  }
  // three layers of towers, far → near
  const layers = dawn
    ? [
        {c: '#6a7ea8', base: 0.62, hmax: 0.22, win: 0.05, wc: '#ffe2b0'},
        {c: '#3a4a70', base: 0.7, hmax: 0.36, win: 0.06, wc: '#ffd890'},
        {c: '#1a2440', base: 0.8, hmax: 0.52, win: 0.08, wc: '#ffcf80'},
      ]
    : [
        {c: '#141a34', base: 0.62, hmax: 0.22, win: 0.25, wc: '#9ab0ff'},
        {c: '#0c1024', base: 0.7, hmax: 0.36, win: 0.3, wc: '#ffd9a0'},
        {c: '#05070f', base: 0.8, hmax: 0.52, win: 0.35, wc: '#ffe8b8'},
      ];
  layers.forEach((L, li) => {
    let x = -20;
    let k = li * 100;
    while (x < w) {
      const bw = 40 + R(k) * 120;
      const bh = h * (0.1 + L.hmax * R(k + 1));
      const top = h * L.base - bh;
      g.fillStyle = L.c;
      g.fillRect(x, top, bw, h - top);
      // windows
      const cols = Math.floor(bw / 12);
      const rows = Math.floor((h - top) / 16);
      for (let r = 1; r < rows; r++)
        for (let c = 1; c < cols; c++) {
          if (R(k * 7 + r * 13 + c) < L.win) {
            g.fillStyle = L.wc;
            g.globalAlpha = 0.35 + 0.6 * R(k + r + c * 3);
            g.fillRect(x + c * 12 - 3, top + r * 16, 5, 7);
            g.globalAlpha = 1;
          }
        }
      // red beacons on the tall ones
      if (!dawn && bh > h * 0.4 && R(k + 9) > 0.4) {
        g.fillStyle = '#ff3030';
        g.fillRect(x + bw / 2 - 2, top - 6, 4, 4);
      }
      x += bw + R(k + 3) * 10;
      k++;
    }
  });
  // street glow at the bottom
  const sg = g.createLinearGradient(0, h * 0.85, 0, h);
  sg.addColorStop(0, 'rgba(255,170,90,0)');
  sg.addColorStop(1, dawn ? 'rgba(255,200,150,0.25)' : 'rgba(255,150,80,0.35)');
  g.fillStyle = sg;
  g.fillRect(0, h * 0.85, w, h * 0.15);
};

const rubberDraw = (g: CanvasRenderingContext2D, s: number) => {
  g.fillStyle = '#1b1d22';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = ['#2a2d34', '#24272d', '#121316', '#30343c', '#3a3f4a'][Math.floor(R(i) * 5)];
    g.fillRect(R(i + 1) * s, R(i + 2) * s, 1 + R(i + 3) * 2.5, 1 + R(i + 4) * 2);
  }
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(0, 0, s, 3);
  g.fillRect(0, 0, 3, s);
};

/** the belt: dark rubber with fine ribs and two pale marker stripes so the motion reads */
const beltDraw = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = '#16171b';
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) {
    g.fillStyle = y % 12 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.35)';
    g.fillRect(0, y, w, 2);
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = `rgba(255,255,255,${0.03 * R(i)})`;
    g.fillRect(R(i + 1) * w, R(i + 2) * h, 2, 2);
  }
  for (const y of [0.12, 0.62]) {
    g.fillStyle = 'rgba(220,226,240,0.55)';
    g.fillRect(0, y * h, w, h * 0.018);
  }
};

const displayTex = (text: string, color: string) =>
  canvasTex(`disp|${text}|${color}`, 512, 160, (g, w, h) => {
    g.fillStyle = '#05070b';
    g.fillRect(0, 0, w, h);
    g.font = `700 ${text.length > 4 ? 104 : 118}px "Barlow Condensed", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = color;
    g.shadowBlur = 24;
    g.fillStyle = color;
    g.fillText(text, w * 0.44, h * 0.54);
    g.shadowBlur = 0;
    g.font = '600 34px "Barlow Condensed", sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.55)';
    if (text && text !== 'MAX' && text !== 'ERR') g.fillText('km/h', w * 0.86, h * 0.66);
  });

const phoneScreen = (kind: 'msg' | 'ping' | 'feed' | 'rec') =>
  canvasTex(`phone|${kind}`, 160, 320, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, kind === 'feed' ? '#3a2a6a' : '#1a2238');
    bg.addColorStop(1, kind === 'feed' ? '#c84a7a' : '#0a0e18');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (kind === 'msg') {
      g.fillStyle = '#3a3f4c';
      g.beginPath();
      g.roundRect(14, 120, 120, 44, 18);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = '600 22px Inter, sans-serif';
      g.fillText("It's over.", 24, 149);
    } else if (kind === 'ping') {
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.roundRect(10, 60, 140, 70, 14);
      g.fill();
      g.fillStyle = '#111';
      g.font = '700 17px Inter, sans-serif';
      g.fillText('Can we talk?', 20, 100);
      g.font = '600 52px Inter, sans-serif';
      g.fillStyle = '#ffffff';
      g.fillText('7:02', 32, 40);
    } else if (kind === 'feed') {
      for (let i = 0; i < 5; i++) {
        g.fillStyle = `rgba(255,255,255,${0.15 + 0.1 * (i % 2)})`;
        g.fillRect(12, 16 + i * 60, w - 24, 48);
      }
    } else {
      g.fillStyle = '#ff2a2a';
      g.beginPath();
      g.arc(w / 2, 40, 14, 0, Math.PI * 2);
      g.fill();
    }
  });

/* ───────────── the treadmill ───────────── */

const BELT_L = 1.62;
const BELT_W = 0.56;

const Treadmill: React.FC<{x: number; belt: number; board: string; color: string; hot: number; burnt?: number}> = ({x, belt, board, color, hot, burnt = 0}) => {
  const frame = std('#22252c', 0.45, 0.3);
  const alu = std('#9ca3b0', 0.32, 0.85);
  const dark = std('#0e1014', 0.35, 0.2);
  const beltTex = useMemo(() => {
    const t = canvasTex('belt', 256, 512, beltDraw).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }, []);
  const beltM = useMemo(() => new THREE.MeshStandardMaterial({map: beltTex, roughness: 0.8, metalness: 0}), [beltTex]);
  useEffect(() => () => beltM.dispose(), [beltM]);
  beltTex.offset.set(0, -belt / BELT_L);
  beltM.color.set(burnt > 0 ? '#5a4a44' : '#ffffff');
  const dispCol = hot > 0.5 ? '#ff3a4a' : color;
  const disp = useMemo(() => new THREE.MeshBasicMaterial({toneMapped: false}), []);
  useEffect(() => () => disp.dispose(), [disp]);
  const dm = displayTex(board, dispCol);
  if (disp.map !== dm) {
    const first = !disp.map;
    disp.map = dm;
    if (first) disp.needsUpdate = true;
  }
  disp.color.setScalar(1.6 + 0.6 * hot);
  const ry = -0.5; // console tilt (front face looks up and forward)
  return (
    <group position={[x, 0, 0]}>
      {/* base and deck */}
      <Bx p={[0, 0.09, 0]} s={[0.84, 0.15, 1.86]} m={frame} />
      <mesh position={[0, DECK + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} material={beltM} receiveShadow>
        <planeGeometry args={[BELT_W, BELT_L]} />
      </mesh>
      {[-1, 1].map((s) => (
        <Bx key={s} p={[s * 0.335, DECK + 0.012, 0]} s={[0.11, 0.03, BELT_L + 0.04]} m={alu} />
      ))}
      {/* rear roller cap and motor hood */}
      <mesh position={[0, 0.13, -0.88]} rotation={[0, 0, Math.PI / 2]} material={dark} castShadow receiveShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.82, 24]} />
      </mesh>
      <Bx p={[0, 0.21, 0.95]} s={[0.84, 0.2, 0.3]} m={frame} />
      {/* uprights, handrails */}
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          <Seg a={[s * 0.38, 0.28, 0.98]} b={[s * 0.35, 1.0, 0.7]} r={0.03} m={frame} />
          <Seg a={[s * 0.36, 0.97, 0.68]} b={[s * 0.38, 0.94, 0.24]} r={0.019} m={alu} />
          <Seg a={[s * 0.38, 0.94, 0.24]} b={[s * 0.38, 0.84, 0.18]} r={0.019} m={alu} />
        </React.Fragment>
      ))}
      {/* console with the speed board facing the room */}
      <group position={[0, 1.07, 0.66]} rotation={[ry, 0, 0]}>
        <Bx p={[0, 0, 0]} s={[0.72, 0.26, 0.08]} m={dark} />
        <mesh position={[0, 0.0, 0.0405]} material={disp}>
          <planeGeometry args={[0.52, 0.17]} />
        </mesh>
        <mesh position={[0, -0.118, 0.0405]} material={glowM(dispCol, 1.6)}>
          <planeGeometry args={[0.64, 0.012]} />
        </mesh>
        {/* buttons on the top edge, toward the runner: + and the big MAX */}
        <mesh position={[0.2, 0.132, -0.01]} material={std('#e8ecf4', 0.4)}>
          <cylinderGeometry args={[0.025, 0.025, 0.015, 16]} />
        </mesh>
        <mesh position={[0.06, 0.135, -0.01]} material={glowM('#ff2a3a', hot > 0 ? 2.2 : 1.1)}>
          <cylinderGeometry args={[0.04, 0.04, 0.02, 20]} />
        </mesh>
      </group>
    </group>
  );
};

/* ───────────── room ───────────── */

const WALL_Z = -4.6;

const Room: React.FC<{morning: number}> = ({morning}) => {
  const floor = P('floor', () => {
    const t = canvasTex('rubber', 1024, 1024, (g, s) => rubberDraw(g, s)).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 10);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({map: t, roughness: 0.55, metalness: 0.05});
  });
  const night = P('cityN', () => new THREE.MeshBasicMaterial({map: canvasTex('cityN', 2048, 1024, cityDraw(false)), toneMapped: false, fog: false}));
  const dawn = P('cityD', () => new THREE.MeshBasicMaterial({map: canvasTex('cityD', 2048, 1024, cityDraw(true)), toneMapped: false, transparent: true, fog: false}));
  (dawn as THREE.MeshBasicMaterial).opacity = morning;
  (night as THREE.MeshBasicMaterial).color.setScalar(1 - morning);
  const wall = std('#0f1116', 0.8);
  const mull = std('#15181e', 0.4, 0.6);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2, 0, -1]} material={floor} receiveShadow>
        <planeGeometry args={[30, 18]} />
      </mesh>
      {/* the city through the glass, far behind for parallax */}
      <mesh position={[-2, 0.9, -16]} material={night}>
        <planeGeometry args={[40, 20]} />
      </mesh>
      <mesh position={[-2, 0.9, -15.9]} material={dawn} visible={morning > 0.01}>
        <planeGeometry args={[40, 20]} />
      </mesh>
      {/* window wall: sill, head, mullions */}
      <Bx p={[-2, 0.15, WALL_Z]} s={[30, 0.3, 0.3]} m={wall} />
      <Bx p={[-2, 4.0, WALL_Z]} s={[30, 0.6, 0.3]} m={wall} />
      {Array.from({length: 13}, (_, i) => (
        <Bx key={i} p={[-14 + i * 2.2, 2.1, WALL_Z]} s={[0.08, 3.6, 0.12]} m={mull} cast={false} />
      ))}
      <Bx p={[-2, 1.15, WALL_Z + 0.02]} s={[30, 0.05, 0.08]} m={mull} cast={false} />
      {/* ceiling and its strip lights */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-2, 4.2, -1]} material={wall}>
        <planeGeometry args={[30, 18]} />
      </mesh>
      {[-2.4, 0.4, 3.0].map((z, i) => (
        <mesh key={i} position={[-2, 4.15, z]} material={glowM(morning > 0.5 ? '#c8d4e8' : '#dfe8ff', 1.2)}>
          <boxGeometry args={[14, 0.03, 0.12]} />
        </mesh>
      ))}
      {/* side wall on the far left with a mirror strip */}
      <mesh position={[-9.5, 2, -1]} rotation={[0, Math.PI / 2, 0]} material={wall}>
        <planeGeometry args={[18, 4.4]} />
      </mesh>
      {/* gym clutter in the dark on the right: a rack and a bench */}
      <group position={[2.6, 0, -2.6]}>
        <Bx p={[0, 0.5, 0]} s={[1.4, 0.06, 0.4]} m={std('#2a2d34', 0.5, 0.5)} />
        <Bx p={[0, 0.9, 0]} s={[1.4, 0.06, 0.4]} m={std('#2a2d34', 0.5, 0.5)} />
        {Array.from({length: 6}, (_, i) => (
          <React.Fragment key={i}>
            <mesh position={[-0.55 + i * 0.22, 0.6, 0]} rotation={[0, 0, Math.PI / 2]} material={std('#0c0d10', 0.4, 0.6)} castShadow>
              <cylinderGeometry args={[0.07, 0.07, 0.3, 16]} />
            </mesh>
            <mesh position={[-0.55 + i * 0.22, 1.0, 0]} rotation={[0, 0, Math.PI / 2]} material={std('#0c0d10', 0.4, 0.6)} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 0.28, 16]} />
            </mesh>
          </React.Fragment>
        ))}
        {[-0.68, 0.68].map((x) => (
          <Bx key={x} p={[x, 0.55, 0]} s={[0.05, 1.1, 0.45]} m={std('#2a2d34', 0.5, 0.5)} />
        ))}
      </group>
    </>
  );
};

/* ───────────── Ego's ring light ───────────── */

const RingLight: React.FC<{t: number; knocked: number}> = ({t, knocked}) => {
  const p: V3 = [TX(2) + 0.12, 0, 1.75];
  const leg = std('#1a1c20', 0.4, 0.6);
  const tip = 0.0 * knocked;
  void t;
  return (
    <group position={p} rotation={[tip, 0, 0]}>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2;
        return <Seg key={i} a={[0, 0.9, 0]} b={[Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32]} r={0.012} m={leg} />;
      })}
      <Seg a={[0, 0.85, 0]} b={[0, 1.62, 0]} r={0.014} m={leg} />
      <mesh position={[0, 1.62, 0]} material={glowM('#fff6ee', 2.4)}>
        <torusGeometry args={[0.24, 0.026, 12, 48]} />
      </mesh>
      {/* the phone in the middle, recording */}
      <mesh position={[0, 1.62, 0.0]} material={std('#0a0b0e', 0.3, 0.4)}>
        <boxGeometry args={[0.075, 0.15, 0.012]} />
      </mesh>
      <mesh position={[0, 1.67, 0.007]} material={glowM('#ff2020', Math.sin(t * 6) > 0 ? 3 : 0.4)}>
        <circleGeometry args={[0.008, 12]} />
      </mesh>
      <pointLight position={[0, 1.62, -0.15]} color="#fff4ea" intensity={0.9} distance={3.0} decay={2} />
    </group>
  );
};

/* ───────────── props ───────────── */

const Phone: React.FC<{p: V3; rot?: V3; kind: 'msg' | 'ping' | 'feed'; lit: number; cracked?: boolean}> = ({p, rot = [-0.9, 0, 0], kind, lit, cracked}) => {
  const scr = useMemo(() => new THREE.MeshBasicMaterial({toneMapped: false}), []);
  useEffect(() => () => scr.dispose(), [scr]);
  const sm = phoneScreen(kind);
  if (scr.map !== sm) {
    const first = !scr.map;
    scr.map = sm;
    if (first) scr.needsUpdate = true;
  }
  scr.color.setScalar(0.15 + 1.6 * lit);
  return (
    <group position={p} rotation={rot}>
      <mesh material={std('#0b0c10', 0.3, 0.5)} castShadow>
        <boxGeometry args={[0.078, 0.158, 0.011]} />
      </mesh>
      <mesh position={[0, 0, 0.0058]} material={scr}>
        <planeGeometry args={[0.07, 0.148]} />
      </mesh>
      {cracked ? (
        <>
          <Seg a={[-0.03, 0.06, 0.0062]} b={[0.02, -0.01, 0.0062]} r={0.0012} m={glowM('#ffffff', 1.2)} cast={false} />
          <Seg a={[0.02, -0.01, 0.0062]} b={[-0.01, -0.07, 0.0062]} r={0.0012} m={glowM('#ffffff', 1.2)} cast={false} />
          <Seg a={[0.02, -0.01, 0.0062]} b={[0.034, 0.03, 0.0062]} r={0.001} m={glowM('#ffffff', 1.2)} cast={false} />
        </>
      ) : null}
    </group>
  );
};

const Crown: React.FC<{p: V3; spin: number}> = ({p, spin}) => {
  const gold = std('#ffc83a', 0.25, 1, {emissive: '#3a2600'});
  const R0 = HB.headR * 0.62 * K3;
  return (
    <group position={p} rotation={[spin * 0.6, spin, spin * 0.3]}>
      {Array.from({length: 5}, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        const b = ((i + 1) / 5) * Math.PI * 2;
        const pa: V3 = [Math.cos(a) * R0, 0, Math.sin(a) * R0];
        const pb: V3 = [Math.cos(b) * R0, 0, Math.sin(b) * R0];
        return (
          <React.Fragment key={i}>
            <Seg a={pa} b={pb} r={0.022} m={gold} />
            <Seg a={pa} b={add(pa, [0, 0.11, 0])} r={0.016} m={gold} />
            <Sph p={add(pa, [0, 0.12, 0])} r={0.017} m={gold} />
          </React.Fragment>
        );
      })}
    </group>
  );
};

/* ───────────── the whole set ───────────── */

/** ceiling key lights: one over each treadmill; the near three cast shadows */
const Lights: React.FC<{morning: number; t: number}> = ({morning, t}) => {
  const tgts = useMemo(() => Array.from({length: 6}, () => new THREE.Object3D()), []);
  const night = 1 - morning;
  void t;
  return (
    <>
      {/* three keys over the near treadmills (Heartbroken's casts the shadow), one wide key over the far two */}
      {[0, 1, 2, 3].map((i) => {
        const tg = tgts[i];
        const x = i < 3 ? TX(i) : (TX(3) + TX(4)) / 2;
        tg.position.set(x, 0.9, 0.1);
        tg.updateMatrixWorld();
        return (
          <React.Fragment key={i}>
            <primitive object={tg} />
            <spotLight position={[x + 0.4, 4.0, 1.9]} target={tg} color="#ffe9d6" intensity={night * 2.6 + morning * 1.2} angle={i < 3 ? 0.42 : 0.62} penumbra={0.75} decay={0} castShadow={i === 0} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0004} shadow-radius={5} />
          </React.Fragment>
        );
      })}
      {/* moonlight / morning sun from the windows: a rim on everyone, long shadows toward the camera */}
      {(() => {
        tgts[5].position.set(-2, 0, 0.5);
        tgts[5].updateMatrixWorld();
        return <primitive object={tgts[5]} />;
      })()}
      <directionalLight position={[-4, 6.5, -11]} target={tgts[5]} color={morning > 0.5 ? '#ffd2a8' : '#8fb0ff'} intensity={night * 1.3 + morning * 2.4} castShadow shadow-mapSize-width={1536} shadow-mapSize-height={1536} shadow-camera-left={-8} shadow-camera-right={6} shadow-camera-top={5} shadow-camera-bottom={-3} shadow-bias={-0.0005} />
      <hemisphereLight args={[morning > 0.5 ? '#9ab4e0' : '#3a4a70', '#0a0a0e', 0.35 + 0.6 * morning]} />
    </>
  );
};

export const Gym: React.FC<{t: number; st: St[]}> = ({t, st}) => {
  const morning = t >= K.next ? 1 : 0;
  return (
    <>
      <color attach="background" args={['#04050a']} />
      <fog attach="fog" args={[morning ? '#2a3448' : '#06080f', 9, 30]} />
      <Room morning={morning} />
      <Lights morning={morning} t={t} />
      {st.map((s, i) => (
        <Treadmill key={i} x={TX(i)} belt={s.belt} board={i === 0 && morning ? '' : s.board} color={i === 0 && morning ? '#333333' : CORE[i]} hot={i === 0 && morning ? 0 : s.boardHot} burnt={i === 0 && morning ? 1 : 0} />
      ))}
      {morning ? null : <RingLight t={t} knocked={0} />}
      {st.map((s, i) => {
        if (!s.on) return null;
        const j = solve3(s.rig);
        const root = s.root;
        return (
          <React.Fragment key={i}>
            <Porcelain j={j} root={root} k={K3} f={{core: s.core, energy: s.energy, crack: s.crack, spent: s.spent, crackColor: '#ff3a5a', spill: i < 3 ? 1 : 0}} id={`f${i}`} />
            {s.fire > 0 ? <BodyFire t={t} j={j} root={root} k={K3} amt={s.fire} lean={i === 0 && t > K.run ? 1 : 0} /> : null}
            {s.phone ? <Phone p={add(root, mul(s.phone.p, K3))} rot={s.phone.q?.[0] ?? [-1.0, 0, 0]} kind={i === 0 ? 'msg' : 'feed'} lit={s.phone.lit} /> : null}
            {s.crown ? <Crown p={add(root, mul(s.crown, K3))} spin={t > K.egoTrip ? (t - K.egoTrip) * 9 : 0} /> : null}
            {s.towel ? <Towel j={j} root={root} /> : null}
          </React.Fragment>
        );
      })}
      {/* Discipline's towel on the rail until he takes it */}
      {t < K.discOff + 0.45 || morning ? <TowelRail /> : null}
      {/* Heartbroken's treadmill: sparks off the back while he burns, smoke after */}
      <BeltSparks t={t} p={[TX(0), DECK + 0.05, -0.85]} amt={t > K.run + 0.5 && t < K.next ? 0.6 + 0.6 * ss(t, K.wave, K.wave + 0.3) : 0} />
      <Smoke t={t} p={[TX(0), 0.4, 0.95]} amt={t > K.err && t < K.next ? 0.8 : morning ? 0.35 : 0} />
      {/* the drop: a shock ring across the floor from Heartbroken's treadmill (and a smaller one on the second wave) */}
      <ShockRing t={t} at={K.drop} p={[TX(0), 0.012, 0]} r={4.5} />
      <ShockRing t={t} at={K.wave} p={[TX(0), 0.012, 0]} r={3} />
      {/* landings */}
      <Dust t={t} at={K.motTrip + 0.85} p={[TX(4), 0, -1.6]} />
      <Dust t={t} at={K.egoTrip + 0.85} p={[TX(2), 0, -1.7]} />
      {/* the thrown phone: on the floor, then the morning ping */}
      {t >= K.drop + 0.6 ? <Phone p={[TX(0) + PHONE_REST[0], PHONE_REST[1], PHONE_REST[2]]} rot={[-Math.PI / 2, 0, 0.6]} kind={morning ? 'ping' : 'msg'} lit={morning ? ss(t, K.ping, K.ping + 0.15) : 0.08} cracked /> : null}
      {morning && t >= K.ping ? <Spark p={[TX(0) + PHONE_REST[0], 0.05, PHONE_REST[2]]} w={0.6} color="#b8ccff" a={0.5 * ss(t, K.ping, K.ping + 0.2)} /> : null}
      {/* dust in the light */}
      {Array.from({length: 24}, (_, i) => {
        const y = 0.4 + ((R(i + 2) + t * 0.025) % 1) * 3.2;
        return <Spark key={`d${i}`} p={[0.6 - R(i + 3) * 6.5, y, -1.5 + R(i + 4) * 3]} w={0.012} color="#fff2e0" a={0.5} />;
      })}
      {void DISC_SPOT}
    </>
  );
};

const ringMat = new THREE.MeshBasicMaterial({color: new THREE.Color('#ff3a7a').multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
const ShockRing: React.FC<{t: number; at: number; p: V3; r: number}> = ({t, at, p, r}) => {
  const k = (t - at) / 0.7;
  if (k < 0 || k > 1) return null;
  const e = 1 - Math.pow(1 - k, 3);
  ringMat.opacity = (1 - k) * 0.9;
  return (
    <mesh position={p} rotation={[-Math.PI / 2, 0, 0]} scale={[0.3 + r * e, 0.3 + r * e, 1]} material={ringMat} renderOrder={6}>
      <ringGeometry args={[0.9, 1, 64]} />
    </mesh>
  );
};

const towelM = () => std('#e8eef8', 0.9);
const TowelRail: React.FC = () => (
  <group position={[TX(1) + 0.38, 0.94, 0.36]}>
    <Bx p={[0, -0.12, 0]} s={[0.035, 0.26, 0.2]} m={towelM()} />
  </group>
);
const Towel: React.FC<{j: ReturnType<typeof solve3>; root: V3}> = ({j, root}) => {
  const sh = add(root, mul(j.sh[1], K3));
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...j.side), new THREE.Vector3(...j.up), new THREE.Vector3(...j.fwd)));
  return (
    <group position={sh} quaternion={q}>
      <Bx p={[0, 0.04, 0.05]} s={[0.1, 0.03, 0.18]} m={towelM()} />
      <Bx p={[0, -0.12, 0.13]} s={[0.1, 0.32, 0.025]} m={towelM()} />
      <Bx p={[0, -0.1, -0.08]} s={[0.1, 0.28, 0.025]} m={towelM()} />
    </group>
  );
};
void clamp;
