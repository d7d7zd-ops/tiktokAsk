import test from 'node:test';
import assert from 'node:assert/strict';
import { Flags } from '../src/game/flags.js';
const at = o => u => o[u] ?? -1;
test('送得多的持旗，平手时原队长守住', () => { const f = new Flags(); f.give('a', 2); assert.deepEqual(f.sync(at({ a: 1 })), [1]); f.give('b', 2); assert.deepEqual(f.sync(at({ a: 1, b: 1 })), []); assert.equal(f.hold[1], 'a'); f.give('b', 1); assert.deepEqual(f.sync(at({ a: 1, b: 1 })), [1]); assert.equal(f.hold[1], 'b'); });
test('改选时旗跟着走，原平台由次多的人接手', () => { const f = new Flags(); f.give('a', 5); f.give('b', 1); f.sync(at({ a: 0, b: 0 })); f.sync(at({ a: 3, b: 0 })); assert.deepEqual(f.hold, ['b', null, null, 'a']); });
test('没选答案或锁定后送的留到下一题，插过的不留', () => { const f = new Flags(); f.give('a', 3); f.give('b', 2); f.sync(at({ b: 2 })); f.give('b', 4, false); assert.equal(f.hold[2], 'b'); assert.equal(f.count('b'), 2); assert.equal(f.stock('b'), 4); f.next(); assert.deepEqual(f.hold, [null, null, null, null]); assert.equal(f.count('a'), 3); assert.equal(f.count('b'), 4); });
test('点名带人最多的队长，自己不算，没人跟不点', () => { const f = new Flags(); f.give('a', 1); f.give('b', 1); f.sync(at({ a: 0, b: 1 })); const P = [['a', 0], ['b', 1], ['c', 1], ['d', 1], ['e', 0]].map(([id, pick]) => ({ id, pick })); assert.deepEqual(f.star(P, 0), { uid: 'b', i: 1, right: false, n: 2 }); assert.equal(f.star(P.slice(0, 2), 0), null); assert.equal(f.star([...P, { id: 'f', pick: 0 }], 0).uid, 'a'); });
