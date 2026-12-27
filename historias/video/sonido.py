"""Del guion a la banda sonora: voz, tiempos, boca y ambiente original.

Uso: python sonido.py guion.json CARPETA_DEL_MODELO SALIDA [--voz 6]
Deja en SALIDA banda.wav y guion.json (lo que lee video.html).
"""
import json
import os
import re
import sys
import numpy as np
import sherpa_onnx
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR, FPS = 44100, 30
rng = np.random.default_rng(3)
guion, modelo, salida = sys.argv[1:4]
VOZ = int(sys.argv[sys.argv.index('--voz') + 1]) if '--voz' in sys.argv else 6
G = json.load(open(guion))
os.makedirs(salida, exist_ok=True)

cfg = sherpa_onnx.OfflineTtsConfig()
for a, f in dict(duration_predictor='duration_predictor.onnx', text_encoder='text_encoder.onnx',
                 vector_estimator='vector_estimator.onnx', vocoder='vocoder.onnx', tts_json='tts.json',
                 unicode_indexer='unicode_indexer.bin', voice_style='voice.bin').items():
    setattr(cfg.model.supertonic, a, os.path.join(modelo, f))
cfg.model.num_threads = 4
tts = sherpa_onnx.OfflineTts(cfg)


def filtro(x, f, tipo, orden=2):
    return sosfilt(butter(orden, f, tipo, fs=SR, output='sos'), x)


def decir(texto):
    g = sherpa_onnx.GenerationConfig()
    g.sid, g.speed, g.num_steps, g.extra = VOZ, 1.0, 24, {'lang': 'es'}
    a = tts.generate(texto, g)
    x = np.array(a.samples)
    # un cuerpo más grande: baja tono y resonancias a la vez (~1,2 semitonos)
    x = resample_poly(x, 107, 100)
    fuerte = np.abs(x) > .012
    i, j = fuerte.argmax(), len(x) - fuerte[::-1].argmax()
    x = x[max(0, i - 900):j + 2600].copy()
    x[:400] *= np.linspace(0, 1, 400)
    x[-1500:] *= np.linspace(1, 0, 1500)
    return x / np.sqrt((x[np.abs(x) > .02] ** 2).mean()) * .13


def energia(x, n):
    return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same'))


t, piezas, subs, gestos = 0., [], [], []
for l in G['lineas']:
    t += l['antes']
    x = decir(l['texto'])
    gestos.append({'t': round(max(0, t - .35), 3), 'gesto': l['gesto']})
    # subtítulos por frase: el corte cae en el silencio más cercano a la puntuación
    trozos = re.findall(r'[^,.]+[,.]?', l['texto'])
    e, cortes, dicho = energia(x, 2200), [0], 0
    for q in trozos[:-1]:
        dicho += len(q)
        c = int(len(x) * dicho / len(l['texto']))
        a, b = max(0, c - int(.16 * len(x))), min(len(x), c + int(.16 * len(x)))
        cortes.append(a + int(e[a:b].argmin()))
    cortes.append(len(x))
    for k, q in enumerate(trozos):
        fin = t + cortes[k + 1] / SR + (.45 if k == len(trozos) - 1 else 0)
        subs.append({'t': round(t + cortes[k] / SR, 3), 'fin': round(fin, 3), 'texto': q.strip(), 'grande': l.get('grande', False)})
    piezas.append((t, x))
    t += len(x) / SR
for a, b in zip(subs, subs[1:]):
    a['fin'] = min(a['fin'], b['t'])
subs[-1]['fin'] = round(t + G['final'] - .7, 3)
DUR = t + G['final']
N = int(DUR * SR)
voz = np.zeros(N)
for a, x in piezas:
    i = int(a * SR)
    voz[i:i + len(x)] += x[:N - i]

env = energia(filtro(voz, [180, 3200], 'band'), 1300)
boca = [float(np.clip((env[min(N - 1, int((i / FPS + .02) * SR))] / .13 - .12) * .95, 0, 1)) for i in range(int(DUR * FPS))]

# --- sala de piedra: eco breve y discreto
tt = np.arange(int(1.6 * SR)) / SR
ir = filtro(rng.normal(size=len(tt)) * np.exp(-tt * 4.6), [250, 3800], 'band')
ir /= np.sqrt((ir ** 2).sum())
voz = filtro(voz, 65, 'high') + .16 * filtro(voz, 190, 'low')
seca = voz.copy()
voz = voz + .10 * fftconvolve(voz, ir)[:N]

# --- música: cuerdas pulsadas (Karplus-Strong) sobre un bordón grave en re menor
musica = np.zeros(N + SR * 6)


