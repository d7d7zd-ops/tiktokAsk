import { avatar } from './avatar.js';
import { TINT } from '../vox/palette.js';
import { GLYPH, ROWS } from './pixfont.js';
import { clamp, lerp, seg, outBack, outC, inQ, outBounce, damp, TAU } from '../core/ease.js';

/** 礼物出场动画：像素风斜切特写。每种礼物一个搞怪角色。
 *  动作用矢量路径描述（1078 宽坐标，原点在画布中心），再逐点采样到 154×144 的像素画布：
 *  固定色板、无抗锯齿、4×4 抖动过渡、自动暗部，文字用点阵字，整体 12 帧/秒跳动。 */
const INK = '#1c1533', W = 1078, H = 1008, PX = 7, PW = W / PX, PH = H / PX, SS = 3, FPS = 12, SL = 1 / 6, FONT = '"Pixelify Sans","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
/** dur 秒数；hit 高潮时刻（占比），大字在这一刻砸下来 */
export const CUTS = {
  mirror: { dur: 1.9, hit: 0.44, h: 264, bg: '#178a4c', dot: '#2fae68', bar: '#ff9b2f', zh: '吞掉!', en: 'GULP!', sfx: 'chomp' },
  battery: { dur: 2.1, hit: 0.42, h: 280, bg: '#6a2fc0', dot: '#8650dd', bar: '#d6ff3d', zh: '+1命!', en: '+1 LIFE!', sfx: 'smash' },
  heart: { dur: 2.6, hit: 0.44, h: 300, bg: '#e8408c', dot: '#ff6aab', bar: '#ffffff', zh: '复活!', en: 'REVIVE!', sfx: 'burp' },
  airdrop: { dur: 3, hit: 0.42, h: 320, bg: '#c41f3e', dot: '#e23c58', bar: '#2a2140', zh: '霸王!', en: 'KING!', sfx: 'jackpot' },
  king: { dur: 2.8, hit: 0.46, h: 300, bg: '#3b2a8c', dot: '#5440b5', bar: '#ffcf3a', zh: '新王!', en: 'NEW KING!', sfx: 'win' },
};
// ———————— 像素化 ————————
/** 亮色 → 暗部色；没有暗部的颜色单列在后面 */
const DARK = { '#ffd0a6': '#e8a077', '#ff3d7f': '#b81f5c', '#ffe28a': '#e0b04a', '#ff9cc6': '#e06a9e', '#ffcf3a': '#e8982a', '#cfa4ff': '#9a6ae0', '#b77cff': '#8448d8', '#a9743f': '#7a4d28', '#ff4d4f': '#b82a3c', '#d9deea': '#98a2c0', '#2a2f55': '#1f2245', '#7dff5a': '#3fbf3f', '#ffe03a': '#f0a020', '#ff8fbc': '#d85c94', '#ff3d6e': '#bd1c4c', '#c4123f': '#8a0c2c', '#c9f3ff': '#86c4e6', '#ffc53d': '#e08a1e', '#c98a4b': '#96602f', '#e0a463': '#b4763c', '#4a4058': '#332a44', '#2bb653': '#1c8440', '#f4f4ff': '#b4bbe0', '#ffb52e': '#e07a1a', '#ff7fc0': '#d2508f', '#b9793f': '#8a5428', '#8f5a30': '#6a3f20', '#ff9b2f': '#d8701a', '#ff7a1f': '#c8560f', '#4a3d86': '#30265e', '#4fc34f': '#2c8a3a', '#ff7a6e': '#d84a4a', '#ffb9d8': '#e088b4', '#ffe9a8': '#dcae5a', '#dfe3fb': '#a3abd6', '#fff04a': '#f0b428' };
const FLAT = [INK, '#ffffff', '#231a45', '#ff3040', '#9aa3cf', '#46508a', '#7c1f3c', '#ff6f91', '#ff8f7a', '#58b7ff', '#2bb673', '#d4f4ff', '#5a3420', '#8c5a2c', '#fff0c2', '#4d0a1f', '#ffd9f0', '#ffd23a', '#d9b38c', '#ffd9e6', ...Object.values(CUTS).flatMap(c => [c.bg, c.dot, c.bar])];
const PAL = [...new Set([...FLAT, ...Object.values(TINT).flat().map(n => '#' + n.toString(16).padStart(6, '0')), ...Object.keys(DARK), ...Object.values(DARK)])], RGB = PAL.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), idx = h => PAL.indexOf(h.length === 4 ? '#' + [...h.slice(1)].map(x => x + x).join('') : h) + 1;
const nearest = (R, G, B) => { let b = 0, m = 1e9; RGB.forEach(([r, g, l], i) => { const d = (r - R) ** 2 * 2 + (g - G) ** 2 * 4 + (l - B) ** 2 * 3; if (d < m) { m = d; b = i; } }); return b + 1; };
/** 5 位色深查表，避免逐像素找最近色 */
const LUT = new Uint8Array(32768), SHADE = new Uint8Array(PAL.length + 1), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
for (let i = 0; i < 32768; i++) LUT[i] = nearest((i >> 10) * 8 + 4, ((i >> 5) & 31) * 8 + 4, (i & 31) * 8 + 4);
for (const [a, b] of Object.entries(DARK)) SHADE[idx(a)] = idx(b);
const RGBA = new Uint32Array([0, ...RGB.map(([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0)]);

const RANK = Object.keys(CUTS), rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** 点阵字画成独立小画布，给横幅和榜单标题用 */
export function pixText(str, z, top, low) {
  const g = [...str].map(ch => GLYPH[ch] || GLYPH[' ']), B = z === 1 ? 1 : 0, w = g.reduce((n, x) => n + x[0] * z + B, 0) + 2, c = document.createElement('canvas'); c.width = w; c.height = ROWS * z + 3; c.className = 'pt z' + z; const o = c.getContext('2d'), each = f => { let x = 1; for (const q of g) { for (let r = 0; r < ROWS; r++) for (let i = 0; i < q[0]; i++) if (q[r + 1] >> (q[0] - 1 - i) & 1) f(x + i * z, 1 + r * z, r); x += q[0] * z + B; } };
  o.fillStyle = INK; each((x, y) => o.fillRect(x - 1, y - 1, z + B + 2, z + 3)); each((x, y, r) => { o.fillStyle = r > ROWS * 0.55 ? low : top; o.fillRect(x, y, z + B, z); }); return c;
}

class Pen {
  constructor(c) { this.c = c; this.pass = 1; }
  sticker(fn) { this.pass = 0; fn(); this.pass = 1; fn(); }
  at(x, y, r, sx, sy, fn) { const c = this.c; c.save(); c.translate(x, y); c.rotate(r); c.scale(sx, sy); fn(); c.restore(); }
  shape(path, fill, lw = 10) { if (lw) lw = Math.max(lw, 10); const c = this.c; c.beginPath(); path(c); if (!this.pass) { c.lineWidth = lw + 26; c.strokeStyle = '#fff'; c.stroke(); return; } c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  /** 只在本体层出现的细节 */
  fill(path, color) { if (!this.pass) return; const c = this.c; c.beginPath(); path(c); c.fillStyle = color; c.fill(); }
  line(path, w, color = INK) { if (!this.pass) return; w = Math.max(w, 8); const c = this.c; c.beginPath(); path(c); c.lineWidth = w; c.strokeStyle = color; c.stroke(); }
  limb(a, w, color) { const c = this.c, d = () => { c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(a[2], a[3], a[4], a[5]); }; for (const [lw, s] of this.pass ? [[w + 18, INK], [w, color]] : [[w + 44, '#fff']]) { d(); c.lineWidth = lw; c.strokeStyle = s; c.stroke(); } }
  ball(x, y, r, fill, lw = 10, ry = r) { this.shape(c => c.ellipse(x, y, r, ry, 0, 0, TAU), fill, lw); }
  eye(x, y, r, dx, dy, pr = 0.42) { this.ball(x, y, r, '#fff', 9); this.fill(c => c.arc(x + dx * r * 0.5, y + dy * r * 0.5, r * pr, 0, TAU), INK); this.fill(c => c.arc(x + dx * r * 0.5 - r * 0.13, y + dy * r * 0.5 - r * 0.15, r * 0.13, 0, TAU), '#fff'); }
  poly(pts, fill, lw = 10) { this.shape(c => { pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); }, fill, lw); }
}
const star = (n, R, r, a = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const q = i % 2 ? r : R, b = a + i / n * Math.PI; return [Math.cos(b) * q, Math.sin(b) * q]; });
const heart = (s, x = 0, y = 0) => c => { c.moveTo(x, y + s * 0.95); c.bezierCurveTo(x - s * 1.5, y - s * 0.05, x - s * 0.95, y - s * 1.15, x, y - s * 0.42); c.bezierCurveTo(x + s * 0.95, y - s * 1.15, x + s * 1.5, y - s * 0.05, x, y + s * 0.95); c.closePath(); };
const tick = (x, y, s) => c => { c.moveTo(x - s, y); c.lineTo(x - s * 0.25, y + s * 0.7); c.lineTo(x + s, y - s * 0.75); };

// ———————— 五个小剧场。t 秒，q 抽帧后的秒，after 高潮后的秒数，no 第几场（换配色和道具）。
// 角色在原点，+x 朝向大字；色带在 x 处的中线高度是 -x/6 ————————
const WHITE = '#f4f4ff', RED = '#ff4d4f', bandY = x => -x * SL;
const ghost = (p, sad) => {
  p.shape(g => { g.moveTo(-66, 84); g.lineTo(-66, -20); g.bezierCurveTo(-66, -112, 66, -112, 66, -20); g.lineTo(66, 84); g.quadraticCurveTo(44, 52, 22, 82); g.quadraticCurveTo(0, 52, -22, 82); g.quadraticCurveTo(-44, 52, -66, 84); }, '#c9f3ff', 11);
  for (const m of [-1, 1]) p.fill(g => g.ellipse(26 * m, -22, 12, 18, 0, 0, TAU), INK); p.line(g => { g.moveTo(-18, sad ? 32 : 18); g.quadraticCurveTo(0, sad ? 8 : 40, 18, sad ? 32 : 18); }, 9);
};
const chick = (p, q, i) => {
  const f = Math.sin(q * 38 + i) * 26; p.limb([-20, 60, -24, 80, -34, 96], 10, '#ff9b2f'); p.limb([20, 60, 24, 80, 34, 96], 10, '#ff9b2f'); for (const m of [-1, 1]) p.shape(g => { g.moveTo(50 * m, -10); g.lineTo(112 * m, -20 - f); g.lineTo(60 * m, 34); g.closePath(); }, '#ffe03a', 11);
  p.ball(0, 0, 72, '#ffe03a', 11); p.eye(-26, -16, 20, 0.3, -0.2); p.eye(26, -16, 20, -0.3, -0.2); p.poly([[-20, 8], [20, 8], [0, 36]], '#ff9b2f', 9); p.poly([[-34, -62], [34, -62], [6 * (i - 1), -138]], ['#ff3d7f', '#58b7ff', '#7dff5a'][i], 10);
};
const halo = (p, y, k) => { const w = 84 * k; p.limb([-w, y, 0, y + 48, w, y], 14, '#ffd23a'); p.limb([-w, y, 0, y - 44, w, y], 14, '#ffd23a'); };

const white = new Map(), tintWhite = a => { let w = white.get(a); if (!w) { w = document.createElement('canvas'); w.width = a.width; w.height = a.height; const g = w.getContext('2d'); g.drawImage(a, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w.width, w.height); if (white.size > 60) white.clear(); white.set(a, w); } return w; };

const ACT = {
  /** 去掉错误答案：大鹅斜眼盯住，脖子暴长一口吞下，卡片在脖子里鼓着包滑进肚子 */
  mirror(p, { t, q, after, hitT }) {
    const go = seg(t, hitT - 0.17, hitT), back = seg(after, 0.12, 0.5), X = go * (1 - back), cx = 520, cy = bandY(cx) + 10, rest = [104 + Math.sin(q * 9) * 8, -150], hx = lerp(rest[0], cx - 70, X), hy = lerp(rest[1], cy, X), A = [40, 70], M = [lerp(190, 230, X), lerp(-20, 40, X)], open = go > 0 && after < 0.02 ? 1 : after > 0.62 && after < 0.8 ? 0.6 : 0, fed = after > 0.5;
    if (after < 0) { const z = outBack(seg(t, 0.2, 0.38)); if (z > 0) p.sticker(() => p.at(cx + 20, cy - 10, 0.1 + Math.sin(t * 60) * 0.05 * seg(t, 0.4, 0.6), z, z, () => { p.shape(g => g.roundRect(-85, -110, 170, 220, 18), '#ffffff', 12); p.eye(-34, -28, 27, -0.9, 0.1); p.eye(34, -28, 27, -0.9, 0.1); p.line(g => { g.moveTo(-36, 52); for (let i = 1; i < 6; i++) g.lineTo(-36 + i * 15, 52 + (i % 2 ? -16 : 6)); }, 9); p.fill(g => g.ellipse(66, -76, 11, 20, 0, 0, TAU), '#58b7ff'); })); }
    p.sticker(() => p.at(0, Math.abs(Math.sin(q * 9)) * -8, 0, 1, 1, () => {
      for (const x of [-50, 30]) { p.limb([x, 170, x, 200, x + 4, 226], 14, '#ff9b2f'); p.poly([[x - 22, 238], [x + 50, 238], [x + 10, 212]], '#ff9b2f', 11); }
      p.poly([[-140, 60], [-236, 0], [-196, 60], [-232, 84], [-130, 120]], WHITE, 13); p.ball(-34, 100, fed ? 146 : 132, WHITE, 13, fed ? 108 : 92);
      p.limb([A[0], A[1], M[0], M[1], hx, hy], 58, WHITE); if (after > 0.05 && back < 1) { const u = 1 - seg(after, 0.05, 0.5), B = i => (1 - u) ** 2 * A[i] + 2 * u * (1 - u) * M[i] + u * u * [hx, hy][i]; p.at(B(0), B(1), after * 6, 1, 1, () => p.shape(g => g.roundRect(-52, -60, 104, 120, 16), WHITE, 12)); p.ball(B(0), B(1), 40, WHITE, 0); }
      p.shape(g => { g.moveTo(-90, 66); g.quadraticCurveTo(-10, 30, 40, 84); g.quadraticCurveTo(-10, 158, -130, 116); g.quadraticCurveTo(-96, 100, -90, 66); }, '#dfe3fb', 11);
      if (fed) p.at(-10, 124, -0.2, 1, 1, () => { p.line(g => g.roundRect(-38, -40, 76, 80, 10), 8, '#9aa3cf'); for (const m of [-1, 1]) p.line(g => { g.moveTo(18 * m - 9, -14); g.lineTo(18 * m + 9, 4); g.moveTo(18 * m + 9, -14); g.lineTo(18 * m - 9, 4); }, 8); });
      p.at(hx, hy, X > 0.1 ? 0.06 : Math.sin(q * 9) * 0.08, 1, 1, () => {
        const j = open * 0.5; p.at(34, 12, j, 1, 1, () => p.poly([[0, -6], [84, 6], [0, 24]], '#ff7a1f', 12)); p.at(34, 0, -j, 1, 1, () => p.poly([[0, -26], [100, 0], [0, 14]], '#ff9b2f', 12)); p.ball(0, -6, 60, WHITE, 13);
        p.poly([[-58, -44], [54, -44], [58, -22], [-60, -22]], RED, 11); p.poly([[-56, -36], [-118, -58 + Math.sin(q * 24) * 12], [-104, -14 + Math.sin(q * 21) * 12]], RED, 11); p.eye(18, 0, 22, fed ? 0 : 0.9, fed ? -0.9 : 0, 0.5); p.line(g => { g.moveTo(-6, -18); g.lineTo(44, -8); }, 11);
      });
    }));
    if (after > 0.62) for (let i = 0; i < 4; i++) { const u = after - 0.62; p.at(hx + 130 + i * 34 + u * 90, hy - 20 - i * 20, 0, 1, 1, () => p.ball(0, 0, 16 + i * 7, '#ffffff', 10)); }
  },
  /** 多一条命：死神全力一刀砍在水豚头上，镰刀断了，水豚连眼皮都没抬 */
  battery(p, { t, q, after, hitT, n, no }) {
    const on = after > 0, swing = inQ(seg(t, hitT - 0.14, hitT)), ang = on ? -0.52 + 0.3 * Math.exp(-after * 7) * Math.sin(after * 50) : lerp(0.75 + Math.sin(q * 20) * 0.06, -0.52, swing), jit = on ? Math.sin(t * 80) * 8 * Math.exp(-after * 2.4) : 0, top = -118;
    p.sticker(() => p.at(196 + jit, -26 + (on ? 0 : -20 * seg(t, 0.25, 0.5) * (1 - swing)), on ? 0.12 : 0.04, 1, 1, () => {
      p.shape(g => { g.moveTo(-104, 236); g.quadraticCurveTo(-116, 40, -96, -40); g.quadraticCurveTo(-80, -176, 40, -206); g.quadraticCurveTo(20, -170, 78, -110); g.quadraticCurveTo(112, 20, 116, 236); for (let i = 0; i < 4; i++) g.lineTo(88 - i * 55, i % 2 ? 236 : 204); g.closePath(); }, '#4a3d86', 14);
      p.shape(g => { g.ellipse(-12, -64, 72, 80, 0, 0, TAU); }, '#231a45', 0); p.shape(g => { g.moveTo(-70, -84); g.bezierCurveTo(-70, -150, 46, -150, 46, -84); g.quadraticCurveTo(46, -44, 22, -36); g.lineTo(22, -18); g.lineTo(-46, -18); g.lineTo(-46, -36); g.quadraticCurveTo(-70, -44, -70, -84); }, WHITE, 11);
      if (on) { p.eye(-40, -78, 28, -0.6, 0.5, 0.26); p.eye(18, -78, 28, -0.6, 0.5, 0.26); p.ball(-12, 12, 24, WHITE, 11, 34); p.fill(g => g.ellipse(-12, 8, 12, 20, 0, 0, TAU), INK); for (let i = 0; i < 2; i++) p.fill(g => g.ellipse(64 + i * 26, -120 + ((q * 160 + i * 40) % 80), 10, 17, 0, 0, TAU), '#58b7ff'); } else { for (const m of [-1, 1]) { p.fill(g => g.ellipse(-12 + 28 * m, -78, 20, 24, 0, 0, TAU), INK); p.fill(g => g.arc(-16 + 28 * m, -74, 8, 0, TAU), '#ff3040'); } p.line(g => { for (let i = -1; i < 2; i++) { g.moveTo(-12 + i * 18, -36); g.lineTo(-12 + i * 18, -20); } }, 8); }
    }));
    const blade = () => p.shape(g => { g.moveTo(14, -20); g.quadraticCurveTo(-70, -78, -170, 34); g.quadraticCurveTo(-76, -14, 14, 22); g.closePath(); }, '#d9deea', 12);
    p.sticker(() => p.at(176 + jit, 40, ang, 1, 1, () => { p.limb([0, 120, 6, 0, 0, on ? -120 : -196], 18, '#8c5a2c'); if (on) p.poly([[-16, -118], [-8, -146], [2, -126], [14, -150], [16, -116]], '#8c5a2c', 9); else p.at(0, -190, 0, 1, 1, blade); p.ball(0, 10, 25, WHITE, 11); }));
    p.sticker(() => p.at(-62, 40, 0, on ? 1 + 0.08 * Math.exp(-after * 12) : 1, 1, () => p.at(0, 0, 0, 1, 1, () => {
      const fur = '#b9793f'; for (const x of [-84, 84]) p.shape(g => g.roundRect(x - 34, 150, 68, 52, 18), '#8f5a30', 12); p.shape(g => g.roundRect(-150, -10, 300, 196, 84), fur, 14); for (const m of [-1, 1]) p.ball(74 * m, -120, 25, '#8f5a30', 12);
      p.shape(g => g.roundRect(-116, -130, 232, 196, 74), fur, 14); p.shape(g => g.roundRect(-74, -34, 148, 88, 40), '#8f5a30', 11); for (const m of [-1, 1]) { p.fill(g => g.ellipse(24 * m, -8, 10, 13, 0, 0, TAU), INK); p.ball(70 * m, -62, 24, '#ffffff', 10); p.fill(g => g.arc(70 * m, -54, 12, 0, TAU), INK); p.shape(g => { g.moveTo(70 * m - 30, -58); g.lineTo(70 * m - 30, -92); g.lineTo(70 * m + 30, -92); g.lineTo(70 * m + 30, -58); g.closePath(); }, fur, 0); p.line(g => { g.moveTo(70 * m - 28, -58); g.lineTo(70 * m + 28, -58); }, 11); }
      p.line(g => { g.moveTo(0, 12); g.lineTo(0, 28); g.moveTo(-20, 30); g.lineTo(20, 30); }, 9);
      // 头顶的宝贝每场换一样：橘子 / 小黄鸭 / 茶杯
      const by = top - 46, k = no % 3; if (k === 0) { p.ball(0, by, 40, '#ff9b2f', 12); p.poly([[2, by - 38], [36, by - 66], [40, by - 38]], '#4fc34f', 9); } else if (k === 1) { p.ball(-6, by + 12, 44, '#ffe03a', 11, 30); p.ball(20, by - 28, 27, '#ffe03a', 11); p.poly([[40, by - 32], [70, by - 22], [40, by - 14]], '#ff7a1f', 9); p.fill(g => g.arc(26, by - 34, 7, 0, TAU), INK); } else { p.ball(46, by + 4, 20, WHITE, 11); p.shape(g => { g.moveTo(-46, by - 26); g.lineTo(46, by - 26); g.quadraticCurveTo(42, by + 40, 0, by + 40); g.quadraticCurveTo(-42, by + 40, -46, by - 26); }, WHITE, 12); p.fill(g => g.rect(-36, by - 20, 72, 12), '#4fc34f'); }
      for (let i = 0; on && i < Math.min(3, n); i++) { const a = after - 0.4 - i * 0.12; if (a > 0) halo(p, by - 92 - i * 34 - 90 * (1 - outBounce(clamp(a / 0.35))), outBack(clamp(a / 0.12))); }
    })));
    if (on) { if (after < 0.2) { const z = outBack(clamp(after / 0.08)); p.at(-10, -150, after * 5, z, z, () => { p.poly(star(9, 130, 62), '#ffe03a', 12); p.poly(star(9, 66, 32), '#ffffff', 0); }); } if (after < 1.1) p.sticker(() => p.at(-10 + after * 330, -190 - 620 * after + 900 * after * after, after * 15, 0.9, 0.9, blade)); }
  },
  /** 全员复活：独角兽憋到满脸通红，一个彩虹屁把愁眉苦脸的幽灵喷成蹦跳小鸡 */
  heart(p, { t, q, after, hitT }) {
    const on = after > 0, g0 = inQ(seg(t, 0.35, hitT)), RB = ['#ff4d4f', '#ff9b2f', '#ffe03a', '#4fc34f', '#58b7ff', '#b77cff'], jx = on ? -46 * Math.exp(-after * 4) : Math.sin(t * 80) * 10 * g0;
    if (on) { const x1 = 120 + 980 * outC(clamp(after / 0.22)), x0 = 120 + 980 * inQ(seg(after, 0.7, 1.05)); if (x1 > x0) RB.forEach((col, i) => { const hw = x => 15 + 17 * seg(x, 120, 420), y = x => 44 + bandY(x - 60) + (i - 2.5) * hw(x) * 2 + Math.sin(x / 60 - t * 30) * 10, pts = []; for (let x = x0; x <= x1; x += 28) pts.push(x); p.poly([...pts.map(x => [x, y(x) - hw(x) - 2]), ...pts.reverse().map(x => [x, y(x) + hw(x) + 2])], col, 0); }); }
    for (let i = 0; i < 3; i++) { const u = after - 0.08 - i * 0.07, x = 400 + i * 150, z = outBack(seg(t, 0.2 + i * 0.08, 0.4 + i * 0.08)); if (u < 0) { if (z > 0) p.sticker(() => p.at(x + Math.sin(t * 60) * 5 * g0, bandY(x) + Math.sin(q * 7 + i) * 12, 0, 0.82 * z, 0.82 * z, () => ghost(p, true))); continue; } const y = bandY(x) - 230 * Math.sin(clamp(u / 0.32) * Math.PI) + 222 * clamp(u / 0.32) - 36 * Math.abs(Math.sin(q * 8 + i)), k = 0.7 * outBack(clamp(u / 0.2)); p.sticker(() => p.at(x, y, Math.sin(q * 9 + i * 2) * 0.24 + (u < 0.25 ? u * 25 : 0), k, k, () => chick(p, q, i))); }
    if (!on) for (let i = 0; i < 2; i++) { const u = (t * 2.4 + i * 0.5) % 1; if (g0 > 0.15) p.ball(150 + u * 80, 40 - i * 30, 8 + 16 * u, '#ffffff', 10); }
    const belly = on ? 1 : 1 + 0.24 * g0, hot = !on && g0 > 0.45; p.sticker(() => p.at(jx, on ? Math.sin(q * 10) * 6 : 0, on ? 0 : -0.1 * g0, 1, 1, () => {
      [[-80, -8], [-40, 6], [44, -6], [88, 8]].forEach(([x, d], i) => { const k = on ? Math.sin(q * 14 + i * 1.6) * 16 : (i < 2 ? -1 : 1) * 14 * g0; p.limb([x, 120, x + k * 0.5, 170, x + k, 206], 32, WHITE); p.ball(x + k, 214, 23, '#ffcf3a', 11, 15); void d; });
      for (let i = 0; i < 4; i++) p.limb([128, 20, 170, -40 - i * 16, 190 - i * 26 + Math.sin(q * 16 + i) * 14, on ? -120 - i * 8 : 60 + i * 12], 20, RB[[0, 2, 4, 5][i]]);
      p.ball(8, 62, 140 * belly, WHITE, 14, 86 * belly); p.fill(heart(24, 72, 44), '#ff3d7f'); p.limb([-86, 40, -120, 0, -126, -60], 80, WHITE);
      p.at(-120, -104, on ? 0.1 * Math.sin(q * 10) : 0.16 * g0, 1, 1, () => {
        RB.slice(0, 5).forEach((c, i) => p.ball(66 + (i % 2) * 14 + Math.sin(q * 14 + i) * 4, -54 + i * 34, 30, c, 11)); p.poly([[42, -76], [66, -128], [84, -66]], WHITE, 12); p.poly([[-22, -84], [4, -196], [30, -84]], '#ffcf3a', 12); p.line(g => { g.moveTo(-14, -112); g.lineTo(20, -124); g.moveTo(-6, -142); g.lineTo(14, -150); }, 8, '#e8982a');
        p.ball(0, -10, 92, hot ? '#ff7a6e' : WHITE, 14, 86); p.ball(-14, 44, 66, hot ? '#ff7a6e' : '#ffb9d8', 12, 42); p.fill(g => { g.ellipse(-36, 34, 8, 11, 0, 0, TAU); g.ellipse(6, 34, 8, 11, 0, 0, TAU); }, INK);
        if (on) { for (const x of [-48, 26]) p.line(g => { g.moveTo(x - 24, -26); g.quadraticCurveTo(x, -52, x + 24, -26); }, 12); p.line(g => { g.moveTo(-44, 58); g.quadraticCurveTo(-12, 82, 22, 56); }, 10); } else { for (const [x, m] of [[-48, 1], [26, -1]]) { if (g0 > 0.3) p.line(g => { g.moveTo(x - 20 * m, -48); g.lineTo(x + 18 * m, -28); g.lineTo(x - 20 * m, -10); }, 12); else p.eye(x, -30, 27, 0.8, 0); } p.line(g => { g.moveTo(-34, 62); g.lineTo(10, 62); }, 10); }
        p.shape(g => { g.moveTo(-70, -60); g.quadraticCurveTo(-40, -116, 40, -88); g.quadraticCurveTo(10, -80, 0, -58); g.quadraticCurveTo(-30, -84, -70, -60); }, '#ff7fc0', 11);
      });
    }));
  },
  /** 黄金巨人 + 五题全对：巨蛋摔进来、裂开，墨镜霸王龙登场，小短手乱挥，喷出五个勾 */
  airdrop(p, { t, q, after, hitT }) {
    const c = p.c, land = hitT * 0.4, d = seg(t, 0.05, land), y0 = -620 * (1 - inQ(d)), sq = t > land ? Math.exp(-(t - land) * 8) * Math.cos((t - land) * 32) * 0.28 : 0, on = after > 0, GOLD = '#ffc53d', crack = seg(t, land + 0.15, hitT), rock = t > land && !on ? Math.sin(t * 34) * 0.05 * (1 + crack * 2) : 0;
    if (on) { c.save(); c.rotate(q * 0.9); for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); const a = i / 12 * TAU; c.lineTo(Math.cos(a) * 480, Math.sin(a) * 480); c.lineTo(Math.cos(a + 0.26) * 480, Math.sin(a + 0.26) * 480); c.closePath(); c.fillStyle = i % 2 ? '#fff6' : '#ffe03acc'; c.fill(); } c.restore(); }
    const zig = m => Array.from({ length: 9 }, (_, i) => [-140 + i * 35, 40 + (i % 2 ? -26 : 14) * m]);
    if (on) { const r = outBack(clamp(after / 0.2)), dance = Math.sin(q * 13), roar = after > 0.42 && after < 1.2 ? 0.42 : 0.06 + 0.05 * dance; p.sticker(() => p.at(-20 + dance * 10, 190, dance * 0.07, r, r, () => {
      p.shape(g => { g.moveTo(-60, -40); g.quadraticCurveTo(-190, -30, -226, -130 + dance * 26); g.quadraticCurveTo(-150, -110, -80, -170); g.closePath(); }, GOLD, 14);
      p.shape(g => { g.moveTo(-104, 20); g.quadraticCurveTo(-130, -190, -40, -250); g.lineTo(70, -230); g.quadraticCurveTo(118, -90, 96, 20); g.closePath(); }, GOLD, 14); p.shape(g => g.ellipse(26, -80, 58, 90, 0, 0, TAU), '#fff0c2', 0); for (let i = 0; i < 3; i++) p.line(g => { g.moveTo(-18, -110 + i * 34); g.lineTo(70, -110 + i * 34); }, 8, '#e0b04a');
      for (let i = 0; i < 2; i++) { const f = Math.sin(q * 40 + i * 2) * 20; p.limb([76 - i * 46, -158, 118 - i * 40, -140, 128 - i * 40, -166 + f], 18, GOLD); p.ball(130 - i * 40, -172 + f, 15, '#ffffff', 10); }
      p.at(-10, -300, -0.05 + dance * 0.05, 1, 1, () => {
        p.at(-30, 34, roar, 1, 1, () => { p.shape(g => g.roundRect(-30, -8, 214, 54, 22), GOLD, 13); p.shape(g => g.rect(10, -20, 160, 20), '#7c1f3c', 0); for (let i = 0; i < 4; i++) p.poly([[34 + i * 34, 0], [50 + i * 34, -26], [66 + i * 34, 0]], '#ffffff', 9); });
        p.shape(g => { g.moveTo(-96, 60); g.quadraticCurveTo(-116, -98, 0, -104); g.lineTo(70, -84); g.quadraticCurveTo(186, -76, 184, 4); g.quadraticCurveTo(184, 26, 160, 26); g.lineTo(0, 26); g.quadraticCurveTo(-30, 76, -96, 60); }, GOLD, 14); for (let i = 0; i < 5; i++) p.poly([[8 + i * 34, 24], [40 + i * 34, 24], [24 + i * 34, 52]], '#ffffff', 9); p.fill(g => { g.arc(158, -34, 8, 0, TAU); g.arc(130, -42, 8, 0, TAU); }, INK);
        const gy = -44 - 260 * (1 - outBounce(seg(after, 0.12, 0.42))); if (after < 0.3) p.eye(10, -46, 32, 0, -0.8); p.at(0, gy, 0, 1, 1, () => { p.shape(g => { g.rect(-104, -24, 200, 20); g.rect(-46, -6, 62, 42); g.rect(34, -6, 56, 42); }, INK, 8); for (const x of [-38, 42]) for (let i = 0; i < 2; i++) p.fill(g => g.rect(x + i * 14, i * 14 - 2, 14, 14), '#ffffff'); });
        p.at(-26, -104, -0.12, 1, 1, () => p.poly([[-56, 10], [-66, -66], [-28, -34], [0, -84], [28, -34], [66, -66], [56, 10]], RED, 13)); p.fill(g => g.arc(-28, -124, 10, 0, TAU), '#fff04a');
      });
    })); }
    p.sticker(() => p.at(0, 70 + (on ? 0 : y0), rock, 1 + sq, 1 - sq, () => {
      const bottom = g => { g.moveTo(-140, 40); g.bezierCurveTo(-136, 200, 136, 200, 140, 40); }, spots = [[-70, 104, 26], [50, 122, 20], [84, 74, 15]];
      if (!on) { p.shape(g => { bottom(g); g.bezierCurveTo(136, -110, 74, -210, 0, -210); g.bezierCurveTo(-74, -210, -136, -110, -140, 40); }, '#ffe9a8', 14); for (const [x, y, r] of [...spots, [-46, -110, 22], [40, -150, 16], [78, -60, 24]]) p.fill(g => g.arc(x, y, r, 0, TAU), GOLD); const z = zig(1), k = Math.floor(crack * 9); if (k > 1) p.line(g => z.slice(0, k).forEach(([x, y], i) => (i ? g.lineTo(x, y - 40) : g.moveTo(x, y - 40))), 13); if (crack > 0.45) { p.eye(-34, -50, 30, Math.sin(q * 14), 0, 0.45); p.eye(34, -50, 30, Math.sin(q * 14), 0, 0.45); } return; }
      p.shape(g => { zig(1).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.bezierCurveTo(136, 200, -136, 200, -140, 40); }, '#ffe9a8', 14); for (const [x, y, r] of spots) p.fill(g => g.arc(x, y, r, 0, TAU), GOLD);
    }));
    if (on && after < 0.9) for (let i = 0; i < 6; i++) { const a = -0.5 - i * 0.42, v = 700 + rnd(i) * 420; p.sticker(() => p.at(Math.cos(a) * v * after, -80 + Math.sin(a) * v * after + 1100 * after * after, after * 11 * (i % 2 ? 1 : -1), 1, 1, () => p.poly([[-50, 10], [-20, -34], [10, -8], [44, -30], [38, 34]], '#ffe9a8', 11))); }
  },
  /** 今日第一易主：新王从天而降把旧王撞飞，皇冠在空中转几圈，落到新王头上 */
  king(p, { t, q, after, hitT, e, old, s }) {
    const c = p.c, on = after > 0, spr = (x, y, r, z, who, sad) => p.at(x, y, r, s, 1, () => { const a = avatar(who.skin, who.color), w = a.width * z, h = a.height * z; c.imageSmoothingEnabled = false; if (!p.pass) { c.fillStyle = '#fff'; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.globalCompositeOperation = 'source-over'; c.drawImage(tintWhite(a), -w / 2 + i * 14, -h + j * 14, w, h); } } else c.drawImage(a, -w / 2, -h, w, h); void sad; });
    const crown = (x, y, r) => p.at(x, y, r, 1, 1, () => { p.poly([[-62, 26], [-72, -48], [-32, -14], [0, -70], [32, -14], [72, -48], [62, 26]], '#ffcf3a', 12); for (const m of [-34, 0, 34]) p.fill(g => g.arc(m, 6, 9, 0, TAU), RED); });
    if (on) { c.save(); c.rotate(q * 0.8); for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); const a = i / 12 * TAU; c.lineTo(Math.cos(a) * 460, Math.sin(a) * 460); c.lineTo(Math.cos(a + 0.26) * 460, Math.sin(a + 0.26) * 460); c.closePath(); c.fillStyle = i % 2 ? '#fff6' : '#ffe03acc'; c.fill(); } c.restore(); }
    p.sticker(() => { p.shape(g => g.roundRect(-140, 150, 280, 66, 10), '#ff4d4f', 13); p.fill(g => g.rect(-128, 176, 256, 12), '#ffcf3a'); });
    if (old && after < 1) p.sticker(() => spr(on ? -after * 620 : Math.sin(q * 6) * 6, 152 - (on ? 760 * after - 900 * after * after : 0), on ? -after * 13 : 0, 14, old));
    const fall = seg(t, hitT - 0.24, hitT), sq = on ? 1 + 0.3 * Math.exp(-after * 8) * Math.cos(after * 34) : 1, hop = after > 0.9 ? Math.abs(Math.sin(q * 9)) * 34 : 0; if (fall > 0) p.sticker(() => p.at(0, 152 - hop, 0, sq, 2 - sq, () => spr(0, lerp(-760, 0, inQ(fall)), 0, 16, e)));
    const head = e2 => -avatar(e2.skin, e2.color).height * 16; const land = 0.75, u = clamp(after / land), top = 152 + head(e) - hop + 6; if (old || on) p.sticker(() => crown(0, !on ? 152 + avatar(old.skin, old.color).height * -14 + 6 : old ? lerp(152 + head(old), top, u) - Math.sin(u * Math.PI) * 190 : lerp(-620, top, inQ(u)), on && u < 1 ? after * 17 : 0));
    if (after > land) for (let i = 0; i < 16; i++) { const v = after - land, a = rnd(i) * TAU; p.at(Math.cos(a) * 420 * v + (rnd(i + 7) - 0.5) * 200, -170 - 420 * rnd(i + 3) * v + 700 * v * v, v * 9, 1, 1, () => p.fill(g => g.rect(-11, -11, 22, 22), ['#ff3d7f', '#58b7ff', '#7dff5a', '#ffffff'][i % 4])); }
  },
};

