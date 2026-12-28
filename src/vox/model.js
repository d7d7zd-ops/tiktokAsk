import * as THREE from 'three';

/** 体素模型构建器。每个体素: {x,y,z,c颜色,g自发光,p肢体编号,t染色槽} */
const key = (x, y, z) => (x + 512) | ((y + 512) << 10) | ((z + 512) << 20);
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const _c = new THREE.Color();

export class Vox {
  constructor() { this.m = new Map(); }
  set(x, y, z, c, o) {
    this.m.set(key(x, y, z), { x, y, z, c, g: o?.g || 0, p: o?.p || 0, t: o?.t || 0 });
    return this;
  }
  has(x, y, z) { return this.m.has(key(x, y, z)); }
  get(x, y, z) { return this.m.get(key(x, y, z)); }
  del(x, y, z) { this.m.delete(key(x, y, z)); return this; }
  /** c 可以是颜色或 (x,y,z)=>颜色|null */
  box(x, y, z, w, h, d, c, o) {
    const fn = typeof c === 'function';
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) {
      const col = fn ? c(i, j, k) : c;
      if (col !== null && col !== undefined) this.set(i, j, k, col, o);
    }
    return this;
  }
  cut(x, y, z, w, h, d) {
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) this.del(i, j, k);
    return this;
  }
  ball(cx, cy, cz, rx, ry, rz, c, o) {
    const fn = typeof c === 'function';
    for (let i = Math.floor(cx - rx); i <= cx + rx; i++) for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let k = Math.floor(cz - rz); k <= cz + rz; k++) {
      const a = (i - cx) / rx, b = (j - cy) / ry, d = (k - cz) / rz;
      if (a * a + b * b + d * d <= 1.02) { const col = fn ? c(i, j, k) : c; if (col != null) this.set(i, j, k, col, o); }
    }
    return this;
  }
  cyl(cx, y, cz, r, h, c, o) {
    const fn = typeof c === 'function', R = Math.ceil(r);
    for (let i = Math.floor(cx - R); i <= cx + R; i++) for (let k = Math.floor(cz - R); k <= cz + R; k++) {
      if ((i - cx) ** 2 + (k - cz) ** 2 <= r * r + 0.3) for (let j = y; j < y + h; j++) { const col = fn ? c(i, j, k) : c; if (col != null) this.set(i, j, k, col, o); }
    }
    return this;
  }
  add(v, dx = 0, dy = 0, dz = 0, o) {
    for (const q of v.m.values()) this.set(q.x + dx, q.y + dy, q.z + dz, q.c, o ? { ...q, ...o } : q);
    return this;
  }
  bounds() {
    let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (const v of this.m.values()) {
      a[0] = Math.min(a[0], v.x); a[1] = Math.min(a[1], v.y); a[2] = Math.min(a[2], v.z);
      b[0] = Math.max(b[0], v.x + 1); b[1] = Math.max(b[1], v.y + 1); b[2] = Math.max(b[2], v.z + 1);
    }
    return { a, b };
  }
  /**
   * 仅输出暴露面；逐顶点 AO 烘焙进顶点色；uv 供着色器做倒角。
   * anchor: 'bottom' 底面中心 | 'center' 几何中心 | [x,y,z] 指定原点
   */
  geo({ s = 1, anchor = 'bottom', jitter = 0.05, ao = 0.2 } = {}) {
    const { a, b } = this.bounds();
    const o = Array.isArray(anchor) ? anchor
      : [(a[0] + b[0]) / 2, anchor === 'center' ? (a[1] + b[1]) / 2 : a[1], (a[2] + b[2]) / 2];
    const P = [], N = [], K = [], U = [], G = [], L = [], T = [], I = [];
    const occ = (x, y, z) => (this.m.has(key(x, y, z)) ? 1 : 0);
    for (const v of this.m.values()) {
      const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453;
      const j = 1 + (h - Math.floor(h) - 0.5) * 2 * jitter;
      _c.setHex(v.c);
      for (let di = 0; di < 6; di++) {
        const D = DIRS[di];
        if (occ(v.x + D[0], v.y + D[1], v.z + D[2])) continue;
        const ax = di >> 1, ua = (ax + 1) % 3, va = (ax + 2) % 3;
        const base = P.length / 3, aos = [];
        for (let q = 0; q < 4; q++) {
          const uu = q === 1 || q === 2 ? 1 : 0, vv = q >= 2 ? 1 : 0;
          const p = [v.x, v.y, v.z];
          p[ax] += D[ax] > 0 ? 1 : 0; p[ua] += uu; p[va] += vv;
          P.push((p[0] - o[0]) * s, (p[1] - o[1]) * s, (p[2] - o[2]) * s);
          N.push(D[0], D[1], D[2]);
          const n = [v.x + D[0], v.y + D[1], v.z + D[2]];
          const n1 = n.slice(), n2 = n.slice(), n3 = n.slice();
          n1[ua] += uu ? 1 : -1; n2[va] += vv ? 1 : -1;
          n3[ua] += uu ? 1 : -1; n3[va] += vv ? 1 : -1;
          const s1 = occ(...n1), s2 = occ(...n2);
          const k = s1 && s2 ? 3 : s1 + s2 + occ(...n3);
          aos.push(k);
          const f = v.g ? 1 : (1 - k * ao) * j;
          K.push(_c.r * f, _c.g * f, _c.b * f);
          U.push(uu, vv); G.push(v.g); L.push(v.p); T.push(v.t);
        }
        const flip = aos[0] + aos[2] > aos[1] + aos[3];
        const idx = flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3];
        if (D[ax] < 0) idx.reverse();
        for (const i of idx) I.push(base + i);
      }
    }
    const g = new THREE.BufferGeometry();
    const at = (n, arr, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(arr, k));
    at('position', P, 3); at('normal', N, 3); at('color', K, 3); at('aUv', U, 2);
    at('aGlow', G, 1); at('aPart', L, 1); at('aTint', T, 1);
    g.setIndex(I);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  /** 供散架特效使用：表面体素的局部坐标与颜色 */
  bricks({ s = 1, anchor = 'bottom' } = {}) {
    const { a, b } = this.bounds();
    const o = Array.isArray(anchor) ? anchor
      : [(a[0] + b[0]) / 2, anchor === 'center' ? (a[1] + b[1]) / 2 : a[1], (a[2] + b[2]) / 2];
    const out = [];
    for (const v of this.m.values()) {
      if (DIRS.every(d => this.has(v.x + d[0], v.y + d[1], v.z + d[2]))) continue;
      out.push({ x: (v.x + 0.5 - o[0]) * s, y: (v.y + 0.5 - o[1]) * s, z: (v.z + 0.5 - o[2]) * s, c: v.c });
    }
    return out;
  }
}

/** 像素图 → 有厚度、边缘收薄的立体图标 */
export function fromPixels(rows, pal, { depth = 2, puff = 1, mirror = false } = {}) {
  const R = rows.map(r => (mirror ? r + [...r].reverse().join('') : r));
  const H = R.length, v = new Vox();
  const at = (x, y) => { const ch = R[y]?.[x]; return ch && ch !== '.' && ch !== ' ' ? ch : null; };
  for (let y = 0; y < H; y++) for (let x = 0; x < R[y].length; x++) {
    const ch = at(x, y); if (!ch) continue;
    const e1 = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
    const e2 = e1 || !at(x - 2, y) || !at(x + 2, y) || !at(x, y - 2) || !at(x, y + 2);
    const k = e1 ? 0 : e2 ? puff : puff * 2;
    const c = pal[ch]; if (c === undefined) throw new Error('palette ' + ch);
    const o = pal.glow?.includes(ch) ? { g: 1 } : undefined;
    for (let z = -k; z < depth + k; z++) v.set(x, H - 1 - y, z, c, o);
  }
  return v;
}
