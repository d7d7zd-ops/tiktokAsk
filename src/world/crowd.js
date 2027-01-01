import * as THREE from 'three';
import { SKINS, SKIN } from '../vox/creatures.js';
import { makeVox, crowdDepthMaterial } from '../vox/material.js';
import { TINT } from '../vox/palette.js';
import { PAIR, geoCached } from '../vox/assets.js';
import { Vox } from '../vox/model.js';

export const S = 0.125; // 小人体素尺寸 → 约 1.0 x 1.9 单位
const _o = new THREE.Object3D(), _c = new THREE.Color();
const tint = {}; for (const k in TINT) tint[k] = [_c.setHex(TINT[k][0]).toArray(), _c.setHex(PAIR[k] || 0x444444).toArray()];

class Batch {
  constructor(scene, geo, mat, cap, depth, shadow = true) {
    const g = geo.clone();
    this.pose = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.t1 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.t2 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPose', this.pose); g.setAttribute('iTint', this.t1); g.setAttribute('iTint2', this.t2);
    const m = (this.mesh = new THREE.InstancedMesh(g, mat, cap));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = shadow; if (depth) m.customDepthMaterial = depth;
    m.count = 0; this.cap = cap; scene.add(m);
  }
  push(e) {
    const m = this.mesh, i = m.count; if (i >= this.cap) return; m.count++;
    _o.position.set(e.x, e.y, e.z);
    _o.rotation.set(e.rx || 0, e.ry || 0, e.rz || 0, 'YXZ');
    if (e.q) _o.quaternion.copy(e.q);
    const s = e.s || 1; _o.scale.set(s * (e.sx || 1), s * (e.sy || 1), s * (e.sz || e.sx || 1));
    _o.updateMatrix(); m.setMatrixAt(i, _o.matrix);
    this.pose.setXYZW(i, e.leg || 0, e.al || 0, e.ar || 0, e.head || 0);
    const t = tint[e.color] || tint.red;
    this.t1.setXYZW(i, t[0][0], t[0][1], t[0][2], e.flash || 0); this.t2.setXYZ(i, ...t[1]);
  }
  flush() {
    const m = this.mesh; m.visible = m.count > 0; if (!m.count) return;
    m.instanceMatrix.needsUpdate = this.pose.needsUpdate = this.t1.needsUpdate = this.t2.needsUpdate = true;
  }
}
const boxGeo = () => {
  const v = new Vox(), a = 0xc58a52, b = 0xb0763f, q = 0x5b3520;
  v.box(-5, 2, -5, 10, 11, 10, (x, y) => (y === 2 || y === 12 ? b : a)).box(-1, 12, -5, 2, 1, 10, 0xe6cf9f).box(-1, 9, 4, 2, 4, 1, 0xe6cf9f).box(-1, 9, -5, 2, 4, 1, 0xe6cf9f);
  const Q = ['0110', '1001', '0001', '0010', '0010', '0000', '0010'];
  Q.forEach((r, y) => [...r].forEach((p, x) => p === '1' && v.set(x - 2, 10 - y, 4, q).set(1 - x, 10 - y, -5, q)));
  v.box(-3, 6, 4, 1, 2, 1, q).del(-3, 6, 4).set(-3, 6, 4, a).set(-3, 7, 4, a);
  for (const [x, p] of [[-3, 1], [1, 2]]) v.box(x, 0, -2, 2, 2, 4, 0x3d3350, { p });
  return v.geo({ s: S, anchor: [0, 0, 0] });
};
/** 前三名的皇冠：1 黄金（高，五颗宝石和红绒里），2 白银（四尖，蓝宝石），3 青铜（矮，月桂环加一颗绿宝石） */
const CROWN = {
  1: v => {
    const g = 0xffc21f, l = 0xffe680, o = { g: 0.16 };
    v.box(-4, 0, -4, 8, 3, 8, g, o).cut(-3, 1, -3, 6, 2, 6).box(-3, 0, -3, 6, 2, 6, 0xd63a55);
    for (const x of [-4, 3]) for (const z of [-4, 3]) v.box(x, 3, z, 1, 3, 1, g, o).set(x, 6, z, 0xff4d6d, { g: 0.6 });
    for (const z of [-4, 3]) v.box(-1, 3, z, 2, 3, 1, g, o).box(-1, 6, z, 2, 1, 1, l, { g: 0.4 });
    for (const x of [-4, 3]) v.box(x, 3, -1, 1, 3, 2, g, o).box(x, 6, -1, 1, 1, 2, l, { g: 0.4 });
    for (let x = -4; x < 4; x++) v.set(x, 0, 3, l, o); v.box(-1, 1, 3, 2, 2, 1, 0xff4d6d, { g: 0.6 }).set(-3, 1, 3, 0x4ad9ff, { g: 0.6 }).set(2, 1, 3, 0x4ad9ff, { g: 0.6 });
  },
  2: v => {
    const g = 0xb4c3dd, l = 0xf4f8ff, o = { g: 0.08 };
    v.box(-4, 0, -4, 8, 2, 8, g, o).cut(-3, 1, -3, 6, 1, 6).box(-3, 0, -3, 6, 1, 6, 0x4a62c9);
    for (const x of [-4, 3]) for (const z of [-4, 3]) v.box(x, 2, z, 1, 2, 1, g, o).set(x, 4, z, l, { g: 0.3 });
    for (const z of [-4, 3]) v.box(-1, 2, z, 2, 2, 1, g, o).box(-1, 4, z, 2, 1, 1, l, { g: 0.3 });
    for (let x = -4; x < 4; x++) v.set(x, 0, 3, l, o); v.box(-1, 1, 3, 2, 1, 1, 0x3d7bff, { g: 0.6 });
  },
  3: v => {
    const g = 0xb8602c, l = 0xe89a5c, o = { g: 0.06 };
    v.box(-4, 0, -4, 8, 2, 8, g, o).cut(-3, 0, -3, 6, 2, 6);
    for (const z of [-4, 3]) for (const x of [-4, -2, 1, 3]) v.set(x, 2, z, l, o); for (const x of [-4, 3]) for (const z of [-2, 1]) v.set(x, 2, z, l, o);
    v.box(-1, 2, 3, 2, 1, 1, g, o).box(-1, 1, 3, 2, 1, 1, 0x3fd07a, { g: 0.5 });
  },
};
const crownGeo = n => () => { const v = new Vox(); CROWN[n](v); return v.geo({ s: S, anchor: [0, 0, 0] }); };
/** 被淘汰的人：一朵笑脸小云 */
const cloudGeo = () => {
  const v = new Vox(), c = 0xffffff, k = 0x3a4a7a;
  v.box(-5, 4, -3, 10, 5, 6, c).box(-6, 5, -2, 12, 3, 4, c).box(-4, 9, -2, 4, 2, 4, c).box(-1, 9, -3, 5, 3, 5, c).box(0, 12, -2, 3, 1, 3, c).box(-4, 3, -2, 3, 1, 4, c).box(1, 3, -2, 3, 1, 4, c);
  for (const x of [-3, 2]) v.box(x, 6, 2, 1, 2, 1, k); v.box(-1, 5, 2, 2, 1, 1, k).set(-2, 6, 2, k).set(1, 6, 2, k).set(-4, 5, 2, 0xff9ab8).set(3, 5, 2, 0xff9ab8);
  return v.geo({ s: S, anchor: [0, 0, 0], ao: 0.05 });
};

