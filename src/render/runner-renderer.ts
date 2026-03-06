/**
 * Mode-7 style 3D corridor renderer for the runner level.
 * Scanline perspective projection with dithered depth shading.
 */

import { BUF_W, BUF_H } from '../../shared/constants';
import {
  setPixel, setPixelDithered, fillRect, hLine,
  blitScaled,
} from '../../shared/draw';
import { drawText, measureText } from '../../shared/font';
import { getEntity } from '../../shared/sprite-registry';
import type { RunnerState, RunnerCurvePoint, RunnerObstacle, RunnerLumenPickup } from '../game/runner-state';

const HORIZON_Y = 60;
const FOCAL_LEN = 160;
const CAM_HEIGHT = 80;
const MAX_RENDER_Z = 600;

/** Get accumulated curve offset at a given world Z. */
function getCurveOffset(curves: RunnerCurvePoint[], worldZ: number): number {
  let offset = 0;
  for (let i = 0; i < curves.length; i++) {
    const cp = curves[i]!;
    if (worldZ > cp.z) {
      const nextZ = i + 1 < curves.length ? curves[i + 1]!.z : worldZ;
      const extent = Math.min(worldZ, nextZ) - cp.z;
      offset += cp.dx * extent;
    }
  }
  return offset;
}

/** Project a world-space point to screen coordinates. */
function projectToScreen(
  z: number, worldX: number, cameraZ: number, curves: RunnerCurvePoint[],
): { sx: number; sy: number; scale: number } | null {
  const relZ = z - cameraZ;
  if (relZ <= 0 || relZ > MAX_RENDER_Z) return null;
  const scale = FOCAL_LEN / relZ;
  const curveOff = getCurveOffset(curves, z) - getCurveOffset(curves, cameraZ);
  const sx = BUF_W / 2 + (worldX + curveOff) * scale;
  const sy = HORIZON_Y + CAM_HEIGHT * scale;
  return { sx, sy, scale };
}

