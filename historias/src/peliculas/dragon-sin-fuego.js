import * as THREE from 'three';
import { crearSelva } from '../escenarios/selva.js';
import { crearPersonaje } from '../personajes/fabula/reparto.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lim = x => Math.min(1, Math.max(0, x));
const suave = x => { x = lim(x); return x * x * (3 - 2 * x); };
const mez = (a, b, k) => a + (b - a) * k;
const paso = (t, a, b) => suave((t - a) / (b - a));
const PI = Math.PI;

/** Todo depende solo de t: la película se puede grabar por tramos. */
export async function crearPelicula({ render, guion }) {
  const L = Object.fromEntries(guion.lineas.map(l => [l.id, l]));
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, .05, 200);
  const selva = crearSelva();
  escena.add(selva.grupo);
  escena.fog = selva.niebla;
  const pm = new THREE.PMREMGenerator(render), entorno = [0, 1].map(n => {
    selva.ambiente(n, 0);
    const e = new THREE.Scene();
    e.add(selva.cielo.clone(), new THREE.HemisphereLight());
    return pm.fromScene(e, .03).texture;
  });
  selva.densidad(2);

  const [chispa, luna, mono, alien, robot] = await Promise.all(['chispa', 'luna', 'mono', 'alien', 'robot'].map((n, i) => crearPersonaje(n, i * .77)));
  for (const p of [chispa, luna, mono, robot]) escena.add(p.grupo);
  robot.grupo.scale.setScalar(1.5);

  // --- brillos aditivos: ojo, cuerno, botón, estelas
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const cx = cv.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 1], [.12, .62], [.35, .20], [.7, .045], [1, 0]].forEach(([p, a]) => gr.addColorStop(p, `rgba(255,255,255,${a})`));
  cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  const halo = (color, padre = escena, normal = false) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, fog: false, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending }));
    s.visible = false;
    padre.add(s);
    return s;
  };
  const poner = (s, p, tam, a) => { s.visible = a > .004 && tam > .001; s.position.copy(p); s.scale.setScalar(Math.max(tam, .001)); s.material.opacity = a; };
  const hOjo = halo('#ff4a1f'), hCuerno = halo('#e6b0ff'), hPecho = halo('#a45bff'), hBoton = halo('#ff2030');
  const chispas = Array.from({ length: 46 }, (_, i) => halo(['#ffd27a', '#e79bff', '#8fd0ff'][i % 3]));
  const humo = Array.from({ length: 22 }, () => halo('#4a4f55', escena, true));
  const polvo = Array.from({ length: 26 }, () => halo('#a08a66', escena, true));
  const az = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

  const mOjo = robot.N('OjoLuz').material, mBoton = robot.N('BotonRojo').material, mCuerno = luna.N('Cuerno').material;
  mOjo.emissive.set('#ff3a10'); mBoton.emissive.set('#ff1020'); mCuerno.emissive.set('#c58bff');
  const luzOjo = new THREE.PointLight('#ff5a30', 0, 14, 1.6), luzNave = new THREE.SpotLight('#8dffc8', 0, 26, .42, .7, 1.1);
  escena.add(luzOjo, luzNave, luzNave.target);

  // --- la nave
  const nave = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#8f9fb5', metalness: .85, roughness: .28 });
  const casco = new THREE.Mesh(new THREE.LatheGeometry([[0, -.42], [.55, -.40], [.95, -.22], [1.75, -.02], [1.82, .05], [1.70, .11], [1.0, .24], [.82, .30], [.80, .24], [0, .20]].map(p => new THREE.Vector2(...p)), 72), metal);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(.84, .05, 12, 60).rotateX(PI / 2).translate(0, .30, 0), new THREE.MeshStandardMaterial({ color: '#e0a848', metalness: .9, roughness: .3 }));
  const domo = new THREE.Mesh(new THREE.SphereGeometry(.84, 40, 20, 0, PI * 2, 0, PI / 2).scale(1, 1.55, 1).translate(0, .28, 0), new THREE.MeshStandardMaterial({ color: '#bff5ff', metalness: .1, roughness: .03, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide }));
  const luces = Array.from({ length: 14 }, (_, i) => {
    const a = i / 14 * PI * 2, m = new THREE.Mesh(new THREE.SphereGeometry(.075, 14, 10), new THREE.MeshStandardMaterial({ color: '#222', emissive: i % 2 ? '#6dffb0' : '#ff6fd0' }));
    m.position.set(Math.sin(a) * 1.42, .16, Math.cos(a) * 1.42);
    nave.add(m);
    return m;
  });
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(.5, 2.5, 9, 48, 1, true).translate(0, -4.9, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, t: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;uniform float a,t;void main(){gl_FragColor=vec4(vec3(.40,1.,.68)*a*(.10+.28*u.y)*(.8+.2*sin(u.y*60.+t*14.)),1.);}',
  }));
  alien.grupo.position.y = .27;
  alien.grupo.scale.setScalar(.98);
  nave.add(casco, aro, domo, haz, alien.grupo);
  const hNave = halo('#6dffb0', nave);
  escena.add(nave);

  // --- plátano del mono
  const platano = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(0, -.09, 0), V(.075, 0, 0), V(0, .10, 0)), 20, .026, 10), new THREE.MeshStandardMaterial({ color: '#ffd23c', roughness: .5 }));
  platano.position.set(.10, -.40, .25);
  platano.rotation.set(.4, 0, -.5);
  mono.N('BrazoD').add(platano);

  // --- los otros: ojos que se encienden en la oscuridad al final
  const otros = [[0, -5.2, 1.25], [-2.2, -8, 1.45], [2.3, -8.4, 1.45], [-.3, -11.5, 1.75], [-3.9, -12.5, 1.6], [3.8, -13, 1.6], [0, -19, 3.7]].map(([x, z, k], i) => {
    const g = robot.grupo.clone();
    g.position.set(x, 0, z);
    g.scale.setScalar(k);
    g.getObjectByName('Cabeza').rotation.set(.16, x * -.06, 0);
    const luz = g.getObjectByName('OjoLuz');
    luz.material = luz.material.clone();
    luz.material.fog = false;
    escena.add(g);
    return { g, luz, k, h: halo('#ff3a14'), en: i === 6 ? 1.0 : [.05, .28, .40, .58, .68, .76][i] };
  });

  const tt = {};
  tt.gigante = mez(L.gancho.t, L.gancho.fin, .55); tt.dedo = mez(L.gancho.t, L.gancho.fin, .80);
  tt.sopla = L.chispa.fin + .28; tt.cae = L.alien.fin + .35; tt.clic = L.boton.fin + .50; tt.tumba = L.boton.fin + 1.95;
  tt.huye = L.mama.fin + .05; tt.fiesta = L.mama.fin + .55; tt.ojos = L.gira.fin + .02;
  const ROBOT = V(0, 0, -5), PIE = V(-.50, .48, -4.03);

  // [desde, nombre]: cortes rápidos, uno por idea
  const TOMAS = [
    [0, 'trono'], [tt.gigante - .1, 'adelanto'], [tt.dedo - .05, 'dedo'], [L.chispa.t - .15, 'presenta'], [tt.sopla - .45, 'sopla'], [L.burla.t - .12, 'mono'], [L.magia.t - .12, 'luna'],
    [L.cielo.t - .12, 'cielo'], [L.alien.t - .22, 'alien'], [L.alien.fin + .06, 'cae'], [L.traga.t + .05, 'traga'], [L.robo.t - .25, 'robo'], [L.busca.t - .35, 'ojo'], [L.busca.fin - .15, 'escanea'],
    [L.cero.t - .05, 'cero'], [L.camina.t - .1, 'cara'], [mez(L.camina.t, L.camina.fin, .43), 'camina'], [L.boton.t - .25, 'boton'], [tt.clic + .16, 'apaga'], [L.mama.t - .15, 'mama'], [tt.huye, 'huye'],
    [tt.fiesta, 'fiesta'], [L.moraleja.t - .25, 'trono'], [tt.ojos, 'final'],
  ];

  const p0 = V(), p1 = V(), a0 = V(), b0 = V();
  const cam = (de, a, mira, miraA, fov, k) => {
    camara.position.copy(p0.set(...de)).lerp(p1.set(...a), k);
    a0.set(...mira).lerp(b0.set(...miraA), k);
    camara.lookAt(a0);
    camara.fov = fov;
  };

  return {
    escena, camara,
    tronoEn: t => TOMAS.findLast(x => t >= x[0] - 1e-6)[1] === 'trono',
    actualizar(t, boca) {
      let i = TOMAS.findLastIndex(x => t >= x[0] - 1e-6);
      const n = TOMAS[i][1], ini = TOMAS[i][0], fin = TOMAS[i + 1]?.[0] ?? guion.duracion, u = lim((t - ini) / (fin - ini)), s = t - ini;
      const habla = q => (guion.lineas.some(l => l.quien === q && t >= l.t - .05 && t <= l.fin + .1) ? boca : 0);
      const temblor = Math.max(...[tt.cae, tt.tumba].map(e => (t > e ? Math.exp(-(t - e) * 5) : 0)), n === 'final' ? .25 * paso(t, tt.ojos + 1, tt.ojos + 1.1) * Math.exp(-(t - tt.ojos - 1) * 2) : 0);

      // --- ambiente
      const noche = n === 'presenta' || n === 'sopla' || n === 'mono' || n === 'luna' ? 0 : n === 'cielo' ? paso(s, 0, .9) : 1;
      const portal = n === 'cielo' ? paso(s, .25, 1.15) : ['alien', 'cae', 'traga', 'mama', 'huye'].includes(n) ? 1 - .999 * (n === 'huye' ? paso(s, .25, .5) : 0) : 0;
      selva.ambiente(noche, portal);
      selva.actualizar(t);
      escena.environment = entorno[noche > .5 ? 1 : 0];
      escena.environmentIntensity = mez(.45, 1.1, noche);
      const T0 = n === 'final' ? .12 : 1;
      if (n === 'final') { selva.sol.intensity *= .10; escena.environmentIntensity = .16; selva.hemi.intensity *= .35; }
      for (const h of [hOjo, hCuerno, hPecho, hBoton, ...chispas, ...humo, ...polvo]) h.visible = false;
      for (const o of otros) o.h.visible = o.g.visible = false;

      // --- colocación por defecto
      const visR = !['presenta', 'sopla', 'mono', 'luna', 'cielo', 'alien', 'mama', 'final'].includes(n);
      robot.grupo.visible = visR;
      selva.rama.visible = !['final', 'adelanto', 'traga', 'boton', 'fiesta'].includes(n);
      mono.grupo.visible = !['cero', 'adelanto', 'dedo', 'boton', 'apaga', 'final', 'camina'].includes(n);
      luna.grupo.visible = !['cero', 'adelanto', 'dedo', 'boton', 'apaga', 'final', 'camina', 'mono'].includes(n);
      chispa.grupo.visible = !['final', 'ojo', 'cero', 'alien', 'mama'].includes(n);
      chispa.grupo.position.set(0, 0, 0); chispa.grupo.rotation.set(0, 0, 0); chispa.grupo.scale.setScalar(1);
      luna.grupo.position.set(1.25, 0, -.75); luna.grupo.rotation.set(0, -.55, 0);
      mono.grupo.position.set(-1.28, 1.80, -.56); mono.grupo.rotation.set(0, .35, 0);
      robot.grupo.position.copy(ROBOT); robot.grupo.rotation.set(0, 0, 0);

      const PC = { boca: habla('chispa'), AlaD: [0, .25 + Math.sin(t * 5) * .16, 0], AlaI: [0, -.25 - Math.sin(t * 5) * .16, 0] };
      const PL = { boca: habla('luna'), cabeza: [.05, 0, 0] };
      const PM = { boca: habla('mono'), BrazoD: [-.4, 0, .2] };
      const PR = { cabeza: [.10, 0, 0], BrazoD: [-.12, 0, .06], BrazoI: [-.12, 0, -.06] };
      const PA = { boca: habla('alien') };
      let ojo = 1, magia = 1, traga = 0, robotCae = 0;

      // --- tomas
      switch (n) {
        case 'adelanto':
          chispa.grupo.position.set(-.15, 0, -1.6); chispa.grupo.rotation.y = PI - .25;
          cam([.55, .42, .75], [.45, .38, .35], [-.05, 2.7, -4.5], [-.05, 2.95, -4.5], 58, u);
          PR.cabeza = [.42, 0, 0]; PR.BrazoD = [-.7, 0, .5]; PR.BrazoI = [-.7, 0, -.5]; traga = .8;
          break;
        case 'dedo':
          chispa.grupo.position.set(0, 0, -1.2);
          cam([.10, 1.02, 1.35], [.06, 1.0, .95], [.06, .86, -1.2], [.06, .86, -1.2], 34, suave(u));
          PC.BrazoD = [-2.55, 0, .30 + Math.sin(t * 14) * .08]; PC.cabeza = [-.02, -.08, -.16]; PC.risa = .45; PC.parpado = .05;
          break;
        case 'presenta':
          cam([.75, .62, 3.6], [.28, .80, 2.45], [0, .78, 0], [0, .80, 0], 34, suave(u));
          PC.cabeza = [mez(.22, .02, paso(u, .2, .7)), .10, .06]; PC.mirada = [0, mez(-.2, .05, paso(u, .2, .7))]; PC.ceno = -.18;
          PC.BrazoD = [-.15, 0, .10]; PC.BrazoI = [-.15, 0, -.10];
          luna.grupo.position.set(2.05, 0, -1.9);
          break;
        case 'sopla': {
          const infla = paso(t, ini, tt.sopla - .05) * (1 - paso(t, tt.sopla, tt.sopla + .12));
          cam([.62, .98, 1.75], [.55, 1.0, 1.62], [.05, .92, .15], [.05, .92, .15], 36, u);
          chispa.grupo.scale.set(1 + infla * .10, 1 + infla * .05, 1 + infla * .10);
          PC.cabeza = [mez(0, -.30, infla) + .10 * paso(t, tt.sopla, tt.sopla + .1), .16, 0]; PC.ceno = .22 * infla - .25 * paso(t, tt.sopla + .3, tt.sopla + .5);
          PC.boca = t > tt.sopla ? .55 * (1 - paso(t, tt.sopla + .45, tt.sopla + .7)) : .04; PC.parpado = .12 * infla;
          PC.mirada = [.05, t > tt.sopla ? .25 : 0];
          PC.BrazoD = [-.5 * infla, 0, .5 * infla]; PC.BrazoI = [-.5 * infla, 0, -.5 * infla];
          humo.forEach((h, j) => {
            const v = t - tt.sopla - j * .022;
            if (v < 0) return;
            const k = lim(v / 1.0);
            poner(h, V(.08 + (1 - (1 - k) ** 2) * (.20 + .22 * az(j)), .78 + k * k * (.10 + .42 * az(j + 5)) - .04 * az(j + 3), .44 + (1 - (1 - k) ** 2) * .22), .13 + .30 * k, 1 - k ** 1.6);
          });
          break;
        }
        case 'mono': {
          const r = Math.sin(t * 24) * .5 + .5, g = paso(t, L.burla.fin - .1, L.burla.fin);
          cam([-1.05, 2.42, 1.15], [-1.12, 2.40, .85], [-1.27, 2.36, -.5], [-1.27, 2.36, -.5], 34, suave(u));
          PM.cabeza = [-.12 + g * r * .10, .05, .12 * Math.sin(t * 9)]; PM.risa = g * (.6 + r * .4); PM.parpado = g * .62; PM.ceno = -.30 * g;
          PM.BrazoD = [-1.55 + Math.sin(t * 12) * .18, 0, .15]; PM.BrazoI = [-.4, 0, .55 + r * .2 * g];
          mono.grupo.position.y += r * .02 * g;
          break;
        }
        case 'luna': {
          const b = paso(t, L.magia.t + .75, L.magia.t + 1.0);
          luna.grupo.position.set(1.0, 0, -.6); luna.grupo.rotation.y = -.50;
          cam([.25, 1.62, 2.05], [.38, 1.75, 1.55], [.80, 1.72, -.1], [.80, 1.80, -.1], 36, suave(u));
          PL.cabeza = [-.10 + .10 * Math.sin(s * 5), .18, .10 * Math.sin(s * 4)]; PL.parpado = .10 * (1 - b); PL.mirada = [-.1, 0];
          chispa.grupo.visible = false; magia = 1 + b * 2.4;
          break;
        }
        case 'cielo':
          luna.grupo.position.set(1.2, 0, -.6); luna.grupo.rotation.y = PI + .25; chispa.grupo.rotation.y = PI; mono.grupo.rotation.y = PI - .3;
          PL.cabeza = [-.45, 0, 0]; PC.cabeza = [-.45, 0, 0]; PM.cabeza = [-.45, 0, 0];
          cam([.2, .75, 4.3], [.1, .62, 3.9], [0, 1.9, -4], [0, 3.9, -5.5], 58, paso(u, .05, .55));
          break;
        case 'alien': case 'mama': {
          const m = n === 'mama';
          cam(m ? [.5, 5.0, -1.95] : [-.55, 4.95, -1.6], m ? [.3, 5.05, -2.15] : [-.25, 5.05, -2.15], [0, 4.92, -5], [0, 4.96, -5], 36, m ? u : suave(u));
          const f = Math.sin(t * (m ? 26 : 9));
          PA.BrazoD = m ? [-2.2 + f * .3, 0, .4] : [-1.1 - .5 * suave(u) + f * .08, 0, .75]; PA.BrazoI = m ? [-2.2 - f * .3, 0, -.4] : [-1.1 - .5 * suave(u) - f * .08, 0, -.75];
          PA.cabeza = m ? [-.10, f * .10, f * .05] : [.06 - .16 * suave(u), Math.sin(t * 3) * .10, .06]; PA.risa = m ? 0 : .35 * paso(t, L.alien.fin - .1, L.alien.fin); PA.mirada = [0, 0];
          break;
        }
        case 'cae': {
          const k = lim((t - ini) / (tt.cae - ini));
          robot.grupo.position.y = 13 * (1 - k * k);
          cam([1.5, .55, 2.9], [1.4, .50, 2.6], [0, 2.4, -5], [0, 2.7, -5], 58, u);
          chispa.grupo.position.set(-.1, t > tt.cae ? Math.max(0, Math.sin((t - tt.cae) * 9) * .22 * Math.exp(-(t - tt.cae) * 3)) : 0, -.6); chispa.grupo.rotation.y = PI;
          luna.grupo.visible = false; robotCae = 1;
          break;
        }
        case 'traga':
          chispa.grupo.position.set(-.75, 0, -1.7); chispa.grupo.rotation.y = PI - .3; luna.grupo.rotation.y = PI + .5; luna.grupo.position.set(1.5, 0, -2.2); mono.grupo.visible = false;
          cam([.35, .60, 1.2], [.30, .75, .3], [0, 3.7, -5], [0, 3.95, -5], 56, suave(u));
          PR.cabeza = [.22, 0, 0]; PR.BrazoD = [-.9, 0, .7]; PR.BrazoI = [-.9, 0, -.7]; traga = 1;
          break;
        case 'robo':
          luna.grupo.position.set(.35, 0, -.9); luna.grupo.rotation.y = -.35; chispa.grupo.visible = mono.grupo.visible = false;
          cam([-.35, 1.62, 1.9], [-.1, 1.70, 1.45], [.20, 1.80, -.5], [.18, 1.84, -.5], 42, suave(u));
          magia = 2.6 * (1 - paso(u, .35, .8)); traga = 1;
          PL.cabeza = [-.30 * paso(u, 0, .3) + .35 * paso(u, .72, .95), .15, Math.sin(t * 30) * .03 * (1 - u)]; PL.ceno = -.35; PL.mirada = [-.1, .25 * (1 - u)]; PL.boca = Math.max(PL.boca, .25);
          break;
        case 'ojo':
          cam([.35, 5.5, -.9], [.10, 5.62, -2.0], [0, 5.72, -4.3], [0, 5.72, -4.3], 40, suave(u));
          PR.cabeza = [.02, Math.sin(s * 3.2) * .30, 0]; ojo = 1.2 + .5 * Math.sin(t * 20) * boca + boca * .6;
          break;
        case 'escanea': case 'cara': {
          const c = n === 'cara', k = paso(u, .35, .6);
          chispa.grupo.position.set(-.1, 0, -.9);
          cam([.25, .95, 1.25], [.12, .95, c ? .75 : 1.05], [-.08, .86, -.9], [-.08, .88, -.9], 36, suave(u));
          PC.cabeza = c ? [mez(.05, -.05, k), 0, mez(.16, 0, k)] : [-.12 + Math.sin(t * 40) * .012, 0, 0]; PC.mirada = c ? [mez(.35, 0, paso(u, .15, .3)) * (u < .15 ? -1 : 1), .05] : [0, .3];
          PC.ceno = c ? mez(-.2, .26, k) : -.32; PC.risa = c ? .35 * k : .12;
          PC.BrazoD = c ? [-.2, 0, .1] : [-1.3, 0, -.55]; PC.BrazoI = c ? [-.2, 0, -.1] : [-1.3, 0, .55];
          luna.grupo.position.set(1.7, 0, -2.6); ojo = c ? .8 : 1.6;
          break;
        }
        case 'cero':
          cam([-.55, 4.9, -.6], [-.45, 5.0, -.9], [0, 5.55, -4.4], [0, 5.55, -4.4], 44, u);
          PR.cabeza = [.12, 0, .30 * paso(s, .05, .22)]; PR.BrazoD = [-.1, 0, .1]; ojo = Math.sin(t * 38) > -.2 ? 1.25 : .25;
          break;
        case 'camina': {
          const q = u * 1.9, z = mez(-.9, -2.75, u);
          chispa.grupo.position.set(mez(.1, -.35, u), Math.abs(Math.sin(q * PI * 2)) * .055, z); chispa.grupo.rotation.set(0, PI + .08, Math.sin(q * PI * 2) * .09);
          PC.PataD = [Math.sin(q * PI * 2) * .75, 0, 0]; PC.PataI = [-Math.sin(q * PI * 2) * .75, 0, 0]; PC.BrazoD = [-Math.sin(q * PI * 2) * .7, 0, .12]; PC.BrazoI = [Math.sin(q * PI * 2) * .7, 0, -.12];
          PC.cabeza = [-.25, 0, 0];
          cam([.75, .55, 1.15], [.45, .50, -.55], [-.05, 1.9, -4], [-.15, 2.1, -5], 60, suave(u));
          PR.cabeza = [.40, 0, .24]; ojo = Math.sin(t * 30) > -.5 ? 1 : .4;
          break;
        }
        case 'boton': {
          const pres = paso(t, tt.clic - .28, tt.clic), curioso = 1 - paso(t, tt.clic - .5, tt.clic - .3);
          chispa.grupo.position.copy(PIE); chispa.grupo.rotation.y = PI + .22;
          cam([-2.45, 1.45, -3.62], [-2.12, 1.35, -3.80], [-.55, 1.16, -4.18], [-.60, 1.10, -4.22], 48, suave(u));
          PC.cabeza = [.10, .62, .18 * curioso]; PC.mirada = [mez(-.42, .15, pres), -.12]; PC.BrazoD = [mez(-.35, -.92, pres), 0, -.06]; PC.risa = .40 * pres;
          robot.N('Boton').position.z = .37;
          break;
        }
        case 'apaga': {
          const d = t - tt.clic, inc = lim((t - (tt.tumba - .75)) / .75);
          chispa.grupo.position.copy(PIE).add(V(.75 * paso(s, .15, .55), -.48 * paso(s, .15, .55), 1.9 * paso(s, .15, .55))); chispa.grupo.rotation.y = PI - 3.4 * paso(t, tt.tumba + .05, tt.tumba + .35);
          cam([.9, .62, .3], [.8, .60, .6], [-.1, 3.1, -5], [-.25, mez(3.1, 1.35, paso(t, tt.tumba - .3, tt.tumba + .25)), -4], 60, u);
          PR.cabeza = [.15 + .55 * paso(d, .2, .9), 0, Math.sin(t * 34) * .05 * (1 - paso(d, .5, .9))]; PR.BrazoD = [.2 * paso(d, .2, .9), 0, 0]; PR.BrazoI = PR.BrazoD;
          ojo = d < .85 ? (Math.sin(t * 47) > d * 2 - .9 ? 1.2 * (1 - d) : .05) : 0;
          robot.grupo.rotation.x = -PI / 2 * inc * inc * .97; robot.grupo.position.y = .75 * inc * inc;
          PC.risa = t > tt.tumba + .2 ? .7 : 0; PC.cabeza = t > tt.tumba + .2 ? [0, .1, .12] : [-.3, 0, 0];
          break;
        }
        case 'huye': case 'fiesta': {
          robot.grupo.rotation.x = -PI / 2 * .97; robot.grupo.position.y = .75; ojo = 0;
          if (n === 'huye') {
            chispa.grupo.position.set(-.5, 0, -1); luna.grupo.rotation.y = PI + .4; chispa.grupo.rotation.y = PI;
            cam([.2, .8, 3.6], [.2, .8, 3.5], [0, 2.8, -5], [0, 4.2, -5], 58, u);
          } else {
            const br = Math.abs(Math.sin(t * 8.6));
            chispa.grupo.position.set(-.05, br * .24, -.2); luna.grupo.position.set(.88, br * .04, -.9); luna.grupo.rotation.y = -.35;
            PC.BrazoD = [-2.7, 0, .35]; PC.BrazoI = [-2.7, 0, -.35]; PC.risa = .9; PC.cabeza = [-.1, 0, Math.sin(t * 8.6) * .1];
            PM.BrazoD = [-2.8, 0, .3]; PM.BrazoI = [-2.8, 0, -.3]; PM.risa = 1; PL.risa = .5; PL.cabeza = [-.12, .25, 0]; mono.grupo.position.set(-.85, br * .16 + .08, -.7); magia = 2.6;
            cam([.05, 1.0, 4.5], [.05, 1.0, 4.0], [.05, 1.12, -.5], [.05, 1.12, -.5], 46, suave(u));
          }
          break;
        }
        case 'final': {
          cam([.5, 1.0, 3.6], [.3, 1.1, 2.6], [0, 4.0, -5], [0, 4.9, -5], 62, suave(u));
          otros.forEach(o => {
            const e = tt.ojos + o.en, a = paso(t, e, e + .07);
            o.g.visible = true; o.luz.material.emissiveIntensity = 2.8 * a; o.luz.material.color.set(a > .1 ? '#ff5a2a' : '#1a0805');
            poner(o.h, p1.set(o.g.position.x, 3.8 * o.k, o.g.position.z + .85 * o.k), 2.2 * o.k, a);
          });
          break;
        }
        default:
      }

      // --- nave
      const visN = ['cielo', 'alien', 'cae', 'traga', 'mama', 'huye'].includes(n);
      nave.visible = visN;
      const lejos = n === 'cielo' ? 1 - paso(s, .75, 1.75) : 0, huye = n === 'huye' ? lim(s / .42) ** 2.4 : 0;
      const cerca = n === 'alien' || n === 'mama';
      nave.position.set(Math.sin(t * 1.1) * .10 + huye * 9, (cerca ? 4.2 : n === 'cielo' ? 5.7 : 7.2) + Math.sin(t * 1.9) * .08 + lejos * 7 + huye * 22, (cerca ? -5 : n === 'traga' || n === 'cae' ? -9 : -6.5) - lejos * 16 - huye * 24);
      nave.scale.setScalar(mez(1, .15, lejos) * (cerca ? 1 : 1.25));
      nave.rotation.set(cerca ? .06 : .22, 0, Math.sin(t * 1.3) * .05 - huye * .7);
      luces.forEach((l, j) => { l.material.emissiveIntensity = .4 + 3 * Math.max(0, Math.sin(t * 9 - j * PI * 2 / 7)); });
      haz.material.uniforms.a.value = n === 'cielo' ? paso(s, 1.5, 1.8) : 0; haz.material.uniforms.t.value = t;
      hNave.visible = visN && !cerca; hNave.position.set(0, -.25, 0); hNave.scale.setScalar(5.5); hNave.material.opacity = cerca ? .10 : .35;
      luzNave.intensity = n === 'cielo' ? 160 * paso(s, 1.5, 1.8) : cerca ? 0 : 0;
      luzNave.position.copy(nave.position); luzNave.target.position.set(0, 0, -3);

      // --- poses y luces que dependen de ellas
      chispa.pose(t, PC); luna.pose(t, PL); mono.pose(t, PM); alien.pose(t, PA); robot.pose(t, PR);
      mOjo.emissiveIntensity = ojo * 2.6; mOjo.color.set(ojo > .05 ? '#ff5a2a' : '#2a0d08');
      const botonHundido = n === 'boton' && t > tt.clic - .04;
      robot.N('BotonRojo').position.z = botonHundido || ['apaga', 'huye', 'fiesta'].includes(n) ? -.035 : 0;
      mBoton.emissiveIntensity = n === 'boton' ? 1.1 + .9 * Math.sin(t * 9) : .8;
      mCuerno.emissiveIntensity = Math.max(0, magia - .75) * (noche ? .7 : .4) + .05; mCuerno.color.set(magia < .2 ? '#6f6a72' : '#ffd27a');
      escena.updateMatrixWorld(true);
      if (visR) {
        robot.N('OjoLuz').getWorldPosition(p0); p1.copy(camara.position).sub(p0).setLength(.35);
        const de = ['apaga', 'huye', 'fiesta'].includes(n) && ojo < .05 ? 0 : 1;
        poner(hOjo, p0.clone().add(p1), 2.6 * de, .55 * ojo);
        luzOjo.position.copy(p0).add(V(0, -.3, 1.2)); luzOjo.intensity = 14 * ojo;
        if (traga && n !== 'robo') { const c = V(0, 3.78, -4.0); poner(hPecho, c, 3.4 + Math.sin(t * 17) * .3, .85 * traga); }
        if (n === 'boton') { robot.N('BotonRojo').getWorldPosition(p0); poner(hBoton, p0.add(V(-.1, 0, .12)), .85, .30 + .22 * Math.sin(t * 9)); }
      } else luzOjo.intensity = 0;
      if (n === 'escanea') { luzOjo.position.set(0, 2.2, 2.2); luzOjo.intensity = 26 * (.6 + .4 * Math.sin(t * 22)); }
      if (luna.grupo.visible && magia > .3) { luna.N('Cuerno').getWorldPosition(p0); poner(hCuerno, V(0, .52, .30).applyMatrix4(luna.N('Cabeza').matrixWorld), .5 + magia * .16, (noche ? .16 : .07) * magia); }
      if (magia > 1.6 || (n === 'robo')) {
        const base = V(0, .50, .28).applyMatrix4(luna.N('Cabeza').matrixWorld).clone();
        chispas.forEach((h, j) => {
          const k = (t * (n === 'robo' ? 1.5 : .8) + az(j)) % 1;
          if (n === 'robo') {
            const a = j * 2.4 + k * 9;                                  // la magia se va en espiral hacia el robot
            const f = (1 - paso(u, .75, 1)) * Math.sin(k * PI);
            poner(h, V(mez(base.x, -1.1, k) + Math.cos(a) * .16 * (1 - k), mez(base.y, 3.5, k * k) + Math.sin(a) * .16 * (1 - k), mez(base.z, .5, k)), .15 + .10 * az(j + 8), .95 * f);
          } else {
            const a = az(j + 20) * PI * 2, r = .1 + k * .75;
            poner(h, V(base.x + Math.cos(a) * r, base.y + Math.sin(a) * r * .8 - k * k * .25, base.z + .1), .06 + .10 * az(j + 8), Math.sin(k * PI) * lim((magia - 1.2)));
          }
        });
      }
      if (n === 'traga') {
        chispas.forEach((h, j) => {
          const k = (t * .9 + az(j)) % 1, a = az(j + 3) * 6.28 + k * 5, r = (1 - k) * (2 + az(j + 7) * 2.5);
          poner(h, V(Math.cos(a) * r, 3.78 + Math.sin(a) * r * .8, -3.9 + (1 - k) * 2.5), .14 + .16 * az(j + 8), Math.sin(k * PI) * .9);
        });
      }
      for (const [e, r] of [[tt.cae, 1], [tt.tumba, 1.7]]) {
        if ((n === 'cae' && e === tt.cae) || (n === 'apaga' && e === tt.tumba)) {
          polvo.forEach((h, j) => {
            const v = t - e; if (v < 0) return;
            const k = 1 - Math.exp(-v * 3.2), a = j / 26 * 6.28;
            poner(h, V(Math.sin(a) * (1 + k * 2.6 * r), .25 + k * .7 * az(j), (r > 1 ? -7.5 : -5) + Math.cos(a) * (1 + k * 1.6 * r)), .8 + k * 2, .55 * Math.exp(-v * 1.7));
          });
        }
      }

      // --- cámara viva: respiración mínima y golpes
      camara.position.x += Math.sin(t * 1.3) * .008 + Math.sin(t * 71) * .07 * temblor;
      camara.position.y += Math.sin(t * 1.7) * .006 + Math.sin(t * 83) * .09 * temblor;
      camara.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .07, innerWidth, innerHeight);
      camara.updateProjectionMatrix();
      return T0;
    },
  };
}
