import * as THREE from 'three';
import { Vox } from '../vox/model.js';
import { makeVox } from '../vox/material.js';
import { vmesh } from '../vox/assets.js';
import { C } from '../vox/palette.js';
import { Rng } from '../core/rng.js';
import { damp } from '../core/ease.js';
const _o = new THREE.Object3D(), a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color();

/** 深渊体素海 + 漂浮小岛 + 流云 */
export class Sea {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    const cell = (this.cell = 2.6), nx = (this.nx = 31), nz = (this.nz = 71);
    const geo = new Vox().box(0, 0, 0, 1, 1, 1, 0xffffff).geo({ anchor: 'center', jitter: 0, ao: 0 });
    this.mat = makeVox({ roughness: 0.35, bevel: 0.1, glow: 1 });
    const m = (this.m = new THREE.InstancedMesh(geo, this.mat, nx * nz));
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nx * nz * 3), 3);
    m.frustumCulled = false; this.g.add(m);
    this.dress = new THREE.Group(); this.g.add(this.dress);
    const r = new Rng(77);
    const isle = i => vmesh('isle' + i, () => {
      const v = new Vox(), R = 4 + (i % 3);
      v.cyl(0, 0, 0, R, 1, C.grass).cyl(0, -1, 0, R, 1, C.dirt).cyl(0, -3, 0, R - 1.4, 2, C.stone).cyl(0, -5, 0, R - 3, 2, C.stone2);
      for (let k = 0; k < 9; k++) v.set(r.i(-R + 2, R - 2), 1, r.i(-R + 2, R - 2), r.pick([0xffe04a, 0xff8fbc, C.grass2, 0xffffff]));
      const t = (x, z, h, lc) => { v.box(x, 1, z, 1, h, 1, C.wood2).box(x - 1, h, z - 1, 3, 3, 3, lc).box(x, h + 3, z, 1, 1, 1, lc); };
      t(-1, -1, 3, i % 2 ? 0x4bb648 : 0xff9bc4); if (R > 4) t(2, 1, 2, i % 2 ? 0x6fd45e : 0xffb84a);
      if (i % 3 === 2) v.box(-4, 1, 2, 3, 2, 3, 0xf3ead6).box(-4, 3, 2, 3, 1, 3, 0xe2473f).box(-3, 4, 3, 1, 1, 1, 0xe2473f);
      return v;
    }, { s: 0.55, anchor: [0, 0, 0] });
    this.isles = [[-16.5, -9, 17.5, 0], [17, -8, 19.5, 1], [-18, -10, -17, 2], [18.5, -11, -16, 4], [0.5, -13, 25, 5], [-9, -15, 31, 3], [12, -14, 33, 2]].map(([x, y, z, i], k) => {
      const q = isle(i); q.position.set(x, y, z); q.userData = { y, k }; q.castShadow = false; this.dress.add(q); return q;
    });
    const cl = i => vmesh('cloud' + i, () => { const v = new Vox(), w = 0xffffff; v.box(-4, 0, -2, 8, 2, 4, w).box(-2, 2, -1, 4, 2, 3, w).box(-6, 0, -1, 2, 1, 3, w).box(4, 0, 0, 3, 1, 2, w); if (i) v.box(1, 2, -2, 3, 1, 3, w); return v; }, { s: 0.75, jitter: 0.01, ao: 0.08 }, this.cm || (this.cm = makeVox({ roughness: 1, bevel: 0.1, transparent: true, opacity: 0.92 })));
    this.clouds = Array.from({ length: 9 }, (_, i) => { const q = cl(i % 2); q.castShadow = q.receiveShadow = false; q.position.set(r.f(-24, 24), r.f(-19, -14), i < 5 ? -78 + i * 11 : 22 + (i - 5) * 8); q.scale.setScalar(r.f(0.7, 1.5)); q.userData.v = r.f(0.4, 1); this.dress.add(q); return q; });
    this.cur = null;
  }
  setTheme(t) { this.to = t; if (!this.cur) this.cur = { far: new THREE.Color(t.far), near: new THREE.Color(t.near), crest: new THREE.Color(t.crest), amp: t.amp, hot: t.hot || 0 }; }
  update(t, dt) {
    const { nx, nz, cell, m, cur, to } = this; if (!cur) return;
    const k = 1 - Math.exp(-1.6 * dt);
    for (const q of ['far', 'near', 'crest']) cur[q].lerp(a.setHex(to[q]), k);
    cur.amp = damp(cur.amp, to.amp, 2, dt); cur.hot = damp(cur.hot, to.hot || 0, 2, dt);
    let i = 0;
    for (let z = 0; z < nz; z++) {
      const f = Math.max(0, z - 19) / (nz - 20); a.copy(cur.far).lerp(cur.near, Math.min(1, Math.pow(f, 0.8) * 1.25));
      for (let x = 0; x < nx; x++) {
        const w = Math.sin(x * 0.55 + t * 0.8 + Math.sin(z * 0.3 + t * 0.35) * 1.6) + Math.sin(z * 0.62 - t * 0.65 + x * 0.21) + Math.sin((x + z) * 0.27 + t * 0.4);
        const h = Math.round(w * cur.amp * 1.4) / 1.4;
        _o.position.set((x - (nx - 1) / 2) * cell, -26 + h, -129 + z * cell); _o.scale.set(cell, 9, cell); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix);
        const cr = Math.max(0, w - (cur.hot > 0.5 ? 0.9 : 1.55)) * (cur.hot > 0.5 ? 0.9 : 0.55) * (1 - f * 0.65);
        c.copy(a).lerp(cur.crest, Math.min(0.9, cr)); if (cur.hot > 0.3 && cr > 0.2) c.multiplyScalar(1 + cr * cur.hot);
        b.copy(c).multiplyScalar(0.94 + 0.12 * (((x * 7 + z * 13) % 5) / 5)); m.setColorAt(i++, b);
      }
    }
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    for (const q of this.isles) { q.position.y = q.userData.y + Math.sin(t * 0.5 + q.userData.k * 2) * 0.35; q.rotation.y = Math.sin(t * 0.13 + q.userData.k) * 0.3; }
    for (const q of this.clouds) { q.position.x += q.userData.v * dt; if (q.position.x > 27) q.position.x = -27; }
  }
}
