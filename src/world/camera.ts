/**
 * Camera — smooth follow with deadzone and level bounds clamping.
 */

import { BUF_W, BUF_H } from '../../shared/constants';
import type { Body } from '../physics/body';

export interface Camera {
  x: number;  // top-left of viewport in world coords
  y: number;
  targetX: number;
  targetY: number;
  /** Level pixel dimensions for bounds clamping. */
  levelPixelW: number;
  levelPixelH: number;
}

export function createCamera(levelPixelW: number, levelPixelH: number): Camera {
  return {
    x: 0, y: 0,
    targetX: 0, targetY: 0,
    levelPixelW, levelPixelH,
  };
}

/** Update camera to follow a body with smooth interpolation. */
export function updateCamera(cam: Camera, body: Body): void {
  // Target: center body in viewport with look-ahead
  const lookAhead = body.facingRight ? 40 : -40;
  cam.targetX = body.x + body.w / 2 - BUF_W / 2 + lookAhead;
  cam.targetY = body.y + body.h / 2 - BUF_H / 2 + 20; // slight downward bias

  // Smooth follow (lerp)
  const smoothing = 0.1;
  cam.x += (cam.targetX - cam.x) * smoothing;
  cam.y += (cam.targetY - cam.y) * smoothing;

  // Clamp to level bounds
  cam.x = Math.max(0, Math.min(cam.levelPixelW - BUF_W, cam.x));
  cam.y = Math.max(0, Math.min(cam.levelPixelH - BUF_H, cam.y));

  // Snap if level is smaller than viewport
  if (cam.levelPixelW <= BUF_W) cam.x = (cam.levelPixelW - BUF_W) / 2;
  if (cam.levelPixelH <= BUF_H) cam.y = (cam.levelPixelH - BUF_H) / 2;
}

/** Snap camera to center on a position instantly. */
export function snapCamera(cam: Camera, wx: number, wy: number): void {
  cam.x = wx - BUF_W / 2;
  cam.y = wy - BUF_H / 2;
  cam.targetX = cam.x;
  cam.targetY = cam.y;

  cam.x = Math.max(0, Math.min(cam.levelPixelW - BUF_W, cam.x));
  cam.y = Math.max(0, Math.min(cam.levelPixelH - BUF_H, cam.y));
}