/** 实例化人群：每种造型一个 draw call，四肢动作在顶点着色器内完成 */
export class Crowd {
  constructor(scene, cap = 220) {
    const all = cap * 5; // 小云朵、纸箱、标记不分造型，单独给足数量
    const mat = makeVox({ crowd: true, roughness: 0.55 }), dep = crowdDepthMaterial();
    this.b = {};
    for (const n of SKINS) this.b[n] = new Batch(scene, geoCached('sk' + n, () => SKIN[n]().geo({ s: S, anchor: [0, 0, 0], jitter: 0.03 })), mat, cap, dep);
    this.box = new Batch(scene, geoCached('carton', boxGeo), mat, all, dep);
    this.crown = [1, 2, 3].map(n => new Batch(scene, geoCached('crownW' + n, crownGeo(n)), mat, 8, dep));
    const gm = makeVox({ crowd: true, transparent: true, opacity: 0.28, depthWrite: false, roughness: 0.3 });
    gm.userData.u.uAdd.value.setRGB(0.05, 0.14, 0.24);
    this.ghost = new Batch(scene, geoCached('cloudW', cloudGeo), gm, all, null, false);
    this.ghost.mesh.renderOrder = 5;
    const sm = makeVox({ crowd: true, transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.1 }); sm.userData.u.uAdd.value.setRGB(0.02, 0.16, 0.24);
    this.shield = new Batch(scene, geoCached('shieldW', () => { const v = new Vox(); v.ball(-0.5, 7.5, -0.5, 8.2, 9.2, 8.2, 0x7fefff); for (const q of [...v.m.values()]) if (v.has(q.x + 1, q.y, q.z) && v.has(q.x - 1, q.y, q.z) && v.has(q.x, q.y + 1, q.z) && v.has(q.x, q.y - 1, q.z) && v.has(q.x, q.y, q.z + 1) && v.has(q.x, q.y, q.z - 1)) q.in = 1; return v.geo({ s: S, anchor: [0, 0, 0], ao: 0 }); }), sm, all, null, false); this.shield.mesh.renderOrder = 6;
    this.halo = new Batch(scene, geoCached('haloW', () => { const v = new Vox(); for (let x = -6; x < 6; x++) for (let z = -6; z < 6; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 5.2 && d > 3.9) v.set(x, 0, z, 0xffd23d, { g: 0.22 }); } return v.geo({ s: S, anchor: [0, 0, 0], ao: 0 }); }), mat, all * 2, null, false);
    this.tick = new Batch(scene, geoCached('tickW', () => { const v = new Vox(); for (const [x, y] of [[-4, 3], [-3, 2], [-2, 1], [-1, 0], [0, 1], [1, 2], [2, 3], [3, 4]]) v.box(x, y, -1, 1, 3, 2, 0x2fc45f, { g: 0.12 }); return v.geo({ s: S, anchor: [0, 0, 0], ao: 0 }); }), mat, all, null, false);
    this.all = [this.halo, this.tick, this.shield, ...Object.values(this.b), this.box, ...this.crown, this.ghost];
  }
  /** shadow=false：人很多时关掉小人投影，少画一半三角形 */
  begin(shadow = true) { for (const b of this.all) b.mesh.count = 0; if (shadow !== this.sh) { this.sh = shadow; for (const b of [...Object.values(this.b), this.box]) b.mesh.castShadow = shadow; } }
  add(e) { this.b[e.skin].push(e); if (e.crown) this.addCrown(e); }
  /** e.crown 为名次 1-3 */
  addCrown(e) { const h = e.skin ? CROWN_Y[e.skin] : 13 * S, s = e.s || 1; this.crown[e.crown - 1].push({ ...e, y: e.y + h * s * (e.sy || 1), z: e.z + Math.sin(e.rx || 0) * h * s, s: s * [1.3, 1.22, 1.15][e.crown - 1], leg: 0, al: 0, ar: 0, head: 0 }); }
  end() { for (const b of this.all) b.flush(); }
}
export const CROWN_Y = {}; // 头顶高度
for (const n of SKINS) { let t = 0; for (const v of SKIN[n]().m.values()) if (Math.abs(v.x + 0.5) < 3 && v.y > t) t = v.y; CROWN_Y[n] = Math.min((t + 1) * S, 15 * S); }
/** 小人散架用的颜色样本 */
const samp = {};
export function skinBricks(skin, color) {
  const id = skin + color; if (samp[id]) return samp[id];
  const v = SKIN[skin]().bricks({ s: S, anchor: [0, 0, 0] });
  const src = [...SKIN[skin]().m.values()], out = [];
  for (let i = 0; i < 22; i++) {
    const q = src[Math.floor((i + 0.5) / 22 * src.length)], c = new THREE.Color(q.c);
    if (q.t === 1) c.multiply(new THREE.Color(TINT[color][0])); if (q.t === 2) c.multiply(new THREE.Color(PAIR[color]));
    out.push({ x: q.x * S, y: q.y * S, z: q.z * S, c: c.getHex() });
  }
  void v; return (samp[id] = out);
}
