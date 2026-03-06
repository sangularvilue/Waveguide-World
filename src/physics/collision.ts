/**
 * Tile-grid collision detection and resolution.
 */

import type { Body } from './body';
import type { LevelData } from '../../shared/level-format';
import { GAME_TILE_SIZE } from '../../shared/constants';
import { getTile, type CollisionType } from '../../shared/tile-registry';

/** Get the collision type at a world pixel position. */
export function getCollisionAt(level: LevelData, px: number, py: number): CollisionType {
  const gx = Math.floor(px / GAME_TILE_SIZE);
  const gy = Math.floor(py / GAME_TILE_SIZE);
  if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) return 'none';
  const tileId = level.tiles[gy * level.width + gx] ?? 0;
  return getTile(tileId).collision;
}

/** Check if a point hits a solid or platform tile. */
function isSolid(level: LevelData, px: number, py: number): boolean {
  const c = getCollisionAt(level, px, py);
  return c === 'solid' || c === 'breakable';
}

/** Check if position is hazardous. */
export function isHazard(level: LevelData, px: number, py: number): boolean {
  return getCollisionAt(level, px, py) === 'hazard';
}

/**
 * Resolve body collision against tile grid.
 * Moves body, applies velocity, resolves overlaps.
 */
export function resolveCollision(body: Body, level: LevelData): void {
  body.onGround = false;
  body.onWallLeft = false;
  body.onWallRight = false;

  // Move X
  body.x += body.vx;
  resolveX(body, level);

  // Move Y
  body.y += body.vy;
  resolveY(body, level);
}

function resolveX(body: Body, level: LevelData): void {
  const ts = GAME_TILE_SIZE;
  const top = body.y + 1;
  const bottom = body.y + body.h - 1;
  const mid = body.y + body.h / 2;

  if (body.vx > 0) {
    // Moving right — check right edge
    const right = body.x + body.w;
    if (isSolid(level, right, top) || isSolid(level, right, bottom) || isSolid(level, right, mid)) {
      body.x = Math.floor(right / ts) * ts - body.w;
      body.vx = 0;
      body.onWallRight = true;
    }
  } else if (body.vx < 0) {
    // Moving left — check left edge
    const left = body.x;
    if (isSolid(level, left, top) || isSolid(level, left, bottom) || isSolid(level, left, mid)) {
      body.x = Math.floor(left / ts) * ts + ts;
      body.vx = 0;
      body.onWallLeft = true;
    }
  }
}

function resolveY(body: Body, level: LevelData): void {
  const ts = GAME_TILE_SIZE;
  const left = body.x + 2;
  const right = body.x + body.w - 2;
  const mid = body.x + body.w / 2;

  if (body.vy > 0) {
    // Falling — check bottom edge
    const bottom = body.y + body.h;
    const hitSolid = isSolid(level, left, bottom) || isSolid(level, right, bottom) || isSolid(level, mid, bottom);

    // Check one-way platforms (only collide when falling onto the top surface)
    let hitPlatform = false;
    if (!hitSolid) {
      const prevBottom = bottom - body.vy;
      const gridY = Math.floor(bottom / ts);
      const tileTopY = gridY * ts;
      // Only collide if previous bottom was at or above the tile's top edge
      if (prevBottom <= tileTopY) {
        const c1 = getCollisionAt(level, left, bottom);
        const c2 = getCollisionAt(level, right, bottom);
        const c3 = getCollisionAt(level, mid, bottom);
        if (c1 === 'platform' || c2 === 'platform' || c3 === 'platform') {
          hitPlatform = true;
        }
      }
    }

    if (hitSolid || hitPlatform) {
      body.y = Math.floor(bottom / ts) * ts - body.h;
      body.vy = 0;
      body.onGround = true;
    }
  } else if (body.vy < 0) {
    // Rising — check top edge
    const top = body.y;
    if (isSolid(level, left, top) || isSolid(level, right, top) || isSolid(level, mid, top)) {
      body.y = Math.floor(top / ts) * ts + ts;
      body.vy = 0;
    }
  }
}

/**
 * Check if the player just bumped a tile from below.
 * Returns the grid coords {gx, gy} of the bumped tile, or null.
 * Call AFTER resolveCollision when body.vy was negative and is now 0.
 */
export function getBumpedTile(body: Body, level: LevelData): { gx: number; gy: number; tileId: number } | null {
  const ts = GAME_TILE_SIZE;
  // Check the tile just above the player's head
  const headY = body.y - 1;
  const midX = body.x + body.w / 2;
  const gx = Math.floor(midX / ts);
  const gy = Math.floor(headY / ts);
  if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) return null;
  const tileId = level.tiles[gy * level.width + gx] ?? 0;
  if (tileId === 0) return null;
  return { gx, gy, tileId };
}

/** Check if body overlaps any hazard tile. */
export function checkHazardOverlap(body: Body, level: LevelData): boolean {
  const ts = GAME_TILE_SIZE;
  const startGx = Math.floor(body.x / ts);
  const endGx = Math.floor((body.x + body.w - 1) / ts);
  const startGy = Math.floor(body.y / ts);
  const endGy = Math.floor((body.y + body.h - 1) / ts);

  for (let gy = startGy; gy <= endGy; gy++) {
    for (let gx = startGx; gx <= endGx; gx++) {
      if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) continue;
      const tileId = level.tiles[gy * level.width + gx] ?? 0;
      if (getTile(tileId).collision === 'hazard') return true;
    }
  }
  return false;
}
