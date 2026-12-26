// WebAudio 程序化音效：炮声、穿甲撞击、跳弹、引擎、殉爆（无需外部音频文件）
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engines = [];
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { this.enabled = false; }
  }

  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); }

  noiseBuffer(duration = 0.5) {
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(sr * duration), sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  cannon(caliber = 88, distance = 0) {
    if (!this.enabled || !this.ctx) return;
    const atten = 1 / (1 + distance * 0.014);
    const t = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.42, 0.42 * atten), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    gain.connect(this.ctx.destination);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.8);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100 * (75 / caliber), t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 0.6);
    src.connect(lp).connect(gain);
    src.start(t); src.stop(t + 0.8);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130 * (80 / caliber), t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.35);
    og.gain.setValueAtTime(0.26 * atten, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.4);
  }

  impact(kind = 'penetration', distance = 0) {
    if (!this.enabled || !this.ctx) return;
    const atten = 1 / (1 + distance * 0.018);
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.35);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = kind === 'ricochet' ? 2400 : kind === 'nonpen' ? 900 : 420;
    bp.Q.value = kind === 'ricochet' ? 8 : 2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28 * atten, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'ricochet' ? 0.55 : 0.3));
    src.connect(bp).connect(g).connect(this.ctx.destination);
    src.start(t); src.stop(t + 0.6);

    if (kind === 'ricochet') {
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1800, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.5);
      og.gain.setValueAtTime(0.08 * atten, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(og).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.5);
    }
  }

  ammoDetonation(distance = 0) {
    this.cannon(183, distance * 0.5);
    setTimeout(() => this.impact('penetration', distance * 0.7), 120);
  }

  uiBeep(freq = 640) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.12);
  }
}
