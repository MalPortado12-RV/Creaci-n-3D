import test from 'node:test';
import assert from 'node:assert/strict';
import { crearNarrador } from './narrador.js';
import { historias } from '../historias/aurelio.js';

const correr = (n, s) => { for (let t = 0; t < s; t += .05) n.avanzar(.05); };

test('una historia avanza sola hasta su última línea y ahí se queda', () => {
  const n = crearNarrador(() => {});
  n.empezar(historias[0]);
  correr(n, 120);
  assert.ok(n.estado().ultima);
  assert.equal(n.estado().hablando, false);
});

test('el acertijo no revela la respuesta hasta que se pide, ni con la pista', () => {
  const oidas = [];
  const n = crearNarrador((t, e) => t === 'linea' && oidas.push(e.linea.texto));
  const h = historias.find(x => x.respuesta);
  n.empezar(h);
  correr(n, 120);
  n.siguiente();
  n.pista();
  correr(n, 60);
  assert.ok(n.estado().esperaRespuesta);
  assert.ok(!oidas.includes(h.respuesta[0].texto));
  n.revelar();
  assert.equal(n.estado().linea.texto, h.respuesta[0].texto);
});

test('la pausa detiene el relato', () => {
  const n = crearNarrador(() => {});
  n.empezar(historias[0]);
  correr(n, 1);
  n.pausar();
  const antes = n.estado().dichas;
  correr(n, 10);
  assert.equal(n.estado().dichas, antes);
});
