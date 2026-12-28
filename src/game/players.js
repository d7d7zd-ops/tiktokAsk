import * as THREE from 'three';
import { Rng } from '../core/rng.js';
import { SKINS } from '../vox/creatures.js';
import { COLORS, TEAM } from '../vox/palette.js';
import { PLAT, platPos } from '../world/arena.js';
import { skinBricks, CROWN_Y } from '../world/crowd.js';
import { clamp, lerp, damp, arc, seg, inQ, outQ, outBack, outBounce, step, TAU } from '../core/ease.js';

const CSLOT = [], PSLOT = [], GSLOT = [];
for (let z = 0; z < 15; z++) for (let x = 0; x < 5; x++) { const X = (x - 2) * 1.2 + (z % 2 ? 0.2 : -0.2), Z = (z - 7) * 1.12; if (Math.abs(X) + Math.max(0, Math.abs(Z) - 5.4) < 3.0) CSLOT.push([X, Z]); }
for (let z = 0; z < 6; z++) for (let x = 0; x < 9; x++) PSLOT.push([(x - 4) * 1.16 + (z % 2 ? 0.22 : -0.22), -1.15 + z * 0.98]);
for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; GSLOT.push([Math.cos(a) * 6.1, Math.sin(a) * 4.4 + 0.4]); }
const near = (a, b) => (a[0] ** 2 + a[1] ** 2) - (b[0] ** 2 + b[1] ** 2);
CSLOT.sort(near); PSLOT.sort((a, b) => (a[0] ** 2 * 0.7 + (a[1] - 1.6) ** 2) - (b[0] ** 2 * 0.7 + (b[1] - 1.6) ** 2));

