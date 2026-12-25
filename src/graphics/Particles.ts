import { GRAVITY } from '../engine/Constants';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  fade: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export class ParticleSystem {
  public particles: Particle[] = [];
  public texts: FloatingText[] = [];

  clear(): void {
    this.particles.length = 0;
    this.texts.length = 0;
  }

  burst(
    x: number,
    y: number,
    count: number,
    colors: string[],
    speed = 2.4,
    gravityScale = 0.7,
    sizeMin = 2,
    sizeMax = 4,
    life = 0.45
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color: colors[Math.floor(Math.random() * colors.length)],
        life: life * (0.65 + Math.random() * 0.55),
        maxLife: life,
        gravity: GRAVITY * gravityScale,
        fade: true,
      });
    }
  }

  explosion(x: number, y: number, radius = 36): void {
    this.burst(x, y, 22, ['#fff4b8', '#ffae34', '#e8481d', '#6e2214'], 3.8, 0.25, 3, 7, 0.45);
    this.burst(x, y, 16, ['#4a423e', '#2d2725', '#786c66'], 2.2, -0.15, 4, 8, 0.7);
    // Ring sparks
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      this.particles.push({
        x: x + Math.cos(ang) * (radius * 0.25),
        y: y + Math.sin(ang) * (radius * 0.25),
        vx: Math.cos(ang) * 3.5,
        vy: Math.sin(ang) * 3.5,
        size: 3,
        color: '#ffe07d',
        life: 0.24,
        maxLife: 0.24,
        gravity: 0,
        fade: true,
      });
    }
  }

  rubble(x: number, y: number, colorA: string, colorB: string, count = 8): void {
    this.burst(x, y, count, [colorA, colorB, '#2a221d'], 2.6, 0.95, 2, 4, 0.55);
  }

  blood(x: number, y: number, count = 10): void {
    this.burst(x, y, count, ['#d92323', '#a31515', '#ff5252'], 2.5, 0.85, 2, 3, 0.48);
  }

  dust(x: number, y: number, count = 4): void {
    this.burst(x, y, count, ['#c9b393', '#9e886b'], 0.9, -0.08, 2, 3, 0.3);
  }

  ember(x: number, y: number): void {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 4,
      y,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.4 - Math.random() * 0.5,
      size: 2,
      color: Math.random() < 0.5 ? '#ffbe4f' : '#ff6b2b',
      life: 0.45,
      maxLife: 0.45,
      gravity: -0.02,
      fade: true,
    });
  }

  popup(x: number, y: number, text: string, color = '#ffe566'): void {
    this.texts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.97;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y -= 18 * dt;
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
    for (const p of this.particles) {
      ctx.globalAlpha = p.fade ? Math.max(0, Math.min(1, p.life / p.maxLife)) : 1;
      ctx.fillStyle = p.color;
      const s = Math.round(p.size);
      ctx.fillRect(Math.round(p.x - ox - s / 2), Math.round(p.y - oy - s / 2), s, s);
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
      ctx.globalAlpha = alpha;
      const sx = Math.round(t.x - ox);
      const sy = Math.round(t.y - oy);
      ctx.fillStyle = '#000000';
      ctx.fillText(t.text, sx + 1, sy + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, sx, sy);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}
