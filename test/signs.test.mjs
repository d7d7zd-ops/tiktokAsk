import test from 'node:test'; import assert from 'node:assert/strict';
import { choose, FEW, MANY } from '../src/ui/signs.js';
const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'p' + i, state: 'alive', rank: 0 }));
test('头像和名字按人数分档', () => {
  const a = choose(mk(FEW), 10); assert.equal(a.length, FEW); assert.ok(a.every(o => o.name));
  const l = mk(60); l[7].rank = 1; const b = choose(l, 10); assert.equal(b.length, 60); assert.deepEqual(b.filter(o => o.name).map(o => o.p.id), ['p7']);
  const m = mk(MANY + 1); m[3].shield = 1; m[4].hot = true; m[5].rank = 2; assert.deepEqual(choose(m, 10).map(o => o.p.id).sort(), ['p3', 'p4', 'p5']);
});
test('同时很多人发弹幕时，最新的那个一定排第一且有名字', () => {
  for (const n of [10, 60, 400]) { const l = mk(n); l.forEach((p, i) => { p.callT = 12 + i / n; p.rank = i < 3 ? i + 1 : 0; }); const o = choose(l, 10); assert.equal(o[0].p.id, 'p' + (n - 1)); assert.ok(o[0].sure && o[0].name); if (n > FEW) assert.ok(o.filter(x => x.call).length <= 8); }
});
test('没抢到位置的人会轮换', () => { const l = mk(60), f = t => choose(l, t)[0].p.id; assert.ok(new Set([0, 5, 10, 15, 20].map(f)).size >= 3); });
