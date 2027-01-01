// 22 个关卡的“出题器”：只产出纯数据，不碰渲染。
// 约定返回 { ask 气泡 token, right 正解, decoy 陷阱项, others 两个冷门项, set 布景, dur 演出秒数, hold 抢台期幕布, data }
import { TINTABLE, FRUITS, HELD, isTintable } from '../vox/items.js';
import { FLOCK, STACKERS, SKINS, TINTED_SKINS, SLIME_HATS, MORPH_PARTS, MORPH_STYLES, morphDuo } from '../vox/creatures.js';
import { COLORS } from '../vox/palette.js';

const num = (n, ref) => ({ k: 'num', n, ref });
const one = ref => ({ k: 'one', ref });
export const optionId = o => o.id || (o.k === 'num' ? `${o.ref}×${o.n}` : o.k === 'one' ? o.ref : o.k === 'set' ? o.refs.slice().sort().join('+') : JSON.stringify(o));
/** 围绕正解与“直觉错解”生成数字选项 */
function numbers(r, right, naive, ref) {
  const used = new Set([right, naive]), out = [];
  const pool = r.shuffle([right - 1, right + 1, right - 2, right + 2, naive + 1, naive - 1]).concat([right + 3, right + 4]);
  for (const n of pool) if (n > 0 && !used.has(n) && out.length < 2) { used.add(n); out.push(n); }
  return { right: num(right, ref), decoy: num(naive, ref), others: out.map(n => num(n, ref)) };
}
/** 外观变体：'red' 或双拼 'red:blue'，约 1/8 纯色 */
const duo = (r, c) => { const d = r.pick(COLORS); return d === c ? c : `${c}:${d}`; };
/** 花纹只用“中心一点”：连成片的花纹会让人数不清方块 */
const block = (r, c) => { const d = r.pick(COLORS); return d === c ? `block:${c}` : `block:${c}:${d}`; };
const TREASURE = ['star', 'gem', 'heart', 'crown', 'key', 'bell', 'duck', 'potion'];
/** 位置类关卡：给四个位置各发一枚形状与颜色都不同的图标牌 */
const labels = r => { const c = r.sample(COLORS, 4); return r.sample(TINTABLE, 4).map((n, i) => `item:${n}:${duo(r, c[i])}`); };
const place = (L, right, decoy) => ({ right: one(L[right]), decoy: one(L[decoy]), others: L.filter((_, i) => i !== right && i !== decoy).map(one) });

// ———————— 多立方体工具（5 号关） ————————
const ROT = (() => {
  const out = [], P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const parity = { '012': 1, '021': -1, '102': -1, '120': 1, '201': 1, '210': -1 };
  for (const p of P) for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) if (parity[p.join('')] * a * b * c === 1) out.push(q => [q[p[0]] * a, q[p[1]] * b, q[p[2]] * c]);
  return out;
})();
const norm = cells => { const m = [0, 1, 2].map(i => Math.min(...cells.map(c => c[i]))); return cells.map(c => c.map((v, i) => v - m[i]).join('')).sort().join('|'); };
export const canon = cells => ROT.map(R => norm(cells.map(R))).sort()[0];
const mirror = cells => cells.map(c => [-c[0], c[1], c[2]]);
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const inCube = c => c.every(v => v >= 0 && v < 3);
function growPiece(r, n, seedCell) {
  const cells = [seedCell], has = c => cells.some(d => d.every((v, i) => v === c[i]));
  for (let k = 0; k < 60 && cells.length < n; k++) {
    const a = r.pick(cells), d = r.pick(N6), c = a.map((v, i) => v + d[i]);
    if (inCube(c) && !has(c) && !c.every(v => v === 1)) cells.push(c);
  }
  return cells.length === n ? cells : null;
}
/** 是否能沿某方向无碰撞插入 */
export function insertDir(cells) {
  const S = new Set(cells.map(c => c.join('')));
  for (const d of [[0, 0, 1], [0, 1, 0], [1, 0, 0], [-1, 0, 0]]) if (cells.every(c => { for (let k = 1; k < 3; k++) { const q = c.map((v, i) => v + d[i] * k); if (inCube(q) && !S.has(q.join(''))) return false; } return true; })) return d;
  return null;
}
const randQ = r => { const a = [r.f(-1, 1), r.f(-1, 1), r.f(-1, 1), r.f(-1, 1)], l = Math.hypot(...a) || 1; return a.map(v => +(v / l).toFixed(3)); };

const JELLY = ['heart', 'star', 'gem', 'fish', 'duck', 'ghost', 'apple', 'mushroom', 'strawberry', 'pear'];

