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
import { GEN, META, optionId } from '../src/levels/gen.js';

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
  assert.equal(Object.keys(GEN).length, 18); assert.equal(Object.keys(META).length, 18);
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
test('弹幕只认单个 A-D，大小写都行', () => {
  assert.deepEqual(['A', 'B', 'C', 'D', 'a', 'b', 'c', 'd', ' b '].map(parseChoice), [0, 1, 2, 3, 0, 1, 2, 3, 1]);
  for (const x of ['1', '4', '5', 'aaa', 'AB', 'b!', 'ａ', 'E', '选A', '', undefined]) assert.equal(parseChoice(x), -1, String(x));
});
test('礼物动画的大字都有点阵字形', () => {
  const src = readFileSync(new URL('../src/ui/cutin.js', import.meta.url), 'utf8'), words = [...src.matchAll(/(?:zh|en): '([^']+)'/g)].map(m => m[1]); assert.ok(words.length >= 10);
  for (const w of [...words, '+0123456789命!', '+ LIVES!']) for (const ch of w) assert.ok(GLYPH[ch], `缺字：${ch}`);
});
