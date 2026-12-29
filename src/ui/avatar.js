import * as THREE from 'three';
import { SKIN } from '../vox/creatures.js';
import { TINT } from '../vox/palette.js';
import { PAIR } from '../vox/assets.js';

/** 把方块小人从正面投影成像素头像，和场上的模型同源 */
const memo = new Map();
export function avatar(skin, color) {
  const k = skin + ':' + color; if (memo.has(k)) return memo.get(k); const front = new Map(); let x0 = 99, x1 = -99, y1 = 0; const a = new THREE.Color(), b = new THREE.Color();
  for (const v of SKIN[skin]().m.values()) { const id = v.x + ',' + v.y, o = front.get(id); if (!o || v.z > o.z) front.set(id, v); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y); }
  const c = document.createElement('canvas'); c.width = x1 - x0 + 3; c.height = y1 + 3; const g = c.getContext('2d');
  g.fillStyle = '#1c1533'; for (const v of front.values()) g.fillRect(v.x - x0, y1 - v.y, 3, 3);
  for (const v of front.values()) { a.set(v.c); if (v.t === 1) a.multiply(b.set(TINT[color][0])); if (v.t === 2) a.multiply(b.set(PAIR[color])); g.fillStyle = '#' + a.getHexString(); g.fillRect(v.x - x0 + 1, y1 - v.y + 1, 1, 1); }
  if (memo.size > 400) memo.delete(memo.keys().next().value); memo.set(k, c); return c;
}
