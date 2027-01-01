import * as THREE from 'three';
import { Vox } from './model.js';
import { MAT } from './material.js';
import { TINT, C } from './palette.js';
import { itemVox } from './items.js';
import { CRE, SKIN, hatOn, slimeVox, morphPart, morphBody } from './creatures.js';
import { textVox } from './font.js';

const cache = new Map();
/** 题目外观上万种，几何体按最近使用淘汰，长时间直播显存不涨。dispose 后若仍在场景里，three 会自动重传 */
const LRU = 700, lru = new Map();
const touch = (id, g) => { lru.delete(id); lru.set(id, g); if (lru.size > LRU) { const [old, og] = lru.entries().next().value; lru.delete(old); cache.delete(old); og.dispose(); } return g; };
const mul = (a, b) => {
  const f = s => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255) << s;
  return f(16) | f(8) | f(0);
};
/** 小人的副色（裤子/头发）由主色推导，保证同一引用总是同一造型 */
export const PAIR = { red: 0x3b4a86, orange: 0x4a3a78, yellow: 0x8a4a35, green: 0x5b3a2a, cyan: 0x3a3450, blue: 0xe9b04a, purple: 0x2f2a55, pink: 0x7a3f8f };

/**
 * 资源引用字符串 → Vox。题目逻辑只存字符串，表现层负责实体化。
 *  item:apple:red | cre:sheep | slime:red:crown | skin:cat:red | part:crest:0:red | body:red | block:red | txt:12:red
 */
export function voxOf(ref) {
  const [k, a, b, c, d] = ref.split(':');
  switch (k) {
    case 'item': return itemVox(a, b, c);
    case 'cre': return b ? hatOn(CRE[a](), a, b) : CRE[a]();
    case 'slime': return slimeVox(a, b, c);
    case 'part': return morphPart(a, +b, c, d);
    case 'body': return morphBody(a);
    case 'block': { const [m, , l] = TINT[a]; if (b) { const m2 = TINT[b][0]; return new Vox().box(0, 0, 0, 3, 3, 3, (x, y, z) => ((x === 1) + (y === 1) + (z === 1) === 2 ? m2 : m)); } return new Vox().box(0, 0, 0, 3, 3, 3, (x, y, z) => (x === 0 && y === 2 && z === 2 ? l : m)); }
    case 'unit': return new Vox().box(0, 0, 0, 1, 1, 1, TINT[a] ? TINT[a][0] : +a);
    case 'txt': return textVox(a, b ? (TINT[b] ? TINT[b][0] : +b) : 0xffffff, { depth: 2, edge: c === 'edge' ? 0x2a2140 : null });
    case 'skin': {
      const v = SKIN[a](), t1 = TINT[b][0], t2 = PAIR[b];
      for (const q of v.m.values()) { if (q.t === 1) q.c = mul(q.c, t1); if (q.t === 2) q.c = mul(q.c, t2); q.t = 0; }
      return v;
    }
  }
  throw new Error('ref ' + ref);
}
const originOf = ref => (/^(cre|slime|skin|body)/.test(ref) ? [0, 0, 0] : 'center');
/** 归一化几何：高度(或最大边)=1，再由 scale 控制 */
export function geoOf(ref, fit = 'h') {
  const id = ref + '|' + fit; let g = cache.get(id);
  if (!g) {
    const v = voxOf(ref), { a, b } = v.bounds();
    const w = b[0] - a[0], hat = fit === 'h' && /^cre:\w+:/.test(ref) ? voxOf(ref.split(':').slice(0, 2).join(':')).bounds() : { a, b }, h = hat.b[1] - hat.a[1], // 戴帽不缩小身体
      d = b[2] - a[2];
    const s = 1 / (fit === 'h' ? h : fit === 'raw' ? 1 : Math.max(w, h, fit === 'max3' ? d : 0));
    g = v.geo({ s, anchor: originOf(ref) });
    g.userData.w = w * s; g.userData.h = h * s; g.userData.s = s;
    cache.set(id, g);
  }
  return touch(id, g);
}
export function mesh(ref, size = 1, { fit = 'h', mat = MAT.vox, shadow = true } = {}) {
  const m = new THREE.Mesh(geoOf(ref, fit), mat);
  m.scale.setScalar(size); m.castShadow = shadow; m.receiveShadow = shadow; m.userData.ref = ref;
  return m;
}
export function geoCached(id, build) {
  let g = cache.get(id); if (!g) cache.set(id, (g = build())); return id.startsWith('raw|') ? touch(id, g) : g;
}
/** 任意体素模型 → Mesh，按 id 缓存 */
export function vmesh(id, build, opt = {}, mat = MAT.vox) {
  const m = new THREE.Mesh(geoCached(id, () => build().geo(opt)), mat);
  m.castShadow = m.receiveShadow = true; return m;
}

// ————————————————— 选项全息 / 气泡 token —————————————————
/** 选项描述（纯数据，可序列化 → 也是去重账本的键）:
 *  {k:'num',n,ref}  {k:'one',ref}  {k:'set',refs}  {k:'cells',cells,color}  {k:'corner',i,color}  */
