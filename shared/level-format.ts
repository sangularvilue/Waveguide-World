/**
 * Level data format, validation, and serialization helpers.
 */

import { GAME_TILE_SIZE } from './constants';

export interface EntitySpawn {
  type: string;
  x: number;
  y: number;
  props?: Record<string, any>;
}

export interface LevelData {
  name: string;
  world: number;
  level: number;
  width: number;              // in tiles
  height: number;             // in tiles
  tileSize: number;           // always 16
  tiles: number[];            // width*height, row-major tile IDs
  bgTiles?: number[];         // decoration layer
  entities: EntitySpawn[];
  playerStart: { x: number; y: number };
  scrollBounds?: { minX: number; maxX: number; minY: number; maxY: number };
  properties?: {
    music?: string;
    theme?: string;
    splitMode?: boolean;
    autoScroll?: { speed: number; direction: 'right' | 'up' };
  };
}

/** Create an empty level with given dimensions (in tiles). */
export function createEmptyLevel(width: number, height: number): LevelData {
  return {
    name: 'Untitled',
    world: 1,
    level: 1,
    width,
    height,
    tileSize: GAME_TILE_SIZE,
    tiles: new Array(width * height).fill(0),
    entities: [],
    playerStart: { x: 32, y: height * GAME_TILE_SIZE - 48 },
  };
}

/** Get tile ID at grid position. Returns 0 if out of bounds. */
export function getTileAt(level: LevelData, gx: number, gy: number): number {
  if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) return 0;
  return level.tiles[gy * level.width + gx] ?? 0;
}

/** Set tile ID at grid position. No-op if out of bounds. */
export function setTileAt(level: LevelData, gx: number, gy: number, tileId: number): void {
  if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) return;
  level.tiles[gy * level.width + gx] = tileId;
}

/** Get background tile at grid position. */
export function getBgTileAt(level: LevelData, gx: number, gy: number): number {
  if (!level.bgTiles || gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) return 0;
  return level.bgTiles[gy * level.width + gx] ?? 0;
}

/** Set background tile at grid position. */
export function setBgTileAt(level: LevelData, gx: number, gy: number, tileId: number): void {
  if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) return;
  if (!level.bgTiles) {
    level.bgTiles = new Array(level.width * level.height).fill(0);
  }
  level.bgTiles[gy * level.width + gx] = tileId;
}

/** Validate level data. Returns array of error strings (empty = valid). */
export function validateLevel(data: any): string[] {
  const errors: string[] = [];
  if (!data || typeof data !== 'object') {
    errors.push('Level data must be an object');
    return errors;
  }
  if (typeof data.name !== 'string') errors.push('Missing or invalid name');
  if (typeof data.width !== 'number' || data.width < 1) errors.push('Invalid width');
  if (typeof data.height !== 'number' || data.height < 1) errors.push('Invalid height');
  if (!Array.isArray(data.tiles)) errors.push('Missing tiles array');
  else if (data.tiles.length !== data.width * data.height) {
    errors.push(`Tiles array length ${data.tiles.length} doesn't match ${data.width}x${data.height}`);
  }
  if (!Array.isArray(data.entities)) errors.push('Missing entities array');
  if (!data.playerStart || typeof data.playerStart.x !== 'number') {
    errors.push('Missing or invalid playerStart');
  }
  return errors;
}

/** Serialize level to JSON string. */
export function serializeLevel(level: LevelData): string {
  return JSON.stringify(level, null, 2);
}

/** Deserialize level from JSON string. Throws on invalid data. */
export function deserializeLevel(json: string): LevelData {
  const data = JSON.parse(json);
  const errors = validateLevel(data);
  if (errors.length > 0) {
    throw new Error(`Invalid level data: ${errors.join(', ')}`);
  }
  // Ensure tileSize default
  data.tileSize = data.tileSize ?? GAME_TILE_SIZE;
  return data as LevelData;
}

/** Resize a level, preserving existing tiles where possible. */
export function resizeLevel(level: LevelData, newWidth: number, newHeight: number): void {
  const newTiles = new Array(newWidth * newHeight).fill(0);
  const newBg = level.bgTiles ? new Array(newWidth * newHeight).fill(0) : undefined;
  const copyW = Math.min(level.width, newWidth);
  const copyH = Math.min(level.height, newHeight);

  for (let y = 0; y < copyH; y++) {
    for (let x = 0; x < copyW; x++) {
      newTiles[y * newWidth + x] = level.tiles[y * level.width + x]!;
      if (newBg && level.bgTiles) {
        newBg[y * newWidth + x] = level.bgTiles[y * level.width + x]!;
      }
    }
  }

  level.tiles = newTiles;
  level.bgTiles = newBg;
  level.width = newWidth;
  level.height = newHeight;
}
