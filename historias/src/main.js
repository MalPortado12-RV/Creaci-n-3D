import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { crearNarrador } from './comun/narrador.js';
import { crearAurelio } from './personajes/aurelio/aurelio.js';
import { crearTronoAtardecer } from './escenarios/trono-atardecer.js';
import { historias } from './historias/aurelio.js';

const $ = id => document.getElementById(id);
const calma = matchMedia('(prefers-reduced-motion: reduce)');

function montar() {
  const lienzo = $('escena');
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
  render.toneMapping = THREE.ACESFilmicToneMapping;
  render.toneMappingExposure = 1.02;
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(32, 1, .1, 200);
  const escenario = crearTronoAtardecer();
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

async function empezar() {
  await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  const m = montar();
  const rey = await crearAurelio();
  rey.grupo.position.y = m.escenario.suelo;
  rey.calma(calma.matches);
  calma.addEventListener('change', () => rey.calma(calma.matches));
  m.escena.add(rey.grupo);

  let escrita = null;
  const narrador = crearNarrador((que, e) => {
    if (que === 'linea') {
      rey.gesto(e.linea.gesto);
      const si = document.createElement('span'), no = document.createElement('span'), p = document.createElement('span');
      no.className = 'por-decir';
      p.append(si, no);
      $('linea').replaceChildren(p);
      escrita = { si, no, texto: e.linea.texto };
    }
    escrita.si.textContent = escrita.texto.slice(0, e.dichas);
    escrita.no.textContent = escrita.texto.slice(e.dichas);
    const termino = e.dichas >= escrita.texto.length;
    $('acertijo').hidden = !(e.esperaRespuesta && termino);
    $('pista').hidden = !!e.linea.esPista;
    $('anterior').disabled = e.indice === 0;
    $('siguiente').disabled = termino && (e.ultima || e.esperaRespuesta);
    $('pausa').textContent = e.pausado ? 'Continuar' : 'Pausa';
    $('pausa').disabled = termino && (e.ultima || e.esperaRespuesta);
  });

  const abrir = h => {
    $('portada').hidden = $('menu').hidden = true;
    $('relato').hidden = false;
    $('titulo').textContent = h.titulo;
    m.encuadrar(h.respuesta ? 'acertijo' : 'cuento');
    narrador.empezar(h);
    $('volver').focus({ preventScroll: true });
  };
  const volver = () => {
    narrador.terminar();
    $('relato').hidden = true;
    $('portada').hidden = $('menu').hidden = false;
    rey.gesto('sereno');
    m.encuadrar('retrato');
  };
  $('menu').append(...historias.map(h => {
    const b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('span');
    b.type = 'button'; b.id = 'historia-' + h.id;
    t.textContent = h.tipo; s.textContent = h.titulo;
    b.append(t, s);
    b.onclick = () => abrir(h);
    return b;
  }));
  $('volver').onclick = volver;
  $('anterior').onclick = narrador.anterior;
  $('siguiente').onclick = narrador.siguiente;
  $('pausa').onclick = narrador.pausar;
  $('pista').onclick = () => { narrador.pista(); $('respuesta').focus({ preventScroll: true }); };
  $('respuesta').onclick = narrador.revelar;
  addEventListener('keydown', e => {
    if ($('relato').hidden) return;
    if (e.key === 'ArrowRight') narrador.siguiente();
    else if (e.key === 'ArrowLeft') narrador.anterior();
    else if (e.key === 'Escape') volver();
  });

  addEventListener('resize', m.medir);
  m.medir();
  const reloj = new THREE.Clock();
  let t = 0;
  const cuadro = () => {
    const dt = Math.min(reloj.getDelta(), .1);
    if (!calma.matches) t += dt;
    narrador.avanzar(dt);
    rey.hablar(narrador.estado().hablando);
    rey.actualizar(dt);
    m.escenario.actualizar(t);
    m.mover(dt);
    m.render.render(m.escena, m.camara);
  };
  cuadro();
  $('carga').remove();
  m.render.setAnimationLoop(cuadro);
  window.__viewer = { views: ['retrato', 'cuento', 'acertijo'], setView: n => (m.encuadrar(n, true), true), gesto: rey.gesto };
  window.__sceneReady = true;
}

empezar().catch(e => {
  console.error(e);
  $('carga').textContent = 'No pude mostrar la escena. Actualiza el navegador o activa la aceleración gráfica, y vuelve a cargar la página.';
});
