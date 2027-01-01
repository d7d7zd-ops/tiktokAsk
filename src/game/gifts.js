import * as THREE from 'three';
import { Vox } from '../vox/model.js';
import { mesh, vmesh } from '../vox/assets.js';
import { MAT, makeVox } from '../vox/material.js';
import { TEAM, C, TINT, COLORS } from '../vox/palette.js';
import { platPos } from '../world/arena.js';
import { tier } from './flags.js';
import { fx } from '../core/rng.js';
import { clamp, lerp, seg, arc, inQ, outQ, outC, outBack, outBounce, step, TAU } from '../core/ease.js';

/** 五种礼物，一个礼物只做一件事。fx 是礼物栏里的效果小图；big 会排队，在两关之间插播，不打断答题 */
export const GIFTS = {
  wand: { name: '仙女棒', cost: 1, icon: 'gwand', color: 'pink', fx: 'fxlead', zh: '当队长\n变大', en: 'LEAD+GROW', tip: '每根让我变大一点；我的头像大旗插上我选的平台，这题谁送得多旗归谁' },
  mirror: { name: '魔法镜', cost: 19, icon: 'gmirror', color: 'purple', fx: 'fxcut', zh: '去错项', en: 'CUT WRONG', tip: '去掉一个错误答案' },
  battery: { name: '能量电池', cost: 99, icon: 'gbattery', color: 'cyan', fx: 'fxlife', zh: '加条命', en: '+1 LIFE', tip: '我多一条命，答错也不断连对，可累积' },
  heart: { name: '爱的爆炸', cost: 199, icon: 'gheart', color: 'pink', fx: 'fxback', zh: '全复活\n命+3', en: 'REVIVE ALL', tip: '我多三条命，全场小云朵复活' },
  airdrop: { name: '神秘空投', cost: 520, icon: 'gcrate', color: 'orange', fx: 'fxgold', zh: '必答对\n下5题', en: 'AUTO RIGHT', big: true, tip: '我变黄金巨人，自动答对 5 题，全场蹦迪' },
};
/** 仙女棒：一题里每送满这么多根放一次烟花 */
const FULL = 10;
const BY_NAME = Object.fromEntries(Object.entries(GIFTS).map(([k, g]) => [g.name, k]));
export const resolveGift = e => (Object.hasOwn(GIFTS, e.gift || '') ? e.gift : Object.hasOwn(BY_NAME, e.giftName || '') ? BY_NAME[e.giftName] : null);

