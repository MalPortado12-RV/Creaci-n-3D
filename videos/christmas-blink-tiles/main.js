import * as THREE from 'three';
import { makeTimeline, clamp, smooth, mix } from './timeline.js';
import * as M from './models.js';

const W = 1080, H = 1920, scale = Number(new URLSearchParams(location.search).get('scale') || 1);
const out = document.getElementById('out'); out.width = W * scale; out.height = H * scale;
const ctx = out.getContext('2d', { alpha: false });
const T = makeTimeline(await (await fetch('generated/chart.json')).json()), S = T.s;
await document.fonts.load('80px Lilita', '¡Ñ');

const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
gl.setSize(W * scale, H * scale, false); gl.autoClear = false; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, W / H, .1, 260);
scene.fog = new THREE.Fog(0xffffff, 26, 100);
const hemi = new THREE.HemisphereLight(0xffffff, 0x334477, 1.7), key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(-5, 9, 7); scene.add(hemi, key);
const add = (o, parent = scene) => (parent.add(o), o);
const additive = (color, map = M.glowTexture, opacity = 1) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

// ---------- moods: one row per section, blended at every level change ----------
const C = h => new THREE.Color(h);
const moods = [
  { t: -1, top: C(0x122a78), hor: C(0xff9db4), aur: C(0x7a7bff), a: .25, snow: C(0xcfdcff), sun: C(0xffd9c8) },
  { t: S.l2, top: C(0x061a4c), hor: C(0x2aa7b8), aur: C(0x33ffab), a: 1, snow: C(0x9fd3f2), sun: C(0xc4f4ff) },
  { t: S.l3, top: C(0x2a0638), hor: C(0xff4a3d), aur: C(0xff3f9a), a: .85, snow: C(0xf0a9b8), sun: C(0xffc69a) },
  { t: S.final, top: C(0x1c0540), hor: C(0xffa62b), aur: C(0xff2f4f), a: 1.1, snow: C(0xffc9a0), sun: C(0xffdf9a) },
  { t: S.reveal, top: C(0x0b1c5c), hor: C(0xffb35c), aur: C(0x5fffc0), a: 1, snow: C(0xd8e4ff), sun: C(0xffe9c0) }];
const mood = { top: C(0), hor: C(0), aur: C(0), snow: C(0), sun: C(0), a: 0 };
function setMood(t) {
  let i = moods.length - 1; while (i > 0 && t < moods[i].t) i--;
  const b = moods[i], a = moods[Math.max(0, i - 1)], k = smooth(b.t, b.t + .7, t);
  for (const c of ['top', 'hor', 'aur', 'snow', 'sun']) mood[c].copy(a[c]).lerp(b[c], k);
  mood.a = mix(a.a, b.a, k);
}

