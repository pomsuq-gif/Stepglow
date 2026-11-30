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

# (file, start s, gain dB, length s or None, fade-out s)
EV = [
    ('hum', 0.0, -21, END, 0.3),  # treadmills under everything until the music stops
    ('buzz', 0.12, -8, None, 0),
    ('crack', B(-23), -3, None, 0),
    ('beep', B(-20), -9, None, 0),
    ('whoosh', B(-17.5), -11, None, 0),
    ('trip', B(-17.5) + 0.05, -6, None, 0),
    ('floor', B(-16) - 0.02, -3, None, 0),
    ('beep', B(-9), -11, None, 0),
    ('beep', B(-8.5), -11, None, 0),
    ('beep', B(-8), -10, None, 0),
    ('shutter', B(-8) + 0.32, -9, None, 0),
    ('whoosh', B(-5.5), -11, None, 0),
    ('trip', B(-5.5) + 0.05, -6, None, 0),
    ('crown', B(-5.5) + 0.6, -9, None, 0),
    ('floor', B(-4) - 0.02, -3, None, 0),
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
    ('whoosh', B(7.5) - 0.1, -12, None, 0),
    ('morning', END, -9, SECONDS - END, 0.6),
    ('notif', END + 1.3, -3, None, 0),
]

args = ['ffmpeg', '-v', 'error', '-y', '-i', music]
parts = ['[0:a]aresample=48000,atrim=0:%.3f,apad=whole_dur=%.3f[m]' % (END, SECONDS)]
labels = ['[m]']
for n, (f, t, g, ln, fo) in enumerate(EV, start=1):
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
