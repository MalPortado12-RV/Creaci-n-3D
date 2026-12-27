"""Taller de escultura compartido por todos los personajes.

Volúmenes como campos de distancia (numpy), piel continua por marching cubes y
mechones de pelo. Se modela con Y hacia arriba y Z hacia la cámara, igual que
three.js; `a_blender` convierte a los ejes de Blender.
"""
import numpy as np
import bpy
from skimage.measure import marching_cubes


def V(*a):
    return np.array(a, float)


def norma(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def lineal(hexa):
    c = np.array([int(hexa[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def escalon(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# --- campos de distancia (p: N×3) -------------------------------------------
def esfera(p, c, r):
    return np.linalg.norm(p - V(*c), axis=1) - r


def elipsoide(p, c, r, rx=0, rz=0):
    q, r = p - V(*c), V(*r)
    for ang, i, j in ((rx, 1, 2), (rz, 0, 1)):
        if ang:
            co, s = np.cos(ang), np.sin(ang)
            a, b = q[:, i].copy(), q[:, j].copy()
            q[:, i], q[:, j] = co * a + s * b, -s * a + co * b
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / r**2, axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def hueso(p, a, b, ra, rb):
    """Cápsula cónica: el volumen básico de patas, cuello y hocico."""
    a, b = V(*a), V(*b)
    ab = b - a
    h = np.clip((p - a) @ ab / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)


def unir(k, *ds):
    d = ds[0]
    for e in ds[1:]:
        h = np.maximum(k - np.abs(d - e), 0) / k
        d = np.minimum(d, e) - h * h * k / 4
    return d


def restar(k, d, e):
    return -unir(k, -d, e)


def gradiente(f, p, e=2e-3):
    g = np.stack([f(p + e * u) - f(p - e * u) for u in np.eye(3)], 1)
    return norma(g)


def piel(f, lo, hi, paso):
    """Una sola superficie continua a partir del campo f."""
    lo, hi = V(*lo), V(*hi)
    n = np.ceil((hi - lo) / paso).astype(int) + 1
    ejes = [lo[i] + paso * np.arange(n[i]) for i in range(3)]
    p = np.stack(np.meshgrid(*ejes, indexing='ij'), -1).reshape(-1, 3)
    d = np.concatenate([f(q) for q in np.array_split(p, 12)]).reshape(n)
    v, c, _, _ = marching_cubes(d, 0, spacing=(paso,) * 3)
    v = v + lo
    v -= gradiente(f, v) * f(v)[:, None]
    # orienta las caras hacia afuera
    t = v[c]
    cara = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    if np.sum(cara * gradiente(f, t.mean(1))) < 0:
        c = c[:, ::-1]
    return v, c


def proyectar(f, p, hacia):
    """Lleva puntos exteriores hasta la piel caminando en la dirección dada."""
    p = p.copy()
    for _ in range(40):
        p += hacia * np.maximum(f(p), 0)[:, None] * .8
    return p


# --- mechones ----------------------------------------------------------------
def mechon(raiz, dire, normal, largo, ancho, gravedad, rizo, tramos=9, lados=6):
    """Mechón ahusado y curvo. Devuelve vértices, caras y t (0 raíz, 1 punta)."""
    p, d = raiz.copy(), norma(dire)
    vs, ts = [], []
    ang = np.arange(lados) / lados * 2 * np.pi
    for i in range(tramos + 1):
        t = i / tramos
        lado = norma(np.cross(d, normal))
        nn = norma(np.cross(lado, d))
        w = ancho * (np.sin(np.pi * min(1, .20 + .80 * t ** .8)) ** .75 + .012)
        sec = np.cos(ang)[:, None] * lado * w + np.sin(ang)[:, None] * nn * w * .42
        vs.append(p + sec)
        ts += [t] * lados
        curva = lado * rizo * np.cos(t * np.pi * 1.35)
        d = norma(d + (V(0, -1, 0) * gravedad + curva) / tramos * 2)
        p = p + d * largo / tramos
    caras = []
    for i in range(tramos):
        for j in range(lados):
            a, b = i * lados + j, i * lados + (j + 1) % lados
            caras.append((a, b, b + lados, a + lados))
    caras.append(tuple(range(lados))[::-1])
    caras.append(tuple(tramos * lados + j for j in range(lados)))
    return np.concatenate(vs), caras, np.array(ts)


class Melena:
    """Acumula mechones en una malla. UV.x = nº de mechón + vuelta, UV.y = raíz→punta."""

    def __init__(self):
        self.v, self.c, self.col, self.uv, self.n = [], [], [], [], 0

    def poner(self, *a, raiz_color, punta_color, **k):
        v, c, t = mechon(*a, **k)
        self.v.append(v)
        self.c += [tuple(i + self.n for i in f) for f in c]
        self.n += len(v)
        self.col.append(raiz_color + (punta_color - raiz_color) * escalon(.05, .95, t)[:, None])
        lados = k.get('lados', 6)
        vuelta = np.tile(np.arange(lados) / lados * .9 + .05, len(v) // lados)
        self.uv.append(np.stack([len(self.v) % 64 + vuelta, t], 1))

    def objeto(self, nombre, mat, padre=None):
        return malla(nombre, np.concatenate(self.v), self.c, mat, padre,
                     np.concatenate(self.col), np.concatenate(self.uv))


# --- Blender -----------------------------------------------------------------
def a_blender(v):
    v = np.asarray(v, float)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)


def malla(nombre, v, caras, mat=None, padre=None, color=None, uv=None):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(a_blender(v).tolist(), [], [tuple(map(int, f)) for f in caras])
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if color is not None:
        at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.c_[color, np.ones(len(color))].astype('f4').ravel())
    if uv is not None:
        idx = np.empty(len(me.loops), int)
        me.loops.foreach_get('vertex_index', idx)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[idx].astype('f4').ravel())
    if mat:
        me.materials.append(mat)
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = padre
    return o


def nodo(nombre, pos=(0, 0, 0), padre=None):
    o = bpy.data.objects.new(nombre, None)
    o.empty_display_size = .1
    o.location = a_blender(V(*pos))
    o.parent = padre
    bpy.context.scene.collection.objects.link(o)
    return o


def material(nombre, color='#ffffff', rug=.8, metal=0., vertices=False, **extra):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lineal(color), 1)
    b.inputs['Roughness'].default_value = rug
    b.inputs['Metallic'].default_value = metal
    for k, val in extra.items():
        b.inputs[k.replace('_', ' ')].default_value = val
    if vertices:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Color'
        m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def sombra_en_vertices(objs, fuerza=.75, distancia=.35, rayos=20):
    """Oclusión ambiental calculada contra toda la escultura, guardada en el color."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    dg = bpy.context.evaluated_depsgraph_get()
    vs, fs, n = [], [], 0
    for o in objs:
        me = o.data
        vs += [o.matrix_world @ v.co for v in me.vertices]
        fs += [tuple(i + n for i in p.vertices) for p in me.polygons]
        n += len(me.vertices)
    arbol = BVHTree.FromPolygons(vs, fs)
    k = np.arange(rayos) + .5
    phi, z = k * 2.399963, 1 - k / rayos
    base = np.stack([np.cos(phi) * np.sqrt(1 - z * z), np.sin(phi) * np.sqrt(1 - z * z), z], 1)
    for o in objs:
        at = o.data.color_attributes.get('Color')
        if not at:
            continue
        for v in o.data.vertices:
            nn = (o.matrix_world.to_3x3() @ v.normal).normalized()
            p = o.matrix_world @ v.co + nn * .006
            q = Vector((0, 0, 1)).rotation_difference(nn)
            oc = 0.
            for b in base:
                h = arbol.ray_cast(p, q @ Vector(b), distancia)
                if h[0] is not None:
                    oc += 1 - h[3] / distancia
            s = 1 - fuerza * oc / rayos
            c = at.data[v.index].color
            # la sombra entre pelo y tela es cálida, no gris
            at.data[v.index].color = (c[0] * s ** .8, c[1] * s, c[2] * s ** 1.15, 1)
