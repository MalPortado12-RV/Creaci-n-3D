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

ORO, CREMA, LEONADO = lineal('#d9983f'), lineal('#f3d9a8'), lineal('#bd7a30')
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
    pata = unir(.022, pata, *dedos)
    muslo = unir(.12,
                 elipsoide(q, (.36, .48, -.34), (.19, .43, .40), rx=-.35),
                 hueso(q, (.40, .52, -.10), (.43, .30, -.02), .19, .13))
    pie = unir(.07, hueso(q, (.46, .11, -.45), (.48, .10, .10), .10, .105),
               elipsoide(q, (.48, .10, .16), (.125, .10, .15)))
    pie = unir(.022, pie, *[elipsoide(q, (.48 + x, .066, z), (.043, .064, .072))
                           for x, z in ((-.088, .255), (-.031, .292), (.031, .292), (.088, .255))])
    d = unir(.13, tronco, hombro)
    d = unir(.10, d, pata)
    d = unir(.11, d, muslo)
    d = unir(.07, d, pie)
    return np.maximum(d, .004 - p[:, 1])


# --- cabeza (local, sin escala) -----------------------------------------------
OJO = V(.106, .060, .203)


def f_cabeza(p):
    q = espejo(p)
    d = unir(.12,
             elipsoide(q, (0, .055, -.03), (.215, .215, .235)),
             elipsoide(q, (.112, -.050, .055), (.102, .128, .150)))
    # puente nasal ancho y largo, el rasgo que hace león y no gato
    nariz = unir(.05, hueso(q, (.030, .125, .13), (.036, -.008, .385), .068, .047),
                 hueso(q, (0, .135, .13), (0, .004, .392), .066, .047))
    d = unir(.075, d, nariz)
    d = unir(.085, d, elipsoide(q, (.082, .126, .180), (.070, .030, .060), rz=.30))
    d = unir(.065, d, elipsoide(q, (.143, .004, .150), (.064, .034, .100), rz=.36))
    d = restar(.05, d, elipsoide(q, (.182, -.074, .205), (.058, .040, .092), rz=.34))
    # quijada ancha y recta
    d = unir(.05, d, elipsoide(q, (.110, -.135, .085), (.062, .048, .115)))
    belfo = elipsoide(q, (.064, -.084, .322), (.080, .062, .104))
    d = unir(.045, d, belfo)
    # surco del labio y mejilla
    d = restar(.02, d, hueso(q, (0, -.04, .44), (0, -.15, .42), .007, .010))
    d = restar(.035, d, elipsoide(q, OJO + V(.002, 0, .036), (.054, .034, .036), rz=.20))
    # boca: hueco para la mandíbula
    d = restar(.02, d, elipsoide(q, (0, -.178, .20), (.098, .052, .205)))
    return d


def f_mandibula(p):   # relativo a PALADAR
    q = espejo(p)
    d = unir(.05,
             hueso(q, (.075, -.035, .05), (.034, -.050, .270), .042, .040),
             elipsoide(q, (0, -.062, .300), (.058, .046, .050)))
    d = unir(.05, d, elipsoide(q, (0, -.055, .15), (.080, .046, .15)))
    return np.maximum(d, q[:, 1] + .026 + .05 * np.maximum(q[:, 2] - .28, 0))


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
col = mezcla(col, CAOBA * .8, escalon(1.18, 1.38, v[:, 1]))      # bajo la melena, tono de melena
o_cuerpo = malla('CuerpoPiel', v, c, m_pelo, cuerpo, col)

