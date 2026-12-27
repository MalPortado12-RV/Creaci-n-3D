"""Rey Aurelio, el león narrador. Uso: python aurelio.py [--previa CARPETA] [--rapido]

Genera ../src/personajes/aurelio/aurelio.glb y aurelio.blend.
"""
import os
import sys
import numpy as np
import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from esculpir import *  # noqa: E402,F403

RAPIDO = '--rapido' in sys.argv
PREVIA = sys.argv[sys.argv.index('--previa') + 1] if '--previa' in sys.argv else None
SALIDA = os.path.join(AQUI, '../src/personajes/aurelio')
rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

ORO, CREMA, LEONADO = lineal('#d99a45'), lineal('#f3d9a8'), lineal('#c07f36')
COBRE, CAOBA, OSCURO = lineal('#a4501c'), lineal('#5b2411'), lineal('#2a130c')

CUELLO = V(0, 2.06, .34)   # origen de la cabeza
ESC = 1.36                 # tamaño de la cabeza
PALADAR = V(0, -.10, .02)  # bisagra de la mandíbula (en la cabeza)


def espejo(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


# --- cuerpo sentado ------------------------------------------------------------
def f_cuerpo(p):
    q = espejo(p)
    tronco = unir(.22,
                  hueso(q, (0, .46, -.52), (0, 1.22, .06), .40, .37),
                  elipsoide(q, (0, 1.20, .17), (.35, .46, .31), rx=.12),
                  hueso(q, (0, 1.40, .10), (0, 2.02, .28), .33, .25))
    hombro = elipsoide(q, (.27, 1.14, .17), (.155, .34, .22), rx=.1)
    pata = unir(.09,
                hueso(q, (.27, 1.0, .20), (.255, .60, .20), .165, .118),
                hueso(q, (.255, .60, .20), (.25, .17, .27), .115, .088),
                elipsoide(q, (.25, .10, .34), (.125, .105, .15)))
    dedos = [elipsoide(q, (.25 + x, .068, z), (.043, .066, .075))
             for x, z in ((-.09, .435), (-.032, .475), (.032, .475), (.09, .435))]
    pata = unir(.035, pata, *dedos)
    muslo = unir(.12,
                 elipsoide(q, (.36, .48, -.34), (.19, .43, .40), rx=-.35),
                 hueso(q, (.40, .52, -.10), (.43, .30, -.02), .19, .13))
    pie = unir(.07, hueso(q, (.46, .11, -.45), (.48, .10, .10), .10, .105),
               elipsoide(q, (.48, .10, .16), (.125, .10, .15)))
    pie = unir(.035, pie, *[elipsoide(q, (.48 + x, .066, z), (.043, .064, .072))
                           for x, z in ((-.088, .255), (-.031, .292), (.031, .292), (.088, .255))])
    d = unir(.13, tronco, hombro)
    d = unir(.10, d, pata)
    d = unir(.11, d, muslo)
    d = unir(.07, d, pie)
    return np.maximum(d, .004 - p[:, 1])


# --- cabeza (local, sin escala) -----------------------------------------------
OJO = V(.107, .062, .196)


def f_cabeza(p):
    q = espejo(p)
    d = unir(.12,
             elipsoide(q, (0, .055, -.03), (.215, .215, .235)),
             elipsoide(q, (.125, -.045, .06), (.115, .125, .15)))
    # puente nasal ancho y largo, el rasgo que hace león y no gato
    nariz = unir(.05, hueso(q, (.030, .125, .13), (.036, -.008, .385), .068, .047),
                 hueso(q, (0, .135, .13), (0, .004, .392), .066, .047))
    d = unir(.075, d, nariz)
    d = unir(.055, d, elipsoide(q, (.092, .122, .182), (.080, .034, .060), rz=.22))
    d = unir(.05, d, elipsoide(q, (.150, .005, .165), (.060, .045, .070), rz=-.4))
    belfo = elipsoide(q, (.062, -.082, .322), (.080, .066, .098))
    d = unir(.045, d, belfo)
    # surco del labio y mejilla
    d = restar(.02, d, hueso(q, (0, -.05, .435), (0, -.15, .41), .006, .008))
    d = restar(.035, d, elipsoide(q, OJO + V(.002, 0, .036), (.051, .033, .036), rz=.16))
    # boca: hueco para la mandíbula
    d = restar(.02, d, elipsoide(q, (0, -.185, .20), (.105, .065, .20)))
    return d


def f_mandibula(p):   # relativo a PALADAR
    q = espejo(p)
    d = unir(.05,
             hueso(q, (.075, -.035, .05), (.028, -.066, .262), .042, .038),
             elipsoide(q, (0, -.084, .262), (.052, .040, .052)))
    return unir(.05, d, elipsoide(q, (0, -.07, .13), (.085, .040, .14)))


def f_oreja(p):
    d = elipsoide(p, (0, .060, 0), (.074, .088, .042))
    return restar(.02, d, elipsoide(p, (0, .068, .040), (.052, .066, .040)))


def f_nariz(p):
    q = espejo(p)
    d = unir(.03, elipsoide(q, (.026, 0, 0), (.036, .024, .024), rz=.25),
             elipsoide(q, (0, -.018, .002), (.022, .028, .021)))
    return restar(.010, d, elipsoide(q, (.034, -.007, .018), (.013, .008, .014), rz=-.5))


def mezcla(c, d, w):
    return c + (d - c) * np.clip(w, 0, 1)[:, None]


def zona(p, c, r):
    return 1 - escalon(.55, 1.15, np.linalg.norm((espejo(p) - V(*c)) / V(*r), axis=1))


def ruido(p, f):
    return (np.sin(p[:, 0] * f + 1.3 * np.sin(p[:, 1] * f * .7)) *
            np.sin(p[:, 1] * f * .8 + 1.7 * np.sin(p[:, 2] * f * .6)) *
            np.cos(p[:, 2] * f * .9))


m_pelo = material('Pelaje', rug=.78, vertices=True)
m_melena = material('Melena', rug=.58, vertices=True)
# hebras: estrías a lo largo de cada mechón (el visor web las repite en su shader)
_n = m_melena.node_tree
_o = _n.nodes.new('ShaderNodeTexWave')
_o.inputs['Scale'].default_value, _o.inputs['Distortion'].default_value = 2.2, 1.5
_u, _b = _n.nodes.new('ShaderNodeUVMap'), _n.nodes.new('ShaderNodeBump')
_b.inputs['Strength'].default_value, _b.inputs['Distance'].default_value = .35, .01
_n.links.new(_u.outputs[0], _o.inputs[0])
_n.links.new(_o.outputs[1], _b.inputs['Height'])
_n.links.new(_b.outputs[0], _n.nodes['Principled BSDF'].inputs['Normal'])
m_manto = material('Manto', rug=.72, vertices=True)
m_oro = material('Oro', '#e8b04a', .24, 1.)
m_gema = material('Granate', '#8d0f24', .08, 0., Coat_Weight=1.)
m_nariz = material('Nariz', '#3a1c18', .38)
m_boca = material('Boca', '#4a1216', .5)
m_bigote = material('Bigotes', '#fff2d8', .5)
m_ojo = material('Ojo', rug=.12, vertices=True, Coat_Weight=1.)
m_parpado = material('Parpado', rug=.7, vertices=True)
m_brillo = material('Brillo', '#ffffff', .1)

raiz = nodo('Aurelio')
cuerpo = nodo('Cuerpo', padre=raiz)
cabeza = nodo('Cabeza', CUELLO, raiz)
cabeza.scale = (ESC,) * 3
mandibula = nodo('Mandibula', PALADAR, cabeza)

fino = 1.5 if RAPIDO else 1.
v, c = piel(f_cuerpo, (-.75, -.02, -1.05), (.75, 2.35, .72), .021 * fino)
col = np.tile(LEONADO, (len(v), 1))
col = mezcla(col, ORO, .5 + .5 * ruido(v, 5))
col = mezcla(col, CREMA, .75 * escalon(.22, .02, np.abs(v[:, 0])) * escalon(.0, .3, v[:, 2]))
col = mezcla(col, CREMA, .55 * escalon(.22, .05, v[:, 1]) * escalon(-.1, .2, v[:, 2]))
col = mezcla(col, COBRE, .5 * escalon(-.3, -.8, v[:, 2]))
o_cuerpo = malla('CuerpoPiel', v, c, m_pelo, cuerpo, col)

v, c = piel(f_cabeza, (-.32, -.30, -.32), (.32, .34, .50), .0095 * fino)
col = np.tile(ORO, (len(v), 1))
col = mezcla(col, LEONADO, .9 * zona(v, (0, .10, .24), (.075, .15, .22)))
col = mezcla(col, COBRE, .5 * zona(v, (0, .24, .08), (.07, .12, .16)))
col = mezcla(col, CREMA, .95 * zona(v, (.07, -.095, .34), (.10, .075, .12)))
col = mezcla(col, CREMA, .85 * zona(v, (.108, .008, .205), (.055, .026, .07)))
col = mezcla(col, CREMA, .6 * zona(v, (.095, .165, .17), (.05, .025, .08)))
col = mezcla(col, OSCURO, .95 * zona(v, OJO, (.062, .036, .07)))
col = mezcla(col, OSCURO, .8 * zona(v, (.052, .030, .262), (.017, .034, .05)))  # lagrimal
col = mezcla(col, OSCURO, .7 * escalon(.010, .002, np.abs(v[:, 0])) * escalon(-.03, -.06, v[:, 1]) * escalon(.34, .38, v[:, 2]))
col = mezcla(col, lineal('#4a1216'), escalon(-.118, -.135, v[:, 1]) * escalon(.10, .07, np.abs(v[:, 0])) * escalon(.02, .06, v[:, 2]))
for fila in range(3):                                  # raíces de los bigotes
    for k in range(4):
        w = V(.068 + .017 * k, -.060 - .022 * fila, 0)
        dd = np.hypot(np.abs(v[:, 0]) - w[0], v[:, 1] - w[1])
        col = mezcla(col, OSCURO, .7 * escalon(.0075, .003, dd) * (v[:, 2] > .30))
o_cabeza = malla('CabezaPiel', v, c, m_pelo, cabeza, col)

v, c = piel(f_mandibula, (-.16, -.16, -.06), (.16, .05, .40), .0095 * fino)
col = np.tile(CREMA, (len(v), 1))
col = mezcla(col, ORO, .8 * escalon(.18, .02, v[:, 2]))
col = mezcla(col, lineal('#5a1a1c'), escalon(-.034, -.026, v[:, 1]))
o_mand = malla('MandibulaPiel', v, c, m_pelo, mandibula, col)

v, c = piel(f_nariz, (-.08, -.06, -.04), (.08, .04, .04), .005 * fino)
o_nariz = malla('Nariz', v + V(0, -.004, .428), c, m_nariz, cabeza)

extra = []
for s, lado in ((-1, 'I'), (1, 'D')):
    # oreja con su propio eje para poder moverse
    e = nodo('Oreja' + lado, (s * .188, .190, .030), cabeza)
    e.rotation_euler = (0, s * .62, s * .30)
    v, c = piel(f_oreja, (-.10, -.05, -.07), (.10, .17, .07), .009 * fino)
    col = np.tile(LEONADO, (len(v), 1))
    col = mezcla(col, lineal('#7a3c22'), zona(v, (0, .066, .03), (.052, .066, .035)))
    col = mezcla(col, OSCURO, .7 * escalon(0, -.03, v[:, 2]))
    extra.append(malla('OrejaPiel' + lado, v, c, m_pelo, e, col))
    # ojo ámbar: iris, aro oscuro y pupila pintados sobre la esfera
    c0 = OJO * V(s, 1, 1)
    g = nodo('Ojo' + lado, c0, cabeza)
    R, n, m = .0425, 40, 48
    vs, cs = [], []
    for i in range(n + 1):
        for j in range(m):
            a, b = np.pi * i / n, 2 * np.pi * j / m
            vs.append((np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)))
    vs = np.array(vs)
    cs = [(i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m)
          for i in range(n) for j in range(m)]
    ang = np.degrees(np.arccos(np.clip(vs[:, 2], -1, 1)))
    col = np.tile(lineal('#f0a51e'), (len(vs), 1))
    col = mezcla(col, lineal('#ffd66b'), escalon(34, 20, ang))
    col = mezcla(col, lineal('#a95a0c'), escalon(38, 48, ang))
    col = mezcla(col, lineal('#1d0c06'), escalon(48, 54, ang))
    col = mezcla(col, lineal('#0a0504'), escalon(19, 15, ang))
    extra.append(malla('OjoGlobo' + lado, vs * R, cs, m_ojo, g, col))
    bri = vs * .0062 + V(-.013, .0145, .0402)
    extra.append(malla('OjoBrillo' + lado, bri, cs, m_brillo, g))
    # párpados: casquetes que giran sobre el ojo
    for nombre, signo in (('Sup', 1), ('Inf', -1)):
        pv = nodo('Parpado' + nombre + lado, c0, cabeza)
        w, cw = [], []
        for i in range(13):
            for j in range(33):
                el, az = np.pi / 2 * i / 12, np.pi * j / 32
                r = R * (1.10 + .05 * (i == 0))
                w.append((np.cos(el) * np.cos(az) * r, signo * np.sin(el) * r, np.cos(el) * np.sin(az) * r))
        w = np.array(w)
        for i in range(12):
            for j in range(32):
                a = i * 33 + j
                cw.append((a, a + 33, a + 34, a + 1) if signo > 0 else (a, a + 1, a + 34, a + 33))
        cc = mezcla(np.tile(ORO if signo > 0 else CREMA, (len(w), 1)), OSCURO,
                    escalon(.016, .004, np.abs(w[:, 1])))
        extra.append(malla('ParpadoPiel' + nombre + lado, w, cw, m_parpado, pv, cc))


