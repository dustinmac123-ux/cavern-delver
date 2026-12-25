import { BiomeId, LEVEL_TILES_H, LEVEL_TILES_W, TILE_SIZE, VIEW_H, VIEW_W } from '../engine/Constants';
import { SpriteRenderer } from '../graphics/SpriteAtlas';

export enum Tile {
  AIR = 0,
  DIRT = 1,
  BORDER = 2,
  PLATFORM = 3,
  LADDER = 4,
  SPIKES = 5,
  ARROW_L = 6,
  ARROW_R = 7,
  PUSH_BLOCK = 8,
  ICE = 9,
  SPRING = 10,
  WATER = 11,
  LAVA = 12,
  WEB = 13,
  SHOP_BRICK = 14,
  ROPE = 15,
}

export interface BuriedItem {
  tx: number;
  ty: number;
  kind: 'emerald' | 'sapphire' | 'ruby' | 'gold_bar' | 'diamond';
}

export class TileMap {
  public readonly w = LEVEL_TILES_W;
  public readonly h = LEVEL_TILES_H;
  public tiles: Uint8Array;
  public trapFired: Uint8Array;
  public buried: BuriedItem[] = [];
  public biome: BiomeId = 'mines';

  constructor() {
    this.tiles = new Uint8Array(this.w * this.h);
    this.trapFired = new Uint8Array(this.w * this.h);
  }

  get worldW(): number {
    return this.w * TILE_SIZE;
  }

  get worldH(): number {
    return this.h * TILE_SIZE;
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && tx < this.w && ty >= 0 && ty < this.h;
  }

  get(tx: number, ty: number): Tile {
    if (!this.inBounds(tx, ty)) return Tile.BORDER;
    return this.tiles[ty * this.w + tx] as Tile;
  }

  set(tx: number, ty: number, tile: Tile): void {
    if (!this.inBounds(tx, ty)) return;
    this.tiles[ty * this.w + tx] = tile;
  }

  isSolid(tx: number, ty: number): boolean {
    const t = this.get(tx, ty);
    return (
      t === Tile.DIRT ||
      t === Tile.BORDER ||
      t === Tile.ARROW_L ||
      t === Tile.ARROW_R ||
      t === Tile.PUSH_BLOCK ||
      t === Tile.ICE ||
      t === Tile.SHOP_BRICK
    );
  }

  isDestructible(tx: number, ty: number): boolean {
    const t = this.get(tx, ty);
    return (
      t === Tile.DIRT ||
      t === Tile.PLATFORM ||
      t === Tile.LADDER ||
      t === Tile.SPIKES ||
      t === Tile.ARROW_L ||
      t === Tile.ARROW_R ||
      t === Tile.PUSH_BLOCK ||
      t === Tile.ICE ||
      t === Tile.SPRING ||
      t === Tile.WEB ||
      t === Tile.SHOP_BRICK ||
      t === Tile.ROPE
    );
  }

  isPlatform(tx: number, ty: number): boolean {
    return this.get(tx, ty) === Tile.PLATFORM;
  }

  isLadderTop(tx: number, ty: number): boolean {
    const t = this.get(tx, ty);
    if (t !== Tile.LADDER && t !== Tile.ROPE) return false;
    const above = this.get(tx, ty - 1);
    return above !== Tile.LADDER && above !== Tile.ROPE;
  }

  isClimbable(tx: number, ty: number): boolean {
    const t = this.get(tx, ty);
    return t === Tile.LADDER || t === Tile.ROPE;
  }

  isSlippery(tx: number, ty: number): boolean {
    return this.get(tx, ty) === Tile.ICE;
  }

  hasTrapFired(tx: number, ty: number): boolean {
    if (!this.inBounds(tx, ty)) return true;
    return this.trapFired[ty * this.w + tx] === 1;
  }

  markTrapFired(tx: number, ty: number): void {
    if (!this.inBounds(tx, ty)) return;
    this.trapFired[ty * this.w + tx] = 1;
  }

