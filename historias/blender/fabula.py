"""Reparto de «El dragón sin fuego»: chispa, luna, mono, alien y robot.

Uso: python fabula.py NOMBRE     -> src/personajes/fabula/NOMBRE.glb y blender/fabula/NOMBRE.blend
"""
import os
import sys
import numpy as np
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from esculpir import (V, norma, lineal, escalon, elipsoide, esfera, hueso, unir, piel, malla, nodo,  # noqa: E402
                      material, Melena, sombra_en_vertices, a_blender)

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(AQUI, '..', 'src', 'personajes', 'fabula')
QUIEN = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(5)
raiz = nodo(QUIEN)
PIV, N = {None: V(0, 0, 0)}, {None: raiz}
sombreados = []


def hueco(nombre, piv, padre=None):
    N[nombre] = nodo(nombre, V(*piv) - PIV[padre], N[padre])
    PIV[nombre] = V(*piv)
    return N[nombre]


def E(c, r, **k):
    return lambda p: elipsoide(p, c, r, **k)


def H(a, b, ra, rb):
    return lambda p: hueso(p, a, b, ra, rb)


def S(c, r):
    return lambda p: esfera(p, c, r)


def caja(c, h, r):
    def f(p):
        q = np.abs(p - V(*c)) - (V(*h) - r)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return f


def anillo(c, R, r, eje=2):
    def f(p):
        q = p - V(*c)
        a = q[:, eje]
        b = np.linalg.norm(np.delete(q, eje, 1), axis=1)
        return np.hypot(b - R, a) - r
    return f


def dos(*partes):
    """Repite cada parte en espejo (x -> -x)."""
    return [(lambda p, f=f: f(np.c_[np.abs(p[:, 0]), p[:, 1:]]), c) for f, c in partes]


def pieza(nombre, partes, mat, donde=None, k=.05, paso=.012, filo=.006):
    """Une partes (campo, color) en una sola piel; cada zona toma el color de su parte más cercana."""
    fs = [f for f, _ in partes]
    cs = np.array([lineal(c) for _, c in partes])

    def f(p):
        return unir(k, *[g(p) for g in fs])
    g = np.linspace(-1.6, 1.6, 41) * (4 if QUIEN == 'robot' else 1)
    q = np.stack(np.meshgrid(g, g + g[-1] * .8, g, indexing='ij'), -1).reshape(-1, 3)
    m = q[f(q) < (g[1] - g[0]) * .95]
    v, c = piel(f, m.min(0) - (g[1] - g[0]), m.max(0) + (g[1] - g[0]), paso)
    d = np.stack([h(v) for h in fs], 1)
    w = np.exp(-(d - d.min(1, keepdims=True)) / filo)
    col = (w @ cs) / w.sum(1, keepdims=True)
    o = malla(nombre, v - PIV[donde], c, mat, N[donde], col)
    sombreados.append(o)
    return o


def bola(nombre, c, r, mat, padre, color=None, lados=28, esc=(1, 1, 1)):
    v, f = [], []
    M = lados // 2
    for i in range(M + 1):
        for j in range(lados):
            a, b = np.pi * i / M, 2 * np.pi * j / lados
            v.append((np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)))   # polo hacia +z
    for i in range(M):
        for j in range(lados):
            f.append((i * lados + j, (i + 1) * lados + j, (i + 1) * lados + (j + 1) % lados, i * lados + (j + 1) % lados))
    v = np.array(v)
    col = color(v) if color else None
    return malla(nombre, v * r * V(*esc) + V(*c), f, mat, padre, col)


M_OJO = material('Ojo', rug=.08, vertices=True, Coat_Weight=1.)
M_BRILLO = material('Brillo', '#ffffff', .1)
M_PARPADO = material('Parpado', rug=.6, vertices=True)
M_BOCA = material('Boca', '#3a0d18', .6)
M_LENGUA = material('Lengua', '#d8566a', .45)
M_PIEL = material('Piel', rug=.62, vertices=True)