// ———————— 仙女棒：头顶小动画 ————————
/** 22×22 的小河豚，逐像素画：吸气 → 胀成刺球 → 啪地炸成星星。只写填色，深色描边自动补 */
const MINI = 22, MDUR = 1.1, MHIT = 0.42, minis = new Map();
const FISH = [
  ['....dd......', 'o..oooooo...', 'oooooowwoo..', 'oooooowkoor.', 'ooccccccco..', 'o..cccccc...'],
  ['....dd......', 'o..oooooo...', 'oooooowwooo.', 'oooooowkoorr', 'ooocccccccrr', 'oocccccccc..', 'o..cccccc...'],
];
const FCOL = [['#ffb52e', '#e07a1a'], ['#ff7fc0', '#d2508f'], ['#7dff5a', '#3fbf3f']];
function miniFrame(no, f) {
  const key = (no % 3) * 100 + f; if (minis.has(key)) return minis.get(key); const t = f / FPS, [o, d] = FCOL[no % 3], C = { o, d, c: '#fff0c2', w: '#ffffff', k: INK, r: '#7c1f3c', p: '#ff8f7a', y: '#ffe03a' }, m = new Map(), put = (x, y, c) => { if (x > 1 && y > 1 && x < MINI - 2 && y < MINI - 2) m.set(y * MINI + x, C[c]); };
  if (t < MHIT) { const A = FISH[t > 0.16 ? 1 : 0], x0 = 4 + (t > 0.2 ? f % 2 : 0); A.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') put(x0 + x, 9 + y, c); })); }
  else if (t < MDUR - 0.17) {
    const R = t < MHIT + 0.09 ? 6.6 : f % 2 ? 5.5 : 6.1, X = 11, Y = 11; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (const q of [R, R + 1, R + 2]) put(Math.round(X + Math.cos(a) * q), Math.round(Y + Math.sin(a) * q), q > R + 1 ? 'c' : 'o'); }
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (x * x + y * y <= R * R) put(X + x, Y + y, y > 2 ? 'c' : y < -3 && x < -2 ? 'o' : x < -4 ? 'd' : 'o');
    for (const [ex, px] of [[-4, 2], [1, 0]]) for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) put(X + ex + x, Y - 4 + y, x === px && (y === 1 || y === 2) ? 'k' : 'w'); put(X - 5, Y + 1, 'p'); put(X + 5, Y + 1, 'p'); put(X - 1, Y + 2, 'r'); put(X, Y + 2, 'r');
  } else { const r = 5 + (t - MDUR + 0.17) * 26; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.round(11 + Math.cos(a) * r), y = Math.round(11 + Math.sin(a) * r); put(x, y, i % 2 ? 'w' : 'y'); if (i % 2 === 0) { put(x + 1, y, 'y'); put(x - 1, y, 'y'); put(x, y + 1, 'y'); put(x, y - 1, 'y'); } } }
  const c = document.createElement('canvas'); c.width = c.height = MINI; const g = c.getContext('2d'), grow = (k, col) => { g.fillStyle = col; for (const n of m.keys()) { const x = n % MINI, y = (n / MINI) | 0; for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if (Math.abs(a) + Math.abs(b) <= k) g.fillRect(x + a, y + b, 1, 1); } };
  if (t < MDUR - 0.17) grow(1, INK); for (const [n, col] of m) { g.fillStyle = col; g.fillRect(n % MINI, (n / MINI) | 0, 1, 1); } minis.set(key, c); return c;
}

