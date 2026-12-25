import { VIEW_H, VIEW_W } from '../engine/Constants';
import { LightSource } from './SpriteAtlas';

export class LightingSystem {
  private offscreen: HTMLCanvasElement;
  private octx: CanvasRenderingContext2D;

  constructor() {
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = VIEW_W;
    this.offscreen.height = VIEW_H;
    this.octx = this.offscreen.getContext('2d')!;
  }

  render(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    lights: LightSource[],
    isDarkLevel: boolean,
    hasSpectacles: boolean
  ): void {
    const octx = this.octx;
    octx.clearRect(0, 0, VIEW_W, VIEW_H);

    // Dark levels have heavy ambient shadow; normal levels have a subtle cave vignette
    const ambientAlpha = isDarkLevel ? (hasSpectacles ? 0.62 : 0.88) : 0.16;
    octx.fillStyle = `rgba(6, 4, 10, ${ambientAlpha})`;
    octx.fillRect(0, 0, VIEW_W, VIEW_H);

    octx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const sx = l.x - ox;
      const sy = l.y - oy;
      if (sx + l.radius < 0 || sx - l.radius > VIEW_W || sy + l.radius < 0 || sy - l.radius > VIEW_H) {
        continue;
      }
      const r = hasSpectacles && isDarkLevel ? l.radius * 1.25 : l.radius;
      const grad = octx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.65, 'rgba(0,0,0,0.65)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(sx, sy, r, 0, Math.PI * 2);
      octx.fill();
    }
    octx.globalCompositeOperation = 'source-over';

    ctx.drawImage(this.offscreen, 0, 0);

    // Subtle warm additive glow for torches
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (!l.color) continue;
      const sx = l.x - ox;
      const sy = l.y - oy;
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, l.radius * 0.55);
      grad.addColorStop(0, l.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, l.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
