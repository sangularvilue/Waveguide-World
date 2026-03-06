/**
 * Load a level from JSON, initialize camera and spawn player.
 */

import type { LevelData } from '../../shared/level-format';
import { createEmptyLevel, deserializeLevel } from '../../shared/level-format';
import { GAME_TILE_SIZE } from '../../shared/constants';
import { createCamera, snapCamera, type Camera } from './camera';
import { createPlayer, type Player } from '../entities/player';
import w1_1 from '../../levels/w1-1.json';
import w1_2 from '../../levels/w1-2.json';
import type { RunnerLevelData } from '../game/runner-state';

export interface LoadedLevel {
  level: LevelData;
  player: Player;
  camera: Camera;
}

/** Load level from JSON string. */
export function loadLevelFromJson(json: string): LoadedLevel {
  const level = deserializeLevel(json);
  return initLevel(level);
}

/** Load level from localStorage (test play from editor), or the bundled w1-1.json. */
export function loadTestLevel(): LoadedLevel | null {
  // Editor test-play takes priority
  const json = localStorage.getItem('waveguide-world-test-level');
  if (json) {
    try { return loadLevelFromJson(json); } catch { /* fall through */ }
  }
  // Load bundled level
  try {
    const level = w1_1 as unknown as LevelData;
    return initLevel(level);
  } catch {
    return null;
  }
}

/** Create a simple test level for development (fallback). */
export function createTestLevel(): LoadedLevel {
  const level = createEmptyLevel(50, 13);
  level.name = 'Test Level';

  // Floor
  for (let x = 0; x < level.width; x++) {
    level.tiles[(level.height - 1) * level.width + x] = 1; // glass block
    level.tiles[(level.height - 2) * level.width + x] = 13; // solid block
  }

  // Some platforms
  for (let x = 5; x < 10; x++) {
    level.tiles[8 * level.width + x] = 4; // one-way platform
  }
  for (let x = 12; x < 17; x++) {
    level.tiles[6 * level.width + x] = 1; // glass block
  }
  for (let x = 20; x < 24; x++) {
    level.tiles[9 * level.width + x] = 4; // platform
  }

  // Walls
  for (let y = 5; y < level.height - 2; y++) {
    level.tiles[y * level.width + 18] = 2; // mirror block
  }

  // Lens blocks (? blocks)
  level.tiles[8 * level.width + 7] = 5;
  level.tiles[6 * level.width + 14] = 5;

  // A gap/pit
  level.tiles[(level.height - 1) * level.width + 28] = 0;
  level.tiles[(level.height - 2) * level.width + 28] = 0;
  level.tiles[(level.height - 1) * level.width + 29] = 0;
  level.tiles[(level.height - 2) * level.width + 29] = 0;

  // Hazard at bottom of pit
  level.tiles[(level.height - 1) * level.width + 28] = 12;
  level.tiles[(level.height - 1) * level.width + 29] = 12;

  // Some lumens
  level.entities.push(
    { type: 'lumen', x: 6 * 16 + 8, y: 7 * 16 + 8 },
    { type: 'lumen', x: 7 * 16 + 8, y: 7 * 16 + 8 },
    { type: 'lumen', x: 8 * 16 + 8, y: 7 * 16 + 8 },
    { type: 'lumen', x: 14 * 16 + 8, y: 5 * 16 + 8 },
    { type: 'dead_pixel', x: 22 * 16 + 8, y: 8 * 16 + 4, props: { patrolRange: 48, speed: 0.5 } },
  );

  level.playerStart = { x: 3 * GAME_TILE_SIZE, y: (level.height - 3) * GAME_TILE_SIZE };

  return initLevel(level);
}

/** Load the runner level data for w1-2. */
export function loadRunnerLevel(id: string): RunnerLevelData | null {
  if (id === 'w1-2') {
    const raw = w1_2 as any;
    return {
      name: raw.name,
      length: raw.length,
      corridorWidth: raw.corridorWidth,
      speed: raw.speed,
      curves: raw.curves,
      obstacles: raw.obstacles.map((o: any) => ({ ...o, active: true })),
      lumens: raw.lumens.map((l: any) => ({ ...l, collected: false })),
    };
  }
  return null;
}

function initLevel(level: LevelData): LoadedLevel {
  const pixW = level.width * GAME_TILE_SIZE;
  const pixH = level.height * GAME_TILE_SIZE;
  const player = createPlayer(level.playerStart.x, level.playerStart.y);
  player.checkpointX = level.playerStart.x;
  player.checkpointY = level.playerStart.y;
  const camera = createCamera(pixW, pixH);
  snapCamera(camera, level.playerStart.x, level.playerStart.y);
  return { level, player, camera };
}
