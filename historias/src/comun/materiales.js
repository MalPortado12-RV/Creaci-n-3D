import * as THREE from 'three';

export const RUIDO = `
float az(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ruido(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(az(i),az(i+vec3(1,0,0)),f.x),mix(az(i+vec3(0,1,0)),az(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(az(i+vec3(0,0,1)),az(i+vec3(1,0,1)),f.x),mix(az(i+vec3(0,1,1)),az(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** Añade relieve y variación de color a un material estándar.
 *  altura: GLSL que devuelve float usando vP (posición local) y vU (uv). */
export function relieve(mat, { altura, tinte = 'color', fuerza = 1, vertice = '', uniforms = {} }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    const usaUv = /vU/.test(altura + tinte);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vP;${usaUv ? 'varying vec2 vU;' : ''}
uniform float uT;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vP=position;${usaUv ? 'vU=uv;' : ''}${vertice}`);
    s.uniforms.uT ??= { value: 0 };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vP;${usaUv ? 'varying vec2 vU;' : ''}
${RUIDO}
float altura(){${altura}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float hh=altura();{vec3 color=diffuseColor.rgb;diffuseColor.rgb=${tinte};}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec3 r1=cross(dy,normal),r2=cross(normal,dx);float de=dot(dx,r1);
 vec3 g=${fuerza.toFixed(5)}*sign(de)*(dFdx(hh)*r1+dFdy(hh)*r2)/max(abs(de),1e-9);
 g*=min(1.,.45/max(length(g),1e-5))*(1.-smoothstep(.12,.32,fwidth(hh)));
 normal=normalize(normal-g);}`);
  };
  mat.customProgramCacheKey = () => altura + tinte + vertice + fuerza;
  return mat;
}

export const estandar = (color, roughness = .85, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });
