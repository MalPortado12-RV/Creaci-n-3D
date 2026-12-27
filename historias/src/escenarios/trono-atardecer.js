import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { estandar, relieve } from '../comun/materiales.js';

const SOL = new THREE.Vector3(-.52, .13, -1).normalize();
const azar = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);

const piedra = (color, extra = {}) => relieve(estandar(color, .92, extra), {
  altura: 'return ruido(vP*3.)*.45+ruido(vP*11.)*.3+ruido(vP*46.)*.25;',
  tinte: 'color*(.62+.72*hh)', fuerza: .022,
});

/** Contrato común de los escenarios: { grupo, luces, cielo, suelo (altura de los pies), actualizar() }. */
export function crearTronoAtardecer() {
  const grupo = new THREE.Group();
  const poner = (geo, mat, x = 0, y = 0, z = 0, sombra = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = sombra;
    grupo.add(m);
    return m;
  };

  // --- cielo: durazno en el horizonte, ciruela arriba, sol bajo tras el trono
  const matCielo = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sol: { value: SOL }, t: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sol;uniform float t;
float az(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+1.),f.x),f.y);}
void main(){vec3 v=normalize(d);float h=max(v.y,0.),s=max(dot(v,sol),0.);
vec3 c=mix(vec3(.78,.27,.075),vec3(.50,.115,.105),smoothstep(0.,.20,h));
c=mix(c,vec3(.17,.05,.13),smoothstep(.13,.50,h));c=mix(c,vec3(.07,.035,.11),smoothstep(.45,1.,h));
c+=vec3(1.,.55,.20)*(pow(s,12.)*.22+pow(s,120.)*.5);
c=mix(c,vec3(3.2,1.9,.75),smoothstep(.99915,.9994,s));
vec2 q=vec2(atan(v.x,-v.z)*3.,v.y*22.);
float f=n2(q+vec2(t*.01,0.))*.5+n2(q*2.3+vec2(t*.016,3.))*.3+n2(q*5.1)*.2;
float nube=smoothstep(.52,.74,f)*smoothstep(.04,.12,h)*(1.-smoothstep(.34,.55,h));
c=mix(c,mix(vec3(.34,.08,.12),vec3(.95,.36,.13),pow(s,3.)),nube*.6);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), matCielo);
  grupo.add(cielo);

  // --- sabana en capas, cada vez más cerca del color del cielo
  const loma = (z, base, amp, color, semilla) => {
    const f = new THREE.Shape();
    f.moveTo(-90, -14);
    for (let x = -90; x <= 90; x += 1.5) f.lineTo(x, base + amp * (Math.sin(x * .07 + semilla) * .6 + Math.sin(x * .17 + semilla * 2.3) * .3 + Math.sin(x * .41 + semilla) * .1));
    f.lineTo(90, -14);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(f), new THREE.MeshBasicMaterial({ color, fog: false }));
    m.position.z = z;
    grupo.add(m);
  };
  loma(-78, 2.4, 3.2, '#c4583f', 1.2);
  loma(-62, .3, 2.2, '#96392f', 3.9);
  loma(-46, -1.5, 1.4, '#642530', 5.4);
  loma(-31, -2.6, .7, '#3a1726', 2.2);

  const acacia = (x, z, e, y) => {
    const g = [];
    const rama = (a, b, r) => {
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2, a[1] * .35 + b[1] * .65, 0), new THREE.Vector3(...b));
      g.push(new THREE.TubeGeometry(c, 8, r, 5).toNonIndexed());
    };
    rama([0, -1, 0], [.15, 1.7, 0], .11);
    for (const [bx, by] of [[-1.7, 3.0], [-.6, 3.3], [.7, 3.4], [1.9, 3.05]]) {
      rama([.12, 1.4, 0], [bx, by, 0], .055);
      for (let i = 0; i < 5; i++) {
        const copa = new THREE.IcosahedronGeometry(1, 1);
        copa.scale(.62 + azar() * .3, .15 + azar() * .08, .4);
        copa.translate(bx + (azar() - .5) * 1.3, by + .1 + azar() * .22, 0);
        g.push(copa.index ? copa.toNonIndexed() : copa);
      }
    }
    const m = new THREE.Mesh(mergeGeometries(g), new THREE.MeshBasicMaterial({ color: '#2a0f1c', fog: false }));
    m.scale.setScalar(e);
    m.position.set(x, y, z);
    grupo.add(m);
  };
  acacia(9.5, -26, 1.55, -2.4);
  acacia(-15, -28, 1.2, -2.5);
  acacia(19, -30, .9, -2.4);

  // --- terraza y gradas
  const losa = piedra('#a5745a');
  poner(new THREE.CylinderGeometry(9, 9.3, .6, 72), relieve(estandar('#7d5145', .95), {
    altura: `float r=length(vP.xz),an=atan(vP.z,vP.x);float fila=r/1.25;float n=floor(fila)*7.+5.;float col=an/6.2832*n+floor(fila)*.37;
vec2 f=abs(vec2(fract(fila),fract(col))-.5);float junta=max(smoothstep(.488,.497,f.x),smoothstep(.485,.497,f.y));
return (ruido(vP*5.)*.4+ruido(vP*21.)*.35)*(1.-junta*.85);`,
    tinte: 'color*(.62+.95*hh)', fuerza: .022,
  }), 0, -.96, 0);
  const grada = (r, h, y) => {
    const b = .045, pts = [[0, h], [r - b, h], [r - .012, h - .014], [r, h - b], [r - .02, h - b * 1.7], [r - .02, 0]];
    poner(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 96), losa, 0, y, -.15);
  };
  grada(3.3, .22, -.66);
  grada(2.72, .22, -.44);
  grada(2.16, .22, -.22);

  // --- respaldo del trono: arco de piedra con un sol dorado tras la cabeza
  const oro = new THREE.MeshStandardMaterial({ color: '#e2a441', metalness: 1, roughness: .34 });
  const arco = (w, y0, r) => {
    const s = new THREE.Shape();
    s.moveTo(-w, 0); s.lineTo(-w, y0); s.absarc(0, y0, r, Math.PI, 0, true); s.lineTo(w, 0); s.closePath();
    return s;
  };
  const marco = arco(1.32, 2.35, 1.32);
  marco.holes.push(arco(1.08, 2.35, 1.08));
  const ext = (depth, b = .03) => ({ depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 48 });
  poner(new THREE.ExtrudeGeometry(marco, ext(.42)), piedra('#b98465'), 0, 0, -1.98);
  poner(new THREE.ExtrudeGeometry(arco(1.2, 2.35, 1.2), ext(.2, .001)), piedra('#5d2a2f'), 0, 0, -1.94);
  const soles = [];
  const SY = 2.35, SZ = -1.70;
  for (let i = 0; i < 32; i++) {
    const largo = i % 2 ? .17 : .30, s = new THREE.Shape();
    s.moveTo(-.036, 0); s.quadraticCurveTo(-.026, largo * .6, 0, largo); s.quadraticCurveTo(.026, largo * .6, .036, 0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelSize: .006, bevelThickness: .008, bevelSegments: 2 });
    g.translate(0, .735, 0); g.rotateZ(-i / 32 * Math.PI * 2);
    soles.push(g);
  }
  const anillo = (r, g) => { const a = new THREE.TorusGeometry(r, g, 10, 96); return a.toNonIndexed(); };
  poner(mergeGeometries([...soles.map(g => g.index ? g.toNonIndexed() : g), anillo(.70, .024), anillo(.62, .010)]), oro, 0, SY, SZ);
  for (const s of [-1, 1]) {
    // jambas con remate de esfera
    poner(new THREE.BoxGeometry(.40, 1.02, .62), losa, s * 1.36, .51, -1.72);
    poner(new THREE.BoxGeometry(.48, .09, .70), losa, s * 1.36, 1.06, -1.72);
    poner(new THREE.SphereGeometry(.15, 32, 20), oro, s * 1.36, 1.25, -1.72);
  }

  // --- columnas a los lados
  const fuste = (h, rota) => {
    const g = new THREE.CylinderGeometry(.34, .40, h, 80, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
      if (r > .05) { const k = 1 - .055 * Math.abs(Math.sin(a * 10)); p.setX(i, x * k); p.setZ(i, z * k); }
      if (rota && p.getY(i) > h / 2 - .01) p.setY(i, h / 2 - .30 * Math.abs(Math.sin(a * 1.5 + 1)) - .10 * Math.sin(a * 5) * r);
    }
    g.computeVertexNormals();
    return g;
  };
  const mCol = piedra('#c08c6c');
  for (const [x, z, h, rota] of [[-3.7, -2.6, 5.2, 0], [3.7, -2.6, 5.2, 0], [-5.3, -.5, 1.7, 1], [5.4, -.7, 2.7, 1]]) {
    poner(new THREE.BoxGeometry(1.1, .22, 1.1), mCol, x, -.55, z);
    poner(new THREE.TorusGeometry(.42, .09, 12, 48).rotateX(Math.PI / 2), mCol, x, -.38, z);
    poner(fuste(h, rota), mCol, x, -.42 + h / 2, z);
    if (!rota) {
      poner(new THREE.CylinderGeometry(.56, .34, .34, 48), mCol, x, -.42 + h + .16, z);
      poner(new THREE.BoxGeometry(1.2, .2, 1.2), mCol, x, -.42 + h + .42, z);
    }
  }

  // --- braseros
  const llamas = [];
  const mFuego = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, f: { value: azar() * 9 } },
    vertexShader: `varying vec2 u;void main(){u=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy;gl_Position=projectionMatrix*c;}`,
    fragmentShader: `varying vec2 u;uniform float t,f;
float az(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(az(i),az(i+vec2(1,0)),q.x),mix(az(i+vec2(0,1)),az(i+1.),q.x),q.y);}
void main(){float y=u.y,x=(u.x-.5)*2.;x+=(n2(vec2(u.x*3.+f,y*3.-t*2.2))-.5)*y*1.1;
float w=.52*pow(1.-y,.7)*smoothstep(0.,.12,y+.05);float d=1.-smoothstep(w*.35,w+.02,abs(x));
float b=d*(.55+.6*n2(vec2(u.x*5.+f,y*4.-t*3.)))*(1.-smoothstep(.55,.95,y));
gl_FragColor=vec4(mix(vec3(1.,.22,.03),vec3(1.,.78,.30),b*b)*b*1.7,b);}`,
  });
  const luces = [];
  for (const s of [-1, 1]) {
    const x = s * 2.45, z = .15;
    const perfil = [[.0, 0], [.20, 0], [.17, .06], [.05, .13], [.045, .72], [.09, .78], [.27, .90], [.33, 1.02], [.30, 1.02], [.22, .93], [0, .90]].map(p => new THREE.Vector2(...p));
    poner(new THREE.LatheGeometry(perfil, 48), new THREE.MeshStandardMaterial({ color: '#7a4a22', metalness: .9, roughness: .45, side: THREE.DoubleSide }), x, -.44, z);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.62, .85), mFuego());
    m.position.set(x, .93, z);
    m.renderOrder = 3;
    grupo.add(m);
    const l = new THREE.PointLight('#ff8a35', 5.5, 7, 2);
    l.position.set(x, .95, z + .1);
    grupo.add(l);
    llamas.push(m); luces.push(l);
  }

  // --- luces: sol a contraluz, claridad cálida sobre el rostro
  const contra = new THREE.DirectionalLight('#ffae6e', 2.6);
  contra.position.set(-4.5, 4.2, -5.2);
  const clave = new THREE.DirectionalLight('#ffe8cf', 2.35);
  clave.position.set(3.2, 5.0, 5.5);
  clave.target.position.set(0, 1, 0);
  clave.castShadow = true;
  clave.shadow.mapSize.set(2048, 2048);
  Object.assign(clave.shadow.camera, { left: -4.6, right: 4.6, top: 4.4, bottom: -3.4, near: 1, far: 16 });
  clave.shadow.bias = -.0004;
  clave.shadow.normalBias = .045;
  clave.shadow.radius = 5;
  grupo.add(contra, clave, clave.target, new THREE.HemisphereLight('#e8b3a2', '#5a3630', 1.0));

  // --- motas de polvo dorado
  const N = 130, pos = new Float32Array(N * 3), fase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos.set([(azar() - .5) * 9, azar() * 4.2 - .4, (azar() - .5) * 6 + .4], i * 3);
    fase[i] = azar() * 6.28;
  }
  const gm = new THREE.BufferGeometry();
  gm.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gm.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
  const motas = new THREE.Points(gm, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, px: { value: 1 } },
    vertexShader: `attribute float fase;uniform float t,px;varying float b;void main(){vec3 p=position;
p.x+=sin(t*.21+fase)*.4;p.y+=sin(t*.16+fase*2.)*.35;p.z+=cos(t*.18+fase)*.3;b=.35+.65*pow(.5+.5*sin(t*.7+fase*3.),2.);
vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(9.+7.*fract(fase))/-m.z;}`,
    fragmentShader: 'varying float b;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.72,.36,1.)*b*.55*pow(max(0.,1.-r*2.),2.);}',
  }));
  grupo.add(motas);

  return {
    grupo, cielo, suelo: 0,
    densidad(px) { motas.material.uniforms.px.value = px; },
    actualizar(t) {
      matCielo.uniforms.t.value = motas.material.uniforms.t.value = t;
      llamas.forEach((m, i) => {
        m.material.uniforms.t.value = t;
        luces[i].intensity = 5.5 + Math.sin(t * 9 + i * 2) * .5 + Math.sin(t * 15.7 + i) * .4;
      });
    },
  };
}