def ojos(c, r, iris, tapa, donde='Cabeza', abre=0., negro=False):
    """Ojos móviles con párpado. abre: cuánto giran hacia los lados."""
    ci = lineal(iris)

    def pinta(v):
        a = np.arccos(np.clip(v[:, 2], -1, 1))[:, None]
        blanco = lineal('#fbf6ea') * (1 - .25 * escalon(.8, 1.5, a))
        if negro:
            return ci * .15 + ci * .85 * escalon(.2, 1.5, a)
        c_ = blanco * escalon(.60, .66, a) + ci * (.55 + .75 * escalon(.55, .2, a)) * (1 - escalon(.60, .66, a))
        c_ = c_ * (1 - .85 * np.exp(-((a - .62) / .05) ** 2))
        return c_ * escalon(.30, .34, a) + .004
    for s, l in ((1, 'D'), (-1, 'I')):
        q = V(s * c[0], c[1], c[2])
        n = hueco('Ojo' + l, q, donde)
        g = bola('Globo' + l, (0, 0, 0), r, M_OJO, n, pinta, 40, (.95, 1.08, 1))
        n['abre'] = s * abre
        b = bola('Brillo' + l, V(-.30, .40, .86) * r, r * .17, M_BRILLO, n, lados=14)
        bola('BrilloB' + l, V(.28, -.30, .90) * r, r * .08, M_BRILLO, n, lados=10)
        if not negro:
            t = hueco('Parpado' + l, q, donde)
            ct = lineal(tapa)
            th = bola('Tapa' + l, (0, 0, 0), r * 1.09, M_PARPADO, t, lambda v: lineal('#2a130f') + (ct - lineal('#2a130f')) * escalon(.06, .15, v[:, 1])[:, None], 48, (.95, 1.08, 1))
            me = th.data                              # media cúpula hacia arriba
            import bmesh
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.delete(bm, geom=[x for x in bm.verts if x.co.z < -.02 * r], context='VERTS')
            bm.to_mesh(me)


def boca(c, ancho, alto, donde='Cabeza', fondo=.03):
    n = hueco('Boca', c, donde)
    bola('BocaHueco', (0, 0, 0), 1, M_BOCA, n, esc=(ancho, alto, fondo))
    bola('BocaLengua', (0, -alto * .45, fondo * .35), 1, M_LENGUA, n, esc=(ancho * .62, alto * .42, fondo * .8))


