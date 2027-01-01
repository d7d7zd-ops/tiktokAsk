import { Vox } from './model.js';
import { TINT, C } from './palette.js';

// 约定：面朝 +z，x 关于 0 对称，脚底 y=0，原点 [0,0,0]
const K = C.ink, W = 0xffffff;
const eyes = (v, y, z, x = 2, h = 2) => {
  for (const sx of [-x - 1, x]) { v.box(sx, y, z, 1, h, 1, K); v.set(sx, y + h - 1, z, W); }
};
const bigEyes = (v, y, z, x = 1) => {
  for (const sx of [-x - 2, x]) { v.box(sx, y, z, 2, 3, 1, K); v.set(sx + (sx < 0 ? 0 : 0), y + 2, z, W); }
};
const legs4 = (v, c, hoof, x = 3, zf = 2, zb = -4, h = 2) => {
  for (const lx of [-x, x - 2]) for (const lz of [zf, zb]) { v.box(lx, 0, lz, 2, h, 2, c); v.box(lx, 0, lz, 2, 1, 2, hoof); }
};
const rough = (a, b) => (x, y, z) => ((x * 7 + y * 13 + z * 5) % 4 === 0 ? b : a);

function wooly(wool, wool2, face) {
  const v = new Vox();
  legs4(v, face, K, 3, 2, -4, 3);
  v.box(-4, 3, -4, 8, 5, 8, rough(wool, wool2));
  v.box(-3, 8, -3, 6, 1, 6, rough(wool, wool2)).box(-5, 4, -3, 10, 3, 6, rough(wool, wool2)).box(-3, 4, -5, 6, 3, 1, rough(wool, wool2));
  v.box(-3, 5, 4, 6, 5, 3, face); v.box(-3, 9, 3, 6, 2, 4, rough(wool, wool2)).box(-2, 11, 4, 4, 1, 2, wool);
  v.box(-5, 8, 4, 2, 1, 2, face).box(3, 8, 4, 2, 1, 2, face);
  eyes(v, 7, 6); v.box(-1, 5, 6, 2, 1, 1, 0xff9fb0);
  return v;
}
export const CRE = {
  sheep: () => wooly(0xffffff, 0xe9ecfa, 0x54465f),
  blacksheep: () => wooly(0x4a4560, 0x38334c, 0xf3d9c0),
  pinksheep: () => wooly(0xff9ccb, 0xff83bb, 0x6b3f5e),
  pig: () => {
    const v = new Vox(), p = 0xffa3b8, q = 0xf47f9b;
    legs4(v, q, 0xa84c68, 3, 1, -4);
    v.box(-4, 2, -4, 8, 6, 8, p).box(-3, 8, -3, 6, 1, 6, p);
    v.box(-3, 4, 4, 6, 5, 2, p).box(-2, 5, 6, 4, 2, 1, q).set(-1, 5, 7, 0xa84c68).set(0, 5, 7, 0xa84c68).del(-1, 5, 7).del(0, 5, 7);
    v.set(-1, 5, 6, 0xa84c68).set(0, 5, 6, 0xa84c68);
    v.box(-4, 8, 4, 2, 2, 1, q).box(2, 8, 4, 2, 2, 1, q); eyes(v, 7, 5);
    v.box(-1, 6, -5, 2, 1, 1, q).set(0, 7, -5, q);
    return v;
  },
  cow: () => {
    const v = new Vox(), f = (x, y, z) => ((x > 0 && z > 0 && y > 4) || (x < -1 && z < -1) || (x > 1 && z < -2) ? 0x3d3350 : 0xffffff);
    legs4(v, W, K, 3, 2, -4, 3);
    v.box(-4, 3, -4, 8, 6, 8, f); v.box(-2, 2, -3, 4, 1, 3, 0xffa3b8);
    v.box(-3, 6, 4, 6, 5, 3, f).box(-3, 6, 7, 6, 2, 1, 0xffb0c0);
    v.set(-2, 7, 7, 0xb55f78).set(1, 7, 7, 0xb55f78);
    v.box(-4, 11, 5, 1, 2, 1, 0xffe3a0).box(3, 11, 5, 1, 2, 1, 0xffe3a0).box(-5, 9, 5, 2, 1, 1, 0x3d3350).box(3, 9, 5, 2, 1, 1, 0x3d3350);
    eyes(v, 9, 6);
    return v;
  },
  chick: () => {
    const v = new Vox(), y = 0xffd43a, y2 = 0xf4b51f;
    v.box(-3, 0, -1, 2, 1, 3, C.hot).box(1, 0, -1, 2, 1, 3, C.hot);
    v.ball(-0.5, 5, -0.5, 4.4, 4.4, 4.4, (x, h) => (h < 3 ? y2 : y));
    v.box(-5, 4, -2, 1, 3, 4, y2).box(4, 4, -2, 1, 3, 4, y2);
    eyes(v, 5, 4, 2); v.box(-3, 5, 3, 1, 2, 1, y).box(2, 5, 3, 1, 2, 1, y);
    v.box(-1, 4, 4, 2, 1, 2, C.hot).box(-1, 10, -1, 1, 1, 1, y2).box(0, 10, 0, 1, 2, 1, y);
    return v;
  },
  penguin: () => {
    const v = new Vox(), b = 0x37406e;
    v.box(-3, 0, -1, 2, 1, 4, C.hot).box(1, 0, -1, 2, 1, 4, C.hot);
    v.box(-4, 1, -3, 8, 9, 6, b).box(-3, 10, -2, 6, 1, 4, b);
    v.box(-3, 1, 3, 6, 5, 1, W).box(-3, 6, 3, 2, 3, 1, W).box(1, 6, 3, 2, 3, 1, W).box(-1, 6, 3, 2, 3, 1, b);
    v.box(-2, 7, 3, 1, 2, 1, K).box(1, 7, 3, 1, 2, 1, K);
    v.box(-1, 5, 3, 2, 1, 3, 0xffa92e); v.box(-5, 3, -1, 1, 5, 3, b).box(4, 3, -1, 1, 5, 3, b);
    return v;
  },
  frog: () => {
    const v = new Vox(), g = 0x68c94b, d = 0x3e9a3a;
    v.box(-5, 0, -2, 2, 2, 5, d).box(3, 0, -2, 2, 2, 5, d);
    v.box(-4, 1, -4, 8, 5, 8, g).box(-3, 1, 4, 6, 3, 1, 0xd9f3a5);
    v.box(-4, 6, 0, 3, 3, 3, g).box(1, 6, 0, 3, 3, 3, g);
    v.box(-4, 6, 3, 3, 3, 1, W).box(1, 6, 3, 3, 3, 1, W).box(-3, 6, 3, 1, 2, 1, K).box(2, 6, 3, 1, 2, 1, K);
    v.box(-3, 3, 4, 6, 1, 1, 0x9c3b4b);
    return v;
  },
  rabbit: () => {
    const v = new Vox(), w = 0xfff3ea, q = 0xffd3dc;
    v.box(-3, 0, -3, 2, 1, 5, w).box(1, 0, -3, 2, 1, 5, w);
    v.box(-3, 1, -4, 6, 5, 7, w).box(-1, 3, -6, 2, 2, 2, W);
    v.box(-3, 5, 0, 6, 5, 5, w).box(-3, 10, 1, 2, 6, 1, w).box(1, 10, 1, 2, 6, 1, w).box(-2, 10, 2, 1, 5, 1, q).box(1, 10, 2, 1, 5, 1, q);
    eyes(v, 7, 4); v.box(-1, 6, 4, 2, 1, 1, 0xff8fa5);
    return v;
  },
  boar: () => {
    const v = new Vox(), b = 0x8a5638, d = 0x5f3826;
    legs4(v, d, K, 4, 2, -5);
    v.box(-5, 2, -5, 10, 7, 9, rough(b, 0x7a4a30)).box(-2, 9, -5, 4, 1, 9, d);
    v.box(-4, 3, 4, 8, 6, 2, b).box(-3, 3, 6, 6, 3, 2, 0xc98c6a).set(-2, 4, 7, d).set(1, 4, 7, d);
    v.box(-4, 5, 6, 1, 3, 1, W).box(3, 5, 6, 1, 3, 1, W).box(-5, 9, 3, 2, 2, 1, d).box(3, 9, 3, 2, 2, 1, d);
    v.box(-3, 7, 6, 1, 1, 1, K).box(2, 7, 6, 1, 1, 1, K);
    return v;
  },
  wolf: () => {
    const v = new Vox(), a = 0x7c86a3, d = 0x565e7c;
    legs4(v, d, K, 3, 2, -4, 3);
    v.box(-3, 3, -4, 6, 5, 8, rough(a, 0x6e7894)).box(-3, 5, 4, 6, 5, 3, a).box(-2, 5, 7, 4, 2, 2, 0xd9deed).box(-1, 7, 8, 2, 1, 1, K).del(-1, 7, 8).del(0, 7, 8);
    v.set(-1, 6, 8, K).set(0, 6, 8, K);
    v.box(-3, 10, 4, 2, 3, 1, d).box(1, 10, 4, 2, 3, 1, d);
    for (const x of [-3, 2]) { v.set(x, 8, 6, 0xffe04a, { g: 0.6 }); }
    v.box(-1, 6, -7, 2, 2, 4, d).box(-1, 7, -9, 2, 2, 3, 0xd9deed);
    return v;
  },
  /** 伪装者露馅时闪现的耳朵和尾巴 */
  wolfbits: () => {
    const v = new Vox(), d = 0x565e7c;
    v.box(-4, 11, 4, 2, 4, 2, d).box(2, 11, 4, 2, 4, 2, d).box(-3, 11, 5, 1, 2, 1, 0xff8fa5).box(2, 11, 5, 1, 2, 1, 0xff8fa5);
    v.box(-1, 5, -8, 2, 2, 5, d).box(-1, 6, -11, 2, 3, 4, d).box(-1, 7, -12, 2, 2, 2, 0xd9deed);
    return v;
  },
  bird: () => {
    const v = new Vox(), b = 0x5aa7f2;
    v.box(-2, 0, 0, 1, 2, 2, C.hot).box(1, 0, 0, 1, 2, 2, C.hot).box(-3, 2, -3, 6, 6, 6, b).box(-2, 2, 3, 4, 4, 1, 0xd7efff);
    v.box(-4, 3, -2, 1, 3, 4, 0x3a7fd0).box(3, 3, -2, 1, 3, 4, 0x3a7fd0).box(-1, 5, 3, 2, 1, 3, 0xffa92e);
    v.box(-3, 6, 3, 2, 2, 1, W).box(1, 6, 3, 2, 2, 1, W).set(-2, 6, 3, K).set(1, 6, 3, K).box(-1, 8, -1, 1, 2, 1, 0x3a7fd0).box(0, 8, 0, 1, 3, 1, 0x3a7fd0);
    return v;
  },
};
/** 彩色派对帽：帽座位置按物种给 [y, z] */
const HAT_AT = { sheep: [12, 4], blacksheep: [12, 4], pinksheep: [12, 4], pig: [9, 4], cow: [11, 4], chick: [10, -1], penguin: [11, -1], rabbit: [10, 3] };
export function hatOn(v, sp, color) {
  const [a, b, c] = TINT[color], [y, z] = HAT_AT[sp];
  return v.box(-3, y, z - 1, 6, 1, 4, b).box(-2, y + 1, z - 1, 4, 2, 4, a).box(-2, y + 2, z - 1, 4, 1, 4, c).box(-1, y + 3, z, 2, 1, 2, a).box(-1, y + 4, z, 2, 2, 2, 0xffffff);
}
export const FLOCK = ['sheep', 'blacksheep', 'pinksheep', 'pig', 'cow', 'chick', 'penguin', 'rabbit'];
export const STACKERS = ['boar', 'penguin', 'frog', 'chick', 'rabbit', 'cow', 'pig', 'sheep'];