const _p = new THREE.Vector3();
export class Gifts {
  constructor(G) { this.G = G; this.anims = []; this.wait = []; this.queue = []; this.combo = new Map(); this.mirrors = 0; }
  // ———————— 收礼 ————————
  receive(e) {
    const id = resolveGift(e); if (!id) return; const { players, dir, hud, audio } = this.G, n = clamp(e.repeatCount | 0 || 1, 1, 999);
    const p = players.map.get(e.uniqueId) || players.join(e.uniqueId, e.nickname, e.you); p.tagT = players.t + 5;
    const key = p.id + id, c = this.combo.get(key), k = c && players.t - c.t < 6 ? c.n + n : n; this.combo.set(key, { n: k, t: players.t });
    hud.gift(p.name, id, k, p.id); if (id === 'wand') this.G.cutin?.head(p, n >= FULL); else this.G.cutin?.push(p.id, p.name, id, k, n); audio.play('gift', { wand: 0, mirror: 2, battery: 3 }[id] ?? 4);
    if (GIFTS[id].big) { const q = this.queue.find(x => x.uid === p.id); if (q) q.n += n; else this.queue.push({ id, uid: p.id, name: p.name, skin: p.skin, color: p.color, n }); this.wait.push({ id: 'gold', uid: p.id, n, at: this.G.t, k }); }
    else if (id === 'wand') this.wand(p, k, n);
    else for (let i = 0; i < n; i++) this.wait.push({ id, uid: p.id, at: this.G.t, k });
  }
  /** 能马上生效的都马上生效；处刑与揭秘期间只给还活着的人加命，其余等这题演完 */
  ready(id, p) {
    const { dir, arena } = this.G, ph = dir.phase, left = dir.chooseDur + (dir.hang || 0) - dir.pt; if (ph === 'boot') return false; if (ph === 'judge' || ph === 'reveal') return id === 'battery' && p?.state === 'alive' && !p.fx;
    if (id === 'mirror') return ph === 'choose' && dir.pt > 0.7 && !this.mirroring && this.mirrors < 2 && left - (dir.hang || 0) > 2.4 && arena.plats.every(p => p.alive);
    if (id === 'heart') return !this.hearting && (ph === 'rule' || ph === 'show' || ph === 'intro' || ph === 'lobby' || (ph === 'choose' && left > 4)); return true;
  }
  /** 排队的空投合成一场：第一位登台，其他人同时生效，谁都不用多等一题 */
  take(count) { if (count >= 1 || !this.queue.length) return null; const all = this.queue; this.queue = []; return { ...all[0], all }; }
  onRound() { this.mirrors = 0; }
  anim(dur, fn, objs = [], end) { const root = this.G.view.scene; objs.forEach(o => root.add(o)); this.anims.push({ t: 0, dur, fn, end: () => { objs.forEach(o => root.remove(o)); end?.(); } }); }
  update(dt) {
    const A = this.anims; this.anims = []; for (const a of A) { a.t += dt; a.fn(Math.min(a.t, a.dur), dt); if (a.t >= a.dur) a.end(); else this.anims.push(a); }
    if (this.wait.length) { const done = new Set(); this.wait = this.wait.filter(w => { const p = this.G.players.map.get(w.uid); if (done.has(w.id + w.uid) || !this.ready(w.id, p)) return true; done.add(w.id + w.uid); if (p && p.state !== 'dead') { this[w.id](p, w); if (this.G.t - w.at > 2) this.G.hud.gift(p.name, w.id === 'gold' ? 'airdrop' : w.id, w.k, p.id); } return !p ? false : p.state === 'dead'; }); }
  }
  /** 还没兑现的礼物，画面上要看得到 */
  pending() { return [...this.queue, ...this.wait.filter(w => w.id !== 'battery' && w.id !== 'gold')]; }
  at(p) { return _p.set(p.pos.x, p.state === 'ghost' ? p.gy || 2 : 0, p.pos.z); }
  icon(id, s, mat = MAT.holo) { const g = GIFTS[id], m = mesh(`item:${g.icon}:${g.color}`, s, { fit: 'max', mat }); m.rotation.x = -0.35; return m; }
  boltAt(x, z, c = [0x8ff4ff, 0xffffff]) { const { sparks } = this.G; let X = x, Z = z; for (let y = 0; y < 26; y++) { X = x + (X - x) * 0.7 + fx.f(-0.6, 0.6); sparks.emit(X, y * 0.62 + 0.2, Z, c[y % 2], { s: 0.42, life: 0.34, g: 0, spin: 2 }); } sparks.burst(x, 0.6, z, c, 16, { speed: 9, s: 0.24 }); }
  // ———————— 1 钻 仙女棒 ————————
  /** 抢队长旗；每满 10 根放一次全场烟花 */
  wand(p, k, n) {
    const { dir, players, sparks, audio, hud } = this.G, open = ['rule', 'show', 'choose', 'replay'].includes(dir.phase), w = dir.flags.give(p.id, n, open), cols = [0xffe28a, 0xffffff, TINT[p.color][2], 0xff8fbc]; p.sparkle = Math.max(p.sparkle || 0, players.t) + 5; p.bump = 1; p.flags = dir.flags.stock(p.id); audio.play('wand', k); if ((((w - n) / FULL) | 0) < ((w / FULL) | 0)) this.fireworks();
    // 每次送都有一颗星飞向旗子（没旗就飞向自己），升级时再加一次爆闪
    if (open) dir.lead(); hud.star(p, n, dir); this.grow(p, n); if (tier(w) > tier(w - n) && w > 1) { audio.play('count', tier(w) * 3); const at = this.at(p); sparks.burst(at.x, at.y + 2, at.z, cols, 24, { speed: 10, s: 0.26 }); }
    this.anim(1.1, (t, dt) => { const o = this.at(p), a = t * 9; if (Math.random() < dt * 40) sparks.emit(o.x + Math.cos(a) * 1.1, o.y + 1.6 + Math.sin(t * 6) * 0.6, o.z + Math.sin(a) * 0.8 + 0.4, fx.pick(cols), { s: 0.17, life: 0.6, g: -5, v: [fx.f(-2, 2), fx.f(0, 3), fx.f(-2, 2)] }); });
  }
  /** 每根当场变大一截，像素式闪跳；满 10 根落地震一下 */
  grow(p, n) {
    const { players, audio, view } = this.G, w0 = p.wands || 0; p.wands = w0 + n; if (p.state === 'dead' || w0 >= 10) return; const from = p.size || 1, full = p.wands >= 10; audio.play('grow'); if (w0 === 0 || full) players.toFront(p); if (w0 === 0 && p.state === 'alive' && p.at >= 0 && !p.box && !p.fx) p.path = [players.slot(p)];
    this.anim(full ? 0.8 : 0.45, t => { p.grow = Math.floor(t * 13) % 2; p.size = p.grow ? players.sizeOf(p) * 1.12 : from; }, [], () => { p.grow = null; if (full) { view.shake = Math.max(view.shake, 0.4); audio.play('stomp'); this.ring(p.pos.x, p.pos.z, 0xff8fbc); players.quake(p, 4.5); } });
  }
  fireworks() {
    const { sparks, audio, players } = this.G; players.list.forEach(p => (p.bump = 1));
    for (let i = 0; i < 9; i++) { const x = fx.f(-15, 15), z = fx.f(-6, 9), c = TINT[fx.pick(COLORS)]; let shot = false; this.anim(i * 0.16 + 1.1, (t, dt) => { const u = t - i * 0.16; if (u <= 0) return; if (u < 0.6) { if (Math.random() < dt * 60) sparks.emit(x, u / 0.6 * 8, z, 0xffe28a, { s: 0.2, life: 0.3, g: 0 }); } else if (!shot) { shot = true; audio.play('firework'); for (let k = 0; k < 34; k++) { const a = k / 34 * TAU, r = k % 2 ? 8 : 5; sparks.emit(x, 8, z, c[k % 3], { s: 0.26, life: 1.1, g: -6, drag: 1.6, v: [Math.cos(a) * r, Math.sin(a) * r * 0.8 + 2, Math.sin(a) * r * 0.5] }); } } }); }
  }
  ring(x, z, c, r = 7, n = 34) { const { sparks } = this.G; for (let i = 0; i < n; i++) { const a = i / n * TAU; sparks.emit(x + Math.cos(a) * 0.8, 0.35, z + Math.sin(a) * 0.8, c, { s: 0.32, life: 0.5, g: 0, drag: 2.4, v: [Math.cos(a) * r * 2.6, 0.4, Math.sin(a) * r * 2.6] }); } }
  // ———————— 19 钻 魔法镜 ————————
  /** 每题最多碎两座冷门错误台（留下正确项和迷惑项），多出来的镜子留到下一题 */
  mirror() {
    const { dir, arena, players, sparks, debris, audio, view, hud } = this.G, q = dir.q, cold = [0, 1, 2, 3].filter(i => i !== q.correct && i !== q.trap && !arena.plats[i].sealed), i = fx.pick(cold), c = platPos(i); this.mirrors++; this.mirroring = true; audio.play('mirror');
    const m = this.icon('mirror', 5), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 3.4, 1, 12, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0xd9a8ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); beam.visible = false; let hit = false;
    const pos = new THREE.Vector3(0, 9, 3), to = new THREE.Vector3(c.x, 0.5, c.z), dn = new THREE.Vector3(0, -1, 0);
    this.anim(2.4, (t, dt) => {
      m.position.set(pos.x, lerp(20, pos.y, outBack(seg(t, 0, 0.45))) + 14 * inQ(seg(t, 1.9, 2.4)), pos.z); m.rotation.y = t < 0.9 ? (1 - outC(t / 0.9)) * 14 : Math.sin(t * 7) * 0.12; m.rotation.z = (c.x > 0 ? -1 : 1) * 0.35 * seg(t, 0.7, 0.95);
      if (t > 0.95 && t < 1.75) { beam.visible = true; beam.position.copy(m.position); const d = TMP.copy(to).sub(m.position); beam.scale.set(1, d.length(), 1); beam.quaternion.setFromUnitVectors(dn, d.normalize()); beam.material.opacity = 0.3 + 0.25 * Math.sin(t * 40); if (Math.random() < dt * 50) sparks.emit(c.x + fx.f(-4, 4), 0.6, c.z + fx.f(-3, 3), 0xe6c4ff, { s: 0.22, life: 0.5, g: 6, v: [0, 3, 0] }); } else beam.visible = false;
      if (t > 1.35 && !hit) {
        hit = true; if (dir.phase !== 'choose') return; audio.play('glass'); view.shake = 0.6; view.flash = 0.22; arena.seal(i); players.sealed.add(i);
        for (let k = 0; k < 60; k++) debris.emit(c.x + fx.f(-5, 5), 0.6, c.z + fx.f(-4, 4), fx.pick([0xe6c4ff, 0xffffff, 0xb98af0]), { s: fx.f(0.25, 0.6), flat: 1, life: 1.4, v: [fx.f(-5, 5), fx.f(5, 12), fx.f(-5, 5)] });
        const out = players.list.filter(p => p.choice === i); for (const p of out) { p.choice = -1; p.box = 0; if (p.state !== 'dead') { players.go(p, -1); p.bump = 1.6; } } dir.live.phase('sealed', { i, all: [...players.sealed], evicted: out.map(p => p.id), left: dir.chooseDur - dir.pt }); hud.flash(4 - players.sealed.size + '?', 'gold');
      }
    }, [m, beam], () => { this.mirroring = false; beam.geometry.dispose(); beam.material.dispose(); });
  }
  // ———————— 99 钻 能量电池 ————————
  battery(p) {
    const { players, sparks, audio, view } = this.G, m = this.icon('battery', 2.4); let on = false; const o0 = this.at(p).clone();
    this.anim(1.5, (t, dt) => {
      const o = this.at(p); if (t < 0.7) { const a = t * 12, r = 2.4 * (1 - t / 0.7) + 0.4; m.position.set(o.x + Math.cos(a) * r, o.y + 3.2 - t, o.z + Math.sin(a) * r); m.rotation.y = a; if (Math.random() < dt * 60) sparks.emit(m.position.x, m.position.y, m.position.z, 0x8ff4ff, { s: 0.16, life: 0.35, g: 0, v: [fx.f(-3, 3), fx.f(-3, 3), fx.f(-3, 3)] }); }
      if (t >= 0.7 && !on) { on = true; m.visible = false; if (p.state === 'dead') { this.wait.push({ id: 'battery', uid: p.id, at: this.G.t, k: 1 }); return; } if (p.state === 'ghost') this.back(p); else p.shield = (p.shield || 0) + 1; // 小云朵当场用掉这条命，活人存着
        p.shieldT = players.t; const q = this.at(p); this.boltAt(q.x, q.z); audio.play('zap'); view.shake = Math.max(view.shake, 0.5); view.flash = Math.max(view.flash, 0.12); this.ring(q.x, q.z, 0x6fe9ff, 5); players.quake(p, 3); }
    }, [m], () => { if (!['judge', 'reveal'].includes(this.G.dir.phase)) players.toFront(p); }); void o0;
  }
  // ———————— 199 钻 爱的爆炸 ————————
  heart(p) {
    const { players, sparks, audio, view, hud } = this.G; this.hearting = true; const h = mesh('item:heart:pink', 6, { fit: 'max', mat: MAT.holo }); h.rotation.x = -0.4; let boom = false, last = -1;
    const mini = Array.from({ length: 26 }, (_, i) => { const m = mesh(`item:heart:${i % 3 ? 'pink' : 'red'}`, 1, { fit: 'max', mat: MAT.holo }); m.visible = false; m.userData.a = i / 26 * TAU + fx.f(-0.1, 0.1); m.userData.r = fx.f(7, 19); m.userData.h = fx.f(3, 8); return m; });
    this.anim(3.9, t => {
      const beat = Math.floor(clamp((t - 0.7) / 0.38, -1, 3)); if (beat !== last && beat >= 0 && !boom) { last = beat; audio.play('heart'); this.ring(0, 0, 0xff8fbc, 4 + beat * 2); players.list.forEach(q => (q.bump = Math.max(q.bump || 0, 0.6))); }
      h.position.set(0, lerp(26, 6.5, outBounce(seg(t, 0, 0.7))), 0); h.scale.setScalar(6 * (1 + Math.max(0, beat) * 0.14 + 0.16 * Math.max(0, Math.sin((t - 0.7) / 0.38 * Math.PI))) * (t > 1.7 ? 1 + (t - 1.7) * 3 : 1)); h.rotation.y = Math.sin(t * 2) * 0.2;
      if (t > 1.95 && !boom) {
        boom = true; h.visible = false; audio.play('love'); view.flash = 0.4; view.shake = 0.9; for (let k = 0; k < 4; k++) sparks.burst(0, 6, 0, [0xff6fae, 0xffb9d6, 0xff4d6d, 0xffffff], 36, { speed: 20, s: 0.36, g: -9, drag: 1, life: 1.5 }); this.ring(0, 0, 0xff6fae, 13, 60);
        const gs = players.list.filter(q => q.state === 'ghost'); gs.forEach((q, i) => this.back(q, i / Math.max(1, gs.length) * 0.7)); if (gs.length) { audio.play('revive'); hud.heal(gs.length); } players.list.forEach(q => { q.bump = 1.8; q.loveT = players.t + 4; }); p.shield = (p.shield || 0) + 3; p.shieldT = players.t + 0.9; p.tagT = players.t + 6; if (!p.fx) players.toFront(p);
      }
      if (boom) { const u = t - 1.95; mini.forEach(m => { const { a, r, h } = m.userData, k = outQ(clamp(u / 1.5)); m.visible = u < 1.9; m.position.set(Math.cos(a) * r * k, 5 + arc(clamp(u / 1.6)) * h - u * 2, Math.sin(a) * r * 0.6 * k); m.scale.setScalar(1.5 * outBack(clamp(u / 0.2)) * (1 - seg(u, 1.5, 1.9)) + 0.001); m.rotation.set(-0.35, Math.sin(u * 5 + a) * 0.6, Math.sin(u * 4 + a) * 0.3); }); }
    }, [h, ...mini], () => { this.hearting = false; });
  }
  /** 礼物复活：抢答时保留他这题已选的答案 */
  back(p, delay = 0) { const { dir, players } = this.G; players.reviveKeep(p, dir.phase === 'choose' || dir.phase === 'replay' ? dir.boxMode : null, delay); }
  // ———————— 520 钻 神秘空投 ————————
  /** 必答对 5 题和黄金巨人当场生效，登台庆祝放在下一题之前 */
  gold(p, w) {
    const { players, audio, view, debris } = this.G; if (p.state === 'ghost') this.back(p); p.goldLeft = (p.goldLeft || 0) + 5 * w.n; p.pass = (p.pass || 0) + 5 * w.n; p.passT = players.t; p.bump = 2; p.tagT = players.t + 4; audio.play('jackpot'); view.shake = Math.max(view.shake, 0.5); this.ring(p.pos.x, p.pos.z, 0xffc933, 12, 50); this.boltAt(p.pos.x, p.pos.z, [0xffc933, 0xffffff]); debris.burst(p.pos.x, 2, p.pos.z, [0xffc933, 0xffe28a], 30, { speed: 9, s: 0.3, life: 1.4 });
  }
  /** 礼物条副标题：已经生效，还是要等 */
  status(id, uid, en) {
    const dir = this.G.dir, k = id === 'airdrop' ? 'gold' : id, q = this.wait.some(w => w.id === k && w.uid === uid); if (!q) return id === 'airdrop' && this.queue.some(x => x.uid === uid) ? [en ? 'ON NOW · SHOW SOON' : '已生效，稍后登台', 'ok'] : [en ? 'ACTIVE NOW' : '已生效', 'ok'];
    if (id === 'mirror' && ['rule', 'show'].includes(dir.phase)) return [en ? 'ON WHEN A-D OPENS' : '抢答时生效', 'need']; if (id === 'battery' || id === 'airdrop') return [en ? 'ON AFTER THIS ONE' : '本题结束就生效', 'need']; return [en ? 'ON NEXT QUESTION' : '下题生效', 'need'];
  }
  // ———————— 插播专场 ————————
  begin(e) {
    this.show = e; const { theatre: S, arena, audio, hud } = this.G; S.clear(); S.bubble(null); S.curtain(0); S.setStage('arcade'); arena.showHolo(false); hud.headline(e.name + (e.all.length > 1 ? ' +' + (e.all.length - 1) : ''), e.id); audio.bgm = 'none'; this.dropInit(e);
  }
  finish() { const { players, arena, view } = this.G; players.dance = false; players.scatter = 0; arena.party = false; view.push = 0; view.tkey.color.setHex(0xfff0d6); this.G.hud.headline(null); this.G.theatre.spotTo = 0; }
  /** 前半场空投砸箱子，箱子一炸开就拉幕蹦迪 */
  step(t, dt) { const end = t > OPEN + 8; this.drop(t, dt, end); if (t > OPEN + 0.6) this.party(t - OPEN - 0.6); else S0(this.G); return end; }

  partyInit(S, e) {
    S.vox('pdisc', () => new Vox().cyl(0, 0, 0, 7.4, 1, 0xffc53d).cyl(0, 1, 0, 6.6, 1, (x, y, z) => ((x + z) & 1 ? 0xff6fae : 0x9a58f0)), { s: 0.34 }, 0, 0, 0.4);
    this.ball = S.vox('disco', () => new Vox().ball(0, 0, 0, 5.4, 5.4, 5.4, (x, y, z) => [0xffffff, 0xcfe2ff, 0xffd6f0, 0xb9f5ff][(x * 3 + y * 5 + z * 7) & 3]).box(0, 5, 0, 1, 12, 1, 0x4b4f66), { s: 0.24, anchor: [0.5, 0.5, 0.5] }, 0, 12, -1.4, MAT.metal);
    this.spk = [-6, 6].map(x => S.vox('speaker', () => { const v = new Vox(); v.box(-4, 0, -3, 8, 14, 6, (a, b) => (b === 0 || b === 13 || a === -4 || a === 3 ? 0x4b4f6b : 0x2a2140)); for (const [y, r] of [[4, 2.6], [10, 1.8]]) for (let a = -3; a < 3; a++) for (let b = -3; b <= 3; b++) { const d = Math.hypot(a + 0.5, b); if (d <= r) v.set(a, y + b, 3, d < r - 1.1 ? 0xffc53d : 0x9aa1c0); } return v; }, { s: 0.32, anchor: [0, 0, 0] }, x, 0, 0));
    this.mic = S.add(mesh('item:gmic:purple', 1.7, { fit: 'max' }), 1, 3, 1.5); for (let i = 0; i < 9; i++) S.on(0.6 + i * 0.8, () => { for (let k = 0; k < 16; k++) S.sparks.emit(fx.f(-7, 7), 9, fx.f(0, 4), fx.pick([...TEAM, 0xffffff, 0xff8fbc]), { s: 0.2, flat: 1, life: 2.6, g: -4, drag: 1.2, v: [fx.f(-2, 2), 0, 0], spin: 8 }); });
    this.ball.visible = this.mic.visible = false;
    const pool = this.G.players.list.filter(p => p.id !== e.uid && p.state === 'alive'); this.dancers = fx.shuffle(pool).slice(0, 2);
  }
  party(t) {
    const { theatre: S, view, sparks } = this.G, B = t * 2.13, b = Math.floor(B), k = B - b, e = this.show, hue = (b * 0.17) % 1, st = step(t, 15); S.fire(S.cues, t);
    view.tkey.color.setHSL(hue, 0.75, 0.68); this.ball.position.y = lerp(12, 6.4, outBounce(seg(t, 0.2, 1.2))); this.ball.visible = this.ball.position.y < 9; this.ball.rotation.y = t * 2.4; const pu = 1 + 0.1 * Math.exp(-k * 5); this.spk.forEach(m => m.scale.set(pu, 1 + 0.06 * Math.exp(-k * 5), pu)); S.spot([-3, 0, 3, 0][b & 3], 1.5, 0.4);
    const hop = Math.abs(Math.sin(st * 2.13 * Math.PI)), side = b & 1 ? 1 : -1; S.crowd.begin();
    S.crowd.add({ skin: e.skin, color: e.color, flash: -0.92, x: Math.sin(t * 1.4) * 0.8, y: 0.68 + hop * 0.5, z: 0.6, s: 1.75 * outBack(clamp((t - 0.4) / 0.4)), ry: Math.sin(t * 2.1) * 0.35, ar: 1.7, al: 1.4 + side * 1.2, leg: side * hop * 0.7, head: side * 0.5, crown: true }); this.mic.position.set(Math.sin(t * 1.4) * 0.8 + 0.5, 1.95 + hop * 0.5, 2.5); this.mic.rotation.z = 0.35 + side * 0.1; this.mic.visible = t > 0.6;
    this.dancers.forEach((d, i) => { const s = i ? 1 : -1; S.crowd.add({ skin: d.skin, color: d.color, x: s * 3.3, y: hop * 0.7, z: 1.2, s: 1.3 * outBack(clamp((t - 0.8) / 0.4)), ry: (b % 4 === 3 ? k * TAU : 0) + s * -0.2, al: side * s > 0 ? 2.8 : 0.4, ar: side * s > 0 ? 0.4 : 2.8, leg: side * hop, head: side * 0.6 }); }); S.crowd.end();
    if (b !== this.pb) { this.pb = b; const i = b & 3, c = platPos(i); for (let n = 0; n < 9; n++) sparks.emit(c.x + fx.f(-4, 4), 0.6, c.z + fx.f(-3, 3), new THREE.Color().setHSL(fx.f(0, 1), 0.9, 0.6).getHex(), { s: 0.3, life: 0.9, g: -5, v: [fx.f(-1, 1), fx.f(6, 11), 0] }); }
  }
  dropInit(e) {
    const { players, view, audio } = this.G; audio.play('siren'); players.scatter = 1; view.push = 0.5; this.f = {}; this.cr = new THREE.Group();
    this.box = vmesh('dropbox', () => { const v = new Vox(); v.box(-5, 0, -5, 10, 9, 10, (x, y, z) => { const ex = x === -5 || x === 4, ez = z === -5 || z === 4, ey = y === 0 || y === 8; return ex + ez + ey > 1 ? 0xffc933 : Math.abs(x + 0.5) < 1 || Math.abs(z + 0.5) < 1 ? 0xe2373f : 0x7d5ae0; }); const q = ['000001', '000011', '100110', '111100', '011000']; /* 打勾，不用问号：效果固定，不做盲盒包装 */ q.forEach((r, y) => [...r].forEach((p, x) => p === '1' && v.set(x - 3, 6 - y, 5, 0xffffff, { g: 0.35 }))); return v; }, { s: 0.52, anchor: [0, 0, 0] });
    this.chute = vmesh('chute', () => { const v = new Vox(); for (let x = -8; x < 8; x++) for (let z = -8; z < 8; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d < 8) v.set(x, Math.round(Math.sqrt(64 - d * d) * 0.6), z, ((Math.atan2(z + 0.5, x + 0.5) / TAU + 0.5) * 8 | 0) % 2 ? 0xff4d5e : 0xffffff); } for (const [x, z] of [[-5, -5], [4, -5], [-5, 4], [4, 4]]) v.box(x, -5, z, 1, 6, 1, 0xd9dcf2); return v; }, { s: 0.52, anchor: [0, 0, 0] }); this.chute.position.y = 7.4;
    this.plane = vmesh('plane', () => { const v = new Vox(), a = 0x5f74c9, r = 0xffc53d; v.box(-10, 0, -2, 20, 4, 4, (x, y) => (y === 1 ? r : a)).box(10, 1, -1, 2, 2, 2, r).box(-2, 1, -12, 5, 1, 24, a).box(-2, 1, -12, 5, 1, 3, r).box(-2, 1, 9, 5, 1, 3, r).box(-10, 2, -5, 3, 1, 10, a).box(-10, 4, -1, 3, 4, 2, r).box(5, 3, -2, 3, 2, 4, 0x4a8cf7); for (const z of [-7, 6]) v.box(3, 0, z, 3, 2, 2, 0x6a748f); return v; }, { s: 0.5, anchor: [0, 0, 0] });
    this.cr.add(this.box, this.chute); this.cr.position.y = 60; view.scene.add(this.cr, this.plane); this.plane.position.set(-60, 11, 8); void e;
  }
  drop(t, dt, end) {
    const { players, view, audio, sparks, debris, arena } = this.G, f = this.f, once = (k, at, fn) => { if (t >= at && !f[k]) { f[k] = 1; fn(); } }, L = 2.7, X = OPEN;
    this.plane.position.set(lerp(-42, 46, seg(t, 0.3, 2.6)), 12 + Math.sin(t * 3) * 0.4, 7); this.plane.rotation.x = Math.sin(t * 4) * 0.08; this.plane.visible = t < 2.6; if (t < 2.4 && Math.random() < dt * 40) debris.emit(this.plane.position.x - 7, 12, 7 + fx.f(-0.5, 0.5), 0xffffff, { s: 0.6, life: 0.8, g: 0, spin: 1 });
    const k = seg(t, 1.35, L), y = lerp(24, 0, k), sw = (1 - k) * Math.sin(t * 4) * 0.22; if (t < X) { const j = [3.35, 3.95, 4.5].reduce((a, s, i) => a + (t > s && t < s + 0.42 ? (i + 1) * 0.5 : 0), 0), q = t > L ? Math.exp(-(t - L) * 7) * Math.cos((t - L) * 28) * 0.22 : 0; this.cr.visible = t > 1.35; this.cr.position.set(sw * 6 + (j ? Math.sin(t * 70) * 0.13 * j : 0), Math.max(0, y) + (j ? Math.abs(Math.sin(t * 23)) * 0.5 * j : 0), DZ); this.cr.rotation.z = sw + (j ? Math.sin(t * 60) * 0.06 * j : 0); this.box.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6); this.chute.position.y = 7.4; if (t > L) { this.chute.position.x = (t - L) * 9; this.chute.position.y = 7.4 + (t - L) * 7; this.chute.rotation.z = -(t - L); this.chute.visible = t < L + 1.4; } }
    once('land', L, () => { audio.play('smash'); view.shake = 1; this.ring(0, DZ, 0xffe28a, 10, 50); debris.burst(0, 0.4, DZ, [0xe9e2f2, 0xa9adc9, 0xffffff], 34, { speed: 10, s: 0.38, spread: 2 }); players.list.forEach(p => (p.bump = 1.8)); }); [3.35, 3.95, 4.5].forEach((s, i) => once('k' + i, s, () => { audio.play('knock', i); view.shake = 0.25 + i * 0.2; sparks.burst(0, 4.6, DZ, [0xffe28a, 0xffffff], 10 + i * 8, { speed: 6 + i * 2, s: 0.22 }); }));
    once('open', X, () => {
      audio.play('jackpot'); view.flash = 0.55; view.shake = 1.1; this.cr.visible = false; debris.burst(0, 2.4, DZ, [0x7d5ae0, 0xe2373f, 0xffc933], 90, { speed: 16, s: 0.52, spread: 2.2, life: 2 }); this.ring(0, DZ, 0xffc933, 15, 70);
      const e = this.show; for (const g of e.all) { const p = players.map.get(g.uid); if (!p) continue; players.reviveCenter(p); if (g.uid === e.uid) p.pos.set(0, 0, DZ); p.path = []; p.passT = players.t; p.crown = true; p.tagT = players.t + 9; p.fx = null; p.bump = 2.4; p.size = 0.5; }
      players.list.forEach(q => { if (q.id !== e.uid) q.bump = 1.4; });
      players.scatter = 0; players.dance = true; arena.party = true; audio.bgm = 'party'; this.partyInit(this.G.theatre, e); this.G.theatre.curtain(1);
    });
    if (t > X && t < X + 2.8) { for (let i = 0; i < 3; i++) if (Math.random() < dt * 45) debris.emit(fx.f(-17, 17), 17, fx.f(-9, 11), fx.pick([0xffc933, 0xffe28a, 0xffb020]), { s: 0.42, flat: 1, life: 2, g: -16, floor: 0.1, spin: 12 }); } once('chime', X + 0.7, () => audio.play('fanfare')); if (t > X + 0.3) view.push = 0;
    if (end) view.scene.remove(this.cr, this.plane);
  }
}
const OPEN = 5, DZ = 5.5, TMP = new THREE.Vector3(), S0 = G => { G.theatre.crowd.begin(); G.theatre.crowd.end(); }; void makeVox; void C;
