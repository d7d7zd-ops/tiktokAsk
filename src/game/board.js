/** 排行榜：本局榜（每局清零）+ 今日榜（存在开播电脑上，刷新不丢）。
 *  只看本人选的答案：靠命保下来、空投自动答对的题都不给分，但能保住连对。活着答对才有分，小云朵答对只累计连对和复活进度。 */
const KEY = 'voxelwatch.board.v1', KEEP = 6 * 3600e3, MAX = 3000;
/** used 为开抢后多少秒最后一次改选，dur 为抢答时长；streak 是算上这一题的连对数 */
export const points = (used, dur, streak) => 100 + Math.round(50 * Math.max(0, 1 - used / dur)) + Math.min(100, 20 * Math.max(0, streak - 1));
const byDay = (a, b) => b.day - a.day || a.time - b.time || (a.id < b.id ? -1 : 1), byGame = (a, b) => b.game - a.game || a.time - b.time || (a.id < b.id ? -1 : 1);

export class Board {
  /** store 传 localStorage 或 null（测试、截图模式不存） */
  constructor(store = null, now = () => Date.now()) { this.store = store; this.now = now; this.map = new Map(); this.king = null; this.asked = 0; this.lastCrown = -99; this.recent = []; this.kinds = []; this.snap = new Map(); this.load(); this.rk = this.ranks(); }
  load() {
    try {
      const d = JSON.parse(this.store?.getItem(KEY) || 'null'); if (!d) return; const day = x => new Date(x).toDateString(); if (day(d.at) !== day(this.now()) && this.now() - d.at > KEEP) return;
      for (const [id, name, skin, color, s, right, time] of d.list) this.map.set(id, { id, name, skin: skin === 'skeleton' ? 'fox' : skin, color, day: s, game: 0, streak: 0, right, time }); this.king = this.map.has(d.king) ? d.king : null; this.asked = d.asked || 0;
    } catch { /* 存储不可用或内容损坏时，从空榜开始 */ }
  }
  save() { if (!this.store) return; try { this.store.setItem(KEY, JSON.stringify({ at: this.now(), king: this.king, asked: this.asked, list: this.top('day', MAX).map(e => [e.id, e.name, e.skin, e.color, e.day, e.right, Math.round(e.time)]) })); } catch { /* 存不下就只留在内存 */ } }
  clear() { this.map.clear(); this.rk = new Map(); this.king = null; this.asked = 0; this.recent = []; this.snap = new Map(); this.lastCrown = -99; try { this.store?.removeItem(KEY); } catch { /* 同上 */ } }
  entry(p) { let e = this.map.get(p.id); if (!e) this.map.set(p.id, (e = { id: p.id, day: 0, game: 0, streak: 0, right: 0, time: 0 })); e.name = p.name; e.skin = p.skin; e.color = p.color; return e; }
  /** 刷新页面后老玩家回来，形象不变 */
  look(id) { const e = this.map.get(id); return e ? { skin: e.skin, color: e.color } : null; }
  top(k = 'day', n = 5) { return [...this.map.values()].filter(e => e[k] > 0).sort(k === 'day' ? byDay : byGame).slice(0, n); }
  ranks() { return new Map(this.top('day', Infinity).map((e, i) => [e.id, i + 1])); }
  /** 新的一局：本局分清零，记住开局时的名次和分数，局末用来算爬升 */
  startGame() { const r = this.ranks(); this.snap = new Map([...r].map(([id, rank]) => [id, { rank, day: this.map.get(id).day }])); for (const e of this.map.values()) e.game = 0; }
  /** 结算一题。list: [{p, right, used, ghost, saved}]，saved 表示这题靠命或空投保下来；mult 为倍数（最后一题双倍）；返回该被全场点名的人，没人答对返回 null */
  settle(list, dur, mult = 1) {
    const before = this.ranks(), old = this.king; this.asked++; const won = [];
    for (const { p, right, used, ghost, saved } of list) {
      if (!right) { if (saved) continue; const e = this.map.get(p.id); if (e) e.streak = 0; continue; }
      const e = this.entry(p); e.streak++; const add = ghost ? 0 : points(used, dur, e.streak) * mult; if (!ghost) { e.right++; e.time += used; } e.day += add; e.game += add; won.push({ e, used, ghost, add });
    }
    const after = this.ranks(), first = this.top('day', 1)[0]; let crown = null; if (first && first.id !== this.king && this.asked >= 4) { this.king = first.id; if (this.asked - this.lastCrown >= 4) { this.lastCrown = this.asked; crown = { kind: 'king', id: first.id, e: first, old: this.map.get(old) || null }; } }
    this.save(); if (crown) return crown; if (!won.length) return null;
    // 按稀罕程度挑一个主角；刚用过的类型、刚被点过名的人往后排，让更多人露脸
    const fast = won.reduce((a, b) => (b.used < a.used ? b : a)), c = [];
    for (const w of won) {
      const id = w.e.id, now = after.get(id), was = before.get(id) || Infinity, base = this.recent.includes(id) ? -60 : 0, same = k => (this.kinds[0] === k ? -45 : this.kinds[1] === k ? -20 : 0);
      if (this.asked > 4 && now <= 3 && was > now) c.push({ s: base + same('rank') + 100 - now * 5, kind: 'rank', n: now, w });
      if (w.e.streak >= 3) c.push({ s: base + same('streak') + 40 + Math.min(45, w.e.streak * 6), kind: 'streak', n: w.e.streak, w });
      if (this.asked > 8 && was < Infinity && was - now >= 5) c.push({ s: base + same('climb') + 45 + Math.min(35, was - now), kind: 'climb', n: was - now, w });
      if (w === fast && !w.ghost) c.push({ s: base + same('fast') + 55, kind: 'fast', n: Math.max(0.1, w.used).toFixed(1), w });
    }
    if (!c.length) return null; const b = c.reduce((x, y) => (y.s > x.s ? y : x)); this.recent = [...this.recent, b.w.e.id].slice(-10); this.kinds = [b.kind, this.kinds[0]]; return { kind: b.kind, n: b.n, id: b.w.e.id, e: b.w.e };
  }
  /** 局末爬升动画的数据：今日前 n 名，附开局时的名次和分数 */
  climb(n = 5) { return this.top('day', n).map((e, i) => { const s = this.snap.get(e.id); return { id: e.id, name: e.name, skin: e.skin, color: e.color, rank: i + 1, was: s?.rank ?? null, from: s?.day ?? 0, to: e.day }; }); }
}

/** 光荣榜挑人：最久没上过榜的优先，同样久的答得快的优先。seen 记每人上次上榜是第几题，会被更新 */
export function faces(list, seen, now, n = 7) {
  const out = list.slice().sort((a, b) => (seen.get(a.id) ?? -1) - (seen.get(b.id) ?? -1) || (a.used || 0) - (b.used || 0)).slice(0, n); for (const p of out) seen.set(p.id, now); return out.map(p => ({ id: p.id, name: p.name }));
}
