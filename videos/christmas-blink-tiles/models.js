import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const RED = 0xff2b45, GREEN = 0x19c867, GOLD = 0xffc02e;
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export const glowTexture = canvasTexture(128, 128, (g, w) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,255,255,.65)'); r.addColorStop(.5, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
export const candy = canvasTexture(128, 128, (g, w) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#e8112d';
  for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w + w / 2, 0); g.lineTo(i * w + w * 1.5, w); g.lineTo(i * w + w, w); g.fill(); }
}, true);

// Merge coloured primitives into one vertex-coloured geometry: one draw call per prop.
class Kit {
  parts = [];
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  build() { return mergeGeometries(this.parts); }
}
const box = (w, h, d, r = .08) => new RoundedBoxGeometry(w, h, d, 3, r);
const ball = (r, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * .7));
const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);

function bow(kit, color, y, z, s = 1) {
  const loop = new THREE.TorusGeometry(.26 * s, .1 * s, 10, 20);
  for (const d of [-1, 1]) {
    kit.add(loop, color, { p: [d * .3 * s, y + .14 * s, z], r: [-.9, 0, d * .35], s: [1.15, .8, 1] });
    kit.add(box(.16 * s, .06, .55 * s, .03), color, { p: [d * .2 * s, y + .03, z + .34 * s], r: [0, d * .5, 0] });
  }
  kit.add(ball(.15 * s), color, { p: [0, y + .16 * s, z] });
}
export function tileGeometry(side) {
  const wide = side === 'B', w = wide ? 5.15 : 2.42, k = new Kit();
  const body = { L: RED, R: GREEN, B: GOLD }[side], ribbon = wide ? 0xe3122f : 0xffd34d;
  k.add(box(w, .5, 2.1, .16), body, { p: [0, .25, 0] }).add(box(w + .1, .16, 2.2, .07), body, { p: [0, .46, 0] });
  k.add(box(w + .14, .05, .34, .02), ribbon, { p: [0, .545, 0] }).add(box(w + .14, .5, .34, .04), ribbon, { p: [0, .27, 0] });
  for (const x of wide ? [-1.35, 1.35] : [0]) { k.add(box(.34, .06, 2.24, .02), ribbon, { p: [x, .55, 0] }).add(box(.34, .5, 2.24, .04), ribbon, { p: [x, .27, 0] }); bow(k, ribbon, .56, 0, 1.25); if (wide) k.parts.splice(-5).forEach(g => k.parts.push(g.translate(x, 0, 0))); }
  // white polka dots on the lid read as wrapping paper at speed
  for (let i = 0; i < (wide ? 22 : 10); i++) { const nx = wide ? 11 : 5, x = ((i % nx) + .5) / nx * w - w / 2, z = i < nx ? -.62 : .66; if (Math.abs(Math.abs(x) - (wide ? 1.35 : 0)) > .3) k.add(cyl(.1, .1, .02, 12), 0xffffff, { p: [x, .545, z] }); }
  return k.build();
}
export function treeGeometry(seed, hero = false) {
  const R = rng(seed), k = new Kit(), tiers = hero ? 7 : 4, lights = [];
  k.add(cyl(.22, .32, 1.1), 0x6b3f22, { p: [0, .5, 0] });
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, rad = 1.75 * (1 - f * .84), y = 1 + f * 4.1, h = hero ? 1.3 : 1.7, seg = hero ? 26 : 13, cone = new THREE.ConeGeometry(rad, h, seg, 3), pos = cone.attributes.position;
    for (let v = 0; v < pos.count; v++) { const a = Math.atan2(pos.getZ(v), pos.getX(v)), low = .5 - pos.getY(v) / h, j = 1 + .13 * low * Math.sin(a * seg / 2 + i); pos.setXYZ(v, pos.getX(v) * j, pos.getY(v) - .16 * low * Math.abs(Math.cos(a * seg / 2)), pos.getZ(v) * j); }
    cone.computeVertexNormals(); k.add(cone, new THREE.Color(0x0f6b46).lerp(new THREE.Color(0x2fa36a), f * .7), { p: [0, y + h / 2 - .2, 0], r: [0, R() * 6, 0] });
    k.add(new THREE.ConeGeometry(rad * .62, h * .52, seg), 0xeef7ff, { p: [0, y + h * .57, 0], r: [0, R() * 6, 0] });
    const n = Math.round((hero ? 20 : 8) * (1 - f * .7)); for (let j = 0; j < n; j++) { const a = j / n * 6.283 + i; lights.push([Math.cos(a) * rad * .96, y - .1 + R() * .12, Math.sin(a) * rad * .96, Math.floor(R() * 4)]); }
  }
  if (hero) for (const [x, y, z, c] of lights) if (R() > .5) k.add(ball(.09, 10), [RED, GOLD, 0x46b4ff, 0xff70c0][c], { p: [x, y - .14, z] });
  return { geometry: k.build(), lights };
}
export function houseGeometry(seed) {
  const k = new Kit(), wall = [0xb5623a, 0xc77b45, 0x9c4a3c][seed % 3];
  k.add(box(3, 2.2, 2.8, .1), wall, { p: [0, 1.1, 0] });
  const s = new THREE.Shape([new THREE.Vector2(-1.5, 0), new THREE.Vector2(1.5, 0), new THREE.Vector2(0, 1.7)]); k.add(new THREE.ExtrudeGeometry(s, { depth: 2.7, bevelEnabled: false }), wall, { p: [0, 2.15, -1.35] });
  for (const d of [-1, 1]) { k.add(box(2.6, .3, 3.5, .14), 0xf4faff, { p: [d * .92, 3.07, 0], r: [0, 0, -d * .85] }); for (let i = 0; i < 6; i++) k.add(ball(.17, 10), 0xf4faff, { p: [d * (1.75 - i * .3), 2.12 + i * .34, 1.72] }); }
  k.add(box(.5, 1.3, .5, .05), 0x8c3d33, { p: [.8, 3.4, -.5] }).add(box(.66, .22, .66, .1), 0xf4faff, { p: [.8, 4.1, -.5] });
  k.add(box(.8, 1.35, .12, .05), 0x7d1f2b, { p: [0, .68, 1.43] }).add(new THREE.TorusGeometry(.2, .07, 8, 18), 0x1f9a55, { p: [0, .95, 1.53] });
  return k.build();
}
export const houseWindows = [[-.95, 1.25, 1.44], [.95, 1.25, 1.44], [0, 2.75, 1.4]];
export function snowmanGeometry() {
  const k = new Kit(), w = 0xf6fbff;
  k.add(ball(.85), w, { p: [0, .7, 0] }).add(ball(.6), w, { p: [0, 1.75, 0] }).add(ball(.44), w, { p: [0, 2.55, 0] });
  k.add(new THREE.ConeGeometry(.09, .5, 10), 0xff8126, { p: [0, 2.52, .62], r: [Math.PI / 2, 0, 0] });
  for (const d of [-1, 1]) k.add(ball(.06, 8), 0x111522, { p: [d * .16, 2.68, .4] }).add(cyl(.035, .05, 1.1, 6), 0x5b3a22, { p: [d * .95, 2, 0], r: [0, 0, -d * 1.0] });
  for (const y of [1.55, 1.85]) k.add(ball(.07, 8), 0x111522, { p: [0, y, .6] });
  k.add(new THREE.TorusGeometry(.42, .13, 8, 20), RED, { p: [0, 2.2, 0], r: [Math.PI / 2, 0, 0] }).add(box(.24, .75, .12, .05), RED, { p: [.24, 1.85, .55], r: [-.2, 0, .1] });
  k.add(cyl(.52, .52, .07, 20), 0x16182a, { p: [0, 2.9, 0] }).add(cyl(.34, .36, .55, 20), 0x16182a, { p: [0, 3.18, 0] }).add(cyl(.37, .37, .12, 20), RED, { p: [0, 3, 0] });
  return k.build();
}
export function giftsGeometry(seed) {
  const R = rng(seed), k = new Kit(), cols = [RED, 0x2f7df0, GOLD, 0xa445e0, GREEN];
  [[-.7, 0, 0, 1.2], [.65, 0, .2, 1], [0, 1.15, 0, .8]].forEach(([x, y, z, s], i) => { const c = cols[(seed + i) % 5]; k.add(box(s, s, s, .08), c, { p: [x, y + s / 2, z], r: [0, R() - .5, 0] }); const n = k.parts.length; k.add(box(s * 1.03, s * 1.03, s * .2, .02), 0xfff3d0, { p: [x, y + s / 2, z] }); bow(k, 0xfff3d0, y + s, 0, .9); k.parts.slice(n + 1).forEach(g => g.translate(x, 0, z)); });
  return k.build();
}
export function lampGeometry() {
  const k = new Kit(), m = 0x23304f; k.add(cyl(.09, .13, 4.2, 10), m, { p: [0, 2.1, 0] }).add(cyl(.28, .36, .4, 12), m, { p: [0, .2, 0] }).add(cyl(.3, .2, .12, 8), m, { p: [0, 4.2, 0] }).add(new THREE.ConeGeometry(.42, .36, 8), m, { p: [0, 5, 0] }).add(ball(.32), 0xf4faff, { p: [0, 5.12, 0], s: [1.1, .4, 1.1] });
  k.add(new THREE.TorusGeometry(.34, .1, 8, 18), 0x1f9a55, { p: [0, 3.5, .14] }).add(ball(.1, 8), RED, { p: [0, 3.2, .26] }); return k.build();
}
export function sleighTexture() {
  return canvasTexture(1024, 256, g => {
    g.fillStyle = g.strokeStyle = '#050816'; g.lineCap = 'round'; g.lineJoin = 'round';
    const deer = (x, y) => { g.save(); g.translate(x, y); g.beginPath(); g.ellipse(0, 0, 38, 16, -.08, 0, 7); g.fill(); g.lineWidth = 13; g.beginPath(); g.moveTo(28, -6); g.lineTo(50, -36); g.stroke(); g.beginPath(); g.ellipse(60, -42, 17, 8, .25, 0, 7); g.fill(); g.lineWidth = 5; for (const [a, b, c, d, e, f] of [[24, 8, 48, 20, 66, 8], [18, 10, 36, 32, 56, 30], [-26, 8, -46, 26, -66, 18], [-20, 10, -34, 36, -56, 42]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.stroke(); } g.lineWidth = 4; g.beginPath(); g.moveTo(50, -48); g.quadraticCurveTo(36, -62, 42, -82); g.moveTo(41, -64); g.lineTo(28, -76); g.moveTo(56, -50); g.quadraticCurveTo(52, -66, 62, -82); g.stroke(); g.restore(); };
    deer(890, 96); deer(720, 116); deer(550, 134); g.lineWidth = 3; g.beginPath(); g.moveTo(900, 90); g.lineTo(235, 140); g.stroke();
    g.beginPath(); g.moveTo(70, 90); g.quadraticCurveTo(40, 90, 60, 160); g.lineTo(235, 178); g.quadraticCurveTo(285, 160, 262, 118); g.quadraticCurveTo(240, 146, 190, 138); g.lineTo(110, 134); g.quadraticCurveTo(100, 90, 70, 90); g.fill();
    g.lineWidth = 7; g.beginPath(); g.moveTo(40, 204); g.lineTo(255, 208); g.quadraticCurveTo(305, 200, 296, 164); g.moveTo(95, 160); g.lineTo(90, 204); g.moveTo(215, 174); g.lineTo(218, 206); g.stroke();
    g.beginPath(); g.ellipse(95, 92, 44, 50, -.2, 0, 7); g.fill(); g.beginPath(); g.ellipse(190, 112, 27, 38, .1, 0, 7); g.fill(); g.beginPath(); g.arc(197, 64, 18, 0, 7); g.fill(); g.beginPath(); g.moveTo(178, 58); g.quadraticCurveTo(180, 26, 146, 40); g.quadraticCurveTo(190, 6, 214, 56); g.fill(); g.lineWidth = 10; g.beginPath(); g.moveTo(205, 98); g.lineTo(242, 108); g.stroke();
  });
}

// ---------- the reindeer whose eyelids are the viewer's cue ----------
export function makeReindeer() {
  const root = new THREE.Group(), R = rng(5);
  const fur = canvasTexture(512, 512, (g, w) => { g.fillStyle = '#a9683a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const v = R(); g.strokeStyle = v < .5 ? `rgba(82,42,20,${.1 + v * .3})` : `rgba(235,176,120,${(v - .4) * .35})`; g.lineWidth = 1.4; const x = R() * w, y = R() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 6 - 3, y + 9 + R() * 9); g.stroke(); } }, true); fur.repeat.set(3, 2);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
  const furM = M(0xffffff, { map: fur, roughness: .95 }), lidM = M(0xe09a62, { roughness: .85, emissive: 0x5a2a12, emissiveIntensity: .5 }), cream = M(0xf3d6ae, { roughness: .95 }), dark = M(0x2a1410, { roughness: .6 }), antlerM = M(0xe0b880, { roughness: .7 });
  const add = (g, m, p, s = [1, 1, 1], r = [0, 0, 0], parent = root) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); parent.add(o); return o; };
  add(new THREE.SphereGeometry(2.6, 48, 32), furM, [0, -.35, -1.5], [1, .84, .8]);
  add(new THREE.SphereGeometry(1.6, 40, 28), cream, [0, -2.05, .25], [1.18, .85, .8]);
  // forelock tuft
  for (let i = -2; i <= 2; i++) add(new THREE.ConeGeometry(.2, .85, 10), furM, [i * .2, 1.86 - Math.abs(i) * .06, -.9], [1, 1, .6], [.5, 0, -i * .3]);
  const ears = [-1, 1].map(d => { const e = new THREE.Group(); e.position.set(d * 2.3, .75, -1.6); add(new THREE.SphereGeometry(.62, 24, 16), furM, [d * .5, 0, 0], [1.25, .6, .4], [0, 0, d * .15], e); add(new THREE.SphereGeometry(.5, 24, 16), M(0xf0a9a0), [d * .52, 0, .17], [1.05, .42, .25], [0, 0, d * .15], e); root.add(e); return e; });
  const bulbs = [];
  for (const d of [-1, 1]) {
    const tube = (pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(d * p[0], p[1], p[2]))); add(new THREE.TubeGeometry(c, 24, r, 10), antlerM, [0, 0, 0]); add(new THREE.SphereGeometry(r, 12, 8), antlerM, c.getPoint(1).toArray()); return c; };
    const main = tube([[1.05, 1.5, -1.7], [1.5, 2.15, -1.8], [2.25, 2.45, -1.8], [2.75, 3.15, -1.8]], .17); tube([[1.55, 2.2, -1.8], [1.5, 2.65, -1.75], [1.68, 3.0, -1.7]], .13); tube([[2.2, 2.43, -1.8], [2.7, 2.35, -1.7], [3.1, 2.55, -1.7]], .12);
    for (let i = 0; i < 4; i++) { const p = main.getPoint(.25 + i * .23), c = [GOLD, RED, 0x43b7ff, GREEN][i]; bulbs.push(add(new THREE.SphereGeometry(.12, 14, 10), new THREE.MeshBasicMaterial({ color: c }), [p.x, p.y - .2, p.z + .16], [1, 1.35, 1])); }
  }
  const iris = canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = '#eef0f6'; g.fillRect(0, 0, w, h); g.save(); g.translate(w * .25, h / 2); // u=.25 faces +z on SphereGeometry
    const ring = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
    ring(94, '#1b2f57'); const gr = g.createRadialGradient(0, 20, 10, 0, 0, 88); gr.addColorStop(0, '#8ff3ff'); gr.addColorStop(.6, '#2f9df0'); gr.addColorStop(1, '#1750b0'); ring(87, gr);
    for (let i = 0; i < 60; i++) { g.rotate(6.283 / 60); g.strokeStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(10,40,110,.3)'; g.lineWidth = 3; g.beginPath(); g.moveTo(48, 0); g.lineTo(82, 0); g.stroke(); }
    ring(51, '#060914'); ring(0, '#000'); g.restore();
  });
  const eyes = {};
  for (const [k, d] of [['L', -1], ['R', 1]]) {
    const g = new THREE.Group(); g.position.set(d * 1.12, .12, .15); g.scale.setScalar(1.06); root.add(g);
    add(new THREE.SphereGeometry(1.06, 40, 28), dark, [0, 0, -.12], [1, 1, .9], [0, 0, 0], g);
    const ball = add(new THREE.SphereGeometry(.96, 48, 32), new THREE.MeshStandardMaterial({ map: iris, roughness: .12, emissive: 0xffffff, emissiveMap: iris, emissiveIntensity: .1 }), [0, 0, 0], [1, 1, 1], [0, 0, 0], g); ball.rotation.order = 'YXZ';
    for (const [x, y, s] of [[-.2, .3, .15], [.2, -.16, .07]]) add(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), [x, y, .87], [1, 1, .4], [0, 0, 0], g);
    // Lids are half shells hinged on the eye's horizontal axis; lashes ride the upper edge.
    const shell = new THREE.SphereGeometry(1.03, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), up = new THREE.Group(), low = new THREE.Group(); g.add(up, low);
    const ls = lidM.clone(); ls.side = THREE.DoubleSide; add(shell, ls, [0, 0, 0], [1, 1, 1], [0, 0, 0], up); add(shell, ls, [0, 0, 0], [1, 1, 1], [Math.PI, 0, 0], low);
    add(new THREE.TorusGeometry(1.035, .055, 10, 48, Math.PI), dark, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0], up);
    for (let i = 0; i < 7; i++) { const a = (.17 + i / 6 * .66) * Math.PI, l = .34 + (d * Math.cos(a) > 0 ? .1 : 0), x = Math.cos(a), z = Math.sin(a); add(new THREE.ConeGeometry(.055, l, 8), dark, [x * 1.14, -.09, z * 1.14], [1, 1, 1], [Math.PI / 2 + .75, 0, -Math.atan2(x, z) ], up).rotation.order = 'YXZ'; const c = up.children.at(-1); c.rotation.set(Math.PI / 2 + .65, Math.atan2(x, z), 0); }
    const brow = add(new THREE.CapsuleGeometry(.12, .85, 6, 14), M(0x6a3518, { roughness: .95 }), [0, 1.33, .72], [1, 1, .7], [0, 0, Math.PI / 2], g);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: k === 'L' ? RED : GREEN, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.set(d * 1.12, .1, -4); root.add(glow);
    const cheek = add(new THREE.CircleGeometry(.4, 24), new THREE.MeshBasicMaterial({ map: glowTexture, color: 0xff6f7d, transparent: true, depthWrite: false }), [d * 1.42, -1.55, 1.15], [1.5, 1, 1], [0, d * .4, 0]);
    eyes[k] = { ball, up, low, brow, glow, d, cheek };
  }
  const nose = add(new THREE.SphereGeometry(.6, 32, 24), new THREE.MeshStandardMaterial({ color: 0xff1730, emissive: 0xff0820, roughness: .16 }), [0, -1.42, 1.5], [1.12, .88, .85]);
  add(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe3e6 }), [-.2, -1.16, 1.94], [1.4, .8, .4]);
  const noseGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0xff2030, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); noseGlow.position.set(0, -1.42, 2.1); root.add(noseGlow);
  const smile = add(new THREE.TorusGeometry(.62, .055, 8, 32, Math.PI * .8), dark, [0, -2.0, 1.48], [1, .7, 1], [0, 0, Math.PI * 1.1]);
  add(new THREE.TorusGeometry(2.0, .5, 14, 40), M(0xd81e36), [0, -3.35, -.5], [1.15, 1, .8], [Math.PI / 2, 0, 0]);
  return { root, eyes, ears, bulbs, nose, noseGlow, smile };
}
