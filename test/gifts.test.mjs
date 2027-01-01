import test from 'node:test';
import assert from 'node:assert/strict';
import { Gifts } from '../src/game/gifts.js';

const make = (phase, pt = 2) => Object.assign(Object.create(Gifts.prototype), { G: { dir: { phase, pt, chooseDur: 12, hang: 4 } }, wait: [], queue: [], mirrors: 0, mirroring: false, hearting: false });

test('揭晓时活着的人送电池当场生效，被淘汰的人等本题结束', () => {
  for (const ph of ['judge', 'reveal']) {
    const g = make(ph); assert.equal(!!g.ready('battery', { state: 'alive' }), true); assert.equal(!!g.ready('battery', { state: 'ghost' }), false);
    for (const id of ['heart', 'gold', 'mirror']) assert.equal(!!g.ready(id, { state: 'alive' }), false, ph + id);
  }
});
test('演题时除魔法镜外都当场生效', () => {
  const g = make('show'); for (const id of ['battery', 'heart', 'gold']) assert.equal(!!g.ready(id, { state: 'ghost' }), true, id); assert.equal(!!g.ready('mirror', { state: 'alive' }), false);
});
test('礼物条写明已生效还是要等', () => {
  const t = (ph, id, k = id) => { const g = make(ph); g.wait.push({ id: k, uid: 'u' }); return g.status(id, 'u')[0]; };
  assert.equal(t('show', 'mirror'), '抢答时生效'); assert.equal(t('choose', 'mirror'), '下题生效'); assert.equal(t('reveal', 'heart'), '下题生效'); assert.equal(t('judge', 'battery'), '本题结束就生效'); assert.equal(t('reveal', 'airdrop', 'gold'), '本题结束就生效');
  const g = make('show'); assert.equal(g.status('battery', 'u')[0], '已生效'); g.queue.push({ uid: 'u' }); assert.equal(g.status('airdrop', 'u')[0], '已生效，稍后登台'); assert.doesNotMatch(g.status('airdrop', 'u', true)[0], /[一-龥]/);
});
