import * as THREE from 'three';
import { Rng } from '../core/rng.js';
import { SKINS } from '../vox/creatures.js';
import { COLORS, TEAM } from '../vox/palette.js';
import { PLAT, platPos } from '../world/arena.js';
import { skinBricks, CROWN_Y } from '../world/crowd.js';
import { clamp, lerp, damp, arc, seg, inQ, outQ, outBack, outBounce, step, TAU } from '../core/ease.js';

/** 平台后排留给答案牌，小人从这条线往前站 */
const PZ = 0.2, mid = (a, b) => (a[0] ** 2 * 0.7 + (a[1] - 2.2) ** 2) - (b[0] ** 2 * 0.7 + (b[1] - 2.2) ** 2);
const CSLOT = [], PSLOT = [], GSLOT = [];
for (let z = 0; z < 15; z++) for (let x = 0; x < 5; x++) { const X = (x - 2) * 1.2 + (z % 2 ? 0.2 : -0.2), Z = (z - 7) * 1.12; if (Math.abs(X) + Math.max(0, Math.abs(Z) - 5.4) < 3.0) CSLOT.push([X, Z]); }
for (let z = 0; z < 6; z++) for (let x = 0; x < 9; x++) PSLOT.push([(x - 4) * 1.16 + (z % 2 ? 0.22 : -0.22), PZ + z * 0.8]);
for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; GSLOT.push([Math.cos(a) * 6.1, Math.sin(a) * 2.9 + 1.7]); }
/** 人越多站得越密：每档间距 f，站位数随之增加。平台与安全岛各一套，一座平台最多约 500 人 */
const DENSE = [1, 0.8, 0.64, 0.5, 0.4, 0.32];
const dense = (at, f) => {
  const out = []; if (at < 0) { for (let z = -8; z <= 8; z += 1.12 * f) for (let x = -2.6, k = 0; x <= 2.7; x += 1.2 * f, k++) { const X = x + (Math.round(z / (1.12 * f)) & 1 ? 0.2 : -0.2) * f; if (Math.abs(X) + Math.max(0, Math.abs(z) - 5.4) < 3.0) out.push([X, z]); } return out.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2); }
  for (let z = PZ; z <= 4.25; z += 0.8 * f) for (let x = -4.7; x <= 4.75; x += 1.16 * f) out.push([x + (Math.round(z / (0.8 * f)) & 1 ? 0.2 : -0.2) * f, z]); return out.sort(mid);
};
/** 连对三题以上，脚下冒火 */
const HOT = [0xff4d2e, 0xff9b2f, 0xffe03a];
const near = (a, b) => (a[0] ** 2 + a[1] ** 2) - (b[0] ** 2 + b[1] ** 2);
CSLOT.sort(near); PSLOT.sort(mid);
const LV = { c: DENSE.map((f, i) => (i ? dense(-1, f) : CSLOT)), p: DENSE.map((f, i) => (i ? dense(0, f) : PSLOT)) };
const levels = k => (k === 'c' ? LV.c : LV.p);
/** 不答题多少题后离场；有命的人只等 1 题，免得命被白白扣光 */
const IDLE = 5, IDLE_LIFE = 1;

