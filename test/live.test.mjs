import test from 'node:test'; import assert from 'node:assert/strict';
import { LiveSource, cleanName } from '../src/game/live.js';
test('外来昵称清洗：控制符、方向符、超长、空', () => { assert.equal(cleanName('\u202Eab\u0000c\u200b'), 'abc'); assert.equal([...cleanName('😀'.repeat(99))].length, 24); for (const x of [undefined, null, '', ' \n ']) assert.equal(cleanName(x), 'Player'); assert.equal(cleanName('小鱼干'), '小鱼干'); });
test('没有 uniqueId 的事件丢弃，数字 id 转成文字', () => { const s = new LiveSource(), got = []; s.on('chat', m => got.push(m)); s.emit('chat', { nickname: 'a', comment: 'a' }); s.emit('chat', { uniqueId: 7, nickname: 'a', comment: null }); assert.equal(got.length, 1); assert.equal(got[0].uniqueId, '7'); assert.equal(got[0].comment, ''); });
