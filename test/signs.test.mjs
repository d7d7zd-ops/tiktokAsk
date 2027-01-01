import test from 'node:test'; import assert from 'node:assert/strict';
import { choose, FEW, CALLS } from '../src/ui/signs.js';
const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'p' + i, state: 'alive', rank: 0 }));
test('人少时活人都有头像，人多时平时一个都没有', () => { const l = mk(FEW); l[0].state = 'ghost'; assert.equal(choose(l, 10).length, FEW - 1); const m = mk(FEW + 1); m[1].rank = 1; m[2].shield = 2; assert.equal(choose(m, 10).length, 0); m[3].you = true; assert.deepEqual(choose(m, 10).map(o => [o.p.id, o.name]), [['p3', true]]); });
test('很多人同时发弹幕，头像最多 3 个，最新的排第一', () => { for (const n of [60, 400]) { const l = mk(n); l.forEach((p, i) => { p.callT = 12 + i / n; }); const o = choose(l, 10); assert.equal(o.length, CALLS); assert.equal(o[0].p.id, 'p' + (n - 1)); assert.ok(o[0].sure && !o[0].name); } });