# --- melena ----------------------------------------------------------------------
def azar(a, b):
    return rng.uniform(a, b)


def tono(k):
    """k 0 (junto a la cara, dorado) → 1 (borde, caoba)."""
    k = np.clip(k + azar(-.12, .12), 0, 1)
    a = ORO * (1 - k) + COBRE * k if k < .5 else COBRE * (1 - k) * 1.4 + CAOBA * k
    return a


# en la cabeza: anillos alrededor de la cara, del interior al exterior
mel = Melena()
anillos = 7 if not RAPIDO else 5
for k in range(anillos):
    f = k / (anillos - 1)
    n = int(38 + 14 * f)
    for i in range(n):
        th = 2 * np.pi * (i + .5 * (k % 2)) / n + azar(-.05, .05)
        rad = V(np.cos(th), np.sin(th), 0)
        arriba, abajo = max(0, rad[1]), max(0, -rad[1])
        r0 = V(.215 - .03 * f, .215 - .02 * f + .0 * abajo, 0)
        p = rad * r0 + V(0, .03, .055 - .27 * f)
        # deja libres la frente (corona) y las orejas
        if k == 0 and arriba > .55:
            continue
        if k <= 1 and .45 < arriba < .97 and abs(rad[0]) > .3:
            p[2] -= .10
        # las orejas asoman: nada nace pegado a ellas y lo de detrás va echado atrás
        oreja = np.hypot(abs(p[0]) - .178, p[1] - .20) < .085
        if oreja and k <= 3:
            continue
        largo = (.20 + .24 * f) * (1 + .75 * abajo - .22 * arriba) * azar(.85, 1.15)
        d = rad * 1. + V(0, .10 * (1 - abajo), .30 - .75 * f)
        nor = norma(rad * .55 + V(0, 0, 1.))
        t = tono(f)
        mel.poner(p, d, nor, largo, (.036 + .016 * f) * azar(.85, 1.2),
                  .55 + .35 * f + .25 * abs(rad[0]), azar(-.7, .7) + .35 * np.sign(rad[0]),
                  raiz_color=t * .62, punta_color=t * 1.18 + CREMA * .05)
