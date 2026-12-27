"""Del guion a la banda sonora: voz, tiempos, boca y ambiente original.

Uso: python sonido.py guion.json CARPETA_DEL_MODELO SALIDA [--voz 6]
Deja en SALIDA banda.wav y guion.json (lo que lee video.html).
"""
import hashlib
import json
import os
import re
import subprocess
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

def supertonic():
    cfg = sherpa_onnx.OfflineTtsConfig()
    for a, f in dict(duration_predictor='duration_predictor.onnx', text_encoder='text_encoder.onnx',
                     vector_estimator='vector_estimator.onnx', vocoder='vocoder.onnx', tts_json='tts.json',
                     unicode_indexer='unicode_indexer.bin', voice_style='voice.bin').items():
        setattr(cfg.model.supertonic, a, os.path.join(modelo, f))
    cfg.model.num_threads = 4
    return sherpa_onnx.OfflineTts(cfg)


def kokoro():
    from voces import Kokoro
    return Kokoro(modelo)


MOTOR = {}
RITMO = G.get('velocidad', 1.)


def filtro(x, f, tipo, orden=2):
    return sosfilt(butter(orden, f, tipo, fs=SR, output='sos'), x)


def decir(texto, quien=None):
    v = G.get('voces', {}).get(quien, {})
    cual = kokoro if 'mezcla' in v else supertonic
    tts = MOTOR.get(cual) or MOTOR.setdefault(cual, cual())
    if 'mezcla' in v:
        x = resample_poly(tts.decir(texto, v['mezcla'], v.get('vel', 1.0) * RITMO), 147, 80)
        x = x * .4 / np.abs(x).max()
    else:
        g = sherpa_onnx.GenerationConfig()
        g.sid, g.speed, g.num_steps, g.extra = v.get('voz', VOZ), v.get('vel', 1.0) * RITMO, 24, {'lang': 'es'}
        x = np.array(tts.generate(texto, g).samples)
    # tono > 1 agranda el cuerpo (más grave); < 1 lo achica. 1.07 son ~1,2 semitonos
    x = resample_poly(x, round(v.get('tono', 1.07) * 100), 100)
    tx = np.arange(len(x)) / SR
    if v.get('efecto') == 'robot':
        x = .75 * x + .45 * x * np.sin(2 * np.pi * 55 * tx) + .40 * np.r_[np.zeros(420), x[:-420]]
        x = filtro(x, [100, 5200], 'band')
    elif v.get('efecto') == 'alien':
        x = x * (1 + .18 * np.sin(2 * np.pi * 11 * tx)) + .30 * np.r_[np.zeros(260), x[:-260]]
    fuerte = np.abs(x) > .012
    i, j = fuerte.argmax(), len(x) - fuerte[::-1].argmax()
    x = x[max(0, i - 1700):j + 2600].copy()          # deja entrar entera una «m» o una «p»
    x[:400] *= np.linspace(0, 1, 400)
    x[-1500:] *= np.linspace(1, 0, 1500)
    return x / np.sqrt((x[np.abs(x) > .02] ** 2).mean()) * .13


def apretar(x, r):
    """Acorta la frase sin cambiar el tono ni pedirle al modelo que atropelle las palabras."""
    if r == 1:
        return x
    crudo = ['-f', 'f32le', '-ar', str(SR), '-ac', '1']
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', *crudo, '-i', '-', '-af', f'atempo={r}', *crudo, '-'],
                       input=x.astype('f4').tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, 'f4').astype(float)


def energia(x, n):
    return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same'))