def chispa():
    piel_, panza, cresta, oro = '#2fae8f', '#f6e3ae', '#ff7a3c', '#e9b44c'
    N['Cuerpo'], PIV['Cuerpo'] = raiz, V(0, 0, 0)
    pieza('Tronco', [(E((0, .40, 0), (.25, .29, .22)), piel_), (E((0, .37, .075), (.185, .235, .17)), panza),
                     (H((0, .24, -.10), (0, .12, -.42), .14, .085), piel_), (H((0, .12, -.42), (.14, .10, -.70), .085, .03), piel_),
                     (E((.17, .11, -.76), (.045, .09, .09)), cresta), (H((0, .58, 0), (0, .74, 0), .13, .13), piel_),
                     *[(H((0, y, z), (0, y + .07, z - .10), .045, .008), cresta) for y, z in ((.60, -.15), (.44, -.20), (.28, -.24), (.20, -.38))]],
          M_PIEL, 'Cuerpo', .045)
    for s, l in ((1, 'D'), (-1, 'I')):
        hueco('Pata' + l, (s * .13, .24, 0))
        pieza('PataPiel' + l, [(E((s * .14, .17, .02), (.105, .15, .12)), piel_), (E((s * .145, .055, .08), (.09, .058, .13)), piel_),
                               *[(S((s * .145 + x, .04, .20 - abs(x) * .3), .026), panza) for x in (-.055, 0, .055)]], M_PIEL, 'Pata' + l, .04)
        hueco('Brazo' + l, (s * .21, .53, .03))
        pieza('BrazoPiel' + l, [(H((s * .20, .53, .03), (s * .30, .36, .08), .07, .052), piel_), (S((s * .305, .335, .09), .062), piel_),
                                (H((s * .305, .335, .10), (s * .315, .245, .13), .026, .018), piel_),
                                (H((s * .33, .33, .06), (s * .37, .28, .06), .026, .018), piel_)], M_PIEL, 'Brazo' + l, .03, .009)
        hueco('Ala' + l, (s * .10, .55, -.17))
        F = [(.02, .02, 0), (.24, .26, -.05), (.54, .32, -.10), (.46, .14, -.12), (.50, .02, -.13), (.35, .02, -.12), (.32, -.14, -.12), (.20, -.03, -.09), (.08, -.10, -.03)]
        A = np.array([V(s * x, y, z) for x, y, z in F])
        v = np.concatenate([A, A + V(0, 0, -.008)])
        cc = [(1, i, i + 1) for i in range(2, 8)] + [(1, 8, 0)]
        malla('AlaTela' + l, v, cc + [tuple(i + 9 for i in f[::-1]) for f in cc], M_PIEL, N['Ala' + l], np.tile(lineal(cresta), (18, 1)))
        P0 = PIV['Ala' + l]
        W = [P0 + a for a in A]
        pieza('AlaHueso' + l, [(H(W[0], W[1], .035, .026), piel_), (H(W[1], W[2], .024, .008), piel_), (H(W[1], W[4], .02, .007), piel_),
                               (H(W[1], W[6], .02, .007), piel_), (S(W[1], .032), oro)], M_PIEL, 'Ala' + l, .015, .008)
    hueco('Cabeza', (0, .70, 0))
    pieza('CabezaPiel', [(E((0, .92, 0), (.30, .26, .26)), piel_), (E((0, .84, .20), (.20, .125, .16)), piel_), (E((0, .77, .19), (.165, .085, .145)), panza),
                         *dos((E((.17, .83, .12), (.12, .10, .11)), piel_), (H((.14, 1.12, -.05), (.23, 1.31, -.15), .05, .012), oro),
                              (E((.33, .93, -.08), (.14, .075, .03), rz=.55), cresta), (S((.065, .905, .335), .017), '#174b41'),
                              (E((.13, 1.07, .19), (.085, .028, .05), rz=-.25), piel_)),
                         *[(H((0, y, z), (0, y + .10, z - .07), .05, .010), cresta) for y, z in ((1.15, .03), (1.12, -.12), (1.0, -.22))]],
          M_PIEL, 'Cabeza', .045, .010)
    ojos((.128, .965, .165), .108, '#ff9a2e', piel_, abre=.10)
    boca((0, .775, .322), .080, .055)
    pieza('Colmillitos', dos((H((.055, .792, .335), (.055, .755, .347), .013, .003), '#fffaf0')), M_PIEL, 'Cabeza', .001, .004)


