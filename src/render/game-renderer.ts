/**
 * Full-frame game renderer.
 * Pipeline: clear → bg tiles → fg tiles → entities → player → HUD → effects.
 */

import { BUF_W, BUF_H, GAME_TILE_SIZE } from '../../shared/constants';
import { blitTile, blitTileDithered, fillEllipseDithered, setPixelDithered, drawLine, setPixel } from '../../shared/draw';
import { getTile } from '../../shared/tile-registry';
import { getTileAt, getBgTileAt, type LevelData } from '../../shared/level-format';
import type { Camera } from '../world/camera';
import type { Player } from '../entities/player';
import { getPlayerAnimKey } from '../entities/player';
import { drawSpriteWorld } from './sprite-renderer';
import { drawHud } from './hud';
import { drawEffects } from './effects';
import type { GameState } from '../game/game-state';
import { getFiberTransitCenter } from '../game/fiber-pipe';

// ── Ghost trail for bright Lux ──
const TRAIL_LENGTH = 16;
const trail: { x: number; y: number }[] = [];
let lastTrailTick = -1;

/** Record player position for trail (call every tick). */
function updateTrail(player: Player, tick: number, isBright: boolean): void {
  if (!isBright) {
    trail.length = 0;
    lastTrailTick = -1;
    return;
  }
  // Only record every other tick to space the trail out
  if (tick === lastTrailTick) return;
  lastTrailTick = tick;

  const cx = player.body.x + player.body.w / 2;
  const cy = player.body.y + player.body.h / 2;
  trail.unshift({ x: cx, y: cy });
  if (trail.length > TRAIL_LENGTH) trail.length = TRAIL_LENGTH;
}

/** Draw the ghost trail — a tapering comet tail with dithered shading. */
function drawTrail(buf: Uint8Array, camX: number, camY: number, facingRight: boolean): void {
  if (trail.length < 2) return;

  for (let i = 1; i < trail.length; i++) {
    const t = i / trail.length; // 0 = near player, 1 = far end
    const pos = trail[i]!;
    const sx = Math.round(pos.x - camX);
    const sy = Math.round(pos.y - camY);

    // Tapering: wide near player, narrow at tail tip
    const halfW = Math.max(1, Math.round((1 - t) * 6));
    const halfH = Math.max(1, Math.round((1 - t) * 4));

    // Dither fades from 0.8 near body to 0.1 at tip
    const shade = 0.8 * (1 - t * t);

    fillEllipseDithered(buf, BUF_W, sx, sy, halfW, halfH, shade);
  }

  // Draw a pointed tip at the very end
  if (trail.length >= 3) {
    const tip = trail[trail.length - 1]!;
    const sx = Math.round(tip.x - camX);
    const sy = Math.round(tip.y - camY);
    setPixelDithered(buf, BUF_W, sx, sy, 0.3);
  }
}

// ── Beam rendering ──

/** Draw a beam line with dithered glow. Core = solid white, glow = dithered 1px each side. */
function drawBeamLine(
  buf: Uint8Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  camX: number,
  camY: number,
): void {
  const sx0 = Math.round(x0 - camX);
  const sy0 = Math.round(y0 - camY);
  const sx1 = Math.round(x1 - camX);
  const sy1 = Math.round(y1 - camY);

  // Core beam — solid white
  drawLine(buf, BUF_W, BUF_H, sx0, sy0, sx1, sy1, 1);

  // Determine if beam is more horizontal or vertical for glow offset
  const dx = Math.abs(sx1 - sx0);
  const dy = Math.abs(sy1 - sy0);

  if (dx >= dy) {
    // Mostly horizontal — glow above and below
    drawGlowLine(buf, sx0, sy0 - 1, sx1, sy1 - 1, 0.5);
    drawGlowLine(buf, sx0, sy0 + 1, sx1, sy1 + 1, 0.5);
  } else {
    // Mostly vertical — glow left and right
    drawGlowLine(buf, sx0 - 1, sy0, sx1 - 1, sy1, 0.5);
    drawGlowLine(buf, sx0 + 1, sy0, sx1 + 1, sy1, 0.5);
  }
}

/** Draw a dithered glow line (Bresenham with dithered pixels). */
function drawGlowLine(
  buf: Uint8Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  shade: number,
): void {
  let dx = Math.abs(x1 - x0);
  let dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let cx = x0;
  let cy = y0;
  for (;;) {
    setPixelDithered(buf, BUF_W, cx, cy, shade);
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; cx += sx; }
    if (e2 <= dx) { err += dx; cy += sy; }
  }
}

// ── Dithered tile types — tiles that should render with texture shading ──
const DITHERED_TILES: Record<number, number> = {
  8: 0.6,   // Smudge Zone — hazy
  10: 0.5,  // Refraction Zone — translucent
  11: 0.4,  // Scattering Wind — faint
  7: 0.7,   // Prism Track — semi-transparent
  17: 0.3,  // Light Door (open) — faded
};

/**
 * Render a complete frame to the pixel buffer.
 */
