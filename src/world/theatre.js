import * as THREE from 'three';
import { Vox } from '../vox/model.js';
import { makeVox, MAT } from '../vox/material.js';
import { vmesh, mesh, buildBubble } from '../vox/assets.js';
import { C, TEAM } from '../vox/palette.js';
import { Rng } from '../core/rng.js';
import { damp, clamp, outBack, lerp } from '../core/ease.js';
import { Crowd } from './crowd.js';
import { Debris } from './debris.js';

// ————————————————— 舞台布景 —————————————————
const B = 0.6, BW = 34, BH = 13; // 背景板体素
const SETS = {
  farm() {
    const r = new Rng(5), g = new THREE.Group();
    g.add(vmesh('bg-farm', () => {
      const v = new Vox(), hill = x => 5 + Math.round(Math.sin(x * 0.3) * 1.6 + Math.sin(x * 0.13 + 1) * 1.5), hill2 = x => 3 + Math.round(Math.sin(x * 0.24 + 2) * 1.5);
      v.box(0, 0, 0, BW, BH, 1, (x, y) => (y > 10 ? 0x8fd6ff : y > 7 ? 0xa9e2ff : 0xc7eeff));
      for (let x = 0; x < BW; x++) { v.box(x, 0, 1, 1, hill(x), 1, 0x9adb6a); v.box(x, 0, 2, 1, hill2(x), 1, 0x7fcf4e); }
      const cl = (x, y) => v.box(x, y, 1, 6, 1, 1, 0xffffff).box(x + 1, y + 1, 1, 3, 1, 1, 0xffffff); cl(5, 9); cl(23, 8); cl(14, 10);
      for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (Math.abs(a) + Math.abs(b) < 4) v.set(29 + a, 10 + b, 1, 0xffe15c, { g: 0.35 });
      return v;
    }, { s: B, anchor: [BW / 2, 0, 0], jitter: 0.015 }));
    const tree = (x, z, k) => { const t = vmesh('tree' + k, () => { const v = new Vox(), c = k ? 0x55bd4c : 0xff9fc6; v.box(-1, 0, -1, 2, 4, 2, C.wood2).ball(-0.5, 6, -0.5, 3.3, 3, 3.3, (a, b, d) => ((a * 3 + b * 5 + d) % 5 ? c : k ? 0x7bd65f : 0xffc3dc)); return v; }, { s: 0.38, anchor: [0, 0, 0] }); t.position.set(x, 0, z); g.add(t); };
    tree(-8.4, -3.4, 1); tree(8.6, -3.6, 0); tree(-6.6, -4, 0);
    const fence = vmesh('fence', () => { const v = new Vox(); for (let x = 0; x < 44; x += 4) v.box(x, 0, 0, 1, 4, 1, 0xf6efe2); v.box(0, 1, 0, 41, 1, 1, 0xe6dccb).box(0, 3, 0, 41, 1, 1, 0xe6dccb); return v; }, { s: 0.36 }); fence.position.set(0, 0, -3.3); g.add(fence);
    const tuft = new Vox(); void tuft;
    for (let i = 0; i < 16; i++) { const f = vmesh('fl' + (i % 4), () => new Vox().box(0, 0, 0, 1, 1, 1, 0x4ea33a).box(0, 1, 0, 1, 1, 1, [0xffffff, 0xffe04a, 0xff8fbc, 0xb99bff][i % 4]), { s: 0.2 }); f.position.set(r.f(-9, 9), 0, r.chance(0.5) ? r.f(3.4, 4.3) : r.f(-3, -2.4)); g.add(f); }
    return { g, floor: [0x7fcf4e, 0x76c648] };
  },
  tavern() {
    const g = new THREE.Group();
    g.add(vmesh('bg-tav', () => {
      const v = new Vox();
      v.box(0, 0, 0, BW, BH, 1, (x, y) => { const o = (y >> 1) % 2 ? 0 : 2; return y % 2 === 0 && (x + o) % 4 === 0 ? 0x5f4a6b : [0x7c6286, 0x86698c, 0x755b80][((x + o >> 2) * 7 + (y >> 1) * 3) % 3]; });
      for (const x of [0, 11, 22, 33]) v.box(x, 0, 1, 1, BH, 1, C.wood2); v.box(0, 12, 1, BW, 1, 1, C.wood2);
      for (const x of [4, 26]) { v.box(x, 7, 1, 5, 5, 1, C.wood).box(x + 1, 8, 1, 3, 3, 1, 0x2f3f7a, { g: 0.2 }).set(x + 3, 10, 1, 0xfff1b0, { g: 1 }).box(x + 2, 8, 1, 1, 3, 1, C.wood); }
      v.box(13, 6, 1, 8, 1, 2, C.wood).box(13, 9, 1, 8, 1, 2, C.wood);
      const bt = [0xff6fae, 0x4cc24a, 0x3a82f7, 0xffcb2e, 0x9a58f0, 0x2ec5c9]; for (let i = 0; i < 8; i++) { if (i % 3 !== 2) v.box(13 + i, 7, 2, 1, 1 + (i % 2), 1, bt[i % 6]); if (i % 4 !== 1) v.box(13 + i, 10, 2, 1, 1 + ((i + 1) % 2), 1, bt[(i + 3) % 6]); }
      return v;
    }, { s: B, anchor: [BW / 2, 0, 0], jitter: 0.03 }));
    for (const x of [-6.4, 6.4]) { const t = vmesh('torch', () => new Vox().box(0, 0, 0, 1, 3, 1, C.wood2).box(-1, 3, -1, 3, 1, 3, 0x4b4f66).box(-1, 4, -1, 3, 2, 3, 0xff9a2e, { g: 0.9 }).box(0, 6, 0, 1, 1, 1, 0xffe06b, { g: 1 }), { s: 0.26, anchor: [0.5, 0, 0.5] }); t.position.set(x, 3.4, -4); g.add(t); }
    return { g, floor: [0xa9703f, 0x9a6437], plank: 1 };
  },
  factory() {
    const g = new THREE.Group();
    g.add(vmesh('bg-fac', () => {
      const v = new Vox();
      v.box(0, 0, 0, BW, BH, 1, (x, y) => (x % 7 === 0 || y % 6 === 0 ? 0x5a6a90 : (x % 7 === 1 || x % 7 === 6) && (y % 6 === 1 || y % 6 === 5) ? 0xa7b6d6 : 0x7486ae));
      v.box(0, 0, 1, BW, 2, 1, (x) => ((x >> 1) % 2 ? 0xffc53d : 0x2f2a45));
      v.box(3, 11, 1, 28, 1, 1, 0xb9673f).box(3, 4, 1, 1, 7, 1, 0xb9673f).box(30, 6, 1, 1, 5, 1, 0xb9673f).box(2, 7, 1, 3, 1, 1, 0xb5552a).box(29, 9, 1, 3, 1, 1, 0xb5552a);
      for (const [x, c] of [[14, 0x4bf08a], [16, 0xffd23d], [18, 0xff5a5a]]) v.box(x, 8, 1, 1, 1, 1, c, { g: 0.3 });
      return v;
    }, { s: B, anchor: [BW / 2, 0, 0], jitter: 0.02 }));
    const gears = [];
    for (const [x, y, k, c] of [[-4.6, 5.2, 0.42, 0x93a3c9], [-2.3, 6.4, 0.3, 0x5f70a0], [4.8, 5.6, 0.46, 0x93a3c9]]) {
      const q = vmesh('fg' + c, () => { const v = new Vox(); v.cyl(0, 0, 0, 3.2, 1, c); for (let a = 0; a < 8; a++) v.box(Math.round(Math.cos(a * 0.785) * 4.2), 0, Math.round(Math.sin(a * 0.785) * 4.2), 1, 1, 1, c); v.box(0, 0, 0, 1, 1, 1, 0x3a3d55); return v; }, { s: 1, anchor: [0.5, 0.5, 0.5] });
      q.scale.setScalar(k); q.position.set(x, y, -4.1); q.rotation.x = Math.PI / 2; g.add(q); gears.push(q);
    }
    return { g, floor: [0x8d97b5, 0x828cab], tick: t => gears.forEach((q, i) => (q.rotation.y = t * (i % 2 ? -0.9 : 0.6))) };
  },
  arcade() {
    const g = new THREE.Group();
    g.add(vmesh('bg-arc', () => {
      const v = new Vox(), r = new Rng(9), pal = [0x4b3aa8, 0x5a45be, 0x432f98];
      v.box(0, 0, 0, BW, BH, 1, (x, y) => pal[(x * 3 + y * 7 + ((x * y) % 3)) % 3]);
      for (let i = 0; i < 26; i++) v.set(r.i(1, 32), r.i(3, 11), 1, r.pick([0xfff2a8, 0x9af4ff, 0xffb3e6]), { g: 0.25 });
      const T = [[2, 9, 0x4adfe8, [[0, 0], [1, 0], [2, 0], [1, 1]]], [28, 9, 0xffc53d, [[0, 0], [0, 1], [1, 0], [1, 1]]], [7, 10, 0xff6fae, [[0, 0], [1, 0], [1, 1], [2, 1]]], [24, 5, 0x6fe07a, [[0, 0], [0, 1], [0, 2], [1, 0]]], [1, 3, 0xff8a4a, [[0, 0], [1, 0], [2, 0], [3, 0]]]];
      for (const [x, y, c, q] of T) for (const [a, b] of q) v.set(x + a, y + b, 1, c, { g: 0.12 });
      return v;
    }, { s: B, anchor: [BW / 2, 0, 0], jitter: 0.02 }));
    return { g, floor: [0x424877, 0x3a3f6b] };
  },
};
const cone = () => {
  const g = new THREE.ConeGeometry(2.7, 13, 24, 1, true); g.translate(0, -6.5, 0);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } },
    vertexShader: 'varying float h; void main(){ h=-position.y/13.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; uniform float k; void main(){ gl_FragColor=vec4(vec3(1.,.93,.7)*k*(1.-h*.8)*.11,1.); }' }));
};

