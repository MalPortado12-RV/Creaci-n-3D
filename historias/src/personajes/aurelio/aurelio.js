import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { relieve } from '../../comun/materiales.js';
import modelo from './aurelio.glb?inline';

// Poses como objetivos: [cabeceo, giro, inclinación] de la cabeza, párpado (0 abierto,
// 1 cerrado), orejas (+ atentas), mirada [x, y].
const GESTOS = {
  sereno: { cabeza: [.02, 0, 0], parpado: .15, orejas: 0, mirada: [0, 0] },
  lejos: { cabeza: [-.13, .34, .02], parpado: .13, orejas: .3, mirada: [.22, .06] },
  abajo: { cabeza: [.21, -.12, -.03], parpado: .14, orejas: -.35, mirada: [0, -.16] },
  curioso: { cabeza: [.03, -.06, .20], parpado: .13, orejas: .55, mirada: [0, .03] },
  severo: { cabeza: [.12, .06, 0], parpado: .17, orejas: -.25, mirada: [0, .08] },
  picaro: { cabeza: [.07, .17, -.15], parpado: .16, orejas: .4, mirada: [-.24, .03] },
  asiente: { cabeza: [.03, 0, .02], parpado: .14, orejas: .15, mirada: [0, 0], asentir: 1 },
  cierra: { cabeza: [.16, 0, 0], parpado: 1, orejas: -.2, mirada: [0, 0] },
};
export const gestos = Object.keys(GESTOS);

const bytes = url => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer;