export function renderFrame(buf: Uint8Array, state: GameState): void {
  const { level, player, camera, entities } = state;

  // 1. Clear + dithered background (faint starfield)
  buf.fill(0);
  // Subtle dithered background — very faint grid pattern that scrolls with camera
  // Gives depth to empty space (like looking into the display stack)
  for (let sy = 0; sy < BUF_H; sy += 32) {
    for (let sx = 0; sx < BUF_W; sx += 32) {
      const wx = sx + Math.round(camera.x * 0.3); // parallax
      const wy = sy + Math.round(camera.y * 0.3);
      // Sparse dots at grid intersections
      if ((wx & 31) < 2 && (wy & 31) < 2) {
        const px = sx + (wx & 1);
        const py = sy + (wy & 1);
        if (px >= 0 && px < BUF_W && py >= 0 && py < BUF_H) {
          buf[py * BUF_W + px] = 1;
        }
      }
    }
  }

  // Calculate visible tile range
  const startGx = Math.max(0, Math.floor(camera.x / GAME_TILE_SIZE) - 1);
  const startGy = Math.max(0, Math.floor(camera.y / GAME_TILE_SIZE) - 1);
  const endGx = Math.min(level.width, Math.ceil((camera.x + BUF_W) / GAME_TILE_SIZE) + 1);
  const endGy = Math.min(level.height, Math.ceil((camera.y + BUF_H) / GAME_TILE_SIZE) + 1);

  // 2. Background decoration tiles
  if (level.bgTiles) {
    for (let gy = startGy; gy < endGy; gy++) {
      for (let gx = startGx; gx < endGx; gx++) {
        const tileId = getBgTileAt(level, gx, gy);
        if (tileId === 0) continue;
        const tile = getTile(tileId);
        const sx = gx * GAME_TILE_SIZE - Math.round(camera.x);
        const sy = gy * GAME_TILE_SIZE - Math.round(camera.y);
        blitTile(buf, BUF_W, BUF_H, tile.pixels, GAME_TILE_SIZE, sx, sy);
      }
    }
  }

  // 3. Foreground tiles (with dithering for special tile types)
  for (let gy = startGy; gy < endGy; gy++) {
    for (let gx = startGx; gx < endGx; gx++) {
      const tileId = getTileAt(level, gx, gy);
      if (tileId === 0) continue;
      const tile = getTile(tileId);
      const sx = gx * GAME_TILE_SIZE - Math.round(camera.x);
      const sy = gy * GAME_TILE_SIZE - Math.round(camera.y);
      const ditherShade = DITHERED_TILES[tileId];
      if (ditherShade !== undefined) {
        blitTileDithered(buf, BUF_W, BUF_H, tile.pixels, GAME_TILE_SIZE, sx, sy, ditherShade);
      } else {
        blitTile(buf, BUF_W, BUF_H, tile.pixels, GAME_TILE_SIZE, sx, sy);
      }
    }
  }

  // 4. Entities (enemies, items, etc.)
  if (entities) {
    for (const ent of entities) {
      if (!ent.active) continue;
      // Spatial culling
      const sx = ent.body.x - camera.x;
      const sy = ent.body.y - camera.y;
      if (sx + ent.body.w < -16 || sx > BUF_W + 16) continue;
      if (sy + ent.body.h < -16 || sy > BUF_H + 16) continue;

      drawSpriteWorld(
        buf, camera,
        ent.type, ent.animKey,
        ent.animFrame,
        ent.body.x, ent.body.y,
        !ent.facingRight,
      );
    }
  }

  // 4.5 Beams
  if (state.beams) {
    for (const beam of state.beams) {
      // Fade beam as lifetime decreases (starts at 15)
      const opacity = Math.min(1, beam.lifetime / 8);
      for (const seg of beam.segments) {
        if (opacity >= 0.8) {
          drawBeamLine(buf, seg.x0, seg.y0, seg.x1, seg.y1, camera.x, camera.y);
        } else {
          // Fading beam — only draw dithered core
          const sx0 = Math.round(seg.x0 - camera.x);
          const sy0 = Math.round(seg.y0 - camera.y);
          const sx1 = Math.round(seg.x1 - camera.x);
          const sy1 = Math.round(seg.y1 - camera.y);
          drawGlowLine(buf, sx0, sy0, sx1, sy1, opacity);
        }
      }
    }
  }

  // 5. Player + ghost trail (or fiber transit dot)
  if (state.fiberTransit) {
    // Draw 3×3 white dot at player center during fiber transit
    const center = getFiberTransitCenter(state.fiberTransit, player.body);
    const sx = Math.round(center.x - camera.x);
    const sy = Math.round(center.y - camera.y);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const px = sx + dx;
        const py = sy + dy;
        if (px >= 0 && px < BUF_W && py >= 0 && py < BUF_H) {
          buf[py * BUF_W + px] = 1;
        }
      }
    }
  } else {
    const isBright = player.state === 'bright' || player.state === 'coherent';
    updateTrail(player, state.tick, isBright);

    // Draw trail BEHIND the player
    if (isBright && trail.length > 1) {
      drawTrail(buf, camera.x, camera.y, player.body.facingRight);
    }

    if (player.invincibleTimer === 0 || (player.invincibleTimer % 4) < 2) {
      const animKey = getPlayerAnimKey(player);
      const spriteType = isBright ? 'lux_bright' : 'lux';
      // Bright form is larger (14×20 vs 10×16) — offset to keep feet aligned
      const offsetX = isBright ? player.body.x - 2 : player.body.x;
      const offsetY = isBright ? player.body.y - 4 : player.body.y;
      drawSpriteWorld(
        buf, camera,
        spriteType, animKey,
        player.animFrame,
        offsetX, offsetY,
        !player.body.facingRight,
      );
    }
  }

  // 6. HUD overlay
  const levelLabel = `W${level.world}-${level.level}`;
  drawHud(buf, player, levelLabel);

  // 7. Effects
  drawEffects(buf, camera.x, camera.y);
}
