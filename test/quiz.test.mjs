import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/core/rng.js';
import { QuizMaster, ROUNDS, tierOf } from '../src/game/ledger.js';
import { TINTABLE, itemVox } from '../src/vox/items.js';
import { TINT } from '../src/vox/palette.js';
import { TEXT } from '../src/levels/text.js';
import { parseChoice } from '../src/game/live.js';
import { readFileSync } from 'node:fs';
import { GLYPH } from '../src/ui/pixfont.js';
import { GEN, META, optionId, racePos, WRONG } from '../src/levels/gen.js';

test('一场 10 小时直播（1400 关）答案零重复，字母均衡', () => {
  for (const seed of [1, 42, 20261228]) {
    const m = new QuizMaster(new Rng(seed)), seen = new Set(), L = [0, 0, 0, 0], lv = {}; let same = 0, prev = -1;
    for (let i = 0; i < 1400; i++) {
      const q = m.next(tierOf(Math.floor(i / ROUNDS), i % ROUNDS + 1)); assert.ok(!seen.has(q.key), `重复 ${q.key} @${i}`); seen.add(q.key);
      L[q.correct]++; lv[q.id] = (lv[q.id] || 0) + 1; if (q.correct === prev) same++; prev = q.correct;
      assert.equal(q.options[q.correct], q.right); assert.ok(q.trap >= 0 && q.trap !== q.correct);
    }
    assert.equal(m.exhausted, 0); for (const n of L) assert.ok(n > 280 && n < 420, L.join()); assert.ok(same < 100);
    if (seed === 1) console.log('字母', L, '连号', same, lv);
  }
});
test('每个关卡 400 次：四个选项互不相同，数字为正', () => {
  assert.equal(Object.keys(GEN).length, 22); assert.equal(Object.keys(META).length, 22);
  for (const id in GEN) { const r = new Rng(7); for (let i = 0; i < 400; i++) { const q = GEN[id](r), o = [q.right, q.decoy, ...q.others]; assert.equal(new Set(o.map(optionId)).size, 4, id + JSON.stringify(o)); for (const x of o) if (x.k === 'num') assert.ok(x.n > 0); assert.ok(q.dur >= 5.5 && q.dur <= 9.5, id + q.dur); } }
});
test('题库容量：每个关卡都有足够多的不同答案，连播 5000 关不靠其他题型顶替', () => {
  for (const id in GEN) { const r = new Rng(3), s = new Set(); for (let i = 0; i < 2500 && s.size < 350; i++) s.add(optionId(GEN[id](r).right)); assert.ok(s.size >= 350, `${id} 只有 ${s.size}`); }
  const m = new QuizMaster(new Rng(9)), pick = m.pickLevel.bind(m), seen = new Set(); let want, swap = 0; m.pickLevel = n => (want = pick(n));
  for (let i = 0; i < 5000; i++) { const q = m.next(tierOf(Math.floor(i / ROUNDS), i % ROUNDS + 1)); assert.ok(!seen.has(q.key)); seen.add(q.key); if (q.id !== want) swap++; } assert.equal(m.exhausted, 0); assert.equal(swap, 0);
});
test('双拼色在每个图标上都看得出来', () => {
  for (const n of TINTABLE) { const c = [...itemVox(n, 'red', 'blue').m.values()].map(v => v.c), a = [...TINT.red], b = [...TINT.blue], x = c.filter(v => a.includes(v)).length, y = c.filter(v => b.includes(v)).length; assert.ok(Math.min(x, y) / (x + y) > 0.2, `${n} ${x}/${y}`); }
});
test('每个关卡都有中英文提问和解释，且不含答案数字以外的空洞占位', () => {
  for (const id in GEN) { const r = new Rng(5); for (let i = 0; i < 60; i++) { const q = GEN[id](r); for (const k of ['ask', 'why']) { const t = TEXT[id][k](q); assert.equal(t.length, 2, id); for (const s of t) { assert.ok(s && !/undefined|NaN|null/.test(s), id + s); if (k === 'ask' && q.right.k === 'num') assert.ok(!/\d/.test(s), id + ' 提问泄露数字'); } assert.ok([...t[0]].length <= 24, t[0]); } } }
});
const many = (id, f, n = 1500) => { const r = new Rng(77); for (let i = 0; i < n; i++) f(GEN[id](r)); };
test('动物赛跑：另写一遍逐帧模拟，冠军唯一且明显领先，拉幕布时不是第一', () => {
  const ev = {}; many('race', q => {
    const { lanes, win, lead, who, toy } = q.data, X = [0, 0, 0, 0], done = [0, 0, 0, 0], dt = 0.01; let at;
    for (let t = 0; t < 40; t += dt) { lanes.forEach((l, i) => { const on = l.ev && t >= l.at; let v = t < 0.9 ? 0 : l.v; if (on) v = { sleep: 0, tired: l.v * 0.3, chili: l.v * 2.5, banana: t < l.at + 1.1 ? 0 : l.v }[l.ev]; X[i] += v * dt; if (X[i] >= 1 && !done[i]) done[i] = t; }); if (!at && t >= q.dur) { at = X.slice(); lanes.forEach((l, i) => assert.ok(Math.abs(X[i] - racePos(l, t)) < 0.01)); assert.ok(!done.some(Boolean)); } }
    const T = done.map((d, i) => [d || Infinity, i]).sort((a, b) => a[0] - b[0]); assert.equal(T[0][1], win); assert.ok(T[1][0] - q.dur > (T[0][0] - q.dur) * 1.3); assert.equal(at.indexOf(Math.max(...at)), lead); assert.notEqual(lead, win); assert.ok(lanes.every(l => !l.ev || l.at < q.dur - 1.6)); assert.deepEqual(q.right.refs, [who[win], toy[win]]);
    ev[lanes[win].ev] = (ev[lanes[win].ev] || 0) + 1; if (lanes.some(l => l.ev === 'chili')) ev.any = (ev.any || 0) + 1;
  }, 400); const chili = ev.chili / 400; assert.ok(chili > 0.25 && chili < 0.7, '吃辣椒的不能总赢 ' + JSON.stringify(ev)); assert.ok(ev.chili / ev.any < 0.7, '有辣椒不等于辣椒赢 ' + JSON.stringify(ev));
});
test('跳错的舞者：只有一个人错，至少错三次', () => many('dance', q => { const { bad, seq, odd, who } = q.data; assert.ok(bad.length >= 3 && bad.every(b => WRONG[seq[b]] && WRONG[seq[b]] !== seq[b])); assert.equal(q.right.refs[0], who[odd]); }));
test('大熊过河：只有一座桥没有坏板，补丁和缺口都不透露答案', () => { let hit = 0, n = 0; many('bridge', q => {  const pc = q.data.rows.map(a => a.filter(x => x === 'patch').length); n++; hit += pc.indexOf(Math.max(...pc)) === q.data.good; assert.ok(q.data.rows.filter(a => a.includes('gap')).length === 1); const ok = q.data.rows.map(a => a.every(x => x === 'ok' || x === 'patch')); assert.deepEqual(ok.map((v, i) => v ? i : -1).filter(i => i >= 0), [q.data.good]); assert.equal(q.right.ref, q.data.L[q.data.good]); }); assert.ok(hit / n < 0.4, '补丁最多的桥不能总是答案 ' + hit / n); });
test('谁偷吃了蛋糕：穷举四个人，只有一种可能', () => {
  const n = [0, 0]; many('liar', q => { const { says, thief, liar, L } = q.data, fit = [0, 1, 2, 3].map(k => says.map((s, i) => [i, s.yes ? s.who === k : s.who !== k]).filter(x => !x[1]).map(x => x[0])).map((f, k) => [k, f]).filter(x => x[1].length === 1); assert.equal(fit.length, 1); assert.deepEqual(fit[0], [thief, [liar]]); assert.equal(q.right.ref, L[thief]); n[+(liar === thief)]++; }); assert.ok(n[0] > 150 && n[1] > 150, '说谎的人不能总是（或从不是）小偷 ' + n);
});
test('弹幕只认单个 A-D，大小写都行', () => {
  assert.deepEqual(['A', 'B', 'C', 'D', 'a', 'b', 'c', 'd', ' b '].map(parseChoice), [0, 1, 2, 3, 0, 1, 2, 3, 1]);
  for (const x of ['1', '4', '5', 'aaa', 'AB', 'b!', 'ａ', 'E', '选A', '', undefined]) assert.equal(parseChoice(x), -1, String(x));
});
test('礼物动画的大字都有点阵字形', () => {
  const src = readFileSync(new URL('../src/ui/cutin.js', import.meta.url), 'utf8'), words = [...src.matchAll(/(?:zh|en): '([^']+)'/g)].map(m => m[1]); assert.ok(words.length >= 10);
  for (const w of [...words, '+0123456789命!', '+ LIVES!']) for (const ch of w) assert.ok(GLYPH[ch], `缺字：${ch}`);
});
