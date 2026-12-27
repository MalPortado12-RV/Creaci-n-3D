import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { relieve } from '../../comun/materiales.js';

const URLS = import.meta.glob('./*.glb', { query: '?url', import: 'default', eager: true });

/** Personaje de fábula. pose({boca, cabeza, mirada, parpado, ceno, ...giros}) fija todo a partir del instante t. */
export async function crearPersonaje(nombre, fase = 0) {
  const g = (await new GLTFLoader().loadAsync(URLS[`./${nombre}.glb`])).scene;
  const grupo = new THREE.Group();
  grupo.add(g);
  const N = n => g.getObjectByName(n);
  const vistos = new Set();
  g.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = !/Brillo|Globo|Boca/.test(o.name);
    o.receiveShadow = !/Brillo|Globo/.test(o.name);
    const m = o.material;
    if (vistos.has(m)) return;
    vistos.add(m);
    if (m.name === 'Piel') relieve(m, { altura: 'return ruido(vP*26.)*.5+ruido(vP*90.)*.5;', tinte: 'color*(.86+.28*hh)', fuerza: .0022 });
    if (m.name === 'Metal') relieve(m, { altura: 'return ruido(vP*3.)*.5+ruido(vP*22.)*.3+ruido(vP*70.)*.2;', tinte: 'mix(color*(.62+.65*hh),vec3(.30,.13,.05),smoothstep(.66,.80,hh)*.55)', fuerza: .010 });
    if (m.name === 'Crin') relieve(m, { altura: 'return .5+.5*sin(vU.x*70.);', tinte: 'color*(.72+.45*hh)', fuerza: .002 });
    if (m.name === 'Brillo') { m.emissive.set('#fff'); m.emissiveIntensity = 1; }
  });
  const reposo = {};
  g.traverse(o => { if (!o.isMesh) reposo[o.name] = { r: o.rotation.clone(), p: o.position.clone() }; });
  return {
    nombre, grupo, N,
    pose(t, { boca = 0, cabeza = [0, 0, 0], mirada = [0, 0], parpado = 0, ceno = 0, risa = 0, ...giros } = {}) {
      for (const [n, a] of Object.entries(reposo)) { const o = N(n); o.rotation.copy(a.r); }
      const ciclo = (t + fase) % 3.3, cierre = ciclo < .18 ? Math.sin(ciclo / .18 * Math.PI) : 0;
      const c = N('Cabeza');
      c.rotation.set(cabeza[0] + Math.sin(t * 1.7 + fase) * .015, cabeza[1] + Math.sin(t * .9 + fase) * .02, cabeza[2]);
      for (const [l, s] of [['D', 1], ['I', -1]]) {
        const ojo = N('Ojo' + l), tapa = N('Parpado' + l), abre = ojo?.userData.abre ?? 0;
        if (ojo) ojo.rotation.set(-mirada[1], abre + mirada[0], 0, 'YXZ');
        if (tapa) tapa.rotation.set(-.98 + Math.max(parpado, cierre) * 2.1, abre, s * ceno, 'YXZ');
        ojo?.traverse(o => { if (/Brillo/.test(o.name)) o.visible = Math.max(parpado, cierre) < .55; });
      }
      const b = N('Boca');
      if (b) { const v = Math.max(boca, risa); b.scale.set(1 + risa * .35 - boca * .12, .16 + v * 1.0, 1); }
      for (const [n, r] of Object.entries(giros)) N(n)?.rotation.set(...r);
      const resp = 1 + Math.sin(t * 2.3 + fase) * .006;
      g.scale.set(1 / Math.sqrt(resp), resp, 1 / Math.sqrt(resp));
    },
  };
}
