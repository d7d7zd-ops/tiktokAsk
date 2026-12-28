import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/core/rng.js';
import { QuizMaster } from '../src/game/ledger.js';
import { GEN, META, optionId } from '../src/levels/gen.js';

test('一场 10 小时直播（1400 关）答案零重复，字母均衡', () => {
  for (const seed of [1, 42, 20261228]) {
    const m = new QuizMaster(new Rng(seed)), seen = new Set(), L = [0, 0, 0, 0], lv = {}; let same = 0, prev = -1;
    for (let i = 0; i < 1400; i++) {
      const q = m.next((i % 4) + 1); assert.ok(!seen.has(q.key), `重复 ${q.key} @${i}`); seen.add(q.key);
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
