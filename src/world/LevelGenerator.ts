import {
  BiomeId,
  BORDER_TILES,
  GRID_COLS,
  GRID_ROWS,
  ROOM_H,
  ROOM_W,
  TILE_SIZE,
} from '../engine/Constants';
import { RNG } from '../utils/RNG';
import { BIOMES } from './Biomes';
import {
  GRAND_CAVERN_2X2,
  GRAND_HALL_2X1,
  ICE_ROOMS,
  JUNGLE_ROOMS,
  MICRO_CHUNKS,
  MINES_ROOMS,
  ROOM_IDOL,
  ROOM_KALI_ALTAR,
  ROOM_SHOP,
  ROOM_SNAKE_PIT_BOTTOM,
  ROOM_SNAKE_PIT_TOP,
  ROOM_TYPE_0,
  ROOM_TYPE_1,
  ROOM_TYPE_2,
  ROOM_TYPE_3,
  ROOM_TYPE_4,
  TEMPLE_ROOMS,
} from './RoomTemplates';
import { Tile, TileMap } from './TileMap';

export interface SpawnPoint {
  x: number;
  y: number;
  kind: string;
  price?: number;
}

export interface ShopBounds {
  x: number;
  y: number;
  w: number;
  h: number;
  keeperX: number;
  keeperY: number;
}

export interface GeneratedLevel {
  map: TileMap;
  biome: BiomeId;
  isBossLevel: boolean;
  isDarkLevel: boolean;
  levelFeeling: string | null;
  entrance: { x: number; y: number };
  exit: { x: number; y: number };
  torches: Array<{ x: number; y: number }>;
  enemies: SpawnPoint[];
  pickups: SpawnPoint[];
  shop: ShopBounds | null;
  idolPos: { x: number; y: number } | null;
  altarPos: { x: number; y: number } | null;
  companionPos: { x: number; y: number } | null;
  crushTraps: Array<{ x: number; y: number }>;
  landmines: Array<{ x: number; y: number }>;
}

/**
 * Expands any 'C' (4x3 micro-chunk anchor) inside a 10x8 room template
 * into a randomly chosen handcrafted 4x3 sub-room chunk.
 */
function expandMicroChunks(tpl: string[], rng: RNG): string[] {
  const rows = tpl.map((r) => r.split(''));
  for (let ry = 0; ry < ROOM_H; ry++) {
    for (let rx = 0; rx < ROOM_W; rx++) {
      if (rows[ry][rx] === 'C') {
        const chunk = rng.pick(MICRO_CHUNKS);
        const flipChunk = rng.chance(0.5);
        for (let cy = 0; cy < 3 && ry + cy < ROOM_H; cy++) {
          for (let cx = 0; cx < 4 && rx + cx < ROOM_W; cx++) {
            const ch = chunk[cy][flipChunk ? 3 - cx : cx];
            rows[ry + cy][rx + cx] = ch;
          }
        }
      }
    }
  }
  return rows.map((r) => r.join(''));
}

