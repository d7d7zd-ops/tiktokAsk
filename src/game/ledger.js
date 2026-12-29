import { GEN, META, optionId } from '../levels/gen.js';

/**
 * 整场直播的“去重账本”。
 *  - 正确答案（观众在台上看到的那个东西）整场只出现一次：键 = 选项外观
 *  - 正确字母 A/B/C/D 均衡且尽量不连号，防止押宝
 *  - 关卡按难度曲线抽取，同题型不会短时间重复
 */
/** 一局几题；难度逐步升高。两种排法隔局轮换，让 18 个题型的题库消耗得一样快 */
export const ROUNDS = 7;
const TIERS = [[1, 1, 2, 2, 3, 3, 4], [1, 1, 2, 2, 3, 4, 4]];
export const tierOf = (game, round) => TIERS[game % 2][round - 1];

export class QuizMaster {
  constructor(rng, used = []) { this.r = rng; this.used = new Set(used); this.letters = []; this.bags = {}; this.recent = []; this.exhausted = 0; }
  pickLevel(round) {
    let bag = this.bags[round];
    if (!bag?.length) { const all = Object.keys(META).filter(k => META[k][1] === round); bag = this.bags[round] = this.r.shuffle(all); if (bag.length > 1 && bag[bag.length - 1] === this.last?.[round]) bag.unshift(bag.pop()); }
    const id = bag.pop(); (this.last ||= {})[round] = id; return id;
  }
  pickLetter() {
    const cnt = [0, 0, 0, 0]; for (const l of this.letters.slice(-12)) cnt[l]++;
    const prev = this.letters.at(-1), l = this.r.weighted(cnt.map((c, i) => (i === prev ? 0.12 : 1) / (1 + c) ** 2)); this.letters.push(l); return l;
  }
  next(round, force) {
    const tryLevel = (id, n) => { for (let k = 0; k < n; k++) { const q = GEN[id](this.r); if (!this.used.has(optionId(q.right))) return { id, q }; } return null; };
    let hit = tryLevel(force || this.pickLevel(round), 90);
    if (!hit) for (const id of this.r.shuffle(Object.keys(GEN))) if ((hit = tryLevel(id, 60))) break;
    if (!hit) { this.exhausted++; this.used.clear(); hit = { id: 'flock', q: GEN.flock(this.r) }; }
    const { id, q } = hit, correct = this.pickLetter(), options = []; this.used.add(optionId(q.right));
    const rest = this.r.shuffle([q.decoy, ...q.others]); let trap = -1;
    for (let i = 0; i < 4; i++) { if (i === correct) options[i] = q.right; else { options[i] = rest.pop(); if (options[i] === q.decoy) trap = i; } }
    return { ...q, id, name: META[id][0], options, correct, trap, key: optionId(q.right) };
  }
}
