import { clamp } from '../core/ease.js';
/** 全员点赞：进度条满 → 存一次“再看一次题目”，由导演在抢台期间兑现（每题最多一次） */
export class Likes {
  constructor(G) { this.G = G; this.n = 0; this.goal = 600; this.stock = 0; }
  receive(e) {
    const k = clamp(e.likeCount | 0 || 1, 1, 999), { hud, audio, dir } = this.G; this.n += k; hud.like(k); let full = false;
    while (this.n >= this.goal) { this.n -= this.goal; if (this.stock < 3) this.stock++; full = true; }
    if (full) { hud.likeFull(); audio.play('jackpot'); } void dir;
  }
}
