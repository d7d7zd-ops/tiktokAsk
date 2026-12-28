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

## 答案不重复是怎么保证的
- `src/levels/gen.js`：18 个出题器只产出数据，数量、颜色、造型、路线、顺序都由种子随机生成。
- `src/game/ledger.js`：账本以“正确答案的外观”为键（如“紫色方块 ×20”“红火箭”），一场内用过就重抽，跨关卡也不重复。
- 正确字母 A/B/C/D 只有四个，必然会再次出现；做法是均衡分布并尽量避免连号。
- `npm test` 用三个种子各模拟 1400 关（约 10 小时），要求零重复。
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