// ---------- sky ----------
const skyU = { top: { value: mood.top }, hor: { value: mood.hor }, aur: { value: mood.aur }, a: { value: 0 }, t: { value: 0 }, pulse: { value: 0 } };
const sky = add(new THREE.Mesh(new THREE.PlaneGeometry(340, 190), new THREE.ShaderMaterial({ uniforms: skyU, depthWrite: false, fog: false,
  vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 p;uniform vec3 top,hor,aur;uniform float a,t,pulse;
  float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
  void main(){float y=p.y/72.;vec3 c=mix(hor,top,smoothstep(-.02,.72,y));
  vec2 g=p*.62,id=floor(g);float s=h(id);vec2 o=fract(g)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.7;c+=step(.86,s)*smoothstep(.13,.0,length(o))*(.55+.45*sin(t*3.+s*90.))*smoothstep(.12,.5,y);
  for(int i=0;i<2;i++){float f=float(i),x=p.x*.045+f*2.1,w=.34+f*.17+.07*sin(x*1.7+t*.5+f)+.035*sin(x*4.3-t*.8);float d=y-w;float ray=.65+.35*sin(x*24.+sin(x*7.+t)*2.);c+=aur*a*(.34+pulse*.14)*ray*smoothstep(-.02,.02,d)*exp(-max(d,0.)*7.5);}
  gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })));
sky.position.set(0, 0, -200); sky.renderOrder = -10;
const moon = add(new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshBasicMaterial({ fog: false, map: M.canvasTexture(256, 256, (g, w) => { g.fillStyle = '#fff6da'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(214,190,150,.45)'; for (const [x, y, r] of [[90, 90, 28], [160, 70, 14], [170, 150, 34], [90, 180, 20], [60, 135, 11]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }) })));
moon.position.set(21, 49, -190); const moonGlow = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 80), additive(0xffe2a8, undefined, .5))); moonGlow.position.set(21, 49, -192);
const sleigh = add(new THREE.Mesh(new THREE.PlaneGeometry(44, 11), new THREE.MeshBasicMaterial({ map: M.sleighTexture(), transparent: true, fog: false, depthWrite: false })));

// ---------- ground and track ----------
const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(260, 190), new THREE.MeshLambertMaterial({ map: M.canvasTexture(512, 512, (g, w) => { const R = M.rng(8); g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * w, r = 20 + R() * 50; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(120,150,215,.22)'); q.addColorStop(1, 'rgba(120,150,215,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } }, true) })));
ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.25, -80); ground.material.map.repeat.set(26, 19);
const TL = 120, track = add(new THREE.Mesh(new THREE.PlaneGeometry(5.9, TL), new THREE.MeshBasicMaterial({ map: M.canvasTexture(512, 1024, (g, w, h) => {
  const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#3a1036'); q.addColorStop(.49, '#141a44'); q.addColorStop(.51, '#10244a'); q.addColorStop(1, '#06382f'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(190,225,255,.17)'; g.lineWidth = 5; const flake = (x, y, r) => { for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, r); g.moveTo(0, r * .55); g.lineTo(r * .25, r * .8); g.moveTo(0, r * .55); g.lineTo(-r * .25, r * .8); g.stroke(); g.restore(); } }; flake(128, 250, 72); flake(384, 760, 72); flake(384, 220, 36); flake(128, 740, 36);
  g.fillStyle = 'rgba(255,240,200,.75)'; for (let i = 0; i < 4; i++) g.fillRect(w / 2 - 6, i * h / 4 + 30, 12, h / 8);
}, true) }))); track.material.map.repeat.set(1, TL / 12); track.rotation.x = -Math.PI / 2; track.position.set(0, 0, -TL / 2 + 12);
const railTex = M.candy.clone(); railTex.repeat.set(1, TL / 1.6); const rails = [-1, 1].map(d => { const r = add(new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, TL, 14), new THREE.MeshLambertMaterial({ map: railTex, emissive: 0x44202a }))); r.rotation.x = -Math.PI / 2; r.position.set(d * 3.08, .12, -TL / 2 + 12); return r; });

// strike pads sit exactly where a tile centre is at its chart time (z = 0)
const pads = {}; const padTex = M.canvasTexture(256, 256, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 16; g.beginPath(); g.roundRect(18, 18, w - 36, w - 36, 34); g.stroke(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); });
for (const [k, x, c] of [['L', -1.38, M.RED], ['R', 1.38, M.GREEN]]) { const p = add(new THREE.Mesh(new THREE.PlaneGeometry(2.62, 2.35), additive(c, padTex))); p.rotation.x = -Math.PI / 2; p.position.set(x, .03, 0); const g = add(new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), additive(c))); g.rotation.x = -Math.PI / 2; g.position.set(x, .06, 0); const beam = add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), additive(c, M.canvasTexture(8, 128, (q, w, h) => { const l = q.createLinearGradient(0, h, 0, 0); l.addColorStop(0, 'rgba(255,255,255,.8)'); l.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = l; q.fillRect(0, 0, w, h); })))); beam.position.set(x, 1.6, -.6); pads[k] = { p, g, beam }; }

// ---------- tiles ----------
const tileMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, emissive: 0xffffff, emissiveIntensity: .0 });
tileMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor * .3;'); };
const geo = Object.fromEntries(['L', 'R', 'B'].map(k => [k, M.tileGeometry(k)])), laneX = { L: -1.38, R: 1.38, B: 0 }, tint = { L: M.RED, R: M.GREEN, B: M.GOLD };
const holdTex = M.candy.clone(); holdTex.repeat.set(1, 1);
const tiles = T.notes.map(e => {
  const g = add(new THREE.Group()), m = add(new THREE.Mesh(geo[e.side], tileMat), g), halo = add(new THREE.Mesh(new THREE.PlaneGeometry(e.side === 'B' ? 8.6 : 4.8, 4.6), additive(tint[e.side], undefined, .5)), g);
  halo.rotation.x = -Math.PI / 2; halo.position.y = .02; g.position.x = laneX[e.side]; let tail = null;
  if (e.hold) { tail = add(new THREE.Mesh(new THREE.BoxGeometry(e.side === 'B' ? 4.6 : 1.9, .3, 1), new THREE.MeshLambertMaterial({ color: tint[e.side], emissive: tint[e.side], emissiveIntensity: .12 }))); tail.position.x = laneX[e.side]; tail.position.y = .16; }
  return { e, g, m, tail, s0: T.scroll(e.t), s1: T.scroll(e.t + e.hold) };
});