# nuca y coronilla: cubre el cráneo por detrás de la corona
for i in range(150):
    el, az = np.arcsin(azar(-.55, .98)), azar(-1.75, 1.75)
    u = V(np.cos(el) * np.sin(az), np.sin(el), -np.cos(el) * np.cos(az))
    p = V(0, .055, -.03) + u * V(.205, .205, .225)
    if p[2] > -.04 and p[1] > .1:
        continue
    t = tono(.75)
    mel.poner(p, u * .55 + V(0, -.45, -.35), u, azar(.24, .36), azar(.042, .056), .7, azar(-.6, .6),
              raiz_color=t * .65, punta_color=t * 1.2 + CREMA * .04)
o_mel = mel.objeto('MelenaCabeza', m_melena, cabeza)

# barba en la mandíbula
bar = Melena()
for i in range(26):
    x = azar(-.055, .055)
    z = azar(.12, .295)
    t = tono(.12 + .35 * azar(0, 1))
    bar.poner(V(x, -.095, z), V(x * 3, -1, .10 + z * .8), V(0, .1, 1), azar(.11, .19), azar(.016, .024),
              .3, azar(-.6, .6), raiz_color=t * .75, punta_color=t * 1.15, tramos=6)
o_barba = bar.objeto('Barba', m_melena, mandibula)