// ———————— 动物赛跑 ————————
/** 跑道长 1，起跑在 RUN0 秒。ev: sleep 睡着不再动 / tired 累了速度剩三成 / banana 滑倒停一会儿再按原速 / chili 吃辣椒提速 */
export const RUN0 = 0.9, SLIP = 1.1;
const AFTER = { sleep: 0, tired: 0.3, banana: 1, chili: 2.5 };
export const racePace = (l, t) => (l.ev && t >= l.at ? l.v * AFTER[l.ev] : l.v);
export function racePos(l, t) {
  if (!l.ev || t < l.at) return l.v * Math.max(0, t - RUN0); const a = l.v * (l.at - RUN0), d = t - l.at; return a + (l.ev === 'banana' ? Math.max(0, d - SLIP) : d) * l.v * AFTER[l.ev];
}
const RACERS = ['sheep', 'pig', 'cow', 'chick', 'penguin', 'rabbit', 'frog', 'boar'];

// ———————— 跳错的舞者 ————————
/** 跳错时换成的动作：都是一眼能分辨的反方向 */
export const WRONG = { armL: 'armR', armR: 'armL', leanL: 'leanR', leanR: 'leanL', squat: 'jump', jump: 'squat' };

// ———————— 谁偷吃了蛋糕 ————————
/** 假设小偷是 k，这句话是真是假。say: { who 提到谁, yes 是他 / 不是他 } */
export const truth = (say, k) => (say.who === k) === say.yes;
/** 恰好一人说谎时，可能的小偷有哪些 */
export const thieves = says => [0, 1, 2, 3].filter(k => says.filter(s => !truth(s, k)).length === 1);

