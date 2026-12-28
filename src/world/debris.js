import * as THREE from 'three';
import { Vox } from '../vox/model.js';
import { makeVox } from '../vox/material.js';
import { fx } from '../core/rng.js';
const _o = new THREE.Object3D(), _c = new THREE.Color();

/** 积木碎块池：重力 + 弹跳 + 自旋；glow 池用于火花/彩纸 */
export class Debris {
  constructor(scene, cap = 2600, glow = 0) {
    const geo = new Vox().box(0, 0, 0, 1, 1, 1, 0xffffff, { g: glow }).geo({ anchor: 'center', jitter: 0 });
    const mat = makeVox({ glow: 1.6, bevel: 0.2 });
    const m = (this.m = new THREE.InstancedMesh(geo, mat, cap));
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = !glow; m.receiveShadow = !glow; m.count = 0;
    scene.add(m); this.cap = cap; this.p = [];
  }
  /** floor: 落地高度(null 不落地) */
  emit(x, y, z, c, { v = [0, 0, 0], s = 0.2, life = 2, g = -26, spin = 9, floor = null, drag = 0, delay = 0, flat = 0 } = {}) {
    if (this.p.length >= this.cap) this.p.splice(0, 40);
    this.p.push({ x, y, z, vx: v[0], vy: v[1], vz: v[2], c, s, life, t: -delay, g, floor, drag, flat, rx: fx.f(0, 6), ry: fx.f(0, 6), wx: fx.f(-spin, spin), wy: fx.f(-spin, spin) });
  }
  burst(x, y, z, c, n = 20, o = {}) {
    const sp = o.speed || 7, cs = Array.isArray(c) ? c : [c];
    for (let i = 0; i < n; i++) {
      const a = fx.f(0, 6.283), u = fx.f(-0.3, 1), r = Math.sqrt(1 - u * u) * sp * fx.f(0.4, 1), q = o.spread || 0.2;
      this.emit(x + fx.f(-q, q), y + fx.f(-q, q), z + fx.f(-q, q), fx.pick(cs), { ...o, v: [Math.cos(a) * r, u * sp * (o.up || 1) * fx.f(0.6, 1.2), Math.sin(a) * r], s: (o.s || 0.2) * fx.f(0.6, 1.3), life: (o.life || 1.4) * fx.f(0.7, 1.2) });
    }
  }
  /** 把一组局部体素炸开；mat4 可选 */
  shatter(bricks, ox, oy, oz, s, o = {}) {
    for (const b of bricks) {
      const k = o.speed ?? 3, d = Math.hypot(b.x, b.z) || 1;
      this.emit(ox + b.x, oy + b.y, oz + b.z, b.c, { life: 2.6, ...o, s, v: [(b.x / d) * k * fx.f(0.3, 1) + (o.vx || 0), (o.up ?? 3) * fx.f(0.2, 1), (b.z / d) * k * fx.f(0.3, 1) + (o.vz || 0)] });
    }
  }
  clear() { this.p.length = 0; this.m.count = 0; }
  update(dt) {
    const a = this.p; let n = 0;
    for (let i = 0; i < a.length; i++) {
      const p = a[i]; p.t += dt; if (p.t > p.life) continue;
      a[n++] = p; if (p.t < 0) continue;
      p.vy += p.g * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt;
      if (p.floor !== null && p.y < p.floor + p.s / 2 && p.vy < 0) { p.y = p.floor + p.s / 2; p.vy *= -0.38; p.vx *= 0.65; p.vz *= 0.65; p.wx *= 0.5; p.wy *= 0.5; }
    }
    a.length = n; let k = 0; const m = this.m;
    for (const p of a) {
      if (p.t < 0) continue;
      const f = Math.min(1, (p.life - p.t) / 0.35);
      _o.position.set(p.x, p.y, p.z); _o.rotation.set(p.rx, p.ry, 0); _o.scale.set(p.s * f, p.s * f, p.s * f * (p.flat ? 0.25 : 1)); _o.updateMatrix();
      m.setMatrixAt(k, _o.matrix); m.setColorAt(k, _c.setHex(p.c)); k++;
    }
    m.count = k; m.visible = k > 0; if (k) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
}