# en el pecho y la nuca: filas que caen desde el cuello
pec = Melena()
filas = 11 if not RAPIDO else 7
for k in range(filas):
    f = k / (filas - 1)
    n = 34
    for i in range(n):
        th = 2 * np.pi * (i + .5 * (k % 2)) / n + azar(-.06, .06)
        frente = np.cos(th)                       # 1 delante, -1 detrás
        y = 2.0 - f * (.92 if frente > 0 else .50) * (.62 + .38 * abs(frente)) + azar(-.03, .03)
        if frente < .42 and y < 1.80:            # ahí manda el manto
            continue
        u = V(np.sin(th), 0, np.cos(th))
        eje = V(0, y, .06 + .16 * escalon(1.2, 2., y))
        p = proyectar(f_cuerpo, (eje + u * .9)[None], -u[None])[0]
        n0 = gradiente(f_cuerpo, p[None])[0]
        t = tono(.30 + .55 * (1 - f) + (.15 if frente < 0 else 0))
        pec.poner(p - n0 * .02, n0 * .75 + V(0, -.85, 0), n0, azar(.30, .46) * (1.1 if frente > .3 else .95),
                  azar(.044, .062), .75, azar(-.7, .7),
                  raiz_color=t * .6, punta_color=t * 1.2 + CREMA * .04)
