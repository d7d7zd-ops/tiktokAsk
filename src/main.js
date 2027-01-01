import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/press-start-2p/latin-400.css';
import './ui/style.css';
import { View } from './world/view.js';
import { Sea } from './world/sea.js';
import { Arena } from './world/arena.js';
import { Theatre } from './world/theatre.js';
import { Debris } from './world/debris.js';
import { Crowd } from './world/crowd.js';
import { Players } from './game/players.js';
import { Director, PACE } from './game/director.js';
import { Gifts } from './game/gifts.js';
import { Board } from './game/board.js';
import { Likes } from './game/likes.js';
import { MockLive } from './game/live.js';
import { Audio8 } from './core/audio.js';
import { Hud } from './ui/hud.js';
import { Cutin } from './ui/cutin.js';
import { buildPanel } from './ui/panel.js';

const P = new URLSearchParams(location.search), $ = id => document.getElementById(id);
// 每次开播换一个种子；?seed= 可复现整场
const seed = P.has('seed') ? +P.get('seed') >>> 0 : (crypto.getRandomValues(new Uint32Array(1))[0]);
if (P.has('clean')) document.body.classList.add('clean', 'nofeed');

const G = (window.__G = { seed, speed: 1, paused: false, qmode: 'auto', t: 0 });
G.audio = new Audio8(); G.view = new View($('gl')); const { view, audio } = G;
G.sea = new Sea(view.scene); G.debris = new Debris(view.scene, 3000); G.sparks = new Debris(view.scene, 1000, 1);
G.arena = new Arena(view.scene, G.debris, G.sparks, view.top); G.crowd = new Crowd(view.scene, 200); G.theatre = new Theatre(view, audio);
G.hud = new Hud($('hud'), view); G.hud.clock = () => G.t; G.players = new Players(seed, G.crowd, G.debris, G.sparks, view, audio); G.live = new MockLive(seed);
G.dir = new Director({ seed, theatre: G.theatre, arena: G.arena, players: G.players, audio, view, live: G.live, hud: G.hud, sea: G.sea, sparks: G.sparks, debris: G.debris });
G.arena.on = (e, i) => { audio.play({ crumble: 'crumble', smash: 'smash', chomp: 'chomp', burp: 'burp', spring: 'spring' }[e]); view.shake = Math.max(view.shake, { smash: 0.7, crumble: 0.4, chomp: 0.5, spring: 0.4 }[e] || 0); void i; };
let store = null; try { store = P.has('manual') ? null : localStorage; } catch { /* 沙箱里禁用存储时只保留在内存 */ } G.board = G.dir.board = G.players.board = new Board(store); G.gifts = G.dir.gifts = new Gifts(G); G.cutin = G.dir.cutin = new Cutin(G, $('hud')); G.likes = G.dir.likes = new Likes(G); G.players.sealed = new Set(); if (PACE[P.get('pace')]) G.dir.pace = PACE[P.get('pace')]; if (P.has('lag')) G.dir.lag = Math.min(15, Math.max(0, +P.get('lag') || 0)); G.live.lag = G.dir.lag; G.hud.setLang(P.get('lang') || 'both'); G.players.bolt = (x, z) => G.gifts.boltAt(x, z); G.dir.bind(G.live); G.live.setViewers(+(P.get('viewers') || 70)); const refreshPanel = buildPanel($('panel'), G);
if (P.has('level')) G.dir.force = P.get('level');

function layout() {
  const el = $('app'), narrow = innerWidth <= 760, pw = narrow || document.body.classList.contains('clean') ? 0 : 330, w = innerWidth - pw, open = narrow && $('panel').classList.contains('open'), h = (el.clientHeight || innerHeight) * (open ? 0.57 : 1), k = Math.min(w / 9, h / 16), W = Math.floor(k * 9), H = Math.floor(k * 16), f = $('frame'); f.style.alignSelf = open ? 'flex-start' : '';
  f.style.width = W + 'px'; f.style.height = H + 'px'; f.style.setProperty('--u', W / 1080 + 'px'); view.setSize(W, H);
}
addEventListener('resize', layout); layout();
$('toggle').onclick = () => { audio.unlock(); $('panel').classList.toggle('open'); layout(); };
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.unlock(), { capture: true });

/** 逻辑推进与渲染分离，便于快进/截图 */
G.tick = dt => {
  G.t += dt; const t = G.t; G.live.update(dt); G.dir.update(t, dt); G.gifts.update(dt); G.cutin.update(dt); view.update(t, dt); G.theatre.update(t, dt); G.arena.update(t, dt); G.players.update(t, dt, G.dir.boxMode && (G.dir.phase === 'choose' || G.dir.phase === 'replay')); G.debris.update(dt); G.sparks.update(dt);
};
G.draw = () => { G.sea.update(G.t, 1 / 60); G.hud.update(G.t, G.dir, G.players); G.cutin.draw(); refreshPanel(); view.render(); };
G.run = s => { for (let i = 0; i < s * 30; i++) G.tick(1 / 30); };
G.skip = () => { const p = G.dir.phase; for (let i = 0; i < 900 && G.dir.phase === p; i++) G.tick(1 / 30); };
G.until = (phase, extra = 0) => { for (let i = 0; i < 9000 && G.dir.phase !== phase; i++) G.tick(1 / 30); G.run(extra); };

G.dir.start(P.has('lobby') || !(P.has('manual') || P.has('auto'))); G.tick(1 / 60);
if (P.has('manual')) { G.draw(); $('boot').remove(); document.title = 'ok'; } else {
  let last = performance.now(), slow = 0, n = 0, acc = 0;
  const frame = now => {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden) return;
    const dt = Math.min(raw, 0.1); if (!G.paused) { let d = dt * G.speed; while (d > 1e-5) { const s = Math.min(d, 1 / 30); G.tick(s); d -= s; } } G.draw();
    // 自动画质：持续低帧率时逐级降档
    if (G.qmode === 'auto' && raw < 0.5) { acc += raw; if (++n >= 90) { const fps = n / acc; slow = fps < 40 ? slow + 1 : 0; n = acc = 0; if (slow >= 2 && view.quality !== 'low') { view.setQuality(view.quality === 'high' ? 'mid' : 'low'); slow = 0; } } }
  };
  requestAnimationFrame(t => { last = t; frame(t); const b = $('boot'); b.style.opacity = 0; setTimeout(() => b.remove(), 600); });
}
