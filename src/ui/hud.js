import { rowsOf } from '../vox/items.js';
import { ROUNDS } from '../game/ledger.js';
import { GIFTS } from '../game/gifts.js';
import { TINT, TEAM, LETTERS } from '../vox/palette.js';
import { avatar } from './avatar.js';
import { photoEl } from './photo.js';
import { Signs } from './signs.js';
import { pixText } from './cutin.js';
import { tier, toNext } from '../game/flags.js';
import { platPos, PLAT, CARD } from '../world/arena.js';

const PAL = { k: '#33284d', w: '#ffffff', l: '#e6e9f5', s: '#aab4ca', d: '#6a748f', n: '#9b6237', m: '#6f4226', t: '#e3b072', g: '#4bb648', h: '#2c8443', y: '#ffcf3a', o: '#ff9b2f', r: '#ee4540', b: '#4a8cf7', p: '#ff8fbc', c: '#7fe3ee', e: '#f6ead0' };
const hex = n => '#' + n.toString(16).padStart(6, '0');
/** 把同一套像素图画成 2D 图标，HUD 与 3D 资产同源 */
export function iconURL(name, color = 'red') {
  const rows = rowsOf(name), W = Math.max(...rows.map(r => r.length)), c = document.createElement('canvas'); c.width = W; c.height = rows.length; const g = c.getContext('2d'), t = TINT[color];
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = PAL[ch] || hex(t[+ch - 1]); g.fillRect(x, y, 1, 1); })); return c.toDataURL();
}
const el = (cls, parent, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent?.append(e); return e; };
const img = (n, c, p) => { const i = el('ico', p, 'img'); i.src = iconURL(n, c); i.alt = ''; return i; };

const pic = (e, cls) => { const s = avatar(e.skin, e.color), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c.className = cls; return c; };
const SPOT = { streak: n => [`${n}连对!`, `${n} STREAK!`, '#ff9b2f'], rank: n => [`今日第${n}名!`, `NO.${n} TODAY!`, '#ffcf3a'], climb: n => [`上升${n}名!`, `UP ${n}!`, '#7dff5a'], fast: n => [`最快${n}秒!`, `FASTEST ${n}S!`, '#7fe3ee'], led: n => [`带飞${n}人!`, `LED ${n} TO WIN!`, '#7dff5a'], sank: n => [`坑了${n}人!`, `SANK ${n}!`, '#ff7a5c'] };
/** 带错队的队长：头像画成大花脸 */
const clown = id => { const c = photoEl(id, 'pav'), g = c.getContext('2d'), o = (x, y, r, f) => { g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }; for (const x of [17, 47]) o(x, 40, 5, '#ff8fbc'); o(32, 35, 8, '#2a2140'); o(32, 35, 6, '#ff3040'); g.fillStyle = '#2a2140'; for (const [x, y, w] of [[12, 46, 16], [36, 46, 16], [8, 42, 6], [50, 42, 6], [18, 16, 10], [36, 14, 10]]) g.fillRect(x, y, w, 4); return c; };