o_pecho = pec.objeto('MelenaPecho', m_melena, cuerpo)

# --- cola ------------------------------------------------------------------------
from mathutils import Vector  # noqa: E402
ctrl = [(.10, .16, -.92), (.42, .10, -1.08), (.80, .075, -.80), (.93, .07, -.30), (.86, .07, .18), (.70, .08, .50)]


def curva(t):
    P = np.array([ctrl[0]] + ctrl + [ctrl[-1]], float)
    x = min(t * (len(ctrl) - 1), len(ctrl) - 1 - 1e-6)
    i, u = int(x), x - int(x)
    a, b, c_, d_ = P[i:i + 4]
    return .5 * (2 * b + (c_ - a) * u + (2 * a - 5 * b + 4 * c_ - d_) * u * u + (3 * b - a - 3 * c_ + d_) * u**3)


vs, cs, tt = [], [], []
for i in range(61):
    t = i / 60
    p, d = curva(t), norma(curva(min(1, t + .01)) - curva(max(0, t - .01)))
    l = norma(np.cross(d, V(0, 1, 0)))
    up = np.cross(l, d)
    r = .062 - .024 * t
    for j in range(12):
        a = 2 * np.pi * j / 12
        vs.append(p + (l * np.cos(a) + up * np.sin(a)) * r)
        tt.append(t)
    if i < 60:
        cs += [(i * 12 + j, i * 12 + (j + 1) % 12, (i + 1) * 12 + (j + 1) % 12, (i + 1) * 12 + j) for j in range(12)]
