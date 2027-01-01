import * as THREE from 'three';
import { Vox } from '../vox/model.js';
import { makeVox, MAT } from '../vox/material.js';
import { vmesh, buildOption, mesh } from '../vox/assets.js';
import { TEAM, LETTERS, C } from '../vox/palette.js';
import { textVox } from '../vox/font.js';
import { fx } from '../core/rng.js';
import { damp, clamp, outBack, outElastic, outBounce, inQ, outC, seg, step, arc } from '../core/ease.js';

export const PLAT = { x: 11.9, z: 5.6, w: 11.2, d: 9.1, s: 0.7 };
export const CENTER = { w: 7, d: 17.5 };
export const platPos = i => ({ x: (i % 2 ? 1 : -1) * PLAT.x, z: (i < 2 ? -1 : 1) * PLAT.z });
export const GIMMICKS = ['collapse', 'hammer', 'mimic', 'spring'];

const FLOOR = [[0x6b2f43, 0x5f2a3d], [0x2c4580, 0x273d73], [0x6e5630, 0x624c2a], [0x215f68, 0x1d545d]];
function platVox(i) {
  const v = new Vox(), W = 16, D = 13;
  const corner = (x, z) => (x === 0 || x === W - 1) && (z === 0 || z === D - 1);
  const glyph = textVox(LETTERS[i], 1).m, [a, b] = FLOOR[i];
  v.box(0, -1, 0, W, 2, D, (x, y, z) => corner(x, z) ? null : y < 0 ? C.slate2 : (x + z) % 2 ? a : b);
  // 台面是队色的深色版，嵌一个亮队色大字母
  for (const q of glyph.values()) if (q.z === 0) v.set(5 + q.x, 0, 10 - q.y, TEAM[i], { g: 0.3 });
  v.box(1, -2, 1, W - 2, 1, D - 2, C.wood2).box(2, -3, 2, W - 4, 1, D - 4, (x, y, z) => ((x + z) % 3 ? C.stone2 : C.stone));
  v.box(4, -4, 3, W - 8, 1, D - 6, C.stone2).box(6, -5, 5, W - 12, 1, D - 10, C.stone2);
  return v;
}
function rimVox(i) {
  const v = new Vox(), W = 16, D = 13, c = TEAM[i];
  for (let x = 1; x < W - 1; x++) for (const z of [-1, D]) v.set(x, 0, z, c, { g: 1 });
  for (let z = 1; z < D - 1; z++) for (const x of [-1, W]) v.set(x, 0, z, c, { g: 1 });
  for (const x of [0, W - 1]) for (const z of [0, D - 1]) v.set(x, 0, z, c, { g: 1 });
  return v;
}
/** 答案牌：左边是队色字母块，右边是答案面板，正对镜头立在平台后沿 */
export const CARD = { s: 0.344, tw: 7, pw: 16, h: 9, y: 2, z: -2.35, tilt: -0.87 };
CARD.W = (CARD.tw + CARD.pw) * CARD.s; CARD.H = CARD.h * CARD.s;
const tileVox = i => new Vox().box(-1, -1, -1, 9, 11, 1, C.white).box(0, 0, 0, 7, 9, 1, TEAM[i], { g: 0.25 }).add(textVox(LETTERS[i], 0x140c22, { depth: 1 }), 1, 1, 0);
const panelVox = i => new Vox().box(0, -1, -1, 17, 11, 1, TEAM[i], { g: 0.25 }).box(0, 0, 0, 16, 9, 1, 0x39406b);
const O = { s: PLAT.s, anchor: [8, 1, 6.5] };