/** 拼块配色：'red' 纯色，'red:blue' 棋盘双色 */
export const cellColor = (color, p) => { const c = color.split(':'); return c[(p[0] + p[1] + p[2] + 9) % 2] || c[0]; };
export function buildOption(o, H = 3.4, mat = MAT.holo) {
  const g = new THREE.Group(); g.userData.spin = true;
  const row = (list, gap) => {
    const ws = list.map(m => m.geometry.userData.w * m.scale.x), W = ws.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
    let x = -W / 2; list.forEach((m, i) => { m.position.x = x + ws[i] / 2; x += ws[i] + gap; g.add(m); });
    return W;
  };
  const ctr = (m, h) => { if (Array.isArray(originOf(m.userData.ref))) m.position.y = -h / 2; return m; };
  if (o.k === 'num') {
    const a = ctr(mesh(o.ref, H * 0.62, { fit: 'max', mat }), H * 0.62), t = mesh(`txt:${o.n}:0xffffff:edge`, H * 0.94, { mat });
    row([a, t], H * 0.1); g.userData.spin = false;
  } else if (o.k === 'one') {
    const h = H * (/^(slime|cre)/.test(o.ref) ? 0.7 : 0.88); g.add(ctr(mesh(o.ref, h, { fit: 'max', mat }), h));
  } else if (o.k === 'set') {
    const h = o.refs.length > 3 ? H * 0.56 : H * 0.66;
    const ms = o.refs.map(r => ctr(mesh(r, h, { fit: 'max', mat }), h));
    if (o.refs.length > 3) {
      const g2 = new THREE.Group(), up = ms.slice(0, 2), dn = ms.slice(2);
      row(up, H * 0.06); up.forEach(m => (m.position.y += h * 0.56)); g2.add(...up);
      row(dn, H * 0.06); dn.forEach(m => (m.position.y -= h * 0.56)); g2.add(...dn); g.add(g2);
    } else row(ms, H * 0.06);
    g.userData.spin = false;
  } else if (o.k === 'cells') {
    const s = H * 0.3, c = [0, 1, 2].map(i => { const v = o.cells.map(p => p[i]); return (Math.min(...v) + Math.max(...v)) / 2; });
    const inner = new THREE.Group();
    for (const p of o.cells) {
      const m = mesh(`unit:${cellColor(o.color, p)}`, s * 0.98, { fit: 'raw', mat });
      m.position.set((p[0] - c[0]) * s, (p[1] - c[1]) * s, (p[2] - c[2]) * s); inner.add(m);
    }
    if (o.q) inner.quaternion.set(...o.q);
    g.add(inner);
  } else if (o.k === 'morph') {
    // 灰色身体 + 高亮部位
    const all = [['body', 'body:grey'], ...o.parts.map(p => [p[0], `part:${p[0]}:${p[1]}:${p[0] === o.part ? p[2] : 'grey'}`])];
    const s = H / 19;
    for (const [, r] of all) { const m = vmesh('raw|' + r, () => voxOf(r), { anchor: [0, 10, 0] }, mat); m.scale.setScalar(s); g.add(m); }
    g.userData.spin = false; g.userData.sway = true;
  } else if (o.k === 'corner') {
    const s = H * 0.46, inner = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const on = i === o.i, m = mesh(on ? o.item : `unit:${o.color}`, on ? s * 0.95 : s * 0.9, { fit: on ? 'max' : 'raw', mat: on ? mat : MAT.tintB });
      m.position.set((i & 1 ? 0.5 : -0.5) * s, (i & 2 ? 0.5 : -0.5) * s, (i & 4 ? 0.5 : -0.5) * s); inner.add(m);
      if (!on) m.renderOrder = 3;
    }
    inner.rotation.y = CUBE_YAW; g.add(inner); g.userData.spin = false;
  }
  return g;
}
export const CUBE_YAW = -0.5;
/** 白底黑框像素提问气泡 */
export function buildBubble(tokens) {
  const g = new THREE.Group(), H = 1.75, list = [];
  for (const t of tokens) {
    const m = t.length === 1 ? mesh(`txt:${t}:0x2a2140`, H * 0.74) : mesh(t, H, { fit: 'max' });
    m.castShadow = false; if (/^(cre|slime|skin|body)/.test(t)) m.position.y = -H / 2;
    list.push(m);
  }
  const ws = list.map(m => m.geometry.userData.w * m.scale.x), gap = 0.32, W = ws.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
  const px = 0.2, w = Math.ceil((W / px + 5) / 2) * 2, h = 12;
  const panel = vmesh(`bub${w}`, () => {
    const v = new Vox();
    v.box(0, 1, 0, w, h - 2, 2, C.ink).box(1, 0, 0, w - 2, h, 2, C.ink).box(1, 1, 1, w - 2, h - 2, 1, 0xffffff);
    for (const [x, y] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) v.set(x, y, 1, C.ink);
    const m = w / 2; v.box(m - 2, -1, 0, 4, 1, 2, C.ink).box(m - 1, -2, 0, 2, 1, 2, C.ink).box(m - 1, -1, 1, 2, 1, 1, 0xffffff).box(m - 1, 0, 1, 2, 1, 1, 0xffffff);
    return v;
  }, { s: px, anchor: [w / 2, h / 2, 0], jitter: 0.01, ao: 0 });
  panel.material = BUBBLE_MAT; panel.castShadow = false;
  g.add(panel);
  let x = -W / 2; list.forEach((m, i) => { m.position.x = x + ws[i] / 2; m.position.z = 0.75; x += ws[i] + gap; g.add(m); });
  return g;
}
import { makeVox } from './material.js';
const BUBBLE_MAT = makeVox({ roughness: 0.6, bevel: 0.1 });
BUBBLE_MAT.userData.u.uAdd.value.setRGB(0.05, 0.05, 0.055);
