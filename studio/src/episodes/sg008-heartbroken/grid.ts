/**
 * SG008 timing. Everything is placed on the music grid: beat(0) is the drop (Heartbroken ignites).
 *
 * Music: the track of the SG004 reference «A Hurted Ego Is Unbeatable» (owner's file; `public/sg008/music.m4a`,
 * local only like every reference track). 115.5 BPM: beat 0.51954 s, drop = beat(0) = 12.567 s, eighths from 0.358 s.
 * Bass from the first frame; the energy sinks 10–12.5 s with gated "stutters" on the eighths (gaps at 10.9, 11.2,
 * 11.45, 11.7, 11.95, 12.2, 12.5); the drop; a short dip at 16.5; the track stops dead at 20.0 s.
 * The reference's own accents (its eliminations) fall on beat(−16) 4.25, beat(−10) 7.37, beat(−4) 10.49 — our falls go there.
 * After the music stops: the morning epilogue in near silence (ambience, the phone).
 */
export const BEAT = 0.51954;
export const DROP = 12.567;
export const beat = (k: number) => DROP + k * BEAT;
export const MUSIC_END = 20.0;
export const SECONDS = 24.0;

/** a hit that jumps to 1 at time h and dies away (camera punches, flashes) */
export const hit = (t: number, h: number, decay = 7) => (t < h ? 0 : Math.exp(-(t - h) * decay));
export const hits = (t: number, times: number[], decay = 7) => times.reduce((m, h) => Math.max(m, hit(t, h, decay)), 0);
export const shake = (t: number, a: number) => [Math.sin(t * 61) * a + Math.sin(t * 37) * a * 0.6, Math.cos(t * 53) * a * 0.8] as const;

/** the gated stutters before the drop (music gaps) */
export const STUTTERS = [10.9, 11.2, 11.45, 11.7, 11.95, 12.2, 12.5];

const B = beat;
export const K = {
  crack: B(-23), // 0.62: the message lands, the chest light cracks
  names: B(-22.5),
  up12: B(-20), // 2.18: beep, speed up
  motTrip: B(-17.25), // 3.61: Motivation goes down on the belt; he slams into the plates on beat(−16) = 4.25
  cutTal: B(-15), // 4.77: Talent, scrolling while he runs
  talStep: B(-12.5), // 6.07: onto the side rails; off and walking away by beat(−10) = 7.37
  cutEgo: B(-9.5), // 7.63: Ego and his ring light
  egoPlus: [B(-9), B(-8.5), B(-8)] as number[], // + + + for the camera
  egoTrip: B(-5.5), // 9.71: down on the belt; he hits the floor on beat(−4) = 10.49
  cutHB: B(-3.5), // 10.75: Heartbroken, slow push
  hbLook: B(-2.5), // 11.27: looks up from the phone (the stutters start)
  hush: B(-2.5),
  drop: B(0), // 12.57: throws the phone, the crack ignites
  max: B(0.5), // fist on MAX
  run: B(0.75), // the belt takes off
  err: B(4), // 14.65: the board gives up
  watch: B(4.5), // 14.90: Discipline's watch beeps
  discOff: B(6), // 15.68: steps off, towel
  nod: B(7), // 16.20
  never: B(7.5), // 16.46 (the dip): "Never underestimate a heartbroken man."
  wave: B(8), // 16.72: second wave, the fire doubles
  next: MUSIC_END, // 20.0: the music stops dead: next day
  ping: MUSIC_END + 1.3, // the phone on the floor lights up: "Can we talk?"
  which: MUSIC_END + 2.1, // "Which one are you?"
};