def luna():
    b, lila, rosa = '#f3ecf8', '#8a63c9', '#f2b8cf'
    N['Cuerpo'], PIV['Cuerpo'] = raiz, V(0, 0, 0)
    pieza('CuerpoPiel', [(E((0, .95, .22), (.25, .28, .28)), b), (E((0, .96, -.10), (.235, .25, .42)), b), (E((0, 1.0, -.42), (.25, .27, .26)), b),
                         (H((0, 1.05, .32), (0, 1.52, .50), .20, .13), b),
                         *dos((H((.13, .88, .30), (.135, .46, .33), .115, .062), b), (H((.135, .46, .33), (.135, .12, .31), .06, .055), b), (H((.135, .10, .31), (.135, .035, .33), .072, .088), lila),
                              (H((.14, .92, -.45), (.15, .52, -.55), .15, .068), b), (H((.15, .52, -.55), (.15, .12, -.48), .064, .055), b), (H((.15, .10, -.48), (.15, .035, -.46), .072, .088), lila))],
          M_PIEL, 'Cuerpo', .07, .014)
    hueco('Cabeza', (0, 1.52, .48))
    pieza('CabezaPiel', [(E((0, 1.70, .55), (.20, .20, .21)), b), (H((0, 1.63, .66), (0, 1.54, .86), .145, .115), b), (E((0, 1.51, .90), (.115, .095, .09)), rosa),
                         *dos((S((.05, 1.545, .975), .016), '#8d4a68'), (H((.12, 1.86, .47), (.17, 2.06, .44), .062, .012), b), (H((.128, 1.88, .505), (.168, 2.01, .475), .036, .008), rosa),
                              (E((.15, 1.60, .68), (.06, .05, .05)), rosa))], M_PIEL, 'Cabeza', .05, .010)
    ojos((.145, 1.70, .665), .088, '#8f5be0', b, abre=.42)
    boca((0, 1.455, .905), .060, .035)
    m = material('Cuerno', '#ffd27a', .25, .3)
    v, c, n = [], [], 14
    a, d = V(0, 1.86, .62), norma(V(0, 1, .36))
    u, w = V(1, 0, 0), np.cross(d, V(1, 0, 0))
    for i in range(61):
        t = i / 60
        for j in range(n):
            g = 2 * np.pi * j / n
            r = .056 * (1 - t) ** .9 * (1 + .16 * np.sin(g - t * 34)) + .002
            v.append(a + d * t * .48 + (u * np.cos(g) + w * np.sin(g)) * r)
    for i in range(60):
        c += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    malla('Cuerno', np.array(v) - PIV['Cabeza'], c, m, N['Cabeza'])
    m2 = material('Crin', rug=.5, vertices=True)
    tonos = ['#7a4fd0', '#c45bd6', '#ff7fb5', '#4f8fe8']
    cr, fl = Melena(), Melena()
    for i in range(70):
        t = rng.uniform(0, 1)
        q = V(0, 1.10, .16) * (1 - t) + V(0, 1.86, .42) * t + V(rng.uniform(-.05, .05), 0, rng.uniform(-.03, .03))
        k = lineal(tonos[i % 4])
        cr.poner(q, V((.9 if i % 5 else -.7) * rng.uniform(.5, 1), .35, -.55), V(0, .3, -1), rng.uniform(.34, .60), rng.uniform(.030, .048), 1.5, rng.uniform(-.7, .7),
                 raiz_color=k * .7, punta_color=np.minimum(k * 1.25 + .05, 1))
    for i in range(16):
        k = lineal(tonos[i % 4])
        fl.poner(V(rng.uniform(-.07, .07), 1.88, .60 + rng.uniform(-.04, .05)) - PIV['Cabeza'], V(rng.uniform(-.9, .9), .35, .55), V(0, 1, .3), rng.uniform(.18, .30), .034, 1.1, rng.uniform(-.8, .8),
                 raiz_color=k * .7, punta_color=np.minimum(k * 1.25 + .05, 1))
    for i in range(34):
        k = lineal(tonos[i % 4])
        cr.poner(V(rng.uniform(-.04, .04), 1.12, -.64), V(rng.uniform(-.25, .25), .35, -1), V(0, 1, .2), rng.uniform(.70, 1.0), .045, 1.0, rng.uniform(-.5, .5),
                 raiz_color=k * .7, punta_color=np.minimum(k * 1.25 + .05, 1))
    sombreados.extend([cr.objeto('CrinCuerpo', m2, raiz), fl.objeto('CrinCabeza', m2, N['Cabeza'])])


