import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Board, points, faces } from '../src/game/board.js';
import { GLYPH } from '../src/ui/pixfont.js';

const P = id => ({ id, name: id, skin: 'cat', color: 'red' }), row = (id, right, used = 1, ghost = false, saved = false) => ({ p: P(id), right, used, ghost, saved });
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };

test('计分：越快越多，连对加分有上限', () => {
  assert.equal(points(0, 14, 1), 150); assert.equal(points(14, 14, 1), 100); assert.equal(points(99, 14, 1), 100); assert.ok(points(2, 14, 1) > points(8, 14, 1));
  assert.equal(points(14, 14, 3), 140); assert.equal(points(14, 14, 50), 200);
});
test('答错连对清零；本局分每局清零，今日分累计', () => {
  const b = new Board(); b.startGame(); b.settle([row('a', true), row('b', true, 5)], 14); b.settle([row('a', true), row('b', false)], 14); assert.equal(b.map.get('a').streak, 2); assert.equal(b.map.get('b').streak, 0);
  const day = b.map.get('a').day; b.startGame(); assert.equal(b.map.get('a').game, 0); assert.equal(b.map.get('a').day, day); assert.equal(b.top('game').length, 0);
});
test('前 4 题不加冕；易主才播登基，间隔至少 4 题，皇冠始终属于第一名', () => {
  const b = new Board(); let n = 0; for (let i = 0; i < 40; i++) { const s = b.settle([row('a', i % 3 !== 0, 1), row('b', i % 3 !== 1, 1)], 14); if (i < 3) assert.equal(b.king, null); else assert.equal(b.king, b.top()[0].id); if (s?.kind === 'king') { assert.ok(i - n >= 4 || !n); n = i; } } assert.ok(n > 0);
});
test('最后一题双倍分；幽灵答对不得分但连对照涨', () => {
  const b = new Board(); b.settle([row('a', true, 14), row('g', true, 0, true)], 14, 2); assert.equal(b.map.get('a').game, 200); assert.equal(b.map.get('g').day, 0); assert.equal(b.map.get('g').streak, 1); assert.equal(b.top().length, 1);
});
test('答错时有命或空投保着：不得分，连对不断也不涨', () => {
  const b = new Board(); for (let i = 0; i < 3; i++) b.settle([row('a', true), row('b', true)], 14); const d = b.map.get('a').day; b.settle([row('a', false, 1, false, true), row('b', false)], 14); assert.equal(b.map.get('a').streak, 3); assert.equal(b.map.get('a').day, d); assert.equal(b.map.get('b').streak, 0);
});
test('点名会轮换，没人答对时不点名', () => {
  const b = new Board(), ids = Array.from({ length: 30 }, (_, i) => 'u' + i), seen = new Set(); for (let i = 0; i < 30; i++) { const s = b.settle(ids.map((id, k) => row(id, (k * 7 + i * 5) % 3 > 0, 1 + ((k * 3 + i) % 11))), 14); assert.ok(s); seen.add(s.id); } assert.ok(seen.size >= 8, '只点到 ' + seen.size + ' 人');
  assert.equal(b.settle(ids.map(id => row(id, false)), 14), null);
});
test('刷新后保留今日榜；隔天且中断 6 小时以上才清空；坏数据不影响启动', () => {
  const s = mem(); let now = new Date(2026, 5, 1, 23, 0).getTime(); const t = () => now, b = new Board(s, t); for (let i = 0; i < 5; i++) b.settle([row('a', true), row('b', true, 9)], 14);
  now += 2 * 3600e3; const c = new Board(s, t); assert.deepEqual(c.top().map(e => [e.id, e.day]), b.top().map(e => [e.id, e.day])); assert.equal(c.king, 'a'); assert.deepEqual(c.look('a'), { skin: 'cat', color: 'red' });
  now += 12 * 3600e3; assert.equal(new Board(s, t).top().length, 0); s.setItem('voxelwatch.board.v1', '{oops'); assert.equal(new Board(s, t).top().length, 0);
});
test('局末爬升：带上开局名次和分数', () => {
  const b = new Board(); b.settle([row('a', true, 1), row('b', true, 9)], 14); b.startGame(); for (let i = 0; i < 3; i++) b.settle([row('a', false), row('b', true), row('c', true, 3)], 14); const r = b.climb(); assert.equal(r[0].id, 'b'); assert.equal(r[0].was, 2); assert.ok(r[0].to > r[0].from); assert.equal(r.find(x => x.id === 'c').was, null);
});
test('横幅文字都有点阵字形', () => {
  const src = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8'), line = src.match(/const SPOT = .*/)[0]; for (const m of line.matchAll(/`([^`]+)`/g)) for (const ch of m[1].replace(/\$\{n\}/g, '0.9')) assert.ok(GLYPH[ch], `缺字：${ch}`); for (const ch of '今日榜TODAY等待玩家加入WAITING双倍分DOUBLEPOINTS0123456789秒后开始STARTIN准备GETREADY') assert.ok(GLYPH[ch]);
});

test('光荣榜轮流上：没上过的优先，同批答得快的优先', () => {
  const l = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + i, name: 'p' + i, used: 20 - i })), seen = new Map(), a = [1, 2, 3].flatMap(n => faces(l, seen, n).map(x => x.id)); assert.equal(a[0], 'p19'); assert.equal(new Set(a).size, 20);
});
