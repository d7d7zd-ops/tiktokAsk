// 22 个关卡的“导演”：把 gen.js 的数据演成舞台剧。show(t) 演题并持续到抢台结束，reveal(t) 揭秘。
import * as THREE from 'three';
import { Vox } from '../vox/model.js';
import { MAT, makeVox } from '../vox/material.js';
import { racePos, racePace, SLIP, WRONG } from './gen.js';
import { mesh, vmesh, voxOf, CUBE_YAW, cellColor, buildBubble } from '../vox/assets.js';
import { C, TINT, TEAM, COLORS } from '../vox/palette.js';
import { fx } from '../core/rng.js';
import { clamp, lerp, seg, smooth, inQ, outQ, outC, inOut, outBack, outElastic, outBounce, arc, step, TAU } from '../core/ease.js';

const skin = ref => { const [, s, c] = ref.split(':'); return { skin: s, color: c }; };
const shell = () => makeVox({ roughness: 0.4 });

const barn = () => { const v = new Vox(), a = 0xd8433c, b = 0xb8322f; for (let y = 0; y < 14; y++) { const w = y < 9 ? 8 : 8 - (y - 8) * 1.4; for (let z = -Math.floor(w); z < Math.floor(w); z++) for (let x = 0; x < 4; x++) if (!(y < 7 && Math.abs(z + 0.5) < 5)) v.set(x, y, z, Math.abs(z + 0.5) > w - 1.2 ? 0xfff3e0 : (z & 1) ? a : b); } v.box(1, 0, -5, 3, 7, 10, 0x33223a).box(0, 7, -6, 1, 1, 12, 0xfff3e0).box(0, 0, -6, 1, 7, 1, 0xfff3e0).box(0, 0, 5, 1, 7, 1, 0xfff3e0).box(-1, 9, -1, 1, 2, 2, 0xffd75e); return v; };
const hedge = () => { const v = new Vox(); for (let z = -9; z < 9; z++) for (let y = 0; y < 9; y++) for (let x = 0; x < 3; x++) if (!(y < 6 && Math.abs(z + 0.5) < 6 && x > 0)) v.set(x, y, z, Math.abs(z + 0.5) < 6 && y < 6 ? 0x2c4a35 : (x + y * 3 + z * 7) % 6 ? 0x4fae45 : (z * 5 + y) % 4 ? 0x71cc56 : 0xff9bc4); return v; };