export function generateLevel(
  stage: number,
  biome: BiomeId,
  rng: RNG,
  hasUdjatEye = false
): GeneratedLevel {
  const map = new TileMap();
  map.biome = biome;
  const biomeCfg = BIOMES[biome];

  // Fill indestructible outer border
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      if (
        tx < BORDER_TILES ||
        tx >= map.w - BORDER_TILES ||
        ty < BORDER_TILES ||
        ty >= map.h - BORDER_TILES
      ) {
        map.set(tx, ty, Tile.BORDER);
      } else {
        map.set(tx, ty, Tile.AIR);
      }
    }
  }

  // Stage 16 (4-4) is Olmec's Lair!
  if (stage === 16) {
    return generateOlmecArena(map, biome, rng);
  }

  // =========================================================================
  // STEP 1: Authentic Spelunky 4x4 Solution Path (Room Types 0, 1, 2, 3, 4)
  // 0 = Side room (not on main path)
  // 1 = L/R corridor
  // 2 = Drop-down exit (open bottom)
  // 3 = Drop-in landing (open top)
  // 4 = Vertical shaft (open BOTH top and bottom — consecutive drops!)
  // =========================================================================
  const grid: number[][] = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(0));
  const solutionPath: Array<{ r: number; c: number }> = [];
  let curCol = rng.int(0, GRID_COLS - 1);
  let curRow = 0;
  const startCol = curCol;
  grid[curRow][curCol] = 1;
  solutionPath.push({ r: curRow, c: curCol });

  while (curRow < GRID_ROWS) {
    const dir = rng.int(0, 4); // 0,1 = left; 2,3 = right; 4 = down
    if ((dir === 0 || dir === 1) && curCol > 0 && grid[curRow][curCol - 1] === 0) {
      curCol--;
      grid[curRow][curCol] = 1;
      solutionPath.push({ r: curRow, c: curCol });
    } else if ((dir === 2 || dir === 3) && curCol < GRID_COLS - 1 && grid[curRow][curCol + 1] === 0) {
      curCol++;
      grid[curRow][curCol] = 1;
      solutionPath.push({ r: curRow, c: curCol });
    } else {
      if (curRow === GRID_ROWS - 1) {
        break;
      }
      // If we already dropped INTO this room (type 3), dropping again makes it a Type 4 vertical shaft!
      grid[curRow][curCol] = grid[curRow][curCol] === 3 ? 4 : 2;
      curRow++;
      grid[curRow][curCol] = 3;
      solutionPath.push({ r: curRow, c: curCol });
    }
  }
  const exitCol = curCol;

  // =========================================================================
  // STEP 2: Special Rooms & Spelunky "Level Feelings"
  // =========================================================================
  let levelFeeling: string | null = null;
  let isDarkLevel = false;
  let spiderLair = false;
  let snakePit: { c: number; topR: number } | null = null;

  // Check for stacked Type-0 side rooms for a classic Mines Snake Pit!
  if (biome === 'mines' && rng.chance(0.28)) {
    for (let c = 0; c < GRID_COLS && !snakePit; c++) {
      for (let r = 0; r < GRID_ROWS - 1; r++) {
        if (grid[r][c] === 0 && grid[r + 1][c] === 0) {
          snakePit = { c, topR: r };
          levelFeeling = 'I HEAR SNAKES... I HATE SNAKES!';
          break;
        }
      }
    }
  }

  if (!levelFeeling && stage > 1 && rng.chance(biomeCfg.darkChance)) {
    isDarkLevel = true;
    levelFeeling = "IT'S DARK! I CAN'T SEE A THING!";
  } else if (!levelFeeling && biome === 'mines' && rng.chance(0.2)) {
    spiderLair = true;
    levelFeeling = 'MY SKIN IS CRAWLING...';
  } else if (!levelFeeling && biome === 'temple' && rng.chance(0.25)) {
    levelFeeling = 'THE DEAD ARE RESTLESS!';
  }

  let shopRoom: { r: number; c: number } | null = null;
  let idolRoom: { r: number; c: number } | null = null;
  let altarRoom: { r: number; c: number } | null = null;
  let grand2x2: { r: number; c: number } | null = null;
  let grand2x1: { r: number; c: number } | null = null;

  const isSnakePitCell = (r: number, c: number) =>
    snakePit !== null && snakePit.c === c && (r === snakePit.topR || r === snakePit.topR + 1);

  const isStartOrExit = (r: number, c: number) =>
    (r === 0 && c === startCol) || (r === GRID_ROWS - 1 && c === exitCol);

  const isClaimed = (r: number, c: number) =>
    isStartOrExit(r, c) ||
    isSnakePitCell(r, c) ||
    (shopRoom !== null && shopRoom.r === r && shopRoom.c === c) ||
    (idolRoom !== null && idolRoom.r === r && idolRoom.c === c) ||
    (altarRoom !== null && altarRoom.r === r && altarRoom.c === c) ||
    (grand2x2 !== null && r >= grand2x2.r && r <= grand2x2.r + 1 && c >= grand2x2.c && c <= grand2x2.c + 1) ||
    (grand2x1 !== null && r === grand2x1.r && (c === grand2x1.c || c === grand2x1.c + 1));

  const candidates: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (isStartOrExit(r, c) || isSnakePitCell(r, c)) continue;
      candidates.push({ r, c });
    }
  }
  rng.shuffle(candidates);

  if (rng.chance(0.85)) {
    // On Stage 1-1, prefer placing the shop in rows 1..4 so players collect gold first
    const shopCand =
      candidates.find(
        (rc) =>
          !isClaimed(rc.r, rc.c) &&
          (stage > 1 || rc.r >= 1) &&
          (grid[rc.r][rc.c] === 0 || grid[rc.r][rc.c] === 1)
      ) ??
      candidates.find((rc) => !isClaimed(rc.r, rc.c) && (grid[rc.r][rc.c] === 0 || grid[rc.r][rc.c] === 1));
    if (shopCand) shopRoom = shopCand;
  }

  if (rng.chance(0.7)) {
    const idolCand = candidates.find((rc) => !isClaimed(rc.r, rc.c) && (grid[rc.r][rc.c] === 0 || grid[rc.r][rc.c] === 1));
    if (idolCand) idolRoom = idolCand;
  }

  // Place Kali Altar Sanctuary (~65% of levels)
  if (rng.chance(0.65)) {
    const altarCand = candidates.find((rc) => !isClaimed(rc.r, rc.c) && (grid[rc.r][rc.c] === 0 || grid[rc.r][rc.c] === 1));
    if (altarCand) altarRoom = altarCand;
  }

  // Place a sweeping 2x2 Cathedral Cavern on a 2x2 block of unclaimed rooms
  if (rng.chance(0.65)) {
    const blocks: Array<{ r: number; c: number }> = [];
    for (let r = 0; r < GRID_ROWS - 1; r++) {
      for (let c = 0; c < GRID_COLS - 1; c++) {
        if (!isClaimed(r, c) && !isClaimed(r, c + 1) && !isClaimed(r + 1, c) && !isClaimed(r + 1, c + 1)) {
          blocks.push({ r, c });
        }
      }
    }
    if (blocks.length > 0) grand2x2 = rng.pick(blocks);
  }

  // Place a 2x1 Grand Hall on two horizontally adjacent unclaimed rooms
  if (rng.chance(0.85)) {
    const pairs: Array<{ r: number; c: number }> = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS - 1; c++) {
        if (!isClaimed(r, c) && !isClaimed(r, c + 1)) {
          pairs.push({ r, c });
        }
      }
    }
    if (pairs.length > 0) grand2x1 = rng.pick(pairs);
  }

  const torches: Array<{ x: number; y: number }> = [];
  const enemies: SpawnPoint[] = [];
  const pickups: SpawnPoint[] = [];
  const crushTraps: Array<{ x: number; y: number }> = [];
  const landmines: Array<{ x: number; y: number }> = [];
  const arrowTrapCoords: Array<{ tx: number; ty: number }> = [];
  let shopBounds: ShopBounds | null = null;
  let idolPos: { x: number; y: number } | null = null;
  let altarPos: { x: number; y: number } | null = null;

  // Helper to stamp a single ASCII character at (tx, ty)
  const stampChar = (
    ch: string,
    tx: number,
    ty: number,
    r: number,
    c: number,
    ry: number,
    rx: number,
    isSnakeBot: boolean
  ) => {
    if (ch === 'S') {
      map.set(tx, ty, Tile.SHOP_BRICK);
    } else if (ch === '1') {
      map.set(tx, ty, biome === 'ice' && ry < 6 && rng.chance(0.38) ? Tile.ICE : Tile.DIRT);
    } else if (ch === '2') {
      if (rng.chance(0.5)) {
        map.set(tx, ty, biome === 'ice' && rng.chance(0.35) ? Tile.ICE : Tile.DIRT);
      }
    } else if (ch === '3') {
      if (rng.chance(0.75)) {
        map.set(tx, ty, biome === 'ice' && rng.chance(0.35) ? Tile.ICE : Tile.DIRT);
      }
    } else if (ch === 'P') {
      map.set(tx, ty, Tile.PLATFORM);
    } else if (ch === 'L') {
      map.set(tx, ty, Tile.LADDER);
    } else if (ch === 'l') {
      if (rng.chance(0.5)) map.set(tx, ty, Tile.LADDER);
    } else if (ch === 'B') {
      map.set(tx, ty, rng.chance(0.6) ? Tile.PUSH_BLOCK : Tile.DIRT);
    } else if (ch === 'W') {
      if (biome === 'mines') map.set(tx, ty, Tile.WEB);
      else if (biome === 'jungle') map.set(tx, ty, Tile.WATER);
      else if (biome === 'ice') map.set(tx, ty, Tile.SPRING);
      else if (biome === 'temple') map.set(tx, ty, Tile.LAVA);
    } else if (ch === '^') {
      map.set(tx, ty, Tile.SPIKES);
    } else if (ch === 'A') {
      if (biome === 'ice') {
        map.set(tx, ty, Tile.SPRING);
      } else {
        arrowTrapCoords.push({ tx, ty });
        map.set(tx, ty, Tile.ARROW_R);
      }
    } else if (ch === 'E') {
      if (!(r === 0 && c === startCol)) {
        if (isSnakeBot) {
          enemies.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, kind: 'snake' });
        } else if (rng.chance(0.78)) {
          const kind = spiderLair && rng.chance(0.55) ? 'spider' : rng.pick(biomeCfg.enemies);
          enemies.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, kind });
        }
      }
    } else if (ch === 'T') {
      if (isSnakeBot && rx === 5) {
        pickups.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, kind: 'mattock' });
      } else if (rng.chance(0.82)) {
        const roll = rng.next();
        const kind =
          roll < 0.28
            ? 'pot'
            : roll < 0.45
              ? 'gold_bar'
              : roll < 0.62
                ? 'emerald'
                : roll < 0.76
                  ? 'sapphire'
                  : roll < 0.87
                    ? 'crate'
                    : roll < 0.95
                      ? 'chest'
                      : 'ruby';
        pickups.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8, kind });
      }
    }
  };

  // =========================================================================
  // STEP 3: Stamp Semi-Procedural Room Templates, Grand Caverns & Micro-Chunks
  // =========================================================================
  // Stamp 2x2 Cathedral Cavern
  if (grand2x2) {
    const tpl = rng.pick(GRAND_CAVERN_2X2);
    const baseTx = BORDER_TILES + grand2x2.c * ROOM_W;
    const baseTy = BORDER_TILES + grand2x2.r * ROOM_H;
    for (let ry = 0; ry < ROOM_H * 2; ry++) {
      for (let rx = 0; rx < ROOM_W * 2; rx++) {
        stampChar(tpl[ry][rx], baseTx + rx, baseTy + ry, grand2x2.r, grand2x2.c, ry % ROOM_H, rx % ROOM_W, false);
      }
    }
    torches.push({ x: (baseTx + 5) * TILE_SIZE, y: (baseTy + 4) * TILE_SIZE });
    torches.push({ x: (baseTx + 15) * TILE_SIZE, y: (baseTy + 4) * TILE_SIZE });
    torches.push({ x: (baseTx + 10) * TILE_SIZE, y: (baseTy + 11) * TILE_SIZE });
  }

  // Stamp 2x1 Grand Hall
  if (grand2x1) {
    const tpl = rng.pick(GRAND_HALL_2X1);
    const baseTx = BORDER_TILES + grand2x1.c * ROOM_W;
    const baseTy = BORDER_TILES + grand2x1.r * ROOM_H;
    for (let ry = 0; ry < ROOM_H; ry++) {
      for (let rx = 0; rx < ROOM_W * 2; rx++) {
        stampChar(tpl[ry][rx], baseTx + rx, baseTy + ry, grand2x1.r, grand2x1.c, ry, rx % ROOM_W, false);
      }
    }
    torches.push({ x: (baseTx + 6) * TILE_SIZE, y: (baseTy + 3) * TILE_SIZE });
    torches.push({ x: (baseTx + 14) * TILE_SIZE, y: (baseTy + 3) * TILE_SIZE });
  }

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      // Skip cells already stamped by a 2x2 or 2x1 grand cavern
      if (grand2x2 && r >= grand2x2.r && r <= grand2x2.r + 1 && c >= grand2x2.c && c <= grand2x2.c + 1) continue;
      if (grand2x1 && r === grand2x1.r && (c === grand2x1.c || c === grand2x1.c + 1)) continue;

      const baseTx = BORDER_TILES + c * ROOM_W;
      const baseTy = BORDER_TILES + r * ROOM_H;
      const isShop = shopRoom !== null && shopRoom.r === r && shopRoom.c === c;
      const isIdol = idolRoom !== null && idolRoom.r === r && idolRoom.c === c;
      const isAltar = altarRoom !== null && altarRoom.r === r && altarRoom.c === c;
      const isSnakeTop = snakePit !== null && snakePit.c === c && snakePit.topR === r;
      const isSnakeBot = snakePit !== null && snakePit.c === c && snakePit.topR + 1 === r;

      let rawTpl: string[];
      if (isShop) {
        rawTpl = ROOM_SHOP;
      } else if (isIdol) {
        rawTpl = ROOM_IDOL;
      } else if (isAltar) {
        rawTpl = ROOM_KALI_ALTAR;
      } else if (isSnakeTop) {
        rawTpl = ROOM_SNAKE_PIT_TOP;
      } else if (isSnakeBot) {
        rawTpl = ROOM_SNAKE_PIT_BOTTOM;
      } else {
        const type = grid[r][c];
        // Biome-flavored special rooms mixed into the pool
        if (biome === 'mines' && type === 1 && rng.chance(0.32)) {
          rawTpl = rng.pick(MINES_ROOMS);
        } else if (biome === 'ice' && (type === 0 || type === 1) && r >= 1 && rng.chance(0.45)) {
          rawTpl = rng.pick(ICE_ROOMS);
        } else if (biome === 'jungle' && type === 1 && rng.chance(0.4)) {
          rawTpl = rng.pick(JUNGLE_ROOMS);
        } else if (biome === 'temple' && type === 1 && rng.chance(0.4)) {
          rawTpl = rng.pick(TEMPLE_ROOMS);
        } else {
          const pool =
            type === 4
              ? ROOM_TYPE_4
              : type === 2
                ? ROOM_TYPE_2
                : type === 3
                  ? ROOM_TYPE_3
                  : type === 1
                    ? ROOM_TYPE_1
                    : ROOM_TYPE_0;
          rawTpl = rng.pick(pool);
        }
      }

      // Expand 4x3 semi-procedural micro-chunks inside this room
      const tpl = expandMicroChunks(rawTpl, rng);
      const flipX = !isShop && !isIdol && !isAltar && !isSnakeTop && !isSnakeBot && rng.chance(0.5);

      for (let ry = 0; ry < ROOM_H; ry++) {
        for (let rx = 0; rx < ROOM_W; rx++) {
          const ch = tpl[ry][flipX ? ROOM_W - 1 - rx : rx];
          stampChar(ch, baseTx + rx, baseTy + ry, r, c, ry, rx, isSnakeBot);
        }
      }

      if (isAltar) {
        altarPos = {
          x: (baseTx + 5) * TILE_SIZE,
          y: (baseTy + 5) * TILE_SIZE + 8,
        };
        torches.push({ x: (baseTx + 2) * TILE_SIZE + 8, y: (baseTy + 4) * TILE_SIZE });
        torches.push({ x: (baseTx + 7) * TILE_SIZE + 8, y: (baseTy + 4) * TILE_SIZE });
      }

      // Guarantee vertical openings for Type 2, 3, and 4 rooms
      if (grid[r][c] === 2 || grid[r][c] === 4) {
        for (let k = 4; k <= 6; k++) {
          if (map.get(baseTx + k, baseTy + ROOM_H - 1) !== Tile.LADDER) {
            map.set(baseTx + k, baseTy + ROOM_H - 1, Tile.AIR);
          }
          if (map.get(baseTx + k, baseTy + ROOM_H - 2) !== Tile.LADDER) {
            map.set(baseTx + k, baseTy + ROOM_H - 2, Tile.AIR);
          }
        }
      }
      if (grid[r][c] === 3 || grid[r][c] === 4) {
        for (let k = 4; k <= 6; k++) {
          if (map.get(baseTx + k, baseTy) !== Tile.LADDER) {
            map.set(baseTx + k, baseTy, Tile.AIR);
          }
        }
      }

      // Shop setup
      if (isShop) {
        const shopX = baseTx * TILE_SIZE;
        const shopY = baseTy * TILE_SIZE;
        shopBounds = {
          x: shopX,
          y: shopY,
          w: ROOM_W * TILE_SIZE,
          h: ROOM_H * TILE_SIZE,
          keeperX: (baseTx + 8) * TILE_SIZE + 8,
          keeperY: (baseTy + 5) * TILE_SIZE + 8,
        };
        const shopPool = [
          { kind: 'bomb_bag', price: 2500 },
          { kind: 'bomb_box', price: 7000 },
          { kind: 'rope_pile', price: 2000 },
          { kind: 'spring_shoes', price: 4500 },
          { kind: 'spike_shoes', price: 4000 },
          { kind: 'climbing_gloves', price: 5000 },
          { kind: 'cape', price: 7500 },
          { kind: 'jetpack', price: 14000 },
          { kind: 'paste', price: 5500 },
          { kind: 'compass', price: 3000 },
          { kind: 'spectacles', price: 3500 },
          { kind: 'shotgun', price: 10000 },
          { kind: 'mattock', price: 6500 },
          { kind: 'boomerang', price: 3500 },
        ];
        rng.shuffle(shopPool);
        for (let i = 0; i < 4; i++) {
          const item = shopPool[i];
          const price = Math.round((item.price * (0.85 + stage * 0.05)) / 500) * 500;
          pickups.push({
            x: (baseTx + 2 + i * 1.4) * TILE_SIZE + 8,
            y: (baseTy + 5) * TILE_SIZE + 8,
            kind: item.kind,
            price,
          });
        }
        torches.push({ x: (baseTx + 2) * TILE_SIZE + 8, y: (baseTy + 3) * TILE_SIZE + 8 });
        torches.push({ x: (baseTx + 7) * TILE_SIZE + 8, y: (baseTy + 3) * TILE_SIZE + 8 });
      }

      // Golden Idol setup
      if (isIdol) {
        idolPos = {
          x: (baseTx + 5) * TILE_SIZE,
          y: (baseTy + 3) * TILE_SIZE + 8,
        };
        torches.push({ x: (baseTx + 3) * TILE_SIZE + 8, y: (baseTy + 3) * TILE_SIZE + 8 });
        torches.push({ x: (baseTx + 6) * TILE_SIZE + 8, y: (baseTy + 3) * TILE_SIZE + 8 });
      }

      // Ambient torches (extra torches on dark levels!)
      const torchChance = isDarkLevel ? 0.85 : 0.55;
      if (!isShop && !isIdol && rng.chance(torchChance)) {
        const ttx = baseTx + rng.int(2, ROOM_W - 3);
        const tty = baseTy + rng.int(2, ROOM_H - 3);
        if (map.get(ttx, tty) === Tile.AIR) {
          torches.push({ x: ttx * TILE_SIZE + 8, y: tty * TILE_SIZE + 8 });
        }
      }

      // Spider Lair extra webs
      if (spiderLair && !isShop && rng.chance(0.65)) {
        const wx = baseTx + rng.int(2, 7);
        const wy = baseTy + rng.int(2, 5);
        if (map.get(wx, wy) === Tile.AIR) map.set(wx, wy, Tile.WEB);
      }

      // Biome-specific hazards
      if (biome === 'temple' && !isShop && !isIdol && !(r === 0 && c === startCol) && rng.chance(0.38)) {
        const cx = baseTx + rng.int(3, 6);
        const cy = baseTy + 2;
        if (map.get(cx, cy) === Tile.AIR) {
          crushTraps.push({ x: cx * TILE_SIZE + 8, y: cy * TILE_SIZE + 8 });
        }
      }
      if (biome === 'ice' && !isShop && !isIdol && !(r === 0 && c === startCol) && rng.chance(0.45)) {
        const lx = baseTx + rng.int(2, 7);
        const ly = baseTy + 6;
        if (map.get(lx, ly) === Tile.AIR && map.isSolid(lx, ly + 1)) {
          landmines.push({ x: lx * TILE_SIZE + 8, y: ly * TILE_SIZE + 12 });
        }
      }
    }
  }

  // =========================================================================
  // STEP 4: Organic Post-Processing (Orphan trimming, Smart Arrow Traps,
  // Ceiling-enemy snapping, Buried gems, Rocks)
  // =========================================================================
  // Trim single floating 1x1 orphan dirt blocks so caverns look sculpted
  for (let ty = BORDER_TILES + 1; ty < map.h - BORDER_TILES - 1; ty++) {
    for (let tx = BORDER_TILES + 1; tx < map.w - BORDER_TILES - 1; tx++) {
      if (map.get(tx, ty) === Tile.DIRT) {
        const neighbors =
          (map.isSolid(tx - 1, ty) ? 1 : 0) +
          (map.isSolid(tx + 1, ty) ? 1 : 0) +
          (map.isSolid(tx, ty - 1) ? 1 : 0) +
          (map.isSolid(tx, ty + 1) ? 1 : 0);
        if (neighbors === 0) {
          map.set(tx, ty, Tile.AIR);
        }
      }
    }
  }

  // Smart Arrow Trap aiming: aim down whichever direction has more open air (min 3 tiles)
  for (const { tx, ty } of arrowTrapCoords) {
    let openL = 0;
    while (openL < 7 && !map.isSolid(tx - 1 - openL, ty)) openL++;
    let openR = 0;
    while (openR < 7 && !map.isSolid(tx + 1 + openR, ty)) openR++;
    if (openL < 2 && openR < 2) {
      map.set(tx, ty, Tile.DIRT); // don't leave a pointless trap aimed at a wall
    } else {
      map.set(tx, ty, openR >= openL ? Tile.ARROW_R : Tile.ARROW_L);
    }
  }

  // Clean up floating spikes & scatter buried gems + throwable rocks
  for (let ty = BORDER_TILES; ty < map.h - BORDER_TILES; ty++) {
    for (let tx = BORDER_TILES; tx < map.w - BORDER_TILES; tx++) {
      if (map.get(tx, ty) === Tile.SPIKES && !map.isSolid(tx, ty + 1)) {
        map.set(tx, ty, Tile.AIR);
      }
      if (map.get(tx, ty) === Tile.DIRT && rng.chance(0.036)) {
        const roll = rng.next();
        map.buried.push({
          tx,
          ty,
          kind:
            roll < 0.45
              ? 'gold_bar'
              : roll < 0.72
                ? 'emerald'
                : roll < 0.9
                  ? 'sapphire'
                  : roll < 0.97
                    ? 'ruby'
                    : 'diamond',
        });
      }
      if (map.get(tx, ty) === Tile.AIR && map.isSolid(tx, ty + 1) && rng.chance(0.025)) {
        pickups.push({ x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 10, kind: 'rock' });
      }
    }
  }

  // Snap ceiling-hanging enemies (bats & spiders) to the nearest ceiling directly above them
  for (const e of enemies) {
    if (e.kind === 'bat' || e.kind === 'spider') {
      const tx = Math.floor(e.x / TILE_SIZE);
      let ty = Math.floor(e.y / TILE_SIZE);
      for (let up = 0; up < 6; up++) {
        if (map.isSolid(tx, ty - 1)) break;
        ty--;
      }
      e.y = ty * TILE_SIZE + 7;
    }
  }

  // =========================================================================
  // STEP 5: Carve Safe Entrance & Exit Pads + Guarantee Solvable Solution Path
  // =========================================================================
  // If the entrance room drops straight down (type 2), put entrance on the left
  // side (rx=2) so it NEVER seals the downward shaft (rx=5..7)!
  const entranceDropsDown = grid[0][startCol] === 2;
  const entRx = entranceDropsDown ? 2 : 4;
  const entTx = BORDER_TILES + startCol * ROOM_W + entRx;
  const entTy = BORDER_TILES + 5;
  for (let dy = -2; dy <= 0; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      map.set(entTx + dx, entTy + dy, Tile.AIR);
    }
  }
  for (let dx = -1; dx <= 1; dx++) {
    map.set(entTx + dx, entTy + 1, Tile.DIRT);
  }
  const entrance = { x: entTx * TILE_SIZE + 8, y: entTy * TILE_SIZE + 16 };
  torches.push({ x: entrance.x - 16, y: entrance.y - 16 });
  torches.push({ x: entrance.x + 16, y: entrance.y - 16 });

  const exTx = BORDER_TILES + exitCol * ROOM_W + 4;
  const exTy = BORDER_TILES + (GRID_ROWS - 1) * ROOM_H + 5;
  for (let dy = -2; dy <= 0; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      map.set(exTx + dx, exTy + dy, Tile.AIR);
    }
  }
  for (let dx = -1; dx <= 1; dx++) {
    map.set(exTx + dx, exTy + 1, Tile.DIRT);
  }
  const exit = { x: exTx * TILE_SIZE + 8, y: exTy * TILE_SIZE + 16 };
  torches.push({ x: exit.x - 16, y: exit.y - 16 });
  torches.push({ x: exit.x + 16, y: exit.y - 16 });

  // Explicitly carve open doorways & vertical shafts between every consecutive
  // pair of rooms on the solution path so it is 100% passable without bombs/ropes!
  for (let i = 0; i < solutionPath.length - 1; i++) {
    const a = solutionPath[i];
    const b = solutionPath[i + 1];
    const aBaseTx = BORDER_TILES + a.c * ROOM_W;
    const aBaseTy = BORDER_TILES + a.r * ROOM_H;
    const bBaseTx = BORDER_TILES + b.c * ROOM_W;
    const bBaseTy = BORDER_TILES + b.r * ROOM_H;

    if (a.r === b.r) {
      // Horizontal step between adjacent rooms on the solution path
      const leftRoomTx = Math.min(aBaseTx, bBaseTx);
      const seamX = leftRoomTx + ROOM_W; // right edge of left room is seamX-1, left edge of right room is seamX
      for (let tx = seamX - 2; tx <= seamX + 1; tx++) {
        for (let ry = 3; ry <= 5; ry++) {
          const cur = map.get(tx, aBaseTy + ry);
          if (cur !== Tile.LADDER) {
            map.set(tx, aBaseTy + ry, Tile.AIR);
          }
        }
        // Ensure solid or platform footing beneath the doorway
        if (!map.isSolid(tx, aBaseTy + 6) && map.get(tx, aBaseTy + 6) !== Tile.PLATFORM) {
          map.set(tx, aBaseTy + 6, Tile.PLATFORM);
        }
      }
    } else if (b.r === a.r + 1 && a.c === b.c) {
      // Vertical drop from room a down into room b
      // Use rx=5..7 if room a is the entrance room (so we stay clear of the entrance pad at rx=1..3)
      const shaftStartRx = a.r === 0 && a.c === startCol ? 5 : 4;
      const shaftEndRx = shaftStartRx + 2;
      for (let rx = shaftStartRx; rx <= shaftEndRx; rx++) {
        const tx = aBaseTx + rx;
        // Clear lower half of upper room (ry=4..7) and upper entry of lower room (ry=0..2)
        for (let ty = aBaseTy + 4; ty <= bBaseTy + 2; ty++) {
          const cur = map.get(tx, ty);
          if (cur !== Tile.LADDER && cur !== Tile.PLATFORM) {
            map.set(tx, ty, Tile.AIR);
          }
        }
      }
      // Place a climbable ladder along one side of the drop shaft and a mid-shaft catch platform
      // so no vertical drop ever forces >6 tiles of fall damage!
      const ladderTx = aBaseTx + shaftStartRx;
      for (let ty = aBaseTy + 4; ty <= bBaseTy + 5; ty++) {
        if (map.get(ladderTx, ty) !== Tile.BORDER) {
          map.set(ladderTx, ty, Tile.LADDER);
        }
      }
      // Mid-shaft wooden catch platform on the opposite side of the shaft
      const catchTx = aBaseTx + shaftEndRx;
      const catchTy = bBaseTy + 1;
      if (map.get(catchTx, catchTy) === Tile.AIR) {
        map.set(catchTx, catchTy, Tile.PLATFORM);
      }
    }
  }

  // Also ensure a clear walking path across the interior of the entrance room to its exit edge/shaft
  const startBaseTx = BORDER_TILES + startCol * ROOM_W;
  const startBaseTy = BORDER_TILES + 0;
  for (let rx = 2; rx <= 7; rx++) {
    for (let ry = 4; ry <= 5; ry++) {
      const cur = map.get(startBaseTx + rx, startBaseTy + ry);
      if (cur !== Tile.LADDER && cur !== Tile.PLATFORM) {
        map.set(startBaseTx + rx, startBaseTy + ry, Tile.AIR);
      }
    }
  }

  // Final BFS reachability check from entrance to exit: if blocked anywhere, carve a direct connecting tunnel
  if (!isReachable(map, entTx, entTy, exTx, exTy)) {
    for (const step of solutionPath) {
      const btx = BORDER_TILES + step.c * ROOM_W;
      const bty = BORDER_TILES + step.r * ROOM_H;
      for (let rx = 1; rx < ROOM_W - 1; rx++) {
        map.set(btx + rx, bty + 4, Tile.AIR);
        map.set(btx + rx, bty + 5, Tile.AIR);
      }
    }
  }

  // Convert ~35% of contiguous vertical ladder columns into pre-hung ropes
  for (let tx = BORDER_TILES; tx < map.w - BORDER_TILES; tx++) {
    let ty = BORDER_TILES;
    while (ty < map.h - BORDER_TILES) {
      if (map.get(tx, ty) === Tile.LADDER) {
        const startY = ty;
        while (ty < map.h - BORDER_TILES && map.get(tx, ty) === Tile.LADDER) {
          ty++;
        }
        // Convert the entire contiguous shaft into a rope so shafts stay cohesive
        if (ty - startY >= 2 && rng.chance(0.35)) {
          for (let y = startY; y < ty; y++) {
            map.set(tx, y, Tile.ROPE);
          }
        }
      } else {
        ty++;
      }
    }
  }

  // Guarantee the Exit Door alcove is NEVER obscured by ladders, platforms, webs, or pickups
  for (let dy = -2; dy <= 0; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      map.set(exTx + dx, exTy + dy, Tile.AIR);
    }
  }
  for (let dx = -1; dx <= 1; dx++) {
    map.set(exTx + dx, exTy + 1, Tile.DIRT);
  }
  // Remove any pickup spawned directly in front of the exit door
  for (let i = pickups.length - 1; i >= 0; i--) {
    if (Math.hypot(pickups[i].x - exit.x, pickups[i].y - (exit.y - 10)) < 22) {
      pickups.splice(i, 1);
    }
  }

  // Place Rescuable Companion (Cave Pug)
  let companionPos: { x: number; y: number } | null = null;
  for (let tries = 0; tries < 40; tries++) {
    const r = rng.int(1, GRID_ROWS - 1);
    const c = rng.int(0, GRID_COLS - 1);
    if (shopRoom && shopRoom.r === r && shopRoom.c === c) continue;
    if (isSnakePitCell(r, c)) continue;
    const tx = BORDER_TILES + c * ROOM_W + rng.int(2, 7);
    const ty = BORDER_TILES + r * ROOM_H + 5;
    if (map.get(tx, ty) === Tile.AIR && map.isSolid(tx, ty + 1)) {
      companionPos = { x: tx * TILE_SIZE + 8, y: ty * TILE_SIZE + 8 };
      break;
    }
  }

  // Remove any enemy spawning dangerously close to the entrance (5.5 tiles = 88px safe zone)
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (Math.hypot(enemies[i].x - entrance.x, enemies[i].y - entrance.y) < 88) {
      enemies.splice(i, 1);
    }
  }
  // Never leave an arrow trap aimed directly at the entrance spawn row
  for (let dx = -7; dx <= 7; dx++) {
    const t = map.get(entTx + dx, entTy);
    if ((t === Tile.ARROW_R && dx < 0) || (t === Tile.ARROW_L && dx > 0)) {
      map.set(entTx + dx, entTy, Tile.DIRT);
    }
  }

  // Place Golden Key + Locked Chest (contains Udjat Eye!) in separate rooms in The Mines
  // Only spawn if the player hasn't already unlocked the Udjat Eye!
  if (biome === 'mines' && !hasUdjatEye) {
    const findSpot = (minRow: number, maxRow: number): { x: number; y: number } | null => {
      for (let tries = 0; tries < 50; tries++) {
        const r = rng.int(minRow, maxRow);
        const c = rng.int(0, GRID_COLS - 1);
        if (shopRoom && shopRoom.r === r && shopRoom.c === c) continue;
        if (isSnakePitCell(r, c)) continue;
        const tx = BORDER_TILES + c * ROOM_W + rng.int(2, 7);
        const ty = BORDER_TILES + r * ROOM_H + 5;
        if (map.get(tx, ty) === Tile.AIR && map.isSolid(tx, ty + 1)) {
          const px = tx * TILE_SIZE + 8;
          const py = ty * TILE_SIZE + 8;
          if (Math.hypot(px - exit.x, py - exit.y) > 36 && Math.hypot(px - entrance.x, py - entrance.y) > 36) {
            return { x: px, y: py };
          }
        }
      }
      return null;
    };
    const keySpot = findSpot(0, 2);
    const chestSpot = findSpot(2, GRID_ROWS - 1);
    if (keySpot && chestSpot) {
      pickups.push({ x: keySpot.x, y: keySpot.y, kind: 'key' });
      pickups.push({ x: chestSpot.x, y: chestSpot.y, kind: 'locked_chest' });
    }
  }

  return {
    map,
    biome,
    isBossLevel: false,
    isDarkLevel,
    levelFeeling,
    entrance,
    exit,
    torches,
    enemies,
    pickups,
    shop: shopBounds,
    idolPos,
    altarPos,
    companionPos,
    crushTraps,
    landmines,
  };
}