export class Arena {
  constructor(scene, debris, sparks, top) {
    this.scene = scene; this.top = top; this.debris = debris; this.sparks = sparks;
    this.root = new THREE.Group(); scene.add(this.root);
    this.plats = LETTERS.map((_, i) => this.mkPlat(i));
    this.mkCenter(); this.raise = 1; this.raiseTo = 1; this.t = 0;
  }
  mkPlat(i) {
    const p = platPos(i), g = new THREE.Group(); g.position.set(p.x, 0, p.z); this.root.add(g);
    const body = vmesh('plat' + i, () => platVox(i), O);
    const rim = vmesh('rim' + i, () => rimVox(i), O, makeVox({ glow: 0.9 })); rim.castShadow = false;
    const card = new THREE.Group(), holo = new THREE.Group(), x0 = -CARD.W / 2, o = { s: CARD.s, anchor: [0, 4.5, 0] }; card.position.set(p.x, CARD.y, p.z + CARD.z); card.rotation.x = CARD.tilt; this.top.add(card);
    const tile = vmesh('tile' + i, () => tileVox(i), o, makeVox({ glow: 0.55, roughness: 1, envMapIntensity: 0.15 })), panel = vmesh('panel' + i, () => panelVox(i), o, makeVox({ glow: 0.55, roughness: 1, envMapIntensity: 0.15 })); tile.castShadow = panel.castShadow = false;
    tile.position.set(x0, 0, 0.1); panel.position.x = x0 + CARD.tw * CARD.s; holo.position.set(x0 + (CARD.tw + CARD.pw / 2 + 0.5) * CARD.s, 0, 2.6); card.add(tile, panel, holo);
    g.add(body, rim);
    return { i, g, body, rim, card, tile, panel, holo, item: null, p, alive: true, op: 0, t: 0, gim: null, warn: 0, win: 0 };
  }
  mkCenter() {
    const s = 0.5, W = 14, D = 35;
    const isl = vmesh('center', () => {
      const v = new Vox(), cut = 4;
      const inside = (x, z, k = 0) => { const dx = Math.min(x, W - 1 - x) - k, dz = Math.min(z, D - 1 - z) - k; return dx >= 0 && dz >= 0 && dx + dz >= cut; };
      for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
        if (!inside(x, z)) continue; const edge = !inside(x, z, 1);
        v.set(x, 0, z, edge ? 0xe9e2f2 : (x >> 1) + (z >> 1) & 1 ? 0xa9adc9 : 0x9a9fbe); v.set(x, -1, z, edge ? 0xb9b4cf : 0x7d82a3);
        if (inside(x, z, 1)) v.box(x, -3, z, 1, 2, 1, 0x6d7197); if (inside(x, z, 2)) v.box(x, -5, z, 1, 2, 1, 0x5a5e82); if (inside(x, z, 4)) v.box(x, -8, z, 1, 3, 1, 0x4a4d70);
      }
      // 中央八芒星徽
      for (let x = 0; x < W; x++) for (let z = 12; z < 23; z++) { const a = Math.abs(x - 6.5), b = Math.abs(z - 17), r = Math.max(a, b) + Math.min(a, b) * 0.45; if (r < 5.4 && r > 4.1) v.set(x, 0, z, 0xffd75e); else if (r <= 2.2) v.set(x, 0, z, 0xffd75e); }
      return v;
    }, { s, anchor: [W / 2, 1, D / 2] });
    this.root.add(isl); this.center = isl;
    // 灯笼柱
    for (const [x, z] of [[-2.6, -8], [2.6, -8], [-2.6, 8], [2.6, 8]]) {
      const l = vmesh('lamp', () => new Vox().box(-1, 0, -1, 2, 1, 2, C.stone2).box(0, 1, 0, 1, 4, 1, C.wood2).box(-1, 5, -1, 3, 3, 3, 0xffd98a, { g: 0.75 }).box(-1, 8, -1, 3, 1, 3, C.wood2).box(0, 9, 0, 1, 1, 1, C.wood2), { s: 0.24, anchor: [0.5, 0, 0.5] });
      l.position.set(x, 0, z); this.root.add(l);
    }
    // 四座齿轮吊桥
    this.bridges = LETTERS.map((_, i) => {
      const sx = i % 2 ? 1 : -1, z = platPos(i).z * 0.95, h = new THREE.Group(); h.position.set(sx * 3.5, -0.05, z);
      const L = PLAT.x - PLAT.w / 2 - 3.5 - 0.5;
      const pl = vmesh('bridge', () => { const v = new Vox(); for (let x = 0; x < 9; x++) v.box(x, 0, 0, 1, 1, 10, x % 2 ? C.wood : C.woodL); v.box(0, 1, 0, 9, 1, 1, C.wood2).box(0, 1, 9, 9, 1, 1, C.wood2); for (const x of [0, 8]) for (const z of [0, 9]) v.box(x, 1, z, 1, 3, 1, C.wood2); return v; }, { s: 0.29, anchor: [0, 1, 5] });
      pl.scale.x = (L / (9 * 0.29)) * sx; pl.material = MAT_DS; h.add(pl); this.root.add(h);
      const gear = vmesh('gear', () => { const v = new Vox(); v.cyl(0, 0, 0, 3.2, 2, 0xd9a441); for (const [x, z] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]]) v.box(x, 0, z, 1, 2, 1, 0xb87f2b); v.box(0, 0, 0, 1, 2, 1, 0x4b4f66); return v; }, { s: 0.17, anchor: [0.5, 1, 0.5] });
      gear.position.set(sx * 3.15, 0.35, z - 2); gear.rotation.x = Math.PI / 2; this.root.add(gear);
      return { h, gear, sx };
    });
  }
  setOptions(opts) {
    this.plats.forEach((p, i) => {
      if (p.item) { p.holo.remove(p.item); p.item = null; }
      if (!opts) return;
      this.put(p, buildOption(opts[i], 3), { num: 0.1, set: 0.16, one: 0.3 }[opts[i].k] ?? 0.55);
    });
  }
  /** 把答案缩放到正好填满面板 */
  put(p, it, tilt) {
    it.traverse(m => { m.castShadow = m.receiveShadow = false; }); const b = new THREE.Box3().setFromObject(it), d = b.getSize(new THREE.Vector3()), w = it.userData.spin ? Math.hypot(d.x, d.z) * 0.96 : d.x, k = Math.min((CARD.pw - 1) * CARD.s / w, (CARD.h + 0.4) * CARD.s / (d.y * Math.cos(tilt) + d.z * Math.sin(tilt)));
    const g = new THREE.Group(); it.position.sub(b.getCenter(new THREE.Vector3())); g.add(it); g.userData = { ...it.userData, base: k, tilt }; p.item = g; p.holo.add(g);
  }
  /** 魔法镜：封掉一座平台 */
  seal(i) { const p = this.plats[i]; p.sealed = true; if (p.item) p.holo.remove(p.item); this.put(p, mesh('item:cross:red', 3, { fit: 'max', mat: MAT.holo }), 0.1); p.hv = 0; }
  showHolo(on) { for (const p of this.plats) p.holoTo = on ? 1 : 0; }
  bridge(down) { this.raiseTo = down ? 0 : 1; }
  /** 启动处刑机关，返回小人命中所需的时间 */
  execute(i, gim) {
    const p = this.plats[i]; p.gim = gim; p.t = 0; p.alive = false; p.holoTo = 0; p.fired = false; p.warn = 0;
    if (gim === 'hammer') { p.prop = this.hammer(); p.g.add(p.prop); }
    if (gim === 'mimic') { p.prop = this.mimic(); p.g.add(p.prop); }
    if (gim === 'spring') { p.prop = vmesh('spring', () => { const v = new Vox(); for (let k = 0; k < 6; k++) v.box(-5 + (k % 2), k * 2, -4 + (k % 2), 10 - (k % 2) * 2, 1, 8 - (k % 2) * 2, k % 2 ? 0xc8243a : 0xff4d5e).cut(-4 + (k % 2), k * 2, -3 + (k % 2), 8 - (k % 2) * 2, 1, 6 - (k % 2) * 2); return v; }, { s: 0.7, anchor: [0, 0, 0] }); p.prop.position.y = -9; p.g.add(p.prop); }
    return { collapse: 0.15, hammer: 0.42, mimic: 0.55, spring: 0.3 }[gim];
  }
  hammer() {
    const g = new THREE.Group();
    const m = vmesh('bigham', () => { const v = new Vox(); v.box(-5, 0, -4, 10, 5, 8, (x) => (x === -5 || x === 4 ? 0xffc933 : C.wood)).box(-6, 0, -4, 1, 5, 8, 0xd98c1c).box(5, 0, -4, 1, 5, 8, 0xd98c1c).box(-1, 2, -16, 2, 2, 12, C.woodL).box(-1, 2, -18, 2, 2, 2, 0xe2373f); return v; }, { s: 0.92, anchor: [0, 0, 0] });
    g.add(m); return g;
  }
  mimic() {
    const g = new THREE.Group(), red = 0x8f2440;
    const half = (id, up) => vmesh(id, () => {
      const v = new Vox();
      v.box(-8, 0, 0, 16, 3, 7, (x, y, z) => (x === -8 || x === 7 || z === 6 ? C.gold : (x + 8) % 5 === 0 ? C.wood2 : C.wood));
      v.box(-7, 0, 0, 14, 1, 6, red);
      for (let x = -7; x < 7; x += 3) v.box(x, -2, 5, 2, 2, 1, 0xffffff).box(x, -3, 5, 1, 1, 1, 0xffffff);
      if (up) for (const x of [-5, 2]) v.box(x, 3, 3, 3, 3, 2, 0xffffff, { g: 0.2 }).box(x + 1, 3, 4, 1, 2, 1, C.ink);
      return v;
    }, { s: 0.72, anchor: [0, 0, 0] });
    const a = half('mimA', true), b = half('mimB', false); b.rotation.y = Math.PI; g.add(a, b); g.userData = { a, b }; return g;
  }
  rebuild() {
    for (const p of this.plats) {
      if (p.prop) { p.g.remove(p.prop); p.prop = null; }
      if (!p.alive) { p.alive = true; p.op = 0.0001; p.body.visible = p.rim.visible = true; }
      p.gim = null; p.sealed = false; p.win = 0; p.warn = 0; p.g.rotation.set(0, 0, 0); p.body.position.y = 0;
    }
  }
  crumble(p, up = 5) {
    p.body.visible = p.rim.visible = false;
    if (!p.br) p.br = platVox(p.i).bricks(O).filter((_, k) => k % 2 === 0);
    for (const b of p.br) this.debris.emit(p.p.x + b.x, b.y, p.p.z + b.z, b.c, { s: 0.7, life: 2.4, g: -20, spin: 7, delay: Math.hypot(b.x, b.z) * 0.035, v: [b.x * fx.f(0.1, 0.5), fx.f(-1, up), b.z * fx.f(0.1, 0.5)] });
    this.sparks.burst(p.p.x, 0.5, p.p.z, TEAM[p.i], 26, { speed: 13, s: 0.35, spread: 3 });
  }
  update(t, dt) {
    this.t = t;
    const prev = this.raise; this.raise = this.raiseTo > this.raise ? Math.min(1, this.raise + dt * 3.4) : Math.max(0, this.raise - dt * 2.4);
    const r = this.raiseTo ? inQ(this.raise) : 1 - outBounce(1 - this.raise);
    this.bridges.forEach((b, i) => { b.h.rotation.z = b.sx * r * 1.35; if (prev !== this.raise) b.gear.rotation.y += dt * 7; b.h.visible = this.plats[i].alive || r > 0.5; });
    for (const p of this.plats) {
      const h = (p.hv = damp(p.hv ?? 0, p.holoTo || 0, 9, dt)); p.holo.visible = p.panel.visible = h > 0.02; p.panel.scale.x = Math.max(0.01, clamp(h));
      const cu = (p.cv = damp(p.cv ?? 1, p.body.visible && !p.gim ? 1 : 0, 14, dt)) * (p.win ? 1.06 + Math.sin(t * 9) * 0.05 : 1); p.card.visible = cu > 0.03; p.card.scale.setScalar(Math.max(0.01, cu)); p.tile.material.color.setScalar(p.sealed ? 0.3 : 1); p.panel.material.color.setScalar(p.sealed ? 0.45 : 1);
      if (p.item) {
        const e = outBack(clamp(h)); p.item.scale.setScalar(Math.max(0.001, e) * (p.item.userData.base || 1));
        p.item.rotation.y = p.item.userData.spin ? t * 1.3 : p.item.userData.sway ? Math.sin(t * 1.2) * 0.7 : Math.sin(t * 1.4 + p.i) * 0.14; p.item.rotation.x = p.item.userData.tilt;
      }
      // 重建：从下方弹起拼合
      if (p.op > 0 && p.op < 1) { p.op = Math.min(1, p.op + dt * 1.25); const e = outElastic(p.op); p.g.position.y = -14 * (1 - outC(p.op)); p.g.scale.setScalar(0.4 + 0.6 * e); } else if (p.op >= 1) { p.op = 0; p.g.position.y = 0; p.g.scale.setScalar(1); }
      // 灯带：平时本色，处刑预警变红闪烁
      const u = p.rim.material.userData.u, w = p.warn && p.alive ? (Math.sin(t * 26 + p.i) > 0 ? 1 : 0.15) : 0;
      p.rim.material.color.setScalar(p.sealed ? 0.25 : 1); u.uGlowK.value = p.win ? 1.2 + Math.sin(t * 9) * 0.5 : p.warn ? 0.3 : [0.7, 0.8, 0.28, 0.4][p.i]; if (this.party) u.uAdd.value.setHSL((Math.floor(t * 4.26) * 0.13 + p.i * 0.25) % 1, 1, 0.5).multiplyScalar(1.3 * Math.exp(-((t * 4.26) % 1) * 1.6)); else u.uAdd.value.setRGB(1.5 * w, 0.05 * w, 0.08 * w);
      p.body.position.x = p.rim.position.x = p.warn && p.alive ? (Math.floor(t * 30) % 2 ? 0.07 : -0.07) : 0;
      if (p.gim) this.runGim(p, dt);
    }
  }
  runGim(p, dt) {
    p.t += dt; const t = p.t, q = p.prop;
    if (p.gim === 'collapse' && !p.fired && t > 0.12) { p.fired = true; this.crumble(p); this.on?.('crumble', p.i); }
    if (p.gim === 'hammer') {
      const k = seg(t, 0, 0.42), up = seg(t, 1.0, 1.5);
      q.rotation.x = -1.5 * (1 - inQ(k)) - 1.6 * inQ(up); q.position.set(0, 0.25 + 9 * (1 - k) + 14 * inQ(up), 0.5);
      if (!p.fired && t > 0.42) { p.fired = true; this.on?.('smash', p.i); this.debris.burst(p.p.x, 0.4, p.p.z, [C.slate, C.stoneL, C.woodL], 46, { speed: 14, s: 0.4, spread: 3 }); this.sparks.burst(p.p.x, 0.6, p.p.z, [0xffe28a, 0xffffff], 26, { speed: 16, s: 0.3 }); }
      p.g.position.y = -0.9 * arc(seg(t, 0.42, 0.75));
      if (t > 1.25 && p.body.visible) { this.crumble(p, 2); this.on?.('crumble', p.i); }
      q.visible = t < 1.5;
    }
    if (p.gim === 'mimic') {
      const o = outBack(seg(t, 0, 0.35)), cl = seg(t, 0.45, 0.62), ang = 1.45 * o * (1 - inQ(cl)), { a, b } = q.userData;
      q.position.y = 0.2; const lift = seg(t, 0, 0.3); q.scale.setScalar(0.6 + 0.4 * outC(lift));
      a.position.set(0, 0.3 + (cl > 0 ? 0.6 * cl : 0), -4.9 + 0); b.position.set(0, 0.3 + (cl > 0 ? 0.6 * cl : 0), 4.9);
      a.rotation.x = -ang; b.rotation.set(-ang, Math.PI, 0);
      if (!p.fired && cl >= 1) { p.fired = true; this.on?.('chomp', p.i); this.debris.burst(p.p.x, 1.5, p.p.z, [0xffffff, C.woodL, C.gold], 34, { speed: 10, s: 0.34 }); }
      if (t > 0.62) { const c = t - 0.62; q.scale.set(1 + Math.sin(c * 18) * 0.05 * Math.exp(-c * 2), 1 - Math.sin(c * 18) * 0.1 * Math.exp(-c * 2), 1); }
      if (t > 1.5 && p.body.visible) p.body.visible = p.rim.visible = false;
      if (t > 1.5) q.position.y = 0.2 - 30 * inQ(seg(t, 1.5, 2.4)); q.visible = t < 2.4;
      if (!p.burp && t > 1.2) { p.burp = true; this.on?.('burp', p.i); this.sparks.burst(p.p.x, 3, p.p.z, [0xbfe9ff, 0xffffff], 16, { speed: 6, s: 0.3, g: 3, drag: 1.5 }); }
    } else p.burp = false;
    if (p.gim === 'spring') {
      const k = seg(t, 0.12, 0.32), y = 6.5 * outElastic(clamp(k * 0.9 + seg(t, 0.32, 1.1) * 0.1));
      p.g.position.y = t < 1.2 ? y : y - 26 * inQ(seg(t, 1.2, 2.0)); q.position.y = -8.6; q.scale.y = clamp(0.3 + k, 0.3, 1.3);
      if (!p.fired && t > 0.2) { p.fired = true; this.on?.('spring', p.i); }
      if (t > 2) { p.body.visible = p.rim.visible = q.visible = false; p.g.position.y = 0; }
    }
  }
}
const MAT_DS = makeVox({ side: THREE.DoubleSide });
void mesh; void step; void MAT;
