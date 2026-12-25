import { VIEW_H, VIEW_W } from './Constants';

export class Camera {
  public x = 0;
  public y = 0;
  public shakeTime = 0;
  public shakeMag = 0;
  public lookOffsetY = 0;
  public lookTimer = 0;

  snapTo(targetX: number, targetY: number, worldW: number, worldH: number): void {
    this.x = Math.max(0, Math.min(worldW - VIEW_W, targetX - VIEW_W / 2));
    this.y = Math.max(0, Math.min(worldH - VIEW_H, targetY - VIEW_H / 2));
  }

  shake(magnitude: number, duration = 0.2): void {
    if (magnitude >= this.shakeMag || this.shakeTime <= 0) {
      this.shakeMag = magnitude;
      this.shakeTime = Math.max(this.shakeTime, duration);
    }
  }

  update(
    targetX: number,
    targetY: number,
    lookDirY: number,
    worldW: number,
    worldH: number,
    dt: number
  ): void {
    if (lookDirY !== 0) {
      this.lookTimer += dt;
      if (this.lookTimer > 0.35) {
        const desired = lookDirY * 68;
        this.lookOffsetY += (desired - this.lookOffsetY) * 0.16;
      }
    } else {
      this.lookTimer = 0;
      this.lookOffsetY += (0 - this.lookOffsetY) * 0.2;
    }

    const desiredX = Math.max(0, Math.min(worldW - VIEW_W, targetX - VIEW_W / 2));
    const desiredY = Math.max(0, Math.min(worldH - VIEW_H, targetY - VIEW_H / 2 + this.lookOffsetY));

    this.x += (desiredX - this.x) * 0.18;
    this.y += (desiredY - this.y) * 0.18;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }
  }

  getRenderOffset(): { ox: number; oy: number } {
    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() * 2 - 1) * this.shakeMag;
      sy = (Math.random() * 2 - 1) * this.shakeMag;
    }
    return {
      ox: Math.round(this.x + sx),
      oy: Math.round(this.y + sy),
    };
  }
}