t, piezas, subs, gestos, lineas = 0., [], [], [], []
for l in G['lineas']:
    t += l['antes'] / RITMO
    # cada frase se guarda: cambiar música o efectos no altera la voz ni los tiempos ya grabados
    firma = hashlib.md5(json.dumps([l['texto'], VOZ, G.get('voces', {}).get(l.get('quien'))] + ([RITMO] if RITMO != 1 else [])).encode()).hexdigest()[:12]
    guardada = os.path.join(salida, 'voces', firma + '.wav')
    if os.path.exists(guardada):
        x = sf.read(guardada)[0]
    else:
        x = decir(l['texto'], l.get('quien'))
        os.makedirs(os.path.dirname(guardada), exist_ok=True)
        sf.write(guardada, x, SR, subtype='FLOAT')
    x = apretar(x, G.get('apretar', 1))
    if 'gesto' in l:
        gestos.append({'t': round(max(0, t - .35), 3), 'gesto': l['gesto']})
    lineas.append({'id': l.get('id'), 'quien': l.get('quien', 'aurelio'), 't': round(t, 3), 'fin': round(t + len(x) / SR, 3)})
    # subtítulos por frase: el corte cae en el silencio más cercano a la puntuación
    trozos = re.findall(r'[^,.]+[,.]?', l['texto'])
    e, cortes, dicho = energia(x, 2200), [0], 0
    for q in trozos[:-1]:
        dicho += len(q)
        c = int(len(x) * dicho / len(l['texto']))
        a, b = max(cortes[-1] + int(.3 * SR), c - int(.16 * len(x))), min(len(x), c + int(.16 * len(x)))
        b = max(b, a + 1)
        cortes.append(a + int(e[a:b].argmin()))
    cortes.append(len(x))
    if G.get('pelicula'):        # subtítulo rápido: dos o tres palabras cada vez
        for k, q in enumerate(trozos):
            ps, a, b = q.split(), cortes[k] / SR, cortes[k + 1] / SR
            grupos = [ps[i:i + 3] for i in range(0, len(ps), 3)]
            if len(grupos) > 1 and len(grupos[-1]) == 1:
                grupos[-2:] = [grupos[-2][:2], grupos[-2][2:] + grupos[-1]]
            total, va = sum(len(w) + 1.5 for w in ps), 0
            for gr in grupos:
                n = sum(len(w) + 1.5 for w in gr)
                subs.append({'t': round(t + a + (b - a) * va / total, 3), 'fin': round(t + a + (b - a) * (va + n) / total, 3),
                             'texto': ' '.join(gr), 'clave': l.get('clave', []), 'quien': l.get('quien')})
                va += n
        subs[-1]['fin'] = round(subs[-1]['fin'] + .25, 3)
        trozos = []
    for k, q in enumerate(trozos):
        fin = t + cortes[k + 1] / SR + (.45 if k == len(trozos) - 1 else 0)
        subs.append({'t': round(t + cortes[k] / SR, 3), 'fin': round(fin, 3), 'texto': q.strip(), 'grande': l.get('grande', False)})
    piezas.append((t, x))
    t += len(x) / SR
for a, b in zip(subs, subs[1:]):
    a['fin'] = min(a['fin'], b['t'])
if not G.get('pelicula'):
    subs[-1]['fin'] = round(t + G['final'] - .7, 3)