// ---------- roadside, recycled every LOOP units ----------
const LOOP = 112, props = [], lightPts = [], lam = new THREE.MeshLambertMaterial({ vertexColors: true });
const R = M.rng(77), trees = [1, 2, 3].map(i => M.treeGeometry(i)), houses = [0, 1, 2].map(M.houseGeometry), man = M.snowmanGeometry(), gifts = [1, 2, 3, 4].map(M.giftsGeometry), lamp = M.lampGeometry();
const place = (g, x, z, s, ry = 0, y = -.25) => { const o = add(new THREE.Mesh(g, lam)); o.scale.setScalar(s); o.rotation.y = ry; o.position.set(x, y, 0); const p = { o, z }; props.push(p); return p; };
const bulb = [C(0xff4058), C(0xffd050), C(0x58c4ff), C(0x66ff9a)], windowMat = new THREE.MeshBasicMaterial({ color: 0xffd36a });
for (const d of [-1, 1]) {
  for (let i = 0; i < 9; i++) { const v = i % 3, s = 1.15 + R() * .55, p = place(trees[v].geometry, d * (6.3 + R() * 1.8), i * LOOP / 9 + (d > 0 ? 5 : 0), s, R() * 6); for (const l of trees[v].lights) if (l[2] > -.4) lightPts.push({ p, l, s, c: bulb[l[3]] }); }
  for (let i = 0; i < 8; i++) place(trees[i % 3].geometry, d * (13 + R() * 11), i * LOOP / 8 + R() * 6, 1.9 + R() * 1.1, R() * 6);
  for (let i = 0; i < 4; i++) { const p = place(houses[(i + (d > 0)) % 3], d * (10.8 + R()), i * LOOP / 4 + 9 + d * 4, 1.25, -d * .75); for (const [x, y, z] of M.houseWindows) { const w = add(new THREE.Mesh(new THREE.PlaneGeometry(.62, .72), windowMat), p.o); w.position.set(x, y, z + .03); const g = add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), additive(0xffa53a, undefined, .4)), p.o); g.position.set(x, y, z + .1); } }
  for (let i = 0; i < 4; i++) { place(man, d * 4.7, i * LOOP / 4 + (d > 0 ? 3 : 17), .82, -d * .35); place(gifts[i], d * 4.75, i * LOOP / 4 + (d > 0 ? 17 : 24), .8, R()); }
  for (let i = 0; i < 6; i++) { const p = place(lamp, d * 3.95, i * LOOP / 6 + 8, 1); const c = add(new THREE.Mesh(new THREE.CylinderGeometry(.26, .18, .58, 8), windowMat), p.o); c.position.y = 4.55; const g = add(new THREE.Mesh(new THREE.PlaneGeometry(4, 4), additive(0xffb64a, undefined, .7)), p.o); g.position.set(0, 4.55, .3); }
}
const archCurve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return new THREE.Vector3(-Math.cos(a) * 4.3, Math.sin(a) * 6.8, 0); }));
const archTex = M.candy.clone(); archTex.repeat.set(14, 1); const archGeo = new THREE.TubeGeometry(archCurve, 48, .3, 12), archMat = new THREE.MeshLambertMaterial({ map: archTex, emissive: 0x552228 });
for (let i = 0; i < 2; i++) { const o = add(new THREE.Mesh(archGeo, archMat)); o.position.y = -.2; const p = { o, z: i * LOOP / 2 + 22 }; props.push(p); for (let j = 1; j < 12; j++) { const q = archCurve.getPoint(j / 12); lightPts.push({ p, l: [q.x * .93, q.y * .94, .3], s: 1, c: bulb[j % 4], big: 1.7 }); } }