def mono():
    b, cara, osc = '#8a4a26', '#f0c08a', '#5a2c17'
    N['Cuerpo'], PIV['Cuerpo'] = raiz, V(0, 0, 0)
    pieza('CuerpoPiel', [(E((0, .28, 0), (.17, .22, .15)), b), (E((0, .26, .05), (.125, .17, .125)), cara), (H((0, .45, 0), (0, .56, .01), .08, .08), b),
                         *dos((H((.10, .13, .04), (.21, .15, .22), .085, .06), b), (H((.21, .15, .22), (.18, -.04, .25), .055, .042), b), (E((.18, -.07, .29), (.05, .035, .085)), cara)),
                         *[(H(a_, b_, .032, .032), b) for a_, b_ in zip(*(lambda P: (P[:-1], P[1:]))([V(.04 + .32 * t - .1 * t * t, .12 + .55 * t * t + (.12 * np.sin(t * 9) if t > .6 else 0), -.12 - .20 * np.sin(t * 2.6)) for t in np.linspace(0, 1, 10)]))]],
          M_PIEL, 'Cuerpo', .035)
    for s, l in ((1, 'D'), (-1, 'I')):
        hueco('Brazo' + l, (s * .15, .43, 0))
        pr = [(H((s * .14, .43, 0), (s * .28, .26, .06), .058, .044), b), (H((s * .28, .26, .06), (s * .25, .10, .18), .044, .038), b), (S((s * .25, .08, .20), .05), cara),
              *[(H((s * .25 + x, .07, .21), (s * .25 + x * 1.5, .04, .27), .018, .014), cara) for x in (-.03, 0, .03)]]
        pieza('BrazoPiel' + l, pr, M_PIEL, 'Brazo' + l, .025, .008)
    hueco('Cabeza', (0, .53, 0))
    pieza('CabezaPiel', [(E((0, .70, 0), (.205, .185, .18)), b), (E((0, .625, .13), (.125, .085, .095)), cara), (E((0, .665, .225), (.032, .02, .018)), osc),
                         *dos((E((.068, .735, .10), (.088, .092, .09)), cara), (E((.225, .70, 0), (.080, .090, .035)), b), (E((.232, .70, .025), (.052, .062, .026)), cara),
                              (E((.07, .835, .125), (.055, .013, .03), rz=-.15), osc)),
                         *[(H((x * .4, .86, .02), (x, .99, .05), .028, .006), osc) for x in (-.07, -.02, .04)]], M_PIEL, 'Cabeza', .03, .008)
    ojos((.070, .735, .135), .058, '#5b3a1e', cara, abre=.06)
    boca((0, .590, .212), .068, .046)


def alien():
    b, traje, oro = '#a6e04a', '#5a2fa8', '#ffcf5a'
    N['Cuerpo'], PIV['Cuerpo'] = raiz, V(0, 0, 0)
    pieza('CuerpoPiel', [(E((0, .10, 0), (.15, .20, .12)), traje), (anillo((0, .27, 0), .085, .032, 1), oro), (H((0, .25, 0), (0, .38, .02), .05, .05), b), (S((0, .14, .11), .035), oro)], M_PIEL, 'Cuerpo', .015, .009)
    for s, l in ((1, 'D'), (-1, 'I')):
        hueco('Brazo' + l, (s * .13, .20, 0))
        pieza('BrazoPiel' + l, [(H((s * .12, .20, 0), (s * .24, .07, .06), .042, .034), traje), (H((s * .24, .07, .06), (s * .27, .02, .16), .034, .026), traje), (S((s * .275, .01, .185), .036), b),
                                *[(H((s * .275, .01, .19), (s * .275 + x, .02 + abs(x), .26), .015, .012), b) for x in (-.035, 0, .035)]], M_PIEL, 'Brazo' + l, .015, .007)
    hueco('Cabeza', (0, .36, 0))
    pieza('CabezaPiel', [(E((0, .66, 0), (.30, .235, .24)), b), (E((0, .47, .06), (.15, .115, .13)), b),
                         *dos((H((.10, .86, 0), (.17, 1.04, .02), .020, .014), b), (S((.175, 1.06, .02), .042), oro), (E((.13, .80, .15), (.10, .022, .05), rz=-.35), b)),
                         *[(S((x, y, z), .03), '#6fb52f') for x, y, z in ((.05, .87, .06), (-.09, .855, .05), (-.02, .885, -.04))]], M_PIEL, 'Cabeza', .05, .009)
    ojos((.130, .635, .150), .112, '#3a1470', b, abre=.25, negro=True)
    boca((0, .455, .182), .055, .036)


