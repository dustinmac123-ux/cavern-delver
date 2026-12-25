export const VIEW_W = 384;
export const VIEW_H = 216;
export const TILE_SIZE = 16;

export const ROOM_W = 10;
export const ROOM_H = 8;
export const GRID_COLS = 6;
export const GRID_ROWS = 5;
export const BORDER_TILES = 2;

export const LEVEL_TILES_W = GRID_COLS * ROOM_W + BORDER_TILES * 2; // 64
export const LEVEL_TILES_H = GRID_ROWS * ROOM_H + BORDER_TILES * 2; // 44

export const FIXED_DT = 1 / 60;

export const GRAVITY = 0.34;
export const MAX_FALL_SPEED = 6.2;
export const ICE_FRICTION = 0.96;
export const GROUND_FRICTION = 0.72;
export const AIR_FRICTION = 0.88;

export const GHOST_SPAWN_SECONDS = 180; // 3:00 per level

export type BiomeId = 'mines' | 'jungle' | 'ice' | 'temple';

export const BIOME_ORDER: BiomeId[] = ['mines', 'jungle', 'ice', 'temple'];
export const LEVELS_PER_BIOME = 4;
