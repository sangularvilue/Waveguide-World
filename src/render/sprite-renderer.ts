/**
 * Sprite rendering — blit sprite frames with camera offset and clipping.
 */

import { blitSprite } from '../../shared/draw';
import { BUF_W, BUF_H } from '../../shared/constants';
import { getEntity } from '../../shared/sprite-registry';
import type { Camera } from '../world/camera';

/**
 * Draw a sprite on the pixel buffer at world position, adjusted for camera.
 */
export function drawSpriteWorld(
  buf: Uint8Array,
  cam: Camera,
  spriteType: string,
  animKey: string,
  frameIndex: number,
  worldX: number,
  worldY: number,
  flipH: boolean = false,
): void {
  const def = getEntity(spriteType);
  if (!def) return;

  const frames = def.frames[animKey];
  if (!frames || frames.length === 0) return;

  const frame = frames[frameIndex % frames.length]!;
  const screenX = Math.round(worldX - cam.x);
  const screenY = Math.round(worldY - cam.y);

  // Cull if completely off-screen
  if (screenX + def.width < 0 || screenX >= BUF_W) return;
  if (screenY + def.height < 0 || screenY >= BUF_H) return;

  blitSprite(buf, BUF_W, BUF_H, frame, def.width, def.height, screenX, screenY, flipH);
}

/**
 * Draw raw pixel data at world position (for custom sprites).
 */
export function drawRawSprite(
  buf: Uint8Array,
  cam: Camera,
  pixels: Uint8Array,
  w: number,
  h: number,
  worldX: number,
  worldY: number,
  flipH: boolean = false,
): void {
  const screenX = Math.round(worldX - cam.x);
  const screenY = Math.round(worldY - cam.y);
  if (screenX + w < 0 || screenX >= BUF_W) return;
  if (screenY + h < 0 || screenY >= BUF_H) return;
  blitSprite(buf, BUF_W, BUF_H, pixels, w, h, screenX, screenY, flipH);
}
