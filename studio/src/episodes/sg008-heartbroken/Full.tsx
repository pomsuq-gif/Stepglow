import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp, easeOut, back, ss} from '../nc001-work-smart/anim';
import {type Cam, project, Stage, type V3} from '../nc001-work-smart/kit3d';
import {Watermark} from '../../channels/stepglow/Brand';
import {SG} from '../sg002-start-small/look';
import {solve3, W3} from '../sg003-same-bar/rig3';
import {hit, K, MUSIC_END, SECONDS, STUTTERS} from './grid';
import {Gym} from './gym';
import {Setup} from './pbr';
import {castAt, CORE, egoTimes, K3, motHit, NAMES, PHONE_REST, TX, type St} from './plan';
import {cam, shotAt} from './shots';

export const SG008_FPS = 60;
export const SG008_SECONDS = SECONDS;
export const SG008_FRAMES = Math.round(SECONDS * SG008_FPS);

const LOOK = {...SG, bloom: {strength: 0.3, radius: 0.36, threshold: 0.92}, vignette: 0.42};

const headW = (s: St): V3 => {
  const j = solve3(s.rig);
  return W3([j.head[0], j.head[1] + 0.32, j.head[2]], s.root, K3);
};

const shadow = '0 4px 3px rgba(0,0,0,0.55), 0 8px 30px rgba(0,0,0,0.85)';
const cap = (size: number, color = '#ffffff'): React.CSSProperties => ({
  fontFamily: 'Nunito',
  fontWeight: 900,
  fontSize: size,
  color,
  lineHeight: 1.08,
  textAlign: 'center',
  textShadow: shadow,
  WebkitTextStroke: '3px rgba(10,6,14,0.9)',
  paintOrder: 'stroke fill',
  whiteSpace: 'pre',
});

/** pops in with a small overshoot, fades out */
const pop = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / 0.22);
  const o = Math.min(1, (t - a) / 0.08) * (1 - ss(t, b - 0.18, b));
  return {s: t < a ? 0 : back(k, 2.2) * 0.25 + 0.75 + 0.25 * (1 - Math.min(1, k * 1.2)), o: t < a || t > b ? 0 : clamp(o)};
};

const Title: React.FC<{t: number}> = ({t}) => {
  // on screen from the very first frame (the frame the feed shows), out before the first cut
  const o = 1 - ss(t, K.up12 - 0.2, K.up12 - 0.02);
  if (o <= 0) return null;
  const s = 1 + 0.06 * hit(t, K.crack, 8);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 210, transform: `scale(${s})`, opacity: o, transformOrigin: '50% 50%'}}>
      <div style={cap(104)}>WHO RUNS</div>
      <div style={cap(118, '#ff5a9a')}>THE LONGEST?</div>
    </div>
  );
};

/** names over the heads in the opening; then the one each shot is about, with OUT when he is done */
const Names: React.FC<{t: number; c: Cam; st: St[]}> = ({t, c, st}) => {
  const shot = shotAt(t);
  const outAt = [Infinity, Infinity, egoTimes().land, K.talStep + 1.0, motHit()];
  const featured: Record<number, number> = {1: 4, 2: 3, 3: 2, 4: 2, 5: 0};
  const show = (i: number) => (shot === 0 ? t > K.names : featured[shot] === i);
  return (
    <>
      {st.map((s, i) => {
        if (!s.on || !show(i)) return null;
        const [x, y] = project(c, ...headW(s));
        if (x < -80 || x > 1160 || y < 120 || y > 1700) return null;
        const big = shot !== 0;
        const out = t > outAt[i];
        const o = shot === 0 ? ss(t, K.names + i * 0.05, K.names + 0.2 + i * 0.05) : 1;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -100%)', opacity: o, textAlign: 'center', whiteSpace: 'nowrap'}}>
            <div style={{fontFamily: 'Barlow Condensed', fontWeight: 700, fontSize: big ? 52 : 44, letterSpacing: '0.04em', color: CORE[i], textShadow: `0 0 18px ${CORE[i]}88, ${shadow}`}}>{NAMES[i]}</div>
            {out ? <div style={{fontFamily: 'Barlow Condensed', fontWeight: 700, fontSize: big ? 64 : 40, color: '#ff3a3a', textShadow: `0 0 20px #ff000088, ${shadow}`, transform: `scale(${1 + 0.4 * hit(t, outAt[i], 9)}) rotate(-6deg)`}}>OUT</div> : null}
          </div>
        );
      })}
    </>
  );
};

