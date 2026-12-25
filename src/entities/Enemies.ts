import { GRAVITY, MAX_FALL_SPEED, TILE_SIZE } from '../engine/Constants';
import { Body, moveBody } from '../engine/Physics';
import { Tile, TileMap } from '../world/TileMap';
import { Player } from './Player';

let nextEnemyId = 1;

export interface EnemyEntity extends Body {
  id: number;
  kind: string;
  hp: number;
  facing: number;
  state: 'patrol' | 'hang' | 'chase' | 'hop' | 'stun';
  timer: number;
  attackCooldown: number;
  alive: boolean;
  explodesOnDeath?: boolean;
}

export function createEnemy(x: number, y: number, kind: string): EnemyEntity {
  const hpMap: Record<string, number> = {
    snake: 1,
    bat: 1,
    spider: 1,
    caveman: 3,
    frog: 1,
    fire_frog: 2,
    mantrap: 2,
    tikiman: 2,
    yeti: 4,
    ufo: 2,
    alien: 1,
    mummy: 6,
    anubis: 6,
    hawkman: 3,
  };
  const startsHanging = kind === 'bat' || kind === 'spider';
  return {
    id: nextEnemyId++,
    x,
    y,
    vx: 0,
    vy: 0,
    hw: kind === 'yeti' || kind === 'mummy' ? 6 : 5,
    hh: kind === 'mummy' || kind === 'yeti' ? 7 : 5.5,
    onGround: false,
    onIce: false,
    inWater: false,
    inWeb: false,
    hitWall: 0,
    hitCeiling: false,
    kind,
    hp: hpMap[kind] ?? 2,
    facing: Math.random() < 0.5 ? -1 : 1,
    state: startsHanging ? 'hang' : 'patrol',
    timer: Math.random() * 2,
    attackCooldown: 1.0,
    alive: true,
    explodesOnDeath: kind === 'fire_frog',
  };
}

export function updateEnemy(
  e: EnemyEntity,
  player: Player,
  map: TileMap,
  dt: number,
  onShootLaser: (x: number, y: number, vx: number, vy: number) => void
): void {
  if (!e.alive) return;
  e.timer += dt;
  if (e.attackCooldown > 0) e.attackCooldown -= dt;

  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const dist = Math.hypot(dx, dy);

  if (e.state === 'stun') {
    e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY);
    moveBody(e, map);
    e.vx *= 0.85;
    if (e.timer > 1.2) e.state = 'patrol';
    return;
  }

  // Bat AI
  if (e.kind === 'bat') {
    if (e.state === 'hang') {
      e.vx = 0;
      e.vy = 0;
      if (dist < 110 && dy > -10) {
        e.state = 'chase';
      }
      return;
    }
    const spd = 1.25;
    if (dist > 1) {
      e.vx += ((dx / dist) * spd - e.vx) * 0.08;
      e.vy += ((dy / dist) * spd - e.vy) * 0.08;
    }
    e.facing = e.vx >= 0 ? 1 : -1;
    moveBody(e, map);
    return;
  }

  // UFO AI
  if (e.kind === 'ufo') {
    e.vx = e.facing * 1.1;
    e.vy = Math.sin(e.timer * 4) * 0.4;
    moveBody(e, map);
    if (e.hitWall !== 0) e.facing = -e.facing;
    if (Math.abs(dx) < 36 && dy > 0 && dy < 150 && e.attackCooldown <= 0) {
      e.attackCooldown = 2.0;
      onShootLaser(e.x, e.y + 6, 0, 3.8);
    }
    return;
  }

  // Spider AI
  if (e.kind === 'spider') {
    if (e.state === 'hang') {
      e.vx = 0;
      e.vy = 0;
      if (Math.abs(dx) < 32 && dy > 0 && dy < 140) {
        e.state = 'hop';
        e.vy = 1.5;
      }
      return;
    }
    e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY);
    if (e.onGround && e.attackCooldown <= 0) {
      e.facing = dx >= 0 ? 1 : -1;
      e.vx = e.facing * 1.9;
      e.vy = -4.2;
      e.attackCooldown = 1.1;
    } else if (e.onGround) {
      e.vx *= 0.7;
    }
    moveBody(e, map);
    return;
  }

  // Frog & Fire Frog AI
  if (e.kind === 'frog' || e.kind === 'fire_frog') {
    e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY);
    if (e.onGround) {
      e.vx *= 0.65;
      if (e.attackCooldown <= 0) {
        e.facing = dist < 130 ? (dx >= 0 ? 1 : -1) : e.facing;
        e.vx = e.facing * 1.85;
        e.vy = -4.3;
        e.attackCooldown = 1.1 + Math.random() * 0.7;
      }
    }
    moveBody(e, map);
    if (e.hitWall !== 0) e.facing = -e.facing;
    return;
  }

  // Anubis AI (floating temple guardian)
  if (e.kind === 'anubis') {
    e.vx = Math.cos(e.timer * 1.5) * 0.9;
    e.vy = Math.sin(e.timer * 2.4) * 0.6;
    e.facing = dx >= 0 ? 1 : -1;
    moveBody(e, map);
    if (dist < 150 && e.attackCooldown <= 0) {
      e.attackCooldown = 2.4;
      const len = Math.max(1, dist);
      onShootLaser(e.x, e.y, (dx / len) * 2.6, (dy / len) * 2.6);
    }
    return;
  }

  // Ground patrol / chase enemies: snake, caveman, mantrap, tikiman, yeti, alien, mummy, hawkman
  e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY);
  const canChase =
    e.kind === 'caveman' ||
    e.kind === 'tikiman' ||
    e.kind === 'hawkman' ||
    e.kind === 'yeti' ||
    e.kind === 'mantrap';

  if (canChase && Math.abs(dy) < 22 && Math.abs(dx) < 120) {
    e.state = 'chase';
    e.facing = dx >= 0 ? 1 : -1;
  }

  const speed =
    e.state === 'chase'
      ? e.kind === 'caveman' || e.kind === 'hawkman'
        ? 2.25
        : 1.65
      : e.kind === 'mummy'
        ? 0.55
        : 0.9;

  e.vx = e.facing * speed;
  moveBody(e, map);

  if (e.hitWall !== 0) {
    e.facing = -e.facing;
    if (e.state === 'chase' && e.onGround) {
      e.vy = -3.8;
    }
  } else if (e.onGround && e.state !== 'chase') {
    // Turn around at ledges while patrolling
    const aheadTx = Math.floor((e.x + e.facing * (e.hw + 4)) / TILE_SIZE);
    const belowTy = Math.floor((e.y + e.hh + 3) / TILE_SIZE);
    if (!map.isSolid(aheadTx, belowTy) && !map.isPlatform(aheadTx, belowTy)) {
      e.facing = -e.facing;
    }
  }
}

