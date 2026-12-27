import * as THREE from 'three';
import { estandar, relieve } from '../comun/materiales.js';

const crearAzar = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const C = h => new THREE.Color(h);

/** Claro de la selva. ambiente(noche, portal): noche 0 tarde dorada, 1 noche; portal 0..1 abre el cielo. */
export function crearSelva() {
  const azar = crearAzar(90210), entre = (a, b) => a + azar() * (b - a);
  const grupo = new THREE.Group();

  const U = { noche: { value: 0 }, portal: { value: 0 }, t: { value: 0 } };
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float noche,portal,t;
float az(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+1.),f.x),f.y);}
void main(){vec3 v=normalize(d);float h=max(v.y,0.);
vec3 dia=mix(vec3(.80,.60,.22),vec3(.12,.46,.50),smoothstep(0.,.55,h));
vec3 noc=mix(vec3(.035,.13,.17),vec3(.012,.022,.075),smoothstep(0.,.6,h));
vec2 q=vec2(atan(v.x,-v.z),asin(v.y))*70.;vec2 c=floor(q),f=fract(q)-.5;float e=az(c);
noc+=vec3(.8,.9,1.)*step(.972,e)*smoothstep(.16,.0,length(f+vec2(az(c+7.)-.5,az(c+3.)-.5)*.6))*(.6+.4*sin(t*3.+e*90.));
vec3 col=mix(dia,noc,noche);
vec2 w=vec2(atan(v.x,-v.z),asin(v.y)-.62);float r=length(w*vec2(1.,1.5)),a=atan(w.y,w.x);
float R=.42*portal;float g1=a+r*9.-t*1.4,g2=a+r*15.-t*2.;float br=n2(vec2(cos(g1),sin(g1))*2.6+r*3.+9.)*.6+n2(vec2(cos(g2),sin(g2))*5.+r*7.+30.)*.4;
float dentro=portal<.01?0.:1.-smoothstep(R*.75,R,r);
col=mix(col,mix(vec3(.02,.0,.05),vec3(.45,.10,.85),br*smoothstep(0.,R+.001,r)*1.4),dentro);
col+=vec3(.35,1.,.65)*exp(-abs(r-R)*26.)*portal*(.6+br)+vec3(.25,.15,.6)*exp(-max(r-R,0.)*4.5)*portal*.55*br;
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  grupo.add(cielo);

  // --- suelo con musgo, senda de tierra y raíces
  const gs = new THREE.PlaneGeometry(70, 70, 120, 120).rotateX(-Math.PI / 2);
  const ps = gs.attributes.position;
  for (let i = 0; i < ps.count; i++) {
    const x = ps.getX(i), z = ps.getZ(i), r = Math.hypot(x, z + 2);
    ps.setY(i, Math.max(0, r - 6.5) * .10 * (1 + Math.sin(x * .7) * Math.cos(z * .6)) - .01);
  }
  gs.computeVertexNormals();
  const suelo = new THREE.Mesh(gs, relieve(estandar('#4f7a35', .95), {
    altura: 'return ruido(vP*2.2)*.5+ruido(vP*9.)*.3+ruido(vP*38.)*.2;',
    tinte: 'mix(vec3(.21,.125,.055),color,smoothstep(.40,.58,hh+.10*smoothstep(1.,5.,length(vP.xz+vec2(0.,2.)))))*(.55+.9*hh)', fuerza: .05,
  }));
  suelo.receiveShadow = true;
  grupo.add(suelo);

  // --- árboles gigantes con contrafuertes
  const corteza = relieve(estandar('#6b4a30', .95), {
    altura: 'float a=atan(vP.x,vP.z);return ruido(vec3(a*7.,vP.y*.7,1.))*.6+ruido(vP*vec3(14.,3.,14.))*.4;',
    tinte: 'mix(color*(.4+.9*hh),vec3(.16,.27,.07),smoothstep(.45,.75,ruido(vP*1.6))*.75)', fuerza: .09,
  });
  const tronco = (x, z, r, alto) => {
    const g = new THREE.CylinderGeometry(1, 1, alto, 40, 36, true).translate(0, alto / 2 - .3, 0);
    const p = g.attributes.position, f = azar() * 6, n = 4 + Math.floor(azar() * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i));
      const base = Math.exp(-Math.max(0, y) * 1.1);
      const R = r * (1 - .25 * y / alto + base * (.55 + .85 * Math.max(0, Math.cos(a * n + f)) ** 3)) * (1 + .05 * Math.sin(a * 5 + y * .8 + f));
      p.setXYZ(i, Math.sin(a) * R + Math.sin(y * .35 + f) * .16 * Math.min(1, y / 3), y, Math.cos(a) * R);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, corteza);
    m.position.set(x, 0, z);
    m.castShadow = m.receiveShadow = true;
    grupo.add(m);
  };
  [[-3.5, -2.0, .55], [3.9, -2.6, .62], [-6.2, -5.5, .8], [6.6, -6.0, .85], [-4.4, -10.5, .75], [4.9, -11, .8], [-9, -11, 1], [9.5, -12, 1], [1.8, -15, .8], [-1.9, -16.5, .9],
    [-5.2, 2.6, .6], [5.4, 2.4, .6], [-12, -4, 1], [12, -4, 1], [-7.5, -17, 1], [7, -18, 1]].forEach(([x, z, r]) => tronco(x, z, r, z < -8 ? 34 : 20));
  // rama donde se sienta el mono
  const rama = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-3.7, 1.25, -2.0], [-2.7, 1.55, -1.2], [-1.9, 1.60, -.75], [-1.0, 1.66, -.5], [-.55, 1.85, -.4]].map(p => new THREE.Vector3(...p))), 40, .10, 12), corteza);
  rama.castShadow = true;
  grupo.add(rama);

  // --- hojas: una sola hoja curva repetida miles de veces
  const hoja = (ancho, curva, color, n, colocar, dientes = 0) => {
    const g = new THREE.PlaneGeometry(1, 1, 4, 9).translate(0, .5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, v = p.getY(i);
      const w = ancho * Math.sin(Math.PI * Math.min(1, .04 + v * .98)) ** .8 * (1 - .35 * v) * (1 - dientes * (Math.floor(v * 9) % 2));
      p.setXYZ(i, u * w, v * (1 - curva * .3 * v), curva * v * v * .75 + Math.abs(u) * w * .38);
    }
    g.computeVertexNormals();
    const mat = relieve(new THREE.MeshStandardMaterial({ color: '#fff', roughness: .55, side: THREE.DoubleSide }), {
      altura: 'return smoothstep(.0,.05,abs(vU.x-.5))*.6+.4*abs(sin((vU.y*16.-abs(vU.x-.5)*9.)));',
      tinte: 'color*(.45+.75*hh)*(.45+.75*vU.y)', fuerza: .002,
      vertice: 'transformed.x+=sin(uT*1.3+instanceMatrix[3].x*2.+instanceMatrix[3].z)*.05*uv.y*uv.y;', uniforms: { uT: U.t },
    });
    const m = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
    o.rotation.order = 'YXZ';
    for (let i = 0; i < n; i++) {
      colocar(o, i);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.copy(C(color[Math.floor(azar() * color.length)])).multiplyScalar(entre(.75, 1.2)));
    }
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    grupo.add(m);
    return m;
  };
  const verdes = ['#3f8f3a', '#5fae3c', '#2c7a4a', '#86bf45', '#2f8f6a'];
  const matas = (n, rmin, rmax) => Array.from({ length: n }, () => {
    let x, z;
    do { const a = azar() * 6.283, r = entre(rmin, rmax); x = Math.sin(a) * r; z = Math.cos(a) * r - 2; } while ((z > .4 && Math.abs(x) < 3.0) || (Math.abs(x) < 2.6 && z > -7.8));
    return [x, z, entre(.7, 1.5)];
  });
  const m1 = matas(95, 2.9, 15);
  hoja(.17, 1, verdes, m1.length * 13, (o, i) => {
    const [x, z, s] = m1[Math.floor(i / 13)], a = (i % 13) / 13 * 6.283 + entre(-.2, .2);
    o.position.set(x, Math.max(0, Math.hypot(x, z + 2) - 6.5) * .1, z);
    o.rotation.set(entre(.25, .95), a, 0);
    o.scale.setScalar(s * entre(.7, 1.15));
  }, .35);
  const m2 = matas(46, 3.4, 13);
  hoja(.36, .8, ['#2f8a55', '#3aa060', '#1f6f58'], m2.length * 6, (o, i) => {
    const [x, z, s] = m2[Math.floor(i / 6)], a = (i % 6) / 6 * 6.283 + entre(-.3, .3);
    o.position.set(x, 0, z);
    o.rotation.set(entre(.15, .7), a, entre(-.15, .15));
    o.scale.setScalar(s * entre(1.1, 1.9));
  });
  // copas y hojas colgantes que enmarcan
  hoja(.26, .9, ['#2f7f3a', '#4f9f3a', '#1f6845'], 1500, (o) => {
    const a = azar() * 6.283, r = entre(3.6, 15);
    o.position.set(Math.sin(a) * r, entre(5.0, 9.5) + r * .12, Math.cos(a) * r - 3);
    if (Math.abs(o.position.x) < 3.4 && o.position.z > -13) o.position.x = Math.sign(o.position.x || 1) * entre(3.4, 6);
    o.rotation.set(entre(1.6, 3.0), azar() * 6.283, entre(-.4, .4));
    o.scale.setScalar(entre(1.1, 2.2));
  });
  // pasto corto
  hoja(.035, .7, ['#6fae3c', '#4d9440', '#93c04c'], 5200, (o) => {
    const a = azar() * 6.283, r = 1.2 + 9 * Math.sqrt(azar());
    o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r - 2);
    o.rotation.set(entre(.0, .6), azar() * 6.283, 0);
    o.scale.setScalar(entre(.08, .30) * (r < 3 ? .6 : 1));
  });
  // flores que brillan de noche
  const matFlor = new THREE.MeshStandardMaterial({ color: '#ff7ab8', emissive: '#ff4fa0', emissiveIntensity: .1, roughness: .5, side: THREE.DoubleSide });
  const gf = new THREE.SphereGeometry(.5, 8, 5, 0, 6.283, 0, 1.2).scale(.5, .25, 1).translate(0, 0, .45);
  const flores = new THREE.InstancedMesh(gf, matFlor, 60 * 5), of = new THREE.Object3D();
  of.rotation.order = 'YXZ';
  for (let i = 0; i < 60; i++) {
    const [x, z] = m1[i], s = entre(.10, .17), y = entre(.25, .75), dx = entre(-.4, .4);
    for (let j = 0; j < 5; j++) {
      of.position.set(x + dx, y, z + .35);
      of.rotation.set(-.5, j / 5 * 6.283, 0);
      of.scale.setScalar(s);
      of.updateMatrix();
      flores.setMatrixAt(i * 5 + j, of.matrix);
      flores.setColorAt(i * 5 + j, C(['#ff7ab8', '#ffb347', '#c98bff'][i % 3]));
    }
  }
  flores.frustumCulled = false;
  grupo.add(flores);

  // --- luciérnagas y polen
  const N = 150, pos = new Float32Array(N * 3), fase = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([entre(-6, 6), entre(.2, 4.5), entre(-9, 2.5)], i * 3); fase[i] = azar() * 6.28; }
  const gp = new THREE.BufferGeometry();
  gp.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gp.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
  const UP = { t: U.t, noche: U.noche, px: { value: 2 } };
  const puntos = new THREE.Points(gp, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: UP,
    vertexShader: `attribute float fase;uniform float t,px;varying float b;void main(){vec3 p=position+vec3(sin(t*.5+fase),sin(t*.8+fase*2.)*.6,cos(t*.4+fase))*.35;
b=.35+.65*pow(.5+.5*sin(t*2.+fase*5.),2.);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=px*70./-m.z*.55;gl_Position=projectionMatrix*m;}`,
    fragmentShader: 'uniform float noche;varying float b;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.85,.5)*.35,vec3(.75,1.,.35)*1.3,noche)*b*(exp(-r*r*9.)+.25*exp(-r*3.)*(1.-r)),1.)*step(r,1.);}',
  }));
  puntos.frustumCulled = false;
  grupo.add(puntos);

  // --- rayos de sol entre las copas
  const rayos = new THREE.Group();
  const mr = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;uniform float noche;void main(){float a=pow(sin(u.x*3.1416),2.)*smoothstep(0.,.35,u.y)*u.y;gl_FragColor=vec4(vec3(1.,.78,.40)*a*.20*(1.-noche),1.);}',
  });
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(entre(.5, 1.3), 11), mr);
    m.position.set(entre(-3.5, 3.5), 4.2, entre(-7, -2.5));
    m.rotation.set(0, entre(-.2, .2), -.42);
    rayos.add(m);
  }
  grupo.add(rayos);

  // --- luces
  const sol = new THREE.DirectionalLight('#ffd9a0', 3);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 9, bottom: -5, near: 1, far: 40 });
  sol.shadow.normalBias = .03;
  sol.shadow.bias = -.0004;
  const hemi = new THREE.HemisphereLight('#bfe8d8', '#3a4a22', 1);
  const contra = new THREE.DirectionalLight('#9fffd8', 1);
  contra.position.set(3, 5, -9);
  grupo.add(sol, sol.target, hemi, contra);
  const niebla = new THREE.FogExp2('#c9b26a', .045);

  return {
    grupo, cielo, suelo: 0, niebla, sol, hemi, rama,
    densidad(px) { UP.px.value = px; },
    ambiente(noche, portal = 0) {
      U.noche.value = noche; U.portal.value = portal;
      const mez = (a, b) => C(a).lerp(C(b), noche);
      niebla.color.copy(mez('#8fa04e', '#0b2b36'));
      niebla.density = .034 + noche * .023;
      sol.color.copy(mez('#ffd295', '#9fc4ff'));
      sol.intensity = 2.7 - noche * .4;
      sol.position.set(4 - noche * 7, 9, 6);
      hemi.color.copy(mez('#cdeccb', '#4f8fc0'));
      hemi.groundColor.copy(mez('#5a6a2a', '#0d2a26'));
      hemi.intensity = .75 + noche * .30;
      contra.color.copy(mez('#ffe9a8', '#7dffcf'));
      contra.intensity = 1.6 + portal * 1.6;
      matFlor.emissiveIntensity = .08 + noche * .9;
    },
    actualizar(t) { U.t.value = t; },
  };
}