/** the message on his phone, as a chat bubble next to it */
const Bubble: React.FC<{t: number; c: Cam; st: St[]}> = ({t, c, st}) => {
  const vis = (t > K.crack - 0.25 && t < K.up12) || (t > K.cutHB && t < K.drop);
  if (!vis || !st[0].phone) return null;
  const p = W3(st[0].phone.p, st[0].root, K3);
  const [x, y] = project(c, p[0], p[1] + 0.12, p[2]);
  const a = t < K.up12 ? K.crack - 0.25 : K.cutHB;
  const k = easeOut(clamp((t - a) / 0.25));
  const big = t > K.cutHB;
  // small bubble: right of the phone, or left of it when that would run off the frame
  const leftSide = x + 30 + 300 > 1050;
  const bx = big ? 540 : leftSide ? Math.max(40, x - 30) : x + 30;
  return (
    <div style={{position: 'absolute', left: bx, top: big ? 1180 : y - 40, transform: `translate(${big ? '-50%' : leftSide ? '-100%' : '0'}, -100%) scale(${0.6 + 0.4 * back(k, 2)})`, transformOrigin: leftSide ? '100% 100%' : '0 100%', opacity: k}}>
      <div style={{background: '#3b3f4b', color: '#fff', fontFamily: 'Inter', fontWeight: 600, fontSize: big ? 56 : 44, padding: big ? '22px 38px' : '16px 28px', borderRadius: 40, boxShadow: '0 10px 40px rgba(0,0,0,0.6)'}}>It&apos;s over.</div>
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: big ? 24 : 20, color: 'rgba(255,255,255,0.6)', marginTop: 8, textAlign: 'right'}}>Read 11:47 PM</div>
    </div>
  );
};

/** the morning notification over the phone on the floor */
const Ping: React.FC<{t: number; c: Cam}> = ({t, c}) => {
  if (t < K.ping) return null;
  const [x, y] = project(c, TX(0) + PHONE_REST[0], 0.03, PHONE_REST[2]);
  const k = easeOut(clamp((t - K.ping) / 0.3));
  return (
    <div style={{position: 'absolute', left: 540, top: Math.min(1250, y - 160), transform: `translate(-50%, -100%) translateY(${(1 - k) * -40}px)`, opacity: k, width: 820}}>
      <div style={{background: 'rgba(245,245,250,0.94)', borderRadius: 36, padding: '26px 34px', boxShadow: '0 16px 60px rgba(0,0,0,0.5)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 26, color: '#6a6e78'}}>MESSAGES · now</div>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 48, color: '#101218', marginTop: 6}}>Can we talk?</div>
      </div>
      {void x}
    </div>
  );
};

const Caption: React.FC<{t: number}> = ({t}) => {
  const items: [number, number, React.ReactNode, number][] = [
    [K.never, K.next, <>
      <div style={cap(84)}>Never underestimate</div>
      <div style={cap(96, '#ff5a9a')}>a heartbroken man.</div>
    </>, 230],
    [K.next + 0.1, K.next + 1.5, <div style={cap(96)}>Next day.</div>, 300],
    [K.which, SECONDS + 1, <div style={cap(92)}>Which one are you?</div>, 300],
  ];
  return (
    <>
      {items.map(([a, b, node, top], i) => {
        const {s, o} = pop(t, a, b);
        if (o <= 0) return null;
        return (
          <div key={i} style={{position: 'absolute', left: 0, right: 0, top, transform: `scale(${s})`, opacity: o}}>
            {node}
          </div>
        );
      })}
    </>
  );
};

/** radial speed lines (the drop) */
const Speed: React.FC<{t: number; at: number; life?: number}> = ({t, at, life = 0.5}) => {
  const k = (t - at) / life;
  if (k < 0 || k > 1) return null;
  const o = Math.sin(Math.PI * Math.min(1, k * 1.6)) * (1 - k) * 0.8;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: clamp(o), mixBlendMode: 'screen'}}>
      {Array.from({length: 60}, (_, i) => {
        const a = (i / 60) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.05;
        const r0 = 420 + 240 * Math.abs(Math.sin(i * 78.233)) - 180 * k;
        const w = 3 + 6 * Math.abs(Math.sin(i * 3.3));
        return <line key={i} x1={540 + Math.cos(a) * r0} y1={900 + Math.sin(a) * r0} x2={540 + Math.cos(a) * 1500} y2={900 + Math.sin(a) * 1500} stroke={i % 3 ? '#ffffff' : '#ff4a8a'} strokeWidth={w} strokeLinecap="round" />;
      })}
    </svg>
  );
};

