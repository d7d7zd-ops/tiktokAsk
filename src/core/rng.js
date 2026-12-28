// 可复现随机数 (sfc32)。整场直播共用一个种子，便于回放与排查。
export class Rng {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    let h = this.seed ^ 0x9e3779b9;
    const mix = () => {
      h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
      h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
      return (h ^= h >>> 15) >>> 0;
    };
    this.a = mix(); this.b = mix(); this.c = mix(); this.d = 1;
    for (let i = 0; i < 12; i++) this.next();
  }
  next() {
    const t = (this.a + this.b + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  f(a = 0, b = 1) { return a + this.next() * (b - a); }
  /** 整数，闭区间 */
  i(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  sample(arr, n) { return this.shuffle(arr).slice(0, n); }
  weighted(weights) {
    let s = 0; for (const w of weights) s += w;
    let x = this.next() * s;
    for (let i = 0; i < weights.length; i++) if ((x -= weights[i]) < 0) return i;
    return weights.length - 1;
  }
}
/** 仅用于表现层（粒子等），不影响题目结果 */
export const fx = new Rng(20240607);
