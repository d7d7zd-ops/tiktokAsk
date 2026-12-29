import { QuizMaster } from './ledger.js';
import { Rng, fx } from '../core/rng.js';
import { PLAY } from '../levels/play.js';
import { THEMES } from '../world/themes.js';
import { GIMMICKS, platPos } from '../world/arena.js';
import { TEAM } from '../vox/palette.js';
import { parseChoice } from './live.js';
import { mesh, vmesh } from '../vox/assets.js';
import { Vox } from '../vox/model.js';
import { step, outBack, clamp } from '../core/ease.js';

export const ROUNDS = 4;
export const CHOOSE = 9; const JUDGE = 5.3;
/** 四拍循环：show 演题 → choose 抢台 → judge 双段处刑 → reveal 揭秘 → (reset) … → podium */
export class Director {
  constructor(o) { Object.assign(this, o); this.r = new Rng(o.seed); this.quiz = new QuizMaster(new Rng(o.seed ^ 0x77777777)); this.game = 0; this.total = 0; this.phase = 'boot'; this.pt = 0; this.force = null; this.log = []; this.dir = null; this.chooseDur = CHOOSE; }
  bind(live) {
    live.on('member', m => this.players.join(m.uniqueId, m.nickname, !this.canJoin())); live.on('leave', m => this.players.leave(m.uniqueId)); live.on('chat', m => this.chat(m)); live.on('gift', m => this.gifts.receive(m));
  }
  canJoin() { return this.phase === 'boot' || this.phase === 'intro' || this.phase === 'podium' || (this.round === 1 && (this.phase === 'show' || this.phase === 'choose')); }
  chat(m) {
    const c = parseChoice(m.comment); this.hud.feed(m, c); if (c < 0) return; let p = this.players.map.get(m.uniqueId); if (!p) p = this.players.join(m.uniqueId, m.nickname, !this.canJoin(), m.you); if (this.phase !== 'choose') return; const was = p.choice; this.players.choose(p, c, this.boxMode); if (was !== c && p.you) this.audio.play('jump');
  }
  enter(phase) {
    this.phase = phase; this.pt = 0; const { theatre: S, arena: A, players: P, audio, view, live, hud } = this; const f = this['on_' + phase]; f?.call(this, S, A, P, audio, view, live, hud); hud.phase(phase, this);
  }
  start() { S0(this); this.enter('intro'); }
  on_intro(S, A, P) {
    this.game++; this.round = 0; const th = THEMES[(this.game - 1 + this.themeOff) % THEMES.length]; this.view.setTheme(th); this.sea.setTheme(th); S.clear(); S.bubble(null); S.setStage(this.r.pick(['farm', 'tavern', 'factory', 'arcade'])); S.curtain(0); A.rebuild(); A.setOptions(null); A.bridge(false); P.reset(); for (const p of P.list) { p.solo = false; p.wands = Math.max(0, (p.wands || 0) - (p.wandsOld || 0)); p.wandsOld = 0; } this.audio.bgm = 'calm'; this.view.push = 0; this.audio.play('fanfare');
  }
  on_show(S, A, P, audio) {
    this.round++; this.total++; const q = (this.q = this.quiz.next(this.round, this.force)); this.force = null; this.boxMode = this.round === ROUNDS;
    this.chooseDur = CHOOSE; this.gifts.onRound(); P.sealed.clear(); this.log.push({ n: this.total, id: q.id, name: q.name, letter: q.correct, key: q.key }); S.clear(); S.setStage(q.set); this.dir = PLAY[q.id](S, q); this.holdCam = { ...this.view.tcTo, ...(S.tiltTo ? { pitch: S.tiltTo + 0.34 } : {}) }; S.bubble(null); S.curtain(1); this.openAt = 0.35; A.bridge(false); A.showHolo(false); A.setOptions(q.options); audio.bgm = 'calm'; for (const p of P.list) { p.choice = -1; p.happy = p.scared = false; p.box = 0; } this.bubbled = false; this.live.phase('show', { dur: q.dur });
  }
  /** 礼物专场：在两关之间插播，结束后接着演下一关 */
  gap(next) { const g = this.round < ROUNDS || next === 'intro' ? this.gifts.take(this.gapN || 0) : null; if (!g) { this.gapN = 0; return this.enter('show'); } this.gapN = (this.gapN || 0) + 1; this.enter('special'); this.gifts.begin(g); }
  on_special(S, A, P) { A.bridge(false); P.sealed.clear(); }
  on_choose(S, A, P, audio) { audio.bgm = 'rush'; A.bridge(true); audio.play('bridge'); A.showHolo(true); audio.play('holo'); if (this.q.hold === 'close') S.curtain(0); this.lastTick = 99; this.live.phase('choose', { quiz: this.q, round: this.round, dur: this.chooseDur }); }
  on_judge(S, A, P, audio) {
    audio.bgm = 'none'; audio.play('lock'); A.bridge(false); P.lockBoxes(); this.steps = {}; P.safe = this.q.correct; for (const p of A.plats) p.warn = 1; for (const p of P.list) if (p.state === 'alive') p.scared = p.at >= 0;
    // 发呆没选台的人：由安全岛弹去随机错台（防挂机）
    const q = this.q; for (const p of P.list) if (p.state === 'alive' && p.at < 0 && !(p.pass > 0)) { p.box = 0; p.choice = this.r.pick([0, 1, 2, 3].filter(i => i !== q.correct)); P.seat(p, p.choice); const s = P.slot(p); p.fx = { k: 'fly', t: -0.1, a: p.pos.clone(), b: { x: s[0], y: 0, z: s[1] } }; p.path = []; }
    const wrong = [0, 1, 2, 3].filter(i => i !== q.correct), n = P.counts().c; const last = wrong.sort((a, b) => n[b] - n[a] || (b === q.trap) - (a === q.trap))[0]; this.last = last; this.cold = wrong.filter(i => i !== last); this.gims = this.r.sample(GIMMICKS, 3); if (this.forceGim) this.gims[2] = this.forceGim; this.dead = 0;
  }
  exec(i, gim) { const d = this.arena.execute(i, gim); this.dead += this.players.kill(i, gim, d); }
  on_reveal(S, A, P, audio) { audio.bgm = 'calm'; this.view.beat = 0; this.view.push = 0; S.lvl.visible = true; S.cam(q0(this)); S.curtain(1); this.live.phase('reveal', {}); for (const p of P.list) if (p.pass > 0) p.pass--; this.rev = this.q.reveal || 4.5; A.showHolo(false); A.plats[this.q.correct].holoTo = 1; }
  on_reset(S, A, P, audio) { S.curtain(0); S.bubble(null); S.spotTo = 0; S.darkTo = 0; A.bridge(true); A.rebuild(); A.showHolo(false); audio.play('gear'); P.sealed.clear(); for (const p of P.list) { if (p.goldLeft > 0) p.goldLeft--; p.happy = p.scared = false; if (p.state !== 'dead') P.go(p, -1); } }
  on_podium(S, A, P, audio) { for (const p of P.list) p.wandsOld = p.wands || 0;
    S.clear(); S.setStage('arcade'); S.bubble(null); S.curtain(1); audio.play('fanfare'); const alive = P.list.filter(p => p.state === 'alive'), pool = alive.length ? alive : P.list; this.champs = pool.slice().sort((a, b) => b.gameScore - a.gameScore || b.you - a.you).slice(0, 3); this.survivors = alive.length; for (const p of alive) { p.wins++; p.happy = true; }
    [[0, 2.1, 0xffc53d], [-4.6, 1.4, 0xd3d9f2], [4.6, 1.05, 0xe0905a]].forEach(([x, h, c], i) => { if (!this.champs[i]) return; const v = Math.round(h / 0.35); S.vox('pod' + i, () => new Vox().box(-6, 0, -5, 12, v, 10, c).box(-6, v - 1, -5, 12, 1, 10, 0xffffff), { s: 0.35, anchor: [0, 0, 0] }, x, 0, 0); S.mesh(`txt:${i + 1}:0x2a2140`, Math.min(1.3, h * 0.6), x, h * 0.42, 1.85); });
    S.spot(0, 4, 0); for (let i = 0; i < 8; i++) S.on(0.5 + i * 0.7, () => { for (let k = 0; k < 26; k++) S.sparks.emit(fx.f(-8, 8), 10.5, fx.f(-1, 4), fx.pick([...TEAM, 0xffffff, 0xff8fbc]), { s: 0.22, flat: 1, life: 3, g: -4, drag: 1.2, v: [fx.f(-2, 2), fx.f(-1, 1), 0], spin: 8 }); this.audio.play('pop'); }); void mesh; void vmesh; A.showHolo(false);
  }
  podiumDraw(t) { const S = this.theatre; S.crowd.begin(); this.champs.forEach((p, i) => { const x = [0, -4.6, 4.6][i], h = [6, 4, 3][i] * 0.35, k = outBack(clamp((this.pt - 0.4 - (2 - i) * 0.35) / 0.4)), b = step(t, 14); if (k <= 0) return; S.crowd.add({ skin: p.skin, color: p.color, x, y: h + Math.abs(Math.sin(b * 5 + i)) * 0.5, z: 0, s: (i ? 1.75 : 2.05) * k, al: 2.6 + Math.sin(b * 9 + i) * 0.3, ar: 2.6 - Math.sin(b * 9 + i) * 0.3, crown: i === 0, flash: p.goldLeft > 0 ? -0.92 : 0, head: Math.sin(b * 4 + i) * 0.4 }); }); S.crowd.end(); }
  update(t, dt) {
    this.pt += dt; const { pt, q, theatre: S, players: P, arena: A, audio, view, hud } = this;
    if (['show', 'choose', 'judge'].includes(this.phase) && this.dir) { const st = this.phase === 'show' ? pt - this.openAt : this.phase === 'choose' ? q.dur + pt : q.dur + this.chooseDur + pt; if (st > 0) { S.fire(S.cues, st); this.dir.show(st, dt); if (this.phase === 'show' && !this.bubbled && st > 0.5) { this.bubbled = true; S.bubble(q.ask); audio.play('pop'); } } else { this.dir.show(0, dt); } }
    S.tickExtras(t, dt);
    switch (this.phase) {
      case 'intro': S.crowd.begin(); S.crowd.end(); if (pt > 3.6) this.gap('intro'); break;
      case 'special': if (this.gifts.step(pt, dt)) { this.gifts.finish(); S.curtain(0); this.gap('show'); } break;
      case 'show': if (pt > q.dur + this.openAt) this.enter('choose'); break;
      case 'choose': { const left = Math.ceil(this.chooseDur - pt); if (left !== this.lastTick) { this.lastTick = left; if (left <= 3 && left > 0) audio.play('tick', left === 1); hud.count(left); } if (q.hold === 'close' && pt > 0.9) { S.lvl.visible = false; S.crowd.begin(); S.crowd.end(); S.tiltTo = 0; } if (pt >= this.chooseDur) this.enter('judge'); break; }
      case 'judge': {
        const once = (k, at, f) => { if (pt >= at && !this.steps[k]) { this.steps[k] = 1; f(); } };
        once('c1', 1.05, () => this.exec(this.cold[0], this.gims[0])); once('c2', 1.28, () => this.exec(this.cold[1], this.gims[1])); once('push', 1.9, () => { view.push = 1; }); for (let i = 0; i < 4; i++) once('h' + i, 2.0 + i * 0.4, () => { audio.play('heart'); this.pulse = 1; }); this.pulse = Math.max(0, (this.pulse || 0) - dt * 2.6); view.beat = pt > 1.9 && pt < 3.65 ? 0.35 + this.pulse * 0.65 : 0;
        once('d', 3.65, () => { view.push = 0; this.exec(this.last, this.gims[2]); P.liftRest(); }); once('w', 4.15, () => { const p = A.plats[q.correct]; p.warn = 0; p.win = 1; audio.play('fanfare'); this.score(); const c = platPos(q.correct); for (let i = 0; i < 4; i++) this.sparks.burst(c.x + fx.f(-4, 4), 1, c.z + fx.f(-3, 3), [TEAM[q.correct], 0xffffff, 0xffe28a], 16, { speed: 11, s: 0.26, g: -9, drag: 0.8, life: 1.6, delay: i * 0.12 }); }); if (pt >= JUDGE) this.enter('reveal'); break;
      }
      case 'reveal': { const rt = pt - (q.hold === 'close' ? 0.45 : 0.05); if (rt > 0) this.dir.reveal(rt, dt); if (pt > this.rev + 0.5) this.enter('reset'); break; }
      case 'reset': if (pt > 1.7) this.round >= ROUNDS ? this.enter('podium') : this.gap('show'); break;
      case 'podium': S.fire(S.cues, pt); this.podiumDraw(t); if (pt > 7.5) { S.crowd.begin(); S.crowd.end(); this.enter('intro'); } break;
    }
  }
  score() {
    const { q, players: P } = this, win = P.list.filter(p => p.state === 'alive' && p.at === q.correct); for (const p of win) { p.scared = false; p.happy = true; p.gameScore = (p.gameScore || 0) + 100 + Math.max(0, Math.round(20 - (P.t - p.last) * 0.0)); p.score += 100; p.streak = (p.streak || 0) + 1; }
    // 幽灵：连对两关复活；若场上已无幸存者，答对一关即可翻盘
    const need = win.length ? 2 : 1; let rev = 0; for (const p of P.list) { if (p.state !== 'ghost') continue; if (p.choice === q.correct) { p.gs++; p.happy = true; if (p.gs >= need) { P.revive(p); rev++; } } else if (p.choice >= 0) p.gs = 0; } if (rev) this.audio.play('revive');
    if (win.length > 0 && win.length <= 3) { for (const p of win) { p.crown = true; p.solo = true; } this.audio.play('win'); this.hud.lone(win); } this.hud.result(this.dead, win.length, rev);
  }
}
const q0 = d => (d.q.hold === 'close' ? {} : d.holdCam);
const S0 = d => { d.themeOff = d.r.i(0, 4); };
