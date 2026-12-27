import * as THREE from 'three';
import { montar } from './comun/montaje.js';
import { crearNarrador } from './comun/narrador.js';
import { crearAurelio } from './personajes/aurelio/aurelio.js';
import { crearTronoAtardecer } from './escenarios/trono-atardecer.js';
import { historias } from './historias/aurelio.js';

const $ = id => document.getElementById(id);
const calma = matchMedia('(prefers-reduced-motion: reduce)');

async function empezar() {
  await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  const m = montar($('escena'), crearTronoAtardecer(), calma);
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