export interface ShopkeeperEntity extends Body {
  hp: number;
  facing: number;
  angry: boolean;
  shootCooldown: number;
  patrolMinX: number;
  patrolMaxX: number;
  animTimer: number;
  alive: boolean;
}

export function createShopkeeper(x: number, y: number, angry: boolean, patrolMinX: number, patrolMaxX: number): ShopkeeperEntity {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    hw: 5,
    hh: 7,
    onGround: false,
    onIce: false,
    inWater: false,
    inWeb: false,
    hitWall: 0,
    hitCeiling: false,
    hp: 6,
    facing: -1,
    angry,
    shootCooldown: 0.4,
    patrolMinX,
    patrolMaxX,
    animTimer: 0,
    alive: true,
  };
}

export function updateShopkeeper(
  sk: ShopkeeperEntity,
  player: Player,
  map: TileMap,
  dt: number,
  onShoot: (x: number, y: number, dir: number) => void
): void {
  if (!sk.alive) return;
  sk.animTimer += dt;
  if (sk.shootCooldown > 0) sk.shootCooldown -= dt;
  sk.vy = Math.min(MAX_FALL_SPEED, sk.vy + GRAVITY);

  if (!sk.angry) {
    sk.vx = sk.facing * 0.65;
    moveBody(sk, map);
    if (sk.x < sk.patrolMinX) sk.facing = 1;
    if (sk.x > sk.patrolMaxX) sk.facing = -1;
    if (sk.hitWall !== 0) sk.facing = -sk.facing;
    return;
  }

  // Angry Shopkeeper: relentless sprint, jump, and shotgun blasts!
  const dx = player.x - sk.x;
  const dy = player.y - sk.y;
  sk.facing = dx >= 0 ? 1 : -1;
  sk.vx = sk.facing * 2.45;
  if (sk.onGround && (sk.hitWall !== 0 || dy < -24 || Math.random() < 0.02)) {
    sk.vy = -5.2;
  }
  moveBody(sk, map);

  if (Math.abs(dy) < 28 && Math.abs(dx) < 170 && sk.shootCooldown <= 0) {
    sk.shootCooldown = 1.05;
    onShoot(sk.x + sk.facing * 8, sk.y, sk.facing);
  }
}

export interface GhostEntity {
  x: number;
  y: number;
  active: boolean;
}

export function updateGhost(g: GhostEntity, player: Player, dt: number): void {
  if (!g.active) return;
  const dx = player.x - g.x;
  const dy = player.y - g.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const spd = 42 * dt;
  g.x += (dx / dist) * spd;
  g.y += (dy / dist) * spd;
}