// ---------- point clouds: bulbs, snow, sparks ----------
function cloud(n, size) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { k: { value: H * scale / (2 * Math.tan(Math.PI / 6)) }, map: { value: M.glowTexture } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 color;attribute float sz;varying vec3 c;uniform float k;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(sz*k/-p.z,190.);c*=smoothstep(100.,55.,-p.z)*smoothstep(.6,2.5,-p.z);}',
    fragmentShader: 'varying vec3 c;uniform sampler2D map;void main(){float a=texture2D(map,gl_PointCoord).r*texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(c*a,1.);\n#include <colorspace_fragment>\n}' });
  const p = add(new THREE.Points(g, m)); p.frustumCulled = false; let i = 0;
  return { reset() { i = 0; }, put(x, y, z, c, b, s) { if (i >= n) return; pos.set([x, y, z], i * 3); col.set([c.r * b, c.g * b, c.b * b], i * 3); sz[i++] = s; }, done() { g.setDrawRange(0, i); for (const a of ['position', 'color', 'sz']) g.attributes[a].needsUpdate = true; } };
}
const bulbs = cloud(lightPts.length + 400), snow = cloud(620), sparks = cloud(2600), white = C(0xffffff), gold = C(0xffd772);
const flakes = Array.from({ length: 600 }, () => [R() * 34 - 17, R() * 16, R() * 60, R()]);

// ---------- finale tree ----------
const heroData = M.treeGeometry(9, true), hero = add(new THREE.Group()); add(new THREE.Mesh(heroData.geometry, lam), hero); const HS = 1.68, HZ = -20; hero.scale.setScalar(HS); hero.position.set(0, -.3, HZ);
const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, r = i % 2 ? .24 : .58; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
const star = add(new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: .14, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffa800, emissiveIntensity: .8, roughness: .3 })), hero); star.position.y = 6.05;
const starGlow = add(new THREE.Mesh(new THREE.PlaneGeometry(6, 6), additive(0xffc23a)), hero); starGlow.position.set(0, 6.05, .3);

// ---------- foreground reindeer has its own fixed camera, so framing never drifts ----------
const front = new THREE.Scene(), fcam = new THREE.PerspectiveCamera(28, W / H, .1, 60); fcam.position.set(0, 0, 24); const deer = M.makeReindeer(); front.add(deer.root);
front.add(new THREE.HemisphereLight(0xdfe8ff, 0x8a4a3a, 1.9)); const fkey = new THREE.DirectionalLight(0xfff0dc, 2.4); fkey.position.set(-3, 6, 9); const rim = new THREE.DirectionalLight(0x66bbff, 3); rim.position.set(6, 5, -6); front.add(fkey, rim);
const veil = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x02040f, transparent: true, depthWrite: false })); veil.position.z = -10; veil.renderOrder = -5; front.add(veil);

const small = document.createElement('canvas'); small.width = 180; small.height = 320; const sg = small.getContext('2d');

