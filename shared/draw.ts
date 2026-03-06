/**
 * Pixel buffer drawing primitives for 1-bit monochrome rendering.
 */

/** Set a single pixel in the buffer (1 = on, 0 = off). */
export function setPixel(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
  val: number,
): void {
  if (x >= 0 && x < bufW && y >= 0) {
    const idx = y * bufW + x;
    if (idx < buf.length) buf[idx] = val;
  }
}

/** Get pixel value at (x, y). Returns 0 if out of bounds. */
export function getPixel(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
): number {
  if (x < 0 || x >= bufW || y < 0) return 0;
  const idx = y * bufW + x;
  return idx < buf.length ? buf[idx]! : 0;
}

/** Draw an outline rectangle. */
export function drawRect(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
  w: number,
  h: number,
  val: number = 1,
): void {
  for (let i = 0; i < w; i++) {
    setPixel(buf, bufW, x + i, y, val);
    setPixel(buf, bufW, x + i, y + h - 1, val);
  }
  for (let j = 0; j < h; j++) {
    setPixel(buf, bufW, x, y + j, val);
    setPixel(buf, bufW, x + w - 1, y + j, val);
  }
}

/** Fill a rectangle. */
export function fillRect(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
  w: number,
  h: number,
  val: number = 1,
): void {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      setPixel(buf, bufW, x + i, y + j, val);
    }
  }
}

/** Draw a horizontal line. */
export function hLine(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
  len: number,
  val: number = 1,
): void {
  for (let i = 0; i < len; i++) {
    setPixel(buf, bufW, x + i, y, val);
  }
}

/** Draw a vertical line. */
export function vLine(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
  len: number,
  val: number = 1,
): void {
  for (let j = 0; j < len; j++) {
    setPixel(buf, bufW, x, y + j, val);
  }
}

/**
 * Blit a sprite (Uint8Array of 0/1 values) onto the buffer.
 * Supports camera offset and horizontal flip.
 */
export function blitSprite(
  buf: Uint8Array,
  bufW: number,
  bufH: number,
  sprite: Uint8Array,
  spriteW: number,
  spriteH: number,
  destX: number,
  destY: number,
  flipH: boolean = false,
): void {
  for (let row = 0; row < spriteH; row++) {
    const py = destY + row;
    if (py < 0 || py >= bufH) continue;
    for (let col = 0; col < spriteW; col++) {
      const srcCol = flipH ? spriteW - 1 - col : col;
      if (sprite[row * spriteW + srcCol]) {
        const px = destX + col;
        if (px >= 0 && px < bufW) {
          buf[py * bufW + px] = 1;
        }
      }
    }
  }
}

// ── Dithering ──

/** 4×4 Bayer ordered dither matrix (values 0-15). */
const BAYER4 = [
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
];

/**
 * Set a pixel with ordered dithering.
 * `shade` is 0.0 (fully off) to 1.0 (fully on).
 * Uses 4×4 Bayer matrix for smooth gradients in 1-bit.
 */
export function setPixelDithered(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
  shade: number,
): void {
  if (x < 0 || x >= bufW || y < 0) return;
  const idx = y * bufW + x;
  if (idx >= buf.length) return;
  const threshold = BAYER4[(y & 3) * 4 + (x & 3)]!;
  buf[idx] = (shade * 16) > threshold ? 1 : 0;
}

/**
 * Fill a rectangle with dithered shading.
 */
export function fillRectDithered(
  buf: Uint8Array,
  bufW: number,
  x: number,
  y: number,
  w: number,
  h: number,
  shade: number,
): void {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      setPixelDithered(buf, bufW, x + i, y + j, shade);
    }
  }
}

/**
 * Draw a filled ellipse with dithered shading.
 */
export function fillEllipseDithered(
  buf: Uint8Array,
  bufW: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  shade: number,
): void {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = (px - cx) / (rx || 1);
      const dy = (py - cy) / (ry || 1);
      if (dx * dx + dy * dy <= 1.0) {
        setPixelDithered(buf, bufW, px, py, shade);
      }
    }
  }
}

/**
 * Blit a tile with optional dither shade (for textured tiles).
 * shade=1.0 renders normally, lower values dither out pixels.
 */
export function blitTileDithered(
  buf: Uint8Array,
  bufW: number,
  bufH: number,
  tile: Uint8Array,
  tileSize: number,
  destX: number,
  destY: number,
  shade: number,
): void {
  for (let row = 0; row < tileSize; row++) {
    const py = destY + row;
    if (py < 0 || py >= bufH) continue;
    for (let col = 0; col < tileSize; col++) {
      if (tile[row * tileSize + col]) {
        const px = destX + col;
        if (px >= 0 && px < bufW) {
          const threshold = BAYER4[(py & 3) * 4 + (px & 3)]!;
          if ((shade * 16) > threshold) {
            buf[py * bufW + px] = 1;
          }
        }
      }
    }
  }
}

/**
 * Bresenham's line algorithm — draw a line between two points.
 */
export function drawLine(
  buf: Uint8Array,
  bufW: number,
  bufH: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  val: number = 1,
): void {
  let dx = Math.abs(x1 - x0);
  let dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;

  let cx = x0;
  let cy = y0;
  for (;;) {
    if (cx >= 0 && cx < bufW && cy >= 0 && cy < bufH) {
      buf[cy * bufW + cx] = val;
    }
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; cx += sx; }
    if (e2 <= dx) { err += dx; cy += sy; }
  }
}

/**
 * Blit a sprite scaled by a factor (nearest-neighbor) for depth-scaled rendering.
 */
export function blitScaled(
  buf: Uint8Array,
  bufW: number,
  bufH: number,
  sprite: Uint8Array,
  spriteW: number,
  spriteH: number,
  destX: number,
  destY: number,
  scale: number,
): void {
  const dw = Math.max(1, Math.round(spriteW * scale));
  const dh = Math.max(1, Math.round(spriteH * scale));
  for (let dy = 0; dy < dh; dy++) {
    const py = destY + dy;
    if (py < 0 || py >= bufH) continue;
    const srcY = Math.floor(dy * spriteH / dh);
    for (let dx = 0; dx < dw; dx++) {
      const px = destX + dx;
      if (px < 0 || px >= bufW) continue;
      const srcX = Math.floor(dx * spriteW / dw);
      if (sprite[srcY * spriteW + srcX]) {
        buf[py * bufW + px] = 1;
      }
    }
  }
}

/**
 * Blit a tile pattern (16×16) at a position, clipping to viewport.
 */
export function blitTile(
  buf: Uint8Array,
  bufW: number,
  bufH: number,
  tile: Uint8Array,
  tileSize: number,
  destX: number,
  destY: number,
): void {
  for (let row = 0; row < tileSize; row++) {
    const py = destY + row;
    if (py < 0 || py >= bufH) continue;
    for (let col = 0; col < tileSize; col++) {
      if (tile[row * tileSize + col]) {
        const px = destX + col;
        if (px >= 0 && px < bufW) {
          buf[py * bufW + px] = 1;
        }
      }
    }
  }
}