/** Contrato común de los personajes: { grupo, foco, gesto(), hablar(), actualizar() }. */
export async function crearAurelio() {
  const { scene: grupo } = await new GLTFLoader().parseAsync(bytes(modelo), '');
  const reloj = { value: 0 };
  const viento = { uT: reloj };

  const respira = `float rs=smoothstep(.7,1.2,position.y)*(1.-smoothstep(1.6,1.95,position.y));
transformed+=normal*rs*.010*(.5+.5*sin(uT*1.35));`;
  const mece = (k, cuerpo) => `float fs=fract(floor(uv.x)*.618)*6.28,ts=uv.y*uv.y;
transformed+=vec3(sin(uT*1.15+fs+position.y*2.)*.8+sin(uT*2.3+fs*2.)*.3,sin(uT*1.6+fs)*.25,cos(uT*.95+fs)*.6)*ts*${k};
${cuerpo ? 'transformed+=normalize(position*vec3(1.,0.,1.)+1e-4)*.009*(.5+.5*sin(uT*1.35));' : ''}`;

  const acabados = {
    Pelaje: m => relieve(m, {
      altura: 'float a=ruido(vP*vec3(150.,26.,95.)),b=ruido(vP*vec3(60.,12.,44.)+7.);return a*.6+b*.4;',
      tinte: 'color*(.80+.38*hh)', fuerza: .0030, vertice: respira, uniforms: viento,
    }),
    Melena: m => relieve(m, {
      altura: 'float x=fract(vU.x);float n=floor(vU.x);return ruido(vec3(x*17.,vU.y*1.6,n*3.1))*.65+ruido(vec3(x*42.,vU.y*2.5,n*5.7))*.35;',
      tinte: 'color*(.80+.85*hh)', fuerza: .0075, vertice: mece('.026', false), uniforms: viento,
    }),
    Manto: m => {
      m.side = THREE.DoubleSide;
      // terciopelo con pequeños soles bordados
      return relieve(m, {
        altura: 'return ruido(vP*260.)*.5+ruido(vP*90.)*.5;',
        tinte: `mix(color*(.82+.3*hh),vec3(.62,.34,.075),(1.-step(.5,color.g*6.))*sol(vU))`,
        fuerza: .0012, uniforms: viento,
        vertice: 'float lib=smoothstep(.45,1.,uv.y)*smoothstep(.03,.3,position.y);transformed.z+=lib*.012*sin(uT*.9+uv.x*9.);',
      });
    },
  };
  const hechos = new Map();
  grupo.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = !/Bigotes|Brillo|Ojo|Parpado/.test(o.name);
    o.receiveShadow = !/Brillo|Ojo/.test(o.name);
    const n = o.material.name;
    if (!hechos.has(n)) {
      acabados[n]?.(o.material);
      if (n === 'Manto') {
        const base = o.material.onBeforeCompile;
        o.material.onBeforeCompile = s => {
          base(s);
          s.fragmentShader = s.fragmentShader.replace('float altura(){', `float sol(vec2 u){
 vec2 q=vec2(u.x*26.,u.y*9.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;f.x*=(.4+1.75*u.y)*.58;f*=1.15;
 float r=length(f),a=atan(f.y,f.x);float w=fwidth(r)+.004;
 float d=1.-smoothstep(.075-w,.075+w,r);
 float rayo=(1.-smoothstep(.0,.35,abs(sin(a*4.))-.12))*smoothstep(.10,.115,r)*(1.-smoothstep(.17,.185,r));
 return max(d,rayo)*.9*step(.3,u.y);}
float altura(){`);
        };
      }
      if (n === 'Brillo') { o.material = new THREE.MeshBasicMaterial({ color: '#fff6e4', name: n }); }
      hechos.set(n, o.material);
    } else o.material = hechos.get(n);
  });

  const nodo = n => grupo.getObjectByName(n);
  const cabeza = nodo('Cabeza'), mandibula = nodo('Mandibula'), borla = nodo('Borla'), cola = nodo('Cola');
  const lados = ['I', 'D'].map((l, i) => ({
    signo: i ? 1 : -1, ojo: nodo('Ojo' + l), brillo: nodo('OjoBrillo' + l), sup: nodo('ParpadoSup' + l), inf: nodo('ParpadoInf' + l), oreja: nodo('Oreja' + l),
  }));
  lados.forEach(l => { l.reposo = l.oreja.rotation.clone(); });

  // La punta de la cola golpea suavemente el suelo: solo se levanta el último tramo.
  for (const o of [cola, borla]) {
    const mat = o.material = o.material.clone();
    relieve(mat, {
      altura: 'return ruido(vP*vec3(120.));', tinte: 'color*(.8+.35*hh)', fuerza: .002, uniforms: { uT: reloj, uCola: (o.userData.cola = { value: 0 }) },
      vertice: 'float tc=smoothstep(.62,1.,uv.y);transformed.y+=tc*uCola*.16;transformed.x+=tc*uCola*.05;',
    });
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = s => { base(s); s.vertexShader = 'uniform float uCola;\n' + s.vertexShader; };
  }

  let meta = GESTOS.sereno, desde = 0, t = 0, hablando = false, boca = 0, parpadeo = 2.5, quieto = false;
  const a = { p: 0, y: 0, r: 0, parpado: .04, orejas: 0, mx: 0, my: 0 };
  const foco = new THREE.Vector3();

  // tres cuartos: el cuerpo se gira un poco y la cabeza vuelve hacia quien escucha
  grupo.rotation.y = .24;
  const GIRO = -.17;

  return {
    grupo,
    get foco() { return cabeza.getWorldPosition(foco); },
    gesto(n) { meta = GESTOS[n] ?? GESTOS.sereno; desde = t; },
    /** true/false mueve la boca sola; un número de 0 a 1 la abre según el audio. */
    hablar(v) { hablando = v; },
    /** Con movimiento reducido conserva gestos y boca, sin viento ni vaivenes. */
    calma(v) { quieto = v; },
    actualizar(dt) {
      t += dt;
      if (!quieto) reloj.value = t;
      const vivo = quieto ? 0 : 1;
      const k = 1 - Math.exp(-dt * 2.6);
      const cabeceo = meta.asentir ? Math.sin(Math.min((t - desde) * 3.2, Math.PI * 2)) * .10 : 0;
      a.p += (meta.cabeza[0] + cabeceo + vivo * Math.sin(t * .7) * .010 - a.p) * (meta.asentir ? k * 2 : k);
      a.y += (GIRO + meta.cabeza[1] + vivo * Math.sin(t * .37) * .022 - a.y) * k;
      a.r += (meta.cabeza[2] + vivo * Math.sin(t * .51 + 1) * .008 - a.r) * k;
      a.orejas += (meta.orejas - a.orejas) * k * 1.6;
      a.mx += (meta.mirada[0] - a.mx) * k * 2;
      a.my += (meta.mirada[1] - a.my) * k * 2;
      a.parpado += (meta.parpado - a.parpado) * k * 1.8;
      const habla = typeof hablando === 'number' ? hablando : hablando ? Math.max(0, Math.sin(t * 13.1) * .55 + Math.sin(t * 7.3 + 1) * .45 + .18) : 0;
      boca += (habla - boca) * (1 - Math.exp(-dt * 24));
      cabeza.rotation.set(a.p - boca * .012, a.y, a.r);
      mandibula.rotation.x = boca * .23;

      if ((parpadeo -= dt) < -.2) parpadeo = 2.2 + Math.random() * 3.6;
      const cierre = parpadeo < 0 ? Math.sin(Math.min(1, -parpadeo / .2) * Math.PI) : 0;
      const p = Math.max(a.parpado, cierre);
      for (const l of lados) {
        l.sup.rotation.set(-.70 + p * .88 - a.my * .4 * (1 - p), 0, l.signo * .10 * (1 - p));
        l.inf.rotation.set(.52 - p * .36, 0, 0);
        l.ojo.rotation.set(-a.my, a.mx - l.signo * .03, 0);
        l.brillo.visible = p < .45;
        const tic = vivo * Math.max(0, Math.sin(t * .43 + l.signo) - .985) * 14 * Math.sin(t * 26);
        l.oreja.rotation.set(l.reposo.x + a.orejas * .12, l.reposo.y - l.signo * a.orejas * .30, l.reposo.z - l.signo * (a.orejas * .16 + tic));
      }
      const golpe = vivo * Math.max(0, Math.sin(t * .55)) ** 3 * (.6 + .4 * Math.sin(t * 2.2));
      cola.userData.cola.value = borla.userData.cola.value = golpe;
    },
  };
}