DUR = t + G['final'] / RITMO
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
    k = int(.007 * SR)                       # ataque de yema, no de uña
    out[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2
    return out


re_ = 146.83
esc = [0, 3, 5, 7, 10, 12, 15, 17]
pregunta = piezas[5][0] if G.get('musica') is None else -9
frase = [(0, 0), (1, 3), (2, 4), (3, 2), (4.5, 5), (6, 3), (7, 1)]
paso, c = .62, 0.
while c < DUR - 2 and G.get('musica') is None:
    for b, g in frase:
        q = c + b * paso + rng.normal(0, .012)
        if q < DUR - 1.4 and not (pregunta - .9 < q < pregunta + 1.9):      # silencio alrededor de «¿Qué es?»
            x = cuerda(re_ * 2 ** (esc[(g + rng.integers(0, 2)) % 8] / 12), brillo=rng.uniform(.3, .7)) * rng.uniform(.5, .9)
            i = int(max(0, q) * SR)
            musica[i:i + len(x)] += x[:len(musica) - i]
    c += 8 * paso
for q, s in ((pregunta + .95, 0), (pregunta + 1.0, 7), (DUR - 1.7, 0), (DUR - 1.66, 12)) if G.get('musica') is None else ():
    x = cuerda(re_ / 2 * 2 ** (s / 12), 5, .4) * 1.2
    i = int(q * SR)
    musica[i:i + len(x)] += x[:len(musica) - i]
if G.get('musica') == 'aventura':
    from aventura import efectos, musica_aventura
    musica = musica_aventura(cuerda, filtro, {l['id']: l for l in lineas}, DUR, rng)
    fx = efectos(G['efectos'], {l['id']: l for l in lineas}, N, filtro, rng)
else:
    fx = np.zeros(N)
musica = musica[:N]
musica = musica + .5 * fftconvolve(musica, ir)[:N]
T = np.arange(N) / SR
bordon = sum(a * np.sin(2 * np.pi * f * T + .6 * np.sin(2 * np.pi * v * T)) for f, a, v in
             ((73.42, 1, .11), (73.7, .7, .07), (110.0, .5, .13), (146.83, .22, .09)))
bordon *= .6 + .4 * np.sin(2 * np.pi * .07 * T)
viento = filtro(rng.normal(size=N), [180, 700], 'band') * (.6 + .4 * np.sin(2 * np.pi * .11 * T + 1))

rms = lambda x: np.sqrt((x ** 2).mean())  # noqa: E731
agacha = 1 - .5 * np.clip(energia(seca, 14000) / .08, 0, 1)              # la música cede cuando habla
cama = (musica / rms(musica) * (.040 if G.get('musica') else .030) + bordon / rms(bordon) * .017) * agacha + viento / rms(viento) * .004
fundido = np.clip(T / .5, 0, 1) * np.clip((DUR - T) / .8, 0, 1)
baja = 1 - .7 * np.clip(energia(filtro(fx, 260, 'low'), 9000) / .10, 0, 1)      # la música se aparta en los ¡boom!
cama = cama * baja
fx = fx * (1 - .6 * np.clip(energia(seca, 5000) / .06, 0, 1))               # los efectos ceden ante la palabra
mezcla = np.tanh((voz + cama * fundido + fx * fundido) * 1.05)
ancho = np.roll(cama * fundido, int(.011 * SR)) * .5
if G.get('cierre'):
    subs.append({'t': round(DUR - G['cierre']['dura'] - .15, 3), 'fin': round(DUR - .15, 3), 'texto': G['cierre']['texto'], 'grande': True})
sf.write(os.path.join(salida, 'banda.wav'), np.stack([mezcla + ancho * .5, mezcla - ancho * .5], 1), SR)
sf.write(os.path.join(salida, 'voz.wav'), seca, SR)

ini = [p[0] for p in piezas]
planos = [] if G.get('pelicula') else [  # y: altura a la que mira · d: distancia
    {'t': 0, 'az': -.16, 'el': .00, 'd': 7.2, 'y': 1.45},
    {'t': ini[1], 'az': -.10, 'el': .01, 'd': 6.0, 'y': 1.62},
    {'t': ini[2] - .1, 'az': .02, 'el': .00, 'd': 4.25, 'y': 1.95},
    {'t': ini[4] - .4, 'az': .11, 'el': -.02, 'd': 3.9, 'y': 2.0},
    {'t': ini[5] - .2, 'az': .02, 'el': -.02, 'd': 3.75, 'y': 2.03},
    {'t': ini[6] + .2, 'az': .0, 'el': -.02, 'd': 3.65, 'y': 2.03},
    {'t': DUR, 'az': -.05, 'el': .00, 'd': 4.6, 'y': 1.90},
]
json.dump({'titulo': G['titulo'], 'fps': FPS, 'duracion': round(DUR, 3), 'subtitulos': subs, 'gestos': gestos, 'planos': planos, 'pelicula': G.get('pelicula'), 'lineas': lineas,
           'boca': [round(b, 3) for b in boca]}, open(os.path.join(salida, 'guion.json'), 'w'), ensure_ascii=False)
print(f'{DUR:.1f} s, {int(DUR * FPS)} cuadros')
for s in subs:
    print(f"{s['t']:6.2f}–{s['fin']:5.2f}  {s['texto']}")