tt = np.array(tt)
o_cola = malla('Cola', np.array(vs), cs, m_pelo, cuerpo, mezcla(np.tile(LEONADO, (len(vs), 1)), ORO, tt),
               np.stack([tt * 0, tt], 1))
borla = Melena()
pt, dt = curva(.97), norma(curva(1.) - curva(.95))
for i in range(46):
    a = azar(0, 2 * np.pi)
    l = norma(np.cross(dt, V(0, 1, 0)))
    o = l * np.cos(a) + V(0, 1, 0) * max(np.sin(a), -.2)
    t = tono(.75)
    borla.poner(pt + o * .02 - dt * azar(0, .06), dt + o * .55, o + V(0, .3, 0), azar(.16, .27), azar(.022, .032), .12,
                azar(-.5, .5), raiz_color=t * .7, punta_color=t * 1.1, tramos=6)
borla.v = [np.maximum(q, [-9, .012, -9]) for q in borla.v]
for q in borla.uv:
    q[:, 1] = 1
o_borla = borla.objeto('Borla', m_melena, cuerpo)

# --- bigotes ---------------------------------------------------------------------
big = Melena()
for s in (-1, 1):
    for fila in range(3):
        for k in range(3):
            p = V(s * (.085 + .017 * k), -.060 - .022 * fila, .375 - .02 * k)
            big.poner(p, V(s, .12 - .16 * fila, .25 - .1 * k), V(0, 1, 0), azar(.16, .23), .0016, .18, 0.,
                      raiz_color=CREMA, punta_color=CREMA, tramos=7, lados=4)
o_big = big.objeto('Bigotes', m_bigote, cabeza)

# --- corona ----------------------------------------------------------------------
corona = nodo('Corona', (0, .206, .030), cabeza)
corona.rotation_euler = (-.20, 0, 0)
N, M = 192, 14
RX, RZ = .172, .180


def perfil(th):
    p = np.abs(np.cos(4 * th)) ** 5
    frente = np.exp(-(np.angle(np.exp(1j * (th - np.pi / 2))) / .3) ** 2)
    return .036 + p * (.052 + .038 * frente)


vs, cs = [], []
for cara_, g_ in ((0, .0045), (1, -.0045)):
    for i in range(N):
        th = 2 * np.pi * i / N
        for j in range(M):
            h = perfil(th) * j / (M - 1)
            r = 1 + .22 * h / .1 * .5
            vs.append(((RX * r + g_) * np.cos(th), h, (RZ * r + g_) * np.sin(th)))
for i in range(N):
    i2 = (i + 1) % N
    for j in range(M - 1):
        a, b, c1, d1 = i * M + j, i2 * M + j, i2 * M + j + 1, i * M + j + 1
        cs += [(a, d1, c1, b), tuple(x + N * M for x in (a, b, c1, d1))]
    for j, inv in ((0, 0), (M - 1, 1)):
        q = (i * M + j, i2 * M + j, i2 * M + j + N * M, i * M + j + N * M)
        cs.append(q[::-1] if inv else q)
o_cor = malla('CoronaAro', np.array(vs), cs, m_oro, corona)


def bola(nombre, p, r, mat, esc=(1, 1, 1)):
    f = lambda q: elipsoide(q, (0, 0, 0), V(*esc) * r)  # noqa: E731
    lim = r * max(esc) * 1.2
    v, c = piel(f, (-lim,) * 3, (lim,) * 3, r / 4.5)
    return malla(nombre, v + p, c, mat, corona)


