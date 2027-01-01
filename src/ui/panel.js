import { META } from '../levels/gen.js';
import { PACE, LAGS } from '../game/director.js';
import { GIFTS } from '../game/gifts.js';
import { iconURL } from './hud.js';
import { LETTERS, TEAM } from '../vox/palette.js';
/** 主播控制台（不进直播画面） */
export function buildPanel(root, G) {
  root.innerHTML = `
  <header><h1>Voxel Watch!</h1><p>方块大眼萌 · 主播控制台</p></header>
  <section class="go"><button type="button" id="go"></button><p class="hint" id="goh" aria-live="polite"></p></section>
  <section><h2>发一条弹幕试试</h2>
    <div class="abcd">${LETTERS.map((l, i) => `<button type="button" data-say="${l}" style="--c:#${TEAM[i].toString(16)}">${l}</button>`).join('')}</div>
    <form id="chatform"><label class="sr" for="chatin">弹幕内容</label><input id="chatin" maxlength="40" autocomplete="off" placeholder="输入 A / B / C / D，大小写都行"><button>发送</button></form>
    <p class="hint">你的小人头顶有白色名牌。键盘 A B C D 也可以。</p></section>
  <section><h2>节奏与文字</h2><label class="row" for="pc"><span>游戏节奏</span></label><select id="pc">${Object.entries(PACE).map(([k, p]) => `<option value="${k}">${p.name}（抢答 ${p.choose} 秒）</option>`).join('')}</select>
    <label class="row" for="dl"><span>直播延迟</span><output id="dlo"></output></label><select id="dl"></select><p class="hint">填手机上看到的画面比这里慢几秒。倒计时归零后会多等这几秒再加 1 秒，把还在路上的答案收进来。</p>
    <label class="row" for="lg2"><span>题目文字</span></label><select id="lg2"><option value="both">中文 + English</option><option value="zh">中文</option><option value="en">English</option></select>
    <label class="row" for="lk"><span>点赞目标（满了重播题目）</span><output id="lko">600</output></label><input type="range" id="lk" min="100" max="5000" step="100" value="600"><div class="btns"><button type="button" id="lkb">点赞 ×50</button></div></section>
  <section class="rank"><h2>今日榜</h2><p class="hint">活着答对 100 分，越快越多，连对再加分。小云朵不得分；礼物保下来的题不给分，但不断连对。</p><ol id="rk"></ol><div class="btns"><button type="button" id="rkc">清空今日榜</button></div></section>
  <section><h2>送礼物</h2><div id="gl2">${Object.entries(GIFTS).map(([k, g]) => `<button type="button" data-gift="${k}"><img class="ico" alt="" src="${iconURL(g.icon, g.color)}"><span><b>${g.name}</b><small>${g.tip}</small></span><span>${g.cost} 钻</span></button>`).join('')}</div><div class="btns"><button type="button" id="mg">观众随机送礼：开</button></div></section>
  <section><h2>模拟直播间</h2>
    <label class="row" for="vw"><span>观众人数</span><output id="vwo">70</output></label><input type="range" id="vw" min="10" max="500" step="10" value="70">
    <label class="row" for="lv"><span>下一题指定关卡</span></label><select id="lv"><option value="">随机（按难度曲线）</option>${Object.entries(META).map(([k, [n, r]]) => `<option value="${k}">第${r}关池 · ${n}</option>`).join('')}</select>
    <div class="btns"><button type="button" id="skip">跳到下一拍</button><button type="button" id="pause">暂停</button><button type="button" id="speed">速度 1×</button></div></section>
  <section><h2>画面</h2><div class="btns"><button type="button" id="snd">声音：开</button><button type="button" id="fd">模拟公屏：开</button><button type="button" id="ql">画质：自动</button></div><p class="hint">H 键隐藏控制台，开播时只留竖屏画面。</p></section>
  <section class="ledger"><h2>本场答案账本</h2><p class="hint" id="lgh"></p><ol id="lg"></ol></section>`;
  const $ = s => root.querySelector(s), say = t => G.live.emit('chat', { uniqueId: 'you', nickname: '你', comment: t, you: true });
  root.querySelectorAll('[data-say]').forEach(b => (b.onclick = () => say(b.dataset.say)));
  root.querySelectorAll('[data-gift]').forEach(b => (b.onclick = () => G.live.emit('gift', { uniqueId: 'you', nickname: '你', gift: b.dataset.gift, repeatCount: 1, you: true }))); $('#mg').onclick = e => { G.live.gifting = !G.live.gifting; e.target.textContent = '观众随机送礼：' + (G.live.gifting ? '开' : '关'); };
  $('#pc').value = Object.keys(PACE).find(k => PACE[k] === G.dir.pace); $('#pc').onchange = e => { G.dir.pace = PACE[e.target.value]; }; $('#dl').replaceChildren(...[...new Set([...LAGS, G.dir.lag])].sort((a, b) => a - b).map(n => new Option(n ? n + ' 秒' : '没有延迟', n))); $('#dl').value = G.dir.lag; $('#dl').onchange = e => { G.dir.lag = G.live.lag = +e.target.value; }; $('#lg2').value = G.hud.lang; $('#lg2').onchange = e => G.hud.setLang(e.target.value);
  $('#lk').oninput = e => { $('#lko').textContent = e.target.value; G.likes.goal = +e.target.value; }; $('#lkb').onclick = () => G.live.emit('like', { uniqueId: 'you', nickname: '你', likeCount: 50 });
  $('#chatform').onsubmit = e => { e.preventDefault(); const v = $('#chatin').value.trim(); if (v) say(v); $('#chatin').value = ''; };
  $('#vw').oninput = e => { $('#vwo').textContent = e.target.value; G.live.setViewers(+e.target.value); }; $('#lv').onchange = e => { G.dir.force = e.target.value || null; };
  $('#skip').onclick = () => G.skip(); $('#pause').onclick = e => { G.paused = !G.paused; e.target.textContent = G.paused ? '继续' : '暂停'; }; $('#speed').onclick = e => { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 0.5 : 1; e.target.textContent = `速度 ${G.speed}×`; };
  const snd = () => { $('#snd').textContent = '声音：' + (G.audio.on ? '开' : '关'); }; $('#snd').onclick = () => { G.audio.unlock(); G.audio.setOn(!G.audio.on); snd(); }; $('#fd').onclick = e => { const off = document.body.classList.toggle('nofeed'); e.target.textContent = '模拟公屏：' + (off ? '关' : '开'); };
  const Q = ['auto', 'high', 'mid', 'low'], QN = { auto: '自动', high: '高', mid: '中', low: '低' }; $('#ql').onclick = e => { G.qmode = Q[(Q.indexOf(G.qmode) + 1) % 4]; if (G.qmode !== 'auto') G.view.setQuality(G.qmode); e.target.textContent = '画质：' + QN[G.qmode]; };
  addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toUpperCase(); if (e.key === ' ') { if (e.target.tagName === 'BUTTON' || G.dir.phase !== 'lobby') return; e.preventDefault(); go(); return; } if ('ABCD'.includes(k) && k.length === 1) say(k); else if (k === 'H') document.body.classList.toggle('clean'); else return; dispatchEvent(new Event('resize')); });
  const go = () => { const d = G.dir; if (d.phase === 'lobby') { G.audio.unlock(); d.begin(); } else d.wantLobby = !d.wantLobby; }; $('#go').onclick = go; let gs = '';
  const goText = () => { const d = G.dir, L = d.phase === 'lobby', n = G.players.list.length, k = L ? 'L' + n + (d.hold ? 'h' : '') : 'G' + (d.wantLobby ? 1 : 0); if (k === gs) return; gs = k; $('#go').textContent = L ? `开始游戏（${n} 人）` : d.wantLobby ? '取消，继续下一局' : '本局后回到等待'; $('#go').classList.toggle('on', L); $('#goh').textContent = L ? d.hold ? '你预约了等待，点开始才会开局，也可以按空格键。' : n ? '有人入场，正在倒计时。点开始或按空格键可以马上开局。' : '有人发 A B C D 入场后，15 秒自动开局。' : d.wantLobby ? '这一局打完，会回到等待画面，等你点开始。' : '一局接一局自动进行。人都走了，或连续 2 题没人答，会自动回到等待画面。'; };
  // 清空要点两下，避免直播时误触
  let arm = 0, rs = ''; $('#rkc').onclick = e => { const b = e.target; if (Date.now() - arm > 3000) { arm = Date.now(); b.textContent = '再点一次确认清空'; setTimeout(() => { b.textContent = '清空今日榜'; }, 3000); return; } arm = 0; b.textContent = '清空今日榜'; G.board.clear(); for (const p of G.players.list) { p.rank = 0; p.hot = false; } };
  let shown = -1; return () => {
    goText(); const lt = G.dir.total > 1 ? `上一题晚到 ${G.dir.lateN} 条` : ''; if ($('#dlo').textContent !== lt) $('#dlo').textContent = lt;
    const T = G.board.top('day', 10), sig = T.map(x => x.id + x.day).join(); if (sig !== rs || !$('#rk').children.length) { rs = sig; $('#rk').replaceChildren(...(T.length ? T : [null]).map((x, i) => { const li = document.createElement('li'); if (!x) { li.textContent = '还没有人得分'; return li; } const b = document.createElement('b'), s = document.createElement('span'), n = document.createElement('span'); b.textContent = i + 1; s.textContent = x.name; n.textContent = x.day; li.append(b, s, n); return li; })); }
    const L = G.dir.log, done = ['rule', 'show', 'choose', 'replay'].includes(G.dir.phase) ? L.length - 1 : L.length; if (done === shown) return; shown = done; $('#lgh').textContent = done > 0 ? `已出 ${done} 题，正确答案零重复` : '每题揭晓后记录在此'; const v = $('#lv'); if (!G.dir.force) v.value = '';
    $('#lg').replaceChildren(...L.slice(0, Math.max(0, done)).slice(-12).reverse().map(x => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = LETTERS[x.letter]; b.style.background = '#' + TEAM[x.letter].toString(16); s.textContent = x.name; li.append(b, s); return li; }));
  };
}
