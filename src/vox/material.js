import * as THREE from 'three';

/**
 * 体素塑料材质：
 *  - 用面内 uv 在着色器里扰动法线，得到“积木倒角”高光与接缝，不增加三角面
 *  - 随屏幕导数淡出，远处不闪烁
 *  - aGlow 顶点属性控制自发光（只留给题眼线索）
 */
const VPARS = /* glsl */`
attribute vec2 aUv; attribute float aGlow;
varying vec2 vVUv; varying vec3 vTU; varying vec3 vTV; varying float vGlow;
vec3 voxU; vec3 voxV;
#ifdef CROWD
attribute float aPart; attribute float aTint;
attribute vec4 iPose; attribute vec4 iTint; attribute vec3 iTint2;
varying vec3 vTint; varying float vFlash;
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rotZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
mat3 limbM; vec3 limbP;
void limb(){
  limbM = mat3(1.); limbP = vec3(0.);
  if(aPart>4.5){ limbM = rotZ(iPose.w*.35)*rotX(iPose.w*.12); limbP=vec3(0.,.875,0.); }
  else if(aPart>3.5){ limbM = rotX(-iPose.z)*rotZ(iPose.z*.12); limbP=vec3(.44,.84,0.); }
  else if(aPart>2.5){ limbM = rotX(-iPose.y)*rotZ(-iPose.y*.12); limbP=vec3(-.44,.84,0.); }
  else if(aPart>1.5){ limbM = rotX(-iPose.x); limbP=vec3(.19,.375,0.); }
  else if(aPart>.5){ limbM = rotX(iPose.x); limbP=vec3(-.19,.375,0.); }
}
#endif
`;
const FPARS = /* glsl */`
varying vec2 vVUv; varying vec3 vTU; varying vec3 vTV; varying float vGlow;
uniform float uBevel; uniform float uGlowK; uniform vec3 uAdd;
#ifdef CROWD
varying vec3 vTint; varying float vFlash;
#endif
`;
export function patchVox(mat, { bevel = 0.17, glow = 1.7, crowd = false } = {}) {
  mat.defines = { ...(mat.defines || {}), ...(crowd ? { CROWD: 1 } : {}) };
  mat.userData.u = { uBevel: { value: bevel }, uGlowK: { value: glow }, uAdd: { value: new THREE.Color(0, 0, 0) } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, mat.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VPARS)
      .replace('#include <beginnormal_vertex>', /* glsl */`#include <beginnormal_vertex>
        voxU = abs(normal).zxy; voxV = abs(normal).yzx; vVUv = aUv; vGlow = aGlow;
        #ifdef CROWD
          limb(); objectNormal = limbM*objectNormal; voxU = limbM*voxU; voxV = limbM*voxV;
          vTint = aTint < .5 ? vec3(1.) : aTint < 1.5 ? iTint.rgb : iTint2;
          vFlash = iTint.a;
        #endif`)
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        #ifdef CROWD
          transformed = limbM*(transformed-limbP)+limbP;
        #endif
        #ifdef USE_INSTANCING
          voxU = mat3(instanceMatrix)*voxU; voxV = mat3(instanceMatrix)*voxV;
        #endif
        vTU = normalMatrix*voxU; vTV = normalMatrix*voxV;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FPARS)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        #ifdef CROWD
          diffuseColor.rgb *= vTint;
          float vLum = dot(diffuseColor.rgb, vec3(.35,.5,.15));
          diffuseColor.rgb = vFlash < 0. ? mix(diffuseColor.rgb, vec3(1.,.55,.05)*(vLum*.95+.08), -vFlash) : mix(diffuseColor.rgb, vec3(1.), vFlash);
        #endif
        vec2 vFw = fwidth(vVUv);
        float vFade = 1. - smoothstep(.12, .42, max(vFw.x, vFw.y));
        vec2 vB = vec2(uBevel) + vFw*.6;
        vec2 vHi = smoothstep(1.-vB, vec2(1.), vVUv);
        vec2 vLo = smoothstep(1.-vB, vec2(1.), 1.-vVUv);
        float vSeam = max(max(vHi.x,vHi.y), max(vLo.x,vLo.y));
        diffuseColor.rgb *= 1. - .26*vSeam*vSeam*vFade*(1.-vGlow);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        normal = normalize(normal + (normalize(vTU)*(vHi.x-vLo.x) + normalize(vTV)*(vHi.y-vLo.y))*.62*vFade);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb*vGlow*uGlowK + uAdd;`);
  };
  mat.customProgramCacheKey = () => 'vox' + (crowd ? 'C' : '');
  return mat;
}
export const makeVox = (o = {}) => {
  const { bevel, glow, crowd, ...p } = o;
  return patchVox(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0, envMapIntensity: 0.55, ...p }), { bevel, glow, crowd });
};
/** 场景共用材质 */
export const MAT = {
  vox: makeVox(),
  metal: makeVox({ roughness: 0.28, metalness: 0.55, envMapIntensity: 1 }),
  jelly: makeVox({ roughness: 0.12, transparent: true, opacity: 0.86, envMapIntensity: 1.2, bevel: 0.24 }),
  glass: makeVox({ roughness: 0.05, transparent: true, opacity: 0.1, envMapIntensity: 1.2, depthWrite: false, bevel: 0.12 }),
  tint: makeVox({ roughness: 0.08, transparent: true, opacity: 0.2, envMapIntensity: 1.6, depthWrite: false, bevel: 0.14 }),
  tintB: makeVox({ roughness: 0.6, transparent: true, opacity: 0.45, envMapIntensity: 0.5, depthWrite: false, bevel: 0.14, glow: 0.4 }),
  holo: makeVox({ roughness: 0.4, envMapIntensity: 0.4 }),
  black: new THREE.MeshBasicMaterial({ color: 0x1a0d1c }),
};
MAT.holo.userData.u.uAdd.value.setRGB(0.05, 0.05, 0.06);

export function crowdDepthMaterial() {
  const m = new THREE.MeshDepthMaterial();
  m.defines = { CROWD: 1 };
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VPARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nlimb(); transformed = limbM*(transformed-limbP)+limbP;');
  };
  m.customProgramCacheKey = () => 'voxCrowdDepth';
  return m;
}