export const PLAY = {
  flock(S, q) {
    const { list, ref } = q.data, Z = 0.4;
    S.vox('barn', barn, { s: 0.33, anchor: [0, 0, 0] }, 7.6, 0, Z); S.vox('hedge', hedge, { s: 0.31, anchor: [3, 0, 0] }, -8, 0, Z);
    S.vox('hurdle', () => { const v = new Vox(); for (const z of [0, 7, 14]) v.box(0, 0, z, 1, 3, 1, 0xfff3e0); v.box(0, 1, 0, 1, 1, 15, 0xffd0a0).box(0, 2, 0, 1, 1, 15, 0xffffff); return v; }, { s: 0.36 }, 0, 0, Z);
    const A = list.map(a => { const m = S.mesh('cre:' + a.sp, 1.75, -20, 0, 0); if (a.kind === 'fake') { m.bits = vmesh('wb', () => voxOf('cre:wolfbits'), { anchor: [0, 0, 0] }); m.bits.scale.setScalar(m.geometry.userData.s); m.add(m.bits); m.bits.visible = false; } return m; });
    const fly = S.mesh('item:butterfly:pink', 0.8, 4.6, 2.6, Z, { fit: 'max' }); fly.visible = list.some(a => a.kind === 'run');
    const T = 3.8, X0 = -8.4, X1 = 8;
    return {
      show(t) {
        fly.position.set(4.9 + Math.sin(t * 2) * 0.5, 2.6 + Math.sin(t * 5) * 0.3, Z + 1.5); fly.scale.x = 0.8 * (0.4 + 0.6 * Math.abs(Math.sin(t * 14)));
        list.forEach((a, i) => {
          const m = A[i], u = t - a.at; let x, ry = Math.PI / 2, walking = true; m.visible = u > 0;
          if (a.kind === 'run') { const go = 2.7, p = seg(u, 0, go), w = seg(u, go, go + 0.5), b = seg(u, go + 0.5, go + 0.5 + 2.7); x = lerp(X0, 4, p); if (w > 0) { ry = Math.PI / 2 - smooth(w) * Math.PI; walking = b > 0; x = lerp(4, X0 - 0.3, b); } if (b >= 1) m.visible = false; } else { x = lerp(X0, X1, u / T); if (u > T) m.visible = false; }
          const h = walking ? Math.abs(Math.sin(u * 7.5 + a.seed)) : 0, big = Math.max(0, 1 - Math.abs(x) / 1.3);
          m.position.set(x, h * 0.45 + big * 1.15, Z + a.z); const sq = 1 + (h - 0.5) * 0.14; m.scale.set(1.75 / sq ** 0.5, 1.75 * sq, 1.75 / sq ** 0.5); m.rotation.set(0, ry, 0);
          if (m.bits) { const on = x > -0.2 && x < 1.9; if (on && !m.bits.visible) { S.poof(x, 1.8, Z + a.z, [0xffffff, 0xe9ecfa], 7, { s: 0.2 }); S.sfx('pop'); } m.bits.visible = on; if (on) m.rotation.z = Math.sin(t * 50) * 0.08; }
        });
      },
      reveal: (() => {
        let init = false;
        return t => {
          if (!init) {
            init = true; fly.visible = false; const real = A.filter((_, i) => list[i].kind === 'real'), fk = A.filter((_, i) => list[i].kind === 'fake'), rn = A.filter((_, i) => list[i].kind === 'run'); A.forEach((m, i) => { m.visible = list[i].kind !== 'other'; m.scale.setScalar(1.55); });
            const n = real.length, rows = n > 5 ? 2 : 1; real.forEach((m, i) => { const per = Math.ceil(n / rows), r = (i / per) | 0, c = i % per, k = r ? n - per : per; m.position.set((c - (k - 1) / 2) * 2.0, 0, rows === 1 ? 1 : r ? 2.9 : -0.9); m.rotation.set(0, 0, 0); });
            fk.forEach((m, i) => { m.position.set(6.6, 0, 2.6 - i * 2.8); m.rotation.y = -0.4; S.onReveal(0.75 + i * 0.25, () => { m.visible = false; const w = S.mesh('cre:wolf', 1.9, 6.6, 0, 2.6 - i * 2.8); w.rotation.y = -0.45; S.poof(6.6, 1, 2.6 - i * 2.8, [0xffffff, 0xe9ecfa], 20); S.sfx('pop'); S.mesh('item:cross:red', 0.8, 6.6, 2.5, 3.0 - i * 2.8, { fit: 'max' }); }); });
            rn.forEach((m, i) => { m.position.set(-6.7, 0, 2.6 - i * 2.8); m.rotation.y = -1.2; S.onReveal(0.6 + i * 0.2, () => S.mesh('item:cross:red', 0.8, -6.7, 2.4, 3.0 - i * 2.8, { fit: 'max' })); });
            S.count(real, 1.25, Math.min(0.18, 1.6 / n), 2.0);
          } S.fire(S.rcues, t);
        };
      })(),
    };
  },
  conveyor(S, q) {
    const { ref, other, color, seq } = q.data, T = 3.0, F = 0.45, bx = 5.4;
    const belt = S.vox('belt', () => { const v = new Vox(); for (let x = 0; x < 30; x++) v.box(x, 0, 0, 1, 1, 5, x % 2 ? 0x3a3d55 : 0x4b4f6b); v.box(0, 0, -1, 30, 2, 1, 0xffc53d).box(0, 0, 5, 30, 1, 1, 0xffc53d); for (const x of [2, 14, 27]) for (const z of [0, 4]) v.box(x, -8, z, 1, 8, 1, 0x7b87a5); return v; }, { s: 0.42, anchor: [0, 1, 2.5] }, -9.2, 3.7, -0.4); belt.rotation.z = -0.03;
    const rollers = [0, 1, 2].map(i => { const m = S.vox('roll', () => new Vox().cyl(0, 0, 0, 1.4, 5, 0x9fabc0).box(0, 0, -1, 1, 5, 1, 0xff8a24), { s: 0.42, anchor: [0.5, 2.5, 0.5] }, -8 + i * 5.3, 3.15, -0.4); m.rotation.x = Math.PI / 2; return m; });
    const crate = S.vox('crate', () => { const v = new Vox(), W = 11, H = 7, D = 9; v.box(0, 0, 0, W, H, D, (x, y, z) => (x === 0 || x === W - 1 || z === 0 || z === D - 1 || y === 0 ? (y % 3 === 2 ? C.wood2 : (x === 0 || x === W - 1) && (z === 0 || z === D - 1) ? C.wood2 : C.woodL) : null)); return v; }, { s: 0.36 }, bx, 0, -0.4);
    const items = seq.map(s => S.mesh(s.k === 'fruit' ? ref : s.k === 'bomb' ? `item:bombc:${color}` : other, s.k === 'bomb' ? 1.25 : 1.1, -20, 0, 0, { fit: 'max' }));
    seq.forEach((s, i) => {
      S.on(s.at + T + F, () => { items[i].visible = false; S.sfx('drop'); S.poof(bx, 2.6, -0.4, [0xffffff], 4, { s: 0.14 }); crate.userData.k = 1; });
      if (s.k === 'bomb') S.on(s.at + T + F + 0.5, () => { S.boom(bx, 2.6, -0.2); crate.userData.k = 2; const f = S.mesh(ref, 1.1, bx, 2.6, 0, { fit: 'max' }); f.userData.fly = S.t; f.userData.d = i % 2 ? 1 : -1; (S.flyers ||= []).push(f); });
    }); S.flyers = [];
    return {
      show(t, dt) {
        rollers.forEach(r => (r.rotation.y = -t * 6)); crate.userData.k = Math.max(0, (crate.userData.k || 0) - dt * 5); const k = crate.userData.k; crate.scale.set(1 + k * 0.05, 1 - k * 0.08, 1 + k * 0.05);
        seq.forEach((s, i) => { const m = items[i], u = t - s.at; if (u < 0 || u > T + F) return; m.visible = true; const a = u / T; if (u < T) { m.position.set(lerp(-8.8, 3.4, a), 4.35 - a * 0.36 + Math.abs(Math.sin(u * 9 + i)) * 0.1, -0.3); m.rotation.set(0, Math.sin(i * 3) * 0.5, Math.sin(u * 9 + i) * 0.12); } else { const f = (u - T) / F; m.position.set(lerp(3.4, bx, f), 4 + arc(f) * 0.9 - f * 3, -0.35); m.rotation.z = -f * 3; } if (s.k === 'bomb' && Math.floor(t * 14 + i) % 2) S.sparks.emit(m.position.x + 0.45, m.position.y + 0.55, m.position.z + 0.3, 0xffd34a, { s: 0.11, life: 0.25, v: [fx.f(-1, 1), 2, 1] }); });
        for (const f of S.flyers) { const u = S.t - f.userData.fly; f.position.set(bx + f.userData.d * u * 5, 2.6 + u * 11 - u * u * 7, u * 4); f.rotation.z = u * 9; f.scale.setScalar(1.1 + u * 0.6); f.visible = u < 1.6; }
      },
      reveal: (() => { let init = false; return (t, dt) => {
        if (!init) {
          init = true; belt.visible = false; rollers.forEach(r => (r.visible = false)); crate.position.set(0, 0, -2.6); const good = []; let n = 0, need = q.right.n;
          items.forEach((m, i) => { m.visible = false; m.rotation.set(0, 0, 0); if (seq[i].k === 'fruit' && n < need) { n++; good.push(m); } });
          const per = need > 6 ? Math.ceil(need / 2) : need; good.forEach((m, i) => { const r = (i / per) | 0, c = i % per, k = r ? need - per : per; m.userData.to = [(c - (k - 1) / 2) * 1.9, need > 6 && !r ? 2.7 : 0.75, need > 6 ? (r ? 2.6 : 0.6) : 1.8]; S.onReveal(0.4, () => { m.visible = true; m.position.set(0, 1.5, -2.6); }); });
          S.onReveal(0.4, () => { S.poof(0, 2.4, -2.4); S.sfx('pop'); }); S.fl = good;
          S.onReveal(1.1, () => { good.forEach(m => m.position.set(...m.userData.to)); }); S.count(good, 1.15, Math.min(0.17, 1.5 / need), 1.25);
          for (const [i, s] of [[0, -1], [1, 1]].slice(0, seq.filter(s => s.k === 'bomb').length)) { S.mesh(`item:bombc:${color}`, 1.3, s * 7.4, 0.8, 1 - i * 0, { fit: 'max' }); S.mesh('item:cross:red', 0.9, s * 7.4, 1.9, 1.5, { fit: 'max' }); }
        }
        if (t > 0.4 && t < 1.1) { const k = seg(t, 0.4, 1.05); for (const m of S.fl) { const [x, y, z] = m.userData.to; m.position.set(x * outQ(k), lerp(1.5, y, k) + arc(k) * 3, lerp(-2.6, z, k)); } }
        S.fire(S.rcues, t); void dt;
      }; })(),
    };
  },
  snake(S, q) {
    const { color, n0, beans, loss } = q.data, u = 0.94, cx = 1.4;
    S.cam({ pitch: 0.55 });
    const P = [[-8, 3], [-3, 3], [-3, 0.6], [-7.6, 0.6], [-7.6, -2], [8, -2], [8, 3.3], [5.2, 3.3], [5.2, 0.6], [8, 0.6]], pts = P.map(p => [p[0], 0, p[1]]);
    for (let k = 1; k < 4; k++) for (const c of [[8, 3.3], [5.2, 3.3], [5.2, 0.6], [8, 0.6]]) pts.push([c[0], k, c[1]]);
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], (pts[i][1] - pts[i - 1][1]) * 0.1, pts[i][2] - pts[i - 1][2]));
    const at = s => { if (s <= 0) return [pts[0][0] + s, 0, pts[0][2]]; let i = 1; while (i < L.length - 1 && L[i] < s) i++; const k = clamp((s - L[i - 1]) / (L[i] - L[i - 1])); return pts[i].map((v, j) => lerp(pts[i - 1][j], v, k)); };
    const total = n0 + beans, sEnd = L[9] + (total - loss) * u * 0.62, caveIn = L[4] + (cx - 2.4 + 7.6), caveMid = L[4] + (cx + 1.6 + 7.6);
    const cave = S.vox('cave', () => { const v = new Vox(); for (let x = -6; x < 6; x++) for (let z = -4; z < 4; z++) for (let y = 0; y < 7; y++) { const r = (x + 0.5) ** 2 / 38 + (y / 7.2) ** 2 + (z + 0.5) ** 2 / 26; if (r < 1.02 && !(y < 3 && Math.abs(z + 0.5) < 1.6 && Math.abs(x + 0.5) > 4)) v.set(x, y, z, (x * 5 + y * 3 + z * 7) % 5 ? 0x7f86a8 : 0x9aa1c0); } v.box(-1, 5, -1, 3, 4, 3, 0x8a5a3c).box(-1, 8, -1, 3, 1, 3, 0x5f3826).box(-4, 5, 0, 2, 2, 2, 0x6fcf52).box(3, 4, 1, 2, 1, 2, 0x6fcf52); return v; }, { s: 0.42, anchor: [0, 0, 0] }, cx, 0, -2);
    const cactus = S.mesh('item:cactus:green', 1.8, cx, 0.95, -2, { fit: 'max' }); cactus.visible = false;
    const head = S.vox('snhead', () => { const v = new Vox(), a = 0xfff3dc; v.box(-3, 0, -3, 6, 5, 6, a).box(-2, 5, -2, 4, 1, 3, 0xffd75e).box(-2, 1, 3, 4, 2, 1, 0xffe3b0); for (const x of [-3, 1]) v.box(x, 3, 3, 2, 2, 1, C.ink).set(x, 4, 3, 0xffffff); v.box(0, 1, 4, 1, 1, 2, 0xff4d5e); return v; }, { s: 0.18, anchor: [0, 0, 0] }, 0, 0, 0);
    const segs = Array.from({ length: total }, () => S.mesh(q.data.ref, u, -20, 0, 0)), sb = Array.from({ length: beans }, (_, i) => 5 + i * ((caveIn - 7) / Math.max(1, beans - 1)) * 0.96);
    const bean = sb.map(s => { const p = at(s); return S.mesh('item:ball:yellow', 0.7, p[0], 0.55, p[2], { fit: 'max' }); });
    const v = sEnd / 6.7, tAt = s => 0.3 + s / v, pop = {}; sb.forEach((s, i) => S.on(tAt(s), () => { bean[i].visible = false; S.sfx('eat', i); S.spark(bean[i].position.x, 0.7, bean[i].position.z, undefined, 8); pop[n0 + i] = S.t; }));
    const tl = tAt(caveMid + 1); let cut = null;
    S.on(tl, () => { cut = 1; S.sfx('hurt'); for (let i = 0; i < loss; i++) S.on(tl + 0.08 + i * 0.2, () => { S.debris.emit(cx + 0.2, 3.9, -1.9, TINT[color][0], { s: 0.8, g: -13, life: 1.7, v: [(i - (loss - 1) / 2) * 2.4, 8.5, 1.8], spin: 6 }); S.poof(cx + 0.2, 4, -1.8, [0xffffff, 0xcfd6ee], 9); S.sfx('pop'); }); });
    const put = (s, n) => { const p = at(s), b = at(s + 0.3); head.position.set(p[0], p[1] * u, p[2]); head.rotation.y = Math.atan2(b[0] - p[0], b[2] - p[2]); const cIdx = 4; segs.forEach((m, i) => { let k = i, vis = i < n; if (cut) { if (i >= cIdx && i < cIdx + loss) vis = false; if (i >= cIdx + loss) k = i - loss * smooth(seg(S.t2, tl, tl + 0.35)); } const a = at(s - (k + 1) * u); m.visible = vis && a[0] > -8.6; const pk = pop[i] !== undefined ? outBack(seg(S.t, pop[i], pop[i] + 0.25)) : 1; m.position.set(a[0], a[1] * u + u / 2, a[2]); m.scale.setScalar(u * 0.96 * (pk || 0.01)); }); };
    return {
      show(t) { S.t2 = t; const s = clamp((t - 0.3) * v, 0, sEnd); let n = n0; for (const b of sb) if (s >= b) n++; put(s, n); bean.forEach((b, i) => { b.position.y = 0.55 + Math.sin(t * 4 + i) * 0.08; b.rotation.y = t * 2; }); cave.scale.setScalar(1 + (cut ? Math.sin(t * 40) * 0.02 * (1 - seg(t, tl, tl + 0.8)) : 0)); },
      reveal: (() => { let init = false; const n = total - loss, live = []; return t => {
        if (!init) { init = true; cactus.visible = true; let j = 0; segs.forEach((m, i) => { const ok = i < n; m.visible = ok; if (!ok) return; m.scale.setScalar(1); m.position.set(((n - 1) / 2 - j++) * 1.32 - 0.6, 0.5, 2.6); live.push(m); }); head.position.set(((n + 1) / 2) * 1.32 - 0.6, 0, 2.6); head.rotation.y = Math.PI / 2; for (let i = 0; i < loss; i++) { const m = S.mesh(q.data.ref, 0.8, cx + 2 + i * 1.1, 0.45, -1.6); m.rotation.set(0.4, i, 0.3); } S.mesh('item:cross:red', 0.9, cx + 2 + (loss - 1) * 0.55, 1.7, -1.4, { fit: 'max' }); S.count(live, 1.0, Math.min(0.2, 1.7 / n), 1.15); }
        const k = inOut(seg(t, 0.2, 0.9)); cave.position.set(cx, k * 12, -2 - k); S.fire(S.rcues, t);
      }; })(),
    };
  },
  jelly(S, q) {
    const { J, drops, mode } = q.data, W = 12.6, u = 0.98, cw = 0.45, n = Math.floor(W / cw), hm = [new Float32Array(n), new Float32Array(n)];
    S.cam({ pitch: 0.2 });
    const glass = S.vox('tank', () => { const v = new Vox(); for (let y = 0; y < 14; y++) for (let x = 0; x < 28; x++) v.set(x, y, 0, 0xcdefff); return v; }, { s: 0.48, anchor: [14, 0, 0.5] }, 0, 0.3, 2.35, MAT.glass); glass.castShadow = false; glass.renderOrder = 4;
    S.tb = S.vox('tankback', () => new Vox().box(0, 0, 0, 28, 14, 1, (x, y) => ((x + y) & 1 ? 0x46527f : 0x4c5988)), { s: 0.48, anchor: [14, 0, 0.5], jitter: 0.02 }, 0, 0.3, -2.7);
    const rim = S.vox('tankrim', () => { const v = new Vox(), c = 0x7f8fbb; v.box(0, 0, 0, 30, 1, 12, c); for (const x of [0, 29]) for (const z of [0, 11]) v.box(x, 0, z, 1, 16, 1, 0xffc53d); v.box(0, 15, 0, 30, 1, 1, 0xffc53d).box(0, 15, 11, 30, 1, 1, 0xffc53d); return v; }, { s: 0.48, anchor: [15, 0.4, 6] }, 0, 0, -0.2);
    const D = drops.map((d, i) => {
      const s = d.s * u, c = Math.ceil(s / cw), lanes = d.s > 1 ? [0, 1] : [d.z < 0.5 ? 0 : 1]; let y = 1e9, x = 0; for (let a = 0; a < 7; a++) { const X = Math.floor(((d.x + a * 0.618) % 1) * (n - c)); let Y = 0; for (const l of lanes) for (let k = X; k < X + c; k++) Y = Math.max(Y, hm[l][k]); if (Y < y - 0.05) { y = Y; x = X; } } y = Math.min(y, 6.4 - s); for (const l of lanes) for (let k = x; k < x + c; k++) hm[l][k] = y + s * 0.8;
      const m = S.mesh(J[d.i].ref, s, 0, 40, 0, { fit: 'max', mat: MAT.jelly }); m.userData.p = [-W / 2 + (x + c / 2) * cw, 0.5 + y + s / 2, d.s > 1 ? -0.3 : lanes[0] ? 1.3 : -1.1]; m.userData.at = 0.3 + (i / drops.length) * 5.4; S.on(m.userData.at + 0.45, () => S.sfx('jelly', d.s)); m.userData.s = s; m.rotation.y = d.z - 0.5; return m;
    });
    return {
      show(t) { for (const m of D) { const u = t - m.userData.at, [x, y, z] = m.userData.p, k = seg(u, 0, 0.45), w = u > 0.45 ? Math.exp(-(u - 0.45) * 5) * Math.sin((u - 0.45) * 24) * 0.22 : 0; m.visible = u > 0; m.position.set(x, lerp(11, y, inQ(k)), z); m.scale.set(m.userData.s * (1 + w), m.userData.s * (1 - w), m.userData.s * (1 + w)); } },
      reveal: (() => { let init = false; return t => { if (!init) { init = true; D.forEach(m => (m.visible = false)); glass.visible = rim.visible = S.tb.visible = false; S.bars(q.options.map(o => { const j = J.find(j => j.ref === o.ref); return { ref: j.ref, v: j.v, n: mode === 'count' ? j.n : undefined, color: j.color }; }), 0.5); } S.fire(S.rcues, t); }; })(),
    };
  },
  paint(S, q) {
    const { S: refs, cs, start, hops, bucket, final } = q.data, u = 1.5, pos = c => [((c % 5) - 2) * u, (((c / 5) | 0) - 2) * u + 0.2];
    S.cam({ pitch: 0.86, y: -1.2, zoom: 1.04 });
    const tiles = Array.from({ length: 25 }, (_, i) => { const [x, z] = pos(i), m = S.vox('ptile', () => new Vox().box(0, 0, 0, 3, 1, 3, 0xffffff), { s: u / 3 * 0.96, anchor: [1.5, 0, 1.5], jitter: 0.02 }, x, 0.02, z, shell()); m.material.color.setHex(0xb9bdd2); return m; });
    const dye = (c, i) => { tiles[c].material.color.setHex(TINT[cs[i]][0]); tiles[c].userData.k = 1; };
    start.forEach((c, i) => dye(c, i)); const sl = refs.map((r, i) => S.mesh(r, 1.45, ...[pos(start[i])[0], 0.5, pos(start[i])[1]])), can = S.vox('pcan', () => { const v = new Vox(); v.cyl(0, 0, 0, 3.2, 6, (x, y) => (y === 5 || y === 0 ? 0x8b95ad : 0xf4f6ff)).cyl(0, 5, 0, 2.2, 1, 0xffffff); ['red', 'yellow', 'green', 'blue'].forEach((c, i) => v.box(-3 + i * 2, 2, 3, 1, 3, 1, TINT[c][0])); v.box(-4, 1, 0, 1, 1, 1, 0x8b95ad); return v; }, { s: 0.2, anchor: [0.5, 0, 0.5] }, pos(bucket)[0], 0.5, pos(bucket)[1]);
    const J = refs.map(() => null); let splash = 0;
    for (const h of hops) { S.on(h.at, () => { J[h.i] = h; }); S.on(h.at + 0.2, () => { dye(h.z, h.i); S.sfx('blip', h.i); if (h.splash) { splash = S.t; can.visible = false; const bx = bucket % 5, bz = (bucket / 5) | 0; for (let i = 0; i < 25; i++) if (i % 5 === bx || ((i / 5) | 0) === bz) dye(i, h.i); const [x, z] = pos(bucket); S.spark(x, 1, z, [TINT[cs[h.i]][0], TINT[cs[h.i]][2]], 46, { speed: 11, s: 0.28 }); S.sfx('splash'); S.view.shake = 0.3; } }); }
    return {
      show(t, dt) { sl.forEach((m, i) => { const h = J[i]; if (!h) return; const k = seg(t, h.at, h.at + 0.2), a = pos(h.a), b = pos(h.z); m.position.set(lerp(a[0], b[0], k), 0.5 + arc(k) * (h.splash ? 1.6 : 0.8), lerp(a[1], b[1], k)); const s = 1 + (k < 1 ? 0.15 : -0.12 * (1 - seg(t, h.at + 0.2, h.at + 0.34))); m.scale.set(1.45 / s, 1.45 * s, 1.45 / s); if (h.a !== h.z) m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) * 0.5; }); tiles.forEach(m => { m.userData.k = Math.max(0, (m.userData.k || 0) - dt * 5); m.position.y = 0.02 - m.userData.k * 0.12; }); can.rotation.y = t; can.position.y = 0.5 + Math.abs(Math.sin(t * 4)) * 0.12; void splash; },
      reveal: (() => { let init = false; return t => { if (!init) { init = true; S.cam({ pitch: 0.34 }); [...tiles, ...sl, can].forEach(m => (m.visible = false)); S.bars(q.options.map(o => { const i = refs.indexOf(o.ref); return { ref: o.ref, v: final[i], n: final[i], color: cs[i] }; }), 0.5); } S.fire(S.rcues, t); }; })(),
    };
  },
  tavern(S, q) {
    const { who, it, ch, dec } = q.data, X = i => (i - 1.5) * 4.1 - 0.45, sc = 1.95, off = 4.1, on = 5.6;
    const stools = who.map((_, i) => S.vox('rug', () => new Vox().cyl(0, 0, 0, 4.4, 1, (x, y, z) => ((x + 0) ** 2 + z * z > 12 ? 0xe0a63c : 0x9c2f4f)), { s: 0.36 }, X(i), 0, 0.9)); void stools;
    const item = i => it[i], M = who.map((_, i) => S.mesh(item(i), 1.75, X(i) + 1.15, 2.35, 1.9, { fit: 'max' })), nu = S.mesh(it[4], 1.75, X(ch) + 1.15, 2.35, 1.9, { fit: 'max' }); nu.visible = false;
    const ey = who.map((_, i) => [-0.24, 0.24].map(d => { const m = S.vox('eyeg', () => new Vox().box(0, 0, 0, 2, 3, 1, 0xfff6b0, { g: 1 }), { s: 0.12 }, X(i) + d * sc, 2.25, 2); m.visible = false; m.castShadow = false; return m; }));
    S.on(off, () => { S.darkTo = 1; S.sfx('off'); }); S.on(off + 0.6, () => { M[ch].visible = false; nu.visible = true; }); S.on(on, () => { S.darkTo = 0; S.sfx('on'); });
    let rev = -1;
    const cast = t => { S.crowd.begin(); who.forEach((w, i) => { const wv = i === dec && t > on && t < on + 2.6, b = step(t, 14); S.crowd.add({ ...skin(w), x: X(i), y: 0.36 + Math.abs(Math.sin(b * 2.4 + i)) * 0.06 + (wv ? Math.abs(Math.sin(b * 12)) * 0.45 : 0), z: 0.9, s: sc, ry: wv ? Math.sin(b * 9) * 0.3 : Math.sin(b * 0.8 + i) * 0.1, ar: 1.35 + Math.sin(b * 2.4 + i) * 0.08, al: wv ? 2.6 + Math.sin(b * 20) * 0.4 : 0.1, head: Math.sin(b * 1.7 + i * 2) * 0.3 }); }); S.crowd.end(); [...M, nu].forEach((m, k) => { const i = k === 4 ? ch : k; m.position.y = 2.35 + Math.sin(t * 2.4 + i) * 0.08; m.rotation.z = Math.sin(t * 1.8 + i) * 0.08; }); };
    return {
      show(t) { cast(t); ey.forEach((p, i) => p.forEach(m => (m.visible = t > off + 0.08 && t < on && Math.sin(t * 9 + i * 2.3) > -0.7))); },
      reveal(t) { if (rev < 0) { rev = 1; const x = clamp(X(ch), -5.4, 5.4); S.onReveal(0.3, () => S.spot(X(ch), 1.8, 1)); S.onReveal(0.7, () => { S.mesh(it[ch], 2, x - 1.9, 5.5, 2.2, { fit: 'max' }); S.sfx('pop'); S.spark(x - 1.9, 5.5, 2.2); }); S.onReveal(1.15, () => { S.num('>', x, 5.5, 2.2, 1); }); S.onReveal(1.5, () => { rev = S.mesh(it[4], 2.3, x + 1.9, 5.5, 2.2, { fit: 'max' }); S.sfx('win'); S.spark(x + 1.9, 5.5, 2.2, undefined, 26); }); } cast(t + 20); if (rev.isMesh) rev.scale.setScalar(2.3 * (1 + Math.abs(Math.sin(t * 6)) * 0.12)); nu.scale.setScalar(1.75 * (1 + Math.abs(Math.sin(t * 6)) * 0.15)); S.fire(S.rcues, t); },
    };
  },
  morph(S, q) {
    const { base, before, after, ch, loud } = q.data, s = 0.285, g = S.add(new THREE.Group(), -1.6, 0, 0.4), pm = (p, id) => { const m = vmesh('raw|' + id, () => voxOf(id), { anchor: [0, 0, 0] }); g.add(m); return m; };
    g.scale.setScalar(s); pm(0, `body:${base}`); const A = before.map(p => pm(p, `part:${p.join(':')}`)), N = pm(0, `part:${after[ch].join(':')}`); N.visible = false;
    const box = S.add(new THREE.Group(), 5, 0, 0.4), pal = 0x5a3fc0, bb = vmesh('mbox', () => { const v = new Vox(); v.box(-6, 0, -6, 12, 10, 12, (x, y, z) => (x === -6 || x === 5 || z === -6 || z === 5 || y === 0 ? (y === 0 || y === 9 ? C.gold : (x + z) % 4 === 0 ? 0x7a5ae0 : pal) : null)); const st = voxOf('item:star:yellow'); for (const p of st.m.values()) if (p.z === 1) v.set(p.x - 5, p.y - 1 + 0, 6, C.gold); return v; }, { s: 0.36, anchor: [0, 0, 0] }), lid = vmesh('mlid', () => new Vox().box(-7, 0, -7, 14, 2, 14, C.gold).box(-6, 2, -6, 12, 1, 12, pal).box(-1, 3, -1, 2, 2, 2, 0xff4d5e), { s: 0.36, anchor: [0, 0, 0] }); box.add(bb, lid);
    S.on(3.4, () => S.sfx('jump')); S.on(4.0, () => { S.sfx('shut'); g.visible = false; A[ch].visible = false; N.visible = true; }); for (let i = 0; i < 6; i++) S.on(4.1 + i * 0.15, () => S.poof(5 + fx.f(-1.5, 1.5), 4, 0.4, [0xffffff, 0xcfa4ff, 0xffb9d6], 9)); S.on(5.05, () => { g.visible = true; S.poof(5, 4, 0.4, [0xffffff, 0xcfa4ff, 0xffd34a], 30, { speed: 9 }); S.sfx('tada'); });
    const flap = t => { const f = A[loud]; const w = Math.sin(step(t, 15) * 24); f.scale.set(1 + 0.12 * Math.abs(w), 1, 1); f.position.y = w * 0.8; };
    return {
      show(t) {
        const i1 = seg(t, 3.4, 4.0), i2 = seg(t, 5.05, 5.65), inB = t > 4.0 && t < 5.05; lid.position.y = 3.6 + (t > 3.3 && t < 4 ? 2.6 : 0) + (inB ? Math.abs(Math.sin(t * 22)) * 0.3 : 0) + (t > 5.05 ? 3 * (1 - outBounce(seg(t, 5.2, 5.9))) : 0); lid.rotation.z = t > 3.3 && t < 4 ? -0.5 : t > 5.05 ? 0.4 * (1 - seg(t, 5.2, 5.9)) : 0; box.rotation.z = inB ? Math.sin(t * 40) * 0.04 : 0;
        const x = t < 4.5 ? lerp(-1.6, 5, i1) : lerp(5, -1.6, i2), k = t < 4.5 ? 1 - inQ(seg(i1, 0.5, 1)) * 0.6 : 0.5 + 0.5 * outQ(i2); g.position.set(x, (t < 4.5 ? arc(i1) * 4 + inQ(i1) * 0.4 : arc(i2) * 4 + (1 - i2) * 1) + Math.abs(Math.sin(t * 5)) * 0.15, 0.4); g.scale.setScalar(s * k); g.rotation.y = t < 3.4 ? -0.45 + inOut(seg(t, 0.6, 3.1)) * TAU : t < 5.65 ? -0.45 : -0.45 + inOut(((t - 5.65) % 5) / 5) * TAU; if (t > 5.65) flap(t);
      },
      reveal(t) { if (!this.i) { this.i = 1; box.visible = false; A[loud].position.y = 0; A[loud].scale.set(1, 1, 1); const back = before[ch][0] === 'tail'; this.y = back ? Math.PI - 0.55 : -0.45; for (let i = 0; i < 5; i++) S.onReveal(0.5 + i * 0.6, () => { S.sfx(i % 2 ? 'blip' : 'pop'); }); S.onReveal(0.1, () => S.spot(0, 2.6, 0.4)); S.mesh('part:' + before[ch].join(':'), 2, -5.6, 2.6, 1, { fit: 'max' }); S.num('>', -3.6, 2.6, 1, 0.9); S.mesh('part:' + after[ch].join(':'), 2.4, 5.4, 2.6, 1, { fit: 'max' }); }
        g.position.set(0, 0, 0.4); g.scale.setScalar(s * 1.05); g.rotation.y = this.y; const o = Math.floor((t - 0.5) / 0.6) % 2 === 0 && t < 3.4 && t > 0.5; A[ch].visible = o; N.visible = !o; N.scale.setScalar(1 + Math.abs(Math.sin(t * 8)) * 0.05); S.fire(S.rcues, t); },
    };
  },
  brawl(S, q) {
    const { who, toy, k, big, at, fake } = q.data, rest = [0, 1, 2, 3].filter(i => i !== k && i !== big), side = who[k].length % 2 ? 1 : -1, P = []; P[big] = [side * 2.6, 0.2]; P[k] = [side * 5, 0.4]; P[rest[0]] = [-side * 2.2, -0.6]; P[rest[1]] = [-side * 5.4, 0.6];
    const sc = i => (i === big ? 2.45 : i === k ? 1.35 : 1.75), c0 = at + 0.75, c1 = q.dur - 1.5;
    S.vox('ring', () => { const v = new Vox(); v.box(0, 0, 0, 40, 1, 18, (x, y, z) => (x === 0 || x === 39 || z === 0 || z === 17 ? 0xe2373f : (x >> 1) + (z >> 1) & 1 ? 0xf3e4c4 : 0xe8d5ad)); return v; }, { s: 0.42 }, 0, 0, 0.4);
    const tb = S.vox('tbl', () => new Vox().box(-4, 4, -3, 8, 1, 6, C.woodL).box(-3, 0, -2, 1, 4, 1, C.wood2).box(2, 0, -2, 1, 4, 1, C.wood2).box(-3, 0, 1, 1, 4, 1, C.wood2).box(2, 0, 1, 1, 4, 1, C.wood2), { s: 0.36, anchor: [0, 0, 0] }, 0, 0.4, -2.2), mug = S.mesh('item:mug:orange', 0.9, 0, 2.6, -2.2, { fit: 'max' });
    S.on(at + 0.14, () => { S.sfx('kick'); S.spark((P[k][0] + P[big][0]) / 2, 1, 0.9, [0xffffff], 5, { s: 0.12 }); }); S.on(c0 + 0.2, () => { tb.visible = mug.visible = false; S.debris.burst(0, 1.4, -2, [C.woodL, C.wood2, 0xffcf3a], 40, { speed: 8, s: 0.36, floor: 0.4, life: 9 }); S.sfx('smash'); }); for (let j = 0; j < 14; j++) S.on(c0 + 0.1 + j * (c1 - c0) / 14, () => { S.poof(fx.f(-2.6, 2.6), fx.f(0.6, 3.4), fx.f(0, 2), [0xf6efe2, 0xd9cfc0], 9, { s: 0.5, speed: 6 }); S.spark(fx.f(-2.6, 2.6), fx.f(1, 4), 2, [0xffd34a, 0xff5a5a, 0xffffff], 6); if (j % 2) S.sfx('punch'); }); S.on(c1, () => S.sfx('tada'));
    const toys = toy.map(r => S.mesh(r, 1, 0, -20, 0, { fit: 'max', mat: MAT.holo }));
    const kickPose = u => { const a = arc(seg(u, 0, 0.36)); return { leg: 0, lean: a }; };
    const draw = (t, slow) => {
      S.crowd.begin(); const b = step(t, 15);
      who.forEach((w, i) => {
        const e = { ...skin(w), s: sc(i), x: P[i][0], y: 0.42, z: P[i][1], ry: i === k ? -side * 1.3 : i === big ? side * 0.1 : Math.sin(b + i) * 0.4, head: Math.sin(b * 1.7 + i * 2) * 0.4, al: 0.1, ar: 0.1 };
        e.y += Math.abs(Math.sin(b * 3 + i)) * 0.05;
        if (i === fake) { const f = arc(seg(t, at - 0.75, at - 0.1)); e.ar = f * 2.4; e.ry += f * 0.4; }
        if (i === k) { const { lean } = kickPose(t - at); e.x -= side * lean * 1.1; e.y += lean * 0.25; e.leg = lean * 1.9; e.rx = -lean * 0.35; }
        if (i === big) { const j = arc(seg(t, at + 0.14, at + 0.55)); e.y += j * 0.7; e.x -= side * j * 0.3; e.al = e.ar = j * 2.6; }
        if (!slow && t > c0) {
          if (t < c1) { const a = b * 9 + i * 1.57, r = 2.1; e.x = Math.cos(a) * r; e.z = Math.sin(a) * 0.9 + 0.4; e.y = 0.42 + Math.abs(Math.sin(b * 11 + i * 2)) * 1.4; e.ry = b * 13 + i; e.al = Math.sin(b * 31 + i) * 2; e.ar = -e.al; e.leg = Math.sin(b * 27 + i); e.rz = Math.sin(b * 17 + i) * 0.5; }
          else { const u = outBounce(seg(t, c1, c1 + 0.5)); if (i === big) { e.x = 0; e.z = 0.2; e.ry = 0; e.al = e.ar = 2.7 + Math.sin(b * 10) * 0.2; e.y += Math.abs(Math.sin(b * 6)) * 0.25; } else { const n = [k, ...rest].indexOf(i); e.x = [-5.2, 4.9, 6.6][n]; e.z = [1.6, 2, -0.6][n]; e.rz = (Math.PI / 2) * u; e.y = 0.42 + (1 - u) * 3 + 0.45 * sc(i); e.ry = 0.2; e.head = 0; } }
        }
        S.crowd.add(e); const m = toys[i], fall = !slow && t > c1 && i !== big; m.visible = slow || t < c0 || t > c1; m.scale.setScalar(1.15); m.position.set(e.x, fall ? 2.4 : e.y + 2.5 * sc(i) + 0.55 + Math.sin(b * 2 + i) * 0.06, e.z + (fall ? 0.6 : 0)); // 头顶道具：和小人一起当作身份
      }); S.crowd.end();
    };
    return {
      show(t) { draw(t); },
      reveal(t) { if (!this.i) { this.i = 1; S.debris.clear(); tb.visible = mug.visible = true; S.sfx('rewind'); S.onReveal(0.4, () => S.spot(P[k][0], 1, P[k][1])); S.onReveal(1.75, () => { S.sfx('kick'); S.spark((P[k][0] + P[big][0]) / 2, 1.2, 1, undefined, 20); }); S.onReveal(2.3, () => { const m = S.num(1, P[k][0], 3.9, 1, 1.8, '0xffd23d'); m.userData.pop = 0; (S.extras ||= []).push(m); S.sfx('win'); }); } draw(at + (t < 1.1 ? 0 : clamp((t - 1.1) * 0.22, 0, 0.18)) + Math.max(0, t - 2.6) * 0.3, true); S.fire(S.rcues, t); },
    };
  },
  barrels(S, q) {
    const { L, s, ops, end } = q.data, X = i => (i - 1.5) * 4.1, H = 2.6, T0 = 1.9, O = 0.86, Z = 0.2; S.cam({ pitch: 0.36 });
    const brl = () => { const v = new Vox(); for (let y = 0; y < 10; y++) { const r = 4 + (y > 1 && y < 8 ? 0.8 : 0); v.cyl(-0.5, y, -0.5, r, 1, (x, _, z) => (y === 2 || y === 7 ? 0x8b95ad : (x + z * 2) % 3 ? C.wood : C.woodL)); } v.cyl(-0.5, 9, -0.5, 3.2, 1, C.wood2); return v; };
    const B = [0, 1, 2, 3].map(i => S.vox('barrel', brl, { s: H / 10, anchor: [0, 0, 0] }, X(i), 0, Z)), star = S.mesh('item:star:yellow', 1.5, X(s), 0.9, Z, { fit: 'max', mat: MAT.holo }), signs = L.map((r, i) => { const g = S.add(new THREE.Group(), X(i), 0, 3.4); const m = S.plate(r, 1.55); m.position.y = 1.2; g.add(m, vmesh('signb', () => new Vox().box(-3, 0, -2, 6, 1, 4, C.woodL).box(-1, 1, -1, 2, 1, 2, C.wood2), { s: 0.2, anchor: [0, 0, 0] })); g.visible = false; return g; });
    // 每次操作前的“槽位→木桶”映射
    const maps = [[0, 1, 2, 3]]; ops.forEach(o => { const m = maps.at(-1).slice(); if (o.t !== 'fake') [m[o.i], m[o.j]] = [m[o.j], m[o.i]]; maps.push(m); });
    ops.forEach((o, k) => { S.on(T0 + k * O + 0.02, () => S.sfx(o.t === 'stack' ? 'jump' : 'whoosh')); if (o.t === 'fake') S.on(T0 + (k + 0.45) * O, () => { S.sfx('kick'); S.spark((X(o.i) + X(o.j)) / 2, 1.4, Z + 1, [0xffffff, 0xffd34a], 12); }); }); const tE = T0 + ops.length * O; S.on(tE + 0.1, () => { signs.forEach(g => (g.visible = true)); S.sfx('pop'); });
    return {
      show(t) {
        const lift = t < 0.9 ? 0 : 1; const up = 2.6 * smooth(seg(t, 0.15, 0.45)) * (1 - smooth(seg(t, 1.05, 1.45))); star.visible = t < 1.6; star.rotation.y = t * 3; star.position.y = 0.9 + Math.sin(t * 6) * 0.1; void lift;
        const k = clamp(Math.floor((t - T0) / O), -1, ops.length), m = maps[clamp(k, 0, ops.length)]; m.forEach((b, i) => { B[b].position.set(X(i), i === s && t < T0 ? up : 0, Z); B[b].rotation.set(0, 0, 0); }); S.crowd.begin(); const gob = (x, z, i, w) => S.crowd.add({ skin: 'goblin', color: i ? 'purple' : 'red', s: 1.25, x, y: w ? Math.abs(Math.sin(step(t, 15) * 18)) * 0.25 : Math.abs(Math.sin(step(t, 15) * 5 + i)) * 0.2, z, ry: 0, al: w ? 1.6 : Math.sin(step(t, 15) * 6) * 0.5 + 0.6, ar: w ? 1.6 : 0.4, leg: w ? Math.sin(step(t, 15) * 26) : 0, head: Math.sin(t * 3 + i) * 0.4 });
        if (k >= 0 && k < ops.length) {
          const o = ops[k], u = (t - T0 - k * O) / O, e = inOut(clamp(u / 0.92)), a = B[m[o.i]], b = B[m[o.j]], xi = X(o.i), xj = X(o.j);
          if (o.t === 'swap') { a.position.set(lerp(xi, xj, e), 0, Z + arc(e) * 1.9); b.position.set(lerp(xj, xi, e), 0, Z - arc(e) * 1.9); }
          else if (o.t === 'stack') { const p1 = smooth(seg(u, 0, 0.3)), p2 = inOut(seg(u, 0.3, 0.68)), p3 = smooth(seg(u, 0.68, 0.96)); b.position.set(lerp(xj, xi, p2), 0, Z); a.position.set(p3 > 0 ? lerp(xi, xj, p3) : lerp(lerp(xi, xj, p1), xi, p2), H * p1 * (1 - inQ(p3)) + arc(p1 < 1 ? p1 : p3) * 0.9, Z); }
          else { const c = arc(clamp(u / 0.92)), mid = (xi + xj) / 2, r = 1.25; a.position.x = lerp(xi, mid - r, Math.min(1, c * 1.15)); b.position.x = lerp(xj, mid + r, Math.min(1, c * 1.15)); if (u > 0.42 && u < 0.6) a.rotation.z = b.rotation.z = Math.sin(u * 90) * 0.07; }
          gob(a.position.x, a.position.z - 1.5, 0, 1); gob(b.position.x, b.position.z - 1.5, 1, 1);
        } else { gob(-7.6, -1.8, 0, 0); gob(7.6, -1.8, 1, 0); } S.crowd.end();
        if (t > tE) signs.forEach((g, i) => g.scale.setScalar(Math.max(0.01, outBack(seg(t, tE + 0.1 + i * 0.05, tE + 0.4 + i * 0.05)))));
      },
      reveal(t) { if (!this.i) { this.i = 1; S.onReveal(0.45, () => { B.forEach((b, i) => { b.visible = false; S.debris.burst(b.position.x, 1.2, Z, [C.wood, C.woodL, 0x8b95ad], 22, { speed: 6, s: 0.34, floor: 0, life: 3 }); void i; }); star.visible = true; star.position.set(X(end), 0.9, Z); S.sfx('smash'); }); S.onReveal(0.7, () => S.spot(X(end), 2, Z)); S.onReveal(1.5, () => { S.spark(X(end), 4.4, Z, [0xffd34a, 0xffffff, 0xff8a24], 50, { speed: 10, s: 0.24 }); S.sfx('win'); }); } const k = outC(seg(t, 0.6, 1.5)); star.position.y = 0.9 + k * 3.4; star.scale.setScalar(1.5 + k * 1.1); star.rotation.y = t * 4; signs.forEach((g, i) => g.scale.setScalar(i === end ? 1.15 + Math.abs(Math.sin(t * 6)) * 0.15 : 1 - 0.3 * seg(t, 0.8, 1.2))); S.fire(S.rcues, t); },
    };
  },
  forge(S, q) {
    const { ref, beats, gap } = q.data, T0 = 0.7, col = TINT[ref.split(':')[2]]; S.cam({ pitch: 0.28 });
    S.vox('anvil', () => new Vox().box(-3, 0, -2, 6, 2, 4, 0x3a3d55).box(-2, 2, -1, 4, 2, 2, 0x4b4f66).box(-5, 4, -2, 9, 2, 5, 0x6a748f).box(-7, 5, -1, 2, 1, 3, 0x6a748f), { s: 0.34, anchor: [0, 0, 0.5] }, -0.4, 0, 0.6); const blade = S.vox('blade', () => new Vox().box(-6, 0, -1, 9, 1, 2, 0xff5a2a, { g: 0.7 }).box(-7, 0, 0, 1, 1, 1, 0xff8a3a, { g: 0.8 }).box(3, 0, -2, 1, 1, 4, 0xffc933).box(4, 0, -1, 3, 1, 2, C.wood2), { s: 0.26, anchor: [0, 0, 0] }, -0.6, 2.06, 0.7);
    S.vox('furnace', () => { const v = new Vox(); v.box(0, 0, 0, 11, 12, 7, (x, y, z) => ((x + y * 2 + z) % 4 ? 0x8a5a50 : 0x74493f)).cut(3, 1, 5, 5, 5, 2).box(3, 1, 4, 5, 5, 1, (x, y) => (y < 4 ? 0xff7a2a : 0xffc53d), { g: 0.8 }).box(3, 12, 1, 5, 8, 5, 0x6a5560); return v; }, { s: 0.42 }, -6.6, 0, -1.8); const pk = S.vox('bucketw', () => new Vox().cyl(0, 0, 0, 3.4, 5, 0x9fabc0).cyl(0, 4, 0, 2.6, 1, 0x4a8cf7), { s: 0.3 }, 6.6, 0, 1.8); void pk;
    const ham = S.add(new THREE.Group(), 1.95, 2.5, 1.0); ham.add(vmesh('smh', () => new Vox().box(-1, 0, -1, 1, 8, 1, C.woodL).box(-4, 8, -3, 7, 5, 5, 0x7b87a5).box(-5, 8, -3, 1, 5, 5, 0xc3c9e0).box(3, 8, -3, 1, 5, 5, 0xc3c9e0), { s: 0.24, anchor: [-0.5, 0, -0.5] })); const pops = [];
    const ANG = { hit: 1.72, smoke: 1.72, toe: 2.62, sweat: -0.35 }; beats.forEach((b, i) => S.on(T0 + (i + 0.62) * gap, () => {
      if (b === 'hit') { S.spark(-0.7, 2.4, 1, [col[0], col[2], 0xffffff], 22, { speed: 8, s: 0.2 }); const m = S.mesh(ref, 1.7, -0.7, 3, 1.2, { fit: 'max', mat: MAT.holo }); m.userData.b = S.t; pops.push(m); S.sfx('clang'); S.view.shake = 0.12; }
      if (b === 'smoke') { S.poof(-0.7, 2.5, 1, [0x6a748f, 0xaab4ca, 0x4b4f66], 16); S.sfx('thud'); } if (b === 'toe') { S.sfx('hurt'); for (let k = 0; k < 3; k++) { const m = S.mesh('item:heart:red', 0.7, 1.4 + (k - 1) * 0.6, 1 + (k % 2) * 0.4, 1.7, { fit: 'max' }); m.userData.b = S.t; pops.push(m); } } if (b === 'sweat') S.sfx('whoosh');
    }));
    const upd = t => { const i = clamp(Math.floor((t - T0) / gap), -1, beats.length), u = (t - T0) / gap - i, b = beats[i], on = !!b; let a = -0.35, toe = 0, wipe = 0; if (on) { const tg = ANG[b], rest = i > 0 ? (beats[i - 1] === 'sweat' ? -0.35 : ANG[beats[i - 1]] * 0.0 - 0.1) : -0.35; a = u < 0.45 ? lerp(rest, -0.5, smooth(u / 0.45)) : u < 0.62 ? lerp(-0.5, tg, inQ((u - 0.45) / 0.17)) : b === 'sweat' ? -0.35 : lerp(tg, -0.1, smooth(seg(u, 0.72, 1))); if (b === 'sweat') wipe = arc(clamp(u)); if (b === 'toe' && u > 0.62) toe = arc(seg(u, 0.62, 1)); }
      ham.rotation.z = a; const f = step(t, 16); S.crowd.begin(); S.crowd.add({ skin: 'dwarf', color: 'blue', s: 2.05, x: 2.6, y: toe * 0.9, z: 0.4, ry: -0.75, ar: 1.2 + clamp(-a + 0.6, -0.6, 1.2) * 0.9, al: wipe * 2.7, head: wipe * Math.sin(f * 20) * 0.5 + toe * Math.sin(f * 40), leg: toe * 1.2 }); S.crowd.end(); if (toe) ham.position.y = 2.5 + toe * 0.9; else ham.position.y = 2.5; blade.material = MAT.vox; for (const m of pops) { const k = S.t - m.userData.b; m.visible = k < 0.62; m.position.y += 0.05; m.scale.setScalar((m.userData.ref.includes('heart:red') && m.userData.ref !== ref ? 0.7 : 1.7) * outBack(seg(k, 0, 0.16)) * (1 - seg(k, 0.45, 0.62)) + 0.001); } };
    return {
      show: upd,
      reveal(t) { if (!this.i) { this.i = 1; pops.forEach(m => (m.visible = false)); pops.length = 0; const n = q.right.n, per = n > 5 ? Math.ceil(n / 2) : n, row = Array.from({ length: n }, (_, i) => { const r = (i / per) | 0, k = r ? n - per : per; const m = S.mesh(ref, 1.6, ((i % per) - (k - 1) / 2) * 2.3 , n > 5 ? (r ? 3.4 : 5.7) : 4.6, 2.4, { fit: 'max', mat: MAT.holo }); m.scale.setScalar(0.001); S.onReveal(0.5 + i * 0.18, () => { m.scale.setScalar(1.6); S.sfx('clang'); }); return m; }); row.forEach((m, i) => S.onReveal(0.55 + i * 0.18, () => { const last = i === n - 1, d = S.num(i + 1, m.position.x + 0.55, m.position.y - 0.7, 3.3, last ? 1.2 : 0.8, last ? '0xffd23d' : '0xffffff'); d.userData.pop = 0; (S.extras ||= []).push(d); S.spark(m.position.x, m.position.y, 2.6, [col[0], 0xffffff], 9); })); S.crowd.begin(); S.crowd.end(); ham.visible = false; } S.fire(S.rcues, t); },
    };
  },
  wall(S, q) {
    const { W, H, b1, b2, dir, ref } = q.data, u = Math.min(1.45, 5.8 / H, 7.6 / W); S.cam({ pitch: 0.1 });
    const tt = S.vox('ttable', () => new Vox().cyl(0, 0, 0, 9.4, 1, (x, y, z) => ((x + z) & 1 ? 0xf0f2ff : 0xd3d9f2)).cyl(0, 1, 0, 8.4, 1, (x, y, z) => (Math.hypot(x, z) > 7.4 ? 0xffc53d : 0x8b7bf0)), { s: 0.42 }, 0, 0, 0);
    const g = S.add(new THREE.Group(), 0, 0.84, 0), cu = []; const put = (x, y, z) => { const m = mesh(ref, u * 0.98); m.position.set((x - (W - 1) / 2) * u, (y + 0.5) * u, (0.9 - z) * u); g.add(m); cu.push(m); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, 0); b1.forEach((h, x) => { for (let y = 0; y < h; y++) put(x, y, 1); }); b2.forEach((h, x) => { for (let y = 0; y < h; y++) put(x, y, 2); }); S.on(1.9, () => S.sfx('whoosh'));
    return {
      show(t) { g.rotation.y = dir * inOut(seg(t, 1.8, 4.5)) * TAU; g.position.y = 0.84 + outBounce(seg(t, 0, 0.6)) * 0 ; cu.forEach((m, i) => { const k = outBack(seg(t, i * 0.012, i * 0.012 + 0.3)); m.scale.setScalar(u * 0.98 * Math.max(0.01, k)); }); },
      reveal(t) {
        if (!this.i) { this.i = 1; S.cam({ pitch: 0.95 }); const n = cu.length, per = 6; cu.forEach((m, i) => { const r = (i / per) | 0, rows = Math.ceil(n / per), k = r === rows - 1 ? n - per * r : per; m.userData.a = m.position.clone(); m.userData.z = new THREE.Vector3(((i % per) - (k - 1) / 2) * 1.55 - 0.9, 0.3, (r - (rows - 1) / 2) * 1.6 + 1.2); S.onReveal(1.5 + i * (1.7 / n), () => { m.userData.j = S.t; S.sfx('count', i % 12); }); }); const big = S.num(n, 5.9, 1.1, 1.6, 1.9, '0xffd23d'); big.visible = false; S.onReveal(3.3, () => { big.visible = true; big.userData.pop = 0; (S.extras ||= []).push(big); S.sfx('win'); S.spark(5.9, 1.4, 1.6, undefined, 30); }); }
        g.rotation.y = 0.75 * (1 - inOut(seg(t, 0.7, 1.4))) * smooth(seg(t, 0, 0.4)); const e = inOut(seg(t, 0.7, 1.4)); cu.forEach((m, i) => { m.position.lerpVectors(m.userData.a, m.userData.z, e); m.position.y += arc(e) * 1.5 * (1 + (i % 3) * 0.3) + (m.userData.j ? arc(seg(S.t, m.userData.j, m.userData.j + 0.25)) * 0.6 : 0); m.scale.setScalar(lerp(u * 0.98, 0.82, e)); tt.visible = e < 0.3; m.material = m.userData.j ? MAT.holo : MAT.vox; }); S.fire(S.rcues, t);
      },
    };
  },
  pinball(S, q) {
    const { L, el, path, end, R, s } = q.data, X = l => (l - 1.5) * 3.3, Y = y => 6.35 - y * 0.9; S.cam({ pitch: 0.12, y: 0.1 });
    S.vox('pboard', () => { const v = new Vox(); v.box(0, 0, 0, 34, 19, 1, (x, y) => ((x + y) % 2 ? 0x2f3a78 : 0x344184)); for (let l = 0; l < 4; l++) for (let y = 4; y < 19; y++) if (y % 2) v.box(4 + l * 8, y, 1, 1, 1, 1, 0x5f72c8); v.box(-1, 0, 0, 1, 19, 3, C.gold).box(34, 0, 0, 1, 19, 3, C.gold); for (let i = 0; i < 5; i++) v.box(i * 8 + 0 + (i ? 0 : 0), 0, 1, 1, 4, 3, C.woodL); return v; }, { s: 0.413, anchor: [16.5 + 0, 0, 0] }, 0, 0.02, -1.4);
    L.forEach((r, i) => S.add(S.plate(r, 1.35), X(i), 0.8, 0.5));
    const EL = el.map(e => { const g = S.add(new THREE.Group(), X(e.x), Y(e.y), -0.3); if (e.type === 'diag') { const m = vmesh('diag', () => new Vox().box(-4, 0, -1, 8, 1, 3, 0xffc53d).box(-4, 1, -1, 8, 1, 3, 0xfff0b0).box(-5, 0, -1, 1, 3, 3, 0xff8a24), { s: 0.21, anchor: [0, 0.5, 0.5] }); m.rotation.z = -0.62; g.add(m); g.scale.x = e.d; } else { const m = vmesh('glove', () => { const v = new Vox(); v.box(-5, 0, 0, 2, 5, 4, 0x6a748f); for (let i = 0; i < 3; i++) v.box(-3 + i, 1 + (i % 2), 1, 1, 3 - (i % 2) * 1, 2, 0xc3c9e0); v.box(0, 0, 0, 5, 5, 4, 0xff3f4f).box(1, 5, 1, 3, 1, 2, 0xff3f4f).box(4, 1, 0, 1, 3, 4, 0xff8a8a); return v; }, { s: 0.21, anchor: [0.5, 2.5, 2] }); m.position.x = -0.25; g.add(m); g.scale.x = Math.sign(e.d); g.userData.far = Math.abs(e.d) > 1; if (g.userData.far) m.scale.setScalar(1.22); } g.userData.e = e; return g; });
    EL.forEach(g => g.children.forEach(m => { if (g.scale.x < 0) { m.material = DS; } }));
    const ball = S.mesh('item:ball:red', 1.15, X(s), 7.45, 0.1, { fit: 'max', mat: MAT.metal }), clouds = Array.from({ length: 11 }, (_, i) => { const m = S.vox('pcloud' + (i % 2), () => { const v = new Vox(), w = 0xe9f0ff; v.box(-6, 0, -1, 12, 3, 3, w).box(-4, 3, -1, 7, 2, 3, w).box(-3, -1, -1, 7, 1, 3, 0xc9d6f5); if (i % 2) v.box(2, 3, 0, 3, 1, 2, w).box(-8, 0, 0, 2, 2, 2, w); return v; }, { s: 0.42, anchor: [0, 1.5, 0] }, 30, 0, 1.6 + (i % 3) * 0.45); m.userData.p = [((i % 4) - 1.5) * 3.7 + (i > 3 && i < 8 ? 0.8 : 0), 2.75 + ((i / 4) | 0) * 1.35]; return m; });
    S.on(3.0, () => S.sfx('whoosh')); const cl = (a, t) => clouds.forEach((m, i) => { const d = i % 2 ? 1 : -1; m.position.x = m.userData.p[0] + d * 22 * a; m.position.y = m.userData.p[1] + Math.sin(t * 1.3 + i) * 0.12; });
    const row = 0.44, tm = path.map(p => 0.9 + (p[0] + 1) * row); let last = 0;
    return {
      show(t) { cl(1 - outC(seg(t, 2.8 , 3.7)), t); ball.position.y = 7.45 + Math.abs(Math.sin(t * 4)) * 0.18; ball.rotation.y = Math.sin(t * 2) * 0.4; EL.forEach((g, i) => { if (g.userData.e.type === 'glove') g.children[0].position.x = -0.25 + Math.max(0, Math.sin(t * 5 + i)) * 0.12; }); },
      reveal(t) {
        if (!this.i) { this.i = 1; path.forEach((p, i) => { const e = el.find(e => e.y === p[0] && e.x === p[1]); if (e) S.onReveal(tm[i], () => { S.sfx(e.type === 'glove' ? 'punch' : 'ping', i); const g = EL.find(g => g.userData.e === e); g.userData.hit = S.t; S.spark(X(p[1]), Y(p[0]) + 0.5, 0.5, undefined, e.type === 'glove' ? 24 : 9); if (e.type === 'glove') S.view.shake = 0.25; }); }); S.onReveal(tm.at(-1) + 0.35, () => { S.sfx('win'); S.spark(X(end), 1.4, 0.8, undefined, 40); S.spot(X(end), 1, 0); }); } S.fire(S.rcues, t);
        cl(inOut(seg(t, 0, 0.7)), t); let i = 1; while (i < path.length - 1 && t > tm[i]) i++; const k = clamp((t - tm[i - 1]) / (tm[i] - tm[i - 1])), a = path[i - 1], b = path[i], side = a[1] !== b[1], fin = seg(t, tm.at(-1), tm.at(-1) + 0.3); ball.position.set(lerp(X(a[1]), X(b[1]), k), lerp(a[0] < 0 ? 7.45 : Y(a[0]) + 0.62, Y(b[0]) + 0.62, side ? k : inQ(k)) + (side ? arc(k) * (Math.abs(a[1] - b[1]) > 1 ? 0.9 : 0.35) : 0) - fin * 0.55, 0.15 + fin * 0.9); if (fin >= 1) ball.position.y += Math.abs(Math.sin((t - tm.at(-1)) * 6)) * 0.5 + 0.9; ball.rotation.z = -ball.position.x * 1.2; last = t; void last; void R;
        for (const g of EL) if (g.userData.hit) { const w = S.t - g.userData.hit; if (g.userData.e.type === 'glove') g.children[0].position.x = -0.25 + Math.exp(-w * 5) * 1.5; else g.children[0].rotation.z = -0.62 + Math.exp(-w * 7) * Math.sin(w * 40) * 0.3; }
      },
    };
  },
  domino(S, q) {
    const { L, dud, decoy, glassAt, gapAt, bend, hue } = q.data, Z = i => (i - 1.5) * 1.95 + 0.3, N = 9, X = j => -5.0 + j * 1.1; S.cam({ pitch: 0.66 });
    const dv = c => vmesh('dom' + c, () => new Vox().box(0, 0, 0, 2, 7, 5, (x, y, z) => (y === 6 || y === 0 || z === 0 || z === 4 ? TINT[c][1] : TINT[c][0])).box(0, 2, 2, 2, 1, 1, 0xffffff).box(0, 4, 2, 2, 1, 1, 0xffffff), { s: 0.23, anchor: [2, 0, 2.5] });
    const rows = L.map((r, i) => Array.from({ length: N }, (_, j) => { const isB = i === decoy && j === gapAt, m = isB ? mesh('cre:bird', 1.15) : dv(hue[i]); if (isB) m.rotation.y = Math.PI / 2 - 0.5; S.add(m, X(j), 0, Z(i) + Math.sin(j * 0.7) * bend[i]); m.userData.b = isB; return m; }));
    const glass = S.vox('gls', () => new Vox().box(0, 0, 0, 1, 7, 5, 0xbfefff), { s: 0.27, anchor: [0.5, 0, 2.5] }, X(glassAt) + 0.33, 0, Z(dud) + Math.sin(glassAt * 0.7) * bend[dud], GLASS2); glass.renderOrder = 4;
    const bombs = L.map((r, i) => S.mesh('item:bomb:red', 1.55, 5.0, 0.8, Z(i), { fit: 'max' })), lab = L.map((r, i) => { const m = S.add(S.plate(r, 1.35), 6.65, 0.95, Z(i)); m.rotation.x = -0.25; return m; });
    const big = S.vox('bigdom', () => new Vox().box(0, 0, 0, 1, 6, 28, (x, y, z) => (y === 0 || y === 5 ? 0xd9dcf2 : 0xffffff)), { s: 0.25, anchor: [1, 0, 14] }, -6.2, 0, 0.3), hand = S.vox('hand', () => new Vox().box(-8, 0, -2, 4, 4, 5, 0x3a82f7).box(-4, 0, -2, 5, 4, 5, C.skin).box(1, 2, -1, 4, 2, 2, C.skin).box(-3, 4, 0, 3, 1, 2, C.skin2), { s: 0.24, anchor: [5, 2, 0] }, -9, 1.4, 0.3);
    const T1 = 5.2; S.on(T1, () => { S.sfx('kick'); S.view.flash = 0.12; });
    return {
      show(t) { const p = smooth(seg(t, T1 - 0.7, T1)); hand.position.x = -9.6 + p * 3.1 + Math.sin(t * 4) * 0.12 * (1 - p); big.rotation.z = -0.24 * inQ(seg(t, T1 - 0.1, T1 + 0.05)); const pi = Math.floor(t * 2.2) % 4; bombs.forEach((b, i) => { b.rotation.z = i === pi && t < T1 ? Math.sin(t * 22) * 0.08 : 0; }); rows[decoy][gapAt].position.y = Math.abs(Math.sin(t * 4)) * 0.12; lab.forEach((m, i) => (m.rotation.y = Math.sin(t * 1.6 + i) * 0.3)); },
      reveal(t) {
        if (!this.i) { this.i = 1; L.forEach((_, i) => { const tb = 0.75 + N * 0.13 + i * 0.16; if (i === dud) { S.onReveal(0.75 + glassAt * 0.13, () => { S.sfx('ping'); S.spark(glass.position.x, 1.4, Z(i), [0xbfefff, 0xffffff], 14); }); return; } S.onReveal(tb, () => { S.boom(5.0, 1, Z(i)); bombs[i].visible = false; lab[i].userData.bye = S.t; }); }); S.onReveal(0.4, () => S.sfx('roll')); S.onReveal(2.9, () => { S.spot(5.8, 0.8, Z(dud)); S.sfx('win'); const m = S.mesh('item:check:green', 1.3, 5.8, 2.6, Z(dud) + 0.2, { fit: 'max' }); m.userData.pop = 0; (S.extras ||= []).push(m); }); }
        S.fire(S.rcues, t); hand.position.x = -6.5 - outC(seg(t, 0.4, 1)) * 5; big.rotation.z = -0.24 - 1.05 * inQ(seg(t, 0.3, 0.6));
        rows.forEach((r, i) => r.forEach((m, j) => { if (i === dud && j > glassAt) return; const k = seg(t, 0.7 + j * 0.13, 0.95 + j * 0.13), mx = i === dud && j === glassAt ? 0.32 : j === N - 1 ? 1.1 : 1.16; if (m.userData.b) { m.rotation.set(0, Math.PI / 2, 0); m.rotation.x = 0; m.rotation.z = -1.3 * inQ(k); } else m.rotation.z = -mx * inQ(k); })); lab.forEach(m => { if (m.userData.bye) { const u = S.t - m.userData.bye; m.position.y = 0.8 + u * 9 - u * u * 8; m.position.x = 6.65 + u * 3; m.rotation.z = u * 8; m.visible = u < 1.6; } });
        if (t > 2.2) bombs[dud].rotation.z = Math.sin(t * 9) * 0.06;
      },
    };
  },
  balance(S, q) {
    const { eq, w, size } = q.data; S.cam({ pitch: 0.3 });
    const mk = (e, x, t0) => {
      S.vox('swpost', () => new Vox().box(-4, 0, -3, 8, 1, 6, 0x4b4f66).box(-2, 1, -2, 4, 1, 4, 0x6a748f).box(-1, 2, -1, 2, 6, 2, 0xffc53d).box(-1, 8, -1, 2, 1, 2, 0xff5a5a), { s: 0.32, anchor: [0, 0, 0] }, x, 0, 0.4); const b = S.add(new THREE.Group(), x, 2.75, 0.4); b.add(vmesh('swbeam', () => new Vox().box(-12, 0, -3, 24, 1, 6, (x) => (Math.abs(x + 0.5) > 10.6 ? 0xff8a24 : Math.abs(x + 0.5) < 2 ? 0x6a748f : 0xcfd6ee)), { s: 0.3, anchor: [0, 0, 0] })); const its = [];
      e.forEach((side, k) => { const s = k ? 1 : -1, ms = side.map(r => { const m = mesh(r, size[r], { fit: 'max' }); b.add(m); return m; }), n = ms.length; ms.forEach((m, i) => { const h = size[side[i]]; let X = 2.05, Y = 0.33 + h / 2; if (n === 2) X = 1.25 + i * 1.45; if (n >= 3) { if (i < 2) X = 1.25 + i * 1.5; else { X = 2.0; Y = 0.33 + size[side[0]] * 0.95 + h / 2; } } m.userData = { ...m.userData, X: s * X, Y, at: t0 + k * 0.95 + i * 0.22 }; S.on(m.userData.at + 0.3, () => S.sfx('drop')); its.push(m); }); });
      const sign = S.num('=', x, 5.7, 0.6, 1.2, '0x7dff8a'); sign.visible = false; S.on(t0 + 2.1, () => { sign.visible = true; sign.userData.pop = 0; (S.extras ||= []).push(sign); S.sfx('pop'); }); return { b, its, t0, all: [b, sign] };
    }; const A = mk(eq[0], -4.0, 0.3), B = mk(eq[1], 4.0, 3.3);
    const upd = t => [A, B].forEach(o => { const u = t - o.t0, l = seg(u, 0.3, 0.55), r = seg(u, 1.25, 1.5), osc = u > 1.4 ? Math.exp(-(u - 1.4) * 4) * Math.sin((u - 1.4) * 15) * 0.1 : 0; o.b.rotation.z = 0.2 * outBounce(l) * (1 - outBack(r)) + osc; o.its.forEach(m => { const k = seg(t, m.userData.at, m.userData.at + 0.3); m.visible = k > 0; m.position.set(m.userData.X, m.userData.Y + 6 * (1 - inQ(k)), 0); }); });
    return {
      show: upd,
      reveal(t) {
        if (!this.i) { this.i = 1; S.lvl.children.slice().forEach(c => (c.visible = false)); S.poof(0, 3, 1, undefined, 30, { speed: 10 }); const W = q.options.map(o => o.refs.reduce((s, r) => s + w[r], 0)), mx = Math.max(...W); this.P = q.options.map((o, i) => { const x = (i - 1.5) * 3.95, g = S.add(new THREE.Group(), x, 9, 0.4), ped = vmesh('ped' + i, () => new Vox().box(-5, 0, -4, 10, 2, 8, TEAM[i]).box(-4, 2, -3, 8, 1, 6, 0xf0f2ff), { s: 0.36, anchor: [0, 0, 0] }), sp = S.vox('pspr', () => { const v = new Vox(); for (let k = 0; k < 8; k++) v.box(-2 + (k % 2), k, -2 + (k % 2), 4 - (k % 2) * 2, 1, 4 - (k % 2) * 2, k % 2 ? 0x7b87a5 : 0xc3c9e0); return v; }, { s: 0.36, anchor: [0, 0, 0] }, x, 0, 0.4); g.add(ped); o.refs.forEach((r, k) => { const m = mesh(r, 1.45, { fit: 'max' }), n = o.refs.length; m.position.set(n === 1 ? 0 : k < 2 ? (k - 0.5) * 1.6 : n === 3 ? 0 : (k - 2.5) * 1.6, 1.08 + 0.75 + (k > 1 ? 1.45 : 0), 0); g.add(m); }); return { g, sp, k: W[i] / mx, w: W[i] }; });
          S.onReveal(1.5, () => { const i = W.indexOf(mx); S.boom((i - 1.5) * 3.95, 0.4, 1.4); S.spot((i - 1.5) * 3.95, 1.6, 0.4); S.sfx('win'); this.P.forEach((p, j) => { const d = S.num(p.w, p.g.position.x, 0, 2.6, j === i ? 1.6 : 1.1, j === i ? '0xffd23d' : '0xffffff'); d.position.y = Math.max(0.9, 0.8); d.userData.pop = 0; (S.extras ||= []).push(d); }); }); }
        const H = 3.6; this.P.forEach((p, i) => { const drop = inQ(seg(t, 0.2 + i * 0.05, 0.6 + i * 0.05)), sq = outElastic(seg(t, 0.6 + i * 0.05, 1.9)), y = lerp(12, H, drop) - (H - 0.05) * p.k ** 1.6 * (p.k === 1 ? inQ(seg(t, 0.7, 1.5)) : sq * 0.95); p.g.position.y = Math.max(0.05, y); p.sp.scale.y = Math.max(0.02, Math.min(H, p.g.position.y) / (8 * 0.36)); }); S.fire(S.rcues, t);
      },
    };
  },
  fit(S, q) {
    const { piece, dir, color } = q.data, main = color.split(':')[0], u = 1.55, g = S.add(new THREE.Group(), 0, 3.7, 0.2), hole = new Set(piece.map(c => c.join(''))), P = c => c.map(v => (v - 1) * u); S.cam({ pitch: 0.36 }); const y0 = dir[0] ? -dir[0] * 0.95 : -0.55;
    S.vox('fbase', () => new Vox().cyl(0, 0, 0, 7.4, 1, 0xffc53d).cyl(0, 1, 0, 6.4, 1, 0x8b7bf0).cyl(0, 2, 0, 2.6, 1, 0xd3d9f2), { s: 0.34 }, 0, 0, 0.2);
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) if (!hole.has('' + x + y + z)) { const m = mesh('unit:0xaab6d6', u * 0.985, { fit: 'raw', mat: MAT.metal }); m.position.set(...P([x, y, z])); g.add(m); }
    const pc = new THREE.Group(); piece.forEach(c => { const m = mesh(`unit:${cellColor(color, c)}`, u * 0.975, { fit: 'raw' }); m.position.set(...P(c)); pc.add(m); }); pc.visible = false; g.add(pc);
    // 缺口内壁微光，帮助手机小屏看清凹陷
    piece.forEach(c => { const m = mesh('unit:0x5fd0ff', u * 0.3, { fit: 'raw', mat: MAT.glass }); m.position.set(...P(c)); m.castShadow = false; m.userData.gl = 1; g.add(m); }); const gl = g.children.filter(m => m.userData.gl);
    return {
      show(t) { g.scale.setScalar(Math.max(0.01, outBack(seg(t, 0, 0.5)))); g.rotation.y = y0 + Math.sin(t * 0.95) * 0.62; g.rotation.x = Math.sin(t * 0.6) * 0.1; g.position.y = 3.75 + Math.sin(t * 1.5) * 0.1; gl.forEach(m => m.scale.setScalar(u * (0.2 + 0.1 * Math.sin(t * 5)))); },
      reveal(t) { if (!this.i) { this.i = 1; this.r = g.rotation.y; gl.forEach(m => (m.visible = false)); pc.visible = true; S.sfx('whoosh'); S.onReveal(1.25, () => { S.sfx('snap'); S.view.flash = 0.18; S.view.shake = 0.3; S.spark(0, 3.7, 1.5, [TINT[main][0], 0xffffff], 44, { speed: 11, s: 0.24 }); }); S.onReveal(1.6, () => { S.spot(0, 3.5, 0); S.sfx('win'); }); } S.fire(S.rcues, t); const k = t < 0.8 ? 1 - outC(seg(t, 0, 0.8)) * 0.6 : 0.4 * (1 - inQ(seg(t, 0.9, 1.25))); pc.position.set(dir[0] * k * 12, dir[1] * k * 12, dir[2] * k * 12); g.rotation.set(0, t < 1.4 ? lerp(this.r, y0, smooth(seg(t, 0, 0.8))) : y0 + inOut(seg(t, 1.4, 4.2)) * TAU, 0); g.scale.setScalar(1 + 0.12 * arc(seg(t, 1.25, 1.55))); },
    };
  },
  shadow(S, q) {
    const { stack, layers } = q.data, HH = { boar: 2.3, cow: 2.7, pig: 2.2, sheep: 2.3, penguin: 1.9, frog: 1.7, chick: 1.8, rabbit: 2.2 }; S.cam({ pitch: 0.12 });
    const cloth = S.vox('cloth', () => new Vox().box(0, 0, 0, 24, 15, 1, 0xffd79a, { g: 0.55 }), { s: 0.58, anchor: [12, 0, 1] }, 0, 0.3, 0.6, (S.cm ||= makeVox({ glow: 1, bevel: 0.06 }))); cloth.castShadow = false; const fr = S.vox('cframe', () => new Vox().box(0, 0, 0, 27, 1, 1, C.wood2).box(0, 16, 0, 27, 1, 1, C.gold).box(0, 1, 0, 1, 15, 1, C.wood).box(26, 1, 0, 1, 15, 1, C.wood), { s: 0.56, anchor: [13.5, 0, 0.5] }, 0, 0, 0.7);
    const flat = S.add(new THREE.Group(), 0, 0.5, 0.66), real = S.add(new THREE.Group(), 0, 0, -0.6); flat.scale.z = 0.004; let y = 0; const lay = layers.map((c, i) => { const h = Math.max(...stack.filter(s => s.y === i).map(s => HH[s.sp])), o = y; y += h * 0.9; return o; }), k = Math.min(1.6, 6.6 / y);
    const items = stack.map(s => { const h = HH[s.sp], a = mesh('cre:' + s.sp, h, { mat: MAT.black, shadow: false }), b = mesh('cre:' + s.sp, h); const x = (s.k - (s.c - 1) / 2) * 1.75 + s.j; for (const m of [a, b]) { m.position.set(x, lay[s.y], 0); m.rotation.y = s.flip * (Math.PI / 2 - 0.12); } b.position.z = s.k * 0.1; flat.add(a); real.add(b); return { s, a, b, x }; }); flat.scale.x = flat.scale.y = k; real.scale.setScalar(k); real.visible = false; S.on(0, () => { S.darkTo = 0.55; });
    for (const g of [2, 4.4]) S.on(g, () => S.sfx('whoosh'));
    return {
      show(t) { const w = [2, 4.4, 8.6, 12].reduce((a, g) => a + arc(seg(t, g, g + 0.75)), 0), f = 1 + Math.sin(t * 13) * 0.04 + Math.sin(t * 31) * 0.03 - w * 0.25; S.cm.userData.u.uGlowK.value = 0.95 * f; items.forEach(({ s, a, x }) => { a.position.x = x + Math.sin(t * 2.2 + s.y) * 0.05 + w * ((s.y % 2 ? 0.55 : -0.35) + (s.k - (s.c - 1) / 2) * 0.75); a.position.y = lay[s.y] + w * s.y * 0.16 + Math.abs(Math.sin(t * 3 + s.k)) * 0.03; }); },
      reveal(t) { if (!this.i) { this.i = 1; S.sfx('whoosh'); S.darkTo = 0; S.onReveal(0.35, () => { flat.visible = false; real.visible = true; S.sfx('tada'); S.poof(0, 3, 1, undefined, 26, { speed: 9 }); }); S.onReveal(0.5, () => S.spot(0, 2.6, -0.4)); items.forEach((o, i) => S.onReveal(1 + i * 0.32, () => { o.j = S.t; const l = i === items.length - 1, d = S.num(i + 1, o.b.position.x * k + 0.7 * (o.s.k ? 1 : -1) * (o.s.c > 1 ? 1 : 1.4), (lay[o.s.y] + 0.9) * k, 1.6, l ? 1.3 : 0.9, l ? '0xffd23d' : '0xffffff'); d.userData.pop = 0; (S.extras ||= []).push(d); S.sfx('count', i); })); } S.fire(S.rcues, t); const f = inQ(seg(t, 0.1, 0.6)); cloth.position.y = 0.3 - 11 * f; cloth.visible = f < 1; fr.position.y = 14 * inQ(seg(t, 0.3, 0.9)); items.forEach(({ s, b, j }) => { b.position.y = lay[s.y] + (j ? arc(seg(S.t, j, j + 0.3)) * 0.35 : 0); b.rotation.y = s.flip * lerp(Math.PI / 2 - 0.12, 0.55, smooth(seg(t, 0.4, 0.9))); }); },
    };
  },
  cube(S, q) {
    const { color, item, s, ops } = q.data, u = 2.05, g = S.add(new THREE.Group(), 0, 3.9, 0), r = new THREE.Group(); g.rotation.y = CUBE_YAW; g.add(r); S.cam({ pitch: 0.36 });
    S.vox('fbase', () => new Vox().cyl(0, 0, 0, 7.4, 1, 0xffc53d).cyl(0, 1, 0, 6.4, 1, 0x8b7bf0).cyl(0, 2, 0, 2.6, 1, 0xd3d9f2), { s: 0.34 }, 0, 0, 0);
    const cell = [], c = TINT[color], bv = () => new Vox().box(0, 0, 0, 6, 6, 6, (x, y, z) => { const e = [x, y, z].filter(v => v === 0 || v === 5).length; return e >= 2 ? c[1] : c[0]; }); for (let i = 0; i < 8; i++) { const m = vmesh('cc' + color, bv, { s: 1 / 6, anchor: 'center' }); m.scale.setScalar(u * 0.985); m.position.set((i & 1 ? 0.5 : -0.5) * u, (i & 2 ? 0.5 : -0.5) * u, (i & 4 ? 0.5 : -0.5) * u); r.add(m); cell.push(m); }
    const chest = mesh(item, u * 0.8, { fit: 'max', mat: MAT.holo }); chest.position.copy(cell[s].position); r.add(chest); const T0 = 2.05, O = 1.28, axv = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], Q = [new THREE.Quaternion()]; ops.forEach(o => { const d = new THREE.Quaternion().setFromAxisAngle(axv[o.ax], o.d * Math.PI / 2); Q.push(o.fake ? Q.at(-1).clone() : d.multiply(Q.at(-1))); }); const tq = new THREE.Quaternion(); const mat = gl => cell.forEach((m, i) => { m.material = gl ? MAT.tint : MAT.vox; m.castShadow = !gl; m.renderOrder = gl ? 3 : 0; void i; });
    mat(true); S.on(1.55, () => { mat(false); S.sfx('shut'); S.view.shake = 0.15; }); ops.forEach((o, i) => { S.on(T0 + i * O, () => S.sfx('gear')); if (o.fake) S.on(T0 + (i + 0.42) * O, () => { S.sfx('thud'); S.spark(0, 4, 2, [0xffffff, 0xff8a24], 12); }); });
    return {
      show(t) { const i = clamp(Math.floor((t - T0) / O), -1, ops.length); if (i < 0) r.quaternion.copy(Q[0]); else if (i >= ops.length) r.quaternion.copy(Q[ops.length]); else { const o = ops[i], v = (t - T0 - i * O) / O, e = o.fake ? 0.5 * outC(seg(v, 0, 0.42)) * (1 - inOut(seg(v, 0.52, 0.86))) + (v > 0.42 && v < 0.56 ? Math.sin(t * 90) * 0.02 : 0) : inOut(seg(v, 0, 0.8)); r.quaternion.copy(tq.setFromAxisAngle(axv[o.ax], o.d * (Math.PI / 2) * e)).multiply(Q[i]); } chest.quaternion.copy(r.quaternion).invert(); g.position.y = 3.9 + Math.sin(t * 1.6) * 0.08; g.scale.setScalar(Math.max(0.01, outBack(seg(t, 0, 0.45)))); if (t < 1.5) chest.scale.setScalar(u * 0.8 * (1 + Math.abs(Math.sin(t * 6)) * 0.1)); },
      reveal(t) { if (!this.i) { this.i = 1; r.quaternion.copy(Q[ops.length]); chest.quaternion.copy(r.quaternion).invert(); S.onReveal(0.45, () => { mat(true); S.sfx('tada'); S.spark(0, 4, 2.4, [TINT[color][2], 0xffffff], 34, { speed: 10 }); S.spot(0, 4, 0); }); S.onReveal(1.3, () => S.sfx('win')); } S.fire(S.rcues, t); if (t < 0.45) g.rotation.z = Math.sin(t * 60) * 0.03; else { g.rotation.z = 0; chest.scale.setScalar(u * (0.85 + 0.18 * Math.abs(Math.sin(t * 5)))); } },
    };
  },
  race(S, q) {
    const { who, toy, lanes, win } = q.data, X = p => -7.4 + p * 14.2, Z = i => (i - 1.5) * 2.15 + 0.35, T = q.dur; S.cam({ pitch: 0.6 });
    S.vox('track', () => { const v = new Vox(); v.box(0, 0, 0, 54, 1, 29, (x, y, z) => (z % 7 === 0 ? 0xfff3e0 : x > 47 && x < 51 ? ((x + z) & 1 ? 0xffffff : 0x2a2140) : x === 3 ? 0xffffff : (x >> 2) + ((z / 7) | 0) & 1 ? 0xd9784a : 0xcf6c40)); return v; }, { s: 0.31, anchor: [27, 0, 14.5] }, 0, 0, 0.35);
    for (const z of [-4.3, 4.9]) S.vox('fpost', () => new Vox().box(0, 0, 0, 1, 9, 1, 0xffc53d).box(0, 9, 0, 1, 1, 1, 0xff4d4f), { s: 0.3, anchor: [0.5, 0, 0.5] }, X(1), 0.3, z);
    const A = who.map((w, i) => S.mesh(w, 1.55, X(0), 0.3, Z(i))), sign = toy.map(r => S.mesh(r, 1, 0, -20, 0, { fit: 'max', mat: MAT.holo })), zz = lanes.map((l, i) => (l.ev === 'sleep' ? [0, 1, 2].map(() => { const m = S.num('Z', 0, 0, 0, 0.8, '0xbfe6ff'); m.visible = false; return m; }) : null));
    const prop = lanes.map((l, i) => { if (l.ev !== 'chili' && l.ev !== 'banana') return null; const x = X(racePos(l, l.at)) + 0.4; return l.ev === 'chili' ? S.mesh('item:carrot:red', 1.15, x, 0.95, Z(i), { fit: 'max' }) : S.vox('banana', () => new Vox().box(-3, 0, 0, 6, 1, 2, 0xffd93d).box(-4, 1, 0, 2, 1, 2, 0xffd93d).box(2, 1, 0, 2, 1, 2, 0xffd93d).box(-1, 1, 0, 2, 2, 2, 0xf4b51f).box(0, 3, 0, 1, 1, 1, 0x6f4226), { s: 0.24 }, x, 0.35, Z(i)); });
    S.on(0.9, () => { S.sfx('fanfare'); S.poof(X(0) - 0.6, 0.6, 0.4, [0xf6d9b8, 0xffffff], 22, { speed: 6 }); });
    lanes.forEach((l, i) => l.ev && S.on(l.at, () => { const x = X(racePos(l, l.at)); if (prop[i]) prop[i].visible = l.ev === 'banana'; if (l.ev === 'chili') { S.sfx('eat', 5); S.sfx('zap'); S.spark(x, 1.4, Z(i), [0xff4d2e, 0xffb02e], 26); } else if (l.ev === 'banana') S.sfx('slip'); else { S.sfx(l.ev === 'sleep' ? 'off' : 'hurt'); } }));
    const draw = (t, end) => lanes.forEach((l, i) => {
      const m = A[i], p = Math.min(racePos(l, t), end), v = p >= end ? 0 : racePace(l, t), d = t - l.at, run = t > 0.9 && v > 0, rate = 5 + v * 75, h = run ? Math.abs(Math.sin(t * rate + i)) : Math.abs(Math.sin(t * 4 + i)) * 0.15; let rx = 0, rz = 0, y = 0.3 + h * (0.18 + v * 2.6), sq = 1;
      if (l.ev === 'sleep' && d > 0) { y = 0.3; sq = 0.72 + Math.sin(t * 2.4) * 0.05; rz = 0.12; zz[i].forEach((z, k) => { const u = (t * 0.55 + k / 3) % 1; z.visible = true; z.position.set(X(p) + 0.5 + u * 0.9, 1.7 + u * 1.7, Z(i) + 0.5); z.scale.setScalar(0.35 + u * 0.55); }); }
      if (l.ev === 'tired' && d > 0) { rz = -0.12; if (Math.random() < 0.14) S.sparks.emit(X(p), 1.9, Z(i) + 0.4, 0x8fdcff, { s: 0.17, life: 0.6, g: -9, v: [fx.f(-2, 1), 3, 1] }); }
      if (l.ev === 'banana' && d > 0 && d < SLIP) { const u = d / SLIP; y = 0.3 + arc(Math.min(1, u * 1.6)) * 1.3; rx = -TAU * outC(Math.min(1, u * 1.3)); if (prop[i]) prop[i].position.y = 0.35 + u * 4; } else if (l.ev === 'banana' && d >= SLIP && prop[i]) prop[i].visible = false;
      if (l.ev === 'chili' && d > 0) { rz = 0.14; if (run) for (let k = 0; k < 2; k++) S.sparks.emit(X(p) - 0.9, 0.9 + fx.f(-0.3, 0.3), Z(i) + fx.f(-0.3, 0.3), [0xff4d2e, 0xff9b2f, 0xffe03a][k + (Math.random() < 0.4 ? 1 : 0)], { s: 0.34, life: 0.4, g: 2, v: [-5, 0.6, 0] }); }
      m.position.set(X(p), y, Z(i)); m.rotation.set(0, Math.PI / 2, 0); m.rotateX(rx - rz * 1.2); m.scale.set(1.55, 1.55 * sq, 1.55); sign[i].position.set(X(p) - 0.1, y + 2.3 * sq, Z(i)); sign[i].rotation.z = Math.sin(t * 3 + i) * 0.08;
    });
    return {
      show(t) { draw(Math.min(t, T), 2); },
      reveal(t) {
        const k = q.data.left[win] / 2.1, tt = T + Math.max(0, t - 0.55) * k; if (!this.i) { this.i = 1; S.cam({ pitch: 0.6 }); S.onReveal(0.5, () => S.sfx('whoosh')); S.onReveal(2.65, () => { S.spot(X(1) - 0.6, 1, Z(win)); S.sfx('win'); S.spark(X(1) - 0.5, 1.8, Z(win), [TEAM[2], 0xffffff, 0xff8fbc], 46, { speed: 9 }); const n = S.num(1, X(1) - 0.3, 4.0, Z(win) + 0.4, 1.7, '0xffd23d'); n.userData.pop = 0; (S.extras ||= []).push(n); }); }
        S.fire(S.rcues, t); draw(tt, 1.0); if (t > 2.65) { A[win].position.y = 0.3 + Math.abs(Math.sin(t * 8)) * 0.8; A[win].rotation.y = Math.PI / 2 - smooth(seg(t, 2.65, 3)) * 1.4; }
      },
    };
  },
  dance(S, q) {
    const { who, toy, odd, show, beat, seq, bad } = q.data, X = i => (i - 1.5) * 4.0, T0 = 0.9; S.cam({ pitch: 0.34 });
    const floor = who.map((_, i) => S.vox('dfloor', () => new Vox().box(-5, 0, -4, 10, 2, 8, (x, y, z) => (y ? ((x + z) & 1 ? 0x5a4bb0 : 0x6f5fd0) : 0xffc53d)), { s: 0.34, anchor: [0, 0, 0] }, X(i), 0, 0.3)), ball = S.vox('mball', () => { const v = new Vox(); v.ball(-0.5, 0, -0.5, 4.2, 4.2, 4.2, 0xdfe8ff); let k = 0; for (const c of v.m.values()) { c.c = [0xffffff, 0xaebfe6, 0xd9e4ff, 0x93a6d6][k++ % 4]; c.g = k % 5 ? 0 : 0.5; } return v.box(-1, 4, -1, 1, 9, 1, 0x6a748f); }, { s: 0.22, anchor: [0, 0, 0] }, 0, 7.4, -1.2);
    const sign = toy.map(r => S.mesh(r, 1.1, 0, -20, 0, { fit: 'max', mat: MAT.holo }));
    seq.forEach((m, k) => S.on(T0 + k * beat, () => { S.sfx(m === 'jump' ? 'jump' : 'count', [0, 4, 7, 4][k % 4]); for (let i = 0; i < 4; i++) S.spark(X(i), 0.9, 1.4, [TEAM[k % 4], 0xffffff], 3, { s: 0.12, speed: 3 }); }));
    const pose = (e, m, u) => { const k = u < 0.5 ? outBack(seg(u, 0, 0.16)) : 1 - smooth(seg(u, 0.62, 0.78)); if (m === 'armL') { e.al = 0.1 + 2.7 * k; e.ar = 0.1 - 0.5 * k; } else if (m === 'armR') { e.ar = 0.1 + 2.7 * k; e.al = 0.1 - 0.5 * k; } else if (m === 'leanL') { e.rz = 0.42 * k; e.al = e.ar = 1.5 * k; } else if (m === 'leanR') { e.rz = -0.42 * k; e.al = e.ar = 1.5 * k; } else if (m === 'squat') { e.sy = 1 - 0.38 * k; e.sx = 1 + 0.16 * k; e.al = e.ar = 0.9 * k; } else { e.y += arc(seg(u, 0, 0.6)) * 1.5; e.al = e.ar = 2.8 * k; } return e; };
    const draw = (t, f) => { S.crowd.begin(); who.forEach((w, i) => { const s = i === show ? 1.95 : 1.8, e = { ...skin(w), x: X(i), y: 0.7, z: 0.4, s, ry: 0, al: 0.1, ar: 0.1, leg: 0, head: Math.sin(step(t, 15) * 3.9) * 0.25 }; f(e, i); S.crowd.add(e); sign[i].position.set(X(i) - Math.sin(e.rz || 0) * 3, e.y + 2.35 * s * (e.sy || 1) + 0.5, 0.6); sign[i].rotation.z = (e.rz || 0) * 0.5; }); S.crowd.end(); };
    return {
      show(t) { ball.rotation.y = t * 1.6; const k = Math.floor((t - T0) / beat), u = (t - T0) - k * beat; floor.forEach((m, i) => (m.scale.y = 1 + (k >= 0 && k < 8 ? Math.max(0, 0.16 - u) * 0.9 : 0))); if (k >= 0 && k < 8 && Math.random() < 0.25) S.sparks.emit(X(show) + fx.f(-1.2, 1.2), fx.f(1.5, 5), 1.2, 0xffe28a, { s: 0.14, life: 0.5, g: -1 });
        draw(t, (e, i) => { if (k < 0 || k >= 8) { e.y += Math.abs(Math.sin(t * 5)) * 0.08; return; } pose(e, i === odd && bad.includes(k) ? WRONG[seq[k]] : seq[k], u); }); },
      reveal(t) {
        const B = 0.95, k = clamp(Math.floor((t - 0.7) / B), 0, bad.length - 1), u = ((t - 0.7) - k * B) * (beat / B), on = t > 0.7 && t < 0.7 + bad.length * B;
        if (!this.i) { this.i = 1; S.sfx('rewind'); S.onReveal(0.4, () => S.spot(X(odd), 2, 0.4)); bad.forEach((_, j) => S.onReveal(0.7 + j * B + 0.2, () => { S.sfx('hurt'); const m = S.mesh('item:cross:red', 0.95, X(odd) + (j - (bad.length - 1) / 2) * 1.05, 0.75, 3, { fit: 'max' }); m.userData.pop = 0; (S.extras ||= []).push(m); })); S.onReveal(0.9 + bad.length * B, () => S.sfx('win')); }
        S.fire(S.rcues, t); ball.rotation.y = t * 1.6; draw(t, (e, i) => { if (!on) { if (i === odd && t > 1) { e.al = e.ar = 0.5; e.head = Math.sin(t * 9) * 0.6; } return; } const m = seq[bad[k]]; pose(e, i === odd ? WRONG[m] : m, u); });
      },
    };
  },
  bridge(S, q) {
    const { L, rows, good, N, order } = q.data, Z = i => (i - 1.5) * 2.1 + 0.3, X = j => -4.15 + j * 1.02, T = i => 0.35 + order.indexOf(i) * 1.62, RUN = 1.5, Y = 1.0; let open = false; S.cam({ pitch: 0.66 });
    S.vox('river', () => { const v = new Vox(); v.box(0, 0, 0, 32, 1, 28, (x, y, z) => ((x * 3 + z * 5) % 11 === 0 ? 0xbdf0ff : (x + z * 2) % 7 < 3 ? 0x3f9df0 : 0x3590e6)); return v; }, { s: 0.33, anchor: [16, 0, 14] }, -0.1, 0.02, 0.3);
    for (const s of [-1, 1]) S.vox('bank' + s, () => { const v = new Vox(); v.box(0, 0, 0, 9, 3, 28, (x, y, z) => (y === 2 ? ((x * 5 + z * 3) % 9 ? 0x7fcf4e : 0x9be069) : 0x8a5a3c)); return v; }, { s: 0.33, anchor: [4.5, 0, 14] }, s * 6.55, 0, 0.3);
    const plank = k => vmesh('plk' + k, () => { const v = new Vox(); v.box(0, 0, 0, 5, 1, 8, (x, y, z) => (z === 0 || z === 7 ? C.wood2 : x === 2 ? 0xb97a45 : C.woodL)); if (k === 'crack') for (const [x, z] of [[2, 0], [2, 1], [3, 2], [2, 3], [1, 3], [2, 4], [3, 4], [3, 5], [2, 6], [2, 7]]) v.set(x, 0, z, 0x35201a); if (k === 'patch') v.box(0, 1, 2, 5, 1, 4, (x, y, z) => ((x === 0 || x === 4) && (z === 2 || z === 5) ? 0x4b4f66 : 0xb9c6de)); return v; }, { s: 0.2, anchor: [2.5, 0, 4] });
    const P = rows.map((a, i) => a.map((k, j) => (k === 'gap' ? null : S.add(plank(k === 'crack' ? 'ok' : k), X(j), Y - 0.2, Z(i))))), CR = rows.map((a, i) => a.map((k, j) => { if (k !== 'crack') return null; const m = S.add(plank('crack'), X(j), Y - 0.2, Z(i)); m.visible = false; return m; })), dip = rows.map(a => a.map(() => -9));
    rows.forEach((_, i) => { for (const d of [-0.86, 0.86]) { S.vox('rope', () => new Vox().box(0, 0, 0, 46, 1, 1, 0xe3c08a), { s: 0.2, anchor: [23, 0, 0.5] }, -0.07, Y - 0.34, Z(i) + d); } });
    const chick = rows.map((_, i) => S.mesh('cre:chick', 1.0, -6.4, Y, Z(i))), lab = L.map((r, i) => { const m = S.add(S.plate(r, 1.3), 7.0, 1.75, Z(i)); m.rotation.x = -0.25; return m; });
    rows.forEach((a, i) => a.forEach((k, j) => { const at = T(i) + (X(j) + 6.2) / 11.6 * RUN; if (k === 'crack') S.on(at, () => { dip[i][j] = S.t; S.sfx('crumble'); S.debris.burst(X(j), Y - 0.2, Z(i), [C.wood2, C.woodL], 14, { speed: 3, s: 0.18, g: -12, life: 0.9 }); }); else if (k === 'gap') S.on(at - 0.1, () => S.sfx('jump')); else if (j % 2 === 0) S.on(at, () => S.sfx('tick')); }));
    const planks = () => P.forEach((r, i) => r.forEach((m, j) => { if (!m || m.userData.gone) return; const u = S.t - dip[i][j], k = u < 1 ? Math.exp(-u * 5) : 0; m.position.y = Y - 0.2 - Math.abs(Math.sin(u * 16)) * k * 0.34; m.rotation.z = Math.sin(u * 22) * k * 0.25; const c = CR[i][j]; if (c) { const on = u < 1 || open; c.visible = on; m.visible = !on; c.position.y = m.position.y; c.rotation.z = m.rotation.z; } }));
    return {
      show(t) { planks(); chick.forEach((m, i) => { const u = (t - T(i)) / RUN, x = lerp(-6.2, 5.4, clamp(u)), j = Math.round((x + 4.15) / 1.02), gap = rows[i][j] === 'gap' || rows[i][j + 1] === 'gap' && X(j + 1) - x < 0.75; m.userData.h = lerp(m.userData.h || 0, gap && u > 0 && u < 1 ? 1.15 : 0, 0.3); m.position.set(x, Y + (u > 0 && u < 1 ? Math.abs(Math.sin(u * 32)) * 0.22 : Math.abs(Math.sin(t * 4 + i)) * 0.08) + m.userData.h, Z(i)); m.rotation.y = u >= 1 ? 0.2 : Math.PI / 2; }); lab.forEach((m, i) => (m.rotation.y = Math.sin(t * 1.6 + i) * 0.25)); },
      reveal(t) {
        const t0 = 0.5, W = 2.1, xf = rows.map(a => { const j = a.findIndex(k => k === 'gap' || k === 'crack'); return j < 0 ? 9 : X(j); }), at = (x, i) => t0 + i * 0.28 + (x + 6.4) / 11.8 * W;
        if (!this.i) { this.i = 1; S.cam({ pitch: 0.66 }); chick.forEach(m => (m.visible = false)); open = true; S.sfx('stomp'); rows.forEach((a, i) => { if (i === good) return; const j = a.findIndex(k => k === 'gap' || k === 'crack'), ta = at(X(j), i); S.onReveal(ta, () => { const m = P[i][j]; if (m) { m.visible = CR[i][j].visible = false; m.userData.gone = 1; S.debris.burst(X(j), Y, Z(i), [C.wood2, C.woodL], 24, { speed: 6, s: 0.26 }); } S.sfx('crumble'); }); S.onReveal(ta + 0.38, () => { S.sfx('drop'); S.poof(X(j), 0.5, Z(i), [0xffffff, 0xbdf0ff, 0x6cc4ff], 26, { speed: 7, s: 0.28, g: -10 }); const c = S.mesh('item:cross:red', 1.1, X(j), 2.1, Z(i), { fit: 'max' }); c.userData.pop = 0; (S.extras ||= []).push(c); }); }); S.onReveal(at(5.4, good) + 0.05, () => { S.spot(5.4, 1.4, Z(good)); S.sfx('win'); S.spark(5.4, 3, Z(good), undefined, 36); }); }
        S.fire(S.rcues, t); planks(); S.crowd.begin(); const b = step(t, 15); rows.forEach((_, i) => { const s0 = at(-6.4, i), x = lerp(-6.4, 5.4, seg(t, s0, s0 + W)), ta = at(xf[i], i), f = t - ta, w = Math.sin(b * 17); if (i !== good && f > 0) { if (f < 0.42) S.crowd.add({ skin: 'bear', color: 'orange', x: xf[i], y: Y - f * f * 9, z: Z(i), s: 1, al: 2.8, ar: 2.8, ry: Math.PI / 2, head: 0 }); return; } const end = t > s0 + W; S.crowd.add({ skin: 'bear', color: 'orange', x, y: Y + (end ? Math.abs(Math.sin(b * 8)) * 0.6 : Math.abs(w) * 0.12), z: Z(i), s: 1, ry: end ? 0 : Math.PI / 2, leg: end ? 0 : w, al: end ? 2.7 : -w, ar: end ? 2.7 : w, head: 0 }); }); S.crowd.end(); lab.forEach((m, i) => { if (i !== good && t > at(xf[i], i) + 0.5) m.visible = false; });
      },
    };
  },
  liar(S, q) {
    const { L, sk, says, thief, liar } = q.data, X = i => (i - 1.5) * 4.12, T = i => 1.5 + i * 1.3; S.cam({ pitch: 0.3 });
    S.vox('lineup', () => { const v = new Vox(); v.box(0, 0, 0, 52, 17, 1, (x, y) => (y % 4 === 3 ? 0x8d93b5 : 0xe9e4d6)); return v; }, { s: 0.34, anchor: [26, 0, 0.5] }, 0, 0, -2.3); S.vox('lstep', () => new Vox().box(0, 0, 0, 52, 1, 9, (x, y, z) => (z === 8 ? 0xffc53d : 0x6a5acd)), { s: 0.34, anchor: [26, 0, 4.5] }, 0, 0, 0);
    const cake = S.mesh('item:cake:pink', 1.9, 0, 3.0, 2.6, { fit: 'max', mat: MAT.holo }), card = L.map((r, i) => S.add(S.plate(r, 1.35), X(i), 1.15, 2.2)), bub = says.map((s, i) => { const g = buildBubble([L[s.who], s.yes ? 'item:check:green' : 'item:cross:red']); g.scale.setScalar(0.001); S.add(g, X(i), 5.9, 1.2); S.on(T(i), () => S.sfx('pop')); return g; }), BS = 0.74;
    S.on(0.95, () => { S.sfx('chomp'); cake.visible = false; S.poof(0, 3, 2.8, [0xffb9d6, 0xffffff, 0xf3d9a4], 26, { speed: 6 }); });
    const draw = (t, f) => { S.crowd.begin(); const b = step(t, 15); sk.forEach((w, i) => { const u = t - T(i), talk = u > 0 && u < 1.1, e = { ...skin(w), x: X(i), y: 0.34 + (talk ? Math.abs(Math.sin(b * 9)) * 0.3 : 0), z: 0.3, s: 1.75, al: talk ? 1.6 + Math.sin(b * 11) * 0.5 : 0.1, ar: talk ? 1.2 : 0.1, head: Math.sin(b * 1.9 + i * 2) * 0.35, ry: 0 }; f?.(e, i); S.crowd.add(e); }); S.crowd.end(); };
    return {
      show(t) { cake.rotation.y = Math.sin(t * 4) * 0.4; draw(t); bub.forEach((g, i) => { g.scale.setScalar(Math.max(0.001, outBack(seg(t, T(i), T(i) + 0.3)) * BS)); g.position.y = 5.9 + Math.sin(t * 1.8 + i) * 0.06; }); },
      reveal(t) {
        if (!this.i) { this.i = 1; cake.visible = false; says.forEach((_, i) => { if (i !== liar) S.onReveal(0.4 + i * 0.12, () => { const m = S.mesh('item:check:green', 0.9, X(i) + 1.45, 4.85, 2.2, { fit: 'max' }); m.userData.pop = 0; (S.extras ||= []).push(m); S.sfx('count', i); }); }); S.onReveal(1.15, () => { S.sfx('siren'); const m = S.mesh('item:cross:red', 2.1, X(liar), 5.9, 2.4, { fit: 'max' }); m.userData.pop = 0; (S.extras ||= []).push(m); S.spark(X(liar), 5.9, 2.4, [0xff4d4f, 0xffffff], 24); }); S.onReveal(2.3, () => { S.spot(X(thief), 1.5, 0.4); S.sfx('win'); cake.visible = true; cake.scale.setScalar(1.5); cake.rotation.y = 0; card[thief].scale.setScalar(1.25); S.poof(X(thief), 2.4, 1.6, [0xffb9d6, 0xffffff], 20); }); }
        S.fire(S.rcues, t); bub.forEach((g, i) => { g.rotation.z = i === liar && t > 0.8 && t < 1.6 ? Math.sin(t * 50) * 0.08 : 0; }); draw(t + 99, (e, i) => { if (i === thief && t > 2.3) { e.al = e.ar = 2.7; e.y += Math.abs(Math.sin(t * 7)) * 0.3; } else if (i === liar && t > 1.15) { e.head = Math.sin(t * 14) * 0.5; e.al = e.ar = 1.9; } }); cake.position.set(X(thief) + 1.5, 2.9 + Math.sin(t * 4) * 0.1, 2.4);
      },
    };
  },
  bushes(S, q) {
    const { L, start, ops, gold, end } = q.data, P = c => [((c % 3) - 1) * 4.6, (((c / 3) | 0) - 1) * 2.75 + 0.3], T0 = 2.0, O = 0.72; S.cam({ pitch: 0.82, y: -1.6 });
    for (let i = 0; i < 9; i++) { const [x, z] = P(i); S.vox('plot', () => new Vox().box(-5, 0, -4, 10, 1, 8, (x, y, z) => ((x === -5 || x === 4) && (z === -4 || z === 3) ? null : 0xb98a5a)), { s: 0.3, anchor: [0, 0.8, 0] }, x, 0, z); }
    const B = start.map(c => { const m = S.vox('bush', () => { const v = new Vox(); v.box(-4, 0, -4, 8, 7, 8, (x, y, z) => ((x === -4 || x === 3) + (y === 6) + (z === -4 || z === 3) > 1 ? null : (x * 3 + y * 5 + z * 7) % 5 ? 0x46a84a : 0x6fd45e)); for (const [x, y, z] of [[-2, 3, 4], [1, 5, 4], [2, 2, 4], [-1, 7, 1], [2, 7, -2]]) v.set(x, y, z, 0xff8fbc); return v; }, { s: 0.27, anchor: [0, 0, 0] }, P(c)[0], 0, P(c)[1]); return m; });
    const icon = start.map((c, i) => S.mesh(i === gold ? 'item:crown:yellow' : 'item:bomb:red', 1.1, 0, 0, 0, { fit: 'max', mat: i === gold ? MAT.holo : MAT.vox })), ban = S.vox('banana', () => new Vox().box(-3, 0, 0, 6, 1, 2, 0xffd93d).box(-4, 1, 0, 2, 1, 2, 0xffd93d).box(2, 1, 0, 2, 1, 2, 0xffd93d).box(-1, 1, 0, 2, 2, 2, 0xf4b51f).box(0, 3, 0, 1, 1, 1, 0x6f4226), { s: 0.24 }, 30, 0, 0); const cols = ['purple', 'blue', 'red', 'green'], tE = T0 + ops.length * O;
    const signs = L.map((r, i) => { const [x, z] = P(end[i]), m = S.add(S.plate(r, 1.35), x, 2.75, z + 0.2); m.rotation.x = -0.3; m.visible = false; return m; }); S.on(tE + 0.05, () => { signs.forEach(m => (m.visible = true)); S.sfx('pop'); }); S.on(1.35, () => S.sfx('jump')); ops.forEach((o, k) => { S.on(T0 + k * O, () => S.sfx('rustle')); if (o.t === 'slip') S.on(T0 + (k + 0.4) * O, () => S.sfx('slip')); });
    const POS = [start.slice()]; ops.forEach(o => { const p = POS.at(-1).slice(); if (o.t === 'swap') { p[o.b] = o.z; p[o.o] = o.a; } else p[o.b] = o.z; POS.push(p); });
    const ninja = (t, i, x, z, y, s, up) => { S.crowd.add({ skin: 'ninja', color: cols[i], x, y, z, s: 1.05 * s, al: up, ar: up, ry: 0, head: Math.sin(t * 3 + i) * 0.3 }); icon[i].visible = s > 0.2; icon[i].position.set(x, y + 2.5 * s, z); icon[i].scale.setScalar(1.1 * s); };
    return {
      show(t) {
        S.crowd.begin(); const j = seg(t, 1.3, 1.75); start.forEach((c, i) => { const [x, z] = P(c); icon[i].visible = false; if (j < 1) ninja(t, i, x, z + 1.35 * (1 - j), arc(j) * 1.4 + Math.abs(Math.sin(step(t, 15) * 7 + i)) * 0.25 * (1 - j), 1 - inQ(j) * 0.8, 2.7); }); S.crowd.end();
        const k = clamp(Math.floor((t - T0) / O), 0, ops.length), pos = POS[k], u = clamp((t - T0 - k * O) / O), o = t > T0 ? ops[k] : null; B.forEach((m, i) => { const [x, z] = P(pos[i]); m.position.set(x, 0, z); m.rotation.set(0, 0, 0); const h = j > 0.5 && t < T0 ? Math.sin(t * 40) * 0.05 : 0; m.rotation.z = h; }); ban.position.x = 30;
        if (o) { const m = B[o.b], a = P(o.a), z = P(o.z), e = inOut(clamp(u / 0.9)), hop = Math.abs(Math.sin(u * Math.PI * 3)) * 0.22; if (o.t === 'swap') { const n = B[o.o], dx = z[0] - a[0], dz = z[1] - a[1], l = Math.hypot(dx, dz), s = arc(e) * 1.1; m.position.set(lerp(a[0], z[0], e) - (dz / l) * s, hop, lerp(a[1], z[1], e) + (dx / l) * s); n.position.set(lerp(z[0], a[0], e) + (dz / l) * s, hop, lerp(z[1], a[1], e) - (dx / l) * s); } else if (o.t === 'move') m.position.set(lerp(a[0], z[0], e), hop, lerp(a[1], z[1], e)); else { const M = P(o.m); ban.position.set(M[0], 5 * (1 - inQ(seg(u, 0, 0.35))) + 0.1, M[1]); ban.visible = u < 0.5; const e2 = u < 0.45 ? 0.5 * inQ(u / 0.45) : 0.5 + 0.5 * outC(seg(u, 0.45, 0.95)); m.position.set(lerp(a[0], z[0], e2), 0, lerp(a[1], z[1], e2)); m.rotation.y = seg(u, 0.45, 0.95) * TAU; m.rotation.z = arc(seg(u, 0.45, 0.95)) * 0.35; } }
        if (t > tE) signs.forEach((m, i) => { m.scale.setScalar(Math.max(0.01, outBack(seg(t, tE + 0.05 + i * 0.05, tE + 0.35 + i * 0.05)))); m.position.y = 2.7 + Math.sin(t * 2 + i) * 0.1; });
      },
      reveal(t) { if (!this.i) { this.i = 1; end.forEach((c, i) => { const [x, z] = P(c), at = 0.35 + (i === gold ? 0.75 : [0, 1, 2, 3].filter(k => k !== gold).indexOf(i) * 0.2); S.onReveal(at, () => { B[i].visible = false; S.debris.burst(x, 0.9, z, [0x46a84a, 0x6fd45e, 0xff8fbc], 26, { speed: 6, s: 0.3, floor: 0, life: 2.4 }); S.sfx('rustle'); B[i].userData.open = 1; if (i !== gold) S.onReveal(at + 0.7, () => { S.boom(x, 1.6, z); B[i].userData.dead = 1; }); else S.onReveal(at + 0.9, () => { S.spot(x, 1.2, z); S.sfx('win'); S.spark(x, 2.8, z, undefined, 36); }); }); }); }
        S.fire(S.rcues, t); S.crowd.begin(); end.forEach((c, i) => { icon[i].visible = false; if (!B[i].userData.open) return; const [x, z] = P(c), dead = B[i].userData.dead; if (dead) S.crowd.add({ skin: 'pirate', color: 'purple', x, y: 0, z, s: 1.05, rz: 0, head: Math.sin(t * 20) * 0.5 }); else ninja(t, i, x, z, i === gold ? Math.abs(Math.sin(step(t, 15) * 7)) * 0.5 : 0, 1, 2.7); }); S.crowd.end(); signs.forEach((m, i) => { m.position.y = lerp(m.position.y, i === gold ? 4.6 : 3.4, 0.1); if (i !== gold && B[i].userData.dead) m.visible = false; }); },
    };
  },
};
const DS = makeVox({ side: THREE.DoubleSide }), GLASS2 = makeVox({ roughness: 0.05, transparent: true, opacity: 0.34, envMapIntensity: 2, bevel: 0.1 });
void outQ; void COLORS;
