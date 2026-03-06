/**
 * Grid rendering, coordinate math, zoom/pan for the level editor.
 */

import { GAME_TILE_SIZE, BUF_W, BUF_H } from '../shared/constants';

export interface ViewState {
  /** Camera offset in world pixels. */
  offsetX: number;
  offsetY: number;
  /** Zoom level (1 = 1:1, 2 = 2x, etc.). */
  zoom: number;
}

export function createViewState(): ViewState {
  return { offsetX: 0, offsetY: 0, zoom: 2 };
}

/** Convert screen (canvas) coordinates to world pixel coordinates. */
export function screenToWorld(view: ViewState, sx: number, sy: number): { wx: number; wy: number } {
  return {
    wx: sx / view.zoom + view.offsetX,
    wy: sy / view.zoom + view.offsetY,
  };
}

/** Convert world pixel coordinates to screen (canvas) coordinates. */
export function worldToScreen(view: ViewState, wx: number, wy: number): { sx: number; sy: number } {
  return {
    sx: (wx - view.offsetX) * view.zoom,
    sy: (wy - view.offsetY) * view.zoom,
  };
}

/** Convert world pixel coordinates to tile grid coordinates. */
export function worldToGrid(wx: number, wy: number): { gx: number; gy: number } {
  return {
    gx: Math.floor(wx / GAME_TILE_SIZE),
    gy: Math.floor(wy / GAME_TILE_SIZE),
  };
}

/** Convert screen coordinates directly to grid coordinates. */
export function screenToGrid(view: ViewState, sx: number, sy: number): { gx: number; gy: number } {
  const { wx, wy } = screenToWorld(view, sx, sy);
  return worldToGrid(wx, wy);
}

/** Apply zoom centered on a screen point. */
export function applyZoom(view: ViewState, delta: number, sx: number, sy: number): void {
  const oldZoom = view.zoom;
  const minZoom = 0.5;
  const maxZoom = 8;
  const factor = delta > 0 ? 1.15 : 1 / 1.15;
  view.zoom = Math.min(maxZoom, Math.max(minZoom, view.zoom * factor));

  // Adjust offset so the point under cursor stays fixed
  const zoomRatio = view.zoom / oldZoom;
  view.offsetX = sx / view.zoom - (sx / oldZoom - view.offsetX) ;
  view.offsetY = sy / view.zoom - (sy / oldZoom - view.offsetY);
}

/** Draw the tile grid on the canvas context. */
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  view: ViewState,
  levelWidth: number,
  levelHeight: number,
): void {
  const ts = GAME_TILE_SIZE * view.zoom;

  // Visible range in grid coordinates
  const canvasW = ctx.canvas.width;
  const canvasH = ctx.canvas.height;
  const startGx = Math.floor(view.offsetX / GAME_TILE_SIZE);
  const startGy = Math.floor(view.offsetY / GAME_TILE_SIZE);
  const endGx = Math.ceil((view.offsetX + canvasW / view.zoom) / GAME_TILE_SIZE);
  const endGy = Math.ceil((view.offsetY + canvasH / view.zoom) / GAME_TILE_SIZE);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;

  // Vertical lines
  for (let gx = Math.max(0, startGx); gx <= Math.min(levelWidth, endGx); gx++) {
    const sx = (gx * GAME_TILE_SIZE - view.offsetX) * view.zoom;
    ctx.beginPath();
    ctx.moveTo(Math.round(sx) + 0.5, 0);
    ctx.lineTo(Math.round(sx) + 0.5, canvasH);
    ctx.stroke();
  }

  // Horizontal lines
  for (let gy = Math.max(0, startGy); gy <= Math.min(levelHeight, endGy); gy++) {
    const sy = (gy * GAME_TILE_SIZE - view.offsetY) * view.zoom;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(sy) + 0.5);
    ctx.lineTo(canvasW, Math.round(sy) + 0.5);
    ctx.stroke();
  }

  // Level bounds
  const boundsPos = worldToScreen(view, 0, 0);
  const boundsEnd = worldToScreen(view, levelWidth * GAME_TILE_SIZE, levelHeight * GAME_TILE_SIZE);
  ctx.strokeStyle = 'rgba(255, 100, 100, 0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(boundsPos.sx, boundsPos.sy, boundsEnd.sx - boundsPos.sx, boundsEnd.sy - boundsPos.sy);
}

/** Draw the camera preview rectangle (400×200 glasses viewport). */
export function drawCameraPreview(
  ctx: CanvasRenderingContext2D,
  view: ViewState,
  camX: number,
  camY: number,
): void {
  const tl = worldToScreen(view, camX, camY);
  const br = worldToScreen(view, camX + BUF_W, camY + BUF_H);
  ctx.strokeStyle = 'rgba(0, 255, 255, 0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(tl.sx, tl.sy, br.sx - tl.sx, br.sy - tl.sy);
  ctx.setLineDash([]);

  // Label
  ctx.fillStyle = 'rgba(0, 255, 255, 0.6)';
  ctx.font = '10px monospace';
  ctx.fillText('400×200 viewport', tl.sx + 4, tl.sy - 4);
}
