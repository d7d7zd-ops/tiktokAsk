// 每个关卡的一句话提问与揭晓解释。ask 只说“要看什么”，不点破陷阱；why 在揭晓时说清楚错在哪。[中文, English]
const SP = { sheep: ['白羊', 'sheep'], blacksheep: ['黑羊', 'black sheep'], pinksheep: ['粉羊', 'pink sheep'], pig: ['小猪', 'pigs'], cow: ['奶牛', 'cows'], chick: ['小鸡', 'chicks'], penguin: ['企鹅', 'penguins'], rabbit: ['兔子', 'rabbits'] };
const n = (a, k, f = x => x) => a.filter(x => f(x) === k).length;
export const TEXT = {
  flock: { ask: q => { const [a, b] = SP[q.data.ref.split(':')[1]]; return [`有几只真${a}跑进了谷仓？`, `How many real ${b} got into the barn?`]; }, why: q => { const L = q.data.list, f = n(L, 'fake', x => x.kind), r = n(L, 'run', x => x.kind); return [`${f} 只是狼假扮的` + (r ? `，${r} 只半路跑回去了` : ''), `${f} wolf in disguise` + (r ? `, ${r} turned back` : '')]; } },
  conveyor: { ask: () => ['箱子里最后剩几个水果？', 'How many fruits are left in the crate?'], why: q => { const b = n(q.data.seq, 'bomb', x => x.k), f = n(q.data.seq, 'fruit', x => x.k); return [`掉进 ${f} 个，炸弹炸飞 ${b} 个`, `${f} fell in, bombs blew out ${b}`]; } },
  snake: { ask: () => ['蛇的身体最后剩几节？', 'How many body blocks does the snake have left?'], why: q => { const { n0, beans, loss } = q.data; return [`原有 ${n0} 节，吃豆 +${beans}，山洞里掉了 ${loss} 节`, `${n0} blocks, +${beans} eaten, −${loss} lost in the cave`]; } },
  jelly: { ask: q => (q.data.mode === 'count' ? ['哪种颜色的数量最多？', 'Which color has the MOST pieces?'] : ['哪种颜色加起来最大？', 'Which color takes up the most SPACE?']), why: q => (q.data.mode === 'count' ? ['比的是个数，不是大小', 'Count matters, not size'] : ['比的是总大小，不是个数', 'Total size matters, not count']) },
  paint: { ask: () => ['最后谁的颜色占的格子最多？', 'Who owns the most tiles at the end?'], why: () => ['最后踩翻油漆桶的反超了', 'The paint bucket turned it around'] },
  tavern: { ask: () => ['停电之后，谁手里的东西变了？', 'After the blackout, whose item changed?'], why: () => ['只有这一位换了东西', 'Only this one swapped items'] },
  barrels: { ask: () => ['星星最后在哪个桶里？', 'Which barrel hides the star?'], why: () => ['有一次是假动作，没有真换', 'One of the swaps was fake'] },
  forge: { ask: () => ['铁匠一共打出了几个图案？', 'How many shapes did the smith forge?'], why: () => ['砸到脚、打空和擦汗都不算', 'Hitting toes, misses and rests do not count'] },
  morph: { ask: () => ['从箱子出来后，哪个部位变了？', 'Which body part changed in the box?'], why: () => ['其他部位都没变', 'Everything else stayed the same'] },
  brawl: { ask: () => ['是谁先动手的？', 'Who started the fight?'], why: () => ['小个子偷偷踢了第一脚', 'The little one kicked first'] },
  wall: { ask: () => ['前后加起来，一共几个方块？', 'How many blocks in total, front and back?'], why: q => { const e = q.right.n - q.data.W * q.data.H; return [`正面 ${q.data.W * q.data.H} 个，后面还藏着 ${e} 个`, `${q.data.W * q.data.H} in front, ${e} hidden behind`]; } },
  pinball: { ask: () => ['球最后掉进哪一格？', 'Which slot will the ball land in?'], why: () => ['挡板和拳套都会改变路线', 'Ramps and gloves change the path'] },
  domino: { ask: () => ['推倒后，哪一排点不着炸弹？', 'Which row will FAIL to set off its bomb?'], why: () => ['这排夹了一块推不倒的玻璃', 'A glass block stopped this row'] },
  balance: { ask: () => ['根据天平，哪一组最重？', 'Going by the scales, which set is HEAVIEST?'], why: () => ['个头大不等于重', 'Bigger does not mean heavier'] },
  fit: { ask: () => ['哪一块正好能补上缺口？', 'Which piece fits the gap?'], why: () => ['有一块是镜像的，装不进去', 'One option is a mirror image'] },
  shadow: { ask: q => (q.right.k === 'num' ? ['影子里一共有几只动物？', 'How many animals make this shadow?'] : ['影子是哪几只动物叠成的？', 'Which animals make this shadow?']), why: q => [`一共 ${q.data.stack.length} 只叠在一起`, `${q.data.stack.length} animals stacked up`] },
  cube: { ask: () => ['转完之后，宝物在哪个角？', 'Which corner is the treasure in now?'], why: () => ['有一次卡住了，没有转动', 'One of the turns got stuck'] },
  race: { ask: () => ['照这样跑下去，谁先冲线？', 'At this pace, who wins the race?'], why: q => { const { lanes, win, lead } = q.data, a = { sleep: ['领跑的睡着了', 'The leader fell asleep'], tired: ['领跑的跑累了', 'The leader got tired'], banana: ['领跑的没它快', 'The leader was slower'], chili: ['领跑的没它快', 'The leader was slower'] }[lanes[lead].ev || 'chili'], b = lanes[win].ev === 'chili' ? ['辣椒让它反超', 'the chili sped up the winner'] : ['它稳稳反超', 'the steady one caught up']; return [`${a[0]}，${b[0]}`, `${a[1]}, ${b[1]}`]; } },
  dance: { ask: () => ['四个一起跳舞，谁总是跳错？', 'Same dance: who keeps getting it WRONG?'], why: q => [`它跳错了 ${q.data.bad.length} 次，其他人都对`, `This one missed ${q.data.bad.length} moves`] },
  bridge: { ask: () => ['哪座桥能让大熊走过去？', 'Which bridge can hold the bear?'], why: () => ['只有这座没有一踩就裂的坏板', 'The only bridge with no cracking planks'] },
  liar: { ask: () => ['只有一人说谎，谁偷吃了蛋糕？', 'Only ONE is lying. Who ate the cake?'], why: q => { const at = i => (q.options ? 'ABCD'[q.options.findIndex(o => o.ref === q.data.L[i])] : '?'); return q.data.liar === q.data.thief ? [`${at(q.data.liar)} 在说谎，蛋糕就是他吃的`, `${at(q.data.liar)} lied, and ate the cake`] : [`${at(q.data.liar)} 在说谎，是 ${at(q.data.thief)} 偷吃的`, `${at(q.data.liar)} lied; ${at(q.data.thief)} ate it`]; } },
  bushes: { ask: () => ['戴皇冠的忍者最后在哪丛草里？', 'Which bush hides the crowned ninja?'], why: () => ['他中途偷偷多跳了一格', 'It secretly slipped one extra space'] },
};
