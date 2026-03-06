/**
 * Beam raycast — DDA grid traversal with mirror reflection and switch activation.
 */

import { GAME_TILE_SIZE } from '../../shared/constants';
import { getTile } from '../../shared/tile-registry';
import { getTileAt, setTileAt, type LevelData } from '../../shared/level-format';
import type { GameEntity } from '../game/game-state';

export interface RaySegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface RayHit {
  entity: GameEntity;
  type: 'mirror' | 'switch';
}

const MAX_REFLECTIONS = 5;
const MAX_DIST = 400; // pixels

/**
 * Cast a beam from (x0, y0) in direction (dirX, dirY).
 * Returns array of beam segments (reflecting off mirrors).
 * Side effect: activates switches and toggles linked doors/mirrors.
 */
export function raycast(
  level: LevelData,
  entities: GameEntity[],
  x0: number,
  y0: number,
  dirX: number,
  dirY: number,
): { segments: RaySegment[]; hits: RayHit[] } {
  const segments: RaySegment[] = [];
  const hits: RayHit[] = [];

  let cx = x0;
  let cy = y0;
  let dx = dirX;
  let dy = dirY;

  for (let bounce = 0; bounce <= MAX_REFLECTIONS; bounce++) {
    const result = castSingle(level, entities, cx, cy, dx, dy, hits);
    segments.push({ x0: cx, y0: cy, x1: result.x, y1: result.y });

    if (!result.reflect) break;

    // Continue from reflection point
    cx = result.x;
    cy = result.y;
    dx = result.newDx;
    dy = result.newDy;
  }

  return { segments, hits };
}

interface CastResult {
  x: number;
  y: number;
  reflect: boolean;
  newDx: number;
  newDy: number;
}

function castSingle(
  level: LevelData,
  entities: GameEntity[],
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  hits: RayHit[],
): CastResult {
  const T = GAME_TILE_SIZE;
  const noReflect: CastResult = { x: x0, y: y0, reflect: false, newDx: 0, newDy: 0 };

  // Step along the beam in small increments (2px steps for speed vs accuracy)
  const stepSize = 2;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return noReflect;

  const ndx = dx / len;
  const ndy = dy / len;
  const steps = Math.ceil(MAX_DIST / stepSize);

  let px = x0;
  let py = y0;

  for (let i = 0; i < steps; i++) {
    px += ndx * stepSize;
    py += ndy * stepSize;

    // Check level bounds
    const gx = Math.floor(px / T);
    const gy = Math.floor(py / T);

    if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) {
      return { x: px, y: py, reflect: false, newDx: 0, newDy: 0 };
    }

    // Check entity overlap first (mirror, switch)
    const entHit = checkEntityHit(entities, px, py, hits);
    if (entHit) {
      if (entHit.type === 'mirror') {
        const mirror = entHit.entity;
        const angle = mirror.props.angle ?? 45;
        let newDx: number, newDy: number;
        if (angle === 45) {
          // 45° mirror: (dx,dy) → (dy,dx) — swaps axes
          newDx = ndy;
          newDy = ndx;
        } else {
          // 135° mirror: (dx,dy) → (-dy,-dx) — swaps and negates
          newDx = -ndy;
          newDy = -ndx;
        }
        hits.push({ entity: mirror, type: 'mirror' });
        return { x: px, y: py, reflect: true, newDx, newDy };
      } else if (entHit.type === 'switch') {
        const sw = entHit.entity;
        if (!sw.props._beamHitThisCast) {
          sw.props._beamHitThisCast = true;
          hits.push({ entity: sw, type: 'switch' });
          activateSwitch(sw, level, entities);
        }
        // Beam passes through switches, doesn't stop
        continue;
      }
    }

    // Check tile collision
    const tileId = getTileAt(level, gx, gy);
    if (tileId === 0) continue;

    const tile = getTile(tileId);
    if (tile.collision === 'solid') {
      return { x: px, y: py, reflect: false, newDx: 0, newDy: 0 };
    }
  }

  // Max distance reached
  return { x: px, y: py, reflect: false, newDx: 0, newDy: 0 };
}

function checkEntityHit(
  entities: GameEntity[],
  px: number,
  py: number,
  alreadyHit: RayHit[],
): { entity: GameEntity; type: 'mirror' | 'switch' } | null {
  for (const ent of entities) {
    if (!ent.active) continue;
    if (ent.type !== 'mirror' && ent.type !== 'beam_switch') continue;
    // Skip carried mirrors
    if (ent.type === 'mirror' && ent.props.carried) continue;

    const b = ent.body;
    if (px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h) {
      if (ent.type === 'mirror') {
        // Don't re-reflect off same mirror
        if (alreadyHit.some(h => h.entity === ent)) continue;
        return { entity: ent, type: 'mirror' };
      }
      if (ent.type === 'beam_switch') {
        return { entity: ent, type: 'switch' };
      }
    }
  }
  return null;
}

/** Toggle a switch and its linked door tiles (toggles entire connected column). Also rotate linked mirrors. */
function activateSwitch(sw: GameEntity, level: LevelData, entities: GameEntity[]): void {
  sw.props.activated = !sw.props.activated;

  // Toggle linked door tile + any adjacent door tiles above/below
  const doorGx = sw.props.doorGx;
  const doorGy = sw.props.doorGy;
  if (doorGx !== undefined && doorGy !== undefined) {
    toggleDoor(level, doorGx, doorGy);
    // Also toggle connected door tiles above
    for (let y = doorGy - 1; y >= 0; y--) {
      const t = getTileAt(level, doorGx, y);
      if (t === 16 || t === 17) toggleDoor(level, doorGx, y);
      else break;
    }
    // Also toggle connected door tiles below
    for (let y = doorGy + 1; y < level.height; y++) {
      const t = getTileAt(level, doorGx, y);
      if (t === 16 || t === 17) toggleDoor(level, doorGx, y);
      else break;
    }
  }

  // Rotate linked mirror entity (if specified)
  const mirrorIdx = sw.props.linkedMirrorIdx;
  if (mirrorIdx !== undefined) {
    const target = entities[mirrorIdx];
    if (target && target.type === 'mirror' && !target.props.carried) {
      target.props.angle = target.props.angle === 45 ? 135 : 45;
    }
  }
}

function toggleDoor(level: LevelData, gx: number, gy: number): void {
  const t = getTileAt(level, gx, gy);
  if (t === 16) setTileAt(level, gx, gy, 17);
  else if (t === 17) setTileAt(level, gx, gy, 16);
}

/** Clear temporary beam-hit flags after a raycast. */
export function clearBeamHitFlags(entities: GameEntity[]): void {
  for (const ent of entities) {
    if (ent.props._beamHitThisCast) {
      delete ent.props._beamHitThisCast;
    }
  }
}