v, c = piel(f_cabeza, (-.32, -.30, -.32), (.32, .34, .50), .0095 * fino)
col = np.tile(ORO, (len(v), 1))
col = mezcla(col, LEONADO, .9 * zona(v, (0, .10, .24), (.075, .15, .22)))
col = mezcla(col, COBRE, .5 * zona(v, (0, .24, .08), (.07, .12, .16)))
col = mezcla(col, CREMA, .95 * zona(v, (.07, -.095, .34), (.10, .075, .12)))
col = mezcla(col, CREMA, .9 * zona(v, (.112, .012, .215), (.066, .020, .08)))
col = mezcla(col, CREMA, .45 * zona(v, (.100, .108, .20), (.050, .012, .08)))
ceja = np.abs(v[:, 1] - .118 - .34 * (np.abs(v[:, 0]) - .085)) / .014
col = mezcla(col, COBRE, .5 * escalon(1.2, .3, ceja) * escalon(.035, .055, np.abs(v[:, 0])) * escalon(.175, .13, np.abs(v[:, 0])) * (v[:, 2] > .12))
hueco = zona(v, (.165, -.055, .19), (.055, .026, .09))
col = mezcla(col, LEONADO, .7 * hueco)
col = mezcla(col, OSCURO, .95 * zona(v, OJO + V(.002, .001, 0), (.055, .034, .07)))
col = mezcla(col, OSCURO, .75 * zona(v, (.057, .030, .262), (.013, .026, .05)))  # lagrimal
col = mezcla(col, OSCURO, .7 * escalon(.010, .002, np.abs(v[:, 0])) * escalon(-.03, -.06, v[:, 1]) * escalon(.34, .38, v[:, 2]))
col = mezcla(col, lineal('#4a1216'), escalon(-.122, -.138, v[:, 1]) * escalon(.10, .07, np.abs(v[:, 0])) * escalon(.02, .06, v[:, 2]))
for fila in range(3):                                  # raíces de los bigotes
    for k in range(4):
        w = V(.068 + .017 * k, -.060 - .022 * fila, 0)
        dd = np.hypot(np.abs(v[:, 0]) - w[0], v[:, 1] - w[1])
        col = mezcla(col, OSCURO, .7 * escalon(.0075, .003, dd) * (v[:, 2] > .30))
o_cabeza = malla('CabezaPiel', v, c, m_pelo, cabeza, col)

v, c = piel(f_mandibula, (-.16, -.16, -.06), (.16, .05, .40), .0095 * fino)
col = np.tile(CREMA, (len(v), 1))
col = mezcla(col, ORO, .8 * escalon(.18, .02, v[:, 2]))
col = mezcla(col, lineal('#5a1a1c'), escalon(-.034, -.028, v[:, 1]))
o_mand = malla('MandibulaPiel', v, c, m_pelo, mandibula, col)

v, c = piel(f_nariz, (-.08, -.06, -.04), (.08, .04, .04), .005 * fino)
o_nariz = malla('Nariz', v + V(0, -.004, .428), c, m_nariz, cabeza)