export const SLIME_HATS = ['crown', 'bow', 'horns', 'cap', 'leaf', 'antenna', 'halo', 'none'];
export function slimeVox(color, hat = 'none', hc) {
  const [h0, h1, h2] = TINT[hc] || [], hx = (i, d) => (hc ? [h0, h1, h2][i] : d);
  const [a, b, c] = TINT[color], v = new Vox();
  v.box(-5, 0, -5, 10, 2, 10, b).box(-5, 2, -5, 10, 4, 10, a).box(-4, 6, -4, 8, 2, 8, (x, y, z) => (x < -1 && z < 1 ? c : a)).box(-3, 6, -4, 3, 1, 1, c);
  v.cut(-5, 0, -5, 1, 9, 1).cut(4, 0, -5, 1, 9, 1).cut(-5, 0, 4, 1, 9, 1).cut(4, 0, 4, 1, 9, 1);
  bigEyes(v, 2, 4, 1); v.set(-4, 2, 4, 0xff9ab8).set(3, 2, 4, 0xff9ab8).box(-1, 2, 4, 2, 1, 1, b);
  const y = 8;
  if (hat === 'crown') { v.box(-3, y, -3, 6, 2, 6, hx(0, C.gold)).cut(-2, y, -2, 4, 2, 4); for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) v.box(x, y + 2, z, 1, 1, 1, hx(2, C.gold)); v.box(-1, y, 2, 2, 1, 1, C.red); }
  if (hat === 'bow') v.box(-4, y, 0, 3, 3, 2, hx(0, 0xff5fa0)).box(1, y, 0, 3, 3, 2, hx(0, 0xff5fa0)).box(-1, y, 0, 2, 2, 2, hx(1, 0xcb3d7f));
  if (hat === 'horns') for (const x of [-4, 2]) v.box(x, y, -1, 2, 2, 2, hx(0, 0xf3ead6)).box(x + (x < 0 ? 0 : 1), y + 2, -1, 1, 2, 2, hx(1, 0xd9c9a0));
  if (hat === 'cap') v.box(-3, y, -3, 6, 2, 6, hx(0, 0x37406e)).box(-3, y, 3, 6, 1, 3, 0xffffff);
  if (hat === 'leaf') v.box(0, y, 0, 1, 2, 1, 0x6f4226).box(1, y + 2, 0, 4, 1, 2, hx(0, 0x4bb648)).box(-3, y + 2, 0, 3, 1, 2, hx(2, 0x6fd45e));
  if (hat === 'antenna') v.box(-1, y, -1, 1, 3, 1, 0x6a748f).box(-2, y + 3, -2, 3, 3, 3, hx(0, 0xff4d4f), { g: hc ? 0.35 : 0.8 });
  if (hat === 'halo') v.box(-3, y + 2, -3, 6, 1, 6, hx(0, 0xffe680), { g: hc ? 0.35 : 0.7 }).cut(-2, y + 2, -2, 4, 1, 4);
  return v;
}