def aro(y, r, g):
    v, c = [], []
    for i in range(96):
        a = 2 * np.pi * i / 96
        for j in range(8):
            b = 2 * np.pi * j / 8
            v.append(((r + g * np.cos(b)) * np.cos(a), y + g * np.sin(b), (r + g * np.cos(b)) * np.sin(a)))
            c.append((i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) % 96 * 8 + (j + 1) % 8, (i + 1) % 96 * 8 + j))
    return malla('CoronaCordon', np.array(v), c, m_oro, corona)


cor = [o_cor, aro(.004, .176, .0065), aro(.036, .182, .0045)]
for i in range(8):
    th = 2 * np.pi * i / 8
    h = perfil(th)
    r = RX * (1 + 1.1 * h) + .003
    cor.append(bola('CoronaPerla', V(r * np.cos(th), h + .006, r * np.sin(th)), .0105, m_oro))
    u = V(np.cos(th), 0, np.sin(th))
    if i != 2:
        cor.append(bola('CoronaGema', u * .180 + V(0, .020, 0), .0092, m_gema))
cor.append(bola('CoronaGema', V(0, .047, .189), .0165, m_gema, (.85, 1.25, .6)))

bpy.context.view_layer.update()

# --- manto: tela simulada en Blender sobre el cuerpo --------------------------------
nu, nv = (90, 80) if not RAPIDO else (60, 56)
us, vs_ = np.linspace(-1, 1, nu), np.linspace(0, 1, nv)
P = []
for b in vs_:
    for a in us:
        fi = a * 1.98                                       # desde la espalda
        rr = .40 + 1.75 * b + .55 * b * np.cos(fi / 2) ** 4
        alto = 1.83 - .16 * abs(a) - .20 * b
        P.append((np.sin(fi) * rr * (1 - .10 * b), alto + .02 * np.sin(a * 40) * b, .06 - np.cos(fi) * rr * 1.08))
P = np.array(P)
q = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]
uv = np.stack([np.tile((us + 1) / 2, nv), np.repeat(vs_, nu)], 1)
manto = malla('Manto', P, q, m_manto, cuerpo, np.tile(lineal('#7d1226'), (len(P), 1)), uv)
suelo_v = V(0, -.0, 0) + np.array([(-4, 0, -4), (4, 0, -4), (4, 0, 4), (-4, 0, 4)], float)
suelo = malla('SueloTemporal', suelo_v, [(3, 2, 1, 0)])
for o, g in ((o_cuerpo, .03), (suelo, .012)):
    md = o.modifiers.new('Choque', 'COLLISION')
    o.collision.thickness_outer = g
    o.collision.cloth_friction = 12
pin = manto.vertex_groups.new(name='Cuello')
pin.add(list(range(nu * 2)), 1., 'REPLACE')
cl = manto.modifiers.new('Tela', 'CLOTH')
s = cl.settings
s.quality, s.mass, s.air_damping = 8, .5, 2.
s.tension_stiffness = s.compression_stiffness = 25
s.shear_stiffness, s.bending_stiffness = 12, 2.5
s.vertex_group_mass = 'Cuello'
cl.collision_settings.collision_quality = 4
cl.collision_settings.distance_min = .012
cl.collision_settings.use_self_collision = not RAPIDO
cl.collision_settings.self_distance_min = .010
esc = bpy.context.scene
fin = 75
esc.frame_end = fin
cl.point_cache.frame_end = fin
for k in range(1, fin + 1):
    esc.frame_set(k)