function updateWorld(t) {
  const s = T.scroll(t), beat = T.beat(t), rev = t >= S.reveal, wishDark = smooth(S.wish + .1, S.wish + 1.2, t) * (1 - smooth(S.reveal - .06, S.reveal + .12, t)), l3 = smooth(S.l3, S.l3 + .4, t) * (1 - smooth(S.wish - .1, S.wish + .5, t));
  setMood(t); scene.fog.color.copy(mood.hor).lerp(mood.top, .25); ground.material.color.copy(mood.snow); key.color.copy(mood.sun); hemi.color.copy(mood.snow); skyU.a.value = mood.a; skyU.t.value = t; skyU.pulse.value = beat;
  const recent = T.notes.findLast(e => e.t <= t), since = recent ? t - recent.t : 9, shake = Math.exp(-since * 16) * (.03 + .05 * l3);
  camera.position.set(Math.sin(t * .7) * .1 + Math.sin(t * 91) * shake, 4 + Math.cos(t * 83) * shake, 10.3 - beat * (.12 + .2 * l3)); camera.rotation.set(-.27, 0, Math.sin(t * 1.35) * (.012 + .03 * l3)); camera.fov = 60 + 5 * l3 - beat * 1.1; camera.updateProjectionMatrix();
  ground.material.map.offset.y = s / 10; track.material.map.offset.y = s / 12; railTex.offset.y = s / 1.6;
  for (const p of props) { p.wz = ((p.z + s) % LOOP) - LOOP + 9; p.o.position.z = p.wz; const pop = 1; p.o.visible = !(rev && Math.abs(p.o.position.x) < 1); }
  for (let i = 0; i < 2; i++) { const a = [S.l2 + 5.5, S.l3 + 6][i], k = (t - a) / 6; if (i === 0 || k > 0) { sleigh.visible = k > 0 && k < 1; sleigh.position.set(mix(-52, 68, k), 40 + k * 17, -185); sleigh.rotation.z = .14; if (sleigh.visible) break; } }
  for (const k of 'LR') { const c = T.lid(k, t), hitT = T.notes.findLast(e => e.t <= t && (e.side === k || e.side === 'B')), a = hitT ? t - hitT.t : 9, held = hitT && a < hitT.hold, f = held ? .75 + .15 * Math.sin(t * 30) : Math.exp(-a * 7); const p = pads[k], vis = 1 - smooth(S.wish + .4, S.wish + 1, t); p.p.material.opacity = (.55 + .45 * f) * vis; p.p.scale.setScalar(1 + .18 * f); p.g.material.opacity = (.12 + f) * vis; p.beam.material.opacity = f * .75 * vis; p.beam.scale.y = .5 + f * .5; }
  for (const o of tiles) {
    const z = s - o.s0; o.g.visible = t < o.e.t && z > -96; o.g.position.z = z; o.m.position.y = .04; o.m.scale.y = 1 + .12 * beat;
    if (o.tail) { const far = s - o.s1, near = Math.min(z, 0); o.tail.visible = t < o.e.t + o.e.hold && near > -96 && near > far; o.tail.scale.z = Math.max(.01, near - far); o.tail.position.z = (near + far) / 2; }
  }
  const tw = Math.floor(t * 4); bulbs.reset(); lightPts.forEach((q, i) => { const on = (i + tw) % 3 ? .75 : 1.5, y = q.l[1] * q.s - .25, ry = q.p.o.rotation.y, x = q.l[0] * q.s, z = q.l[2] * q.s; bulbs.put(q.p.o.position.x + x, y, q.p.wz + z + .1, q.c, q.p.o.visible ? on * (.8 + beat * .7) : 0, .62 * (q.big || 1)); });
  hero.visible = rev; const grow = rev ? 1 + .06 * Math.exp(-(t - S.reveal) * 3) * Math.sin((t - S.reveal) * 14) : 1; hero.scale.set(HS, HS * grow, HS); star.rotation.y = Math.sin(t * 1.4) * .5; moon.visible = moonGlow.visible = !rev; starGlow.material.opacity = .65 + .25 * beat;
  if (rev) heroData.lights.forEach(([x, y, z, c], i) => { if (z > -.3) bulbs.put(x * HS, y * HS - .3, HZ + z * HS + .2, bulb[c], (i + tw) % 3 ? .9 : 2, .85); }); bulbs.done();
  snow.reset(); for (const [x, y, z, r] of flakes) snow.put(x + Math.sin(t * 1.3 + r * 20) * .5, 15 - ((t * (1.6 + r * 1.6) + y) % 16), ((z + s * .62) % 60) - 49, white, .5 + r * .5, .1 + r * .14); snow.done();
  sparks.reset();
  for (const e of T.notes) {
    const a = t - e.t; if (a < 0 || a > e.hold + 1) continue; const n = e.side === 'B' ? 90 : 46, Q = M.rng(Math.round(e.t * 997)), col = C(tint[e.side]);
    for (let i = 0; i < n; i++) { const born = e.hold && e.t !== S.wish ? Q() * e.hold : 0, b = a - born, th = Q() * 6.283, v = 2 + Q() * 5.5, up = 4 + Q() * 8, life = .4 + Q() * .5; if (b < 0 || b > life) { continue; } const spread = e.side === 'B' ? (Q() - .5) * 4.8 : (Q() - .5) * 2; sparks.put(laneX[e.side] + spread + Math.cos(th) * v * b, .5 + up * b - 11 * b * b, Math.sin(th) * v * b * .6, i % 3 ? col : i % 2 ? gold : white, 1.7 * (1 - b / life), .2 + .3 * (i % 3 === 0)); }
  }
  if (rev) for (let f = 0; f < 11; f++) { const Q = M.rng(f * 31 + 4), a = t - S.reveal - f * .42, cx = (Q() - .5) * 18, cy = 14 + Q() * 9, col = bulb[f % 4]; if (a < 0 || a > 1.5) continue; for (let i = 0; i < 90; i++) { const u = Q() * 2 - 1, th = Q() * 6.283, r = 5.5 * (1 - Math.exp(-a * 3.2)) * (.8 + Q() * .2), q = Math.sqrt(1 - u * u); sparks.put(cx + Math.cos(th) * q * r, cy + u * r - a * a * 1.3, -30 + Math.sin(th) * q * r, i % 4 ? col : white, 2.2 * (1 - a / 1.5), .75); } }
  sparks.done(); veil.material.opacity = wishDark * .9; return { beat, l3, wishDark, rev };
}