export interface OlmecBoss {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  state: 'idle' | 'hop' | 'hover' | 'stomp' | 'sinking' | 'dead';
  timer: number;
  alive: boolean;
}

export function createOlmec(x: number, y: number): OlmecBoss {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    w: 48,
    h: 48,
    state: 'idle',
    timer: 1.2,
    alive: true,
  };
}

export function updateOlmec(
  o: OlmecBoss,
  player: Player,
  map: TileMap,
  dt: number,
  callbacks: {
    onStomp: (x: number, y: number) => void;
    onSpawnEnemy: (x: number, y: number) => void;
    onDefeated: () => void;
  }
): void {
  if (!o.alive) return;
  o.timer -= dt;

  // Check if Olmec reached the lava pit!
  const botTy = Math.floor((o.y + o.h / 2) / TILE_SIZE);
  const centerTx = Math.floor(o.x / TILE_SIZE);
  if (map.get(centerTx, botTy) === Tile.LAVA && o.state !== 'sinking') {
    o.state = 'sinking';
    o.timer = 2.2;
    o.vx = 0;
    o.vy = 0.35;
  }

  if (o.state === 'sinking') {
    o.y += 14 * dt;
    if (o.timer <= 0) {
      o.state = 'dead';
      o.alive = false;
      callbacks.onDefeated();
    }
    return;
  }

  const dx = player.x - o.x;

  if (o.state === 'idle') {
    o.vx = 0;
    o.vy = Math.min(MAX_FALL_SPEED, o.vy + GRAVITY);
    o.y += o.vy;
    const hitFloor = checkOlmecFloor(o, map);
    if (hitFloor) o.vy = 0;

    if (o.timer <= 0) {
      if (Math.abs(dx) < 34) {
        // Hover & Stomp straight down to crush floor!
        o.state = 'hover';
        o.vy = -5.5;
        o.timer = 0.55;
      } else {
        // Hop toward player
        o.state = 'hop';
        o.vx = Math.sign(dx) * 2.1;
        o.vy = -5.2;
        o.timer = 0.9;
      }
    }
  } else if (o.state === 'hop') {
    o.vy = Math.min(MAX_FALL_SPEED, o.vy + GRAVITY * 0.85);
    o.x = Math.max(96, Math.min(map.worldW - 96, o.x + o.vx));
    o.y += o.vy;
    if (o.vy > 0 && checkOlmecFloor(o, map)) {
      o.vy = 0;
      o.vx = 0;
      o.state = 'idle';
      o.timer = 0.75;
      callbacks.onStomp(o.x, o.y + o.h / 2);
      if (Math.random() < 0.38) {
        callbacks.onSpawnEnemy(o.x, o.y - o.h / 2 - 8);
      }
    }
  } else if (o.state === 'hover') {
    o.y += o.vy;
    o.vy *= 0.88;
    if (o.timer <= 0) {
      o.state = 'stomp';
      o.vy = 6.2;
    }
  } else if (o.state === 'stomp') {
    o.vy = Math.min(8.5, o.vy + GRAVITY * 1.4);
    o.y += o.vy;
    const leftTx = Math.floor((o.x - o.w / 2 + 2) / TILE_SIZE);
    const rightTx = Math.floor((o.x + o.w / 2 - 2) / TILE_SIZE);
    const ty = Math.floor((o.y + o.h / 2) / TILE_SIZE);
    let hitDestructible = false;
    let hitIndestructible = false;
    for (let tx = leftTx; tx <= rightTx; tx++) {
      const t = map.get(tx, ty);
      if (t === Tile.DIRT || t === Tile.PLATFORM) {
        map.set(tx, ty, Tile.AIR);
        hitDestructible = true;
      } else if (t === Tile.BORDER) {
        hitIndestructible = true;
      }
    }
    if (hitDestructible || hitIndestructible) {
      if (hitIndestructible) {
        o.y = ty * TILE_SIZE - o.h / 2;
      }
      o.vy = 0;
      o.state = 'idle';
      o.timer = 0.9;
      callbacks.onStomp(o.x, o.y + o.h / 2);
    }
  }
}

function checkOlmecFloor(o: OlmecBoss, map: TileMap): boolean {
  const leftTx = Math.floor((o.x - o.w / 2 + 2) / TILE_SIZE);
  const rightTx = Math.floor((o.x + o.w / 2 - 2) / TILE_SIZE);
  const ty = Math.floor((o.y + o.h / 2) / TILE_SIZE);
  for (let tx = leftTx; tx <= rightTx; tx++) {
    if (map.isSolid(tx, ty)) {
      o.y = ty * TILE_SIZE - o.h / 2;
      return true;
    }
  }
  return false;
}
