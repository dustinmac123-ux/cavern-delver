import { TILE_SIZE } from './Constants';
import { Tile, TileMap } from '../world/TileMap';

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hw: number; // half width
  hh: number; // half height
  onGround: boolean;
  onIce: boolean;
  inWater: boolean;
  inWeb: boolean;
  hitWall: number; // -1 left, 1 right, 0 none
  hitCeiling: boolean;
}

export function moveBody(
  body: Body,
  map: TileMap,
  dropThroughPlatforms = false,
  canPushBlocks = false
): void {
  body.hitWall = 0;
  body.hitCeiling = false;

  // Horizontal movement
  body.x += body.vx;
  const topTy = Math.floor((body.y - body.hh + 1) / TILE_SIZE);
  const botTy = Math.floor((body.y + body.hh - 1) / TILE_SIZE);

  if (body.vx > 0) {
    const rightTx = Math.floor((body.x + body.hw) / TILE_SIZE);
    for (let ty = topTy; ty <= botTy; ty++) {
      if (map.isSolid(rightTx, ty)) {
        if (canPushBlocks && map.get(rightTx, ty) === Tile.PUSH_BLOCK && body.onGround) {
          if (map.get(rightTx + 1, ty) === Tile.AIR) {
            map.set(rightTx, ty, Tile.AIR);
            map.set(rightTx + 1, ty, Tile.PUSH_BLOCK);
            continue;
          }
        }
        body.x = rightTx * TILE_SIZE - body.hw - 0.01;
        body.vx = 0;
        body.hitWall = 1;
        break;
      }
    }
  } else if (body.vx < 0) {
    const leftTx = Math.floor((body.x - body.hw) / TILE_SIZE);
    for (let ty = topTy; ty <= botTy; ty++) {
      if (map.isSolid(leftTx, ty)) {
        if (canPushBlocks && map.get(leftTx, ty) === Tile.PUSH_BLOCK && body.onGround) {
          if (map.get(leftTx - 1, ty) === Tile.AIR) {
            map.set(leftTx, ty, Tile.AIR);
            map.set(leftTx - 1, ty, Tile.PUSH_BLOCK);
            continue;
          }
        }
        body.x = (leftTx + 1) * TILE_SIZE + body.hw + 0.01;
        body.vx = 0;
        body.hitWall = -1;
        break;
      }
    }
  }

  // Vertical movement
  const prevBottom = body.y + body.hh;
  body.y += body.vy;
  body.onGround = false;
  body.onIce = false;

  const leftTx = Math.floor((body.x - body.hw + 1) / TILE_SIZE);
  const rightTx = Math.floor((body.x + body.hw - 1) / TILE_SIZE);

  if (body.vy >= 0) {
    const botTy2 = Math.floor((body.y + body.hh) / TILE_SIZE);
    for (let tx = leftTx; tx <= rightTx; tx++) {
      const solid = map.isSolid(tx, botTy2);
      const oneWay = map.isPlatform(tx, botTy2) || map.isLadderTop(tx, botTy2);
      const platform = !dropThroughPlatforms && oneWay && prevBottom <= botTy2 * TILE_SIZE + 3;
      if (solid || platform) {
        body.y = botTy2 * TILE_SIZE - body.hh - 0.01;
        body.vy = 0;
        body.onGround = true;
        if (map.isSlippery(tx, botTy2)) {
          body.onIce = true;
        }
        break;
      }
    }
  } else if (body.vy < 0) {
    const topTy2 = Math.floor((body.y - body.hh) / TILE_SIZE);
    for (let tx = leftTx; tx <= rightTx; tx++) {
      if (map.isSolid(tx, topTy2)) {
        body.y = (topTy2 + 1) * TILE_SIZE + body.hh + 0.01;
        body.vy = 0;
        body.hitCeiling = true;
        break;
      }
    }
  }

  // Environment flags
  const cx = Math.floor(body.x / TILE_SIZE);
  const cy = Math.floor(body.y / TILE_SIZE);
  const t = map.get(cx, cy);
  body.inWater = t === Tile.WATER;
  body.inWeb = t === Tile.WEB;
}

export function aabbOverlap(
  ax: number,
  ay: number,
  ahw: number,
  ahh: number,
  bx: number,
  by: number,
  bhw: number,
  bhh: number
): boolean {
  return Math.abs(ax - bx) < ahw + bhw && Math.abs(ay - by) < ahh + bhh;
}