dg = bpy.context.evaluated_depsgraph_get()
me = manto.evaluated_get(dg).to_mesh()
Q = np.array([v.co for v in me.vertices])
manto.modifiers.clear()
manto.data.vertices.foreach_set('co', Q.astype('f4').ravel())
manto.data.update()
o_cuerpo.modifiers.clear()
bpy.data.objects.remove(suelo)
esc.frame_set(1)
# borde bordado en oro, pintado por vértice; el detalle fino lo añade el visor con las UV
borde = np.maximum(escalon(.952, .962, np.abs(uv[:, 0] * 2 - 1)), escalon(.955, .965, uv[:, 1]))
cm = mezcla(np.tile(lineal('#7d1226'), (len(P), 1)), lineal('#d9a03c'), borde)
manto.data.color_attributes['Color'].data.foreach_set('color', np.c_[cm, np.ones(len(cm))].astype('f4').ravel())
md = manto.modifiers.new('Grosor', 'SOLIDIFY')
md.thickness, md.offset = .014, 1
bpy.context.view_layer.objects.active = manto
manto.select_set(True)
bpy.ops.object.modifier_apply(modifier='Grosor')
manto.data.polygons.foreach_set('use_smooth', [True] * len(manto.data.polygons))
bpy.context.view_layer.update()

# --- sombreado y entrega --------------------------------------------------------------
sombra_en_vertices([o_cuerpo, o_cabeza, o_mand, o_mel, o_barba, o_pecho, manto, o_cola, o_borla,
                    *[o for o in extra if o.name.startswith('OrejaPiel')]], rayos=8 if RAPIDO else 20)
print('vértices', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH'))
os.makedirs(SALIDA, exist_ok=True)
if not RAPIDO:
    bpy.ops.export_scene.gltf(filepath=os.path.join(SALIDA, 'aurelio.glb'), export_format='GLB', export_yup=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_animations=False, export_cameras=False, export_lights=False)
    print('glb', os.path.getsize(os.path.join(SALIDA, 'aurelio.glb')) // 1024, 'KB')

# --- estudio para previas y para abrir en Blender ---------------------------------------
for n in ('I', 'D'):
    bpy.data.objects['ParpadoSup' + n].rotation_euler = (-.52, 0, 0)
    bpy.data.objects['ParpadoInf' + n].rotation_euler = (.50, 0, 0)
piso = malla('Estudio', suelo_v * 4, [(3, 2, 1, 0)], material('Piso', '#6b4a3a', .8))
w = bpy.data.worlds.new('Cielo')
esc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .42, .38, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = .55


def foco(pos, tipo, e, col, tam):
    l = bpy.data.lights.new('Luz', tipo)
    l.energy, l.color = e, col
    l.size = tam
    o = bpy.data.objects.new('Luz', l)
    o.location = a_blender(V(*pos))
    o.rotation_euler = (a_blender(V(0, 1.3, 0)) - a_blender(V(*pos))).__class__ and \
        (Vector(a_blender(V(0, 1.3, 0))) - o.location).to_track_quat('-Z', 'Y').to_euler()
    esc.collection.objects.link(o)


foco((3, 4, 4), 'AREA', 330, (1, .84, .64), 1.6)
foco((-3, 3.5, -3.5), 'AREA', 420, (1, .55, .28), 1.5)
cam = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara'))
esc.collection.objects.link(cam)
esc.camera = cam


def encuadre(pos, mira, lente):
    cam.location = a_blender(V(*pos))
    cam.rotation_euler = (Vector(a_blender(V(*mira))) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lente


encuadre((1.7, 1.7, 5.4), (0, 1.25, 0), 50)
if not RAPIDO:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(AQUI, 'aurelio.blend')), compress=True)
if PREVIA:
    os.makedirs(PREVIA, exist_ok=True)
    esc.render.engine = 'CYCLES'
    esc.cycles.samples = 20
    esc.cycles.use_denoising = True
    esc.render.resolution_x = esc.render.resolution_y = 640
    esc.view_settings.view_transform = 'AgX'
    for n, a in {'cuerpo': ((1.7, 1.7, 5.4), (0, 1.2, 0), 50), 'cara': ((.35, 2.2, 3.0), (0, 2.08, .3), 62),
                 'perfil': ((-4.6, 1.9, 1.6), (0, 1.25, -.1), 45), 'espalda': ((2.6, 2.4, -4.6), (0, 1.1, -.2), 45)}.items():
        encuadre(*a)
        esc.render.filepath = os.path.join(PREVIA, n + '.png')
        bpy.ops.render.render(write_still=True)
