import { photo } from './photo.js';
import { clamp } from '../core/ease.js';

/**
 * 头顶的头像牌和名字，全部画在一张画布上。
 *   ≤20 人：头像和名字都常驻    ≤80 人：头像常驻，名字给前三名和刚发弹幕的人    更多：头像只给前三名、送过礼的、连对的、刚发弹幕的
 * 同一处挤不下时每 5 秒轮换露脸的人；重要的人永远优先。平台上的答案图标是禁区，头像挡住时往下让，让不开就不画。最新发弹幕的人（sure）一定画出来。
 */
export const FEW = 20, MANY = 80; const CAP = 28, NAMES = 10, CALLS = 8, TURN = 5, TOP = 0.46, SPAN = 0.46, RIM = ['#2a2140', '#ffc53d', '#dbe5f7', '#e0905a'];
const over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** 决定谁有头像、谁有名字，按重要程度排好序（纯逻辑，便于测试） */
export function choose(list, t) {
  const late = list.map(p => p.callT || 0).filter(x => x > t).sort((a, b) => b - a)[CALLS - 1] || 0, n = list.length, turn = Math.floor(t / TURN), out = [];
  list.forEach((p, i) => {
    if (p.state === 'dead') return; const call = ((p.callT || 0) > t && p.callT >= late) || (p.tagT || 0) > t, top = p.rank > 0 && p.rank <= 3, vip = call || top || p.you; if (n > MANY && !vip && !(p.shield > 0 || p.lead || p.flags > 0 || p.pass > 0 || p.hot)) return;
    out.push({ p, call, vip, name: vip || n <= FEW, s: (p.you ? 4000 : 0) + (top ? 3000 - p.rank : 0) + (call ? 2000 + (p.callT || 0) - t : 0) + (p.state === 'ghost' ? 0 : 100) + (i * 37 + turn * 41) % 97 });
  });
  out.sort((a, b) => b.s - a.s); if (n > FEW) { let c = 0; for (const o of out) if (o.call && !o.p.you && ++c > CALLS) { o.call = false; o.name = o.vip = o.p.rank > 0 && o.p.rank <= 3; } } const last = out.filter(o => o.call && o.p.callT > t).sort((a, b) => b.p.callT - a.p.callT)[0]; if (last) { last.sure = true; out.splice(out.indexOf(last), 1); out.unshift(last); } let k = 0; for (const o of out) if (o.name && n > FEW && ++k > NAMES) o.name = false; return n > MANY ? out.slice(0, CAP) : out;
}
export class Signs {
  constructor(root) { const c = (this.c = document.createElement('canvas')); c.className = 'signs'; c.style.cssText = `left:0;top:${TOP * 100}%;width:100%;height:${SPAN * 100}%`; root.append(c); this.g = c.getContext('2d'); this.t = 0; this.shown = new Set(); }
  clear() { if (this.on) { this.on = false; this.g.clearRect(0, 0, this.c.width, this.c.height); } for (const p of this.shown) p.signA = 0; this.shown.clear(); }
  update(t, W, H, list, head, keep = []) {
    const d = Math.min(2, devicePixelRatio || 1), cw = Math.round(W * d), ch = Math.round(H * SPAN * d); if (this.c.width !== cw || this.c.height !== ch) { this.c.width = cw; this.c.height = ch; }
    const g = this.g, u = cw / 1080, dt = clamp(t - this.t, 0, 1), n = list.length, base = n <= FEW ? 60 : n <= MANY ? 46 : 42, o = [0, 0], spots = [], bars = [], safe = keep.map(k => ({ x: k[0] * cw, y: (k[1] - TOP) * H * d, w: k[2] * cw, h: k[3] * H * d })), draw = [], live = new Set(); this.t = t; this.on = true; g.clearRect(0, 0, cw, ch); g.textBaseline = 'middle';
    for (const it of choose(list, t)) {
      const { p, call, vip, sure } = it, ghost = p.state === 'ghost', s = Math.round(base * (call ? 1.25 : p.crown ? 1.15 : 1) * (ghost && !vip ? 0.8 : 1) * u); head(p, o); const x = clamp(o[0] * cw, s * 0.6, cw - s * 0.6), y = (o[1] - TOP) * H * d, fs = Math.round((p.you ? 27 : 23) * u), bh = Math.round(fs * 1.35);
      let txt = '', bw = 0; if (it.name) { txt = (p.rank > 0 && p.rank <= 10 ? '#' + p.rank + ' ' : '') + (p.shield > 0 ? '♥' + p.shield + ' ' : '') + (p.pass > 0 ? '✓' + p.pass + ' ' : '') + (p.flags > 0 ? '⚑' + p.flags + ' ' : '') + (ghost && p.gs > 0 ? p.gs + '/2 ' : '') + p.name; g.font = this.font(fs); bw = this.width(p, txt, fs) + fs * 0.7; }
      // 名字撞了就往上挪一两格，还撞就只留头像
      let up = 0, bar = null; if (txt) for (let k = 0; k < 3; k++) { const b = { x: clamp(x - bw / 2, 0, cw - bw), y: y - bh - k * bh * 1.1, w: bw, h: bh }; if (!bars.some(q => over(q, b) > 0)) { bar = b; up = k * bh * 1.1; break; } }
      const box = { x: x - s / 2, y: Math.max(ch * 0.055, y - up - (bar ? bh : 0) - s), w: s, h: s }; if (bar) bar.y = box.y + s;
      const all = () => { const l = bar ? Math.min(bar.x, box.x) : box.x, r = bar ? Math.max(bar.x + bar.w, box.x + s) : box.x + s; return { x: l, y: box.y, w: r - l, h: s + (bar ? bh : 0) }; }; let block = false;
      for (const k of safe) if (over(k, all()) > s * s * 0.06) { const dy = k.y + k.h - box.y; if (sure || dy < s * 2.4 && (vip || dy < s * 0.7)) { box.y += dy; if (bar) bar.y += dy; } else block = true; } if (block) continue;
      const hit = spots.reduce((m, q) => Math.max(m, over(q, box) / Math.min(q.w * q.h, s * s)), 0); if (hit > (vip ? 0.45 : 0.12) && !p.you && !sure) continue; if (bars.some(q => over(q, box) > s * s * 0.05) && !p.you && !sure) continue; if (bar && (spots.some(q => over(q, bar) > bar.w * bh * 0.08) || bars.some(q => over(q, bar) > 0))) bar = null;
      spots.push(box); if (bar) bars.push(bar); live.add(p); p.signA = Math.min(1, (this.shown.has(p) ? p.signA || 0 : 0) + dt * 6); draw.push({ p, box, bar, txt, fs, call, ghost, vip, z: vip ? 1e4 + it.s : p.pos.z });
    }
    this.shown = live; draw.sort((a, b) => a.z - b.z);
    for (const { p, box, bar, txt, fs, call, ghost, vip } of draw) {
      const rim = p.you ? '#ffffff' : call && !p.crown ? '#7dff5a' : RIM[p.crown || 0], b = Math.max(2, Math.round((vip ? 5 : 4) * u)); g.globalAlpha = p.signA * (ghost && !vip ? 0.55 : 1);
      g.fillStyle = rim; g.fillRect(box.x - b, box.y - b, box.w + b * 2, box.h + b * 2); if (!bar) { g.fillRect(box.x + box.w / 2 - b * 1.5, box.y + box.h + b, b * 3, b); g.fillRect(box.x + box.w / 2 - b / 2, box.y + box.h + b * 2, b, b); }
      g.drawImage(photo(p.id), box.x, box.y, box.w, box.h);
      if (bar) { g.fillStyle = rim; g.fillRect(bar.x, bar.y, bar.w, bar.h); g.fillStyle = rim === RIM[0] ? '#ffffff' : '#2a2140'; g.font = this.font(fs); g.fillText(this.cut(p, txt), bar.x + fs * 0.35, bar.y + bar.h * 0.54); }
    } g.globalAlpha = 1;
  }
  font(s) { return `600 ${s}px "Pixelify Sans","PingFang SC","Microsoft YaHei",system-ui,sans-serif`; }
  /** 名字太长就截短；结果按文字缓存，免得每帧量 */
  cut(p, txt) { return p.lbK === txt ? p.lb : txt; }
  width(p, txt, fs) { const k = txt; if (p.lbK !== k || p.lbS !== fs) { p.lbK = k; p.lbS = fs; let s = [...txt]; const max = fs * 7.5; if (this.g.measureText(txt).width > max) { while (s.length > 1 && this.g.measureText(s.join('') + '…').width > max) s.pop(); p.lb = s.join('') + '…'; } else p.lb = txt; p.lbW = this.g.measureText(p.lb).width; } return p.lbW; }
}
