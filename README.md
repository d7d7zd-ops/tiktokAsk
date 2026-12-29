# Voxel Watch! 方块大眼萌

three.js 写的 9:16 直播弹幕观察闯关游戏。当前版本使用**模拟弹幕**，不连接 TikTok。

```bash
npm install
npm run dev      # 开发
npm run build    # 产物在 dist/，相对路径，可放任意静态目录或 OBS 浏览器源
npm test         # 出题去重压力测试
```

## 直播时
- 按 `H` 隐藏控制台，或打开 `?clean`（隐藏控制台和模拟公屏）。
- 其它参数：`?seed=123` 复现整场；`?viewers=120`；`?level=pinball` 指定第一题（id 见 `src/levels/gen.js` 的 `META`）。

## 节奏、文字与点赞

- 每题流程：读题 3 秒 → 表演（0.82 倍速）→ 抢答 14 秒 → 处刑 → 揭晓并解释。控制台可切换慢 / 标准 / 快，或用 `?pace=slow|normal|fast`。
- 每题有一句中英双语提问，揭晓时换成一句解释，文案在 `src/levels/text.js`。`?lang=zh|en|both`。
- 全员点赞集满进度条 → 抢答时倒计时暂停，题目从头再演一遍，之后至少还有 8 秒；每题最多一次，最多存 3 次。发 `live.emit('like', { uniqueId, nickname, likeCount })`，`likeCount` 传这一批新增的赞。

## 礼物

| 礼物 | 钻石 | 效果 |
|---|---|---|
| 仙女棒 | 1 | 我变大一点，10 根变巨人；出局或本局结束恢复 |
| 魔法镜 | 19 | 去掉一个错误答案，多人送就去掉多个（每题最多两个，多的留到下一题） |
| 能量电池 | 99 | 我多一条命，可累积，每条命头上多一个天使光圈，答错时用掉一条；已是幽灵就当场复活 |
| 爱的爆炸 | 199 | 我多三条命，全场幽灵复活 |
| 神秘空投 | 520 | 我变黄金巨人并自动答对 5 题，登台带全场蹦迪 |

画面底部有常驻礼物栏：图标 + 效果小图，不用文字，有人送礼时对应格子会跳一下。神秘空投在两关之间插播，每个间隙一场，其余排队。
接真实直播时发 `live.emit('gift', { uniqueId, nickname, gift, repeatCount })`，`gift` 用 `wand mirror battery heart airdrop`，或传中文 `giftName`。TikTok 连击礼物的 `repeatCount` 是累计值，接入时要换算成**新增数量**再发。

## 答案不重复是怎么保证的
- `src/levels/gen.js`：18 个出题器只产出数据，数量、颜色、造型、路线、顺序都由种子随机生成。
- `src/game/ledger.js`：账本以“正确答案的外观”为键（如“紫色方块 ×20”“红火箭”），一场内用过就重抽，跨关卡也不重复。
- 正确字母 A/B/C/D 只有四个，必然会再次出现；做法是均衡分布并尽量避免连号。
- `npm test` 用三个种子各模拟 1400 关（约 10 小时），要求零重复。
- 每个题型至少 350 种答案外观（双拼色、派对帽、方块花点、帽子颜色、宝物等），`npm test` 会连出 5000 关（约 47 小时）检查零重复且题型不被顶替。
- 每次打开页面随机换种子，题目和顺序都不同；`?seed=数字` 可复现同一场。
- 账本存在内存里：刷新页面等于新开一场。

## 结构
| 目录 | 内容 |
| --- | --- |
| `src/vox` | 体素建模、AO 网格化、倒角材质、像素字、图标与角色 |
| `src/world` | 双机位渲染与后期、剧场、群岛与处刑机关、海面、人群实例化、碎块物理 |
| `src/levels` | `gen.js` 出题（纯数据）与 `play.js` 演出 |
| `src/game` | 导演流程、玩家/幽灵、弹幕源、去重账本 |
| `src/ui` | HUD 与主播控制台 |
| `tools` | 开发用截图脚本与模型接触表 |

## 接入真实弹幕
在 `src/game/live.js` 仿照 `MockLive` 写一个继承 `LiveSource` 的类，收到评论时
`emit('chat', { uniqueId, nickname, comment })`，观众进房时 `emit('member', { uniqueId, nickname })`，
并保留空的 `phase()` / `update()` / `setViewers()`，然后在 `src/main.js` 替换 `new MockLive(seed)`。