def robot():
    a, osc, oro, cr = '#3f6d8f', '#1b2733', '#d79a3c', '#c9d4da'
    M = material('Metal', rug=.42, metal=.55, vertices=True)
    N['Cuerpo'], PIV['Cuerpo'] = raiz, V(0, 0, 0)
    pieza('CuerpoPiel', [(caja((0, 2.50, 0), (.92, .70, .58), .26), a), (anillo((0, 2.52, .58), .44, .075), oro), (E((0, 2.52, .52), (.42, .42, .10)), osc),
                         (caja((0, 1.72, 0), (.52, .24, .38), .12), osc), (caja((0, 1.45, 0), (.66, .18, .44), .12), a), (H((0, 3.1, 0), (0, 3.4, 0), .22, .22), osc),
                         *dos((S((.74, 3.02, .50), .07), oro), (S((.74, 2.0, .50), .07), oro), (H((.62, 3.2, -.3), (.62, 3.75, -.45), .13, .10), osc), (anillo((.62, 3.75, -.45), .10, .045, 1), oro),
                              (H((.48, 1.40, 0), (.55, .92, .04), .20, .18), osc), (S((.55, .98, .05), .25), oro), (caja((.55, .58, .06), (.27, .38, .30), .12), a),
                              (caja((.55, .16, .18), (.38, .16, .56), .11), cr))], M, 'Cuerpo', .012, .030, .010)
    for s, l in ((1, 'D'), (-1, 'I')):
        hueco('Brazo' + l, (s * 1.12, 2.95, 0))
        pieza('BrazoPiel' + l, [(S((s * 1.18, 2.92, 0), .36), a), (anillo((s * 1.18, 2.92, 0), .34, .05, 0), oro), (H((s * 1.30, 2.7, 0), (s * 1.42, 2.05, .08), .17, .15), osc), (S((s * 1.42, 2.02, .08), .21), oro),
                                (H((s * 1.42, 1.9, .10), (s * 1.42, 1.25, .30), .20, .29), a), (anillo((s * 1.42, 1.24, .30), .25, .05, 1), cr),
                                *[(H((s * 1.42 + x, 1.20, .30 + z), (s * 1.42 + x * 1.5, .92, .36 + z * 1.3), .085, .05), osc) for x, z in ((-.17, 0), (.17, 0), (0, .19))]], M, 'Brazo' + l, .012, .026, .010)
    hueco('Cabeza', (0, 3.38, 0))
    pieza('CabezaPiel', [(caja((0, 3.80, .05), (.56, .40, .46), .20), a), (caja((0, 3.80, .44), (.46, .27, .10), .09), osc), (anillo((0, 3.80, .53), .25, .045), oro), (caja((0, 3.40, .30), (.30, .06, .22), .05), cr),
                         *dos((anillo((.58, 3.80, .05), .15, .06, 0), oro), (H((.42, 4.12, 0), (.62, 4.52, -.05), .045, .025), cr), (S((.63, 4.56, -.05), .07), oro))], M, 'Cabeza', .012, .024, .009)
    n = hueco('OjoRobot', (0, 3.80, .50), 'Cabeza')
    bola('OjoLuz', (0, 0, 0), .215, material('Luz', '#ff5a2a', .2), n, esc=(1, 1, .55))
    n = hueco('Boton', (-.55, .60, .37))
    malla_b = pieza('BotonAro', [(anillo((-.55, .60, .37), .125, .035), oro)], M, None, .01, .010)
    malla_b.name = 'BotonAro'
    bola('BotonRojo', (0, 0, .01), .105, material('Boton', '#ff2436', .25), n, esc=(1, 1, .75))


{'chispa': chispa, 'luna': luna, 'mono': mono, 'alien': alien, 'robot': robot}[QUIEN]()
bpy.context.view_layer.update()
sombra_en_vertices(sombreados, .7, 1.0 if QUIEN == 'robot' else .28, 10)
print(QUIEN, 'vértices', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH'))
os.makedirs(SALIDA, exist_ok=True)
os.makedirs(os.path.join(AQUI, 'fabula'), exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(SALIDA, QUIEN + '.glb'), export_format='GLB', export_yup=True, export_vertex_color='ACTIVE',
                          export_all_vertex_colors=False, export_animations=False, export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'fabula', QUIEN + '.blend'), compress=True)
