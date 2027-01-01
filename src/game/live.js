import { Rng } from '../core/rng.js';

/**
 * 直播事件源接口。游戏只依赖 on('chat' | 'member')，字段沿用 TikTok 直播评论的常见形状：
 *   chat   { uniqueId, nickname, comment }
 *   gift   { uniqueId, nickname, gift: 'wand'.. 或 giftName: '仙女棒'.., repeatCount }  连击礼物请传“新增数量”
 *   like   { uniqueId, nickname, likeCount }  likeCount 传这一批新增的赞，不是累计 totalLikeCount
 *   member { uniqueId, nickname }
 *   以上事件都可以带 avatar（头像网址，TikTok 的 profilePictureUrl）；不带就用模拟头像
 * 接真实接口时：新建一个同样 emit 这两个事件的类，在 main.js 里替换 MockLive 即可。
 */
export const cleanName = s => [...String(s ?? '').replace(/[\p{Cc}\p{Cs}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 24).join('') || 'Player';
export class LiveSource {
  constructor() { this.h = {}; }
  on(e, f) { (this.h[e] ||= []).push(f); return this; }
  /** 外来数据统一在这里清洗：没有 uniqueId 的丢掉，昵称去掉控制符和会打乱排版的方向符并限长 */
  emit(e, d) { if (d && 'uniqueId' in d || ['chat', 'gift', 'like', 'member'].includes(e)) { if (d?.uniqueId == null || d.uniqueId === '') return; d = { ...d, uniqueId: String(d.uniqueId), nickname: cleanName(d.nickname) }; if ('comment' in d) d.comment = String(d.comment ?? '').slice(0, 200); } for (const f of this.h[e] || []) f(d); }
}
/** 弹幕 → 台号(0..3) 或 -1。只认单个字母 A/B/C/D，大小写都行（首尾空格忽略） */
export function parseChoice(txt) {
  const s = String(txt ?? '').trim(); return /^[A-Da-d]$/.test(s) ? s.toUpperCase().charCodeAt(0) - 65 : -1;
}
const NAMES = 'Mika_07,luna.moon,小鱼干,Tomás,ayşe♡,NoobKing,Priya✨,ジュン,민지쓰,Omar.K,chloe_x,BigBen,阿柴不柴,Sofía,Кот Борис,pixelpapa,Yuki,Diego99,Nana🍌,Kwame,lil.toast,Hana하나,Marek,Zoë,熊猫快跑,Ravi,ElenaP,sk8rboi,Ngọc,Jules,mochi_mo,Big Tony,Aïcha,Leo🦁,可乐加冰,Fatima,Oskar,Bruna,タコ焼き,Ivy,Sam_the_ham,Lucía,Viktor,peach.y,Dante,爱吃西瓜,Amara,Finn,Kaia,Jin,wafflz,Nico,Dilan,Rosa,TurboSnail,Emre,Lina,ghostpepper,Mateo,Suki,Bao,Olga,cactusjack_,Theo,Yara,Kim진,Pablo,sunnyside,Ines,Duc,Marta,koala.kev,Anders,Noor,ミカン,Gus,Elif,Paolo,DJ Bun,Tara'.split(',');
const TALK = { show: ['👀', 'wait what', '看仔细了', 'lol', 'ez', '???', 'that one is sus', 'ㅋㅋㅋ', '哈哈哈', 'ojo 👁️', 'なにこれw', 'omg'], choose: ['trust me', '跟我走!', 'nooo', 'vamos', '别信他', '100% sure', '大丈夫?', 'uhh'], dead: ['NOOOO', '😭😭', '看漏了', 'jajaja', 'so close', '억울해', 'I KNEW IT', 'next time', '再来'], win: ['EZ 😎', 'LETS GOO', '眼神好!', 'gg', 'やった', '👑👑👑'] };

export class MockLive extends LiveSource {
  constructor(seed) { super(); this.r = new Rng(seed ^ 0x5bd1e995); this.v = []; this.target = 0; this.q = []; this.t = 0; this.n = 0; this.gifting = true; this.lag = 0; this.nextGift = 9; this.nextLike = 2; }
  setViewers(n) { this.target = n; }
  add() { const i = this.n++, base = NAMES[i % NAMES.length]; const v = { uniqueId: 'mock_' + i, nickname: i < NAMES.length ? base : base + ((i / NAMES.length) | 0), skill: this.r.f(0.25, 0.95), slow: this.r.f(0, 1) }; this.v.push(v); return v; }
  /** lag 秒后观众才看到画面，弹幕再花不到 1 秒传回来 */
  say(v, comment, at = 0) { this.q.push({ at: this.t + at + (this.lag ? this.lag + this.r.f(0.3, 0.95) : 0), v, comment }); }
  chatter(kind, n, span) { for (let i = 0; i < n; i++) if (this.v.length) this.say(this.r.pick(this.v), this.r.pick(TALK[kind]), this.r.f(0, span)); }
  /** 导演在每次换拍时通知；模拟观众据此“看题”并发弹幕 */
  phase(p, d) {
    const r = this.r; this.waiting = p === 'lobby';
    if (p === 'show') this.chatter('show', 5, d.dur); if (p === 'reveal') { this.chatter('dead', 6, 3); this.chatter('win', 3, 3); }
    if (p === 'sealed') { // 魔法镜封台：原本选它的人改选
      const redo = new Set(d.evicted); this.q = this.q.filter(m => { const x = parseChoice(m.comment) === d.i; if (x) redo.add(m.uniqueId); return !x; });
      for (const v of this.v) if (redo.has(v.uniqueId)) { let c = this.pick(v); for (let k = 0; k < 20 && d.all.includes(c); k++) c = this.pick(v); if (!d.all.includes(c)) this.say(v, 'ABCD'[c], r.f(0.2, Math.max(0.5, d.left - 1.4))); } return; }
    if (p === 'flag') { // 有人插旗：还没发出去的弹幕里，一部分人跟着队长选
      for (const m of this.q) if (m.at > this.t + this.lag && m.v.uniqueId !== d.uid && parseChoice(m.comment) >= 0 && r.chance(0.3)) m.comment = 'ABCD'[d.i]; return; }
    if (p !== 'choose') return; this.chatter('choose', 4, 7);
    const { quiz, round, dur } = d, base = [0, 0.7, 0.62, 0.56, 0.52][round], cold = [0, 1, 2, 3].filter(i => i !== quiz.correct && i !== quiz.trap);
    // 每题“难度手感”抖动：偶尔几乎全军覆没，制造独狼时刻
    const mood = r.chance(0.09) ? -0.42 : r.f(-0.14, 0.16), letters = ['ABCD', 'abcd'];
    this.pick = v => { const x = r.next(), p = Math.min(0.95, Math.max(0.03, base + mood + (v.skill - 0.6) * 0.6)); return x < p ? quiz.correct : x < p + (1 - p) * 0.72 ? quiz.trap : r.pick(cold); };
    for (const v of this.v) {
      if (r.chance(0.04)) continue; const pick = () => this.pick(v);
      const fmt = i => { return letters[v.skill > 0.6 ? 0 : 1][i]; }, a = pick(), t0 = 0.25 + r.next() ** 1.5 * (dur - 3.2);
      this.say(v, fmt(a), t0); if (r.chance(0.16)) { let b = r.chance(0.5) ? pick() : r.i(0, 3); if (b === a) b = (a + 1 + r.i(0, 2)) % 4; this.say(v, fmt(b), dur - r.f(0.9, 3)); }
    }
  }
  update(dt) {
    this.t += dt;
    if (this.gifting && this.v.length && this.t > this.nextGift) { const r = this.r, id = ['wand', 'mirror', 'battery', 'heart', 'airdrop'][r.weighted([64, 13, 11, 5, 3])], v = r.pick(this.v); this.nextGift = this.t + r.f(3, 9); this.emit('gift', { uniqueId: v.uniqueId, nickname: v.nickname, gift: id, repeatCount: id === 'wand' ? r.pick([1, 1, 3, 5, 10]) : 1 }); }
    if (this.v.length && this.t > this.nextLike) { const r = this.r, v = r.pick(this.v); this.nextLike = this.t + r.f(0.5, 1.5) * 150 / this.v.length; this.emit('like', { uniqueId: v.uniqueId, nickname: v.nickname, likeCount: r.i(3, 15) }); }
    if (this.v.length < this.target && this.r.chance(Math.min(1, dt * 30))) { for (let k = 0; k < 2 && this.v.length < this.target; k++) this.emit('member', this.add()); } if (this.v.length > this.target) { const v = this.v.pop(); this.q = this.q.filter(m => m.v !== v); this.emit('leave', v); }
    if (this.waiting && this.v.length && this.r.chance(dt * 3)) this.say(this.r.pick(this.v), this.r.pick([...'ABCDabcd'])); // 大厅里陆续有人发弹幕入场
    const due = this.q.filter(m => m.at <= this.t); if (due.length) { this.q = this.q.filter(m => m.at > this.t); due.sort((a, b) => a.at - b.at).forEach(m => this.emit('chat', { uniqueId: m.v.uniqueId, nickname: m.v.nickname, comment: m.comment })); }
  }
}