// ————————————————— 观众小人 / 剧场角色 —————————————————
// p: 1左腿 2右腿 3左臂 4右臂 5头；t: 1 主染色 2 副染色
const T1 = { t: 1 }, T2 = { t: 2 }, w = 0xffffff, w2 = 0xd4d4dc;
const H = (o = {}) => ({ p: 5, ...o });
function mini({ skin = C.skin, shirt = [w, T1], pants = [w, T2], arm = null, shoe = 0x3d3350, face = true, eye = K } = {}) {
  const v = new Vox();
  for (const [x, p] of [[-3, 1], [1, 2]]) v.box(x, 0, -2, 2, 3, 3, pants[0], { ...pants[1], p }).box(x, 0, -2, 2, 1, 4, shoe, { p });
  v.box(-3, 3, -2, 6, 4, 4, shirt[0], shirt[1]).box(-3, 3, -2, 6, 1, 4, pants[0], pants[1]);
  const a = arm || shirt;
  for (const [x, p] of [[-4, 3], [3, 4]]) v.box(x, 4, -1, 1, 3, 2, a[0], { ...a[1], p }).box(x, 3, -1, 1, 1, 2, skin, { p });
  v.box(-4, 7, -4, 8, 7, 8, skin, H());
  if (face) {
    for (const x of [-3, 1]) { v.box(x, 9, 3, 2, 3, 1, eye, H()); v.set(x, 11, 3, W, H()); }
    v.set(-4, 8, 3, 0xff9a90, H()).set(3, 8, 3, 0xff9a90, H()).box(-1, 8, 3, 2, 1, 1, 0xc0604f, H());
  }
  return v;
}
const hood = (v, c, o) => { v.box(-4, 13, -4, 8, 1, 8, c, H(o)).box(-4, 7, -4, 8, 7, 3, c, H(o)).box(-5, 8, -4, 1, 6, 7, c, H(o)).box(4, 8, -4, 1, 6, 7, c, H(o)).box(-4, 14, -4, 8, 1, 7, c, H(o)); return v; };
export const SKIN = {
  kid: () => { const v = mini(); v.box(-4, 13, -4, 8, 2, 8, w, H(T2)).box(-4, 9, -5, 8, 5, 2, w, H(T2)).box(-4, 12, 3, 3, 2, 1, w, H(T2)).box(-5, 10, -4, 1, 4, 5, w, H(T2)).box(4, 10, -4, 1, 4, 5, w, H(T2)).box(0, 15, -2, 3, 1, 3, w, H(T2)); return v; },
  cap: () => { const v = mini(); v.box(-4, 12, -4, 8, 3, 8, w, H(T1)).box(-3, 12, 4, 6, 1, 3, w2, H(T1)).box(-1, 15, -1, 2, 1, 2, W, H()).box(-4, 9, -5, 8, 3, 1, 0x5b3a2a, H()); return v; },
  girl: () => { const v = mini(); v.box(-4, 13, -4, 8, 2, 8, w, H(T2)).box(-5, 6, -5, 10, 8, 4, w, H(T2)).box(-4, 12, 3, 8, 1, 1, w, H(T2)).box(-6, 9, -2, 2, 5, 3, w2, H(T2)).box(4, 9, -2, 2, 5, 3, w2, H(T2)).box(1, 15, 0, 2, 2, 2, w, H(T1)).box(4, 15, 0, 2, 2, 2, w, H(T1)).box(3, 15, 0, 1, 1, 2, w2, H(T1)); return v; },
  cat: () => { const v = hood(mini(), w, T1); v.box(-4, 15, -1, 2, 2, 2, w, H(T1)).box(2, 15, -1, 2, 2, 2, w, H(T1)).set(-4, 17, -1, w, H(T1)).set(3, 17, -1, w, H(T1)).set(-3, 15, 1, 0xff9ab8, H()).set(2, 15, 1, 0xff9ab8, H()); v.box(0, 4, -5, 1, 1, 3, w, T1).box(0, 5, -6, 1, 3, 1, w, T1); return v; },
  frog: () => { const v = hood(mini({ shirt: [0x5cc24a, {}] }), 0x68c94b, {}); for (const x of [-5, 2]) v.box(x, 14, -1, 3, 3, 3, 0x68c94b, H()).box(x, 14, 2, 3, 3, 1, W, H()).box(x + 1, 14, 2, 1, 2, 1, K, H()); return v; },
  bear: () => { const c = 0xa56a42, v = hood(mini({ shirt: [c, {}] }), c, {}); v.box(-5, 14, -2, 3, 3, 2, c, H()).box(2, 14, -2, 3, 3, 2, c, H()).set(-4, 15, 0, 0xe3b072, H()).set(3, 15, 0, 0xe3b072, H()); return v; },
  bunny: () => { const v = hood(mini(), w, T1); v.box(-3, 15, -2, 2, 6, 2, w, H(T1)).box(1, 15, -2, 2, 6, 2, w, H(T1)).box(-3, 16, 0, 1, 4, 1, 0xffb9d6, H()).box(2, 16, 0, 1, 4, 1, 0xffb9d6, H()); return v; },
  panda: () => { const v = hood(mini({ shirt: [W, {}], arm: [0x3a3450, {}], pants: [0x3a3450, {}] }), W, {}); v.box(-5, 14, -2, 3, 3, 2, 0x3a3450, H()).box(2, 14, -2, 3, 3, 2, 0x3a3450, H()); return v; },
  dino: () => { const v = hood(mini(), w, T1); for (let i = 0; i < 4; i++) v.box(-1, 14 - i * 3, -5 - (i > 0 ? 0 : 0), 2, 2, 1, 0xffe08a, H()); v.box(-1, 15, -3, 2, 2, 5, 0xffe08a, H()).box(-1, 3, -5, 2, 2, 3, w, T1); for (const x of [-3, -1, 1]) v.set(x, 13, 4, W, H()); return v; },
  astro: () => { const v = mini({ shirt: [0xf2f4ff, {}], pants: [0xd8dcf0, {}], shoe: 0x8a90ad }); hood(v, 0xf2f4ff, {}); v.box(-4, 7, 3, 8, 1, 2, 0xf2f4ff, H()).box(-4, 13, 3, 8, 1, 2, 0xf2f4ff, H()).box(-3, 3, -5, 6, 5, 3, 0xc3c9e0).box(-2, 5, 2, 4, 1, 1, w, T1).box(-1, 15, -1, 1, 2, 1, 0x8a90ad, H()).box(-1, 17, -1, 1, 1, 1, 0xff4d4f, H({ g: 1 })); return v; },
  knight: () => { const m = 0xaab6cf, v = mini({ shirt: [m, {}], pants: [0x7b87a5, {}] }); v.box(-5, 11, -5, 10, 4, 9, m, H()).box(-5, 7, -5, 10, 4, 5, m, H()).box(-5, 7, 0, 1, 5, 4, m, H()).box(4, 7, 0, 1, 5, 4, m, H()).box(-1, 15, -4, 2, 3, 6, w, H(T1)).box(-1, 18, -3, 2, 1, 3, w2, H(T1)); return v; },
  wizard: () => { const v = mini(); v.box(-6, 12, -6, 12, 1, 12, w, H(T1)).box(-4, 13, -4, 8, 2, 8, w, H(T1)).box(-4, 13, -4, 8, 1, 8, C.gold, H()).box(-3, 15, -3, 6, 2, 6, w, H(T1)).box(-2, 17, -3, 4, 2, 4, w, H(T1)).box(-1, 19, -4, 2, 2, 3, w2, H(T1)).box(-2, 6, 3, 4, 2, 1, W, H()).box(-3, 5, 3, 6, 2, 1, W, H()); return v; },
  pirate: () => { const v = mini(); v.box(-5, 13, -5, 10, 1, 10, 0x352b46, H()).box(-4, 14, -4, 8, 2, 8, 0x352b46, H()).box(-6, 14, 2, 12, 3, 1, 0x352b46, H()).box(-1, 15, 3, 2, 1, 1, W, H()).box(1, 9, 3, 2, 3, 1, 0x1c1526, H()).box(-4, 11, 3, 8, 1, 1, 0x1c1526, H()); return v; },
  ninja: () => { const v = mini({ pants: [w, T1] }); v.box(-4, 7, 3, 8, 2, 1, w, H(T1)).box(-4, 12, 3, 8, 2, 1, w, H(T1)); hood(v, w, T1); v.box(-5, 12, -5, 10, 1, 9, C.red, H()).box(2, 12, -7, 2, 1, 2, C.red, H()).box(3, 10, -8, 1, 2, 1, C.red, H()); v.box(-4, 12, 3, 8, 1, 1, C.red, H()); return v; },
  robot: () => { const v = mini({ skin: 0xb9c3da, shirt: [w, T1], pants: [0x6a748f, {}], face: false }); v.box(-3, 9, 3, 6, 3, 1, 0x1f2540, H()).box(-3, 9, 3, 2, 2, 1, 0x6ff2ff, H({ g: 0.8 })).box(1, 9, 3, 2, 2, 1, 0x6ff2ff, H({ g: 0.8 })).box(-5, 9, -1, 1, 3, 3, w, H(T1)).box(4, 9, -1, 1, 3, 3, w, H(T1)).box(-1, 14, -1, 2, 2, 2, 0x6a748f, H()).box(-1, 16, -1, 2, 2, 2, w, H(T1)); return v; },
  chef: () => { const v = mini({ shirt: [W, {}] }); v.box(-4, 13, -4, 8, 2, 8, W, H()).box(-5, 15, -5, 10, 3, 10, 0xf6f6ff, H()).box(-4, 18, -4, 8, 1, 8, W, H()).box(-2, 6, 2, 4, 1, 1, w, T1).box(-4, 9, -5, 8, 4, 1, 0x5b3a2a, H()); return v; },
  viking: () => { const v = mini(); v.box(-5, 12, -5, 10, 3, 10, 0x8b95ad, H()).box(-3, 15, -3, 6, 1, 6, 0x8b95ad, H()).box(-7, 12, -1, 2, 2, 2, C.bone, H()).box(5, 12, -1, 2, 2, 2, C.bone, H()).box(-7, 14, -1, 1, 3, 2, C.bone, H()).box(6, 14, -1, 1, 3, 2, C.bone, H()).box(-4, 5, 3, 8, 3, 1, 0xf08a35, H()).box(-2, 4, 3, 4, 1, 1, 0xf08a35, H()); return v; },
  fox: () => { const c = 0xf07f2e, v = hood(mini({ shirt: [c, {}], pants: [0x5b3350, {}], arm: [0x5b3350, {}] }), c, {}); for (const x of [-4, 1]) v.box(x, 15, -2, 3, 2, 2, c, H()).box(x + 1, 17, -2, 1, 1, 2, 0x5b3350, H()).box(x + 1, 15, 0, 1, 1, 1, 0xffd9b0, H()); v.box(-4, 7, 3, 2, 2, 1, W, H()).box(2, 7, 3, 2, 2, 1, W, H()).box(-2, 4, 2, 4, 2, 1, W).box(-1, 3, -5, 2, 2, 3, c).box(-1, 4, -7, 2, 3, 2, c).box(-1, 7, -7, 2, 2, 2, W); return v; },
  dwarf: () => { const v = mini(); v.box(-4, 5, 3, 8, 3, 2, 0xe07a2c, H()).box(-3, 3, 3, 6, 2, 2, 0xe07a2c, H()).box(-5, 7, -2, 1, 5, 6, 0xe07a2c, H()).box(4, 7, -2, 1, 5, 6, 0xe07a2c, H()).box(-1, 8, 4, 2, 2, 1, 0xffa98a, H()).box(-4, 13, -4, 8, 3, 8, w, H(T1)).box(-3, 16, -4, 6, 2, 6, w, H(T1)).box(-2, 18, -5, 4, 2, 4, w2, H(T1)); return v; },
  orc: () => { const g = 0x6fae4a, v = mini({ skin: g, shirt: [0x6f4226, {}], pants: [0x4b3350, {}] }); v.box(-3, 7, 4, 1, 2, 1, W, H()).box(2, 7, 4, 1, 2, 1, W, H()).box(-6, 10, -1, 2, 2, 2, g, H()).box(4, 10, -1, 2, 2, 2, g, H()).box(-1, 14, -4, 2, 3, 7, 0x2b2140, H()).box(-3, 12, 3, 2, 1, 1, 0x3d6a2c, H()).box(1, 12, 3, 2, 1, 1, 0x3d6a2c, H()); return v; },
  goblin: () => { const g = 0x9ccf3d, v = mini({ skin: g, shirt: [w, T1], eye: 0x8a1f2a }); v.box(-8, 10, -1, 4, 2, 1, g, H()).box(4, 10, -1, 4, 2, 1, g, H()).box(-9, 11, -1, 1, 2, 1, g, H()).box(8, 11, -1, 1, 2, 1, g, H()).box(-1, 8, 4, 2, 2, 2, 0x7eb02c, H()).box(-4, 13, -4, 8, 2, 7, w, H(T1)); return v; },
  king: () => { const v = mini(); v.box(-4, 13, -4, 8, 2, 8, C.gold, H()).cut(-3, 14, -3, 6, 1, 6); for (const [x, z] of [[-4, -4], [3, -4], [-4, 3], [3, 3], [-1, 3], [-1, -4]]) v.box(x, 15, z, 1, 2, 1, C.gold, H()); v.set(0, 14, 3, C.red, H()).box(-3, 6, 3, 6, 2, 1, W, H()).box(-4, 2, -3, 8, 5, 1, w, T1); return v; },
  witch: () => { const v = mini({ skin: 0xb6dd8a }); v.box(-6, 12, -6, 12, 1, 12, 0x3a2d55, H()).box(-3, 13, -3, 6, 3, 6, 0x3a2d55, H()).box(-3, 13, -3, 6, 1, 6, w, H(T1)).box(-2, 16, -3, 4, 3, 4, 0x3a2d55, H()).box(0, 19, -4, 3, 2, 2, 0x3a2d55, H()).box(-5, 6, -4, 2, 6, 4, w, H(T2)).box(3, 6, -4, 2, 6, 4, w, H(T2)); return v; },
  penguin: () => { const v = hood(mini({ shirt: [0x37406e, {}], pants: [0xff9b2f, {}] }), 0x37406e, {}); v.box(-2, 3, 2, 4, 4, 1, W).box(-1, 13, 4, 2, 1, 2, 0xffa92e, H()); return v; },
  pumpkin: () => { const o = 0xf5862a, v = mini({ skin: o, face: false, shirt: [0x3a2d55, {}] }); v.box(-5, 8, -3, 10, 5, 6, (x) => (x % 3 ? o : 0xd86a1a), H()); for (const x of [-3, 1]) v.box(x, 9, 3, 2, 3, 1, K, H()).set(x, 11, 3, W, H()); v.box(-1, 8, 3, 2, 1, 1, 0xa03c2a, H()).box(-1, 14, -1, 2, 2, 2, 0x4b8a35, H()); return v; },
  shark: () => { const c = 0x6f9fd8, v = hood(mini({ shirt: [c, {}] }), c, {}); v.box(-1, 15, -3, 2, 4, 3, c, H()).box(-1, 15, -4, 2, 2, 1, c, H()); for (const x of [-4, -2, 0, 2]) v.set(x, 13, 4, W, H()).set(x + 1, 13, 4, c, H()); v.box(-1, 3, -5, 2, 4, 2, c); return v; },
};
export const SKINS = Object.keys(SKIN);
export const TINTED_SKINS = ['cap', 'cat', 'bunny', 'dino', 'knight', 'wizard', 'ninja', 'robot', 'dwarf', 'goblin', 'king', 'witch', 'kid', 'girl'];

