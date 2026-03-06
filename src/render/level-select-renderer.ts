/**
 * Render the level select screen onto the pixel buffer.
 */

import { drawText, measureText } from '../../shared/font';
import { fillRect, hLine } from '../../shared/draw';
import { BUF_W, BUF_H } from '../../shared/constants';
import type { LevelSelectState } from '../game/level-select-state';

export function renderLevelSelect(buf: Uint8Array, state: LevelSelectState): void {
  buf.fill(0);

  // Title
  const title = 'WAVEGUIDE WORLD';
  const tw = measureText(title);
  drawText(buf, BUF_W, Math.floor((BUF_W - tw) / 2), 20, title);

  // Separator line
  hLine(buf, BUF_W, 40, 32, BUF_W - 80);

  // Level entries — horizontal layout (side by side)
  const entryW = 140;
  const totalW = state.entries.length * entryW + (state.entries.length - 1) * 20;
  const startX = Math.floor((BUF_W - totalW) / 2);
  const entryY = 50;

  for (let i = 0; i < state.entries.length; i++) {
    const entry = state.entries[i]!;
    const ex = startX + i * (entryW + 20);
    const selected = i === state.selectedIndex;

    if (selected) {
      // Inverted highlight box
      fillRect(buf, BUF_W, ex - 4, entryY - 4, entryW + 8, 50, 1);

      // Draw text as black (clear pixels in white box)
      const labelW = measureText(entry.label);
      const labelX = ex + Math.floor((entryW - labelW) / 2);
      drawText(buf, BUF_W, labelX, entryY + 4, entry.label);
      // Invert the text pixels to make them black on white
      invertTextRegion(buf, BUF_W, labelX, entryY + 4, labelW, 7);

      const subW = measureText(entry.sublabel);
      const subX = ex + Math.floor((entryW - subW) / 2);
      drawText(buf, BUF_W, subX, entryY + 18, entry.sublabel);
      invertTextRegion(buf, BUF_W, subX, entryY + 18, subW, 7);

      const modeStr = entry.mode === 'platformer' ? 'PLATFORMER' : 'RUNNER';
      const modeW = measureText(modeStr);
      const modeX = ex + Math.floor((entryW - modeW) / 2);
      drawText(buf, BUF_W, modeX, entryY + 32, modeStr);
      invertTextRegion(buf, BUF_W, modeX, entryY + 32, modeW, 7);

      // Cursor arrow above
      const cursorStr = '>';
      drawText(buf, BUF_W, ex - 12, entryY + 4, cursorStr);
    } else {
      // Normal rendering
      const labelW = measureText(entry.label);
      drawText(buf, BUF_W, ex + Math.floor((entryW - labelW) / 2), entryY + 4, entry.label);

      const subW = measureText(entry.sublabel);
      drawText(buf, BUF_W, ex + Math.floor((entryW - subW) / 2), entryY + 18, entry.sublabel);

      const modeStr = entry.mode === 'platformer' ? 'PLATFORMER' : 'RUNNER';
      const modeW = measureText(modeStr);
      drawText(buf, BUF_W, ex + Math.floor((entryW - modeW) / 2), entryY + 32, modeStr);
    }
  }

  // Hint at bottom
  const hint = 'A: SELECT';
  const hintW = measureText(hint);
  drawText(buf, BUF_W, Math.floor((BUF_W - hintW) / 2), 185, hint);
}

/** Invert pixels in a rectangular region (for black text on white background). */
function invertTextRegion(
  buf: Uint8Array, bufW: number,
  x: number, y: number, w: number, h: number,
): void {
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const px = x + col;
      const py = y + row;
      if (px >= 0 && px < bufW && py >= 0) {
        const idx = py * bufW + px;
        if (idx < buf.length) {
          buf[idx] = buf[idx] ? 0 : 1;
        }
      }
    }
  }
}
