import { GRAVITY, MAX_FALL_SPEED, TILE_SIZE } from '../engine/Constants';
import { Body, moveBody } from '../engine/Physics';
import { Tile, TileMap } from '../world/TileMap';

export interface BombEntity extends Body {
  fuse: number;
  maxFuse: number;
  sticky: boolean;
  stuck: boolean;
  alive: boolean;
  tickTimer: number;
}

export function createBomb(x: number, y: number, vx: number, vy: number, sticky: boolean): BombEntity {
  return {
    x,
    y,
    vx,
    vy,
    hw: 4,
    hh: 4,
    onGround: false,
    onIce: false,
    inWater: false,
    inWeb: false,
    hitWall: 0,
    hitCeiling: false,
    fuse: 2.4,
    maxFuse: 2.4,
    sticky,
    stuck: false,
    alive: true,
    tickTimer: 0,
  };
}

export function updateBomb(b: BombEntity, map: TileMap, dt: number): { explode: boolean; tick: boolean } {
  b.fuse -= dt;
  let tick = false;
  b.tickTimer -= dt;
  if (b.tickTimer <= 0) {
    tick = true;
    b.tickTimer = b.fuse < 0.7 ? 0.12 : 0.35;
  }

  if (!b.stuck) {
    b.vy = Math.min(MAX_FALL_SPEED, b.vy + GRAVITY * 0.9);
    const prevVx = b.vx;
    const prevVy = b.vy;
    moveBody(b, map);
    if (b.sticky && (b.onGround || b.hitWall !== 0 || b.hitCeiling)) {
      b.stuck = true;
      b.vx = 0;
      b.vy = 0;
    } else {
      if (b.hitWall !== 0) b.vx = -prevVx * 0.45;
      if (b.onGround) {
        if (Math.abs(prevVy) > 1.8) {
          b.vy = -prevVy * 0.35;
          b.onGround = false;
        }
        b.vx *= 0.82;
      }
    }
  } else {
    // Check if stuck surface was destroyed
    const tx = Math.floor(b.x / TILE_SIZE);
    const ty = Math.floor(b.y / TILE_SIZE);
    const hasNeighbor =
      map.isSolid(tx + 1, ty) ||
      map.isSolid(tx - 1, ty) ||
      map.isSolid(tx, ty + 1) ||
      map.isSolid(tx, ty - 1);
    if (!hasNeighbor) b.stuck = false;
  }

  return { explode: b.fuse <= 0, tick };
}

export interface RopeEntity {
  x: number; // centered on tile column
  topY: number;
  bottomY: number;
  targetTopY: number;
  maxLen: number;
  phase: 'shooting' | 'unfurling' | 'ready';
}

export function createRope(x: number, y: number, dropDown: boolean): RopeEntity {
  const tx = Math.floor(x / TILE_SIZE);
  const cx = tx * TILE_SIZE + TILE_SIZE / 2;
  if (dropDown) {
    return {
      x: cx,
      topY: y,
      bottomY: y,
      targetTopY: y,
      maxLen: 8 * TILE_SIZE,
      phase: 'unfurling',
    };
  }
  return {
    x: cx,
    topY: y,
    bottomY: y,
    targetTopY: y - 8 * TILE_SIZE,
    maxLen: 8 * TILE_SIZE,
    phase: 'shooting',
  };
}

export function updateRope(r: RopeEntity, map: TileMap): void {
  const tx = Math.floor(r.x / TILE_SIZE);
  if (r.phase === 'shooting') {
    r.topY -= 8;
    const ty = Math.floor(r.topY / TILE_SIZE);
    if (map.isSolid(tx, ty) || r.topY <= r.targetTopY) {
      if (map.isSolid(tx, ty)) {
        r.topY = (ty + 1) * TILE_SIZE + 2;
      }
      r.bottomY = r.topY;
      r.phase = 'unfurling';
    }
  } else if (r.phase === 'unfurling') {
    r.bottomY += 7;
    const ty = Math.floor(r.bottomY / TILE_SIZE);
    if (map.isSolid(tx, ty) || r.bottomY - r.topY >= r.maxLen) {
      if (map.isSolid(tx, ty)) {
        r.bottomY = ty * TILE_SIZE - 2;
      }
      r.phase = 'ready';
    }
  }
}

export interface PickupEntity extends Body {
  id: number;
  kind: string;
  price: number; // > 0 if unpaid shop item
  thrown: boolean;
  throwTimer: number;
  carried: boolean;
  alive: boolean;
  isCompanion?: boolean;
  facing: number;
}

let nextPickupId = 1;

export function createPickup(x: number, y: number, kind: string, price = 0): PickupEntity {
  return {
    id: nextPickupId++,
    x,
    y,
    vx: 0,
    vy: 0,
    hw: 5,
    hh: 5,
    onGround: false,
    onIce: false,
    inWater: false,
    inWeb: false,
    hitWall: 0,
    hitCeiling: false,
    kind,
    price,
    thrown: false,
    throwTimer: 0,
    carried: false,
    alive: true,
    isCompanion: kind === 'companion',
    facing: 1,
  };
}

export function isCarryableKind(kind: string): boolean {
  return (
    kind === 'rock' ||
    kind === 'pot' ||
    kind === 'chest' ||
    kind === 'idol' ||
    kind === 'key' ||
    kind === 'companion' ||
    kind === 'shotgun' ||
    kind === 'mattock' ||
    kind === 'boomerang'
  );
}

export function isAutoCollectTreasure(kind: string): boolean {
  return (
    kind === 'gold_bar' ||
    kind === 'gold_pile' ||
    kind === 'emerald' ||
    kind === 'sapphire' ||
    kind === 'ruby' ||
    kind === 'diamond'
  );
}

export function getTreasureValue(kind: string, mult: number): number {
  const base: Record<string, number> = {
    gold_bar: 500,
    gold_pile: 1200,
    emerald: 800,
    sapphire: 1200,
    ruby: 1600,
    diamond: 5000,
    idol: 5000,
  };
  return Math.round(((base[kind] ?? 500) * mult) / 100) * 100;
}

export interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'arrow' | 'pellet' | 'boomerang' | 'laser';
  fromPlayer: boolean;
  damage: number;
  life: number;
  returnTimer?: number;
  alive: boolean;
}

export interface BoulderEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  alive: boolean;
}

export interface CrushTrapEntity {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  state: 'idle' | 'charge' | 'pause' | 'return';
  timer: number;
}

export interface LandmineEntity {
  x: number;
  y: number;
  triggered: boolean;
  fuse: number;
  alive: boolean;
}