export class Hud {
  constructor(root, view) {
    this.root = root; this.view = view; const mid = el('mid', root);
    this.pips = el('pips', mid); this.pip = Array.from({ length: ROUNDS }, (_, i) => { const d = el('pip', this.pips); if (i === ROUNDS - 1) d.classList.add('boss'); return d; });
    this.timer = el('timer', mid); this.num = el('num', this.timer); this.shut = el('shut', this.timer); el('zh', this.shut).textContent = '收答案中'; el('en', this.shut).textContent = 'LAST ANSWERS'; this.bar = el('bar', this.timer); this.cells = Array.from({ length: 12 }, () => el('cell', this.bar));
    this.pop = el('pop', mid); const a = el('stat', this.pop), g = el('stat ghosts', this.pop); img('heart', 'red', a); this.alive = el('', a, 'span'); img('ghost', 'cyan', g); this.ghosts = el('', g, 'span');
    this.signs = new Signs(root); this.cnt = LETTERS.map((_, i) => { const d = el('cnt', root); d.style.setProperty('--c', hex(TEAM[i])); return d; });
    this.fg = LETTERS.map((l, i) => { const e = el('flag' + (i % 2 ? ' r' : ''), root), h = el('fh', e), n = el('', e, 'i'); e.style.setProperty('--c', hex(TEAM[i])); e.hidden = true; return { e, h, n, x: el('fgx', h, 'b'), b: el('', el('fgp', h)), k: '' }; });
    this.t3 = el('three', root); this.t3.hidden = true;
    this.big = el('big', root); this.toast = el('toast', root); this.feedEl = el('feed', root); this.pod = el('podium', root); this.title = el('title', root); this.title.innerHTML = '<b>VOXEL</b><b>WATCH!</b>'; this.clock = () => 0; this.qa = el('ask', root); this.qz = el('zh', this.qa, 'p'); this.qn = el('en', this.qa, 'p'); this.lb = el('likes', root); img('heart', 'red', this.lb); this.lf = el('fill', el('track', this.lb)); this.lt = el('lt', this.lf.parentNode); this.lt.innerHTML = '<span class="zh">点赞集满，再看一次题目</span> <span class="en">LIKE to replay</span>'; this.ls = el('ls', this.lb, 'b'); this.gb = el('gifts', root); this.menu = el('menu', root); this.cell = Object.fromEntries(Object.entries(GIFTS).map(([k, g]) => { const c = el('slot', this.menu); img(g.icon, g.color, c); img(g.fx, 'red', c).classList.add('fx'); el('zh' + (g.zh.includes('\n') ? ' two' : ''), c, 'b').textContent = g.zh; el('en', c, 'b').textContent = g.en; return [k, c]; })); this.head = el('headline', root); this.qe = el('gqueue', root); this.o = [0, 0]; this.gl = [];
  }
  phase(p, d) {
    if (p !== 'rule') { this.db?.remove(); this.db = null; } if (p !== 'lobby') { this.lo?.remove(); this.lo = null; }
    this.root.dataset.phase = p; this.pip.forEach((e, i) => { e.classList.toggle('on', i < d.round); e.classList.toggle('now', i === d.round - 1); });
    if (p !== 'reveal') this.spot(null); if (p !== 'reset') this.roll(null); if (p !== 'podium') { this.cl?.e.remove(); this.cl = null; } if (p === 'reveal') return; this.toast.replaceChildren(); this.toast.className = 'toast'; this.root.classList.remove('toasting'); if (p !== 'judge' && p !== 'replay') this.big.textContent = '';
    if (p === 'podium') { this.pod.replaceChildren(...[1, 0, 2].filter(i => d.champs[i]).map(i => { const e = el('champ c' + i), n = (e.append(photoEl(d.champs[i].id)), el('', e, 'span')); n.textContent = d.champs[i].name; const w = el('', e, 'small'); w.textContent = d.champs[i].game + (this.lang === 'en' ? ' PTS' : ' 分'); return e; })); } else this.pod.replaceChildren();
  }
  count(n) { if (n > 0 && n <= 3) this.flash(String(n)); }
  flash(t, cls = '') { this.big.textContent = t; this.big.className = 'big'; void this.big.offsetWidth; this.big.className = 'big go ' + cls; }
  result(dead, win, rev) {
    this.toast.replaceChildren(); const add = (n, c, t) => { const s = el('res', this.toast); img(n, c, s); el('', s, 'b').textContent = t; }; if (dead) add('cross', 'red', dead); add('heart', 'red', win); if (rev) add('ghost', 'cyan', '+' + rev); this.toast.className = 'toast go'; this.root.classList.add('toasting');
  }
  /** 点名横幅：放在已经塌掉的那一排平台上，不挡正确平台 */
  spot(s, low = true) {
    this.sp?.remove(); this.sp = null; if (!s) return; const e = (this.sp = el('spot' + (low ? ' low' : ''), this.root)), [zh, en, col] = SPOT[s.kind](s.n), w = el('', e); e.style.setProperty('--c', col); e.prepend(s.kind === 'sank' ? clown(s.id) : s.kind === 'led' ? photoEl(s.id, 'pav') : pic(s.e, 'pav')); el('', w, 'i').textContent = s.e.name; if (this.lang !== 'en') w.append(pixText(zh, 2, '#ffffff', col)); if (this.lang !== 'zh') w.append(pixText(en, this.lang === 'en' ? 2 : 1, col, col)); this.spEnd = this.clock() + 2.8;
  }
  /** 揭晓时的光荣榜：答对的、刚复活的各一行头像，一直留到换题 */
  roll(d, low) {
    this.rl?.remove(); this.rl = null; if (!d) return; const e = (this.rl = el('roll' + (low ? ' low' : ''), this.root)), zh = this.lang !== 'en', en = this.lang !== 'zh'; let k = 0;
    const row = (cls, n, a, z, x) => { if (!n) return; const r = el('rr ' + cls, e), h = el('rh', r); if (zh) el('', h, 'span').textContent = z; if (en) el('', h, 'small').textContent = x; el('', h, 'b').textContent = n; for (const p of a) { const c = el('rp', r); c.style.animationDelay = k++ * 0.05 + 's'; c.append(photoEl(p.id)); el('', c, 'span').textContent = p.name; } };
    row('ok', d.right, d.r, '答对', 'CORRECT'); row('re', d.back, d.b, '复活', 'REVIVED');
  }
  /** 局末今日榜：先摆开局时的名次，再涨分、超车 */
  climb(rows, king) {
    this.cl?.e.remove(); const e = el('climb', this.root), h = el('ch', e); h.append(pixText(this.lang === 'en' ? 'TODAY' : '今日榜', 2, '#ffffff', '#ffcf3a')); const list = el('cr', e), prev = rows.slice().sort((a, b) => (a.was ?? 1e9) - (b.was ?? 1e9) || a.rank - b.rank);
    this.cl = { e, i: -2, rows: rows.map(r => { const d = el('row r' + r.rank + (r.id === king ? ' king' : ''), list), n = el('rk', d, 'b'); n.textContent = r.rank; d.append(pic(r, 'pav')); const nm = el('nm', d, 'span'); nm.textContent = r.name; const up = el('up', d, 'span'); up.textContent = r.was == null ? 'NEW' : r.was > r.rank ? '↑' + (r.was - r.rank) : ''; const sc = el('sc', d, 'b'); sc.textContent = r.from; const from = prev.indexOf(r), fresh = r.was == null || r.was > rows.length; d.style.setProperty('--y', from); if (fresh) d.classList.add('out'); n.style.visibility = 'hidden'; return { ...r, d, n, sc, fresh }; }) };
  }
  climbStep(t, sound) {
    const c = this.cl; if (!c || t < 0) return; const k = Math.min(1, Math.max(0, (t - 0.9) / 1.5)); for (const r of c.rows) { const v = '' + Math.round(r.from + (r.to - r.from) * k); if (r.sc.textContent !== v) r.sc.textContent = v; }
    // 从第五名往上逐个就位，第一名最后揭晓
    const i = Math.floor((t - 2.4) / 0.42); if (t < 2.4 || i === c.i || c.i >= c.rows.length) return; c.i = i; const r = c.rows[c.rows.length - 1 - i]; if (!r) { c.i = 99; return; }
    const at = r.rank - 1, cur = c.rows.slice().sort((a, b) => +a.d.style.getPropertyValue('--y') - +b.d.style.getPropertyValue('--y')); cur.splice(cur.indexOf(r), 1); cur.splice(at, 0, r); cur.forEach((x, j) => x.d.style.setProperty('--y', j)); r.d.classList.remove('out'); r.d.classList.add('set'); r.n.style.visibility = ''; sound(at ? i * 2 : -1);
  }
  /** 最后一题：双倍分印章，只在读题时出现 */
  double() { this.db?.remove(); const e = (this.db = el('dbl', this.root)), zh = this.lang !== 'en'; e.append(pixText(zh ? '双倍分!' : 'DOUBLE!', 3, '#ffffff', '#ffcf3a')); if (this.lang === 'both') e.append(pixText('DOUBLE POINTS!', 1, '#ffe28a', '#ffe28a')); }
  /** 等待大厅：标题、入场方法和人数，挂在幕布上 */
  lobby() {
    const e = (this.lo = el('lobby', this.root)), zh = this.lang !== 'en', en = this.lang !== 'zh'; this.lh = el('lh', e); this.lw = null; const c = el('lc', e); LETTERS.forEach((l, i) => { const b = el('', c, 'b'); b.textContent = l; b.style.background = hex(TEAM[i]); });
    if (zh) el('lz', e, 'p').textContent = '发一个字母，马上入场'; this.le = en ? el('le', e, 'p') : null; this.ln = el('ln', e); img('heart', 'red', this.ln); this.lnn = el('', this.ln, 'b'); this.lk = el('lk', e, 'p'); this.wait(0, false);
  }
  /** 大厅标题：没人时等待，有人后倒数 n 秒；hold 为等主播点开始 */
  wait(n, hold) {
    const k = n + '|' + hold; if (!this.lo || this.lw === k) return; this.lw = k; const zh = this.lang !== 'en';
    this.lh.replaceChildren(pixText(n ? (zh ? n + '秒后开始' : 'START IN ' + n) : hold ? (zh ? '准备开始' : 'GET READY') : zh ? '等待玩家加入' : 'WAITING', 2, '#ffffff', n && n <= 3 ? '#ff7a5c' : '#ffcf3a')); if (this.le) this.le.textContent = 'Type a letter to join' + (n && zh ? ` · starts in ${n}s` : '');
  }
  lone(ps) { this.flash(ps.length === 1 ? 'SOLO!' : 'LAST ' + ps.length, 'gold'); }
  /** 题目文字：读题时居中大字，演题和抢台时停在舞台上方；why=true 为揭晓解释 */
  ask([zh, en], why = false, high = false) { this.qa.classList.toggle('high', high); this.qz.textContent = zh; this.qn.textContent = en; this.qa.classList.toggle('why', why); this.qa.classList.remove('in'); void this.qa.offsetWidth; this.qa.classList.add('in'); }
  setLang(l) { this.lang = ['zh', 'en'].includes(l) ? l : 'both'; this.root.dataset.lang = this.lang; }
  like() { const now = performance.now(); if (now - (this.likeAt || 0) < 120) return; this.likeAt = now; const h = el('lheart', this.lb); h.style.left = 4 + Math.random() * 90 + '%'; h.textContent = '♥'; h.onanimationend = () => h.remove(); if (this.lb.querySelectorAll('.lheart').length > 14) this.lb.querySelector('.lheart').remove(); }
  likeFull() { this.lb.classList.remove('full'); void this.lb.offsetWidth; this.lb.classList.add('full'); }
  /** 礼物横幅：同一人连击只刷新数字 */
  gift(name, id, n) {
    const g = GIFTS[id], m = this.cell[id]; m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit'); let b = this.gl.find(x => x.k === name + id); if (!b) { const e = el('gift t' + (g.cost >= 199 ? 3 : g.cost >= 19 ? 2 : 1), this.gb); img(g.icon, g.color, e); const w = el('', e); el('', w, 'i').textContent = name; el('', w, 'em').textContent = this.lang === 'en' ? g.en : g.name; b = { k: name + id, e, x: el('', e, 'b') }; this.gl.push(b); while (this.gl.length > 2) this.gl.shift().e.remove(); }
    b.x.textContent = '×' + n; b.x.className = ''; void b.x.offsetWidth; b.x.className = 'hit'; b.until = this.clock() + (g.cost >= 199 ? 6 : 3.6);
  }
  queue(q) { const k = q.slice(0, 5).map(x => x.id).join(); if (k === this.qk) return; this.qk = k; this.qe.replaceChildren(...q.slice(0, 5).map(x => { const i = img(GIFTS[x.id].icon, GIFTS[x.id].color, null); return i; })); }
  headline(name, id) { this.head.replaceChildren(); this.head.className = 'headline'; if (!name) return; img(GIFTS[id].icon, GIFTS[id].color, this.head); el('', this.head, 'span').textContent = name; void this.head.offsetWidth; this.head.className = 'headline go'; }
  heal(n) { this.flash('+' + n, 'love'); }
  feed(m, c) {
    const e = el('msg' + (m.you ? ' you' : '')); e.append(photoEl(m.uniqueId, 'av')); const b = el('body', e), n = el('', b, 'i'); n.textContent = m.nickname; const s = el('', b, 'span'); s.textContent = m.comment; if (c >= 0) { s.className = 'vote'; s.style.setProperty('--c', hex(TEAM[c])); }
    this.feedEl.append(e); while (this.feedEl.children.length > 7) this.feedEl.firstChild.remove();
  }
  /** 头顶（名牌位置）的屏幕坐标，0~1 */
  headAt(p, o) { this.view.project(p.pos.x, (p.state === 'ghost' ? p.gy + 1.2 + (p.crown ? 3.1 : 0) : ((p.bs || 1) > 1.5 ? 3.1 : 2.25) * (p.bs || 1) + (p.crown ? [0, 2.2, 1.8, 1.4][p.crown] * (p.bs || 1) : 0) + (p.shield > 0 || p.pass > 0 ? p.bh || 0 : 0)) + 0.3, p.pos.z - ((p.bs || 1) > 1.5 ? 0.6 * p.bs : 0), o); }
  update(t, dir, players) {
    this.queue(dir.gifts.pending()); const lk = dir.likes, w = Math.floor(lk.n / lk.goal * 40) * 2.5; if (w !== this.lw) { this.lw = w; this.lf.style.width = w + '%'; } const st = lk.stock ? '×' + lk.stock : ''; if (this.ls.textContent !== st) this.ls.textContent = st;
    if (this.lo) { const n = '' + players.list.length; if (this.lnn.textContent !== n) { this.lnn.textContent = n; this.ln.classList.remove('hit'); void this.ln.offsetWidth; this.ln.classList.add('hit'); } const k = dir.board.map.get(dir.board.king), kt = k ? (this.lang === 'en' ? 'Top today: ' : '今日第一：') + k.name : ''; if (this.lk.textContent !== kt) this.lk.textContent = kt; }
    if (this.sp && t > this.spEnd) this.spot(null);
    this.gl = this.gl.filter(b => t < b.until || (b.e.remove(), false));
    const { alive, ghost, c } = players.counts(), set = (e, v) => { if (e.textContent !== v) e.textContent = v; }; set(this.alive, '' + alive); set(this.ghosts, '' + ghost);
    const cl = dir.closing, ch = dir.phase === 'choose' && !cl, left = ch ? Math.max(0, dir.chooseDur - dir.pt) : 0; set(this.num, ch ? '' + Math.ceil(left) : ''); this.timer.classList.toggle('hot', ch && left <= 3); this.timer.classList.toggle('closing', cl); const n = cl ? Math.ceil((dir.pt - dir.chooseDur) / dir.hang * 12) : Math.ceil(left / dir.chooseDur * 12); this.cells.forEach((e, i) => e.classList.toggle('on', i < n));
    const W = this.view.w, H = this.view.h, o = this.o, at = (e, x, y) => { e.style.transform = `translate(${(x * W).toFixed(1)}px,${(y * H).toFixed(1)}px) translate(-50%,-50%)`; };
    this.cnt.forEach((e, i) => { const p = platPos(i), v = ['choose', 'replay', 'judge'].includes(dir.phase) ? c[i] : 0, on = v > 0 && dir.arena.plats[i].alive && !(dir.boxMode && dir.phase !== 'judge'); e.classList.toggle('on', on); if (!on) return; set(e, '' + v); this.view.project(p.x + (i % 2 ? 1 : -1) * 5, 0, p.z + PLAT.d / 2 - 1, o); at(e, o[0], o[1]); });
    this.leads(dir, players, at); if (dir.phase === 'podium' || dir.phase === 'intro') this.signs.clear(); else this.signs.update(t, W, H, players.list, this.headAt.bind(this), [...this.keep(dir), ...this.fk]); this.three(dir);
  }
  /** 每次送仙女棒必有的反馈：一颗星从礼物条飞到旗子（或自己头上），落地蹦出 +n；礼物条里写明还差几根夺旗 */
  star(p, n, dir) {
    const row = this.gl.find(q => q.k === p.name + 'wand'); if (row) row.uid = p.id;
    const W = this.view.w, H = this.view.h, a = [0, 0], i = p.choice, f = ['choose', 'replay'].includes(dir.phase) && i >= 0 && dir.flags.hold[i] ? this.fg[i] : null;
    if (f) { const c = platPos(i); this.view.project(c.x + (i % 2 ? -1 : 1) * (CARD.W / 2 + 2), CARD.y, c.z + CARD.z + 0.2, a);}
    else if (p.state === 'dead') { a[0] = 0.12; a[1] = 0.9; } else this.headAt(p, a);
    const x = Math.min(0.94, Math.max(0.06, a[0])) * W, y = Math.min(0.92, Math.max(0.5, a[1])) * H, e = el('wf', this.root); img('gwand', 'pink', e); this.wf = (this.wf || []).filter(q => q.isConnected); this.wf.push(e); while (this.wf.length > 24) this.wf.shift().remove();
    const at = (u, v, s, r) => `translate(${u.toFixed(1)}px,${v.toFixed(1)}px) translate(-50%,-50%) scale(${s}) rotate(${r}deg)`, x0 = W * 0.1, y0 = H * 0.8; this.stars = (this.stars || 0) + 1;
    e.animate([{ transform: at(x0, y0, 0.5, 0) }, { transform: at((x0 + x) / 2, Math.min(y, y0) - H * 0.03, 1.5, 300) }, { transform: at(x, y, 1, 720) }], { duration: 480, easing: 'steps(12)', fill: 'both' }).onfinish = () => {
      const b = el('', e, 'b'); b.textContent = '+' + n; e.firstChild.remove(); if (f) { f.h.classList.remove('hit'); void f.h.offsetWidth; f.h.classList.add('hit'); }
      e.animate([{ transform: at(x, y, 1.7, 0), opacity: 1 }, { transform: at(x, y - H * 0.012, 1, 0), opacity: 1, offset: 0.3 }, { transform: at(x, y - H * 0.04, 1, 0), opacity: 0 }], { duration: 800, easing: 'steps(12)', fill: 'both' }).onfinish = () => e.remove(); };
  }
  /** 队长旗：插在答案牌内侧，和答案牌一样不被人群挡住 */
  leads(dir, players, at) {
    // 礼物条上的副标题：差几根夺旗 / 已是队长 / 等选答案
    const F = dir.flags, en = this.lang === 'en'; for (const r of this.gl) if (r.uid) { const g = F.gap(r.uid), st = F.stock(r.uid), m = r.e.querySelector('em'), t = g > 0 ? (en ? g + ' MORE TO LEAD' : `再送${g}根夺旗`) : st ? (en ? 'PICK TO PLANT' : '选答案就插旗') : F.hold.includes(r.uid) ? (en ? 'CAPTAIN!' : '当上队长!') : en ? GIFTS.wand.en : GIFTS.wand.name; if (m.textContent !== t) { m.textContent = t; m.className = g > 0 ? 'need' : ''; } }
    this.fk = []; const on = ['choose', 'replay', 'judge', 'reveal'].includes(dir.phase), o = this.o; this.fg.forEach((f, i) => {
      const id = on ? dir.flags.hold[i] : null, p = id && players.map.get(id), pl = dir.arena.plats[i], up = !!p && pl.alive; f.e.classList.toggle('fall', !!p && !pl.alive); if (!p) { if (!f.e.hidden) { f.e.hidden = true; f.k = ''; } return; }
      if (f.k !== id) { f.k = id; f.ph?.remove(); f.ph = photoEl(id); f.h.prepend(f.ph); f.n.textContent = p.name; f.e.hidden = false; f.e.classList.remove('in'); void f.e.offsetWidth; f.e.classList.add('in'); } const t = '×' + dir.flags.count(id); if (f.x.textContent !== t) { f.x.textContent = t; const c = dir.flags.count(id); f.e.dataset.t = tier(c); f.b.style.width = toNext(c) * 100 + '%'; }
      const c = platPos(i); this.view.project(c.x + (i % 2 ? -1 : 1) * (CARD.W / 2 + 2), CARD.y, c.z + CARD.z + 0.35, o); at(f.e, o[0], o[1]); if (up) this.fk.push([o[0] - 0.06, o[1] - 0.035, 0.12, 0.07]);
    });
  }
  /** 答案牌在屏幕上的位置 [x, y, w, h]，头像不许挡 */
  keep(dir) {
    const out = [], a = [0, 0], b = [0, 0], w = CARD.W / 2 + 0.4, h = CARD.H / 2 + 0.4, c = Math.cos(CARD.tilt), n = Math.sin(CARD.tilt); dir.arena.plats.forEach((p, i) => { if (!p.card.visible) return; const o = platPos(i), z = o.z + CARD.z, r = p.holo.visible ? w : -w + 3.2; this.view.project(o.x - w, CARD.y + h * c, z + h * n, a); this.view.project(o.x + r, CARD.y - h * c, z - h * n, b); out.push([a[0], a[1], b[0] - a[0], b[1] - a[1]]); }); return out;
  }
  /** 常驻小条：本局前三名的头像和分数，每题揭晓后更新 */
  three(dir) {
    const T = ['lobby', 'intro', 'podium', 'boot'].includes(dir.phase) ? [] : dir.board.top('game', 3), k = T.map(e => e.id + ':' + e.game).join('|'); if (k === this.tk) return; const old = this.tr || new Map(); this.tk = k; this.tr = new Map(T.map((e, i) => [e.id, i])); this.t3.hidden = !T.length; if (!T.length) return;
    const h = el('t3h', null, 'p'); h.textContent = this.lang === 'en' ? 'THIS GAME' : '本局前三'; this.t3.replaceChildren(h, ...T.map((e, i) => { const r = el('t3r c' + (i + 1) + (old.get(e.id) === i ? '' : ' new')), n = el('', null, 'span'), c = el('', null, 'b'); n.textContent = e.name; c.textContent = e.game; r.append(photoEl(e.id), n, c); return r; }));
  }
}