export class Cutin {
  constructor(G, root) {
    this.G = G; this.cv = document.createElement('canvas'); this.cv.className = 'cutin'; this.cv.hidden = true; root.insertBefore(this.cv, root.querySelector('.big')); this.out = this.cv.getContext('2d'); this.src = document.createElement('canvas'); this.src.width = PW * SS; this.src.height = PH * SS; this.c = this.src.getContext('2d', { willReadFrequently: true }); this.low = document.createElement('canvas'); this.low.width = PW; this.low.height = PH; this.lc = this.low.getContext('2d'); this.im = this.lc.createImageData(PW, PH); this.px32 = new Uint32Array(this.im.data.buffer); this.b = new Uint8Array(PW * PH); this.pen = new Pen(this.c); this.q = []; this.cur = null; this.t = 0; this.no = 0; this.root = root; this.heads = []; this.hn = 0;
  }
  /** 仙女棒只在玩家头顶演，不占全屏、不排队。连送时上一条快演完才重播；big 为一次送 10 根以上，放大一号 */
  head(p, big) {
    const o = this.heads.find(h => h.p === p); if (o) { o.big ||= big; if (o.t > MHIT + 0.25) o.t = 0; return; } if (this.heads.length >= 24) this.heads.shift().e.remove();
    const e = document.createElement('canvas'); e.width = e.height = MINI; e.className = 'mini'; this.root.insertBefore(e, this.cv); this.heads.push({ p, big, e, t: 0, no: this.hn++, f: -1 });
  }
  drawHeads() {
    const V = this.G.view, u = V.w / W, at = [0, 0], keep = this.heads.length ? this.G.hud.keep(this.G.dir) : []; /* 不挡答案牌 */ for (const h of this.heads) { const s = (h.big ? 8 : 5) * u * MINI, f = Math.floor(h.t * FPS); if (f !== h.f) { h.f = f; const g = h.e.getContext('2d'); g.clearRect(0, 0, MINI, MINI); g.drawImage(miniFrame(h.no, f), 0, 0); } this.G.hud.headAt(h.p, at); h.e.style.width = h.e.style.height = s.toFixed(1) + 'px'; const x = Math.min(V.w - s, Math.max(0, at[0] * V.w - s / 2)); let y = Math.max(V.h * 0.488, at[1] * V.h - s - 12 * u); for (const [kx, ky, kw, kh] of keep) if (x < (kx + kw) * V.w && x + s > kx * V.w && y < (ky + kh) * V.h && y + s > ky * V.h) y = (ky + kh) * V.h; h.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  }
  /** 今日第一易主：插到最前面播 */
  crown(e, old) { this.q.push({ key: 'king' + e.id, id: 'king', name: e.name, n: 1, gain: 1, at: this.t, rank: RANK.indexOf('king'), e, old }); }
  /** 收到礼物。n 为连击总数，gain 为这次新增。同一人连送同一种礼物只累加数字，不重复排队 */
  push(uid, name, id, n, gain = n) {
    const key = uid + id, now = this.t, a = this.cur; if (a && a.key === key && a.t < a.dur * 0.6) { a.n = n; a.gain += gain; a.bump = now; return; }
    const w = this.q.find(x => x.key === key); if (w) { w.n = n; w.gain += gain; return; } this.q.push({ key, id, name, n, gain, at: now, rank: RANK.indexOf(id) });
  }
  update(dt) {
    this.t += dt; this.heads = this.heads.filter(h => { h.t += dt; if (h.t < MDUR && h.p.state !== 'dead') return true; h.e.remove(); return false; }); const a = this.cur; if (a) { const h = a.t < a.hitT; a.y = damp(a.y, this.zone(), 14, dt); a.t += dt * a.rate; if (h && a.t >= a.hitT) this.G.audio.play(a.cfg.sfx, 1); if (a.t >= a.dur) this.cur = null; }
    if (this.cur || !this.q.length || this.G.hud.sp || (this.G.dir.phase === 'podium' && this.G.dir.pt > 0.5)) return; // 点名和局末榜单期间先等着
    // 便宜礼物排太久就不播了（3D 效果和横幅已经给过反馈），贵的一定会播，先播贵的
    this.q = this.q.filter(x => this.t - x.at < [12, 1e9, 1e9, 1e9, 20][x.rank]); if (!this.q.length) return; this.q.sort((x, y) => y.rank - x.rank || x.at - y.at);
    const x = this.q.shift(), cfg = CUTS[x.id], dur = cfg.dur, rate = Math.min(1 + this.q.length * 0.15, 1.6, Math.max(1, dur)); this.no++; this.cur = { ...x, cfg, dur, rate, hitT: dur * cfg.hit, t: 0, s: this.no % 2 ? 1 : -1, y: this.zone(), bump: -9 };
  }
  /** 演题时待在下方平台区，抢台和处刑时待在幕布前，两头都不挡关键信息 */
  zone() { /* 大厅的说明挂在幕布上，动画走下方 */ return ['choose', 'judge', 'reset', 'special'].includes(this.G.dir.phase) ? 0.322 : 0.63; }
  draw() {
    this.drawHeads(); const a = this.cur; if (this.cv.hidden !== !a) this.cv.hidden = !a; if (!a) { this.last = ''; return; }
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
    const { cfg, s, t, dur } = a, lang = this.G.hud.lang || 'both', many = a.id === 'battery' && a.gain > 1, en = many ? `+${Math.min(a.gain, 99)} LIVES!` : cfg.en, zh = many ? `+${Math.min(a.gain, 99)}命!` : cfg.zh, out = inQ(seg(t, dur - 0.2, dur)), after = t - a.hitT - (a.id === 'mirror' ? 0.3 : 0); if (after < 0) return;
    const X = PW / 2 + s * (238 + out * 1300) / PX, Y = PH / 2 - 238 / PX * SL, z0 = lang === 'en' && en.split(' ').some(l => this.width(l) > 35) ? 1 : 2, z = z0 + (after < 0.09 ? 1 : 0), slope = -SL * s, hop = after > 0.1 && Math.floor(t * 6) % 2, tint = idx(cfg.bar === '#2a2140' || cfg.bar === '#ffffff' ? '#ffe03a' : cfg.bar), white = idx('#ffffff'), soft = idx(cfg.bar === '#ffffff' ? '#ffd9e6' : '#ffd23a');
    if (lang === 'en') { const L = en.split(' '); L.forEach((l, i) => this.glyphs(l, X, Y + (i - (L.length - 1) / 2) * 20 + (L.length - 1) * 4 - hop, z, i ? tint : white, i ? tint : soft, slope)); return; }
    this.glyphs(zh, X, Y - (lang === 'both' ? 4 : 0) - hop, z, white, soft, slope); if (lang === 'both' && after > 0.1) this.glyphs(en, X, Y + 11, 1, tint, tint, slope);
  }
  plate({ x, y, w }) { const v = idx('#ffffff'); this.rect(x - 1, y - 1, w + 2, 13, 1); this.rect(x, y, w, 11, v); this.rect(x + 1, y + 1, w - 2, 9, 1); }
  /** 送礼人名字要认得清，用全分辨率画 */
  name(o, { x, y, w, nm, num, f, bump }, k) { const u = k / PX; o.textBaseline = 'middle'; o.textAlign = 'left'; o.fillStyle = '#fff'; o.font = `700 ${f * u}px ${FONT}`; o.fillText(nm, (x + 4) * k, (y + 5.8) * k); if (num) { o.textAlign = 'right'; o.fillStyle = '#ffcf3a'; o.font = `400 ${(bump ? 48 : 36) * u}px "Press Start 2P"`; o.fillText(num, (x + w - 3) * k, (y + 6) * k); } }
  paint(c, a) {
    const { cfg, t, dur, hitT, s, id } = a, k = t / dur, after = t - hitT, out = inQ(seg(t, dur - 0.2, dur)), L = 1500, big = a.rank >= 1, sh = after > 0 ? Math.exp(-after * 9) * (big ? 24 : 14) : 0, lift = x => -SL * x;
    c.save(); c.translate(Math.sin(t * 91) * sh, Math.cos(t * 83) * sh); c.save(); c.transform(1, -SL * s, 0, 1, 0, 0);
    // 斜切色带：从角色一侧刷进来，朝另一侧抽走
    const band = (y, h, d, col, edge) => { const i = outC(seg(t, d, d + 0.16)), x0 = -L / 2 + out * L, x1 = -L / 2 + i * L; if (x1 <= x0) return false; const f = x => x * s; c.beginPath(); c.moveTo(f(x0), y - h / 2); c.lineTo(f(x1 + 40), y - h / 2); c.lineTo(f(x1 - 40), y + h / 2); c.lineTo(f(x0 - 80), y + h / 2); c.closePath(); if (edge) { c.lineWidth = 36; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); } c.fillStyle = col; c.fill(); return true; };
    const h = cfg.h; band(-h / 2 - 26, 40, 0.05, cfg.bar); band(h / 2 + 26, 40, 0.08, INK);
    if (band(0, h, 0, after >= 0 && after < 0.05 ? cfg.bar : cfg.bg, true)) { c.save(); c.clip(); for (let i = 0; i < 11; i++) { const w = 160 + rnd(i) * 340, x = ((rnd(i + 30) * 1700 + t * (1900 + rnd(i + 7) * 1500)) % 1700) - 900, y = Math.round((-h / 2 + rnd(i + 60) * h) / PX) * PX, g = i % 4 ? PX : PX * 2; c.fillStyle = i % 3 ? cfg.dot : cfg.bar; c.fillRect(s > 0 ? x : -x - w, y, w, g); } c.restore(); }
    c.restore();
    // 角色：弹性滑入，结尾加速冲出
    const e = outBack(seg(t, 0.06, 0.34)), cx = lerp(-900, big ? -300 : -278, e) + out * 1500; c.save(); c.translate(s * cx, (big ? -14 : -4) + lift(cx)); c.scale(s, 1); const Z = [0.92, 1, 1, 1, 1][a.rank]; c.scale(Z, Z); ACT[id](this.pen, { t, k, q: t, after, hitT, dur, n: a.gain, s, no: this.no, e: a.e, old: a.old }); c.restore();
    if (id === 'airdrop') this.ticks(c, a, out, after); c.restore();
    // 送礼人名牌
    const i = outBack(seg(t, 0.16, 0.36)); if (i <= 0) return null; const o = this.out, num = a.n > 1 ? '×' + Math.min(a.n, 999) : ''; let f = 50; o.font = `700 50px ${FONT}`; let w1 = o.measureText(a.name).width; if (w1 > 380) { f = 50 * 380 / w1; w1 = 380; } const w = Math.ceil((w1 + (num ? num.length * 36 + 22 : 0)) / PX) + 7, X = 238 + out * 1300 + (1 - i) * 700;
    return { x: Math.round(PW / 2 + s * X / PX - w / 2), y: Math.round(PH / 2 + (-h / 2 - 34 + lift(238)) / PX) - 6, w, nm: a.name, num, f, bump: this.t - a.bump < 0.12 };
  }
  /** 霸王龙喷出的五个勾：从嘴里飞到大字下面排好 */
  ticks(c, a, out, after) { const p = this.pen; for (let i = 0; i < 5; i++) { const u = after - 0.5 - i * 0.12; if (u < 0) continue; const f = outC(clamp(u / 0.2)), x = lerp(-300 + 150, 238 + out * 1300 + (i - 2) * 92, f), y = lerp(-120, a.cfg.h / 2 + 26 - SL * x, f), z = f < 1 ? 0.6 + 0.8 * f : 1; p.at(a.s * x, y, 0, z, z, () => { p.ball(0, 0, 40, '#2bb653', 10); p.line(tick(0, 2, 20), 14, '#ffffff'); }); } }
}
