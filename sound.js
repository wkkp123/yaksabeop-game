(() => {
// Web Audio API 경쾌한 효과음 모듈 (외부 파일 없이 즉시 동작)

class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(freq, duration, type = 'sine', volume = 0.12, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  dash() {
    this.playTone(380, 0.06, 'triangle', 0.08, 0);
    this.playTone(540, 0.06, 'triangle', 0.08, 0.04);
  }

  arrive() {
    this.playTone(523.25, 0.08, 'sine', 0.1, 0);
    this.playTone(659.25, 0.09, 'sine', 0.1, 0.06);
  }

  approve(combo = 1) {
    const boost = Math.min(combo * 18, 160);
    this.playTone(523.25 + boost, 0.09, 'triangle', 0.13, 0);
    this.playTone(659.25 + boost, 0.09, 'triangle', 0.13, 0.07);
    this.playTone(783.99 + boost, 0.16, 'triangle', 0.14, 0.14);
  }

  reject() {
    this.playTone(190, 0.14, 'sawtooth', 0.14, 0);
    this.playTone(135, 0.22, 'sawtooth', 0.15, 0.1);
  }

  finish() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.18, 'triangle', 0.13, i * 0.09);
    });
  }
}

const sfx = new SoundFX();
window.YaksaSFX = sfx;
})();
