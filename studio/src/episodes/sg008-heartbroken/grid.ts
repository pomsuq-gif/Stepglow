/**
 * SG008 timing. Everything is placed on the music grid: beat(0) is the drop (Heartbroken ignites).
 *
 * Music: our own track (ElevenLabs Music, take A of four, `public/sg008/music.m4a`), 130.0 BPM. Spectral flux fitted to
 * one grid: beat 0.4614 s, downbeats at −0.0165 + 4k·beat. The take had an 8-bar intro; bars 2–3 are cut out
 * (3.6912 s, crossfade 10 ms) so the drop lands at 11.06 s. After the cut: hits at 0.1 / 3.70 / 7.38, gated build-up
 * 9.3–11.0, drop 11.06, a two-beat break 13.9–14.74, second wave 14.74–17.5, the drums stop at beat(14) = 17.52,
 * then a quiet tail that fades out by ~21.5 s.
 */
export const BEAT = 0.4614;
export const DROP = 11.059;
export const beat = (k: number) => DROP + k * BEAT;
export const SECONDS = 21.65;

/** a hit that jumps to 1 at time h and dies away (camera punches, flashes) */
export const hit = (t: number, h: number, decay = 7) => (t < h ? 0 : Math.exp(-(t - h) * decay));
export const hits = (t: number, times: number[], decay = 7) => times.reduce((m, h) => Math.max(m, hit(t, h, decay)), 0);
export const shake = (t: number, a: number) => [Math.sin(t * 61) * a + Math.sin(t * 37) * a * 0.6, Math.cos(t * 53) * a * 0.8] as const;

const B = beat;
export const K = {
  crack: B(-23), // 0.45: the message lands, the chest light cracks
  names: B(-22.5),
  up12: B(-20), // 1.83 (downbeat): beep, speed up
  motTrip: B(-18.5), // 2.52: Motivation can't keep up and goes down on the belt
  cutTal: B(-16), // 3.68 (hit): Talent, already scrolling while he runs
  talStep: B(-14.75), // feet onto the side rails, then off and away
  cutEgo: B(-13), // 5.06: Ego and his ring light
  egoPlus: [B(-12.5), B(-12), B(-11.5)] as number[], // + + + for the camera
  egoTrip: B(-9.75), // 6.56: down on the belt; he hits the floor on the 7.38 hit
  cutHB: B(-7.5), // 7.60: Heartbroken, slow push
  hbLook: B(-5), // 8.75: looks up from the phone
  hush: B(-1.5), // the gated build-up: heartbeat
  drop: B(0), // 11.06: throws the phone, the crack ignites
  max: B(0.5), // fist on MAX
  run: B(0.75), // the belt takes off
  err: B(6), // 13.83: the break: the board gives up
  wave: B(8), // 14.75: second wave, the fire doubles
  watch: B(8.5), // Discipline's watch beeps
  discOff: B(10.5), // steps off, towel
  nod: B(11.5),
  never: B(9.5), // 15.44: "Never underestimate a heartbroken man."
  next: B(14), // 17.52: the drums stop: next day
  ping: B(17), // 18.9: the phone on the floor lights up: "Can we talk?"
  which: B(19), // 19.83: "Which one are you?"
};
