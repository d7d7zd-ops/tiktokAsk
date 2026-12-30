/**
 * 玩家头像。真实接口在事件里带上 avatar（头像网址）就显示真头像；没有时按 uniqueId 画一张固定的模拟头像。
 * photo(id) 返回 64×64 画布；photoEl(id) 返回可放进页面的副本，真头像加载完会自动换上。
 */
const N = 64, MAX = 1200, memo = new Map(), urls = new Map();
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
const SKY = [['#ffd36e', '#ff7a59'], ['#8fe3ff', '#3f7bff'], ['#c9f29b', '#2fa56a'], ['#ffc1dc', '#e0508f'], ['#d8c6ff', '#7650d8'], ['#f4f0e6', '#b9a88c'], ['#ff9d7a', '#7c2f6e'], ['#9ff0dc', '#1f8a93'], ['#5b6b8f', '#1d2340']];
const FACE = ['#ffdcc0', '#f2bd93', '#d79a6b', '#a86f45', '#74482c'], HAIR = ['#1f1a24', '#4a2c1c', '#8d5428', '#e0b04e', '#c9452e', '#d98bd0', '#6f7f99', '#f3ead6'], CLOTH = ['#ffffff', '#23263a', '#e8423f', '#2f7be0', '#f2b41f', '#39a35c', '#8a55d6'];
const PET = [...'🐶🐱🦊🐼🐨🦁🐸🐵🐧🦄🐳🦋🌸🌻🌵🍓🍉🍕🍩🧋⚽🏀🎸🎧🚗🚀🌈🌙🔥👾🤖🎃'];
function mock(g, id) {
  const h = hash(id), pick = (a, k) => a[(h >>> k) % a.length], [a, b] = pick(SKY, 3), bg = g.createLinearGradient(0, 0, 20, N); bg.addColorStop(0, a); bg.addColorStop(1, b); g.fillStyle = bg; g.fillRect(0, 0, N, N);
  if (h % 5 < 2) { g.font = '46px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(pick(PET, 9), N / 2, N / 2 + 4); return; }
  const skin = pick(FACE, 7), hair = pick(HAIR, 11), long = (h >>> 15) & 1, el = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  if (long) { el(32, 32, 21, 23, hair); g.fillRect(11, 32, 42, 24); } el(32, 68, 27, 19, pick(CLOTH, 17)); g.fillStyle = skin; g.fillRect(26, 42, 12, 12); el(32, 31, 15, 18, skin);
  g.fillStyle = hair; g.beginPath(); g.ellipse(32, 24, 18, 16, 0, Math.PI, 0); if ((h >>> 19) & 1) g.quadraticCurveTo(40, 14, 14, 26); else g.quadraticCurveTo(32, 18, 14, 26); g.fill();
  for (const x of [26, 38]) el(x, 32, 2.4, 3, '#241a2c'); if ((h >>> 21) % 3 === 0) { g.strokeStyle = '#241a2c'; g.lineWidth = 2.4; for (const x of [25, 39]) { g.beginPath(); g.arc(x, 32, 6, 0, 7); g.stroke(); } } if ((h >>> 21) % 5 === 1) { g.fillStyle = '#17131f'; g.fillRect(18, 27, 12, 8); g.fillRect(34, 27, 12, 8); g.fillRect(28, 28, 8, 3); }
  g.strokeStyle = '#a03c3c'; g.lineWidth = 2.4; g.beginPath(); g.arc(32, 38, 5.5, 0.3, 2.84); g.stroke();
}
function load(id, c, url) {
  const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => {
    if (urls.get(id) !== url) return; const s = Math.min(im.naturalWidth, im.naturalHeight), g = c.getContext('2d'); g.clearRect(0, 0, N, N); g.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, N, N);
    for (const e of document.querySelectorAll('canvas.ph')) if (e.dataset.id === String(id)) e.getContext('2d').drawImage(c, 0, 0);
  }; im.src = url;
}
export function photo(id) {
  let c = memo.get(id); if (c) return c; c = document.createElement('canvas'); c.width = c.height = N; mock(c.getContext('2d'), id); if (memo.size >= MAX) memo.delete(memo.keys().next().value); memo.set(id, c); if (urls.has(id)) load(id, c, urls.get(id)); return c;
}
export function setPhoto(id, url) { if (!/^https?:|^data:image\//.test(url || '') || urls.get(id) === url) return; urls.set(id, url); if (memo.has(id)) load(id, memo.get(id), url); }
export function photoEl(id, cls = '') { const c = document.createElement('canvas'); c.width = c.height = N; c.className = ('ph ' + cls).trim(); c.dataset.id = id; c.getContext('2d').drawImage(photo(id), 0, 0); return c; }
