import { GLYPH, ROWS } from './pixfont.js';
import { clamp, lerp, seg, outBack, outC, inQ, outElastic, outBounce, damp, TAU } from '../core/ease.js';

/** 礼物出场动画：像素风斜切特写。每种礼物一个搞怪角色。
 *  动作用矢量路径描述（1080 宽坐标，原点在画布中心），再逐点采样到 135×126 的像素画布：
 *  固定色板、无抗锯齿、4×4 抖动过渡、自动暗部，文字用点阵字，整体 12 帧/秒跳动。 */
const INK = '#1c1533', W = 1080, H = 1008, PX = 8, PW = W / PX, PH = H / PX, SS = 3, FPS = 12, SL = 1 / 6, FONT = '"Pixelify Sans","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
/** dur 秒数；hit 高潮时刻（占比），大字在这一刻砸下来 */
export const CUTS = {
  wand: { dur: 1, hit: 0.4, h: 264, bg: '#ff5c9e', dot: '#ff86b8', bar: '#ffcf3a', zh: '变大!', en: 'BIGGER!', sfx: 'pop' },
  mirror: { dur: 1.8, hit: 0.56, h: 264, bg: '#6a35d6', dot: '#8453ec', bar: '#7fe3ee', zh: '看穿!', en: 'BUSTED!', sfx: 'slap' },
  battery: { dur: 2.1, hit: 0.5, h: 280, bg: '#0e8fb8', dot: '#22b0d8', bar: '#d6ff3d', zh: '+1命!', en: '+1 LIFE!', sfx: 'zap' },
  heart: { dur: 2.6, hit: 0.5, h: 300, bg: '#d61f55', dot: '#f04377', bar: '#ffffff', zh: '爱炸啦!', en: 'BOOM!', sfx: 'smash' },
  airdrop: { dur: 3, hit: 0.44, h: 320, bg: '#ff8a1f', dot: '#ffab3d', bar: '#2a2140', zh: '黄金!', en: 'BOSS!', sfx: 'jackpot' },
};
const MEGA = { dur: 1.4, zh: '巨人!', en: 'GIANT!' };
// ———————— 像素化 ————————
/** 亮色 → 暗部色；没有暗部的颜色单列在后面 */
const DARK = { '#ffd0a6': '#e8a077', '#ff3d7f': '#b81f5c', '#ffe28a': '#e0b04a', '#ff9cc6': '#e06a9e', '#ffcf3a': '#e8982a', '#cfa4ff': '#9a6ae0', '#b77cff': '#8448d8', '#a9743f': '#7a4d28', '#ff4d4f': '#b82a3c', '#d9deea': '#98a2c0', '#2a2f55': '#1f2245', '#7dff5a': '#3fbf3f', '#ffe03a': '#f0a020', '#ff8fbc': '#d85c94', '#ff3d6e': '#bd1c4c', '#c4123f': '#8a0c2c', '#c9f3ff': '#86c4e6', '#ffc53d': '#e08a1e', '#c98a4b': '#96602f', '#e0a463': '#b4763c', '#4a4058': '#332a44', '#2bb653': '#1c8440', '#ffa62b': '#d8761c', '#fff04a': '#f0b428' };
const FLAT = [INK, '#ffffff', '#46508a', '#7c1f3c', '#ff6f91', '#ff8f7a', '#58b7ff', '#2bb673', '#d4f4ff', '#5a3420', '#8c5a2c', '#fff0c2', '#4d0a1f', '#ffd9f0', '#ffd23a', '#d9b38c', '#ffd9e6', ...Object.values(CUTS).flatMap(c => [c.bg, c.dot, c.bar])];
const PAL = [...new Set([...FLAT, ...Object.keys(DARK), ...Object.values(DARK)])], RGB = PAL.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), idx = h => PAL.indexOf(h.length === 4 ? '#' + [...h.slice(1)].map(x => x + x).join('') : h) + 1;
const nearest = (R, G, B) => { let b = 0, m = 1e9; RGB.forEach(([r, g, l], i) => { const d = (r - R) ** 2 * 2 + (g - G) ** 2 * 4 + (l - B) ** 2 * 3; if (d < m) { m = d; b = i; } }); return b + 1; };
/** 5 位色深查表，避免逐像素找最近色 */
const LUT = new Uint8Array(32768), SHADE = new Uint8Array(PAL.length + 1), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
for (let i = 0; i < 32768; i++) LUT[i] = nearest((i >> 10) * 8 + 4, ((i >> 5) & 31) * 8 + 4, (i & 31) * 8 + 4);
for (const [a, b] of Object.entries(DARK)) SHADE[idx(a)] = idx(b);
const RGBA = new Uint32Array([0, ...RGB.map(([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0)]);

const RANK = Object.keys(CUTS), rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

class Pen {
  constructor(c) { this.c = c; this.pass = 1; }
  sticker(fn) { this.pass = 0; fn(); this.pass = 1; fn(); }
  at(x, y, r, sx, sy, fn) { const c = this.c; c.save(); c.translate(x, y); c.rotate(r); c.scale(sx, sy); fn(); c.restore(); }
  shape(path, fill, lw = 10) { if (lw) lw = Math.max(lw, 11); const c = this.c; c.beginPath(); path(c); if (!this.pass) { c.lineWidth = lw + 26; c.strokeStyle = '#fff'; c.stroke(); return; } c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  /** 只在本体层出现的细节 */
  fill(path, color) { if (!this.pass) return; const c = this.c; c.beginPath(); path(c); c.fillStyle = color; c.fill(); }
  line(path, w, color = INK) { if (!this.pass) return; w = Math.max(w, 9); const c = this.c; c.beginPath(); path(c); c.lineWidth = w; c.strokeStyle = color; c.stroke(); }
  limb(a, w, color) { const c = this.c, d = () => { c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(a[2], a[3], a[4], a[5]); }; for (const [lw, s] of this.pass ? [[w + 18, INK], [w, color]] : [[w + 44, '#fff']]) { d(); c.lineWidth = lw; c.strokeStyle = s; c.stroke(); } }
  ball(x, y, r, fill, lw = 10, ry = r) { this.shape(c => c.ellipse(x, y, r, ry, 0, 0, TAU), fill, lw); }
  eye(x, y, r, dx, dy, pr = 0.42) { this.ball(x, y, r, '#fff', 9); this.fill(c => c.arc(x + dx * r * 0.5, y + dy * r * 0.5, r * pr, 0, TAU), INK); this.fill(c => c.arc(x + dx * r * 0.5 - r * 0.13, y + dy * r * 0.5 - r * 0.15, r * 0.13, 0, TAU), '#fff'); }
  poly(pts, fill, lw = 10) { this.shape(c => { pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); }, fill, lw); }
}
const star = (n, R, r, a = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const q = i % 2 ? r : R, b = a + i / n * Math.PI; return [Math.cos(b) * q, Math.sin(b) * q]; });
const heart = (s, x = 0, y = 0) => c => { c.moveTo(x, y + s * 0.95); c.bezierCurveTo(x - s * 1.5, y - s * 0.05, x - s * 0.95, y - s * 1.15, x, y - s * 0.42); c.bezierCurveTo(x + s * 0.95, y - s * 1.15, x + s * 1.5, y - s * 0.05, x, y + s * 0.95); c.closePath(); };
const BOLT = [[14, -70], [-34, 8], [-4, 8], [-18, 70], [36, -14], [6, -14]];
const tick = (x, y, s) => c => { c.moveTo(x - s, y); c.lineTo(x - s * 0.25, y + s * 0.7); c.lineTo(x + s, y - s * 0.75); };

// ———————— 五位角色。k 为进度，t 为秒，q 为抽帧后的秒（定格感），after 为高潮后的秒数 ————————
const ACT = {
  /** 毛腿芭蕾星星：转着圈进场，高踢腿定格，抛媚眼 */
  wand(p, { t, q, after, mega }) {
    const pose = after > 0, sx = pose ? 1 : Math.cos(t * 24) * 0.85 + 0.15, bob = Math.sin(q * 20) * 6, S = mega && pose ? 1 + 0.34 * outElastic(clamp(after / 0.5)) : 1;
    p.sticker(() => p.at(0, bob, pose ? Math.sin(q * 14) * 0.06 : 0, sx * S * 0.92, S * 0.92, () => {
      const skin = '#ffd0a6'; p.limb([-16, 120, -30, 180, -26, 235], 24, skin); if (pose) p.limb([20, 116, 110, 170, 196, 40], 24, skin); else p.limb([18, 120, 60, 170, 4, 205], 24, skin);
      for (let i = 0; i < 6; i++) { p.line(c => { const y = 150 + i * 13; c.moveTo(-38, y); c.lineTo(-54, y + 7); c.moveTo(-12, y); c.lineTo(3, y + 7); }, 4); if (pose) p.line(c => { const u = i / 6, x = 60 + u * 110, y = 132 - u * 58; c.moveTo(x, y + 14); c.lineTo(x + 7, y + 30); }, 4); }
      p.ball(-32, 242, 30, '#ff3d7f', 9, 17); if (pose) p.at(202, 30, -1.1, 1, 1, () => p.ball(0, 0, 32, '#ff3d7f', 9, 17));
      p.limb([-60, 40, -150, 60, pose ? -190 : -120, pose ? -50 : -40], 22, '#ffe28a'); p.limb([60, 40, 140, 70, pose ? 120 : 110, pose ? 118 : -40], 22, '#ffe28a'); p.ball(pose ? -192 : -120, pose ? -58 : -48, 22, '#fff', 8); p.ball(pose ? 116 : 110, pose ? 118 : -48, 22, '#fff', 8);
      p.shape(c => { c.moveTo(-130, 122); for (let i = 0; i < 6; i++) c.quadraticCurveTo(-130 + i * 43 + 22, 168, -130 + (i + 1) * 43, 122); c.quadraticCurveTo(70, 66, 0, 70); c.quadraticCurveTo(-70, 66, -130, 122); }, '#ff9cc6', 9);
      p.at(0, -52, 0, 1, 1, () => {
        p.poly(star(5, 172, 98), '#ffcf3a', 12); p.fill(c => { c.ellipse(-78, 26, 24, 14, 0, 0, TAU); c.ellipse(78, 26, 24, 14, 0, 0, TAU); }, '#ff8f7a');
        const a = q * 16; p.eye(-40, -14, 38, pose ? 0.5 : Math.cos(a), pose ? -0.2 : Math.sin(a)); if (pose) { p.line(c => { c.moveTo(18, -4); c.quadraticCurveTo(46, -38, 76, -4); }, 11); p.line(c => { c.moveTo(72, -20); c.lineTo(90, -34); c.moveTo(60, -28); c.lineTo(70, -46); }, 7); } else p.eye(44, -20, 26, Math.cos(-a), Math.sin(-a));
        p.fill(c => { c.moveTo(-42, 34); c.quadraticCurveTo(0, 108, 46, 30); c.quadraticCurveTo(0, 48, -42, 34); }, '#7c1f3c'); p.fill(c => c.ellipse(8, 66, 17, 12, 0.2, 0, TAU), '#ff6f91');
        p.line(c => { c.moveTo(-58, 18); c.quadraticCurveTo(-48, 42, -2, 28); c.quadraticCurveTo(48, 42, 60, 14); }, 12); for (let i = 0; i < 7; i++) p.fill(c => c.arc(-36 + i * 12, 84 + Math.sin(i * 2) * 6 - Math.abs(i - 3) * 5, 4.5, 0, TAU), INK);
      });
    }));
  },
  /** 独眼侦探镜：眼珠乱瞟，锁定，激光轰掉错误答案 */
  mirror(p, { t, q, k, after, hitT, s }) {
    const lock = seg(t, hitT * 0.55, hitT * 0.7), dx = lock ? 1 : [-1, 0.9, -0.5, 1, -0.9][Math.floor(q * 9) % 5], c = p.c, fire = after > -0.16 && after < 0.12;
    if (after < 0.02) { const a = outBack(seg(t, 0.22, 0.4)); if (a > 0) p.sticker(() => p.at(505, 10 + Math.sin(t * 50) * 5 * lock, 0.12, a, a, () => { p.shape(g => g.roundRect(-85, -110, 170, 220, 22), '#fff', 11); p.eye(-32, -30, 24, -0.8, 0.2); p.eye(32, -30, 24, -0.8, 0.2); p.line(g => { g.moveTo(-34, 46); for (let i = 1; i < 6; i++) g.lineTo(-34 + i * 14, 46 + (i % 2 ? -12 : 6)); }, 9); p.fill(g => { g.moveTo(66, -70); g.quadraticCurveTo(82, -40, 66, -34); g.quadraticCurveTo(50, -40, 66, -70); }, '#58b7ff'); })); }
    if (fire) for (const [w, col] of [[92, '#ff3d7f'], [54, '#ffd9f0'], [22, '#fff']]) { c.beginPath(); c.moveTo(30, -36); c.lineTo(500, 10); c.lineWidth = w * (0.8 + 0.2 * Math.sin(t * 90)); c.strokeStyle = col; c.stroke(); }
    if (after >= 0.02) { const g = after; if (g < 0.75) for (let i = 0; i < 9; i++) { const a = rnd(i) * TAU, v = 260 + rnd(i + 20) * 420; p.sticker(() => p.at(505 + Math.cos(a) * v * g, 10 + Math.sin(a) * v * g + 900 * g * g, g * 9 * (rnd(i + 5) - 0.5), 1, 1, () => p.poly([[-26, -20], [30, -8], [4, 30]], '#fff', 7))); } }
    p.sticker(() => p.at(fire ? -16 : 0, Math.sin(q * 12) * 5, lock ? 0.05 : Math.sin(q * 10) * 0.09, 0.95, 0.95, () => {
      p.limb([-26, 200, -44, 222, -52, 246], 20, '#cfa4ff'); p.limb([26, 200, 44, 222, 52, 246], 20, '#cfa4ff'); p.ball(-62, 250, 30, INK, 6, 15); p.ball(62, 250, 30, INK, 6, 15);
      p.limb([0, 110, 0, 160, 0, 200], 44, '#cfa4ff'); p.limb([-10, 160, -110, 200, -96, 110], 20, '#cfa4ff'); p.ball(-96, 104, 21, '#fff', 8); if (lock) { p.limb([10, 150, 90, 190, 168, 120], 20, '#cfa4ff'); p.limb([176, 114, 200, 104, 224, 98], 12, '#fff'); p.ball(172, 116, 22, '#fff', 8); } else { p.limb([10, 160, 110, 190, 90, 96], 20, '#cfa4ff'); p.ball(88, 92, 21, '#fff', 8); }
      p.ball(0, -30, 158, '#b77cff', 12); p.ball(0, -30, 122, '#d4f4ff', 10); p.fill(g => g.ellipse(-62, -86, 34, 14, -0.8, 0, TAU), '#fff');
      p.ball(0, -30, 84, '#fff', 9); const X = dx * 30; p.fill(g => g.arc(X, -30, 48, 0, TAU), fire ? '#ff3d7f' : '#2bb673'); p.fill(g => g.arc(X, -30, lock ? 17 : 27, 0, TAU), INK); p.fill(g => g.arc(X - 12, -46, 10, 0, TAU), '#fff');
      if (p.pass) { c.save(); c.beginPath(); c.arc(0, -30, 88, 0, TAU); c.clip(); p.shape(g => g.rect(-120, -150, 240, lerp(66, 90, lock)), '#cfa4ff', 9); c.restore(); }
      p.shape(g => { g.moveTo(0, 72); g.bezierCurveTo(-30, 44, -80, 58, -112, 30); g.bezierCurveTo(-104, 96, -40, 112, 0, 86); g.bezierCurveTo(40, 112, 104, 96, 112, 30); g.bezierCurveTo(80, 58, 30, 44, 0, 72); }, '#5a3420', 7);
      p.shape(g => { g.moveTo(-190, -148); g.quadraticCurveTo(-120, -176, -108, -170); g.bezierCurveTo(-96, -270, 96, -270, 108, -170); g.quadraticCurveTo(120, -176, 190, -148); g.quadraticCurveTo(0, -104, -190, -148); }, '#a9743f', 11); p.line(g => { g.moveTo(-106, -170); g.quadraticCurveTo(0, -140, 106, -170); g.moveTo(0, -244); g.lineTo(0, -156); }, 7); p.ball(0, -248, 13, '#ff4d4f', 7);
    }));
    if (after > 0) { const a = 1 + 1.6 * (1 - outC(clamp(after / 0.12))), e = 1 - seg(k, 0.66, 0.72); if (e > 0) p.sticker(() => p.at(505, 10, 0.1 * s, a * e, a * e, () => { for (const m of [-1, 1]) p.limb([-62 * m, -62, 0, 0, 62 * m, 62], 26, '#ff3040'); })); }
  },
  /** 健身狂电池：一格格充电，爆肌肉，光圈砸头上 */
  battery(p, { t, q, after, hitT, n }) {
    const lv = Math.min(4, Math.floor(t / hitT * 5)), on = after > 0, f = on ? 1 + 0.12 * Math.abs(Math.sin(q * 11)) : 1, tr = on ? 0 : Math.sin(t * 70) * 7 * seg(t, 0.25, hitT), arm = '#ffd0a6';
    if (on) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, v = 235 + 40 * Math.sin(q * 30 + i); if ((Math.floor(q * 16) + i) % 3) p.sticker(() => p.at(Math.cos(a) * v, Math.sin(a) * v * 0.9 - 10, a * 0.4, 0.8, 0.8, () => p.poly(BOLT, '#fff04a', 9))); }
    p.sticker(() => p.at(tr, 20, on ? Math.sin(q * 11) * 0.07 : 0, on ? 1.04 : 0.95, on ? 1.04 : 0.95, () => {
      p.limb([-40, 150, -60, 190, -54, 222], 34, arm); p.limb([40, 150, 60, 190, 54, 222], 34, arm); p.ball(-66, 232, 40, '#ff4d4f', 9, 19); p.ball(66, 232, 40, '#ff4d4f', 9, 19);
      for (const m of [-1, 1]) { if (on) { p.limb([90 * m, 10, 150 * m, 46, 186 * m, 4], 40, arm); p.ball(150 * m, -4, 42 * f, arm, 9); p.limb([190 * m, 0, 206 * m, -50, 158 * m, -92], 32, arm); p.ball(152 * m, -104, 31, arm, 9); p.line(c => c.arc(150 * m, -2, 24 * f, -2.4, -0.8), 6); } else { p.limb([90 * m, 10, 150 * m, 60, 128 * m, 116], 32, arm); p.ball(124 * m, 122, 28, arm, 9); } }
      p.shape(c => c.roundRect(-46, -192, 92, 46, 12), '#d9deea', 10); p.shape(c => c.roundRect(-104, -160, 208, 320, 34), '#2a2f55', 12); p.fill(c => c.roundRect(-88, -144, 176, 288, 22), '#46508a');
      for (let i = 0; i < lv; i++) p.fill(c => c.roundRect(-80, 82 - i * 72, 160, 60, 10), ['#ff4d4f', '#ffa62b', '#ffe03a', '#7dff5a'][lv - 1]);
      p.shape(c => c.rect(-112, -128, 224, 34), '#ff4d4f', 9); p.poly([[108, -118], [158, -140 + Math.sin(q * 20) * 10], [150, -92 + Math.sin(q * 23) * 10]], '#ff4d4f', 8);
      if (on) { p.shape(c => { c.moveTo(-96, -72); c.lineTo(96, -72); c.lineTo(86, -20); c.quadraticCurveTo(50, 0, 14, -24); c.lineTo(8, -50); c.lineTo(-8, -50); c.lineTo(-14, -24); c.quadraticCurveTo(-50, 0, -86, -20); c.closePath(); }, INK, 8); p.line(c => { c.moveTo(-74, -58); c.lineTo(-52, -28); c.moveTo(28, -58); c.lineTo(50, -28); }, 9, '#fff'); } else { p.eye(-42, -46, 34, 0.1, 0.9, 0.3); p.eye(42, -46, 34, -0.1, 0.9, 0.3); }
      p.shape(c => (on ? c.roundRect(-52, 18, 104, 46, 18) : c.ellipse(0, 40, 22, 16 + Math.sin(t * 40) * 6, 0, 0, TAU)), on ? '#fff' : '#7c1f3c', 9); if (on) { p.line(c => { for (let i = -1; i < 2; i++) { c.moveTo(i * 26, 20); c.lineTo(i * 26, 62); } c.moveTo(-50, 41); c.lineTo(50, 41); }, 5); p.fill(c => c.rect(3, 22, 20, 17), '#ffc53d'); }
      for (let i = 0; on && i < Math.min(3, n); i++) { const a = after - 0.14 - i * 0.12; if (a <= 0) continue; const y = -226 - i * 34 - 90 * (1 - outBounce(clamp(a / 0.35))), hw = 84 * outBack(clamp(a / 0.12)); p.limb([-hw, y, 0, y + 50, hw, y], 14, '#ffd23a'); p.limb([-hw, y, 0, y - 46, hw, y], 14, '#ffd23a'); }
    }));
  },
  /** 索吻炸弹心：越憋越大，炸成满屏爱心，幽灵长翅膀飞出来，留一颗熏黑的小心 */
  heart(p, { t, q, after, hitT }) {
    const c = p.c;
    if (after < 0) {
      const g = inQ(seg(t, 0.3, hitT)), S = 0.8 + g * 0.5 + 0.05 * Math.sin(t * 40) * g, j = g * 12; p.sticker(() => p.at(Math.sin(t * 77) * j, Math.cos(t * 63) * j, Math.sin(q * 9) * 0.1, S, S, () => {
        p.limb([-50, 120, -70, 170, -60, 200], 22, '#ff8fbc'); p.limb([50, 120, 70, 170, 60, 200], 22, '#ff8fbc'); p.ball(-70, 208, 32, '#fff', 9, 16); p.ball(70, 208, 32, '#fff', 9, 16); p.limb([0, -90, 10, -170, 70, -186 + g * 50], 14, '#d9b38c'); p.limb([-140, 0, -210, -20, -200, -90], 22, '#ff8fbc'); p.limb([140, 0, 210, -20, 200, -90], 22, '#ff8fbc'); p.ball(-200, -96, 24, '#fff', 8); p.ball(200, -96, 24, '#fff', 8);
        p.shape(heart(160), g > 0.6 && Math.floor(t * 22) % 2 ? '#ffd23a' : '#ff3d6e', 13); p.fill(x => x.ellipse(-92, -78, 34, 18, -0.7, 0, TAU), '#ff9cb8');
        p.eye(-46, -38, 40, 0.8, 0.3, 0.36); p.eye(46, -38, 40, -0.8, 0.3, 0.36); p.line(x => { x.moveTo(-92, -88); x.lineTo(-24, -76); x.moveTo(92, -88); x.lineTo(24, -76); }, 11); const m = 1 + 0.25 * Math.sin(q * 26);
        p.at(0, 44, 0, m, m, () => { p.shape(x => { x.moveTo(-50, 0); x.quadraticCurveTo(-24, -34, 0, -14); x.quadraticCurveTo(24, -34, 50, 0); x.quadraticCurveTo(0, 54, -50, 0); }, '#c4123f', 8); p.fill(x => x.ellipse(0, 4, 15, 9, 0, 0, TAU), '#4d0a1f'); });
      })); const fx = 60 * S, fy = (-190 + g * 50) * S; p.at(fx, fy, t * 14, 1, 1, () => p.poly(star(6, 62, 30), '#ffd23a', 9)); return;
    }
    const a = after, b = 1 - seg(a, 0.16, 0.42); if (b > 0) for (const [r, col, w] of [[330, '#fff', 0], [285, '#ffe03a', 12], [190, '#ff5c9e', 0], [100, '#fff', 0]]) { const z = outBack(clamp(a / 0.14)) * b; p.at(0, 0, a * 2, z, z, () => p.poly(star(13, r, r * 0.68), col, w)); }
    for (let i = 0; i < 22; i++) { const an = rnd(i) * TAU, v = 420 + rnd(i + 40) * 620, e = 1 - Math.exp(-a * 3.2), z = (0.5 + rnd(i + 9)) * (1 - seg(a, 0.75, 1.25)); if (z > 0) p.at(Math.cos(an) * v * e, Math.sin(an) * v * 0.6 * e + 160 * a * a, (rnd(i + 3) - 0.5) * 6 * a, z, z, () => p.shape(heart(34), ['#ff3d6e', '#fff', '#ffe03a'][i % 3], 7)); }
    for (let i = 0; i < 3; i++) { const u = a - 0.15 - i * 0.1; if (u <= 0) continue; const z = outBack(clamp(u / 0.25)) * 0.82, x = (i - 1) * 172, y = 110 - 250 * outC(clamp(u / 0.8)) + (i === 1 ? -80 : 0) + Math.sin(q * 12 + i * 2) * 14, fl = Math.sin(q * 34 + i) * 0.5; p.sticker(() => p.at(x, y, Math.sin(q * 8 + i) * 0.16, z, z, () => {
      for (const m of [-1, 1]) p.at(58 * m, 0, -m * (0.4 + fl), m, 1, () => p.shape(g => { g.moveTo(0, 20); g.quadraticCurveTo(30, -70, 118, -58); g.quadraticCurveTo(104, -26, 78, -18); g.quadraticCurveTo(84, 6, 52, 8); g.quadraticCurveTo(40, 30, 0, 20); }, '#fff', 8));
      p.shape(g => { g.moveTo(-66, 84); g.lineTo(-66, -20); g.bezierCurveTo(-66, -112, 66, -112, 66, -20); g.lineTo(66, 84); g.quadraticCurveTo(44, 52, 22, 82); g.quadraticCurveTo(0, 52, -22, 82); g.quadraticCurveTo(-44, 52, -66, 84); }, '#c9f3ff', 10);
      if (i === 1) { p.eye(-24, -22, 24, 0.7, 0); p.eye(24, -22, 18, -0.7, 0); } else { p.fill(heart(18, -24, -20), '#ff3d6e'); p.fill(heart(18, 24, -20), '#ff3d6e'); } p.fill(g => { g.moveTo(-22, 14); g.quadraticCurveTo(0, 62, 22, 14); g.closePath(); }, '#7c1f3c'); p.fill(g => g.ellipse(4, 32, 9, 9, 0, 0, TAU), '#ff6f91');
    })); }
    const u = seg(a, 0.42, 0.6); if (u > 0) p.sticker(() => p.at(0, 190, Math.sin(q * 7) * 0.08, 0.42 * outBack(u), 0.42 * outBack(u), () => { p.shape(heart(150), '#4a4058', 20); const bl = Math.floor(q * 5) % 3; for (const m of [-1, 1]) { p.ball(48 * m, -30, 42, '#fff', 12, bl ? 42 : 6); if (bl) p.fill(g => g.arc(48 * m, -30, 12, 0, TAU), INK); } p.line(g => { g.moveTo(-34, 56); g.lineTo(34, 56); }, 14); })); void c;
  },
  /** 空投箱：打伞摔进来，箱盖弹飞，戴墨镜的金猫老大登场，连盖五个勾 */
  airdrop(p, { t, q, after, hitT }) {
    const c = p.c, land = hitT * 0.55, d = seg(t, 0.05, land), sw = (1 - d) * Math.sin(t * 9) * 0.35, fall = (1 - inQ(d)) * -260, sq = t > land ? Math.exp(-(t - land) * 9) * Math.cos((t - land) * 34) * 0.3 : 0, on = after > 0, GOLD = '#ffc53d';
    if (on) { c.save(); c.rotate(q * 0.9); for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); const a = i / 12 * TAU; c.lineTo(Math.cos(a) * 470, Math.sin(a) * 470); c.lineTo(Math.cos(a + 0.26) * 470, Math.sin(a + 0.26) * 470); c.closePath(); c.fillStyle = i % 2 ? '#fff6' : '#ffe03acc'; c.fill(); } c.restore(); }
    if (on) { const r = outBack(clamp(after / 0.22)), dance = Math.sin(q * 13); p.sticker(() => p.at(dance * 14, 150 - r * 160, dance * 0.09, 1.02, r, () => {
      p.shape(g => { g.moveTo(-100, 190); g.quadraticCurveTo(-130, 60, -70, 40); g.lineTo(70, 40); g.quadraticCurveTo(130, 60, 100, 190); g.closePath(); }, GOLD, 12); p.shape(g => g.ellipse(0, 130, 58, 62, 0, 0, TAU), '#fff0c2', 0);
      p.limb([-92, 80, -170, 90, -176, 10 + dance * 26], 34, GOLD); p.ball(-176, 0 + dance * 26, 30, '#fff', 9); p.limb([92, 80, 180, 80, 196, -40 - dance * 18], 34, GOLD); p.ball(196, -52 - dance * 18, 30, '#fff', 9); p.limb([202, -66 - dance * 18, 210, -90 - dance * 18, 216, -112 - dance * 18], 14, '#fff');
      p.poly([[-124, -70], [-128, -196], [-44, -140]], GOLD, 12); p.poly([[124, -70], [128, -196], [44, -140]], GOLD, 12); p.fill(g => { g.moveTo(-108, -110); g.lineTo(-112, -164); g.lineTo(-70, -136); g.moveTo(108, -110); g.lineTo(112, -164); g.lineTo(70, -136); }, '#ff8fbc');
      p.shape(g => g.ellipse(0, -52, 146, 112, 0, 0, TAU), GOLD, 12); p.fill(g => g.ellipse(-70, -118, 34, 14, -0.5, 0, TAU), '#fff2b8');
      // 像素墨镜从天而降
      const gy = -70 - 220 * (1 - outBounce(seg(after, 0.2, 0.55))); if (after < 0.36) { p.eye(-50, -64, 36, 0.3, -0.6); p.eye(50, -64, 36, -0.3, -0.6); } p.at(0, gy, 0, 1, 1, () => { p.shape(g => { g.rect(-136, -26, 272, 18); g.rect(-116, -8, 98, 40); g.rect(18, -8, 98, 40); }, INK, 4); for (const x of [-100, 34]) for (let i = 0; i < 3; i++) p.fill(g => g.rect(x + i * 13, -4 + i * 11, 13, 11), '#fff'); });
      p.fill(g => { g.moveTo(-13, -26); g.lineTo(13, -26); g.lineTo(0, -10); }, '#ff5c7f'); p.line(g => { g.moveTo(-46, 2); g.quadraticCurveTo(-24, 24, 0, -6); g.quadraticCurveTo(26, 26, 58, -6); }, 9); for (const m of [-1, 1]) p.line(g => { g.moveTo(86 * m, -20); g.lineTo(168 * m, -34); g.moveTo(88 * m, -2); g.lineTo(166 * m, 4); }, 7);
      p.line(g => { g.moveTo(-66, 48); g.quadraticCurveTo(0, 124, 66, 48); }, 24); p.line(g => { g.moveTo(-66, 48); g.quadraticCurveTo(0, 124, 66, 48); }, 13, '#fff04a'); p.at(0, 104, 0, 1, 1, () => { p.poly(star(5, 34, 16), '#fff04a', 8); });
    })); }
    p.sticker(() => p.at(0, 130 + fall, sw, 1 + sq * 0.8, 1 - sq, () => {
      if (d < 1) { p.line(g => { for (const x of [-190, -64, 64, 190]) { g.moveTo(x * 0.6, -100); g.lineTo(x, -270); } }, 7); p.shape(g => { g.moveTo(-210, -262); g.bezierCurveTo(-200, -470, 200, -470, 210, -262); for (let i = 0; i < 4; i++) g.quadraticCurveTo(157 - i * 105, -304, 105 - i * 105, -262); }, '#ff4d4f', 12); p.fill(g => { g.moveTo(-60, -280); g.quadraticCurveTo(-60, -400, 0, -412); g.quadraticCurveTo(60, -400, 60, -280); g.quadraticCurveTo(0, -300, -60, -280); }, '#fff'); }
      const sh = !on && t > land ? Math.sin(t * 60) * 0.03 : 0; p.at(0, 0, sh, 1, 1, () => {
        p.shape(g => g.roundRect(-150, -96, 300, 210, 14), '#c98a4b', 13); p.line(g => { g.moveTo(-144, -30); g.lineTo(144, -30); g.moveTo(-144, 48); g.lineTo(144, 48); }, 6, '#8c5a2c'); p.eye(-52, 0, 42, on ? 0 : Math.sin(q * 15), on ? -1 : 0.2, 0.36); p.eye(52, 0, 32, on ? 0 : -Math.sin(q * 12), on ? -1 : 0.2, 0.36); p.shape(g => g.ellipse(0, 72, on ? 34 : 20, on ? 24 : 9, 0, 0, TAU), '#7c1f3c', 8);
        if (!on) p.shape(g => g.roundRect(-168, -126, 336, 48, 12), '#e0a463', 12);
      });
    }));
    if (on && after < 0.8) p.sticker(() => p.at(-260 * after - 40, 20 - 900 * after + 900 * after * after, -after * 9, 1, 1, () => p.shape(g => g.roundRect(-168, -24, 336, 48, 12), '#e0a463', 12)));
  },
};