function updateDeer(t, st) {
  const cl = T.lid('L', t), cr = T.lid('R', t), next = T.notes.find(e => e.t > t), look = next && next.t - t < .9 ? { L: -1, R: 1, B: 0 }[next.side] : 0, intro = 1 - smooth(-.2, .5, t);
  deer.root.position.set(0, -3.2 - intro * 2.4 - st.beat * .09, 0); deer.root.rotation.set(.02 + st.beat * .02, look * .05, (cl - cr) * .055 + Math.sin(t * 1.35) * .015); deer.root.scale.setScalar(1.05);
  for (const [k, c] of [['L', cl], ['R', cr]]) {
    const e = deer.eyes[k], wide = st.rev ? .12 : .1 * st.l3;                       // lid hinge: open = tipped back, shut = meets the lower lid
    e.up.rotation.x = mix(-1.02 - wide, .3, c); e.low.rotation.x = mix(.95 + wide * .5, .3, c);
    e.ball.rotation.set(-.1 - (st.rev ? .12 : 0), look * .2, 0); e.brow.position.y = 1.36 - c * .2 + wide; e.brow.rotation.z = Math.PI / 2 + e.d * (st.l3 * .28 * (1 - c) - .1 - c * .1);
    e.glow.material.opacity = c * .95 * (1 - st.wishDark); e.glow.scale.setScalar(5.2 + c * 1.6);
  }
  const both = Math.min(cl, cr); deer.nose.material.emissiveIntensity = .3 + both * .5 + st.beat * .15; deer.nose.scale.set(1.12 + both * .08, .88 + both * .08, .85); deer.noseGlow.material.opacity = .14 + both * .4; deer.noseGlow.scale.setScalar(2.4 + both * 1.5);
  deer.ears.forEach((e, i) => { e.rotation.z = (i ? 1 : -1) * (-.12 - st.beat * .16); }); deer.bulbs.forEach((b, i) => b.material.color.copy(bulb[i % 4]).multiplyScalar((i + Math.floor(t * 4)) % 2 ? 1.25 : .6)); rim.color.copy(mood.aur);
}

