#!/usr/bin/env python3
"""SG008 sound: the music plus every sound effect at its event, mastered to -10 LUFS / -1 dBTP.

Usage: python3 tools/sg008_mix.py <sfx_dir> <music.m4a> <out.wav>
Event times come from studio/src/episodes/sg008-heartbroken/grid.ts (beat 0.51954 s, drop 12.567 s).
"""
import subprocess
import sys

sfx, music, out = sys.argv[1:4]
BEAT, DROP, END = 0.51954, 12.567, 20.0
B = lambda k: DROP + k * BEAT
SECONDS = 24.0

# fall moments from the plan (scripts/sg008-times.ts): Motivation off the roller / into the plates / down; Ego off / down
MOT_TRIP, MOT_OFF, MOT_HIT, MOT_LAND = B(-17.25), 4.077, 4.192, 4.42
EGO_TRIP, EGO_OFF, EGO_LAND = B(-5.5), 10.199, 10.606
WAVE = B(8)
CON_LAND = WAVE + 0.98

# (file, start s, gain dB, length s or None, fade-out s)
EV = [
    ('hum', 0.0, -21, END, 0.3),  # treadmills under everything until the music stops
    ('buzz', 0.12, -8, None, 0),
    ('crack', B(-23), -3, None, 0),
    ('beep', B(-20), -9, None, 0),
    ('whoosh', MOT_TRIP, -11, None, 0),
    ('trip', MOT_TRIP + 0.05, -5, None, 0),
    ('whoosh', MOT_OFF - 0.05, -9, None, 0),
    ('plates', MOT_HIT - 0.02, -1, None, 0),
    ('floor', MOT_LAND - 0.02, -5, None, 0),
    ('beep', B(-9), -11, None, 0),
    ('beep', B(-8.5), -11, None, 0),
    ('beep', B(-8), -10, None, 0),
    ('shutter', B(-8) + 0.32, -9, None, 0),
    ('whoosh', EGO_TRIP, -11, None, 0),
    ('trip', EGO_TRIP + 0.05, -5, None, 0),
    ('whoosh', EGO_OFF - 0.05, -8, None, 0),
    ('crown', EGO_TRIP + 0.6, -8, None, 0),
    ('floor', EGO_LAND - 0.02, -2, None, 0),
    ('heart', B(-2.5), -2, None, 0),
    ('heart', B(-1.2), 0, None, 0),
    ('fireburst', B(0), -1, None, 0),
    ('slam', B(0.5), -6, None, 0),
    ('motor', B(0.75), -10, None, 0.4),
    ('smash', B(0) + 0.56, -6, None, 0),
    ('fireloop', B(0.6), -13, END - B(0.6), 0.25),
    ('sparks', B(1.6), -17, END - B(1.6), 0.25),
    ('error', B(4), -8, None, 0),
    ('watch', B(4.5), -7, None, 0),
    ('blast', WAVE - 0.01, 0, None, 0),
    ('clatter', CON_LAND - 0.02, -5, None, 0),
    ('morning', END, -11, SECONDS - END, 0.6),
    ('notif', END + 1.3, -3, None, 0),
]

# the music: the track up to its dead stop, then the same two bars again, muffled (next door, the next morning), fading out
CUT = 19.98
BACK = CUT - 8 * BEAT  # two bars earlier: same place in the bar
args = ['ffmpeg', '-v', 'error', '-y', '-i', music, '-i', music]
parts = [
    '[0:a]aresample=48000,atrim=0:%.3f,asetpts=PTS-STARTPTS[m1]' % CUT,
    '[1:a]aresample=48000,atrim=%.3f:%.3f,asetpts=PTS-STARTPTS,lowpass=f=650,lowpass=f=900,volume=-3dB,afade=t=out:st=1.6:d=%.3f[m2]' % (BACK, BACK + (SECONDS - CUT), SECONDS - CUT - 1.7),
    '[m1][m2]acrossfade=d=0.03:c1=tri:c2=tri,apad=whole_dur=%.3f[m]' % SECONDS,
]
labels = ['[m]']
for n, (f, t, g, ln, fo) in enumerate(EV, start=2):
    loop = ln is not None and f in ('hum', 'fireloop', 'sparks')
    if loop:
        args += ['-stream_loop', '-1']
    args += ['-i', f'{sfx}/{f}.mp3']
    chain = f'[{n}:a]aresample=48000,aformat=channel_layouts=stereo'
    if ln is not None:
        chain += f',atrim=0:{ln:.3f}'
    if fo:
        d = ln if ln is not None else 1.0
        chain += f',afade=t=out:st={max(0, d - fo):.3f}:d={fo:.3f}'
    chain += f',volume={g}dB,adelay={int(t * 1000)}|{int(t * 1000)}[s{n}]'
    parts.append(chain)
    labels.append(f'[s{n}]')
parts.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest,atrim=0:{SECONDS:.3f}[mix]")
parts.append('[mix]loudnorm=I=-10:TP=-1:LRA=11[o]')
args += ['-filter_complex', ';'.join(parts), '-map', '[o]', '-ar', '48000', '-c:a', 'pcm_s16le', out]
subprocess.run(args, check=True)
print('mixed ->', out)
