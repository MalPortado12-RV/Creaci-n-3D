"""Música y efectos originales para aventuras: todo sintetizado, sin grabaciones ajenas."""
import numpy as np

SR = 44100


def T(d):
    return np.arange(int(d * SR)) / SR


def suave(x, ms=6):
    """Redondea entradas y cortes para que no suenen a clic."""
    n = int(ms * SR / 1000)
    return np.convolve(x, np.hanning(n) / np.hanning(n).sum(), 'same')


def barrer(f0, f1, d, curva=1.):
    t = T(d) / d
    return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t ** curva)) / SR)


def musica_aventura(cuerda, filtro, L, dur, rng):
    N = int((dur + 6) * SR)
    m = np.zeros(N)

    def poner(q, x, g=1.):
        i = int(q * SR)
        if 0 <= i < N:
            m[i:i + len(x)] += g * x[:N - i]

    def tambor(f=62, d=.5):
        t = T(d)
        return np.sin(2 * np.pi * (f * t + 1.6 * (1 - np.exp(-t * 38)))) * np.exp(-t * 8) * np.minimum(1, t / .006)

    kit = {'t': tambor(), 'T': tambor(48, .8), 'c': tambor(150, .22)}
    P, base = 60 / 112 / 2, 146.83                                  # corcheas a 112
    acordes = [(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5)]        # rem, sib, fa, do
    # zonas: calma, tensión, silencio, fiesta, trono
    amenaza, silencio = L['cielo']['t'], L['boton']['t'] - .35
    fiesta, trono = L['mama']['t'] - .5, L['moraleja']['t'] - .6
    k = 0
    while k * P < dur - 1.9:
        q, paso, ac = k * P, k % 8, acordes[(k // 8) % 4]
        k += 1
        if silencio < q < fiesta:
            continue
        nota = lambda s, o=1: base * o * 2 ** (s / 12)  # noqa: E731
        if q < amenaza or fiesta <= q < trono:
            alegre = 1.15 if q >= fiesta else 1.
            poner(q, cuerda(nota(ac[(0, 1, 2, 1, 0, 2, 1, 2)[paso]], 2 if paso % 3 else 4), 1.2, .75), .55 * alegre)
            if paso in (0, 3, 6):
                poner(q, cuerda(nota(ac[0], .5), 1.4, .3), .9)
            if paso in (0, 3, 4):
                poner(q, kit['t'], .75 * alegre)
            if paso in (2, 6):
                poner(q, kit['c'], .4 * alegre)
        elif q < silencio:
            poner(q, cuerda(nota((0, 0, 1, 0, 6, 0, 1, 0)[paso], .5), .5, .5), .9)
            if paso in (0, 3, 6):
                poner(q, kit['T'], 1.05)
            if paso == 0:
                t = T(P * 8)
                colchon = sum(np.sign(np.sin(2 * np.pi * nota(s) * d * t)) for s in (0, 1, 6) for d in (.5, .5035))
                poner(q, filtro(colchon, 520, 'low') * np.sin(np.pi * t / t[-1]) ** .6, .10)
        else:
            if paso in (0, 3, 5):
                poner(q, cuerda(nota(ac[(paso * 2) % 3], 2), 3, .4), .5)
            if paso == 0:
                poner(q, cuerda(nota(ac[0], .5), 4, .3), .9)
    return m


def efectos(lista, L, N, filtro, rng):
    ruido = lambda d: rng.normal(size=int(d * SR))  # noqa: E731

    def boom(cuerpo=1., cola=3.2):
        """Explosión: golpe grave con armónicos (para que se oiga en un teléfono) y retumbo."""
        t = T(2.4)
        f = 2 * np.pi * (46 * t + 3.2 * (1 - np.exp(-t * 16)))
        grave = np.tanh(2.6 * np.sin(f) * np.exp(-t * cola)) * np.exp(-t * cola * .5)
        aire = filtro(ruido(2.4), [90, 1700], 'band') * (np.exp(-t * 7) + .22 * np.exp(-t * 2))
        return cuerpo * (.40 * grave + .42 * aire) * np.minimum(1, t / .003) * np.minimum(1, (2.4 - t) * 2)

    def golpe():
        return boom(.62, 5)

    def pop():
        t = T(.22)
        return .24 * barrer(260, 880, .22, .5) * np.sin(np.pi * t / .22) ** .6

    def rebote():
        t = T(.7)
        return .16 * np.sin(2 * np.pi * np.cumsum(190 + 130 * np.exp(-t * 3) * np.sin(2 * np.pi * 9 * t)) / SR) * np.exp(-t * 5) * np.minimum(1, t / .008)

    def tension():
        t = T(.95) / .95
        return .20 * t ** 2.5 * (filtro(ruido(.95), [500, 4000], 'band') + .5 * barrer(200, 1200, .95))

    def barrido():
        t = T(.42) / .42
        return (.24 * filtro(ruido(.42), [500, 2600], 'band') * np.sin(np.pi * t) ** 2)

    def soplido():
        t = T(.85)
        a = .22 * filtro(ruido(.85), [250, 1500], 'band') * np.exp(-((t - .10) / .10) ** 2)
        b = .13 * barrer(420, 150, .85, .6) * np.exp(-((t - .42) / .13) ** 2) * (1 + .7 * np.sin(2 * np.pi * 27 * t))
        return a + b

    def brillo():
        x = np.zeros(int(1.6 * SR))
        for i in range(16):
            t = T(.6)
            f = 1174.7 * 2 ** (rng.choice([0, 3, 5, 7, 10, 12, 15]) / 12)
            a = int((i * .055 + rng.uniform(0, .02)) * SR)
            x[a:a + len(t)] += .035 * np.sin(2 * np.pi * f * t) * np.exp(-t * 8)
        return x

    def subida():
        t = T(1.9) / 1.9
        return t ** 2.2 * (.10 * filtro(ruido(1.9), [300, 3500], 'band') + .07 * barrer(90, 420, 1.9))

    def nave():
        t = T(2.6)
        f = 300 + 70 * np.sin(2 * np.pi * 5.2 * t) + 60 * np.sin(2 * np.pi * .7 * t)
        return .085 * np.sin(np.pi * t / 2.6) ** .7 * (np.sin(2 * np.pi * np.cumsum(f) / SR) + .6 * np.sin(2 * np.pi * np.cumsum(f * 1.503) / SR) + .8 * np.sin(2 * np.pi * 55 * t))

    def absorber():
        t = T(1.7) / 1.7
        return .11 * np.sin(np.pi * t ** 1.6) * (filtro(ruido(1.7), [400, 5000], 'band') * (1 + .3 * np.sin(2 * np.pi * 3 * t)) + 1.2 * barrer(1500, 140, 1.7))

    def escaner():
        t = T(1.8)
        return .055 * np.sin(2 * np.pi * (880 + 220 * (np.floor(t * 7) % 3)) * t) * suave((t * 7 % 1) < .45, 24) * np.minimum(1, (1.8 - t) * 6)

    def error():
        t = T(.75)
        return .10 * filtro(np.sign(np.sin(2 * np.pi * np.where(t < .32, 196, 139) * t)), 1300, 'low') * suave((t % .34) < .26, 24) * np.exp(-t)

    def clic():
        t = T(.12)
        return .7 * np.sin(2 * np.pi * (170 * t + .8 * (1 - np.exp(-t * 60)))) * np.exp(-t * 34) * np.minimum(1, t / .002)

    def apagon():
        t = T(1.25)
        f = 420 * (55 / 420) ** (t / 1.25)
        x = np.cumsum(f) / SR
        return .20 * (np.sin(2 * np.pi * x) + .5 * np.sin(4 * np.pi * x) + .3 * np.sin(6 * np.pi * x)) * np.minimum(1, (1.25 - t) * 5)

    def huida():
        t = T(1.1) / 1.1
        return .14 * barrer(260, 2600, 1.1, 1.6) * np.sin(np.pi * t ** .5) * (1 - t) ** .5 + .10 * filtro(ruido(1.1), [800, 5000], 'band') * np.sin(np.pi * t) ** 2

    def cuerno():
        t = T(1.9)
        x = sum(np.sin(2 * np.pi * f * t + 1.8 * np.sin(2 * np.pi * f * t)) for f in (36.7, 55, 73.4, 77.8))
        return .10 * x * np.minimum(1, t * 7) * np.minimum(1, (1.9 - t) * 1.6)
    F = dict(boom=boom, golpe=golpe, pop=pop, rebote=rebote, tension=tension, barrido=barrido, soplido=soplido, brillo=brillo, subida=subida, nave=nave, absorber=absorber,
             escaner=escaner, error=error, clic=clic, apagon=apagon, huida=huida, cuerno=cuerno)
    out = np.zeros(N)
    for e in lista:
        t0 = (L[e['en']]['t'] if 'en' in e else L[e['fin']]['fin']) + e['mas']
        x, i = F[e['tipo']]() * e.get('vol', 1), int(max(0, t0) * SR)
        out[i:i + len(x)] += x[:max(0, N - i)]
    return out