// ---------- captions, kept clear of TikTok's top bar, right rail and description ----------
function text(str, x, y, size, fill, { a = 1, s = 1, rot = 0, stroke = '#1a0830', lw = .2 } = {}) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.font = `${size}px Lilita`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * lw; ctx.strokeStyle = stroke; ctx.strokeText(str, 0, size * .055); ctx.strokeText(str, 0, 0); ctx.fillStyle = fill; ctx.fillText(str, 0, 0); ctx.restore();
}
const pop = a => a < 0 ? 0 : 1 + .45 * Math.exp(-a * 11) * Math.cos(a * 20) - Math.exp(-a * 26);
const span = (t, a, b, f = .18) => Math.min(smooth(a, a + .08, t), 1 - smooth(b - f, b, t));
function hud(t, st) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (t < 3.9) { const a = 1 - smooth(3.65, 3.9, t); text('¿AGUANTAS 1 MINUTO', 540, 268, 88, '#fff', { a }); text('SOLO CON LOS OJOS?', 540, 368, 96, '#ffd23f', { a, s: 1 + .03 * st.beat }); }
  for (const [h, l, x, c] of [[1, 'GUIÑA IZQUIERDO', 540, '#ff5c70'], [2, 'GUIÑA DERECHO', 540, '#3df08a'], [3, '¡LOS DOS!', 540, '#ffd23f']]) { const a = t - h + .32; if (a > 0 && a < .98) text(l, x, 520, 84, c, { a: 1 - smooth(.86, .98, a), s: pop(a) }); }
  const levels = [[S.l1, 'NIVEL 1', 'FÁCIL', '#6dffa4'], [S.l2, 'NIVEL 2', 'DIFÍCIL', '#ffd23f'], [S.l3, 'NIVEL 3', 'IMPOSIBLE', '#ff5964'], [S.final, 'NIVEL FINAL', '¡NO PARPADEES MAL!', '#ff9d2e']];
  const cur = levels.findLast(l => t >= l[0]);
  if (cur && t < S.wish) {
    const a = t - cur[0], big = span(a, 0, 1.6), small = smooth(1.5, 1.8, a) * (1 - smooth(S.wish - .2, S.wish, t));
    text(cur[1], 540, 300, 130, '#fff', { a: big, s: pop(a) }); text(cur[2], 540, 425, cur[2].length > 12 ? 82 : 112, cur[3], { a: big, s: pop(a - .12) });
    if (small > 0) { ctx.save(); ctx.globalAlpha = small; const p = clamp((t - S.l1) / (S.wish - S.l1)); ctx.fillStyle = 'rgba(10,8,36,.62)'; ctx.beginPath(); ctx.roundRect(190, 222, 700, 34, 17); ctx.fill(); ctx.fillStyle = cur[3]; ctx.beginPath(); ctx.roundRect(196, 228, Math.max(22, 688 * p), 22, 11); ctx.fill(); ctx.restore(); text(`${cur[1]} · ${cur[2].replace(/¡.*!/, 'RESISTE')}`, 540, 300, 52, '#fff', { a: small }); }
  }
  const e = T.notes.findLast(n => n.t <= t);
  if (e && t >= S.l1 && t < S.wish - .05 && t - e.t < 1.2) { const a = t - e.t, n = T.combo(t) - 3; if (n > 0) { const s = 1 + .28 * Math.exp(-a * 14), fade = cur && t - cur[0] < 1.55 && cur[0] !== S.l1 ? 0 : cur[0] === S.l1 && t - S.l1 < 1.55 ? 0 : 1; text(`COMBO ${n}`, 540, 405, 84, '#fff', { a: fade, s }); if (n % 10 === 0) text(['¡BIEN!', '¡PERFECTO!', '¡QUÉ OJOS!', '¡BRUTAL!'][(n / 10) % 4], 540, 520, 88, '#ffd23f', { a: fade * (1 - smooth(.25, .6, a)), s: pop(a + .05), rot: -.05 }); } }
  if (t > S.wish - .02 && t < S.reveal) { const a = span(t, S.wish, S.reveal, .15); text('CIERRA LOS OJOS…', 540, 480, 112, '#fff', { a: span(t, S.wish + .15, S.reveal, .15), s: pop(t - S.wish - .15) }); text('y pide un deseo', 540, 610, 96, '#ffd23f', { a: Math.min(a, smooth(S.wish + .9, S.wish + 1.3, t)) }); }
  if (st.rev) { const a = t - S.reveal; text('¡FELIZ', 540, 755, 140, '#fff', { s: pop(a) }); text('NAVIDAD!', 540, 893, 168, '#ff4358', { s: pop(a - .12), stroke: '#fff', lw: .13 }); text('¿Hasta qué nivel llegaste?', 540, 1022, 66, '#ffd23f', { a: smooth(1.3, 1.6, a), s: 1 + .03 * st.beat }); }
}

export function renderFrame(t) {
  const st = updateWorld(t); updateDeer(t, st); gl.clear(); gl.render(scene, camera); gl.clearDepth(); gl.render(front, fcam);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(gl.domElement, 0, 0);
  sg.filter = 'blur(5px) brightness(.85) contrast(1.9)'; sg.drawImage(out, 0, 0, 180, 320); sg.filter = 'none'; ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .34 + .08 * st.beat; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, out.width, out.height); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  hud(t, st); return out;
}
renderFrame(0);
window.videoSource = { duration: T.duration, canvas: out, renderFrame };
// Opening the page by hand: click to play the live version with sound.
const audio = document.getElementById('audio'); out.onclick = () => { if (audio.paused) { audio.play(); const loop = () => { renderFrame(audio.currentTime); if (!audio.paused) requestAnimationFrame(loop); }; loop(); } else audio.pause(); };