  carveCircle(
    cx: number,
    cy: number,
    radiusPx: number
  ): { destroyed: Array<{ tx: number; ty: number; tile: Tile }>; revealed: BuriedItem[] } {
    const destroyed: Array<{ tx: number; ty: number; tile: Tile }> = [];
    const revealed: BuriedItem[] = [];
    const rTiles = Math.ceil(radiusPx / TILE_SIZE);
    const ctx = Math.floor(cx / TILE_SIZE);
    const cty = Math.floor(cy / TILE_SIZE);

    for (let dy = -rTiles; dy <= rTiles; dy++) {
      for (let dx = -rTiles; dx <= rTiles; dx++) {
        const tx = ctx + dx;
        const ty = cty + dy;
        if (!this.inBounds(tx, ty)) continue;
        const px = tx * TILE_SIZE + TILE_SIZE / 2;
        const py = ty * TILE_SIZE + TILE_SIZE / 2;
        const dist = Math.hypot(px - cx, py - cy);
        if (dist <= radiusPx && this.isDestructible(tx, ty)) {
          const old = this.get(tx, ty);
          this.set(tx, ty, Tile.AIR);
          destroyed.push({ tx, ty, tile: old });
          // Remove spikes sitting directly on top of a destroyed block
          if (this.get(tx, ty - 1) === Tile.SPIKES) {
            this.set(tx, ty - 1, Tile.AIR);
          }
        }
      }
    }

    for (let i = this.buried.length - 1; i >= 0; i--) {
      const b = this.buried[i];
      if (!this.isSolid(b.tx, b.ty)) {
        revealed.push(b);
        this.buried.splice(i, 1);
      }
    }

    return { destroyed, revealed };
  }

  render(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    time: number,
    hasSpectacles: boolean
  ): void {
    const startX = Math.max(0, Math.floor(ox / TILE_SIZE) - 1);
    const endX = Math.min(this.w - 1, Math.ceil((ox + VIEW_W) / TILE_SIZE) + 1);
    const startY = Math.max(0, Math.floor(oy / TILE_SIZE) - 1);
    const endY = Math.min(this.h - 1, Math.ceil((oy + VIEW_H) / TILE_SIZE) + 1);

    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const t = this.get(tx, ty);
        if (t === Tile.AIR) continue;
        const px = tx * TILE_SIZE - ox;
        const py = ty * TILE_SIZE - oy;
        const topTile = this.get(tx, ty - 1);
        const hasTopAir =
          t === Tile.ROPE
            ? topTile !== Tile.ROPE
            : topTile === Tile.AIR || topTile === Tile.LADDER || topTile === Tile.WEB;
        // 4-bit neighbor mask for SNES autotiling: 1=top, 2=right, 4=bottom, 8=left
        const mask =
          (this.isSolid(tx, ty - 1) ? 1 : 0) |
          (this.isSolid(tx + 1, ty) ? 2 : 0) |
          (this.isSolid(tx, ty + 1) ? 4 : 0) |
          (this.isSolid(tx - 1, ty) ? 8 : 0);
        const variant = (tx * 7 + ty * 13) & 3;
        SpriteRenderer.drawTile(ctx, t, px, py, this.biome, mask, variant, hasTopAir, time);
      }
    }

    // If player has Spectacles, render glowing hints of buried treasure inside walls
    if (hasSpectacles) {
      for (const b of this.buried) {
        const px = b.tx * TILE_SIZE + 8 - ox;
        const py = b.ty * TILE_SIZE + 8 - oy;
        if (px < -16 || px > VIEW_W + 16 || py < -16 || py > VIEW_H + 16) continue;
        ctx.save();
        ctx.globalAlpha = 0.65 + Math.sin(time * 6 + b.tx) * 0.25;
        SpriteRenderer.drawPickup(ctx, px, py, b.kind, time);
        ctx.restore();
      }
    }
  }
}
