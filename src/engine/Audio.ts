export class AudioEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    vol = 0.14,
    delay = 0
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  private noise(duration: number, vol = 0.16, filterFreq = 900, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.01);
  }

  jump(): void {
    this.tone('square', 220, 480, 0.1, 0.08);
  }

  ledgeGrab(): void {
    this.tone('triangle', 160, 260, 0.05, 0.08);
  }

  whip(): void {
    this.noise(0.09, 0.15, 2600);
    this.tone('sawtooth', 620, 140, 0.08, 0.07);
  }

  throw(): void {
    this.tone('triangle', 320, 170, 0.07, 0.08);
  }

  rope(): void {
    this.tone('triangle', 280, 740, 0.14, 0.09);
  }

  bombTick(): void {
    this.tone('square', 920, 880, 0.03, 0.05);
  }

  explosion(): void {
    this.noise(0.42, 0.28, 700);
    this.tone('sawtooth', 120, 32, 0.36, 0.2);
  }

  coin(): void {
    this.tone('square', 980, 1320, 0.07, 0.08);
    this.tone('square', 1320, 1760, 0.09, 0.07, 0.05);
  }

  gem(): void {
    this.tone('triangle', 880, 1320, 0.08, 0.1);
    this.tone('triangle', 1320, 1980, 0.12, 0.09, 0.055);
  }

  hurt(): void {
    this.noise(0.14, 0.18, 900);
    this.tone('sawtooth', 240, 70, 0.18, 0.14);
  }

  enemyDie(): void {
    this.tone('square', 360, 110, 0.11, 0.09);
  }

  potBreak(): void {
    this.noise(0.11, 0.14, 2200);
    this.tone('triangle', 440, 180, 0.06, 0.07);
  }

  arrow(): void {
    this.noise(0.06, 0.1, 3200);
    this.tone('sawtooth', 780, 300, 0.06, 0.06);
  }

  shotgun(): void {
    this.noise(0.22, 0.24, 1800);
    this.tone('sawtooth', 180, 50, 0.16, 0.15);
  }

  buy(): void {
    this.tone('square', 660, 880, 0.06, 0.09);
    this.tone('square', 880, 1320, 0.1, 0.09, 0.06);
  }

  shopAngry(): void {
    this.tone('sawtooth', 220, 160, 0.12, 0.14);
    this.tone('sawtooth', 200, 130, 0.18, 0.14, 0.12);
  }

  door(): void {
    this.tone('triangle', 330, 440, 0.08, 0.1);
    this.tone('triangle', 440, 660, 0.1, 0.1, 0.08);
    this.tone('triangle', 660, 880, 0.16, 0.1, 0.16);
  }

  boulder(): void {
    this.noise(0.18, 0.16, 360);
    this.tone('sawtooth', 75, 48, 0.18, 0.12);
  }

  crush(): void {
    this.noise(0.24, 0.22, 500);
    this.tone('square', 90, 35, 0.22, 0.16);
  }

  splash(): void {
    this.noise(0.16, 0.12, 1600);
  }

  ghostWarn(): void {
    this.tone('sine', 420, 260, 0.45, 0.12);
    this.tone('sine', 310, 190, 0.5, 0.1, 0.2);
  }

  victory(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this.tone('square', n, n, 0.14, 0.09, i * 0.11);
    });
  }
}
