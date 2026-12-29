#!/usr/bin/env python3
"""Compose the soundtrack and the matching blink chart from one timeline.

Melodies are public domain: "Jingle Bells" (Pierpont, 1857) and "Carol of the Bells"
(Leontovych, 1916). The arrangement and every synthesised part are original.
Needs numpy, scipy, mido, fluidsynth and a General MIDI soundfont.

    python3 music.py --out <dir>      # writes soundtrack.wav and chart.json
"""
import argparse, json, subprocess, tempfile, pathlib
import mido, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 44100
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
END = 62.0
N = int(END * SR)
rng = np.random.default_rng(24)

HOOK, L1, L2, L3, WISH, REVEAL = 0.0, 4.0, 20.0, 36.8, 52.8, 57.0
B1, B2, B3 = 0.5, 0.4, 1 / 3            # seconds per beat for each level

stems = {}                               # name -> [(t, dur, midi, vel)]
chart = []                               # {t, side: L|R|B, hold}
def note(stem, t, d, p, v=90): stems.setdefault(stem, []).append((t, d, p, v))
def hit(t, side, hold=0): chart.append(dict(t=round(t, 4), side=side, hold=round(hold, 3)))

# ---------- melodic writing ----------
Bb = {1: 70, 2: 72, 3: 74, 4: 75, 5: 77, 6: 79, 7: 81, -5: 65}
def chord(stem, t, d, ps, v): [note(stem, t, d, p, v) for p in ps]

# Hook: three bells teach left / right / both
for t, p in ((1, 70), (2, 74), (3, 77)):
    for s, o, v in (('bells', 0, 118), ('celesta', 12, 115), ('glock', 12, 90)): note(s, t, 1.6, p + o, v)
chord('strings', 0, 3.9, (46, 53, 58, 62), 62)
for i in range(8): note('pizz', i * .5, .2, 58 if i % 2 == 0 else 65, 85)
for i in range(4): note('celesta', 3.5 + i * .125, .2, 77 + (0, 2, 4, 5)[i], 100)

jingle = [  # (beats, degree) x 8 bars; the last bar hangs on the dominant
    (1, 3), (1, 3), (2, 3), (1, 3), (1, 3), (2, 3), (1, 3), (1, 5), (1.5, 1), (.5, 2), (4, 3),
    (1, 4), (1, 4), (1.5, 4), (.5, 4), (1, 4), (1, 3), (1, 3), (.5, 3), (.5, 3),
    (1, 3), (1, 2), (1, 2), (1, 3), (2, 2), (2, 5)]
b = 0
for d, g in jingle:
    t = L1 + b * B1
    note('celesta', t, d * B1, Bb[g] + 12, 112); note('piano', t, d * B1, Bb[g], 100)
    note('glock', t, d * B1, Bb[g] + 12, 78); note('bells', t, d * B1, Bb[g], 62)
    b += d
H = [(46, (58, 62, 65))] * 4 + [(51, (58, 63, 67)), (46, (58, 62, 65)), (48, (58, 60, 64)), (53, (57, 60, 65))]
for i, (root, tri) in enumerate(H):
    t = L1 + i * 4 * B1
    chord('strings', t, 1.95, tri, 58)
    for k in range(4):
        note('pizz', t + k * B1, .2, root if k % 2 == 0 else root + 7, 100)
        chord('piano', t + (k + .5) * B1, .18, tri, 66)
    if i >= 4:
        for k in range(8): note('celesta', t + k * .25, .2, tri[k % 3] + 24, 62)

# Carol ostinato: quarter, eighth, eighth, quarter
def ostinato(stem, t, beat, up=0, v=100):
    for o, d, p in ((0, 1, 70), (1, .5, 69), (1.5, .5, 70), (2, 1, 67)): note(stem, t + o * beat, d * beat, p + up, v)
