/**
 * Fiber Pipe transport mechanic.
 * Walk into a contiguous chunk of fiber tiles (ID 6) and Lux gets absorbed,
 * slides through the connected path, and pops out on the other side.
 */

import type { Body } from '../physics/body';
import type { LevelData } from '../../shared/level-format';
import { GAME_TILE_SIZE } from '../../shared/constants';

const FIBER_TILE_ID = 6;
const TRANSIT_SPEED = 0.033; // ~2 tiles/sec at 60 ticks/sec

export interface FiberTransit {
  path: { gx: number; gy: number }[];  // grid cells from entry to exit
  pathIndex: number;                     // fractional index along path
  speed: number;                         // tiles per tick
  exitDir: { dx: number; dy: number };   // direction to push player on exit
  entryTick: number;                     // tick when transit started
}

/**
 * Check if the player should enter a fiber pipe.
 * Requires pushing into a wall with an adjacent fiber tile.
 * Returns a FiberTransit if entry is valid, null otherwise.
 */
export function checkFiberEntry(body: Body, level: LevelData, tick: number): FiberTransit | null {
  const ts = GAME_TILE_SIZE;
  // Player center in grid coords
  const cy = Math.floor((body.y + body.h / 2) / ts);

  let entryGx: number;
  let entryGy: number = cy;

  if (body.onWallRight) {
    // Pushing right — check tile to the right of player's right edge
    entryGx = Math.floor((body.x + body.w) / ts);
  } else if (body.onWallLeft) {
    // Pushing left — check tile to the left of player's left edge
    entryGx = Math.floor((body.x - 1) / ts);
  } else {
    return null;
  }

  // Verify the adjacent tile is fiber
  if (entryGx < 0 || entryGx >= level.width || entryGy < 0 || entryGy >= level.height) return null;
  const tileId = level.tiles[entryGy * level.width + entryGx] ?? 0;
  if (tileId !== FIBER_TILE_ID) return null;

  return buildFiberTransit(level, entryGx, entryGy, tick);
}

/**
 * BFS flood-fill from entry tile through connected fiber tiles.
 * Finds the farthest tile from entry and reconstructs the path.
 * Returns null if fewer than 2 fiber tiles are connected (single tile = no pipe).
 */
function buildFiberTransit(
  level: LevelData,
  entryGx: number,
  entryGy: number,
  tick: number,
): FiberTransit | null {
  const key = (gx: number, gy: number) => `${gx},${gy}`;
  const visited = new Set<string>();
  const parent = new Map<string, string | null>();

  const queue: { gx: number; gy: number }[] = [{ gx: entryGx, gy: entryGy }];
  visited.add(key(entryGx, entryGy));
  parent.set(key(entryGx, entryGy), null);

  let farthest = { gx: entryGx, gy: entryGy };
  let maxDist = 0;

  // 4-directional neighbors
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const dist = Math.abs(cur.gx - entryGx) + Math.abs(cur.gy - entryGy);
    if (dist > maxDist) {
      maxDist = dist;
      farthest = cur;
    }

    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      const nk = key(nx, ny);
      if (visited.has(nk)) continue;
      if (nx < 0 || nx >= level.width || ny < 0 || ny >= level.height) continue;
      const tid = level.tiles[ny * level.width + nx] ?? 0;
      if (tid !== FIBER_TILE_ID) continue;

      visited.add(nk);
      parent.set(nk, key(cur.gx, cur.gy));
      queue.push({ gx: nx, gy: ny });
    }
  }

  // Need at least 2 tiles for a pipe
  if (maxDist < 1) return null;

  // Reconstruct path from farthest back to entry, then reverse
  const path: { gx: number; gy: number }[] = [];
  let cur: string | null = key(farthest.gx, farthest.gy);
  while (cur !== null) {
    const [gxStr, gyStr] = cur.split(',');
    path.push({ gx: parseInt(gxStr!, 10), gy: parseInt(gyStr!, 10) });
    cur = parent.get(cur) ?? null;
  }
  path.reverse(); // entry → exit

  // Exit direction: from second-to-last to last tile, then one step beyond
  const last = path[path.length - 1]!;
  const prev = path.length >= 2 ? path[path.length - 2]! : path[0]!;
  const exitDir = {
    dx: last.gx - prev.gx,
    dy: last.gy - prev.gy,
  };
  // Fallback if single direction can't be determined
  if (exitDir.dx === 0 && exitDir.dy === 0) {
    exitDir.dx = 1;
  }

  return {
    path,
    pathIndex: 0,
    speed: TRANSIT_SPEED,
    exitDir,
    entryTick: tick,
  };
}

/**
 * Advance fiber transit each tick.
 * Interpolates player position along the path.
 * Returns true when transit is complete.
 */
export function tickFiberTransit(transit: FiberTransit, body: Body): boolean {
  transit.pathIndex += transit.speed;

  const maxIndex = transit.path.length - 1;
  if (transit.pathIndex >= maxIndex) {
    // Transit complete — place player one tile beyond exit
    const exit = transit.path[maxIndex]!;
    const ts = GAME_TILE_SIZE;
    body.x = (exit.gx + transit.exitDir.dx) * ts + (ts - body.w) / 2;
    body.y = (exit.gy + transit.exitDir.dy) * ts + (ts - body.h) / 2;
    // Give velocity push in exit direction
    body.vx = transit.exitDir.dx * 2;
    body.vy = transit.exitDir.dy * 2;
    body.onGround = false;
    body.onWallLeft = false;
    body.onWallRight = false;
    return true;
  }

  // Interpolate position between path nodes
  const ts = GAME_TILE_SIZE;
  const idx = Math.floor(transit.pathIndex);
  const frac = transit.pathIndex - idx;
  const a = transit.path[idx]!;
  const b = transit.path[Math.min(idx + 1, maxIndex)]!;

  const wx = (a.gx + (b.gx - a.gx) * frac) * ts + ts / 2;
  const wy = (a.gy + (b.gy - a.gy) * frac) * ts + ts / 2;

  body.x = wx - body.w / 2;
  body.y = wy - body.h / 2;
  body.vx = 0;
  body.vy = 0;

  return false;
}

/**
 * Get the world-pixel center of the player during fiber transit (for rendering the dot).
 */
export function getFiberTransitCenter(transit: FiberTransit, body: Body): { x: number; y: number } {
  return { x: body.x + body.w / 2, y: body.y + body.h / 2 };
}