const FRONT = 4.7;
export class Players {
  constructor(seed, crowd, debris, sparks, view, audio) { Object.assign(this, { crowd, debris, sparks, view, audio }); this.r = new Rng(seed ^ 0xabcdef); this.map = new Map(); this.list = []; this.occ = { c: new Map(), 0: new Map(), 1: new Map(), 2: new Map(), 3: new Map(), g0: new Map(), g1: new Map(), g2: new Map(), g3: new Map(), gc: new Map() }; this.t = 0; this.lv = { c: 0, 0: 0, 1: 0, 2: 0, 3: 0 }; this.bank = new Map(); this.game = 0; this.total = 0; }
  /** 随时可以直接上场；只有本局已经死过、退出又回来的人仍是小云朵（有命的除外） */
  join(uid, name, you = false) {
    let p = this.map.get(uid); if (p) return p; const r = this.r, old = this.bank.get(uid) || this.board?.look(uid), ghost = old?.died === this.game && !(old.shield > 0); this.bank.delete(uid);
    p = { id: uid, name, you, skin: r.pick(SKINS), color: r.pick(COLORS), choice: -1, at: -1, state: ghost ? 'ghost' : 'alive', gs: 0, wins: 0, crown: 0, rank: this.board?.rk.get(uid) || 0, big: 1, ph: r.f(0, 6), sp: r.f(8.5, 11.5), pos: new THREE.Vector3(r.f(-2.4, 2.4), 9, r.f(-6, 6)), path: [], ry: 0, spawn: 0, box: 0, fx: null, talk: 0, last: 0, act: 0, ...old, born: this.total };
    this.map.set(uid, p); this.list.push(p); this.seat(p, -1); const s = this.slot(p); p.pos.x = s[0]; p.pos.z = s[1]; return p;
  }
  /** 清理长时间没动作的人；命、形象和战绩存着，回来发一个字母就恢复 */
  sweep(total, busy) { for (const p of this.list.slice()) { const idle = total - p.act; if (p.pass > 0 || p.state === 'dead' || p.fx || busy.has(p.id) || idle < (p.shield > 0 ? IDLE_LIFE : IDLE)) continue; this.sparks.burst(p.pos.x, 1.2, p.pos.z, [0xffffff, 0xd9e6ff], 6, { speed: 3, s: 0.18 }); this.leave(p.id); } }
  /** 人数变化时换站位密度：变挤立刻换，变松留 20% 余量，避免来回抖 */
  pack() {
    for (const k in this.lv) { const m = this.occ[k], L = levels(k); let i = this.lv[k]; const n = m.size; while (i < L.length - 1 && n > L[i].length) i++; while (i > 0 && n < L[i - 1].length * 0.8) i--; this.lv[k] = i;
      for (const p of m.values()) { if (p.sl === i || p.fx || p.box) continue; const s = this.slot(p); if (p.path.length) p.path[p.path.length - 1] = s; else p.path = [s]; } }
  }
  /** 拥挤时普通小人缩小；自己、送过礼的人、戴皇冠的保持原大小 */
  crowdScale(p) { if (p.you || p.crown || p.solo || p.shield > 0 || p.lead || p.wands > 0 || p.goldLeft > 0 || p.sk === undefined) return 1; const f = p.state === 'ghost' ? Math.sqrt(36 / Math.max(36, this.occ[p.sk].size)) : DENSE[this.lv[p.sk]]; return Math.min(1, Math.max(0.46, f * 1.25)); }
  leave(uid) { const q = this.map.get(uid); if (q) this.bank.set(uid, { skin: q.skin, color: q.color, wins: q.wins, shield: q.shield || 0, died: q.state === 'alive' ? -1 : this.game, pass: q.pass || 0, goldLeft: q.goldLeft || 0 }); this.drop(uid); }
  drop(uid) { const p = this.map.get(uid); if (!p) return; this.free(p); this.map.delete(uid); this.list.splice(this.list.indexOf(p), 1); }
  key(p, at) { return p.state === 'ghost' ? (at < 0 ? 'gc' : 'g' + at) : at < 0 ? 'c' : at; }
  free(p) { if (p.sk !== undefined) { const m = this.occ[p.sk]; if (m.get(p.si) === p) m.delete(p.si); } }
  seat(p, at) { this.free(p); p.at = at; const k = this.key(p, at), m = this.occ[k]; let i = 0; while (m.has(i)) i++; m.set(i, p); p.sk = k; p.si = i; }
  slot(p) {
    p.sl = this.lv[p.sk]; const at = p.at, g = p.state === 'ghost', S = g ? GSLOT : levels(p.sk)[this.lv[p.sk]], i = p.si, ring = g ? Math.floor(i / 30) : 0, q = S[g ? (i * 11) % S.length : i % S.length], o = i >= S.length ? 0.55 : 0, c = at < 0 ? { x: 0, z: 0 } : platPos(at);
    if (g && at < 0) return [Math.sin(i * 2.4) * (2.4 + (i % 3) * 0.7 + ring * 0.5), Math.cos(i * 1.7) * (8.2 + (ring % 3) * 0.7)]; if (g) { const a = ring * 0.11, k = 1 + (ring % 4) * 0.11; return [c.x + q[0] * k * Math.cos(a) - q[1] * Math.sin(a) * 0.5, c.z + q[1] * k + Math.sin(a * 3) * 0.4]; } if (at >= 0 && p.wands > 0) return [c.x + q[0] * 0.8 + o, c.z + Math.max(q[1], FRONT)]; /* 送过仙女棒的站平台前沿，别被人堆和答案牌挡住 */ return [c.x + q[0] + o, c.z + q[1] + o * 0.8];
  }
  /** 发了弹幕（不限字母）：放大、名牌点亮、脚下光圈 3 秒，方便找到自己 */
  call(uid) { const p = this.map.get(uid); if (!p) return; p.callT = this.t + 2; p.bump = Math.max(p.bump || 0, 0.8); }
  /** 观众发来台号 */
  choose(p, i, boxMode) {
    if (this.sealed.has(i)) { p.bump = 1; return; } p.choice = i; p.last = this.t; p.pop = 1; if (p.state === 'dead') return;
    if (boxMode && p.state === 'alive') { if (!p.box) p.box = 0.001; return; }
    this.go(p, i);
  }
  go(p, i) {
    if (p.at === i) return; const from = p.at; this.seat(p, i); const s = this.slot(p); p.path = [];
    if (p.state !== 'ghost') {
      const bz = a => platPos(a).z * 0.95 + ((p.si % 5) - 2) * 0.42, sx = a => (a % 2 ? 1 : -1); if (from >= 0) p.path.push([sx(from) * 6.6, bz(from)], [sx(from) * 3.0, bz(from)]); if (i >= 0) p.path.push([sx(i) * 3.0, bz(i)], [sx(i) * 6.6, bz(i)]);
    } p.path.push(s);
  }
  /** 礼物复活小云朵时保留他这题已选的答案 */
  reviveKeep(p, boxMode, delay = 0) { const c = p.choice; this.reviveCenter(p, delay); if (boxMode !== null && c >= 0) this.choose(p, c, boxMode); }
  /** 当前应有体型：王冠、仙女棒第一根 1.27 倍、之后每根 +0.07（最多 1.9 倍，本局有效），黄金巨人保底 */
  sizeOf(p) { return (p.starT > this.t ? 1 : this.crowdScale(p)) * (p.callT > this.t ? 1.2 : 1) * Math.max(p.starT > this.t ? 2.5 : 0, p.solo ? 2 : Math.min(2.1, [1, 1.4, 1.3, 1.2][p.crown || 0] * (p.wands > 0 ? 1.2 + 0.07 * Math.min(10, p.wands) : 1)), p.goldLeft > 0 ? 2.7 : 1); }
  /** 收到强化礼物时走到安全岛最前排，别埋在人堆里 */
  toFront(p) { if (p.state === 'alive' && p.at < 0 && !p.box) { p.path = [[this.r.f(-1.6, 1.6), 8.6]]; } }
  /** 巨人落地：把旁边的人震得跳起来 */
  quake(p, r) { for (const q of this.list) if (q !== p && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < r) q.bump = Math.max(q.bump || 0, 1.1); }
  /** 礼物复活：回到中央安全岛，重新做选择 */
  reviveCenter(p, delay = 0) {
    if (p.state === 'alive') return; const x = p.pos.x, z = p.pos.z; this.free(p); p.sk = undefined; p.state = 'alive'; p.gs = 0; p.choice = -1; p.box = 0; this.seat(p, -1); const s = this.slot(p); p.pos.set(s[0], 0, s[1]); p.path = []; p.spawn = 9; p.fx = { k: 'revive', t: -delay };
    for (const b of skinBricks(p.skin, p.color)) this.debris.emit(lerp(s[0], x, 0.5) + b.x * 4, b.y + 1.5, lerp(s[1], z, 0.5) + b.z * 4, b.c, { s: 0.24, life: 0.45, g: 0, spin: 14, delay, v: [(s[0] - x) - b.x * 5, 0, (s[1] - z) - b.z * 5] });
  }
  lockBoxes() { for (const p of this.list) if (p.box && p.state === 'alive') { if (p.choice < 0) { p.box = 0; continue; } this.seat(p, p.choice); const s = this.slot(p); p.path = []; p.fx = { k: 'fly', t: -this.r.f(0, 0.25), a: p.pos.clone(), b: new THREE.Vector3(s[0], 0, s[1]) }; } }
  counts() { const c = [0, 0, 0, 0]; let alive = 0, ghost = 0; for (const p of this.list) { if (p.state === 'alive') { alive++; if (p.at >= 0) c[p.at]++; } else ghost++; } return { c, alive, ghost }; }
  /** 自动答对（神秘空投）：平台被处刑的瞬间接走，飞到正确平台（不消耗命） */
  lift(p, delay = 0) { p.savedQ = this.total; const x = p.pos.x, z = p.pos.z; this.seat(p, this.safe); p.choice = this.safe; p.box = 0; p.path = []; p.fx = { k: 'lift', t: -delay, x, z, s: this.slot(p) }; }
  /** 最后一座错台倒下时，把还没到位的人（没选台的、小云朵）也送过去；小云朵算答对一题 */
  liftRest() { for (const p of this.list) { if (!(p.pass > 0) || p.at === this.safe && p.choice === this.safe) continue; if (p.state === 'alive') this.lift(p, this.r.f(0, 0.2)); else if (p.state === 'ghost') { p.savedQ = this.total; p.choice = this.safe; this.seat(p, this.safe); } } }
  /** 平台处刑：gim 决定死法 */
  kill(i, gim, delay) {
    let n = 0, slap = 0; for (const p of this.list) { if (p.state !== 'alive' || p.at !== i) continue;
      if (p.pass > 0) { this.lift(p, delay); continue; }
      if (p.shield > 0) { p.shield--; p.savedQ = this.total; const x = p.pos.x, z = p.pos.z; this.seat(p, this.safe); const s = this.slot(p); p.choice = this.safe; p.path = []; p.fx = { k: 'warp', t: -delay, x, z, s }; continue; }
      n++; this.free(p); p.sk = undefined; p.state = 'dead'; p.path = []; p.gs = 0; p.streak = 0; const c = platPos(i); p.fx = { k: gim, t: -delay - (gim === 'collapse' ? Math.hypot(p.pos.x - c.x, p.pos.z - c.z) * 0.045 : 0), plat: i, x0: p.pos.x, z0: p.pos.z, r: this.r.f(-1, 1), r2: this.r.f(-1, 1), slap: gim === 'spring' && (p.you || p.crown || slap < 7) ? slap++ : -1 }; p.solo = p.lead = false; if (p.crown) { p.crown = false; this.debris.burst(p.pos.x, 2.5, p.pos.z, 0xffc933, 26, { speed: 7, s: 0.24, floor: 0, life: 2 }); } }
    return n;
  }
  update(t, dt, boxMode) {
    this.t = t; this.pack(); this.boxK = boxMode ? Math.max(0.36, Math.min(1, Math.sqrt(70 / Math.max(1, this.occ.c.size)))) : 1; const C = this.crowd, st = step(t, 14); C.begin(this.list.length <= 250);
    for (const p of this.list) {
      p.crown = p.rank > 0 && p.rank <= 3 ? p.rank : 0; if (p.crown === 1 && p.state === 'alive' && !p.box && Math.random() < dt * 5) this.sparks.emit(p.pos.x + this.r.f(-0.5, 0.5) * (p.bs || 1), 2.4 * (p.bs || 1), p.pos.z + 0.4, 0xffe28a, { s: 0.13, life: 0.6, g: -1, v: [0, 0.8, 0] }); if (p.hot && p.state === 'alive' && !p.box && Math.random() < dt * 16) this.sparks.emit(p.pos.x + this.r.f(-0.5, 0.5) * (p.size || 1), 0.2, p.pos.z + 0.3, HOT[Math.floor(Math.random() * 3)], { s: 0.24, life: 0.5, g: 5, v: [0, 1.6, 0] });
      p.spawn += dt; p.pop = Math.max(0, (p.pop || 0) - dt * 3); const e = { skin: p.skin, color: p.color, x: p.pos.x, y: 0, z: p.pos.z, ry: p.ry, rx: -0.26, s: 0, al: 0, ar: 0, leg: 0 }, B = (p.bs = p.size = p.grow == null ? damp(p.size ?? 1, this.sizeOf(p), 7, dt) : p.size); e.s = 1.06 * B; if (p.goldLeft > 0) e.flash = -0.92; p.bump = Math.max(0, (p.bump || 0) - dt * 2.4); if (p.sparkle > t && Math.random() < dt * 14) this.sparks.emit(p.pos.x + this.r.f(-0.6, 0.6), 1.2 * B + this.r.f(0, 1), p.pos.z + 0.4, this.r.pick([0xffe28a, 0xffffff, 0xff8fbc]), { s: 0.15, life: 0.7, g: -3, v: [0, 1.6, 0] }); if (p.goldLeft > 0 && Math.random() < dt * 9) this.sparks.emit(p.pos.x + this.r.f(-1, 1), this.r.f(0.5, 4), p.pos.z + 0.8, 0xffe28a, { s: 0.16, life: 0.6, g: 1 });
      if (p.state === 'ghost') { this.ghost(p, t, dt); continue; } if (p.fx && this.runFx(p, e, t, dt)) continue;
      // 行走
      let moving = false; if (p.path.length) { let d = p.sp * dt * (p.box && boxMode ? 0.4 : 1); while (d > 0 && p.path.length) { const [x, z] = p.path[0], dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz); if (l <= d) { p.pos.x = x; p.pos.z = z; p.path.shift(); d -= l; } else { p.pos.x += dx / l * d; p.pos.z += dz / l * d; p.want = Math.atan2(dx, dz); d = 0; } } moving = true; } else if (p.box && boxMode) { const a = t * 0.7 + p.ph * 3; const w = this.boxK; p.path.push([Math.sin(a * 1.7) * 2.3 + Math.sin(p.ph * 7) * (1 - w) * 0.9, Math.cos(a * (1 + 0.3 * Math.sin(p.ph * 5) * (1 - w)) + p.ph * 11 * (1 - w)) * 6.4]); }
      if (!moving) p.want = 0; let dr = ((p.want || 0) - p.ry + Math.PI * 3) % TAU - Math.PI; p.ry += dr * Math.min(1, dt * 14); e.x = p.pos.x; e.z = p.pos.z; e.ry = p.ry;
      const f = st * 2.6 + p.ph; if (moving) { const h = Math.abs(Math.sin(f * 4.2)); e.y = h * 0.55; if (B > 2.2) { if (h < 0.3 && p.ph0 > 0.3) this.quake(p, 1.6 * B); p.ph0 = h; } e.leg = Math.sin(f * 8.4) * 1.1; e.al = -Math.sin(f * 8.4) * 1.2; e.ar = Math.sin(f * 8.4) * 1.2; const q = 1 + (h - 0.5) * 0.24; e.sy = q; e.sx = 1 / Math.sqrt(q); }
      else { const h = Math.max(0, Math.sin(f * 1.7)); e.y = p.happy ? Math.abs(Math.sin(f * 3)) * 0.8 : h * 0.14; e.head = Math.sin(f * 0.7) * 0.4; e.al = e.ar = p.happy ? 2.6 + Math.sin(f * 7) * 0.3 : p.scared ? 1.9 : 0.12 + h * 0.2; if (p.scared) { e.x += Math.sin(t * 60 + p.ph) * 0.05; e.sy = 0.93; } }
      if (this.dance && !moving) { const bt = st * 2.13 + (p.pos.x > 0 ? 0.5 : 0), k = bt % 1, sd = Math.floor(bt) & 1 ? 1 : -1; e.y = Math.sin(k * Math.PI) * 0.9; e.al = sd > 0 ? 2.8 : 0.5; e.ar = sd > 0 ? 0.5 : 2.8; e.leg = sd * 0.7; e.head = sd * 0.6; e.ry = Math.floor(bt) % 4 === 3 ? k * TAU : sd * 0.25; }
      if (this.scatter && !moving) { e.al = e.ar = 2.7; const q = Math.hypot(e.x, e.z) || 1; e.x += Math.sin(t * 50 + p.ph) * 0.05; if (q < 3.4) { p.pos.x += p.pos.x / q * dt * 1.5; p.pos.z += p.pos.z / q * dt * 3; } }
      if (p.bump > 0) e.y += Math.abs(Math.sin(p.bump * Math.PI)) * 1.3 * Math.min(1, p.bump + 0.3); if (p.loveT > t && Math.random() < dt * 2) this.sparks.emit(e.x, 2.2 * B, e.z, 0xff6fae, { s: 0.24, life: 0.8, g: 2, v: [0, 1.5, 0] });
      if (p.spawn < 0.55) e.y += 11 * (1 - outBounce(p.spawn / 0.55)); if (p.pop) { e.sy = (e.sy || 1) * (1 + p.pop * 0.25); }
      p.box = p.box ? Math.min(1, p.box + dt * 5) : 0; p.hy = e.y; if (p.you && p.callT > t) C.halo.push({ color: 'yellow', x: e.x, y: 0.06, z: e.z, ry: t * 2, s: 1.1 * Math.max(0.8, B) * Math.min(1, (p.callT - t) * 4) });
      if (p.box) { const k = outBack(p.box); C.box.push({ ...e, s: e.s * k * 1.08 * (p.you || p.shield > 0 || p.lead ? 1 : this.boxK), rz: Math.sin(f * 6) * 0.08 }); } else C.add({ ...e, crown: p.crown }); this.badges(p, e, t);
    } C.end();
  }
  /** 头顶标记：一条命一个天使光圈（最多叠 5 个，准确数字在名牌上），空投的自动答对是绿色对勾 */
  badges(p, e, t) {
    p.bh = 0; const n = Math.min(5, p.shield || 0), pass = p.pass > 0 && t > (p.passT || 0); if (!n && !pass) return;
    const top = CROWN_Y[p.skin] * e.s * (e.sy || 1) + (p.crown && !p.box ? [0, 1.1, 0.8, 0.5][p.crown] * e.s : 0) + 0.3 * e.s, tz = Math.sin(e.rx || 0), at = h => ({ color: 'yellow', x: e.x, y: e.y + h, z: e.z + tz * h });
    p.bh = n * 0.6 * e.s + (pass ? 1.3 * Math.min(1.5, e.s) : 0) + 0.4;
    if (n && t > (p.shieldT || 0)) { const k = outBack(clamp((t - (p.shieldT || 0)) / 0.4)); for (let i = 0; i < n; i++) this.crowd.halo.push({ ...at(top + i * 0.6 * e.s + Math.sin(t * 3 + p.ph) * 0.05), rx: -0.12, ry: t * 1.5 + i, s: e.s * k }); this.bubble(p, e, t); }
    if (pass) this.crowd.tick.push({ ...at(top + n * 0.6 * e.s + 0.1 + Math.abs(Math.sin(t * 3 + p.ph)) * 0.15), ry: Math.sin(t * 2) * 0.5, s: Math.min(1.5, e.s) * outBack(clamp((t - (p.passT || 0)) / 0.35)) });
  }
  bubble(p, e, t) { const u = t - (p.shieldT || 0); if (u > 1.4) return; const k = (1 - seg(u, 1.15, 1.4)) * outBack(clamp(u / 0.35)) * (1 + Math.sin(t * 5 + p.ph) * 0.03); this.crowd.shield.push({ color: 'cyan', x: e.x, y: e.y, z: e.z, s: e.s * k, ry: t * 1.5, flash: Math.max(0, 0.8 - u * 2) }); }
  runFx(p, e, t, dt) {
    const F = p.fx, c = F.plat !== undefined ? platPos(F.plat) : null; F.t += dt; const u = F.t, st = step(t, 15);
    if (F.k === 'fly') { const k = clamp(u / 0.75); p.pos.lerpVectors(F.a, F.b, k); e.x = p.pos.x; e.z = p.pos.z; e.y = arc(k) * 7; p.pos.y = 0; if (u >= 0.75) { p.fx = null; p.box = 0; p.boxed = false; this.debris.burst(p.pos.x, 0.8, p.pos.z, [0xc58a52, 0xb0763f, 0xe6cf9f], 9, { speed: 5, s: 0.32, floor: 0, life: 1.2, flat: 1 }); this.audio.play('pop'); return false; } this.crowd.box.push({ ...e, rx: k * TAU, y: e.y + 0.4 }); return true; }
    if (F.k === 'warp') {
      // 电池护盾：闪电抽成一条光，再在正确平台上落地
      const [x, z] = F.s; if (u < 0) { e.x = F.x + Math.sin(t * 60) * 0.07; e.z = F.z; this.crowd.add({ ...e, al: 2.8, ar: 2.8, crown: p.crown }); this.badges({ ...p, shield: p.shield + 1 }, e, t); return true; }
      if (!F.a) { F.a = 1; this.bolt?.(F.x, F.z); this.audio.play('zap'); this.view.shake = Math.max(this.view.shake, 0.4); } const k = u < 0.18 ? u / 0.18 : 1 - clamp((u - 0.3) / 0.25); if (u >= 0.18 && !F.b) { F.b = 1; p.pos.set(x, 0, z); this.bolt?.(x, z); } if (u > 0.18 && u < 0.3) return true;
      e.x = u < 0.18 ? F.x : x; e.z = u < 0.18 ? F.z : z; e.sx = 1 - 0.85 * k; e.sy = 1 + 5 * k; e.flash = k; if (u > 0.55) { p.fx = null; p.bump = 1.2; } this.crowd.add(e); return true;
    }
    if (F.k === 'lift') {
      // 星光托着飞一道高弧线，落在正确平台
      const [x, z] = F.s; if (u < 0) { e.x = F.x + Math.sin(t * 60) * 0.05; e.z = F.z; this.crowd.add({ ...e, al: 2.6, ar: 2.6, crown: p.crown }); this.badges(p, e, t); return true; }
      if (!F.a) { F.a = 1; this.audio.play('jump'); } const k = clamp(u / 0.85), q = k * k * (3 - 2 * k); e.x = lerp(F.x, x, q); e.z = lerp(F.z, z, q); e.y = arc(k) * 6.5; e.rz = (x > F.x ? -1 : 1) * arc(k) * 0.7; p.pos.set(e.x, 0, e.z);
      for (let i = 0; i < 2; i++) this.sparks.emit(e.x + this.r.f(-0.4, 0.4), e.y + 0.6, e.z, this.r.pick([0x5fe08a, 0xffe28a, 0xffffff]), { s: 0.22, life: 0.6, g: -2, v: [0, -1, 0] });
      if (k >= 1) { p.fx = null; p.bump = 1.2; this.quake(p, 2); this.sparks.burst(x, 0.6, z, [0x5fe08a, 0xffe28a], 12, { speed: 6, s: 0.2 }); } this.crowd.add({ ...e, al: 2.9, ar: 2.9, leg: Math.sin(u * 20) * 0.5, crown: p.crown }); this.badges(p, e, t); return true;
    }
    if (F.k === 'revive') { if (u < 0) return true; const k = clamp(u / 0.9); e.y = 5 * (1 - outBounce(clamp((u - 0.35) / 0.55))); e.s *= outBack(clamp(k * 1.6)); e.ry = (1 - k) * 12; e.flash = p.goldLeft > 0 ? -0.9 : 0.8 * (1 - k); if (k >= 1) { p.fx = null; } this.crowd.add({ ...e, al: 2.6, ar: 2.6 }); return true; }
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
  ghost(p, t, dt) { p.bump = Math.max(0, (p.bump || 0) - dt * 2.4); if (p.sparkle > t && Math.random() < dt * 12) this.sparks.emit(p.pos.x + this.r.f(-0.6, 0.6), (p.gy || 2) + 0.8, p.pos.z, 0xffe28a, { s: 0.15, life: 0.6, g: -3 });
    const s = this.slot(p); p.gt = (p.gt || 0) + dt; p.pos.x = damp(p.pos.x, s[0], 3.2, dt); p.pos.z = damp(p.pos.z, s[1], 3.2, dt); p.gy = damp(p.gy ?? 3, 2.4 + (p.si % 5) * 0.4, 2.6, dt); const b = step(t, 16), j = p.happy || this.dance ? Math.abs(Math.sin(b * 6.7 + p.ph)) * 0.9 : p.bump; p.hy = p.gy - 0.6;
    const e = { color: p.color, x: p.pos.x + Math.sin(t * 1.2 + p.ph) * 0.2, y: p.gy + Math.sin(t * 2.2 + p.ph) * 0.22 + j - 0.6, z: p.pos.z, s: 0.7 * Math.min(1.8, p.size = this.sizeOf(p)) * outBack(clamp(p.gt / 0.4)) * (1 + p.pop * 0.3), ry: Math.sin(t * 0.8 + p.ph) * 0.5, rx: -0.3, flash: p.gs > 0 ? 0.35 + 0.3 * Math.sin(t * 8) : 0 };
    this.crowd.ghost.push(e); if (p.crown) this.crowd.addCrown({ ...e, flash: 0, crown: p.crown });
    if (p.gs > 0 && Math.random() < dt * 5) this.sparks.emit(p.pos.x, p.gy + 0.3, p.pos.z, 0xffe28a, { s: 0.12, life: 0.7, g: -2, v: [0, 1.5, 0] });
  }
  revive(p) { this.free(p); p.sk = undefined; p.state = 'alive'; p.gs = 0; p.revived = true; this.seat(p, p.choice); const s = this.slot(p); p.pos.set(s[0], 0, s[1]); p.fx = { k: 'revive', t: 0 }; p.spawn = 9; for (const b of skinBricks(p.skin, p.color)) this.debris.emit(s[0] + b.x * 7, b.y + 1 + Math.abs(b.x) * 3, s[1] + b.z * 7, b.c, { s: 0.24, life: 0.42, g: 0, spin: 14, v: [-b.x * 15, -Math.abs(b.x) * 6, -b.z * 15] }); this.sparks.burst(s[0], 1.5, s[1], [0xffe28a, 0xffc933], 18, { speed: 5, s: 0.2, g: -4 }); }
  reset() { for (const p of this.list) { if (p.state !== 'alive') { this.free(p); p.sk = undefined; p.state = 'alive'; p.fx = null; p.spawn = -this.r.f(0, 0.5); this.seat(p, -1); const s = this.slot(p); p.pos.set(s[0], 0, s[1]); p.path = []; p.ry = 0; } p.choice = -1; p.gs = 0; p.happy = p.scared = false; } }
}
const TMP = new THREE.Vector3(), QT = new THREE.Quaternion(), QZ = new THREE.Quaternion(), AX = new THREE.Vector3(0, 0, 1);
void CROWN_Y; void TEAM; void PLAT; void outQ; void seg;