export class Theatre {
  constructor(view, audio) {
    this.view = view; this.audio = audio; const s = view.stage;
    this.root = new THREE.Group(); s.add(this.root); // 翻板舞台：需要俯视的关卡把整块台板翻向观众，而不是抬高机位（否则帷幔会挡戏）
    this.world = new THREE.Group(); this.world.position.z = 3.6; s.add(this.world); const w = (this.w0 = new THREE.Group()); w.position.z = -3.6; this.world.add(w); this.lvl = new THREE.Group(); w.add(this.lvl); this.tilt = 0; this.tiltTo = 0;
    this.board = vmesh('tiltboard', () => new Vox().box(0, 0, 0, 30, 1, 14, (x, y, z) => (x === 0 || x === 29 || z === 0 || z === 13 ? 0xffc53d : (x + z) & 1 ? 0x434a7a : 0x3b416e)), { s: 0.6, anchor: [15, 1, 7], jitter: 0.02 }); this.board.position.y = 0.03; w.add(this.board);
    this.debris = new Debris(w, 900); this.sparks = new Debris(w, 700, 1); this.crowd = new Crowd(w, 16);
    this.frame(); this.sets = {}; this.floors = {}; this.setName = null;
    this.open = 0; this.openTo = 0; this.dark = 0; this.darkTo = 0; this.spotOn = 0; this.spotTo = 0; this.spotP = new THREE.Vector3(); this.bub = null; this.t = 0;
  }
  frame() {
    const add = (m, x, y, z) => { m.position.set(x, y, z); this.root.add(m); return m; };
    const gold = 0xffc53d;
    // 台基：木质箱体 + 金边 + 脚灯
    add(vmesh('base', () => { const v = new Vox(); v.box(0, 0, 0, 35, 2, 17, (x, y, z) => (z === 16 && y === 1 ? gold : z === 16 ? 0x9b2743 : C.wood2)).box(2, -1, 1, 31, 1, 15, 0x5b3528).box(5, -2, 3, 25, 1, 11, C.stone2).box(9, -3, 4, 17, 1, 8, C.stone).box(13, -4, 6, 9, 1, 5, C.stone2); return v; }, { s: 0.6, anchor: [17.5, 2, 8.5] }), 0, -0.02, 0);
    this.bulbs = Array.from({ length: 12 }, (_, i) => { const m = vmesh('bulb', () => new Vox().box(0, 0, 0, 1, 1, 1, 0xffedb0, { g: 1 }), { s: 0.36 }, this.bm || (this.bm = makeVox({ glow: 1 }))); m.castShadow = false; return add(m, -9.35 + i * 1.7, -0.52, 5.2); });
    const post = () => vmesh('post', () => { const v = new Vox(); v.box(0, 0, 0, 2, 17, 2, (x, y) => (y % 6 === 5 ? gold : C.wood2)).box(-1, 0, -1, 4, 1, 4, C.wood).box(-1, 16, -1, 4, 1, 4, C.wood); return v; }, { s: 0.6, anchor: [1, 0, 1] });
    add(post(), -9.9, 0, 4.1); add(post(), 9.9, 0, 4.1);
    add(vmesh('beam', () => { const v = new Vox(); v.box(0, 0, 0, 38, 2, 3, (x, y) => (y ? C.wood : C.wood2)); for (let x = 3; x < 38; x += 8) v.box(x, 0, 3, 1, 2, 1, gold); return v; }, { s: 0.6, anchor: [19, 0, 1.5] }), 0, 10.2, 4.1);
    // 红色帷幔
    add(vmesh('valance', () => { const v = new Vox(); for (let x = 0; x < 34; x++) { const d = 1 + Math.round(Math.abs(Math.sin((x / 34) * Math.PI * 5)) * 1.8); v.box(x, -d, x % 3 === 0 ? 0 : 1, 1, d, 1, x % 3 === 0 ? 0xb31f39 : 0xe03650).set(x, -d - 1, x % 3 === 0 ? 0 : 1, gold); } return v; }, { s: 0.6, anchor: [17, 0, 0] }), 0, 10.3, 4.7);
    // 聚光灯
    this.lamps = [-6.5, -2.4, 2.4, 6.5].map(x => { const m = add(vmesh('lampS', () => new Vox().box(-1, 0, -1, 3, 4, 3, 0x3a3d55).box(-2, -1, -2, 5, 1, 5, 0x565c7e).box(-1, -1, -1, 3, 1, 3, 0xfff0b8, { g: 0.9 }), { s: 0.24, anchor: [0.5, 2, 0.5] }), x, 11.7, 4.4); m.rotation.x = 0.55; m.rotation.z = -x * 0.03; return m; });
    // 幕布：20 条可压缩的褶皱
    this.folds = Array.from({ length: 22 }, (_, i) => { const m = vmesh('fold' + (i % 2), () => { const v = new Vox(); v.box(0, 0, 0, 2, 17, 1, i % 2 ? 0xd12b46 : 0xe8405a).box(0, 0, 0, 2, 1, 1, gold); return v; }, { s: 0.6, anchor: [1, 0, 0.5] }); return add(m, 0, 0.05, 3.95 + (i % 2) * 0.3); });
    this.cone = cone(); this.cone.visible = false; this.root.add(this.cone);
  }
  setStage(name) {
    if (this.setName === name) return; this.setName = name;
    for (const k in this.sets) this.sets[k].root.visible = k === name;
    if (!this.sets[name]) {
      const root = new THREE.Group(), q = SETS[name](); q.g.children[0].position.z = -5.1; q.g.children[0].receiveShadow = true; root.add(q.g);
      root.add(vmesh('floor' + name, () => new Vox().box(0, 0, 0, 34, 1, 17, (x, y, z) => (q.plank ? (z % 2 ? q.floor[0] : q.floor[1]) : (x >> 1) + (z >> 1) & 1 ? q.floor[0] : q.floor[1])), { s: 0.6, anchor: [17, 0.99, 8.5], jitter: 0.035 })); root.children.at(-1).scale.set(0.994, 0.92, 0.988);
      this.root.add(root); this.sets[name] = { root, tick: q.tick };
    }
  }
  clear() {
    this.lvl.traverse(o => { if (o.userData.own) o.geometry.dispose(); }); this.lvl.clear(); this.lvl.position.set(0, 0, 0); this.lvl.rotation.set(0, 0, 0);
    this.debris.clear(); this.sparks.clear(); this.crowd.begin(); this.crowd.end(); this.lvl.visible = true; this.extras = null; this.cues = []; this.rcues = [];
    this.cam(); this.darkTo = 0; this.spotTo = 0;
  }
  cam(o = {}) { const c = { yaw: 0, pitch: 0.34, zoom: 1, x: 0, y: 0, ...o }; this.tiltTo = 0; if (c.pitch > 0.36) { this.tiltTo = c.pitch - 0.34; c.pitch = 0.34; c.y = 0; } this.view.tcTo = c; }
  curtain(o) { if (this.openTo !== o) { this.openTo = o; this.audio?.play('curtain'); } }
  spot(x, y = 1, z = 0, on = 1) { this.spotTo = on; if (on) { this.w0.updateWorldMatrix(true, false); this.w0.localToWorld(this.spotP.set(x, y, z)); if (this.spotOn < 0.05) this.view.spot.target.position.copy(this.spotP); } }
  bubble(tokens) { if (this.bub) this.root.remove(this.bub); this.bub = null; if (tokens) { this.bub = buildBubble(tokens); this.bub.position.set(0, 11.1, 5.6); this.bub.scale.setScalar(0.001); this.bub.userData.t = 0; this.root.add(this.bub); } }