// ————————————————— 变身箱的“怪鸟”：六个可换部位 —————————————————
export const MORPH_PARTS = ['crest', 'beak', 'wing', 'tail', 'feet', 'belly'];
export const MORPH_STYLES = 3;
export const morphBody = color => {
  const [a, b] = TINT[color], v = new Vox();
  v.box(-5, 3, -5, 10, 8, 9, rough(a, a)).box(-4, 11, -2, 8, 6, 7, a).box(-4, 3, -5, 8, 1, 8, b);
  for (const x of [-3, 1]) { v.box(x, 13, 4, 2, 3, 1, K); v.set(x, 15, 4, W); }
  return v;
};
/** 该部位是否有副色块（决定双色外观是否真的看得出来） */
export const morphDuo = (part, style) => part !== 'belly' || style === 1;
export function morphPart(part, style, color, color2) {
  const [a, b0, c0] = TINT[color], [b, c] = color2 ? [TINT[color2][0], TINT[color2][0]] : [b0, c0], v = new Vox();
  if (part === 'crest') {
    if (style === 0) v.box(-1, 17, -2, 2, 2, 7, a).box(-1, 19, 3, 2, 1, 2, a).box(-1, 19, 0, 2, 2, 2, a).box(-1, 19, -2, 2, 1, 1, b);
    if (style === 1) v.box(-3, 17, 0, 1, 3, 1, b).box(2, 17, 0, 1, 3, 1, b).box(-4, 20, -1, 3, 3, 3, a).box(1, 20, -1, 3, 3, 3, a);
    if (style === 2) v.box(-4, 17, -2, 8, 2, 6, a).box(-3, 19, -1, 6, 1, 4, c).box(-4, 17, 4, 8, 1, 3, b);
  } else if (part === 'beak') {
    if (style === 0) v.box(-2, 11, 5, 4, 2, 2, a).box(-1, 11, 7, 2, 2, 2, a).box(-1, 10, 5, 2, 1, 2, b);
    if (style === 1) v.box(-3, 12, 5, 6, 1, 4, a).box(-3, 11, 5, 6, 1, 3, b);
    if (style === 2) v.box(-2, 11, 5, 4, 3, 2, a).box(-1, 9, 7, 2, 4, 1, a).box(-2, 13, 5, 4, 1, 2, c);
  } else if (part === 'wing') {
    for (const s of [-1, 1]) {
      const x = q => (s < 0 ? -6 - q : 5 + q);
      if (style === 0) v.box(x(0), 5, -4, 1, 5, 7, a).box(x(1), 6, -5, 1, 4, 5, b);
      if (style === 1) for (let i = 0; i < 4; i++) v.box(x(i), 7 + i, -4, 1, 4 - (i > 2 ? 1 : 0), 6 - i, i % 2 ? b : a);
      if (style === 2) for (let i = 0; i < 3; i++) v.box(x(0), 4 + i * 2, -5 + i, 1, 2, 7 - i, [b, a, c][i]).box(x(1), 4 + i * 2, -5 + i, 1, 1, 3, a);
    }
  } else if (part === 'tail') {
    if (style === 0) v.box(-1, 7, -8, 2, 5, 3, a).box(-3, 9, -9, 2, 6, 2, b).box(1, 9, -9, 2, 6, 2, c);
    if (style === 1) v.box(-1, 6, -8, 2, 2, 3, a).box(-1, 8, -10, 2, 5, 2, a).box(-1, 12, -9, 2, 2, 4, b);
    if (style === 2) for (let i = -3; i <= 3; i++) v.box(i * 2 - 1, 6 + (3 - Math.abs(i)) * 2, -7, 2, 5, 2, i % 2 ? b : a).box(i * 2 - 1, 10 + (3 - Math.abs(i)) * 2, -7, 2, 1, 2, c);
  } else if (part === 'feet') {
    for (const x of [-4, 1]) {
      if (style === 0) v.box(x + 1, 1, -1, 1, 2, 1, a).box(x, 0, -1, 1, 1, 4, a).box(x + 2, 0, -1, 1, 1, 4, a).box(x + 1, 0, -2, 1, 1, 2, b);
      if (style === 1) v.box(x, 0, -2, 3, 3, 3, a).box(x, 0, 1, 3, 2, 3, a).box(x, 0, -2, 3, 1, 6, b);
      if (style === 2) v.box(x + 1, 1, -1, 1, 2, 1, b).box(x, 0, -1, 3, 1, 3, a).box(x - 1, 0, 2, 5, 1, 2, a);
    }
  } else if (part === 'belly') {
    if (style === 0) v.box(-3, 4, 4, 6, 6, 1, a).box(-2, 3, 4, 4, 1, 1, a);
    if (style === 1) for (let i = 0; i < 3; i++) v.box(-4, 4 + i * 2, 4, 8, 1, 1, a).box(-4, 5 + i * 2, 4, 8, 1, 1, c);
    if (style === 2) v.box(-3, 7, 4, 2, 2, 1, a).box(1, 7, 4, 2, 2, 1, a).box(-3, 6, 4, 6, 2, 1, a).box(-2, 5, 4, 4, 1, 1, a).box(-1, 4, 4, 2, 1, 1, a);
  }
  return v;
}
