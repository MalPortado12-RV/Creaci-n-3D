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
    vs, ts, eje = [], [], []
    ang = np.arange(lados) / lados * 2 * np.pi
    for i in range(tramos + 1):
        t = i / tramos
        lado = norma(np.cross(d, normal))
        nn = norma(np.cross(lado, d))
        w = ancho * (np.sin(np.pi * min(1, .20 + .80 * t ** .8)) ** .75 + .012)
        sec = np.cos(ang)[:, None] * lado * w + np.sin(ang)[:, None] * nn * w * .42
        vs.append(p + sec)
        eje.append((p, lado, nn, w))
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
    return np.concatenate(vs), caras, np.array(ts), eje


class Melena:
    """Acumula mechones en una malla. UV.x = nº de mechón + vuelta, UV.y = raíz→punta."""

    def __init__(self):
        self.v, self.c, self.col, self.uv, self.n = [], [], [], [], 0
        self.ejes = []

    def poner(self, *a, raiz_color, punta_color, **k):
        v, c, t, eje = mechon(*a, **k)
        self.ejes.append((eje, raiz_color, punta_color))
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


# --- pelo hebra por hebra (solo para renders en Blender) ------------------------
def hebras(nombre, pos, color, radio, mat, padre):
    """pos: H×P×3, color: H×3, radio: P. Crea un objeto de curvas de pelo."""
    H, P = pos.shape[:2]
    cu = bpy.data.hair_curves.new(nombre)
    cu.add_curves([P] * H)
    cu.attributes['position'].data.foreach_set('vector', a_blender(pos).astype('f4').ravel())
    r = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.tile(radio, H).astype('f4'))
    at = cu.attributes.new('Tono', 'FLOAT_COLOR', 'CURVE')
    at.data.foreach_set('color', np.c_[np.clip(color, 0, 1), np.ones(H)].astype('f4').ravel())
    cu.materials.append(mat)
    o = bpy.data.objects.new(nombre, cu)
    o.parent = padre
    bpy.context.scene.collection.objects.link(o)
    return o


def pelo_corto(nombre, o, f, n, flujo, largo, mat, rng, radio=.0011, vale=None, P=4):
    """Siembra pelo sobre la piel de `o` peinado según flujo(p). Toma el color de la piel."""
    me = o.data
    v = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    col = np.empty(len(v) * 4)
    me.color_attributes['Color'].data.foreach_get('color', col)
    col = col.reshape(-1, 4)[:, :3]
    tri = np.array([p.vertices[:] for p in me.polygons])
    T = v[tri]
    area = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
    k = rng.choice(len(tri), n, p=area / area.sum())
    b = rng.dirichlet((1, 1, 1), n)
    p, c = np.einsum('ij,ijk->ik', b, T[k]), np.einsum('ij,ijk->ik', b, col[tri[k]])
    if vale is not None:
        m = vale(p)
        p, c = p[m], c[m]
    nn = gradiente(f, p)
    d = flujo(p)
    d = norma(d - nn * np.sum(d * nn, 1, keepdims=True) + rng.normal(0, .13, p.shape))
    L = (largo(p) * rng.uniform(.7, 1.25, len(p)))[:, None]
    t = np.linspace(0, 1, P)
    pos = np.stack([p - nn * .002 + L * (d * s * .95 + nn * .42 * np.sin(s * 2.2) * .8) for s in t], 1)
    return hebras(nombre, pos, c * V(1.14, 1., .84) * rng.uniform(.82, 1.25, (len(p), 1)), radio * (1 - .75 * t), mat, o.parent)


def pelo_largo(nombre, melena, por_mechon, mat, padre, rng, radio=.0017):
    """Convierte cada mechón esculpido en un haz de hebras."""
    P0, C0 = [], []
    for eje, c0, c1 in melena.ejes:
        t = np.linspace(0, 1, len(eje))
        E = [np.array([e[i] for e in eje]) for i in range(4)]
        a, r = rng.uniform(0, 6.283, por_mechon), np.sqrt(rng.uniform(0, 1, por_mechon)) * 1.55
        alto = rng.uniform(.80, 1.10, por_mechon)
        fase = rng.uniform(0, 6.283, por_mechon)
        for k in range(por_mechon):
            ti = np.minimum(t * alto[k], 1)
            c, l, n, w = [np.stack([np.interp(ti, t, q[:, j]) for j in range(3)], 1) if q.ndim == 2 else np.interp(ti, t, q) for q in E]
            w = np.maximum(w, .10 * E[3].max())[:, None]
            onda = (.10 * np.sin(t * 7 + fase[k]) * E[3].max() * t)[:, None]
            P0.append(c + l * (np.cos(a[k]) * r[k] * w + onda) + n * np.sin(a[k]) * r[k] * w * .75)
            C0.append((c0 * .35 + c1 * .65) * V(1.7, 1.12, .66) * rng.uniform(.7, 1.3))
    tt = np.linspace(0, 1, len(melena.ejes[0][0]))
    return hebras(nombre, np.array(P0), np.array(C0), radio * (1 - .8 * tt ** 2), mat, padre)


def material_pelo(nombre, rug=.32, mate=0.):
    """mate mezcla un acabado difuso que conserva el color bajo luz fuerte."""
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    s, h, a = (t.nodes.new(x) for x in ('ShaderNodeOutputMaterial', 'ShaderNodeBsdfHairPrincipled', 'ShaderNodeAttribute'))
    a.attribute_name = 'Tono'
    h.parametrization = 'COLOR'
    h.inputs['Roughness'].default_value = rug
    h.inputs['Radial Roughness'].default_value = .45
    h.inputs['Random Roughness'].default_value = .3
    t.links.new(a.outputs['Color'], h.inputs['Color'])
    b, x = t.nodes.new('ShaderNodeBsdfPrincipled'), t.nodes.new('ShaderNodeMixShader')
    b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = .6, .2
    x.inputs[0].default_value = mate
    t.links.new(a.outputs['Color'], b.inputs['Base Color'])
    t.links.new(h.outputs[0], x.inputs[1])
    t.links.new(b.outputs[0], x.inputs[2])
    t.links.new(x.outputs[0], s.inputs[0])
    return m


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