  // ———————— 关卡用工具 ————————
  add(o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); this.lvl.add(o); return o; }
  mesh(ref, size, x, y, z, opt) { return this.add(mesh(ref, size, opt), x, y, z); }
  vox(id, build, opt, x, y, z, mat) { return this.add(vmesh(id, build, opt, mat), x, y, z); }
  on(t, fn) { this.cues.push([t, fn, false]); }
  onReveal(t, fn) { this.rcues.push([t, fn, false]); }
  fire(list, t) { for (const c of list) if (!c[2] && t >= c[0]) { c[2] = true; c[1](); } }
  sfx(n, p) { this.audio?.play(n, p); }
  poof(x, y, z, c = [0xffffff, 0xe6ecff], n = 16, o = {}) { this.debris.burst(x, y, z, c, n, { speed: 5, s: 0.26, g: -3, drag: 3, life: 0.8, ...o }); }
  spark(x, y, z, c = [0xffd34a, 0xffffff], n = 16, o = {}) { this.sparks.burst(x, y, z, c, n, { speed: 7, s: 0.18, life: 0.8, ...o }); }
  boom(x, y, z) { this.spark(x, y, z, [0xffd34a, 0xff7a2a, 0xff4040], 26, { speed: 10, s: 0.3 }); this.poof(x, y, z, [0x4a4560, 0x8a84a0, 0xffffff], 22, { speed: 7, s: 0.4 }); this.view.shake = Math.max(this.view.shake, 0.35); this.sfx('boom'); }
  num(n, x, y, z, h = 1.1, c = '0xffffff') { const m = mesh(`txt:${n}:${c}:edge`, h, { mat: MAT.holo }); m.castShadow = false; return this.add(m, x, y, z); }
  /** 白底图标牌：位置类关卡的 A/B/C/D 实体标识 */
  plate(ref, size = 1.5) { const g = new THREE.Group(), m = mesh(ref, size * 0.8, { fit: 'max' }), b = vmesh('plate', () => new Vox().box(0, 0, 0, 10, 10, 1, (x, y) => ((x === 0 || x === 9) && (y === 0 || y === 9) ? null : x === 0 || x === 9 || y === 0 || y === 9 ? C.ink : 0xffffff)), { s: 0.1, anchor: [5, 5, 1], jitter: 0.01, ao: 0 }); b.scale.setScalar(size * 1.12); m.position.z = 0.28 * size; g.add(b, m); return g; }
  /** 揭秘通用：目标逐个跳起并挂上 1..n 序号 */
  count(list, t0, dt = 0.16, hy = 1.8) {
    list.forEach((m, i) => { const at = t0 + i * dt; this.onReveal(at, () => { const d = this.num(i + 1, m.position.x, m.position.y + hy, m.position.z + 0.5, i === list.length - 1 ? 1.3 : 0.85, i === list.length - 1 ? '0xffd23d' : '0xffffff'); d.userData.pop = 0; m.userData.jump = 0; m.userData.y0 = m.position.y; this.sfx('count', i); this.spark(m.position.x, m.position.y + 0.8, m.position.z, undefined, 5); (this.extras ||= []).push(d, m); }); });
  }
  /** 揭秘通用：四根体素柱状图 [{ref,v,n?,color}] */
  bars(list, t0 = 0.5) {
    const mx = Math.max(...list.map(b => b.v));
    list.forEach((b, i) => {
      const x = (i - (list.length - 1) / 2) * 4, h = (b.v / mx) * 4.2 + 0.3, q = this.mesh(`unit:${b.color}`, 1, x, 0, 0, { fit: 'raw' }), top = this.mesh(b.ref, 1.7, x, 0, 0, { fit: 'max' }), base = /^(cre|slime|skin)/.test(b.ref) ? 0 : 0.95;
      const d = b.n !== undefined ? this.num(b.n, x, 0.8, 1.35, 1.2) : null; if (d) d.visible = false;
      (this.extras ||= []).push({ fn: t => { const k = clamp((t - t0) / (0.8 + (b.v / mx) * 0.9)), e = Math.max(0.02, Math.round(k * h * 5) / 5); q.scale.set(2.1, e, 2.1); q.position.y = e / 2; const w = b.v === mx && k >= 1 ? Math.abs(Math.sin((t - t0) * 7)) * 0.4 : 0; top.position.y = e + base + w; if (d) d.visible = k >= 1; } });
      if (b.v === mx) this.onReveal(t0 + 1.7, () => { this.spot(x, 3, 0); this.spark(x, h + 1.5, 0, undefined, 30); this.sfx('win'); });
    });
  }
  tickExtras(t, dt) {
    if (!this.extras) return;
    for (const m of this.extras) {
      if (m.fn) { m.fn(t); continue; }
      if (m.userData.pop !== undefined) { m.userData.pop += dt; const k = outBack(clamp(m.userData.pop / 0.22)); m.scale.setScalar((m.userData.h ||= m.scale.x) * k); }
      else if (m.userData.jump !== undefined) { m.userData.jump += dt; const k = clamp(m.userData.jump / 0.3); m.position.y = m.userData.y0 + Math.sin(k * Math.PI) * 0.6; }
    }
  }
  update(t, dt) {
    this.t = t; const v = this.view; this.tilt = damp(this.tilt, this.tiltTo, 6, dt); this.world.rotation.x = this.tilt; this.board.visible = this.tilt > 0.02;
    this.open = damp(this.open, this.openTo, 4.2, dt); if (Math.abs(this.open - this.openTo) < 0.002) this.open = this.openTo;
    const n = this.folds.length / 2;
    this.folds.forEach((m, i) => { const s = i < n ? -1 : 1, k = i % n, w = lerp(0.92, 0.12, this.open); m.position.x = s * (9.3 - (k + 0.5) * w - this.open * 0.1); m.scale.x = lerp(0.8, 0.24, this.open); m.position.y = 0.05 + Math.sin(t * 2 + k) * 0.03; m.rotation.x = Math.sin(t * 1.7 + k * 0.7) * 0.012; });
    this.dark = damp(this.dark, this.darkTo, 22, dt); this.spotOn = damp(this.spotOn, this.spotTo, 7, dt);
    const l = 1 - this.dark, dim = 1 - this.spotOn * 0.42;
    v.tkey.intensity = 2.35 * l * dim; v.themi.intensity = 1.0 * (0.04 + 0.96 * l) * dim; v.stage.environmentIntensity = (0.03 + 0.47 * l) * dim;
    v.spot.intensity = 17 * this.spotOn; v.spot.target.position.lerp(this.spotP, 1 - Math.exp(-9 * dt)); v.spot.position.set(this.spotP.x * 0.7, 11.4, 4);
    const c = this.cone; c.visible = this.spotOn > 0.03; if (c.visible) { c.position.copy(v.spot.position); c.quaternion.setFromUnitVectors(DOWN, TMP.copy(v.spot.target.position).sub(v.spot.position).normalize()); c.material.uniforms.k.value = this.spotOn; }
    this.bm.userData.u.uGlowK.value = 0.7 + 0.5 * Math.sin(t * 3);
    if (this.bub) { const u = this.bub.userData; u.t += dt; const k = outBack(clamp(u.t / 0.45)); this.bub.scale.setScalar(Math.max(0.001, k) * (1 + Math.sin(t * 2.4) * 0.018)); this.bub.position.y = 11.1 + Math.sin(t * 1.6) * 0.1; this.bub.rotation.y = Math.sin(t * 0.9) * 0.05; }
    this.sets[this.setName]?.tick?.(t); this.debris.update(dt); this.sparks.update(dt);
  }
}
const DOWN = new THREE.Vector3(0, -1, 0), TMP = new THREE.Vector3(); void TEAM;