export const GEN = {
  // —— 一、动态伪装计数 ——
  flock(r) {
    const hat = sp => { const h = r.pick([null, ...COLORS]); return h ? `${sp}:${h}` : sp; }, T0 = r.pick(FLOCK), T = hat(T0), real = r.i(4, 10), fake = r.i(1, 2), run = r.i(0, Math.min(2, 12 - real - fake)), oth = r.i(0, Math.max(0, Math.min(3, 13 - real - fake - run)));
    const O = hat(r.pick(FLOCK.filter(s => s !== T0))), dur = 7.8;
    const list = r.shuffle([...Array(real).fill('real'), ...Array(fake).fill('fake'), ...Array(oth).fill('other')]).map((kind, i, a) => ({ kind, at: 0.2 + (i / Math.max(1, a.length - 1)) * (dur - 4.3) + r.f(-0.08, 0.08) }));
    for (let i = 0; i < run; i++) list.push({ kind: 'run', at: r.f(0.2, 1.1) });
    list.sort((a, b) => a.at - b.at).forEach((a, i) => { a.sp = a.kind === 'other' ? O : T; a.z = [-1.4, 0.2, 1.8][i % 3] + r.f(-0.25, 0.25); a.seed = r.f(0, 6); });
    const ref = 'cre:' + T;
    return { ask: [ref, '=', '?'], ...numbers(r, real, real + fake + run, ref), set: 'farm', dur, hold: 'close', data: { list, ref } };
  },
  conveyor(r) {
    const f = r.pick(FRUITS), c = r.pick(COLORS), skin = duo(r, c), ref = `item:${f}:${skin}`, B = r.i(1, 2), F = r.i(4 + B, 10), other = r.i(0, Math.max(0, 11 - F - B));
    const c2 = r.pick(COLORS.filter(x => x !== c)), f2 = r.pick(FRUITS.filter(x => x !== f));
    const seq = ['fruit', 'fruit', ...r.shuffle([...Array(F - 2).fill('fruit'), ...Array(B).fill('bomb'), ...Array(other).fill('other')])];
    const dur = 8.2, gap = (dur - 4.6) / (seq.length - 1);
    return { ask: ['item:chest:red', '=', ref, 'x', '?'], ...numbers(r, F - B, F, ref), set: 'factory', dur, hold: 'close', data: { ref, other: `item:${f2}:${c2}`, color: skin, seq: seq.map((k, i) => ({ k, at: 0.2 + i * gap })) } };
  },
  snake(r) {
    const c = r.pick(COLORS), n0 = r.i(3, 6), beans = r.i(3, 6), loss = r.i(1, 3), ref = block(r, c);
    return { ask: [ref, 'x', '?'], ...numbers(r, n0 + beans - loss, n0 + beans, ref), set: 'arcade', dur: 7.8, hold: 'close', data: { color: c, n0, beans, loss, ref } };
  },
  // —— 二、空间几何透视 ——
  wall(r) {
    const c = r.pick(COLORS), [W, H] = r.pick([[3, 3], [4, 3], [3, 4], [4, 2], [5, 2], [5, 3]]), ref = block(r, c);
    let b1, b2, extra;
    do { b1 = Array.from({ length: W }, () => r.i(0, H - 1)); b2 = b1.map(h => (r.chance(0.45) ? r.i(0, h) : 0)); extra = [...b1, ...b2].reduce((a, b) => a + b, 0); } while (extra < 3 || extra > 9);
    return { ask: [ref, 'x', '?'], ...numbers(r, W * H + extra, W * H, ref), set: 'arcade', dur: 6.6, hold: 'stay', data: { ref, W, H, b1, b2, dir: r.sign() } };
  },
  fit(r) {
    const c0 = r.pick(COLORS), c = duo(r, c0), n = r.chance(0.65) ? 5 : 6;
    for (;;) {
      const piece = growPiece(r, n, [r.pick([0, 2]), 2, 2]); if (!piece) continue;
      const dir = insertDir(piece), k = canon(piece), mk = canon(mirror(piece)); if (!dir || k === mk) continue;
      const seen = new Set([k, mk]), alt = [];
      for (let t = 0; t < 80 && alt.length < 2; t++) { const q = growPiece(r, n, [r.i(0, 2), r.i(0, 2), 2]); if (!q) continue; const kk = canon(q); if (!seen.has(kk)) { seen.add(kk); alt.push(q); } }
      if (alt.length < 2) continue;
      const opt = cells => ({ k: 'cells', cells, color: c, q: randQ(r), id: `cells:${c.split(':').sort().join(':')}:${canon(cells)}` });
      return { ask: ['block:grey', '+', '?', '=', `block:${c0}`], right: opt(piece), decoy: opt(mirror(piece)), others: alt.map(opt), set: 'arcade', dur: 6.8, hold: 'stay', data: { piece, dir, color: c } };
    }
  },
  shadow(r) {
    const n = r.i(3, 5), sp = [];
    const big = r.pick(['boar', 'cow', 'pig', 'sheep']); sp.push(big);
    while (sp.length < n) sp.push(r.pick(STACKERS));
    const layers = n === 3 ? r.pick([[1, 2], [1, 1, 1]]) : n === 4 ? r.pick([[1, 2, 1], [2, 2]]) : r.pick([[2, 2, 1], [1, 2, 2]]);
    const stack = []; let i = 0; layers.forEach((c, y) => { for (let k = 0; k < c; k++) stack.push({ sp: sp[i++], y, k, c, flip: r.sign(), j: r.f(-0.15, 0.15) }); });
    const base = { set: 'tavern', dur: 6.8, hold: 'stay', data: { stack, layers } };
    if (r.chance(0.3)) { const ref = `item:ghost:${r.pick(COLORS)}`; return { ...base, ask: [ref, 'x', '?'], ...numbers(r, n, r.pick([1, 2, n + 2]), ref) }; }
    const refs = a => ({ k: 'set', refs: a.map(s => 'cre:' + s) }), swap = a => { const b = a.slice(), k = r.i(0, b.length - 1); b[k] = r.pick(STACKERS.filter(s => s !== b[k])); return b; };
    const right = refs(sp), ids = new Set([optionId(right)]), alt = [];
    while (alt.length < 3) { const q = refs(alt.length === 1 && n > 3 ? swap(sp).slice(1) : swap(sp)), id = optionId(q); if (!ids.has(id)) { ids.add(id); alt.push(q); } }
    return { ...base, ask: ['item:ghost:purple', '=', '?'], right, decoy: alt[0], others: alt.slice(1) };
  },
  // —— 三、物理连锁与轨迹预判 ——
  pinball(r) {
    const L = labels(r), R = 6;
    for (;;) {
      const s = r.i(0, 3), el = [], g = r.i(2, 4); let lane = s, ok = true;
      const diagRows = r.sample([0, 1, 2, 3, 4, 5].filter(x => x !== g), r.i(2, 3)), path = [[-1, s]];
      for (let y = 0; y < R; y++) {
        if (y === g) { const d = r.pick([-2, 2, -1, 1].filter(d => lane + d >= 0 && lane + d < 4)); el.push({ y, x: lane, type: 'glove', d }); path.push([y, lane]); lane += d; path.push([y + 0.5, lane]); }
        else if (diagRows.includes(y)) { const d = r.pick([-1, 1].filter(d => lane + d >= 0 && lane + d < 4)); el.push({ y, x: lane, type: 'diag', d }); path.push([y, lane]); lane += d; path.push([y + 0.5, lane]); }
      }
      path.push([R, lane]);
      const busy = new Set(); { let l = s; for (let y = 0; y < R; y++) { busy.add(y + ',' + l); const e = el.find(e => e.y === y && e.x === l); if (e) { l += e.d; busy.add(y + ',' + l); } } }
      for (let k = 0; k < 7; k++) { const y = r.i(0, R - 1), x = r.i(0, 3), d = r.pick([-1, 1].filter(d => x + d >= 0 && x + d < 4)); if (!busy.has(y + ',' + x) && !el.some(e => e.y === y && Math.abs(e.x - x) < 1)) el.push({ y, x, type: r.chance(0.8) ? 'diag' : 'glove', d }); }
      const sim = skip => { let l = s; for (let y = 0; y < R; y++) { const e = el.find(e => e.y === y && e.x === l && e !== skip); if (e) l += e.d; } return l; };
      const naive = sim(el.find(e => e.type === 'glove' && e.y === g && busy.has(e.y + ',' + e.x)));
      ok = sim(null) === lane && naive !== lane; if (!ok) continue;
      return { ask: ['item:ball:red', '>', '?'], ...place(L, lane, naive), set: 'arcade', dur: 6.4, hold: 'stay', reveal: 5.6, data: { L, s, el, path, end: lane, R } };
    }
  },
  domino(r) {
    const L = labels(r), [dud, decoy] = r.sample([0, 1, 2, 3], 2);
    return { ask: ['item:bomb:red', 'item:cross:red', '?'], ...place(L, dud, decoy), set: 'farm', dur: 6.4, hold: 'stay', reveal: 5, data: { L, dud, decoy, glassAt: r.i(3, 6), gapAt: r.i(2, 6), bend: Array.from({ length: 4 }, () => r.f(-0.25, 0.25)), hue: r.sample(COLORS, 4) } };
  },
  balance(r) {
    const cols = r.sample(COLORS, 3), its = r.sample(TINTABLE, 3).map((n, i) => `item:${n}:${cols[i]}`), [A, Bb, Cc] = its, a = r.i(2, 3), v = r.i(0, 2);
    const w = { [Bb]: 1, [A]: a, [Cc]: v === 0 ? a + 1 : v === 1 ? 2 * a - 1 + (a === 2 ? 0 : 0) : a + 2 };
    const eq = [[[A], Array(a).fill(Bb)], v === 0 ? [[Cc], [A, Bb]] : v === 1 ? [[Cc, Bb], [A, A]] : [[Cc], [A, Bb, Bb]]];
    const all = []; const rec = (i, cur) => { if (cur.length) all.push(cur); if (cur.length < 4) for (let k = i; k < 3; k++) rec(k, [...cur, its[k]]); }; rec(0, []);
    const W = c => c.reduce((s, x) => s + w[x], 0), big = c => c.filter(x => x === Bb).length;
    for (;;) {
      const right = r.pick(all.filter(c => W(c) >= 5 && big(c) <= 1 && c.length <= 3)), rw = W(right);
      const dec = all.filter(c => big(c) >= 2 && c.length >= Math.min(4, right.length + 1) && W(c) < rw && W(c) >= rw - 3), rest = all.filter(c => W(c) < rw && W(c) >= rw - 4 && c.length > 1);
      if (!dec.length || rest.length < 5) continue;
      const decoy = r.pick(dec), o = r.shuffle(rest).filter(c => optionId({ k: 'set', refs: c }) !== optionId({ k: 'set', refs: decoy })).slice(0, 2);
      if (o.length < 2) continue;
      const S = refs => ({ k: 'set', refs });
      return { ask: ['item:scale:red', 'item:down:red', '?'], right: S(right), decoy: S(decoy), others: o.map(S), set: 'factory', dur: 7.2, hold: 'stay', reveal: 4.6, data: { eq, w, size: { [Bb]: 1.55, [A]: 1.1, [Cc]: 0.85 } } };
    }
  },
  // —— 四、瞬时记忆与黑灯找茬 ——
  tavern(r) {
    const cs = r.sample(COLORS, 4), who = r.sample(SKINS, 4).map((s, i) => `skin:${s}:${cs[i]}`), hs = r.sample(HELD, 5), hc = r.sample(COLORS, 5);
    const it = hs.map((h, i) => `item:${h}:${isTintable(h) ? hc[i] : 'red'}`), [ch, dec] = r.sample([0, 1, 2, 3], 2);
    const o = i => ({ k: 'set', refs: [who[i], i === ch ? it[4] : it[i]] });
    return { ask: ['item:eye:red', 'item:swap:red', '?'], right: o(ch), decoy: o(dec), others: [0, 1, 2, 3].filter(i => i !== ch && i !== dec).map(o), set: 'tavern', dur: 8, hold: 'stay', data: { who, it, ch, dec } };
  },
  morph(r) {
    const base = r.pick(COLORS), cs = r.shuffle(COLORS.filter(c => c !== base)), paint = (p, s, c) => { const d = r.pick(COLORS); return d === c || !morphDuo(p, s) ? c : `${c}:${d}`; }, before = MORPH_PARTS.map((p, i) => { const s = r.i(0, MORPH_STYLES - 1); return [p, s, paint(p, s, cs[i])]; });
    const four = r.sample([0, 1, 2, 3, 4, 5], 4), ch = four[0], loud = four.find(i => i !== ch && ['wing', 'tail', 'crest'].includes(MORPH_PARTS[i])) ?? four[1];
    const after = before.map(p => p.slice()); after[ch][1] = (after[ch][1] + r.i(1, 2)) % 3; after[ch][2] = paint(after[ch][0], after[ch][1], r.pick(COLORS.filter(c => c !== cs[ch] && c !== base)));
    const o = i => ({ k: 'morph', parts: after, part: MORPH_PARTS[i], id: `part:${after[i].join(':')}` });
    return { ask: ['item:hat:purple', 'item:swap:red', '?'], right: o(ch), decoy: o(loud), others: four.filter(i => i !== ch && i !== loud).map(o), set: 'tavern', dur: 8, hold: 'stay', data: { base, before, after, ch, loud } };
  },
  brawl(r) {
    const cs = r.sample(COLORS, 4), who = r.sample(TINTED_SKINS, 4).map((s, i) => `skin:${s}:${cs[i]}`), [k, big] = r.sample([0, 1, 2, 3], 2);
    const hc = r.sample(COLORS, 4), toy = r.sample(HELD.filter(isTintable), 4).map((h, i) => `item:${h}:${hc[i]}`), o = i => ({ k: 'set', refs: [who[i], toy[i]] });
    return { ask: ['item:fist:red', 'item:one:red', '?'], right: o(k), decoy: o(big), others: [0, 1, 2, 3].filter(i => i !== k && i !== big).map(o), set: 'tavern', dur: 7, hold: 'stay', data: { who, toy, k, big, at: r.f(1.1, 1.9), fake: r.pick([0, 1, 2, 3].filter(i => i !== k && i !== big)) } };
  },
  // —— 五、立体洗牌与障眼法 ——
  barrels(r) {
    const L = labels(r);
    for (;;) {
      const s = r.i(0, 3), n = r.i(5, 6), fi = r.i(2, n - 1), si = r.pick([...Array(n).keys()].filter(i => i !== fi)), ops = []; let p = s, q = s;
      for (let k = 0; k < n; k++) {
        const near = k === fi ? p : r.chance(0.7) ? p : r.i(0, 3); let j; do j = r.i(0, 3); while (j === near);
        const [i, jj] = [Math.min(near, j), Math.max(near, j)], t = k === fi ? 'fake' : k === si ? 'stack' : 'swap'; ops.push({ t, i, j: jj });
        const mv = x => (x === i ? jj : x === jj ? i : x); if (t !== 'fake') p = mv(p); q = mv(q);
      }
      if (p === q || p === s) continue;
      return { ask: ['item:star:yellow', '>', '?'], ...place(L, p, q), set: 'farm', dur: 1.9 + n * 0.86 + 0.5, hold: 'stay', data: { L, s, ops, end: p } };
    }
  },
  cube(r) {
    const c = r.pick(COLORS), item = `item:${r.pick(TREASURE)}:${r.pick(COLORS.filter(x => x !== c))}`, rot = (i, ax, d) => { const v = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], a = (ax + 1) % 3, b = (ax + 2) % 3, w = v.slice(); w[a] = -d * v[b]; w[b] = d * v[a]; return (w[0] > 0 ? 1 : 0) | (w[1] > 0 ? 2 : 0) | (w[2] > 0 ? 4 : 0); };
    for (;;) {
      const s = r.i(0, 7), ops = Array.from({ length: 4 }, () => ({ ax: r.i(0, 2), d: r.sign(), fake: false })); ops[r.i(1, 3)].fake = true;
      if (ops.some((o, i) => i && o.ax === ops[i - 1].ax)) continue;
      let p = s, q = s; for (const o of ops) { if (!o.fake) p = rot(p, o.ax, o.d); q = rot(q, o.ax, o.d); }
      if (p === q || p === s) continue;
      const rest = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7].filter(i => i !== p && i !== q)).slice(0, 2), o = i => ({ k: 'corner', i, color: c, item });
      return { ask: [item, '>', '?'], right: o(p), decoy: o(q), others: rest.map(o), set: 'arcade', dur: 7.6, hold: 'stay', data: { color: c, item, s, ops, end: p } };
    }
  },
  bushes(r) {
    const L = labels(r);
    for (;;) {
      const cell = r.sample([0, 1, 2, 3, 4, 5, 6, 7, 8], 4), start = cell.slice(), gold = r.i(0, 3), ops = []; let slipped = false, ghost = null;
      for (let k = 0; k < 8; k++) {
        const wantSlip = !slipped && k >= 3, b = wantSlip ? gold : r.chance(0.45) ? gold : r.i(0, 3);
        if (!wantSlip && r.chance(0.35)) { const o = r.pick([0, 1, 2, 3].filter(i => i !== b)); ops.push({ t: 'swap', b, o, a: cell[b], z: cell[o] }); [cell[b], cell[o]] = [cell[o], cell[b]]; continue; }
        const x = cell[b] % 3, z = (cell[b] / 3) | 0, mv = r.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        for (const [dx, dz] of mv) {
          const f = n => { const X = x + dx * n, Z = z + dz * n; return X >= 0 && X < 3 && Z >= 0 && Z < 3 && !cell.includes(Z * 3 + X) ? Z * 3 + X : null; };
          if (f(1) === null) continue;
          if (wantSlip) { if (f(2) === null) continue; ops.push({ t: 'slip', b, a: cell[b], m: f(1), z: f(2) }); ghost = f(1); cell[b] = f(2); slipped = true; break; }
          ops.push({ t: 'move', b, a: cell[b], z: f(1) }); cell[b] = f(1); break;
        }
      }
      if (!slipped || ops.length < 7 || cell[gold] === start[gold]) continue;
      const g = [ghost % 3, (ghost / 3) | 0], dec = [0, 1, 2, 3].filter(i => i !== gold).sort((a, b) => Math.hypot(cell[a] % 3 - g[0], ((cell[a] / 3) | 0) - g[1]) - Math.hypot(cell[b] % 3 - g[0], ((cell[b] / 3) | 0) - g[1]))[0];
      return { ask: ['item:crown:yellow', '>', '?'], ...place(L, gold, dec), set: 'farm', dur: 2 + ops.length * 0.72 + 0.4, hold: 'stay', data: { L, start, ops, gold, end: cell } };
    }
  },
  // —— 七、预判、模仿与推理 ——
  race(r) {
    const sp = r.sample(RACERS, 4), cs = r.sample(COLORS, 4), toy = r.sample(HELD.filter(isTintable), 4).map((h, i) => `item:${h}:${duo(r, cs[i])}`), who = sp.map(s => 'cre:' + s), dur = 6.8, o = i => ({ k: 'set', refs: [who[i], toy[i]] });
    const hero = r.pick(['chili', 'chili', 'chili', 'banana', 'banana', null, null]); // 先定冠军遇到过什么，免得总是同一种赢法
    for (;;) {
      const T = (a, b) => +r.f(a, b).toFixed(2), V = (a, b) => +r.f(a, b).toFixed(3), slow = ev => (ev === 'chili' ? { v: V(0.034, 0.05), ev, at: T(3, 5.1) } : { v: V(0.05, 0.095), ev, at: ev ? T(2.6, ev === 'banana' ? 4.4 : 5.1) : 99 }); // 慢到吃了辣椒也追不上的，防止“有辣椒就选辣椒”
      const champ = hero === 'chili' ? { v: V(0.05, 0.085), ev: hero, at: T(3.4, 5.1) } : hero ? { v: V(0.115, 0.15), ev: hero, at: T(2.6, 4.4) } : { v: V(0.085, 0.118), ev: null, at: 99 }, le = r.pick(hero === 'chili' ? ['sleep', 'tired', null, 'banana'] : ['sleep', 'tired']), top = { v: V(0.1, 0.165), ev: le, at: le ? T(le === 'banana' ? 2.6 : 3.8, le === 'banana' ? 4.4 : 5.1) : 99 };
      const pool = ['sleep', 'tired', 'banana', null, null, ].filter(e => !e || (e !== le && e !== hero)), two = r.sample(pool, 2); if (hero !== 'chili' && r.chance(0.85)) two[0] = 'chili'; const lanes = r.shuffle([champ, top, ...two.map(slow)]), x = lanes.map(l => racePos(l, dur));
      if (Math.max(...x) > 0.78 || Math.min(...x) < 0.12) continue; const at = lanes.filter(l => l.ev).map(l => l.at).sort((a, b) => a - b); if (at.some((a, i) => i && a - at[i - 1] < 0.55)) continue;
      const left = lanes.map((l, i) => (racePace(l, dur) ? (1 - x[i]) / racePace(l, dur) : Infinity)), ord = [0, 1, 2, 3].sort((a, b) => left[a] - left[b]), win = ord[0], lead = x.indexOf(Math.max(...x));
      // 冠军要明显快（差三成半以上），且拉幕布时不是第一；领跑的要领先得看得出来
      if (lanes[win].ev !== hero || win === lead || left[ord[1]] < left[win] * 1.35 || left[win] > 6.5 || x[lead] - x[win] < 0.08) continue;
      return { ask: ['item:flag:red', 'item:one:red', '?'], right: o(win), decoy: o(lead), others: [0, 1, 2, 3].filter(i => i !== win && i !== lead).map(o), set: 'farm', dur, hold: 'close', reveal: 5, data: { who, toy, lanes, win, lead, left } };
    }
  },
  dance(r) {
    const cs = r.sample(COLORS, 4), who = r.sample(TINTED_SKINS, 4).map((s, i) => `skin:${s}:${cs[i]}`), hc = r.sample(COLORS, 4), toy = r.sample(HELD.filter(isTintable), 4).map((h, i) => `item:${h}:${hc[i]}`), [odd, show] = r.sample([0, 1, 2, 3], 2), o = i => ({ k: 'set', refs: [who[i], toy[i]] });
    const beat = 0.8, seq = []; while (seq.length < 8) { const m = r.pick(Object.keys(WRONG)); if (m !== seq.at(-1) && WRONG[m] !== seq.at(-1)) seq.push(m); }
    const bad = r.pick([[2, 4, 6], [2, 4, 7], [2, 5, 7], [3, 5, 7], [1, 4, 6], [1, 3, 6]]);
    return { ask: ['item:bell:yellow', 'item:cross:red', '?'], right: o(odd), decoy: o(show), others: [0, 1, 2, 3].filter(i => i !== odd && i !== show).map(o), set: 'arcade', dur: 0.9 + 8 * beat + 0.3, hold: 'close', reveal: 4.8, data: { who, toy, odd, show, beat, seq, bad } };
  },
  bridge(r) {
    const L = labels(r), N = 9, [good, sly] = r.sample([0, 1, 2, 3], 2), rows = Array.from({ length: 4 }, () => Array(N).fill('ok'));
    // sly 只有一块坏板；另外两座各两处毛病，最多一座有一眼能看出的缺口。补丁是好板，随机撒，不透露答案
    rows[sly][r.i(2, 7)] = 'crack'; const holed = r.pick([0, 1, 2, 3].filter(i => i !== good && i !== sly)); rows.forEach((a, i) => { if (i !== good && i !== sly) { const [p, q] = r.pick([[2, 5], [2, 6], [3, 6], [4, 7], [3, 7], [1, 5]]); a[p] = 'crack'; a[q] = i === holed ? 'gap' : 'crack'; } r.sample([0, 1, 2, 3, 4, 5, 6, 7, 8].filter(j => a[j] === 'ok'), r.i(1, 3)).forEach(j => (a[j] = 'patch')); });
    return { ask: ['skin:bear:orange', '>', 'item:flag:green', '?'], ...place(L, good, sly), set: 'farm', dur: 7.2, hold: 'close', reveal: 5, data: { L, rows, good, sly, N, order: r.shuffle([0, 1, 2, 3]) } };
  },
  liar(r) {
    const cs = r.sample(COLORS, 4), L = r.sample(TINTABLE.filter(n => n !== 'cake'), 4).map((n, i) => `item:${n}:${duo(r, cs[i])}`), sk = r.sample(TINTED_SKINS, 4).map((s, i) => `skin:${s}:${cs[i]}`);
    for (;;) {
      const says = [0, 1, 2, 3].map(i => { const yes = r.chance(0.4); return { who: yes ? r.pick([0, 1, 2, 3].filter(k => k !== i)) : r.i(0, 3), yes }; }), key = says.map(s => s.who + '' + s.yes);
      const T = thieves(says); if (T.length !== 1 || new Set(key).size < 4) continue; const yes = says.filter(s => s.yes).length; if (yes < 1 || yes > 2) continue;
      const thief = T[0], liar = says.findIndex(s => !truth(s, thief)), blamed = says.find(s => s.yes && s.who !== thief)?.who, decoy = blamed ?? (liar !== thief ? liar : [0, 1, 2, 3].find(k => k !== thief));
      return { ask: ['item:cake:pink', '>', '?'], ...place(L, thief, decoy), set: 'tavern', dur: 7.4, hold: 'stay', reveal: 5.2, data: { L, sk, says, thief, liar } };
    }
  },
  // —— 六、视错觉与反差 ——
  jelly(r) {
    const kind = r.pick(JELLY), cs = r.sample(COLORS, 4), mode = r.pick(['count', 'volume']);
    const many = { n: r.i(8, 10), s: 1 }, few = { n: r.i(2, 3), s: 3 }, mid = [{ n: r.i(3, 4), s: 2 }, { n: r.i(5, 6), s: 1 }], spec = mode === 'count' ? [many, few, ...mid] : [few, many, ...mid];
    const acc = r.pick([null, ...COLORS.filter(c => !cs.includes(c))]), two = cs.map(() => (acc ? ':' + acc : '')); // 四组共用副色，只靠主色区分
    const J = cs.map((c, i) => ({ ref: `item:${kind}:${c}${two[i]}`, color: c, ...spec[i], v: mode === 'count' ? spec[i].n : spec[i].n * spec[i].s ** 3 }));
    const drops = r.shuffle(J.flatMap((j, i) => Array.from({ length: j.n }, () => ({ i, s: j.s, x: r.next(), z: r.next() }))));
    return { ask: mode === 'count' ? ['item:crown:yellow', `item:${kind}:grey`, 'x', '?'] : ['item:crown:yellow', `item:${kind}:grey`, 'item:beaker:cyan', '?'], ...place(J.map(j => j.ref), 0, 1), set: 'factory', dur: 7, hold: 'close', data: { J, drops, mode } };
  },
  forge(r) {
    const ref = `item:${r.pick(['star', 'gem', 'heart', 'bolt', 'flower', 'moon', 'crown'])}:${duo(r, r.pick(COLORS))}`, n = r.i(4, 9), toe = r.i(1, 2), sweat = 1, smoke = n < 8 ? r.i(0, 1) : 0;
    const beats = ['hit', ...r.shuffle([...Array(n - 1).fill('hit'), ...Array(toe).fill('toe'), 'sweat', ...Array(smoke).fill('smoke')])], gap = Math.min(0.78, 7.6 / beats.length);
    return { ask: ['item:hammer:red', '=', ref, 'x', '?'], ...numbers(r, n, n + toe + sweat + smoke, ref), set: 'factory', dur: 0.7 + beats.length * gap + 0.3, hold: 'close', data: { ref, beats, gap } };
  },
  paint(r) {
    const cs = r.sample(COLORS, 4), hats = r.sample(SLIME_HATS, 4), S = cs.map((c, i) => (hats[i] === 'none' ? `slime:${c}:none` : `slime:${c}:${hats[i]}:${r.pick(COLORS.filter(x => x !== c))}`)), nb = c => { const x = c % 5, z = (c / 5) | 0, o = []; if (x) o.push(c - 1); if (x < 4) o.push(c + 1); if (z) o.push(c - 5); if (z < 4) o.push(c + 5); return o; };
    for (;;) {
      const bucket = r.pick([6, 7, 8, 11, 12, 13, 16, 17, 18]), pos = r.sample([0, 2, 4, 10, 14, 20, 22, 24], 4), start = pos.slice(), g = Array(25).fill(-1), hops = [], STEP = 0.23, T = 22;
      pos.forEach((c, i) => (g[c] = i));
      for (let k = 0; k < T; k++) for (let i = 0; i < 4; i++) {
        if (i === 1 ? false : (k + i) % 2) continue; // 1 号是“抢跑王”，速度翻倍
        const opt = nb(pos[i]).filter(c => c !== bucket && !pos.includes(c)); if (!opt.length) continue;
        const best = opt.filter(c => g[c] !== i), to = r.pick(best.length && r.chance(0.75) ? best : opt); hops.push({ i, a: pos[i], z: to, at: 0.6 + k * STEP }); pos[i] = to; g[to] = i;
      }
      const cnt = a => [0, 1, 2, 3].map(i => a.filter(c => c === i).length), c0 = cnt(g); if (Math.max(...c0) !== c0[1] || c0.filter(v => v === c0[1]).length > 1) continue;
      const w = [0, 2, 3].find(i => nb(pos[i]).includes(bucket)); if (w === undefined) continue;
      const at = 0.6 + T * STEP + 0.15, h = g.slice(); hops.push({ i: w, a: pos[w], z: bucket, at, splash: true }); const bx = bucket % 5, bz = (bucket / 5) | 0; for (let i = 0; i < 25; i++) if (i % 5 === bx || ((i / 5) | 0) === bz) h[i] = w;
      const c1 = cnt(h); if (Math.max(...c1) !== c1[w] || c1.filter(v => v === c1[w]).length > 1) continue;
      return { ask: ['item:crown:yellow', 'block:grey', '?'], ...place(S, w, 1), set: 'arcade', dur: at + 0.85, hold: 'close', data: { S, cs, start, hops, bucket, final: c1 } };
    }
  },
};
export const META = {
  flock: ['披着羊皮的方块狼', 1], conveyor: ['流水线真假水果', 1], snake: ['贪吃蛇钻洞', 1], jelly: ['果冻缸：颗数vs体积', 1], paint: ['史莱姆刷漆', 1], race: ['动物赛跑', 1],
  tavern: ['像素酒馆停电夜', 2], barrels: ['哥布林叠桶洗牌', 2], forge: ['铁匠铺真假火花', 2], morph: ['魔法变身箱', 2], brawl: ['谁先动的手', 2], dance: ['跳错的舞者', 2],
  wall: ['墙后藏着啥', 3], pinball: ['云雾弹珠台', 3], domino: ['多米诺谁哑火', 3], balance: ['像素天平', 3], bridge: ['大熊过河', 3],
  fit: ['魔方缺哪块', 4], shadow: ['剪影叠罗汉', 4], cube: ['巨型魔方拧宝箱', 4], bushes: ['草丛忍者', 4], liar: ['谁偷吃了蛋糕', 4],
};
