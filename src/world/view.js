import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { damp } from '../core/ease.js';

const ASPECT = 9 / 16;
/** 双场景合成：群岛与剧场各用自己的机位/灯光，画进同一张 HDR 缓冲 */
class DualPass extends Pass {
  constructor(v) { super(); this.v = v; this.needsSwap = false; }
  render(r, w, read) {
    const { v } = this; r.setRenderTarget(this.renderToScreen ? null : read);
    r.autoClear = false; r.setClearColor(0x1a1030, 1); r.clear();
    r.render(v.scene, v.cam); r.clearDepth(); r.render(v.top, v.cam); r.clearDepth(); r.render(v.stage, v.tcam); r.autoClear = true;
  }
}
const Final = {
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() }, uTilt: { value: 1 }, uFlash: { value: 0 }, uBeat: { value: 0 }, uExp: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uTilt,uFlash,uBeat,uExp;
    vec3 neutral(vec3 c){ float s=.8-.04,d=.15; float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o;
      float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float e=1.-s; float np=1.-e*e/(p+e-s); c*=np/p; float g=1.-1./(d*(p-np)+1.); return mix(c,vec3(np),g); }
    vec3 srgb(vec3 c){ return mix(pow(c,vec3(.41666))*1.055-.055, c*12.92, vec3(lessThanEqual(c,vec3(.0031308)))); }
    void main(){
      // 移轴景深：只虚化顶部横梁与底部深渊
      float b = smoothstep(.10,.0,1.-vUv.y)*.55 + smoothstep(.205,.03,vUv.y);
      vec3 c = texture2D(tDiffuse,vUv).rgb;
      if(uTilt>.5 && b>.01){ vec2 r=uPx*b*9.; float w=1.;
        for(int i=0;i<16;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/16.); c+=min(texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*r*q).rgb,vec3(4.)); w+=1.; } c/=w; }
      c = neutral(c*uExp);
      c = srgb(c);
      float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.08); c=mix(c,c*c*(3.-2.*c),.18);
      vec2 q=vUv-.5; float v=smoothstep(.35,.86,length(q*vec2(.95,.85)));
      c*=1.-v*.42; c=mix(c,vec3(.75,.05,.12),uBeat*smoothstep(.28,.62,length(q))*.6);
      c=mix(c,vec3(1.),uFlash); gl_FragColor=vec4(c,1.);
    }`,
};
export class View {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene = new THREE.Scene(); this.stage = new THREE.Scene(); this.scene.environment = this.stage.environment = env; this.scene.environmentIntensity = 0.5;
    // —— 答案牌单独一层：画在人群之后，多少人、多大的巨人都挡不住
    this.top = new THREE.Scene(); this.top.environment = env; this.top.environmentIntensity = 0.5; const tl = new THREE.DirectionalLight(0xffffff, 1.1); tl.position.set(-14, 46, 30); this.top.add(tl, new THREE.HemisphereLight(0xffffff, 0x9a94b8, 0.9));
    // —— 群岛机位：约 52° 俯视 + 28° FOV
    this.cam = new THREE.PerspectiveCamera(28, ASPECT, 50, 330);
    this.sun = new THREE.DirectionalLight(0xffeccc, 3); this.sun.position.set(-22, 46, 22);
    const sc = this.sun.shadow; this.sun.castShadow = true; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -23, right: 23, top: 19, bottom: -19, near: 10, far: 100 }); sc.bias = -0.0006; sc.normalBias = 0.05; sc.radius = 3;
    this.hemi = new THREE.HemisphereLight(0xcfeaff, 0x5a6fae, 1.1); this.scene.add(this.sun, this.hemi);
    // —— 剧场机位
    this.tcam = new THREE.PerspectiveCamera(26, ASPECT, 30, 140);
    this.tkey = new THREE.DirectionalLight(0xfff0d6, 2.9); this.tkey.position.set(-9, 17, 15); this.tkey.castShadow = true;
    const ts = this.tkey.shadow; ts.mapSize.set(2048, 2048); Object.assign(ts.camera, { left: -13, right: 13, top: 12, bottom: -9, near: 2, far: 50 }); ts.bias = -0.0006; ts.normalBias = 0.04; ts.radius = 3;
    this.themi = new THREE.HemisphereLight(0xdfeaff, 0x8a7a9a, 1.0); this.stage.add(this.tkey, this.themi);
    this.spot = new THREE.SpotLight(0xfff3cf, 0, 40, 0.24, 0.5, 0.6); this.spot.position.set(0, 16, 12); this.stage.add(this.spot, this.spot.target);

    this.push = 0; this.shake = 0; this.flash = 0; this.beat = 0;
    this.tc = { yaw: 0, pitch: 0.34, zoom: 1, y: 0, x: 0 }; this.tcTo = { ...this.tc };
    const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 });
    this.comp = new EffectComposer(r, rt); this.comp.addPass(new DualPass(this));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(8, 8), 0.26, 0.5, 1.5); this.comp.addPass(this.bloom);
    this.final = new ShaderPass(Final); this.comp.addPass(this.final);
    this.quality = 'high';
  }
  setSize(w, h) {
    this.w = w; this.h = h;
    const pr = { high: Math.min(devicePixelRatio || 1, 2), mid: Math.min(devicePixelRatio || 1, 1.25), low: 0.75 }[this.quality];
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h);
    this.final.uniforms.uPx.value.set(1 / w, 1 / h);
  }
  setQuality(q) {
    this.quality = q; this.bloom.enabled = q !== 'low'; this.final.uniforms.uTilt.value = q === 'low' ? 0 : 1;
    const n = q === 'high' ? 2048 : 1024; for (const l of [this.sun, this.tkey]) if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; }
    this.setSize(this.w, this.h);
  }
  setTheme(t, now) {
    this.sun.color.setHex(t.sun); this.sun.intensity = t.sunI; this.hemi.color.setHex(t.sky); this.hemi.groundColor.setHex(t.gnd); this.hemi.intensity = t.hemi; void now;
  }
  update(t, dt) {
    this.shake *= Math.exp(-6 * dt); this.flash *= Math.exp(-7 * dt);
    const s = this.shake, sx = Math.sin(t * 71) * s, sy = Math.cos(t * 83) * s;
    const pu = (this.pv = damp(this.pv || 0, this.push, 3.2, dt));
    const D = 139 * (1 - pu * 0.055), P = 0.87, y = Math.sin(t * 0.25) * 0.008;
    this.cam.position.set(sx + Math.sin(P * 0) + Math.sin(y) * D, Math.sin(P) * D + sy, Math.cos(P) * D); this.cam.lookAt(sx * 0.5, sy * 0.5, 0);
    this.cam.setViewOffset(1080, 1920, 0, -262 - pu * 10, 1080, 1920);
    const a = this.tc, b = this.tcTo; for (const k in b) a[k] = damp(a[k], b[k], 5, dt);
    const d = 88 / a.zoom, cy = 4.4 + a.y;
    this.tcam.position.set(a.x + Math.sin(a.yaw) * Math.cos(a.pitch) * d + sx * 0.5, cy + Math.sin(a.pitch) * d + sy * 0.5, Math.cos(a.yaw) * Math.cos(a.pitch) * d); this.tcam.lookAt(a.x, cy, 0);
    this.tcam.setViewOffset(1080, 1920, 0, 366, 1080, 1920);
    this.final.uniforms.uFlash.value = this.flash; this.final.uniforms.uBeat.value = this.beat;
  }
  render() { this.r.info.reset(); this.comp.render(); }
  /** 群岛世界坐标 → 0..1 屏幕坐标 */
  project(x, y, z, out) { V.set(x, y, z).project(this.cam); out[0] = V.x * 0.5 + 0.5; out[1] = 0.5 - V.y * 0.5; return out; }
}
const V = new THREE.Vector3();