export function renderRunner(buf: Uint8Array, state: RunnerState): void {
  buf.fill(0);

  const { levelData, cameraZ } = state;
  const { corridorWidth, curves } = levelData;

  // ── Sky / ceiling tint ──
  // (drawn later per-scanline as mirrored ceiling)

  // ── Floor + walls scanline rendering ──
  for (let screenY = BUF_H - 1; screenY > HORIZON_Y; screenY--) {
    const distFromHorizon = screenY - HORIZON_Y;
    if (distFromHorizon <= 0) continue;

    const z = CAM_HEIGHT * FOCAL_LEN / distFromHorizon;
    if (z > MAX_RENDER_Z) continue;

    const worldZ = cameraZ + z;
    const scale = FOCAL_LEN / z;
    const curveOff = getCurveOffset(curves, worldZ) - getCurveOffset(curves, cameraZ);
    const centerX = BUF_W / 2 + curveOff * scale;
    const halfW = corridorWidth * scale / 2;

    // Depth fade
    const depthFade = Math.max(0.1, 1.0 - z / MAX_RENDER_Z);

    // Floor stripe pattern (lighter shading)
    const stripe = (Math.floor(worldZ / 20) & 1) ? 0.2 : 0.12;
    const floorShade = stripe * depthFade;

    const leftEdge = Math.floor(centerX - halfW);
    const rightEdge = Math.floor(centerX + halfW);

    // Floor scanline
    for (let x = Math.max(0, leftEdge); x < Math.min(BUF_W, rightEdge); x++) {
      setPixelDithered(buf, BUF_W, x, screenY, floorShade);
    }

    // Wall edges — solid white lines (1px each side)
    if (leftEdge >= 0 && leftEdge < BUF_W) {
      setPixel(buf, BUF_W, leftEdge, screenY, 1);
    }
    if (rightEdge >= 0 && rightEdge < BUF_W) {
      setPixel(buf, BUF_W, rightEdge, screenY, 1);
    }

    // Ceiling (mirror of floor, lighter than before)
    const ceilY = HORIZON_Y - (screenY - HORIZON_Y);
    if (ceilY >= 0 && ceilY < HORIZON_Y) {
      const ceilShade = floorShade * 0.4;
      for (let x = Math.max(0, leftEdge); x < Math.min(BUF_W, rightEdge); x++) {
        setPixelDithered(buf, BUF_W, x, ceilY, ceilShade);
      }
      // Ceiling wall edges — solid white lines
      if (leftEdge >= 0 && leftEdge < BUF_W) {
        setPixel(buf, BUF_W, leftEdge, ceilY, 1);
      }
      if (rightEdge >= 0 && rightEdge < BUF_W) {
        setPixel(buf, BUF_W, rightEdge, ceilY, 1);
      }
    }

    // Lane markers (dashed lines at 1/3 and 2/3 corridor width)
    const lane1X = Math.floor(centerX - corridorWidth * scale / 6);
    const lane2X = Math.floor(centerX + corridorWidth * scale / 6);
    const dashPhase = Math.floor(worldZ / 15) & 1;
    if (dashPhase && depthFade > 0.2) {
      if (lane1X >= 0 && lane1X < BUF_W) {
        setPixelDithered(buf, BUF_W, lane1X, screenY, 0.3 * depthFade);
      }
      if (lane2X >= 0 && lane2X < BUF_W) {
        setPixelDithered(buf, BUF_W, lane2X, screenY, 0.3 * depthFade);
      }
    }
  }

  // ── Vertical wall pillars (advance toward viewer) ──
  const PILLAR_SPACING = 60; // world Z distance between pillars
  const firstPillarZ = Math.ceil(cameraZ / PILLAR_SPACING) * PILLAR_SPACING;
  for (let pz = firstPillarZ; pz < cameraZ + MAX_RENDER_Z; pz += PILLAR_SPACING) {
    const relZ = pz - cameraZ;
    if (relZ <= 1) continue;
    const pScale = FOCAL_LEN / relZ;
    const curveOff = getCurveOffset(curves, pz) - getCurveOffset(curves, cameraZ);
    const cx = BUF_W / 2 + curveOff * pScale;
    const halfW = corridorWidth * pScale / 2;
    const leftX = Math.floor(cx - halfW);
    const rightX = Math.floor(cx + halfW);

    // Pillar height: from floor line to ceiling line at this Z
    const floorY = Math.floor(HORIZON_Y + CAM_HEIGHT * pScale);
    const ceilY = Math.floor(HORIZON_Y - CAM_HEIGHT * pScale);
    const topY = Math.max(0, ceilY);
    const botY = Math.min(BUF_H - 1, floorY);

    // Draw vertical lines on both walls
    if (leftX >= 0 && leftX < BUF_W) {
      for (let y = topY; y <= botY; y++) {
        setPixel(buf, BUF_W, leftX, y, 1);
      }
    }
    if (rightX >= 0 && rightX < BUF_W) {
      for (let y = topY; y <= botY; y++) {
        setPixel(buf, BUF_W, rightX, y, 1);
      }
    }
  }

  // ── Obstacles ──
  const deadPixelDef = getEntity('dead_pixel');
  for (const obs of levelData.obstacles) {
    if (!obs.active) continue;
    const obsWorldX = (obs.lane - 1) * (corridorWidth / 3);
    const proj = projectToScreen(obs.z, obsWorldX, cameraZ, curves);
    if (!proj) continue;

    // Draw obstacle as a scaled rectangle (barrier)
    const obsW = Math.max(2, Math.floor(12 * proj.scale));
    const obsH = Math.max(2, Math.floor(12 * proj.scale));
    const ox = Math.floor(proj.sx - obsW / 2);
    const oy = Math.floor(proj.sy - obsH);
    const depthFade = Math.max(0.2, 1.0 - (obs.z - cameraZ) / MAX_RENDER_Z);

    if (deadPixelDef && obsW >= 4) {
      // Use sprite with scaling
      const spriteFrame = deadPixelDef.frames.idle?.[0];
      if (spriteFrame) {
        blitScaled(buf, BUF_W, BUF_H, spriteFrame,
          deadPixelDef.width, deadPixelDef.height,
          ox, oy, proj.scale);
      }
    } else {
      // Fallback: filled rectangle
      for (let dy = 0; dy < obsH; dy++) {
        for (let dx = 0; dx < obsW; dx++) {
          setPixelDithered(buf, BUF_W, ox + dx, oy + dy, depthFade * 0.9);
        }
      }
    }
  }

  // ── Lumens ──
  for (const lumen of levelData.lumens) {
    if (lumen.collected) continue;
    const lumenWorldX = (lumen.lane - 1) * (corridorWidth / 3);
    const proj = projectToScreen(lumen.z, lumenWorldX, cameraZ, curves);
    if (!proj) continue;

    const lumenSize = Math.max(2, Math.floor(6 * proj.scale));
    const lx = Math.floor(proj.sx - lumenSize / 2);
    const ly = Math.floor(proj.sy - lumenSize - 4 * proj.scale);
    // Draw as a bright diamond
    for (let dy = 0; dy < lumenSize; dy++) {
      for (let dx = 0; dx < lumenSize; dx++) {
        const cx = dx - lumenSize / 2;
        const cy = dy - lumenSize / 2;
        if (Math.abs(cx) + Math.abs(cy) <= lumenSize / 2) {
          setPixel(buf, BUF_W, lx + dx, ly + dy, 1);
        }
      }
    }
  }

  // ── Player (Lux) ──
  const playerScreenX = BUF_W / 2 + state.playerX * 1.5;
  const playerScreenY = BUF_H - 20 - state.playerJumpHeight;
  const luxDef = getEntity('lux');
  if (luxDef) {
    const spriteFrame = luxDef.frames.idle?.[0];
    if (spriteFrame) {
      const px = Math.floor(playerScreenX - luxDef.width / 2);
      const py = Math.floor(playerScreenY - luxDef.height);
      // Draw player sprite at 1x scale (near camera)
      for (let row = 0; row < luxDef.height; row++) {
        for (let col = 0; col < luxDef.width; col++) {
          if (spriteFrame[row * luxDef.width + col]) {
            const sx = px + col;
            const sy = py + row;
            if (sx >= 0 && sx < BUF_W && sy >= 0 && sy < BUF_H) {
              buf[sy * BUF_W + sx] = 1;
            }
          }
        }
      }
    }
  }

  // Blink effect during hit cooldown
  if (state.hitCooldown > 0 && (state.hitCooldown & 4)) {
    // Flash the player area
    const px = Math.floor(playerScreenX - 5);
    const py = Math.floor(playerScreenY - 16);
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 10; col++) {
        const sx = px + col;
        const sy = py + row;
        if (sx >= 0 && sx < BUF_W && sy >= 0 && sy < BUF_H) {
          buf[sy * BUF_W + sx] ^= 1;
        }
      }
    }
  }

  // ── HUD ──
  fillRect(buf, BUF_W, 0, 0, BUF_W, 10, 0);

  // Lives (hearts)
  let hx = 2;
  for (let i = 0; i < state.lives; i++) {
    drawHeartIcon(buf, BUF_W, hx, 1);
    hx += 7;
  }

  // Lumens count
  const lumenStr = '*' + String(state.lumensCollected).padStart(3, '0');
  drawText(buf, BUF_W, hx + 4, 2, lumenStr);

  // Level name
  const name = levelData.name.toUpperCase();
  const nameW = measureText(name);
  drawText(buf, BUF_W, BUF_W - nameW - 2, 2, name);

  // ── Game over / finish overlays ──
  if (state.dead) {
    const msg = 'GAME OVER';
    const msgW = measureText(msg);
    fillRect(buf, BUF_W, BUF_W / 2 - msgW / 2 - 4, 90, msgW + 8, 15, 0);
    drawText(buf, BUF_W, Math.floor((BUF_W - msgW) / 2), 93, msg);
    const hint = 'A: RETRY';
    const hintW = measureText(hint);
    drawText(buf, BUF_W, Math.floor((BUF_W - hintW) / 2), 110, hint);
  } else if (state.finished) {
    const msg = 'LEVEL COMPLETE!';
    const msgW = measureText(msg);
    fillRect(buf, BUF_W, BUF_W / 2 - msgW / 2 - 4, 90, msgW + 8, 15, 0);
    drawText(buf, BUF_W, Math.floor((BUF_W - msgW) / 2), 93, msg);
    const hint = 'A: CONTINUE';
    const hintW = measureText(hint);
    drawText(buf, BUF_W, Math.floor((BUF_W - hintW) / 2), 110, hint);
  }

  // ── Progress bar at bottom ──
  const progress = Math.min(1, state.cameraZ / levelData.length);
  const barW = BUF_W - 20;
  const barY = BUF_H - 5;
  hLine(buf, BUF_W, 10, barY, barW, 1);
  const filled = Math.floor(barW * progress);
  if (filled > 0) {
    hLine(buf, BUF_W, 10, barY - 1, filled, 1);
    hLine(buf, BUF_W, 10, barY + 1, filled, 1);
  }
}

function drawHeartIcon(buf: Uint8Array, bufW: number, x: number, y: number): void {
  const heart = [
    0, 1, 0, 1, 0,
    1, 1, 1, 1, 1,
    1, 1, 1, 1, 1,
    0, 1, 1, 1, 0,
    0, 0, 1, 0, 0,
  ];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (heart[r * 5 + c]) {
        const px = x + c;
        const py = y + r;
        if (px >= 0 && px < bufW && py >= 0) {
          buf[py * bufW + px] = 1;
        }
      }
    }
  }
}