export class Players {
  constructor(seed, crowd, debris, sparks, view, audio) { Object.assign(this, { crowd, debris, sparks, view, audio }); this.r = new Rng(seed ^ 0xabcdef); this.map = new Map(); this.list = []; this.occ = { c: new Map(), 0: new Map(), 1: new Map(), 2: new Map(), 3: new Map(), g0: new Map(), g1: new Map(), g2: new Map(), g3: new Map(), gc: new Map() }; this.t = 0; }
  join(uid, name, ghost, you = false) {
    let p = this.map.get(uid); if (p) return p; const r = this.r;
    p = { id: uid, name, you, skin: r.pick(SKINS), color: r.pick(COLORS), choice: -1, at: -1, state: ghost ? 'ghost' : 'alive', gs: 0, score: 0, wins: 0, crown: false, big: 1, ph: r.f(0, 6), sp: r.f(8.5, 11.5), pos: new THREE.Vector3(r.f(-2.4, 2.4), 9, r.f(-6, 6)), path: [], ry: 0, spawn: 0, box: 0, fx: null, talk: 0, last: 0 };
    this.map.set(uid, p); this.list.push(p); this.seat(p, -1); const s = this.slot(p); p.pos.x = s[0]; p.pos.z = s[1]; return p;
  }
  leave(uid) { const p = this.map.get(uid); if (!p) return; this.free(p); this.map.delete(uid); this.list.splice(this.list.indexOf(p), 1); }
  key(p, at) { return p.state === 'ghost' ? (at < 0 ? 'gc' : 'g' + at) : at < 0 ? 'c' : at; }
  free(p) { if (p.sk !== undefined) { const m = this.occ[p.sk]; if (m.get(p.si) === p) m.delete(p.si); } }
  seat(p, at) { this.free(p); p.at = at; const k = this.key(p, at), m = this.occ[k]; let i = 0; while (m.has(i)) i++; m.set(i, p); p.sk = k; p.si = i; }
  slot(p) {
    const at = p.at, g = p.state === 'ghost', S = g ? GSLOT : at < 0 ? CSLOT : PSLOT, i = p.si, q = S[g ? (i * 11) % S.length : i % S.length], o = i >= S.length ? 0.55 : 0, c = at < 0 ? { x: 0, z: 0 } : platPos(at);
    if (g && at < 0) return [Math.sin(i * 2.4) * (2.4 + (i % 3) * 0.7), Math.cos(i * 1.7) * 8.2]; return [c.x + q[0] + o, c.z + q[1] + o * 0.8];
  }
  /** 观众发来台号 */
  choose(p, i, boxMode) {
    p.choice = i; p.last = this.t; p.pop = 1; if (p.state === 'dead') return;
    if (boxMode && p.state === 'alive') { if (!p.box) p.box = 0.001; return; }
    this.go(p, i);
  }
  go(p, i) {
    if (p.at === i) return; const from = p.at; this.seat(p, i); const s = this.slot(p); p.path = [];
    if (p.state !== 'ghost') {
      const bz = a => platPos(a).z * 0.95 + ((p.si % 5) - 2) * 0.42, sx = a => (a % 2 ? 1 : -1); if (from >= 0) p.path.push([sx(from) * 6.6, bz(from)], [sx(from) * 3.0, bz(from)]); if (i >= 0) p.path.push([sx(i) * 3.0, bz(i)], [sx(i) * 6.6, bz(i)]);
    } p.path.push(s);
  }
  lockBoxes() { for (const p of this.list) if (p.box && p.state === 'alive') { if (p.choice < 0) { p.box = 0; continue; } this.seat(p, p.choice); const s = this.slot(p); p.path = []; p.fx = { k: 'fly', t: -this.r.f(0, 0.25), a: p.pos.clone(), b: new THREE.Vector3(s[0], 0, s[1]) }; } }
  counts() { const c = [0, 0, 0, 0]; let alive = 0, ghost = 0; for (const p of this.list) { if (p.state === 'alive') { alive++; if (p.at >= 0) c[p.at]++; } else ghost++; } return { c, alive, ghost }; }
  /** 平台处刑：gim 决定死法 */
  kill(i, gim, delay) {
    let n = 0, slap = 0; for (const p of this.list) { if (p.state !== 'alive' || p.at !== i) continue; n++; this.free(p); p.sk = undefined; p.state = 'dead'; p.path = []; p.gs = 0; p.streak = 0; const c = platPos(i); p.fx = { k: gim, t: -delay - (gim === 'collapse' ? Math.hypot(p.pos.x - c.x, p.pos.z - c.z) * 0.045 : 0), plat: i, x0: p.pos.x, z0: p.pos.z, r: this.r.f(-1, 1), r2: this.r.f(-1, 1), slap: gim === 'spring' && (p.you || p.crown || slap < 7) ? slap++ : -1 }; if (p.crown) { p.crown = false; p.big = 1; this.debris.burst(p.pos.x, 2.5, p.pos.z, 0xffc933, 26, { speed: 7, s: 0.24, floor: 0, life: 2 }); } }
    return n;
  }
  update(t, dt, boxMode) {
    this.t = t; const C = this.crowd, st = step(t, 14); C.begin();
    for (const p of this.list) {
      p.spawn += dt; p.pop = Math.max(0, (p.pop || 0) - dt * 3); const e = { skin: p.skin, color: p.color, x: p.pos.x, y: 0, z: p.pos.z, ry: p.ry, rx: -0.26, s: 0, al: 0, ar: 0, leg: 0 }, B = (p.bs = damp(p.bs ?? 1, p.big, 6, dt)); e.s = 1.06 * B;
      if (p.state === 'ghost') { this.ghost(p, t, dt); continue; } if (p.fx && this.runFx(p, e, t, dt)) continue;
      // 行走
      let moving = false; if (p.path.length) { let d = p.sp * dt * (p.box && boxMode ? 0.4 : 1); while (d > 0 && p.path.length) { const [x, z] = p.path[0], dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz); if (l <= d) { p.pos.x = x; p.pos.z = z; p.path.shift(); d -= l; } else { p.pos.x += dx / l * d; p.pos.z += dz / l * d; p.want = Math.atan2(dx, dz); d = 0; } } moving = true; } else if (p.box && boxMode) { const a = t * 0.7 + p.ph * 3; p.path.push([Math.sin(a * 1.7) * 2.3, Math.cos(a) * 6.4]); }
      if (!moving) p.want = 0; let dr = ((p.want || 0) - p.ry + Math.PI * 3) % TAU - Math.PI; p.ry += dr * Math.min(1, dt * 14); e.x = p.pos.x; e.z = p.pos.z; e.ry = p.ry;
      const f = st * 2.6 + p.ph; if (moving) { const h = Math.abs(Math.sin(f * 4.2)); e.y = h * 0.55; e.leg = Math.sin(f * 8.4) * 1.1; e.al = -Math.sin(f * 8.4) * 1.2; e.ar = Math.sin(f * 8.4) * 1.2; const q = 1 + (h - 0.5) * 0.24; e.sy = q; e.sx = 1 / Math.sqrt(q); }
      else { const h = Math.max(0, Math.sin(f * 1.7)); e.y = p.happy ? Math.abs(Math.sin(f * 3)) * 0.8 : h * 0.14; e.head = Math.sin(f * 0.7) * 0.4; e.al = e.ar = p.happy ? 2.6 + Math.sin(f * 7) * 0.3 : p.scared ? 1.9 : 0.12 + h * 0.2; if (p.scared) { e.x += Math.sin(t * 60 + p.ph) * 0.05; e.sy = 0.93; } }
      if (p.spawn < 0.55) e.y += 11 * (1 - outBounce(p.spawn / 0.55)); if (p.pop) { e.sy = (e.sy || 1) * (1 + p.pop * 0.25); }
      p.box = p.box ? Math.min(1, p.box + dt * 5) : 0; p.hy = e.y;
      if (p.box) { const k = outBack(p.box); C.box.push({ ...e, s: e.s * k * 1.08, rz: Math.sin(f * 6) * 0.08 }); } else C.add({ ...e, crown: p.crown });
    } C.end();
  }
  runFx(p, e, t, dt) {
    const F = p.fx, c = F.plat !== undefined ? platPos(F.plat) : null; F.t += dt; const u = F.t, st = step(t, 15);
    if (F.k === 'fly') { const k = clamp(u / 0.75); p.pos.lerpVectors(F.a, F.b, k); e.x = p.pos.x; e.z = p.pos.z; e.y = arc(k) * 7; p.pos.y = 0; if (u >= 0.75) { p.fx = null; p.box = 0; p.boxed = false; this.debris.burst(p.pos.x, 0.8, p.pos.z, [0xc58a52, 0xb0763f, 0xe6cf9f], 9, { speed: 5, s: 0.32, floor: 0, life: 1.2, flat: 1 }); this.audio.play('pop'); return false; } this.crowd.box.push({ ...e, rx: k * TAU, y: e.y + 0.4 }); return true; }
    if (F.k === 'revive') { const k = clamp(u / 0.9); e.y = 5 * (1 - outBounce(clamp((u - 0.35) / 0.55))); e.s *= outBack(clamp(k * 1.6)); e.ry = (1 - k) * 12; e.flash = 0.8 * (1 - k); if (k >= 1) { p.fx = null; } this.crowd.add({ ...e, al: 2.6, ar: 2.6 }); return true; }
    let done = false; e.al = 2.4 + Math.sin(st * 30 + F.r) * 0.6; e.ar = 2.4 - Math.sin(st * 27) * 0.6; e.leg = Math.sin(st * 32) * 0.9;
    if (F.k === 'collapse') { if (u < 0) { e.x += Math.sin(t * 60) * 0.06; } else { e.y = 1.4 * Math.sin(Math.min(u, 0.25) / 0.25 * Math.PI) * 0.6 - 17 * inQ(Math.max(0, u - 0.12)); e.x += F.r * 2.2 * u; e.z += F.r2 * 1.2 * u; e.rz = F.r * u * 5; e.rx += F.r2 * u * 4; done = u > 1.15; } }
    else if (F.k === 'hammer') { if (u < 0) { e.sy = 0.85; e.al = e.ar = 2.9; } else if (u < 0.75) { e.sy = 0.09 + 0.05 * Math.exp(-u * 12); e.sx = 1.7; e.sz = 1.5; e.rx = 0; e.y = 0.06; e.al = e.ar = e.leg = 0; } else { const w = u - 0.75; e.sy = 0.09; e.sx = 1.6; e.sz = 1.5; e.y = 9 * w - 14 * w * w + 0.3; e.x += (e.x - c.x + F.r * 5) * w * 1.6; e.z += (e.z - c.z + 3) * w * 1.6; e.ry = w * 22; e.rx = 0.5 * F.r; e.rz = 0.5 * F.r2; done = w > 1.1; } }
    else if (F.k === 'mimic') { if (u < 0) { e.x += Math.sin(t * 60) * 0.06; } else { const k = clamp(u / 0.12); e.x = lerp(e.x, c.x, k * 0.4); e.s *= 1 - k; done = u > 0.75; } }
    else if (F.k === 'spring') {
      if (u < 0) { /* 等待起跳 */ } else if (F.slap >= 0) {
        const V = this.view, cam = V.cam; if (!F.to) { const n = F.slap; F.sx = [-0.5, 0.42, -0.05, -0.68, 0.7, 0.2, -0.3][n]; F.sy = [-0.1, -0.22, -0.42, -0.5, -0.02, 0.0, -0.3][n]; F.d = 0.42 + n * 0.09; F.from = new THREE.Vector3(e.x, 2, e.z); F.to = 1; } const sl = Math.max(0, u - F.d - 0.55), tp = TMP.set(F.sx, F.sy - 0.9 * sl * sl, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(62).add(cam.position), k = clamp(u / F.d), q = inQ(k);
        e.x = lerp(F.from.x, tp.x, q); e.y = lerp(F.from.y, tp.y, q); e.z = lerp(F.from.z, tp.z, q); e.s = lerp(e.s, 3.4, q); if (k >= 1) { if (!F.hit) { F.hit = 1; this.audio.play('slap'); V.shake = Math.max(V.shake, 0.4); } e.q = QT.copy(cam.quaternion).multiply(QZ.setFromAxisAngle(AX, F.r * 0.6)); e.sz = 0.22; const w = Math.exp(-(u - F.d) * 9) * Math.sin((u - F.d) * 40) * 0.25; e.sx = 1.12 + w; e.sy = 0.96 - w; e.al = e.ar = 2.2; e.leg = 0.0; } else { e.rx = u * 9; e.rz = u * 6 * F.r; } done = u > F.d + 1.5;
      } else { e.y = 34 * u - 9 * u * u; e.rz = u * 9 * F.r; e.rx = u * 7; done = u > 1.6; }
    }
    if (done) { p.fx = null; p.state = 'ghost'; p.gs = 0; const at = F.plat; this.seat(p, at); p.pos.set(F.x0, F.k === 'collapse' ? -7 : F.k === 'mimic' ? 1.5 : 1, F.z0); if (F.k !== 'mimic' || this.r.chance(0.5)) for (const b of skinBricks(p.skin, p.color)) this.debris.emit(p.pos.x + b.x, p.pos.y + b.y, p.pos.z + b.z, b.c, { s: 0.26, life: 0.9, g: -5, v: [b.x * 7, 3 + b.y * 2, b.z * 7] }); p.path = [this.slot(p)]; p.gt = 0; p.gy = p.pos.y; return true; }
    this.crowd.add({ ...e, crown: false }); return true;
  }
  ghost(p, t, dt) {
    const s = this.slot(p); p.gt = (p.gt || 0) + dt; p.pos.x = damp(p.pos.x, s[0], 3.2, dt); p.pos.z = damp(p.pos.z, s[1], 3.2, dt); p.gy = damp(p.gy ?? 3, 2.4 + (p.si % 3) * 0.45, 2.6, dt); const b = step(t, 16), j = p.happy ? Math.abs(Math.sin(b * 8 + p.ph)) * 0.9 : 0; p.hy = p.gy - 0.6;
    this.crowd.ghost.push({ color: p.color, x: p.pos.x + Math.sin(t * 1.2 + p.ph) * 0.2, y: p.gy + Math.sin(t * 2.2 + p.ph) * 0.22 + j - 0.6, z: p.pos.z, s: 0.92 * outBack(clamp(p.gt / 0.4)) * (1 + p.pop * 0.3), ry: Math.sin(t * 0.8 + p.ph) * 0.5, rx: -0.3, flash: p.gs > 0 ? 0.35 + 0.3 * Math.sin(t * 8) : 0 });
    if (p.gs > 0 && Math.random() < dt * 5) this.sparks.emit(p.pos.x, p.gy + 0.3, p.pos.z, 0xffe28a, { s: 0.12, life: 0.7, g: -2, v: [0, 1.5, 0] });
  }
  revive(p) { this.free(p); p.sk = undefined; p.state = 'alive'; p.gs = 0; p.revived = true; this.seat(p, p.choice); const s = this.slot(p); p.pos.set(s[0], 0, s[1]); p.fx = { k: 'revive', t: 0 }; p.spawn = 9; for (const b of skinBricks(p.skin, p.color)) this.debris.emit(s[0] + b.x * 7, b.y + 1 + Math.abs(b.x) * 3, s[1] + b.z * 7, b.c, { s: 0.24, life: 0.42, g: 0, spin: 14, v: [-b.x * 15, -Math.abs(b.x) * 6, -b.z * 15] }); this.sparks.burst(s[0], 1.5, s[1], [0xffe28a, 0xffc933], 18, { speed: 5, s: 0.2, g: -4 }); }
  reset() { for (const p of this.list) { if (p.state !== 'alive') { this.free(p); p.sk = undefined; p.state = 'alive'; p.fx = null; p.spawn = -this.r.f(0, 0.5); this.seat(p, -1); const s = this.slot(p); p.pos.set(s[0], 0, s[1]); p.path = []; p.ry = 0; } p.choice = -1; p.gs = 0; p.happy = p.scared = false; p.gameScore = 0; } }
}
const TMP = new THREE.Vector3(), QT = new THREE.Quaternion(), QZ = new THREE.Quaternion(), AX = new THREE.Vector3(0, 0, 1);
void CROWN_Y; void TEAM; void PLAT; void outQ; void seg;
