export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
/** t 在 [a,b] 内的归一化进度 */
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = x => x * x * (3 - 2 * x);
export const inQ = x => x * x;
export const outQ = x => 1 - (1 - x) * (1 - x);
export const outC = x => 1 - (1 - x) ** 3;
export const inOut = x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const outBack = x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
export const outElastic = x => x === 0 || x === 1 ? x : 2 ** (-9 * x) * Math.sin((x * 9 - 0.75) * (TAU / 3)) + 1;
export const outBounce = x => {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};
/** 0→1→0 抛物线 */
export const arc = x => 4 * x * (1 - x);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** 抽帧：把连续时间量化成 fps 帧，做定格动画感 */
export const step = (t, fps = 14) => Math.floor(t * fps) / fps;