def cuerda(f, dur=4.5, brillo=.5):
    n = int(SR / f)
    b = filtro(rng.uniform(-1, 1, n * 3), 900 + 2600 * brillo, 'low')[-n:]
    out = np.empty(int(dur * SR))
    for i in range(0, len(out), n):
        k = min(n, len(out) - i)
        out[i:i + k] = b[:k]
        b = .4985 * (b + np.roll(b, 1))
    return out


re_ = 146.83
esc = [0, 3, 5, 7, 10, 12, 15, 17]
pregunta = piezas[5][0]
frase = [(0, 0), (1, 3), (2, 4), (3, 2), (4.5, 5), (6, 3), (7, 1)]
paso, c = .62, 0.
while c < DUR - 2:
    for b, g in frase:
        q = c + b * paso + rng.normal(0, .012)
        if q < DUR - 1.4 and not (pregunta - .9 < q < pregunta + 1.9):      # silencio alrededor de «¿Qué es?»
            x = cuerda(re_ * 2 ** (esc[(g + rng.integers(0, 2)) % 8] / 12), brillo=rng.uniform(.3, .7)) * rng.uniform(.5, .9)
            i = int(max(0, q) * SR)
            musica[i:i + len(x)] += x[:len(musica) - i]
    c += 8 * paso
for q, s in ((pregunta + .95, 0), (pregunta + 1.0, 7), (DUR - 1.7, 0), (DUR - 1.66, 12)):
    x = cuerda(re_ / 2 * 2 ** (s / 12), 5, .4) * 1.2
    i = int(q * SR)
    musica[i:i + len(x)] += x[:len(musica) - i]
musica = musica[:N]
musica = musica + .5 * fftconvolve(musica, ir)[:N]
T = np.arange(N) / SR
bordon = sum(a * np.sin(2 * np.pi * f * T + .6 * np.sin(2 * np.pi * v * T)) for f, a, v in
             ((73.42, 1, .11), (73.7, .7, .07), (110.0, .5, .13), (146.83, .22, .09)))
bordon *= .6 + .4 * np.sin(2 * np.pi * .07 * T)
viento = filtro(rng.normal(size=N), [180, 700], 'band') * (.6 + .4 * np.sin(2 * np.pi * .11 * T + 1))
fuego = np.zeros(N)
for i in rng.integers(0, N - 900, int(DUR * 9)):
    fuego[i:i + 900] += rng.normal(size=900) * np.exp(-np.arange(900) / rng.uniform(25, 160)) * rng.uniform(.1, 1) ** 2
fuego = filtro(fuego, 900, 'high')

rms = lambda x: np.sqrt((x ** 2).mean())  # noqa: E731
agacha = 1 - .5 * np.clip(energia(seca, 14000) / .08, 0, 1)              # la música cede cuando habla
cama = (musica / rms(musica) * .030 + bordon / rms(bordon) * .017) * agacha + viento / rms(viento) * .004 + fuego / rms(fuego) * .005
fundido = np.clip(T / .5, 0, 1) * np.clip((DUR - T) / .8, 0, 1)
mezcla = np.tanh((voz + cama * fundido) * 1.05)
ancho = np.roll(cama * fundido, int(.011 * SR)) * .5
sf.write(os.path.join(salida, 'banda.wav'), np.stack([mezcla + ancho * .5, mezcla - ancho * .5], 1), SR)
sf.write(os.path.join(salida, 'voz.wav'), seca, SR)

ini = [p[0] for p in piezas]
planos = [  # y: altura a la que mira · d: distancia
    {'t': 0, 'az': -.16, 'el': .00, 'd': 7.2, 'y': 1.45},
    {'t': ini[1], 'az': -.10, 'el': .01, 'd': 6.0, 'y': 1.62},
    {'t': ini[2] - .1, 'az': .02, 'el': .00, 'd': 4.25, 'y': 1.95},
    {'t': ini[4] - .4, 'az': .11, 'el': -.02, 'd': 3.9, 'y': 2.0},
    {'t': ini[5] - .2, 'az': .02, 'el': -.02, 'd': 3.75, 'y': 2.03},
    {'t': ini[6] + .2, 'az': .0, 'el': -.02, 'd': 3.65, 'y': 2.03},
    {'t': DUR, 'az': -.05, 'el': .00, 'd': 4.6, 'y': 1.90},
]
json.dump({'titulo': G['titulo'], 'fps': FPS, 'duracion': round(DUR, 3), 'subtitulos': subs, 'gestos': gestos, 'planos': planos,
           'boca': [round(b, 3) for b in boca]}, open(os.path.join(salida, 'guion.json'), 'w'), ensure_ascii=False)
print(f'{DUR:.1f} s, {int(DUR * FPS)} cuadros')
for s in subs:
    print(f"{s['t']:6.2f}–{s['fin']:5.2f}  {s['texto']}")