export class Cutin {
  constructor(G, root) {
    this.G = G; this.cv = document.createElement('canvas'); this.cv.className = 'cutin'; this.cv.hidden = true; root.insertBefore(this.cv, root.querySelector('.big')); this.out = this.cv.getContext('2d'); this.src = document.createElement('canvas'); this.src.width = PW * SS; this.src.height = PH * SS; this.c = this.src.getContext('2d', { willReadFrequently: true }); this.low = document.createElement('canvas'); this.low.width = PW; this.low.height = PH; this.lc = this.low.getContext('2d'); this.im = this.lc.createImageData(PW, PH); this.px32 = new Uint32Array(this.im.data.buffer); this.b = new Uint8Array(PW * PH); this.pen = new Pen(this.c); this.q = []; this.cur = null; this.t = 0; this.no = 0;
  }
  /** 收到礼物。n 为连击总数，gain 为这次新增。同一人连送同一种礼物只累加数字，不重复排队 */
  push(uid, name, id, n, mega = false, gain = n) {
    const key = uid + id, now = this.t, a = this.cur; if (a && a.key === key && a.t < a.dur * 0.6 && (!mega || a.mega)) { a.n = n; a.gain += gain; a.bump = now; return; }
    const w = this.q.find(x => x.key === key); if (w) { w.n = n; w.gain += gain; w.mega ||= mega; return; } this.q.push({ key, id, name, n, gain, mega, at: now, rank: RANK.indexOf(id) });
  }
  update(dt) {
    this.t += dt; const a = this.cur; if (a) { const h = a.t < a.hitT; a.y = damp(a.y, this.zone(), 14, dt); a.t += dt * a.rate; if (h && a.t >= a.hitT) this.G.audio.play(a.cfg.sfx, 1); if (a.t >= a.dur) this.cur = null; }
    if (this.cur || !this.q.length) return;
    // 便宜礼物排太久就不播了（3D 效果和横幅已经给过反馈），贵的一定会播，先播贵的
    this.q = this.q.filter(x => this.t - x.at < (x.mega ? 15 : [5, 12, 1e9, 1e9, 1e9][x.rank])); if (!this.q.length) return; this.q.sort((x, y) => y.rank - x.rank || x.at - y.at);
    const x = this.q.shift(), cfg = x.mega ? { ...CUTS[x.id], ...MEGA } : CUTS[x.id], dur = cfg.dur, rate = Math.min(1 + this.q.length * 0.15, 1.6, Math.max(1, dur)); this.no++; this.cur = { ...x, cfg, dur, rate, hitT: dur * cfg.hit, t: 0, s: this.no % 2 ? 1 : -1, y: this.zone(), bump: -9 };
  }
  /** 演题时待在下方平台区，抢台和处刑时待在幕布前，两头都不挡关键信息 */
  zone() { return ['choose', 'judge', 'reset', 'special'].includes(this.G.dir.phase) ? 0.322 : 0.63; }
  draw() {
    const a = this.cur; if (this.cv.hidden !== !a) this.cv.hidden = !a; if (!a) { this.last = ''; return; }
    const V = this.G.view, u = V.w / PW, k = Math.max(2, Math.min(8, Math.ceil(u * Math.min(devicePixelRatio || 1, 2)))); this.cv.style.transform = `translateY(${(Math.round((a.y * V.h / u) - PH / 2) * u).toFixed(1)}px)`;
    // 只在换帧时重画
    const f = Math.floor(a.t * FPS), key = [a.key, this.no, f, a.n, k].join(); if (key === this.last) return; this.last = key; this.frame({ ...a, t: f / FPS + 0.004 }, k);
  }
  /** 画一帧：骨架 → 像素 → 点阵字 → 放大 → 名字 */
  frame(a, k) {
    const c = this.c, o = this.out; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, PW * SS, PH * SS); c.setTransform(SS / PX, 0, 0, SS / PX, PW * SS / 2, PH * SS / 2); c.lineJoin = c.lineCap = 'round'; const plate = this.paint(c, a); this.pixelate(a); this.words(a); if (plate) this.plate(plate);
    for (let i = 0; i < this.b.length; i++) this.px32[i] = RGBA[this.b[i]]; this.lc.putImageData(this.im, 0, 0);
    if (this.cv.width !== PW * k) { this.cv.width = PW * k; this.cv.height = PH * k; } else o.clearRect(0, 0, PW * k, PH * k); o.imageSmoothingEnabled = false; o.drawImage(this.low, 0, 0, PW * k, PH * k); if (plate) this.name(o, plate, k);
  }
  pixelate(a) {
    const d = this.c.getImageData(0, 0, PW * SS, PH * SS).data, b = this.b, bg = idx(a.cfg.bg), dot = idx(a.cfg.dot), ink = 1, sc = Math.floor(a.t * 12);
    for (let y = 0, n = 0; y < PH; y++) for (let x = 0; x < PW; x++, n++) { const i = ((y * SS + 1) * PW * SS + x * SS + 1) * 4, th = BAYER[(y & 3) * 4 + (x & 3)]; if (d[i + 3] / 255 <= th) { b[n] = 0; continue; } let v = LUT[(d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3]; if (v === bg) { const g = 0.95 - (a.s > 0 ? x : PW - x) / PW * 1.15; if (g > BAYER[(y & 3) * 4 + ((x + sc * a.s) & 3)]) v = dot; } b[n] = v; }
    // 自动暗部：紧贴下边和右边描边的一两格换成暗色
    for (let y = 0, n = 0; y < PH - 2; y++) for (let x = 0; x < PW - 1; x++, n = y * PW + x) { const q = SHADE[b[n]]; if (q && (b[n + PW] === ink || b[n + PW * 2] === ink || b[n + 1] === ink)) b[n] = q; }
  }
  rect(x, y, w, h, v) { const x1 = Math.min(PW, x + w), y1 = Math.min(PH, y + h); for (let j = Math.max(0, y); j < y1; j++) for (let i = Math.max(0, x); i < x1; i++) this.b[j * PW + i] = v; }
  width(str) { return [...str].reduce((n, ch) => n + (GLYPH[ch] || GLYPH[' '])[0], 0); }
  /** 点阵字：居中于 (cx,cy)，逐字按坡度上下错位；下半截换色，粗描边带底厚 */
  glyphs(str, cx, cy, z, top, low, slope) {
    const B = z === 1 ? 1 : 0, w = [...str].reduce((n, ch) => n + (GLYPH[ch] || GLYPH[' '])[0] * z + B, 0), L = []; let x = Math.round(cx - w / 2); for (const ch of str) { const g = GLYPH[ch] || GLYPH[' '], y = Math.round(cy - ROWS * z / 2 + slope * (x + g[0] * z / 2 - cx)); for (let r = 0; r < ROWS; r++) for (let i = 0; i < g[0]; i++) if (g[r + 1] >> (g[0] - 1 - i) & 1) L.push([x + i * z, y + r * z, r]); x += g[0] * z + B; }
    const o = 1; for (const [X, Y] of L) this.rect(X - o, Y - o, z + B + o * 2, z + o * 2 + o, 1); for (const [X, Y, r] of L) this.rect(X, Y, z + B, z, r > ROWS * 0.55 ? low : top);
  }
  words(a) {
    const { cfg, s, t, dur } = a, lang = this.G.hud.lang || 'both', many = a.id === 'battery' && a.gain > 1, en = many ? `+${Math.min(a.gain, 99)} LIVES!` : cfg.en, zh = many ? `+${Math.min(a.gain, 99)}命!` : cfg.zh, out = inQ(seg(t, dur - 0.2, dur)), after = t - a.hitT - (a.id === 'mirror' ? 0.2 : 0); if (after < 0) return;
    const X = PW / 2 + s * (238 + out * 1300) / PX, Y = PH / 2 - 238 / PX * SL, z0 = lang === 'en' && en.split(' ').some(l => this.width(l) > 35) ? 1 : 2, z = z0 + (after < 0.09 ? 1 : 0), slope = -SL * s, hop = after > 0.1 && Math.floor(t * 6) % 2, tint = idx(cfg.bar === '#2a2140' || cfg.bar === '#ffffff' ? '#ffe03a' : cfg.bar), white = idx('#ffffff'), soft = idx(cfg.bar === '#ffffff' ? '#ffd9e6' : '#ffd23a');
    if (lang === 'en') { const L = en.split(' '); L.forEach((l, i) => this.glyphs(l, X, Y + (i - (L.length - 1) / 2) * 20 + (L.length - 1) * 4 - hop, z, i ? tint : white, i ? tint : soft, slope)); return; }
    this.glyphs(zh, X, Y - (lang === 'both' ? 4 : 0) - hop, z, white, soft, slope); if (lang === 'both' && after > 0.1) this.glyphs(en, X, Y + 11, 1, tint, tint, slope);
  }
  plate({ x, y, w }) { const v = idx('#ffffff'); this.rect(x - 1, y - 1, w + 2, 13, 1); this.rect(x, y, w, 11, v); this.rect(x + 1, y + 1, w - 2, 9, 1); }
  /** 送礼人名字要认得清，用全分辨率画 */
  name(o, { x, y, w, nm, num, f, bump }, k) { const u = k / PX; o.textBaseline = 'middle'; o.textAlign = 'left'; o.fillStyle = '#fff'; o.font = `700 ${f * u}px ${FONT}`; o.fillText(nm, (x + 4) * k, (y + 5.8) * k); if (num) { o.textAlign = 'right'; o.fillStyle = '#ffcf3a'; o.font = `400 ${(bump ? 48 : 36) * u}px "Press Start 2P"`; o.fillText(num, (x + w - 3) * k, (y + 6) * k); } }
  paint(c, a) {
    const { cfg, t, dur, hitT, s, id } = a, k = t / dur, after = t - hitT, out = inQ(seg(t, dur - 0.2, dur)), L = 1500, big = a.rank >= 2, sh = after > 0 ? Math.exp(-after * 9) * (big ? 24 : 14) : 0, lift = x => -SL * x;
    c.save(); c.translate(Math.sin(t * 91) * sh, Math.cos(t * 83) * sh); c.save(); c.transform(1, -SL * s, 0, 1, 0, 0);
    // 斜切色带：从角色一侧刷进来，朝另一侧抽走
    const band = (y, h, d, col, edge) => { const i = outC(seg(t, d, d + 0.16)), x0 = -L / 2 + out * L, x1 = -L / 2 + i * L; if (x1 <= x0) return false; const f = x => x * s; c.beginPath(); c.moveTo(f(x0), y - h / 2); c.lineTo(f(x1 + 40), y - h / 2); c.lineTo(f(x1 - 40), y + h / 2); c.lineTo(f(x0 - 80), y + h / 2); c.closePath(); if (edge) { c.lineWidth = 36; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); } c.fillStyle = col; c.fill(); return true; };
    const h = cfg.h; band(-h / 2 - 26, 40, 0.05, cfg.bar); band(h / 2 + 26, 40, 0.08, INK);
    if (band(0, h, 0, after >= 0 && after < 0.05 ? '#fff' : cfg.bg, true)) { c.save(); c.clip(); for (let i = 0; i < 11; i++) { const w = 160 + rnd(i) * 340, x = ((rnd(i + 30) * 1700 + t * (1900 + rnd(i + 7) * 1500)) % 1700) - 900, y = Math.round((-h / 2 + rnd(i + 60) * h) / PX) * PX, g = i % 4 ? PX : PX * 2; c.fillStyle = i % 3 ? cfg.dot : cfg.bar; c.fillRect(s > 0 ? x : -x - w, y, w, g); } c.restore(); }
    c.restore();
    // 角色：弹性滑入，结尾加速冲出
    const e = outBack(seg(t, 0.06, 0.34)), cx = lerp(-900, big ? -300 : -278, e) + out * 1500; c.save(); c.translate(s * cx, (big ? -14 : -4) + lift(cx)); c.scale(s, 1); const Z = [0.9, 0.92, 1, 1, 1][a.rank]; c.scale(Z, Z); ACT[id](this.pen, { t, k, q: t, after, hitT, dur, n: a.gain, mega: a.mega, s }); c.restore();
    if (id === 'airdrop') this.ticks(c, a, out, after); c.restore();
    // 送礼人名牌
    const i = outBack(seg(t, 0.16, 0.36)); if (i <= 0) return null; const o = this.out, num = a.n > 1 ? '×' + Math.min(a.n, 999) : ''; let f = 50; o.font = `700 50px ${FONT}`; let w1 = o.measureText(a.name).width; if (w1 > 380) { f = 50 * 380 / w1; w1 = 380; } const w = Math.ceil((w1 + (num ? num.length * 36 + 22 : 0)) / PX) + 7, X = 238 + out * 1300 + (1 - i) * 700;
    return { x: Math.round(PW / 2 + s * X / PX - w / 2), y: Math.round(PH / 2 + (-h / 2 - 34 + lift(238)) / PX) - 6, w, nm: a.name, num, f, bump: this.t - a.bump < 0.12 };
  }
  ticks(c, a, out, after) { const p = this.pen; for (let i = 0; i < 5; i++) { const u = after - 0.5 - i * 0.12; if (u < 0) continue; const z = 1 + 1.4 * (1 - outC(clamp(u / 0.12))), x = a.s * (212 + out * 1100) + (i - 2) * 100, y = a.cfg.h / 2 + 26 - SL * a.s * x; p.at(x, y, 0, z, z, () => { p.ball(0, 0, 40, '#2bb653', 9); p.line(tick(0, 2, 20), 13, '#fff'); }); } }
}