extra = []
for s, lado in ((-1, 'I'), (1, 'D')):
    # oreja con su propio eje para poder moverse
    e = nodo('Oreja' + lado, (s * .188, .190, .030), cabeza)
    e.rotation_euler = (0, s * .62, s * .42)
    e.scale = (.84,) * 3
    v, c = piel(f_oreja, (-.10, -.05, -.07), (.10, .17, .07), .009 * fino)
    col = np.tile(LEONADO, (len(v), 1))
    col = mezcla(col, lineal('#7a3c22'), zona(v, (0, .066, .03), (.052, .066, .035)))
    col = mezcla(col, OSCURO, .7 * escalon(0, -.03, v[:, 2]))
    extra.append(malla('OrejaPiel' + lado, v, c, m_pelo, e, col))
    # ojo ámbar: iris, aro oscuro y pupila pintados sobre la esfera
    c0 = OJO * V(s, 1, 1)
    g = nodo('Ojo' + lado, c0, cabeza)
    R, n, m = .0455, 56, 96
    vs, cs = [], []
    for i in range(n + 1):
        for j in range(m):
            a, b = np.pi * i / n, 2 * np.pi * j / m
            vs.append((np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)))
    vs = np.array(vs)
    cs = [(i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m)
          for i in range(n) for j in range(m)]
    ang = np.degrees(np.arccos(np.clip(vs[:, 2], -1, 1)))
    col = np.tile(lineal('#d98312'), (len(vs), 1))
    col = mezcla(col, lineal('#f6bd45'), escalon(38, 24, ang))
    az = np.arctan2(vs[:, 1], vs[:, 0])
    fibra = .5 + .5 * np.sin(az * 31 + 2 * np.sin(az * 7)) * np.sin(az * 17 + 1)
    col = mezcla(col, lineal('#9a4a08'), .75 * fibra * escalon(20, 30, ang))
    col = mezcla(col, lineal('#a95a0c'), escalon(40, 52, ang))
    col = mezcla(col, lineal('#1d0c06'), escalon(52, 58, ang))
    col = mezcla(col, lineal('#0a0504'), escalon(23, 19.5, ang))
    extra.append(malla('OjoGlobo' + lado, vs * R, cs, m_ojo, g, col))
    bri = vs * .0062 + V(-.013, .0165, .0428)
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
        cc = mezcla(np.tile(LEONADO * .8 if signo > 0 else CREMA * .7, (len(w), 1)), OSCURO,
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
    n = int(52 + 18 * f)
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
        mel.poner(p, d, nor, largo, (.027 + .013 * f) * azar(.7, 1.3),
                  .55 + .35 * f + .25 * abs(rad[0]), azar(-.7, .7) + .35 * np.sign(rad[0]),
                  raiz_color=t * .62, punta_color=t * 1.18 + CREMA * .05)
# nuca y coronilla: cubre el cráneo por detrás de la corona
for i in range(230):
    el, az = np.arcsin(azar(-.55, .98)), azar(-1.75, 1.75)
    u = V(np.cos(el) * np.sin(az), np.sin(el), -np.cos(el) * np.cos(az))
    p = V(0, .055, -.03) + u * V(.205, .205, .225)
    if p[2] > -.04 and p[1] > .1:
        continue
    t = tono(.75)
    mel.poner(p, u * .55 + V(0, -.45, -.35), u, azar(.24, .36), azar(.030, .044), .7, azar(-.6, .6),
              raiz_color=t * .65, punta_color=t * 1.2 + CREMA * .04)
o_mel = mel.objeto('MelenaCabeza', m_melena, cabeza)

# barba en la mandíbula
bar = Melena()
for i in range(48):
    x = azar(-.052, .052)
    z = azar(.12, .315)
    t = tono(.12 + .35 * azar(0, 1))
    bar.poner(V(x, -.085, z), V(x * 3, -1, .10 + z * .8), V(0, .1, 1), azar(.11, .19), azar(.011, .018),
              .3, azar(-.6, .6), raiz_color=t * .75, punta_color=t * 1.15, tramos=6)
o_barba = bar.objeto('Barba', m_melena, mandibula)

# en el pecho y la nuca: filas que caen desde el cuello
pec = Melena()
filas = 11 if not RAPIDO else 7
for k in range(filas):
    f = k / (filas - 1)
    n = 46
    for i in range(n):
        th = 2 * np.pi * (i + .5 * (k % 2)) / n + azar(-.06, .06)
        frente = np.cos(th)                       # 1 delante, -1 detrás
        # delante nacen más abajo: si no, atraviesan la mejilla al inclinar la cabeza
        y = 2.0 - .24 * escalon(-.15, .35, frente) - f * (.70 if frente > 0 else .50) * (.62 + .38 * abs(frente)) + azar(-.03, .03)
        if frente < .42 and y < 1.80:            # ahí manda el manto
            continue
        u = V(np.sin(th), 0, np.cos(th))
        eje = V(0, y, .06 + .16 * escalon(1.2, 2., y))
        p = proyectar(f_cuerpo, (eje + u * .9)[None], -u[None])[0]
        n0 = gradiente(f_cuerpo, p[None])[0]
        t = tono(.30 + .55 * (1 - f) + (.15 if frente < 0 else 0))
        pec.poner(p - n0 * .02, n0 * (.75 if y < 1.62 or frente < 0 else .35) + V(0, -.85, 0), n0, azar(.30, .46) * (1.1 if frente > .3 else .95),
                  azar(.030, .050), .75, azar(-.7, .7),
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

# --- colmillos, lengua y garras ----------------------------------------------------
m_marfil = material('Marfil', '#f4e6c8', .28)
m_garra = material('Garra', '#3b241a', .32)
m_lengua = material('Lengua', '#b4505a', .4)


def punta(nombre, base, dire, largo, r, mat, padre):
    d = norma(V(*dire))
    l = norma(np.cross(d, V(1, .1, 0)))
    m = np.cross(l, d)
    vs, cs = [], []
    for i in range(9):
        t = i / 8
        for j in range(10):
            a = 2 * np.pi * j / 10
            vs.append(V(*base) + d * largo * t + V(0, -1, 0) * largo * .22 * t * t +
                      (l * np.cos(a) + m * np.sin(a)) * r * (1 - t ** 1.6 * .97))
            if i < 8:
                cs.append((i * 10 + j, i * 10 + (j + 1) % 10, i * 10 + 10 + (j + 1) % 10, i * 10 + 10 + j))
    return malla(nombre, np.array(vs), cs, mat, padre)


for s in (-1, 1):
    punta('Colmillo', (s * .046, -.120, .362), (0, -1, .05), .016, .0095, m_marfil, cabeza)
    punta('ColmilloInf', (s * .034, -.040, .305), (0, 1, .05), .030, .0085, m_marfil, mandibula)
    for x, z in ((-.09, .435), (-.032, .475), (.032, .475), (.09, .435)):
        punta('Garra', (s * (.25 + x), .070, z + .062), (0, -.12, 1), .042, .0125, m_garra, cuerpo)
    for x, z in ((-.088, .255), (-.031, .292), (.031, .292), (.088, .255)):
        punta('Garra', (s * (.48 + x), .068, z + .060), (0, -.12, 1), .040, .012, m_garra, cuerpo)
v, c = piel(lambda p: restar(.02, elipsoide(p, (0, -.030, .17), (.046, .018, .125)), elipsoide(p, (0, -.008, .19), (.006, .014, .12))),
            (-.06, -.06, .02), (.06, .01, .32), .008)
malla('Lengua', v, c, m_lengua, mandibula)

# --- pelaje para render: hebras reales, no viajan a la página web ---------------------
if '--sin-pelo' not in sys.argv:
    q_ = .35 if RAPIDO else 1.
    m_hebra, m_hebra_larga = material_pelo('Hebra corta', .38), material_pelo('Hebra larga', .34, .6)

    def flujo_cara(p):
        d = norma(p - V(0, -.03, .46))
        d[:, 1] += .25 * escalon(.0, .15, p[:, 1])
        return d

    def cara_vale(p):
        r = espejo(p)
        ojo = np.linalg.norm((r - OJO - V(0, 0, .02)) / V(.058, .040, .07), axis=1) > 1
        boca_ = ~((p[:, 1] < -.118) & (np.abs(p[:, 0]) < .095) & (p[:, 2] > .03) & (p[:, 2] < .41))
        nar = np.linalg.norm((p - V(0, -.012, .425)) / V(.066, .046, .05), axis=1) > 1
        return ojo & boca_ & nar

    def largo_cara(p):
        return .013 + .024 * escalon(.36, .02, p[:, 2])

    pelo_corto('Pelo cara', o_cabeza, f_cabeza, int(110000 * q_), flujo_cara, largo_cara, m_hebra, rng, .00075, cara_vale)
    pelo_corto('Pelo menton', o_mand, f_mandibula, int(16000 * q_), lambda p: V(0, -.8, -.5) + p * 0,
               lambda p: .022 + 0 * p[:, 0], m_hebra, rng, .00075, lambda p: p[:, 1] < -.040)
    pelo_corto('Pelo cuerpo', o_cuerpo, f_cuerpo, int(150000 * q_),
               lambda p: V(0, -1, .1) + V(0, .9, 1.2) * escalon(.16, .08, p[:, 1])[:, None],
               lambda p: .018 + .030 * escalon(.1, .7, p[:, 1]), m_hebra, rng, .0013)
    for o in extra:
        if o.name.startswith('OrejaPiel'):
            pelo_corto('Pelo ' + o.name, o, f_oreja, int(12000 * q_), lambda p: V(0, 1, .15) + p * 0,
                       lambda p: .020 + 0 * p[:, 0], m_hebra, rng, .00075)
    h_ = 16 if RAPIDO else 64
    pelo_largo('Pelo melena', mel, h_, m_hebra_larga, cabeza, rng, .00105)
    pelo_largo('Pelo pecho', pec, h_, m_hebra_larga, cuerpo, rng, .0013)
    pelo_largo('Pelo barba', bar, h_, m_hebra_larga, mandibula, rng, .0008)
    pelo_largo('Pelo borla', borla, h_, m_hebra_larga, cuerpo, rng)

# --- sombreado y entrega --------------------------------------------------------------
sombra_en_vertices([o_cuerpo, o_cabeza, o_mand, o_mel, o_barba, o_pecho, manto, o_cola, o_borla,
                    *[o for o in extra if o.name.startswith('OrejaPiel')]], rayos=8 if RAPIDO else 20)
print('vértices', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH'))
os.makedirs(SALIDA, exist_ok=True)
if not RAPIDO:
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        o.select_set(o.type != 'CURVES')
    bpy.ops.export_scene.gltf(use_selection=True, filepath=os.path.join(SALIDA, 'aurelio.glb'), export_format='GLB', export_yup=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_animations=False, export_cameras=False, export_lights=False)
    print('glb', os.path.getsize(os.path.join(SALIDA, 'aurelio.glb')) // 1024, 'KB')

# --- estudio para previas y para abrir en Blender ---------------------------------------
for n in ('I', 'D'):
    bpy.data.objects['ParpadoSup' + n].rotation_euler = (-.66, 0, .10 if n == 'D' else -.10)
    bpy.data.objects['ParpadoInf' + n].rotation_euler = (.50, 0, .10 if n == 'D' else -.10)
    bpy.data.objects['Ojo' + n].rotation_euler = (0, 0, -.03 if n == 'D' else .03)
for m, k in ((m_melena, .35), (m_pelo, .8)):          # bajo el pelo, la escultura es solo relleno
    t = m.node_tree
    mz = t.nodes.new('ShaderNodeHueSaturation')
    mz.inputs['Value'].default_value = k
    en = t.nodes['Principled BSDF'].inputs['Base Color']
    t.links.new(en.links[0].from_socket, mz.inputs['Color'])
    t.links.new(mz.outputs[0], en)
m_manto.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .15
piso = malla('Estudio', suelo_v * 4, [(3, 2, 1, 0)], material('Piso', '#5b3327', .55))
malla('Fondo', np.array([(-30, -1, -3.2), (30, -1, -3.2), (30, 20, -3.2), (-30, 20, -3.2)], float), [(0, 1, 2, 3)],
      material('Fondo', '#4a141c', .9))
rayos, caras_ = [], []
for i in range(32):
    a, L = 2 * np.pi * i / 32, (.42 if i % 2 else .68)
    u, w_ = V(np.sin(a), np.cos(a), 0), V(np.cos(a), -np.sin(a), 0)
    n_ = len(rayos)
    rayos += [u * 1.16 - w_ * .06, u * 1.16 + w_ * .06, u * (1.16 + L), u * (1.16 + L * .3) + V(0, 0, .05)]
    caras_ += [(n_, n_ + 3, n_ + 2), (n_ + 3, n_ + 1, n_ + 2), (n_, n_ + 1, n_ + 3)]
halo = malla('Halo', np.array(rayos) + V(0, 2.2, -2.6), caras_, m_oro)
halo.data.polygons.foreach_set('use_smooth', [False] * len(halo.data.polygons))
bpy.ops.mesh.primitive_torus_add(major_radius=1.1, minor_radius=.035, major_segments=128, location=a_blender(V(0, 2.2, -2.6)),
                                 rotation=(np.pi / 2, 0, 0))
bpy.context.object.data.materials.append(m_oro)
bpy.ops.object.shade_smooth()
w = bpy.data.worlds.new('Cielo')
esc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.60, .46, .42, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = .55


def foco(pos, tipo, e, col, tam):
    l = bpy.data.lights.new('Luz', tipo)
    l.energy, l.color = e, col
    if tipo == 'SPOT':
        l.spot_size, l.spot_blend, l.shadow_soft_size = 1.0, .8, tam / 3
    else:
        l.size = tam
    o = bpy.data.objects.new('Luz', l)
    o.location = a_blender(V(*pos))
    o.rotation_euler = (a_blender(V(0, 1.3, 0)) - a_blender(V(*pos))).__class__ and \
        (Vector(a_blender(V(0, 1.3, 0))) - o.location).to_track_quat('-Z', 'Y').to_euler()
    esc.collection.objects.link(o)


foco((3, 4, 4), 'AREA', 430, (1, .87, .70), 1.8)
foco((-3.2, 3.8, -2.2), 'SPOT', 1700, (1, .60, .32), 1.4)
foco((3.4, 3.2, -2.0), 'SPOT', 800, (1, .72, .5), 1.2)
cam = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara'))
esc.collection.objects.link(cam)
esc.camera = cam


def encuadre(pos, mira, lente):
    cam.location = a_blender(V(*pos))
    cam.rotation_euler = (Vector(a_blender(V(*mira))) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lente


encuadre((.75, 2.15, 4.3), (.02, 1.93, .1), 62)
if not RAPIDO:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(AQUI, 'aurelio.blend')), compress=True)
if PREVIA:
    os.makedirs(PREVIA, exist_ok=True)
    esc.render.engine = 'CYCLES'
    esc.cycles.samples = 20
    esc.cycles.use_denoising = True
    esc.render.resolution_x = esc.render.resolution_y = 640
    esc.view_settings.view_transform = 'AgX'
    for n, a in {'cuerpo': ((1.7, 1.7, 5.4), (0, 1.2, 0), 50), 'cara': ((0, 2.14, 3.3), (0, 2.12, .3), 72),
                 'perfil': ((-3.6, 2.2, 2.0), (0, 1.95, .2), 70), 'patas': ((1.9, 2.25, 2.7), (0, 2.12, .3), 72)}.items():
        encuadre(*a)
        esc.render.filepath = os.path.join(PREVIA, n + '.png')
        bpy.ops.render.render(write_still=True)