CH = [(43, (55, 58, 62)), (41, (53, 57, 60)), (39, (55, 58, 63)), (38, (54, 57, 62))]
bar2 = 3 * B2
for i in range(14):
    t = L2 + i * bar2; root, tri = CH[(i // 1) % 4]
    ostinato('celesta', t, B2, 12, 116); ostinato('piano', t, B2, 0, 72 + i * 2)
    if i >= 4: ostinato('pizz', t, B2, 0, 96)
    if i >= 2: note('contra', t, bar2, root, 88 + i); note('contra', t, bar2, root - 12, 70)
    if i >= 6: chord('strings', t, bar2, tri, 60 + i * 3)
    if i >= 8: chord('choir', t, bar2, [p + 12 for p in tri], 60 + i * 3); note('bells', t, bar2, tri[0], 90)
    if i >= 12:
        for k in range(12): note('timp', t + k * bar2 / 12, .1, 43, 50 + (i - 12) * 25 + k * 3)

bar3 = 3 * B3
top = [74, 72, 70, 69, 74, 77, 75, 74]   # original counter-line over the ostinato
for i in range(16):
    t = L3 + i * bar3; root, tri = CH[i % 4]
    ostinato('piano', t, B3, 0, 118); ostinato('celesta', t, B3, 12, 118); ostinato('brass', t, B3, -12, 96)
    ostinato('strings', t, B3, 0, 100)
    if i >= 8: ostinato('strings', t, B3, 12, 105); ostinato('glock', t, B3, 12, 88)
    chord('choir', t, bar3, tri, 96); note('choir', t, bar3, top[i % 8] + 5 * 0, 110)
    note('contra', t, bar3, root - 12, 105)
    if i % 2 == 0: note('bells', t, 2, tri[0], 110); note('timp', t, .5, 43, 115)

# Wish: everything drops away, then a major-key reveal
chord('choir', WISH, 4.0, (43, 50, 55, 58, 62), 100); note('bells', WISH, 4, 55, 120)
for i, p in enumerate((70, 69, 70, 67)): note('celesta', WISH + 1.0 + i * .5, 1.2, p + 12, 88 - i * 6)
chord('strings', WISH + 2.4, 1.6, (41, 53, 57, 60, 63), 74)
for i, p in enumerate((65, 67, 69, 70, 72, 74, 75, 77)): note('celesta', REVEAL - .8 + i * .1, .3, p + 12, 70 + i * 6)
for s, v in (('strings', 105), ('brass', 92), ('choir', 104), ('piano', 112)): chord(s, REVEAL, 3.6, (46, 53, 58, 62, 65, 70), v)
note('contra', REVEAL, 3.6, 34, 112); note('timp', REVEAL, 1, 46, 125)
for i, (o, g) in enumerate(((0, 3), (.4, 3), (.8, 3), (1.6, 3), (2.0, 3), (2.4, 3))):
    for s, up, v in (('bells', 0, 112), ('celesta', 12, 118), ('glock', 12, 95)): note(s, REVEAL + o, 1.2, Bb[g] + up, v)
for i in range(16): note('glock', REVEAL + 3.0 + i * .07, .4, (70, 74, 77, 82)[i % 4] + 12 * (i // 8), 74 - i * 3)

# ---------- blink chart ----------
hit(1, 'L'); hit(2, 'R'); hit(3, 'B')
def seq(t0, beat, bars, n):              # each bar: [(beat, side, hold beats)]
    for i, bar in enumerate(bars):
        for o, s, *h in bar: hit(t0 + (i * n + o) * beat, s, (h[0] * beat) if h else 0)
seq(L1, B1, [
    [(0, 'L'), (1, 'R'), (2, 'B')], [(0, 'R'), (1, 'L'), (2, 'B')],
    [(0, 'L'), (1, 'R'), (2, 'L')], [(0, 'B', 2)],
    [(0, 'L'), (1, 'L'), (2, 'R')], [(0, 'R'), (1, 'L'), (2, 'R')],
    [(0, 'L'), (1, 'R'), (2, 'L'), (3, 'R')], [(0, 'L', 1.4), (2, 'R', 1.4)]], 4)
q = lambda s: [(i, c) for i, c in enumerate(s) if c != '.']
seq(L2, B2, [q('B..'), q('L.R'), q('L.R'), q('RL.'), q('LRL'), q('RLR'), q('B.L'), q('B.R'),
             q('LLR'), q('RRL'), q('LRB'), q('RLB'), q('LRL'), [(0, 'B', 1.8)]], 3)
f = lambda s: [((0, 1, 1.5, 2)[i], c) for i, c in enumerate(s) if c != '.']
hold = lambda h, o: ([(0, h, 5.2), (1, o), (2, o)], [(0, o), (1, o)])
seq(L3, B3, [q('LRL'), q('RLR'), q('LRB'), q('RLB'), q('LLR'), q('RRL'), q('BLR'), q('BRL'),
             *hold('L', 'R'), *hold('R', 'L'), f('LRLR'), f('RLRL'), f('LRLB'), f('RLRB')], 3)
hit(WISH, 'B', 3.4)
chart.sort(key=lambda e: e['t'])

# ---------- synthesis ----------
GM = dict(celesta=8, glock=9, bells=14, piano=0, strings=48, pizz=45, choir=52, brass=61, contra=43, timp=47)
GAIN = dict(celesta=1.0, glock=.45, bells=.6, piano=.75, strings=.55, pizz=.7, choir=.6, brass=.5, contra=.7, timp=.7)
def render(name, notes, tmp):
    mid = mido.MidiFile(ticks_per_beat=1000); tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=1_000_000)); tr.append(mido.Message('program_change', program=GM[name]))
    ev = [(t, 1, p, min(127, int(v))) for t, d, p, v in notes] + [(t + d * .97, 0, p, 0) for t, d, p, v in notes]
    now = 0
    for t, on, p, v in sorted(ev):
        k = round(t * 1000); tr.append(mido.Message('note_on' if on else 'note_off', note=p, velocity=v, time=max(0, k - now))); now = max(now, k)
    m, w = f'{tmp}/{name}.mid', f'{tmp}/{name}.wav'; mid.save(m)
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.6', '-R', '0', '-C', '0', '-r', str(SR), '-F', w, SF, m], check=True, stdout=subprocess.DEVNULL)
    a = wavfile.read(w)[1].astype(float) / 32768; out = np.zeros((N, 2)); n = min(N, len(a)); out[:n] = a[:n]
    return out * GAIN[name]
def filt(x, kind, fc, order=2): return sosfilt(butter(order, fc, kind, fs=SR, output='sos'), x, axis=0)
def put(buf, t, x, g=1.0, pan=0.0):
    i = int(t * SR); x = x[:max(0, N - i)]
    buf[i:i + len(x), 0] += x * g * (1 - max(0, pan)); buf[i:i + len(x), 1] += x * g * (1 + min(0, pan))
T = lambda d: np.arange(int(d * SR)) / SR
def kick(hard):
    t = T(.34); f0 = 46 + 190 * np.exp(-t * 34) + 500 * np.exp(-t * 170)
    x = np.sin(2 * np.pi * np.cumsum(f0) / SR) * np.exp(-t * (7 if hard else 9))
    return np.tanh(x * (3.4 if hard else 1.6)) * .9
def noise(d, k, lo, hi): t = T(d); return filt(rng.standard_normal(len(t)), 'band', (lo, hi)) * np.exp(-t * k)
clap = sum(np.pad(noise(.22, 20, 900, 6500), (int(o * SR), int((.03 - o) * SR)))[:int(.24 * SR)] for o in (0, .012, .024)) * .55
hat, ohat = noise(.05, 90, 7000, 15000), noise(.2, 18, 6500, 15000)
sleigh = sum(np.sin(2 * np.pi * f * T(.16)) for f in (4720, 5630, 6890, 8130, 9470)) * np.exp(-T(.16) * 26) * .12 + noise(.16, 30, 5500, 14000) * .5
def bass(p, d):
    t = T(d); f0 = 440 * 2 ** ((p - 69) / 12)
    x = sum(2 * ((f0 * r * t) % 1) - 1 for r in (1, 1.006, .994)) / 3 + np.sin(2 * np.pi * f0 / 2 * t)
    x = np.tanh(filt(x, 'low', 900) * 1.8); e = np.minimum(1, t / .004) * np.minimum(1, (d - t) / .02); return x * e
def riser(d):
    t = T(d); x = rng.standard_normal(len(t)); y = np.zeros_like(x); blk = 2048
    for i in range(0, len(x), blk):
        c = 400 + 9000 * (i / len(x)) ** 2; y[i:i + blk] = filt(x[max(0, i - 500):i + blk], 'band', (c, c * 1.6))[-len(x[i:i + blk]):]
    return y * (t / d) ** 2
def boom():
    t = T(2.6); return np.sin(2 * np.pi * np.cumsum(34 + 60 * np.exp(-t * 5)) / SR) * np.exp(-t * 1.7) + filt(rng.standard_normal(len(t)), 'low', 2600) * np.exp(-t * 2.4) * .3

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); out = pathlib.Path(ap.parse_args().out); out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp: mel = sum(render(k, v, tmp) for k, v in stems.items())
    kicks = []; dr = np.zeros((N, 2)); bs = np.zeros((N, 2)); fx = np.zeros((N, 2))
    def K(t, hard, g=.8): kicks.append(t); put(dr, t, kick(hard), g)
    for i in range(8): put(dr, i * .5, sleigh, .32, .25)
    for i in range(32):                                    # level 1: bouncy pop
        t = L1 + i * B1
        if i % 2 == 0: K(t, False, .75)
        else: put(dr, t, clap, .5)
        for k in range(4): put(dr, t + k * B1 / 4, sleigh, (.42, .16, .3, .16)[k], .25 if k % 2 else -.25)
    for i in range(14):                                    # level 2: half-time tension
        t = L2 + i * bar2
        if i >= 2:
            K(t, False, .85); put(dr, t + 2 * B2, clap, .55)
            if i >= 6: K(t + 1.5 * B2, False, .6)
        if i >= 4 and i < 13:
            n = 6 if i < 9 else 12
            for k in range(n): put(dr, t + k * bar2 / n, hat, .34 if k % 2 else .5, .3 if k % 2 else -.3)
        if i == 13:
            for k in range(16): put(dr, t + k * .9 / 16, clap, .12 + .03 * k)
        put(dr, t, sleigh, .3)
    for i in range(16):                                    # level 3: hardstyle in three
        t = L3 + i * bar3; root = CH[i % 4][0]
        for k in range(3):
            K(t + k * B3, True, .8); put(dr, t + (k + .5) * B3, ohat, .42, .15)
            put(bs, t + (k + .5) * B3, bass(root - 12 + (12 if k == 2 else 0), B3 * .46), .42)
            for j in range(4): put(dr, t + (k + j / 4) * B3, sleigh, .14, .4 if j % 2 else -.4)
        if i % 2: put(dr, t, clap, .5)
        if i % 4 == 3:
            for j in range(6): put(dr, t + 2 * B3 + j * B3 / 6, clap, .18 + j * .05)
    put(fx, L1 - 1, riser(1), .25); put(fx, L2 - 2, riser(2), .22); put(fx, L3 - 3.6, riser(3.3), .5)
    put(fx, REVEAL - 1.4, riser(1.4), .3)
    for t, g in ((L2, .6), (L3, .95), (L3 + 8, .5), (WISH, .8), (REVEAL, .9)): put(fx, t, boom(), g)
    for i in range(20): put(dr, REVEAL + i * .2, sleigh, .3 * (1 - i / 24), .3 if i % 2 else -.3)
    K(REVEAL, True, .7)
    duck = np.ones(N); ramp = 1 - .6 * np.exp(-T(.3) * 13)
    for t in kicks:
        i = int(t * SR); m = min(len(ramp), N - i); duck[i:i + m] = np.minimum(duck[i:i + m], ramp[:m])
    ir_t = T(1.9); ir = np.stack([filt(rng.standard_normal(len(ir_t)), 'band', (350, 6500)) * np.exp(-ir_t * 3.4) for _ in 'lr'], 1); ir /= np.sqrt((ir ** 2).sum(0))
    mel = filt(mel, 'high', 45)
    wet = np.stack([fftconvolve(mel[:, c] + .12 * dr[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
    mel /= np.percentile(np.abs(mel[int(L1 * SR):int(WISH * SR)]), 99.5); wet /= np.percentile(np.abs(wet), 99.7)
    level = np.interp(np.arange(N) / SR, [0, 4, 20, 27, 36.7, 36.8, 52.7, 52.8, 57, 62], [1, 1, 1.15, 1.05, 1.1, .9, .9, .9, 1, 1])
    mix = (mel * .62 + wet * .17) * (duck * level)[:, None] + dr * .62 + bs * .6 + fx * .5
    mix = np.tanh(mix * 1.15); mix *= .94 / np.abs(mix).max()
    fade = np.interp(np.arange(N) / SR, [0, .01, 60.8, END], [0, 1, 1, 0]); mix *= fade[:, None]
    wavfile.write(out / 'soundtrack.wav', SR, (mix * 32767).astype(np.int16))
    beats = [round(t, 4) for t in sorted(kicks)]
    json.dump(dict(duration=END, sections=dict(hook=HOOK, l1=L1, l2=L2, l3=L3, final=L3 + 12, wish=WISH, reveal=REVEAL), kicks=beats, notes=chart), open(out / 'chart.json', 'w'))
    per = {k: float(np.sqrt((mix[int(a * SR):int(z * SR)] ** 2).mean())) for k, a, z in (('hook', 0, 4), ('l1', 4, 20), ('l2', 20, 36.8), ('l3', 36.8, 52.8), ('wish', 52.8, 57), ('reveal', 57, 61))}
    print(len(chart), 'notes', {k: round(v, 3) for k, v in per.items()})
main()