function isReachable(map: TileMap, startX: number, startY: number, goalX: number, goalY: number): boolean {
  const visited = new Uint8Array(map.w * map.h);
  const queue: number[] = [startY * map.w + startX];
  visited[startY * map.w + startX] = 1;
  let head = 0;

  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % map.w;
    const y = (idx - x) / map.w;
    if (Math.abs(x - goalX) <= 1 && Math.abs(y - goalY) <= 1) {
      return true;
    }
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (!map.inBounds(nx, ny)) continue;
      const nIdx = ny * map.w + nx;
      if (visited[nIdx]) continue;
      if (map.isSolid(nx, ny)) continue;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }
  return false;
}

function generateOlmecArena(map: TileMap, biome: BiomeId, rng: RNG): GeneratedLevel {
  const floorTop = Math.floor(map.h * 0.6);
  const lavaTop = floorTop + 7;

  for (let ty = BORDER_TILES; ty < map.h - BORDER_TILES; ty++) {
    for (let tx = BORDER_TILES; tx < map.w - BORDER_TILES; tx++) {
      if (ty >= lavaTop) {
        map.set(tx, ty, Tile.LAVA);
      } else if (ty >= floorTop) {
        if (tx < BORDER_TILES + 5 || tx >= map.w - BORDER_TILES - 5) {
          map.set(tx, ty, Tile.BORDER);
        } else {
          map.set(tx, ty, Tile.DIRT);
        }
      } else {
        map.set(tx, ty, Tile.AIR);
      }
    }
  }

  const ledgeY = floorTop - 7;
  for (let ty = ledgeY; ty < floorTop; ty++) {
    map.set(BORDER_TILES + 2, ty, Tile.LADDER);
    map.set(map.w - BORDER_TILES - 3, ty, Tile.LADDER);
  }
  for (let tx = BORDER_TILES + 1; tx < BORDER_TILES + 8; tx++) {
    map.set(tx, ledgeY, Tile.PLATFORM);
  }
  for (let tx = map.w - BORDER_TILES - 8; tx < map.w - BORDER_TILES - 1; tx++) {
    map.set(tx, ledgeY, Tile.PLATFORM);
  }

  const entrance = { x: (BORDER_TILES + 3) * TILE_SIZE + 8, y: floorTop * TILE_SIZE };
  const exit = { x: (map.w - BORDER_TILES - 3) * TILE_SIZE + 8, y: floorTop * TILE_SIZE };

  const torches = [
    { x: entrance.x + 20, y: entrance.y - 24 },
    { x: exit.x - 20, y: exit.y - 24 },
    { x: (map.w / 2) * TILE_SIZE - 110, y: (floorTop - 5) * TILE_SIZE },
    { x: (map.w / 2) * TILE_SIZE + 110, y: (floorTop - 5) * TILE_SIZE },
  ];

  const pickups: SpawnPoint[] = [
    { x: (BORDER_TILES + 4) * TILE_SIZE + 8, y: (ledgeY - 1) * TILE_SIZE + 8, kind: 'crate' },
    { x: (map.w - BORDER_TILES - 5) * TILE_SIZE + 8, y: (ledgeY - 1) * TILE_SIZE + 8, kind: 'crate' },
    { x: (map.w / 2 - 5) * TILE_SIZE, y: (floorTop - 1) * TILE_SIZE + 8, kind: 'gold_pile' },
    { x: (map.w / 2 + 5) * TILE_SIZE, y: (floorTop - 1) * TILE_SIZE + 8, kind: 'gold_pile' },
  ];

  for (let i = 0; i < 8; i++) {
    map.buried.push({
      tx: rng.int(BORDER_TILES + 6, map.w - BORDER_TILES - 7),
      ty: rng.int(floorTop + 1, lavaTop - 2),
      kind: 'ruby',
    });
  }

  return {
    map,
    biome,
    isBossLevel: true,
    isDarkLevel: false,
    levelFeeling: "OLMEC'S LAIR — LURE HIM INTO THE LAVA!",
    entrance,
    exit,
    torches,
    enemies: [],
    pickups,
    shop: null,
    idolPos: null,
    altarPos: null,
    companionPos: null,
    crushTraps: [],
    landmines: [],
  };
}
