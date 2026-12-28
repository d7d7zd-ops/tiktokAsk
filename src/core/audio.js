/** 全合成 8-bit 音效 + 程序化 BGM，无外部素材 */
const N = (m) => 440 * 2 ** ((m - 69) / 12);
export class Audio8 {
  constructor() { this.on = true; this.ctx = null; this.bgm = 'calm'; this.beatT = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()); this.out = c.createGain(); this.out.gain.value = this.on ? 0.5 : 0;
    const cp = c.createDynamicsCompressor(); this.out.connect(cp); cp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.55; this.sfx.connect(this.out); this.mus = c.createGain(); this.mus.gain.value = 0.2; this.mus.connect(this.out);
    const b = (this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.next = c.currentTime + 0.1; this.i = 0; this.timer = setInterval(() => this.seq(), 60);
  }
  setOn(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? 0.5 : 0, this.ctx.currentTime, 0.05); }
  tone(f, d, { type = 'square', v = 0.2, to = null, at = 0, bus = this.sfx } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.02);
  }
  noise(d, { v = 0.25, f = 1200, to = 200, at = 0, type = 'lowpass', bus = this.sfx } = {}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(), q = c.createBiquadFilter(); s.buffer = this.nb; q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(q); q.connect(g); g.connect(bus); s.start(t, Math.random() * 0.4); s.stop(t + d + 0.02);
  }
  play(n, p = 0) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return; const T = (...a) => this.tone(...a), W = (...a) => this.noise(...a);
    const arp = (ns, st, d, o) => ns.forEach((m, i) => T(N(m), d, { ...o, at: i * st }));
    switch (n) {
      case 'pop': T(420, 0.09, { to: 900, v: 0.16 }); break; case 'blip': T(N(72 + (p || 0) * 3), 0.05, { v: 0.09 }); break; case 'drop': T(300, 0.1, { to: 120, type: 'triangle', v: 0.3 }); break;
      case 'eat': arp([72 + p, 79 + p], 0.05, 0.08, { v: 0.14 }); break; case 'jump': T(240, 0.18, { to: 620, v: 0.14 }); break; case 'jelly': T(170 / (p || 1) + 90, 0.14, { to: 80, type: 'sine', v: 0.3 }); break;
      case 'boom': W(0.5, { v: 0.5, f: 1800, to: 60 }); T(120, 0.35, { to: 35, type: 'triangle', v: 0.5 }); break; case 'smash': W(0.35, { v: 0.45, f: 2600, to: 120 }); T(90, 0.25, { to: 40, v: 0.3, type: 'triangle' }); break;
      case 'crumble': for (let i = 0; i < 9; i++) W(0.08, { v: 0.2, f: 900 + Math.random() * 1200, to: 200, at: i * 0.055 + Math.random() * 0.03 }); T(80, 0.5, { to: 30, type: 'triangle', v: 0.4 }); break;
      case 'chomp': W(0.12, { v: 0.4, f: 900, to: 100 }); T(140, 0.12, { to: 60, v: 0.3 }); break; case 'burp': T(95, 0.32, { to: 62, type: 'sawtooth', v: 0.25 }); break; case 'spring': T(160, 0.4, { to: 1100, type: 'triangle', v: 0.35 }); break;
      case 'slap': W(0.09, { v: 0.4, f: 3200, to: 600 }); break; case 'clang': T(1300, 0.16, { v: 0.1 }); T(1960, 0.22, { v: 0.07, type: 'triangle' }); W(0.05, { v: 0.2, f: 6000, to: 2000 }); break; case 'thud': T(110, 0.14, { to: 50, type: 'triangle', v: 0.45 }); break;
      case 'hurt': arp([64, 58, 52], 0.07, 0.1, { v: 0.16 }); break; case 'kick': W(0.07, { v: 0.35, f: 1500, to: 200 }); T(200, 0.09, { to: 70, v: 0.25 }); break; case 'punch': W(0.08, { v: 0.3, f: 1000, to: 150 }); T(150, 0.1, { to: 60, type: 'triangle', v: 0.35 }); break;
      case 'whoosh': W(0.28, { v: 0.14, f: 500, to: 2600, type: 'bandpass' }); break; case 'curtain': W(0.6, { v: 0.12, f: 500, to: 1800, type: 'bandpass' }); break; case 'shut': T(180, 0.12, { to: 70, v: 0.25 }); W(0.08, { v: 0.25, f: 900, to: 200 }); break;
      case 'off': T(400, 0.3, { to: 40, type: 'sawtooth', v: 0.16 }); break; case 'on': T(90, 0.12, { to: 600, v: 0.14 }); break; case 'gear': for (let i = 0; i < 5; i++) T(260 + i * 30, 0.04, { v: 0.08, at: i * 0.09 }); break; case 'ping': T(N(80 + (p % 8) * 2), 0.18, { type: 'triangle', v: 0.25 }); break;
      case 'rustle': W(0.12, { v: 0.1, f: 4200, to: 2000, type: 'highpass' }); break; case 'slip': T(500, 0.35, { to: 1500, type: 'sine', v: 0.2 }); break; case 'splash': W(0.4, { v: 0.35, f: 3000, to: 300 }); arp([60, 67, 72, 79], 0.04, 0.12, { v: 0.12 }); break; case 'roll': for (let i = 0; i < 12; i++) T(700 + (i % 3) * 90, 0.03, { v: 0.09, at: i * 0.105 + 0.25 }); break;
      case 'rewind': for (let i = 0; i < 8; i++) T(1200 - i * 90, 0.04, { v: 0.07, at: i * 0.04, type: 'sawtooth' }); break; case 'snap': T(900, 0.06, { v: 0.2 }); W(0.1, { v: 0.35, f: 2500, to: 300 }); arp([72, 79, 84], 0.05, 0.14, { v: 0.14 }); break;
      case 'count': T(N(67 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][p % 12]), 0.11, { v: 0.14 }); break; case 'win': arp([72, 76, 79, 84], 0.06, 0.16, { v: 0.14 }); break; case 'tada': arp([67, 72, 76, 79], 0.05, 0.14, { v: 0.12 }); break;
      case 'tick': T(p ? 1250 : 900, 0.05, { v: 0.16 }); break; case 'heart': T(72, 0.13, { to: 45, type: 'sine', v: 0.9 }); T(62, 0.13, { to: 40, type: 'sine', v: 0.7, at: 0.17 }); break; case 'lock': T(220, 0.1, { v: 0.2 }); T(165, 0.18, { v: 0.2, at: 0.1 }); break;
      case 'bridge': for (let i = 0; i < 4; i++) W(0.05, { v: 0.16, f: 1800, to: 500, at: i * 0.07 }); T(130, 0.1, { to: 70, type: 'triangle', v: 0.3, at: 0.3 }); break; case 'holo': arp([60, 64, 67, 71, 76], 0.04, 0.12, { type: 'triangle', v: 0.16 }); break; case 'revive': arp([64, 68, 71, 76, 80, 83, 88], 0.05, 0.16, { v: 0.12 }); break;
      case 'gift': arp([[76, 81], [72, 76, 81], [69, 76, 81, 85], [64, 71, 76, 80, 83], [60, 64, 67, 72, 76, 79, 84]][p], 0.05, 0.16, { v: 0.13 }); break;
      case 'wand': arp([79 + (p % 12), 86 + (p % 12), 91 + (p % 12)], 0.04, 0.12, { type: 'triangle', v: 0.2 }); break; case 'firework': W(0.4, { v: 0.3, f: 2600, to: 200 }); arp([88, 95, 91, 98], 0.05, 0.08, { v: 0.06 }); break;
      case 'grow': arp([60, 64, 67, 62, 66, 69, 64, 68, 71], 0.075, 0.1, { v: 0.16 }); break; case 'stomp': T(90, 0.35, { to: 28, type: 'triangle', v: 0.7 }); W(0.2, { v: 0.3, f: 700, to: 80 }); break;
      case 'mirror': arp([84, 80, 77, 84, 88, 92], 0.09, 0.3, { type: 'sine', v: 0.18 }); break; case 'glass': for (let i = 0; i < 8; i++) T(1800 + Math.random() * 2600, 0.12, { type: 'triangle', v: 0.1, at: i * 0.03 }); W(0.3, { v: 0.35, f: 8000, to: 2500, type: 'highpass' }); break;
      case 'zap': T(1400, 0.28, { to: 90, type: 'sawtooth', v: 0.22 }); W(0.25, { v: 0.35, f: 5000, to: 600 }); break; case 'love': W(0.6, { v: 0.45, f: 2200, to: 80 }); arp([60, 64, 67, 72, 76, 79, 84, 88], 0.05, 0.4, { type: 'triangle', v: 0.22 }); break;
      case 'siren': for (let i = 0; i < 4; i++) { T(520, 0.2, { to: 780, v: 0.1, at: i * 0.42 }); T(780, 0.2, { to: 520, v: 0.1, at: i * 0.42 + 0.21 }); } W(2.2, { v: 0.2, f: 300, to: 900, type: 'bandpass' }); break; case 'knock': W(0.1, { v: 0.4, f: 900 + p * 400, to: 120 }); T(110 + p * 40, 0.16, { to: 55, type: 'triangle', v: 0.5 }); break;
      case 'jackpot': W(0.5, { v: 0.45, f: 3000, to: 100 }); for (let i = 0; i < 18; i++) T(N(84 + [0, 4, 7, 12][i % 4]), 0.07, { v: 0.08, at: 0.12 + i * 0.07 }); break;
      case 'fanfare': arp([67, 67, 67, 72, 76, 72, 76, 79], 0.12, 0.24, { v: 0.16 }); arp([48, 48, 48, 52, 55, 52, 55, 60], 0.12, 0.24, { type: 'triangle', v: 0.3 }); break;
    }
  }
  /** 极简音序器：calm 演题 / rush 抢台 / none 处刑静场 */
  seq() {
    const c = this.ctx; if (!this.on || c.state !== 'running') { this.next = c.currentTime + 0.1; return; }
    while (this.next < c.currentTime + 0.15) {
      const party = this.bgm === 'party', rush = this.bgm === 'rush' || party, st = party ? 60 / 127.8 / 4 : rush ? 0.115 : 0.155, i = this.i++, at = Math.max(0, this.next - c.currentTime), bar = (i >> 4) % 4; this.next += st; if (this.bgm === 'none') continue;
      const root = [48, 45, 41, 43][bar], ch = [[0, 4, 7, 12], [0, 3, 7, 12], [0, 4, 7, 12], [0, 4, 7, 11]][bar], s = i & 15, o = { at, bus: this.mus };
      if (s % 4 === 0 || (rush && s % 2 === 0)) this.tone(N(root), st * 1.6, { ...o, type: 'triangle', v: 0.7 });
      if ([0, 3, 6, 8, 11, 14].includes(s)) this.tone(N(root + 24 + ch[(s * 5 + bar) % 4]), st * 1.3, { ...o, v: 0.2 });
      if (rush || s % 2 === 0) this.tone(N(root + 36 + ch[(s + bar * 3) % 4]), st * 0.7, { ...o, v: 0.09 });
      if (s % 8 === 4) this.noise(0.09, { ...o, v: 0.35, f: 5000, to: 900 }); if (s % (party ? 4 : 8) === 0) this.tone(130, 0.11, { ...o, to: 45, type: 'sine', v: 0.9 }); if (s % 2) this.noise(0.025, { ...o, v: 0.12, f: 9000, to: 7000, type: 'highpass' });
    }
  }
}
