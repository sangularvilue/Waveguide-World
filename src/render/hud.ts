/**
 * HUD overlay — lives, lumens count, level name.
 * Drawn at fixed position on top of the pixel buffer.
 */

import { drawText, measureText } from '../../shared/font';
import { fillRect } from '../../shared/draw';
import { BUF_W, HUD_HEIGHT } from '../../shared/constants';
import type { Player } from '../entities/player';

/**
 * Draw HUD at top of pixel buffer.
 */
export function drawHud(
  buf: Uint8Array,
  player: Player,
  levelName: string,
): void {
  // Semi-dark background strip (clear the HUD area)
  fillRect(buf, BUF_W, 0, 0, BUF_W, HUD_HEIGHT, 0);

  // Lives: draw hearts
  let hx = 2;
  for (let i = 0; i < player.lives; i++) {
    // Simple 5×5 heart pattern
    drawHeartIcon(buf, BUF_W, hx, 1);
    hx += 7;
  }

  // Lumens count
  const lumenStr = String(player.lumens).padStart(3, '0');
  drawText(buf, BUF_W, hx + 4, 2, '*' + lumenStr);

  // Level name (right-aligned)
  const nameW = measureText(levelName);
  drawText(buf, BUF_W, BUF_W - nameW - 2, 2, levelName);
}

function drawHeartIcon(buf: Uint8Array, bufW: number, x: number, y: number): void {
  // 5×5 heart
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
