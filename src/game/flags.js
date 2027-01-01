/**
 * 队长旗（1 钻仙女棒）。每个平台一面旗，本题送得最多的人持旗；平手时原来的队长守住。
 * 旗跟着人走：改选就换平台。还没选答案、或这题已锁定时送的，留到下次选好答案再插。
 */
/** 本题累计根数 → 旗子等级；越送旗越华丽，满级后每 10 根仍放烟花 */
export const TIER = [1, 5, 10, 30];
export const tier = n => TIER.filter(k => n >= k).length;
/** 到下一级的进度 0~1；满级后按每 10 根一轮 */
export const toNext = n => { const t = tier(n); if (t >= TIER.length) return (n % 10) / 10; const a = TIER[t - 1] || 0; return (n - a) / (TIER[t] - a); };
export class Flags {
  constructor() { this.m = new Map(); this.bank = new Map(); this.hold = [null, null, null, null]; }
  /** open=false 表示这题已经锁定，记到下一题。返回这人本题的总数 */
  give(uid, n, open = true) { if (!open) { const v = (this.bank.get(uid) || 0) + n; this.bank.set(uid, v); return v; } const e = this.m.get(uid) || { n: 0, at: -1 }; e.n += n; this.m.set(uid, e); return e.n; }
  /** 新一题：插过的旗收走，没插出去的留着 */
  next() { for (const [k, e] of this.m) if (e.at >= 0) this.m.delete(k); for (const [k, n] of this.bank) this.give(k, n); this.bank.clear(); this.hold = [null, null, null, null]; }
  /** choice(uid) 返回这人选的平台或 -1。返回换了队长的平台 */
  sync(choice) {
    if (!this.m.size) return []; for (const [k, e] of this.m) e.at = choice(k);
    const out = []; for (let i = 0; i < 4; i++) {
      let best = this.hold[i], top = best && this.m.get(best)?.at === i ? this.m.get(best).n : (best = null, 0);
      for (const [k, e] of this.m) if (e.at === i && e.n > top) { best = k; top = e.n; } if (best !== this.hold[i]) { this.hold[i] = best; if (best) out.push(i); }
    } return out;
  }
  count(uid) { return this.m.get(uid)?.n || 0; }
  /** 还差几根能夺下自己平台的旗；已是队长、或还没选答案返回 0 */
  gap(uid) { const e = this.m.get(uid), h = e && e.at >= 0 ? this.hold[e.at] : null; return h && h !== uid ? this.count(h) - e.n + 1 : 0; }
  /** 手里还没插出去的 */
  stock(uid) { const e = this.m.get(uid); return (e && e.at < 0 ? e.n : 0) + (this.bank.get(uid) || 0); }
  /** 揭晓点名：带的人最多的队长；人数一样先夸带对的。没人跟的不点 */
  star(picks, correct) {
    return this.hold.map((uid, i) => (uid ? { uid, i, right: i === correct, n: picks.filter(p => p.pick === i && p.id !== uid).length } : null)).filter(c => c?.n).sort((a, b) => b.n - a.n || b.right - a.right)[0] || null;
  }
}
