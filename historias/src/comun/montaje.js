import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Render, cámara, luz ambiente y planos. Vale para la página y para grabar videos. */
export function montar(lienzo, escenario, calma = { matches: false }) {
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
  render.toneMapping = THREE.ACESFilmicToneMapping;
  render.toneMappingExposure = 1.02;
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(32, 1, .1, 200);
  escena.add(escenario.grupo);

  // el oro refleja este mismo cielo
  const pm = new THREE.PMREMGenerator(render);
  const aparte = new THREE.Scene();
  aparte.add(escenario.cielo.clone(), new THREE.HemisphereLight());
  escena.environment = pm.fromScene(aparte, .02).texture;
  escena.environmentIntensity = .55;

  const orbita = new OrbitControls(camara, lienzo);
  Object.assign(orbita, { enableDamping: true, enablePan: false, minDistance: 1.9, maxDistance: 9.5, minPolarAngle: .75, maxPolarAngle: 1.62, minAzimuthAngle: -1.25, maxAzimuthAngle: 1.25 });

  // Planos: hacia dónde mira, desde qué ángulo y qué alto y ancho debe caber.
  const PLANOS = {
    retrato: { mira: [0, 1.42, 0], az: .02, el: .03, alto: 3.0, ancho: 2.1, baja: .30 },
    cuento: { mira: [0, 1.80, .2], az: .03, el: .02, alto: 1.9, ancho: 1.6, baja: .26 },
    acertijo: { mira: [0, 2.0, .3], az: -.04, el: -.01, alto: 1.5, ancho: 1.35, baja: .30 },
  };
  let plano = 'retrato', viaje = 0;
  const hacia = { pos: new THREE.Vector3(), mira: new THREE.Vector3() };
  const calcular = () => {
    const p = PLANOS[plano], tan = Math.tan(camara.fov * Math.PI / 360);
    const d = Math.max(p.alto / 2 / tan / (1 - p.baja), p.ancho / 2 / tan / camara.aspect);
    hacia.mira.set(...p.mira);
    hacia.pos.set(Math.sin(p.az) * d, d * Math.sin(p.el), Math.cos(p.az) * d).add(hacia.mira);
  };
  const encuadrar = (n, corte) => {
    plano = n;
    camara.setViewOffset(innerWidth, innerHeight, 0, innerHeight * PLANOS[n].baja / 2, innerWidth, innerHeight);
    calcular();
    if (corte || calma.matches) { camara.position.copy(hacia.pos); orbita.target.copy(hacia.mira); viaje = 0; } else viaje = 2.6;
  };
  orbita.addEventListener('start', () => { viaje = 0; });

  const medir = () => {
    const w = innerWidth, h = innerHeight, px = Math.min(devicePixelRatio, w * h > 1.4e6 ? 1.5 : 2);
    render.setPixelRatio(px);
    render.setSize(w, h, false);
    camara.aspect = w / h;
    // sube la escena: el texto ocupa la parte baja
    camara.setViewOffset(w, h, 0, h * PLANOS[plano].baja / 2, w, h);
    camara.updateProjectionMatrix();
    escenario.densidad(px);
    encuadrar(plano, true);
  };
  return { render, escena, camara, orbita, escenario, encuadrar, medir, mover(dt) {
    if (viaje > 0) {
      viaje -= dt;
      const k = 1 - Math.exp(-dt * 2.1);
      camara.position.lerp(hacia.pos, k);
      orbita.target.lerp(hacia.mira, k);
    }
    orbita.update();
  } };
}