export const SG008Full: React.FC<{withAudio?: boolean; camOverride?: Partial<Cam> & {exposure?: number}}> = ({withAudio = true, camOverride}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const c = {...cam(t), ...(camOverride ?? {})};
  const st = castAt(t);
  const morning = t >= K.next;
  // flashes: the crack (pink), the drop (white-pink), the second wave; a heartbeat pulse in the stutters
  const flash = 0.35 * hit(t, K.crack, 10) + 0.5 * hit(t, K.drop, 11) + 0.22 * hit(t, K.wave, 12) + 0.3 * hit(t, K.next, 14);
  const beatPulse = t > K.hbLook && t < K.drop ? STUTTERS.reduce((m, s) => Math.max(m, hit(t, s, 14)), 0) : 0;
  const red = t > K.drop && t < K.next ? 0.18 + 0.08 * Math.sin(t * 9) : 0.25 * beatPulse;
  return (
    <AbsoluteFill style={{background: '#04050a'}}>
      <AbsoluteFill style={{filter: 'contrast(1.08) saturate(1.12)'}}>
        <Stage look={LOOK} cam={c}>
          <Setup exposure={(morning ? 1.0 : 0.9) * (camOverride?.exposure ?? 1)} envAmt={morning ? 0.4 : 0.18} />
          <Gym t={t} st={st} />
        </Stage>
      </AbsoluteFill>
      {/* grade: cool edges, warm centre, a soft top-down falloff */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 90% 75% at 50% 52%, rgba(10,20,50,0) 50%, rgba(6,10,30,0.6) 100%)', mixBlendMode: 'multiply'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 72%, rgba(0,0,0,0.4) 100%)'}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 62% at 50% 50%, rgba(255,30,80,0) 45%, rgba(255,30,80,1) 100%)', opacity: red, mixBlendMode: 'screen'}} />
      <Speed t={t} at={K.drop} />
      <Speed t={t} at={K.wave} life={0.4} />
      <Names t={t} c={c} st={st} />
      <Bubble t={t} c={c} st={st} />
      <Ping t={t} c={c} />
      <Title t={t} />
      <Caption t={t} />
      <AbsoluteFill style={{background: t < K.drop + 0.5 && t > K.drop - 0.05 ? '#ffd8e8' : '#f2f6ff', opacity: clamp(flash)}} />
      <Watermark />
      {withAudio ? <Audio src={staticFile('sg008/music.m4a')} endAt={Math.round(MUSIC_END * fps)} /> : null}
    </AbsoluteFill>
  );
};
