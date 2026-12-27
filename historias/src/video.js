// Reproduce un guion cuadro a cuadro para grabarlo: sin reloj, todo sale de t.
import { montar } from './comun/montaje.js';
import { crearAurelio } from './personajes/aurelio/aurelio.js';
import { crearTronoAtardecer } from './escenarios/trono-atardecer.js';

let semilla = 11;                       // mismo parpadeo en cada toma
Math.random = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const $ = id => document.getElementById(id);
const suave = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

const guion = await (await fetch(new URLSearchParams(location.search).get('guion'))).json();
const m = montar($('escena'), crearTronoAtardecer());
const rey = await crearAurelio();
m.escena.add(rey.grupo);
await document.fonts.load('700 37px Alegreya');
m.medir();
m.render.setPixelRatio(3);              // se reduce a 2×: bordes de pelo más limpios
m.render.setSize(innerWidth, innerHeight, false);
m.camara.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .13, innerWidth, innerHeight);

// una película añade su propio mundo; el trono sigue siendo el sitio del narrador
const peliculas = import.meta.glob('./peliculas/*.js');
const peli = guion.pelicula ? await (await peliculas[`./peliculas/${guion.pelicula}.js`]()).crearPelicula({ render: m.render, guion }) : null;
if (peli) {
  const de = id => guion.lineas.find(l => l.id === id), [a, b, c] = ['gancho', 'moraleja', 'gira'].map(de);
  guion.planos = [
    { t: 0, az: .05, el: -.03, d: 3.9, y: 2.02 }, { t: a.fin, az: .0, el: -.03, d: 3.0, y: 2.08 },
    { t: b.t - .3, az: -.12, el: 0, d: 4.7, y: 1.95 }, { t: b.fin + .4, az: -.02, el: -.01, d: 3.8, y: 2.03 }, { t: c.fin + .1, az: .03, el: -.03, d: 3.1, y: 2.07 },
  ];
}
const COLOR = { aurelio: '#ffc83d', chispa: '#5ff0c0', mono: '#ffa552', luna: '#dca6ff', alien: '#b4f25a', robot: '#ff6a4a' };
const llano = w => w.toLowerCase().replace(/[^\p{L}]/gu, '');
let escrito = null;
const subtitular = (s, t) => {
  if (s !== escrito) {
    escrito = s;
    const linea = document.createElement('div');
    linea.append(...(s?.texto.split(' ') ?? []).flatMap(w => {
      const e = document.createElement('span');
      e.textContent = w;
      if (s.clave?.some(c => llano(c) === llano(w))) e.style.color = COLOR[s.quien];
      return [e, ' '];
    }));
    $('sub').replaceChildren(linea);
    $('sub').className = 'peli' + (s?.grande ? ' grande' : '');
  }
  if (s) $('sub').style.transform = `scale(${.86 + .14 * suave((t - s.t) / .10)})`;
  $('sub').style.opacity = s ? 1 : 0;
};
let nitidez = 3;

const camara = t => {
  const p = guion.planos;
  let i = 0;
  while (i < p.length - 1 && t >= p[i + 1].t) i++;
  const a = p[i], b = p[i + 1] ?? a, k = b === a ? 0 : suave((t - a.t) / (b.t - a.t));
  const v = n => a[n] + (b[n] - a[n]) * k;
  const az = v('az'), el = v('el'), d = v('d'), y = v('y');
  m.camara.position.set(Math.sin(az) * d, y + Math.sin(el) * d, .25 + Math.cos(az) * d);
  m.camara.lookAt(0, y, .25);
};

let gesto = null, t = 0;
window.__cuadro = (i, sinPintar) => {
  const hasta = i / guion.fps;
  const dt = Math.max(1e-4, hasta - t);
  t = hasta;
  const g = guion.gestos.findLast(x => t >= x.t)?.gesto ?? 'sereno';
  if (g !== gesto) rey.gesto(gesto = g);
  rey.hablar(!peli || guion.lineas.some(l => l.quien === 'aurelio' && t >= l.t - .05 && t < l.fin + .1) ? guion.boca[i] ?? 0 : 0);
  rey.actualizar(dt);
  m.escenario.actualizar(t);
  camara(t);
  const s = guion.subtitulos.find(x => t >= x.t && t < x.fin);
  if (peli) {
    subtitular(s, t);
    const trono = peli.tronoEn(t);
    $('velo').style.opacity = trono ? .55 : .25;
    $('negro').style.opacity = suave((t - guion.duracion + .16) / .14);
    if (sinPintar) return;
    if (nitidez !== (trono ? 3 : 2)) { m.render.setPixelRatio(nitidez = trono ? 3 : 2); m.render.setSize(innerWidth, innerHeight, false); }
    if (trono) m.render.render(m.escena, m.camara);
    else { peli.actualizar(t, guion.boca[i] ?? 0); m.render.render(peli.escena, peli.camara); }
    return;
  }
  $('sub').textContent = s?.texto ?? '';
  $('sub').className = s?.grande ? 'grande' : '';
  $('sub').style.opacity = s ? Math.min(1, (t - s.t) / .14, (s.fin - t) / .10) : 0;
  $('negro').style.opacity = Math.max(1 - suave(t / .35), suave((t - guion.duracion + .7) / .6));
  if (!sinPintar) m.render.render(m.escena, m.camara);
};
for (let i = -45; i < 0; i++) { rey.actualizar(1 / guion.fps); }   // llega ya asentado en la pose
window.__cuadro(0);
window.__guion = guion;
window.__sceneReady = true;
