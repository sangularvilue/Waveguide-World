/**
 * Waveguide World — Level Editor
 * Canvas-based grid editor with tile painting, entity placement, zoom/pan,
 * undo/redo, color/mono toggle, and JSON export/import.
 */

import { GAME_TILE_SIZE, BUF_W, BUF_H } from '../shared/constants';
import { TILES, getTile } from '../shared/tile-registry';
import { ENTITIES, getEntity } from '../shared/sprite-registry';
import {
  createEmptyLevel, setTileAt, getTileAt, setBgTileAt, getBgTileAt,
  resizeLevel,
  type LevelData, type EntitySpawn,
} from '../shared/level-format';
import {
  type ViewState, createViewState,
  screenToWorld, screenToGrid, worldToScreen, applyZoom,
  drawGrid, drawCameraPreview,
} from './grid';
import {
  type ToolState, createToolState,
  buildToolbar, buildTilePalette, buildEntityPalette, buildLevelProps,
  type Tool, type Layer, type ViewMode,
} from './toolbar';
import { History, type HistoryEntry } from './history';
import {
  downloadLevel, copyLevelToClipboard, openLevelFilePicker,
  importLevelFromClipboard, saveLevelForTestPlay,
} from './export';

// ── State ──
let level: LevelData = createEmptyLevel(50, 13); // ~800×208 px, fits viewport height
let view: ViewState = createViewState();
let toolState: ToolState = createToolState();
const history = new History();

// ── DOM ──
const canvas = document.getElementById('editor-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const toolbarEl = document.getElementById('toolbar')!;
const tilePaletteEl = document.getElementById('tile-palette')!;
const entityPaletteEl = document.getElementById('entity-palette')!;
const levelPropsEl = document.getElementById('level-props')!;

// ── Mouse state ──
let isPainting = false;
let isPanning = false;
let lastPanX = 0;
let lastPanY = 0;
let lastPaintGx = -1;
let lastPaintGy = -1;

// ── Toast ──
let toastEl: HTMLElement | null = null;
function showToast(msg: string): void {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => toastEl?.classList.remove('show'), 1500);
}

// ── History helpers ──
function captureSnapshot(): HistoryEntry {
  return {
    tiles: [...level.tiles],
    bgTiles: level.bgTiles ? [...level.bgTiles] : undefined,
    entitiesJson: JSON.stringify(level.entities),
    playerStart: { ...level.playerStart },
  };
}

function restoreSnapshot(entry: HistoryEntry): void {
  level.tiles = [...entry.tiles];
  level.bgTiles = entry.bgTiles ? [...entry.bgTiles] : undefined;
  level.entities = JSON.parse(entry.entitiesJson);
  level.playerStart = { ...entry.playerStart };
}

// ── Resize canvas to fill available area ──
function resizeCanvas(): void {
  const area = canvas.parentElement!;
  canvas.width = area.clientWidth;
  canvas.height = area.clientHeight;
  render();
}

// ── Rendering ──
function render(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background fill
  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Calculate visible tile range
  const startGx = Math.max(0, Math.floor(view.offsetX / GAME_TILE_SIZE) - 1);
  const startGy = Math.max(0, Math.floor(view.offsetY / GAME_TILE_SIZE) - 1);
  const endGx = Math.min(level.width, Math.ceil((view.offsetX + canvas.width / view.zoom) / GAME_TILE_SIZE) + 1);
  const endGy = Math.min(level.height, Math.ceil((view.offsetY + canvas.height / view.zoom) / GAME_TILE_SIZE) + 1);

  const ts = GAME_TILE_SIZE * view.zoom;

  // Draw background tiles (dimmed)
  if (level.bgTiles) {
    for (let gy = startGy; gy < endGy; gy++) {
      for (let gx = startGx; gx < endGx; gx++) {
        const tileId = getBgTileAt(level, gx, gy);
        if (tileId === 0) continue;
        const tile = getTile(tileId);
        const { sx, sy } = worldToScreen(view, gx * GAME_TILE_SIZE, gy * GAME_TILE_SIZE);
        drawTileOnCanvas(ctx, tile, sx, sy, ts, 0.4);
      }
    }
  }

  // Draw foreground tiles
  for (let gy = startGy; gy < endGy; gy++) {
    for (let gx = startGx; gx < endGx; gx++) {
      const tileId = getTileAt(level, gx, gy);
      if (tileId === 0) continue;
      const tile = getTile(tileId);
      const { sx, sy } = worldToScreen(view, gx * GAME_TILE_SIZE, gy * GAME_TILE_SIZE);
      drawTileOnCanvas(ctx, tile, sx, sy, ts, 1.0);
    }
  }

  // Draw entities
  for (const spawn of level.entities) {
    const def = getEntity(spawn.type);
    if (!def) continue;
    const { sx, sy } = worldToScreen(view, spawn.x, spawn.y);
    drawEntityOnCanvas(ctx, def, sx, sy, view.zoom);
  }

  // Draw player spawn marker
  const { sx: psx, sy: psy } = worldToScreen(view, level.playerStart.x, level.playerStart.y);
  ctx.strokeStyle = '#00ff00';
  ctx.lineWidth = 2;
  ctx.strokeRect(psx - 5 * view.zoom, psy - 8 * view.zoom, 10 * view.zoom, 16 * view.zoom);
  ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
  ctx.fillRect(psx - 5 * view.zoom, psy - 8 * view.zoom, 10 * view.zoom, 16 * view.zoom);
  ctx.fillStyle = '#00ff00';
  ctx.font = `${10 * Math.min(view.zoom, 2)}px monospace`;
  ctx.fillText('P', psx - 3 * view.zoom, psy + 4 * view.zoom);

  // Draw grid
  if (toolState.showGrid) {
    drawGrid(ctx, view, level.width, level.height);
  }

  // Draw camera preview
  if (toolState.showCamera) {
    drawCameraPreview(ctx, view, level.playerStart.x - BUF_W / 2, level.playerStart.y - BUF_H / 2);
  }
}

/** Draw a tile on the canvas in color or mono mode. */
function drawTileOnCanvas(
  ctx: CanvasRenderingContext2D,
  tile: typeof TILES[0],
  sx: number,
  sy: number,
  size: number,
  alpha: number,
): void {
  if (toolState.viewMode === 'color') {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = tile.editorColor;
    ctx.fillRect(sx, sy, size, size);
    // Overlay pixel pattern
    const pxSize = size / GAME_TILE_SIZE;
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    for (let py = 0; py < GAME_TILE_SIZE; py++) {
      for (let px = 0; px < GAME_TILE_SIZE; px++) {
        if (tile.pixels[py * GAME_TILE_SIZE + px]) {
          ctx.fillRect(sx + px * pxSize, sy + py * pxSize, pxSize, pxSize);
        }
      }
    }
    ctx.globalAlpha = 1;
  } else {
    // Monochrome mode — exact 1-bit rendering
    ctx.globalAlpha = alpha;
    const pxSize = size / GAME_TILE_SIZE;
    ctx.fillStyle = '#ffffff';
    for (let py = 0; py < GAME_TILE_SIZE; py++) {
      for (let px = 0; px < GAME_TILE_SIZE; px++) {
        if (tile.pixels[py * GAME_TILE_SIZE + px]) {
          ctx.fillRect(sx + px * pxSize, sy + py * pxSize, pxSize, pxSize);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Draw an entity on the canvas. */
function drawEntityOnCanvas(
  ctx: CanvasRenderingContext2D,
  def: typeof ENTITIES[0],
  sx: number,
  sy: number,
  zoom: number,
): void {
  const frame = def.frames.idle?.[0];
  if (!frame) return;

  if (toolState.viewMode === 'color') {
    ctx.fillStyle = def.editorColor + '88';
    ctx.fillRect(sx, sy, def.width * zoom, def.height * zoom);
  }

  const pxSize = zoom;
  ctx.fillStyle = toolState.viewMode === 'mono' ? '#ffffff' : def.editorColor;
  for (let py = 0; py < def.height; py++) {
    for (let px = 0; px < def.width; px++) {
      if (frame[py * def.width + px]) {
        ctx.fillRect(sx + px * pxSize, sy + py * pxSize, pxSize, pxSize);
      }
    }
  }
}

// ── Actions ──
function paintTile(sx: number, sy: number): void {
  const { gx, gy } = screenToGrid(view, sx, sy);
  if (gx < 0 || gx >= level.width || gy < 0 || gy >= level.height) return;
  if (gx === lastPaintGx && gy === lastPaintGy) return;
  lastPaintGx = gx;
  lastPaintGy = gy;

  if (toolState.tool === 'erase') {
    if (toolState.layer === 'fg') setTileAt(level, gx, gy, 0);
    else if (toolState.layer === 'bg') setBgTileAt(level, gx, gy, 0);
    else {
      // Remove entity near this grid cell
      const wx = gx * GAME_TILE_SIZE;
      const wy = gy * GAME_TILE_SIZE;
      level.entities = level.entities.filter(e =>
        !(e.x >= wx && e.x < wx + GAME_TILE_SIZE && e.y >= wy && e.y < wy + GAME_TILE_SIZE)
      );
    }
  } else if (toolState.tool === 'paint') {
    if (toolState.layer === 'fg') setTileAt(level, gx, gy, toolState.selectedTileId);
    else if (toolState.layer === 'bg') setBgTileAt(level, gx, gy, toolState.selectedTileId);
  } else if (toolState.tool === 'entity' && toolState.selectedEntityType) {
    const wx = gx * GAME_TILE_SIZE + GAME_TILE_SIZE / 2;
    const wy = gy * GAME_TILE_SIZE + GAME_TILE_SIZE / 2;
    // Don't duplicate at same position
    const existing = level.entities.find(e =>
      e.type === toolState.selectedEntityType && Math.abs(e.x - wx) < 4 && Math.abs(e.y - wy) < 4
    );
    if (!existing) {
      const def = getEntity(toolState.selectedEntityType);
      const spawn: EntitySpawn = {
        type: toolState.selectedEntityType,
        x: wx,
        y: wy,
        props: def?.defaultProps ? { ...def.defaultProps } : undefined,
      };
      level.entities.push(spawn);
    }
  } else if (toolState.tool === 'playerStart') {
    const { wx, wy } = screenToWorld(view, sx, sy);
    level.playerStart = { x: Math.round(wx), y: Math.round(wy) };
  }

  render();
}

// ── Toolbar callbacks ──
const callbacks = {
  onToolChange(tool: Tool) {
    toolState.tool = tool;
    if (tool === 'entity') toolState.layer = 'entity';
    rebuildUI();
  },
  onLayerChange(layer: Layer) {
    toolState.layer = layer;
    if (layer === 'entity') toolState.tool = 'entity';
    else if (toolState.tool === 'entity') toolState.tool = 'paint';
    rebuildUI();
  },
  onViewModeChange(mode: ViewMode) {
    toolState.viewMode = mode;
    rebuildUI();
  },
  onTileSelect(id: number) {
    toolState.selectedTileId = id;
    toolState.tool = 'paint';
    rebuildUI();
  },
  onEntitySelect(type: string) {
    toolState.selectedEntityType = type;
    toolState.tool = 'entity';
    toolState.layer = 'entity';
    rebuildUI();
  },
  onUndo() {
    const current = captureSnapshot();
    const prev = history.undo(current);
    if (prev) {
      restoreSnapshot(prev);
      render();
      showToast('Undo');
    }
  },
  onRedo() {
    const current = captureSnapshot();
    const next = history.redo(current);
    if (next) {
      restoreSnapshot(next);
      render();
      showToast('Redo');
    }
  },
  onExport() {
    downloadLevel(level);
    showToast('Exported!');
  },
  async onImport() {
    try {
      const loaded = await openLevelFilePicker();
      history.push(captureSnapshot());
      level = loaded;
      rebuildUI();
      render();
      showToast('Imported!');
    } catch (err) {
      showToast('Import failed');
    }
  },
  async onCopy() {
    try {
      await copyLevelToClipboard(level);
      showToast('Copied to clipboard');
    } catch {
      showToast('Copy failed');
    }
  },
  async onPaste() {
    try {
      const loaded = await importLevelFromClipboard();
      history.push(captureSnapshot());
      level = loaded;
      rebuildUI();
      render();
      showToast('Pasted from clipboard');
    } catch {
      showToast('Paste failed');
    }
  },
  onTestPlay() {
    saveLevelForTestPlay(level);
    window.open('/', '_blank');
    showToast('Test level saved');
  },
  onToggleGrid() {
    toolState.showGrid = !toolState.showGrid;
    rebuildUI();
  },
  onToggleCamera() {
    toolState.showCamera = !toolState.showCamera;
    rebuildUI();
  },
  onLevelPropChange(prop: string, value: any) {
    if (prop === 'width' || prop === 'height') {
      const newW = prop === 'width' ? value : level.width;
      const newH = prop === 'height' ? value : level.height;
      if (newW > 0 && newH > 0 && newW <= 500 && newH <= 500) {
        history.push(captureSnapshot());
        resizeLevel(level, newW, newH);
      }
    } else if (prop === 'theme') {
      if (!level.properties) level.properties = {};
      level.properties.theme = value;
    } else {
      (level as any)[prop] = value;
    }
    rebuildUI();
  },
};

function rebuildUI(): void {
  buildToolbar(toolbarEl, toolState, callbacks);
  buildTilePalette(tilePaletteEl, toolState, callbacks.onTileSelect);
  buildEntityPalette(entityPaletteEl, toolState, callbacks.onEntitySelect);
  buildLevelProps(levelPropsEl, {
    name: level.name,
    world: level.world,
    level: level.level,
    width: level.width,
    height: level.height,
    theme: level.properties?.theme ?? 'micro-led',
  }, callbacks.onLevelPropChange);
  render();
}

// ── Mouse events ──
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 1) {
    // Middle click = pan
    isPanning = true;
    lastPanX = e.clientX;
    lastPanY = e.clientY;
    canvas.style.cursor = 'grabbing';
    e.preventDefault();
    return;
  }

  if (e.button === 2) {
    // Right click = erase
    const prevTool = toolState.tool;
    toolState.tool = 'erase';
    history.push(captureSnapshot());
    isPainting = true;
    lastPaintGx = -1;
    lastPaintGy = -1;
    const rect = canvas.getBoundingClientRect();
    paintTile(e.clientX - rect.left, e.clientY - rect.top);
    toolState.tool = prevTool;
    return;
  }

  if (e.button === 0) {
    history.push(captureSnapshot());
    isPainting = true;
    lastPaintGx = -1;
    lastPaintGy = -1;
    const rect = canvas.getBoundingClientRect();
    paintTile(e.clientX - rect.left, e.clientY - rect.top);
  }
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  if (isPanning) {
    const dx = (e.clientX - lastPanX) / view.zoom;
    const dy = (e.clientY - lastPanY) / view.zoom;
    view.offsetX -= dx;
    view.offsetY -= dy;
    lastPanX = e.clientX;
    lastPanY = e.clientY;
    render();
    return;
  }

  if (isPainting) {
    if (e.buttons & 2) {
      const prevTool = toolState.tool;
      toolState.tool = 'erase';
      paintTile(mx, my);
      toolState.tool = prevTool;
    } else {
      paintTile(mx, my);
    }
    return;
  }

  // Update coordinate display
  const { gx, gy } = screenToGrid(view, mx, my);
  const coordEl = document.getElementById('coord-display');
  if (coordEl) {
    coordEl.textContent = `(${gx}, ${gy}) px: ${Math.round(gx * GAME_TILE_SIZE)}, ${Math.round(gy * GAME_TILE_SIZE)}`;
  }
});

canvas.addEventListener('mouseup', () => {
  isPainting = false;
  isPanning = false;
  canvas.style.cursor = 'crosshair';
});

canvas.addEventListener('mouseleave', () => {
  isPainting = false;
  isPanning = false;
  canvas.style.cursor = 'crosshair';
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  applyZoom(view, -e.deltaY, e.clientX - rect.left, e.clientY - rect.top);
  render();
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ── Keyboard shortcuts ──
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'z' && !e.shiftKey) {
    e.preventDefault();
    callbacks.onUndo();
  } else if (e.ctrlKey && (e.key === 'Z' || (e.key === 'z' && e.shiftKey))) {
    e.preventDefault();
    callbacks.onRedo();
  } else if (e.ctrlKey && e.key === 's') {
    e.preventDefault();
    callbacks.onExport();
  } else if (e.ctrlKey && e.key === 'c') {
    // Only intercept if not in an input
    if (document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
      callbacks.onCopy();
    }
  } else if (e.ctrlKey && e.key === 'v') {
    if (document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
      callbacks.onPaste();
    }
  } else if (e.key === 'g') {
    if (document.activeElement?.tagName !== 'INPUT') {
      callbacks.onToggleGrid();
    }
  } else if (e.key === '1') {
    if (document.activeElement?.tagName !== 'INPUT') {
      callbacks.onLayerChange('fg');
    }
  } else if (e.key === '2') {
    if (document.activeElement?.tagName !== 'INPUT') {
      callbacks.onLayerChange('bg');
    }
  } else if (e.key === '3') {
    if (document.activeElement?.tagName !== 'INPUT') {
      callbacks.onLayerChange('entity');
    }
  } else if (e.key === 'e') {
    if (document.activeElement?.tagName !== 'INPUT') {
      callbacks.onToolChange('erase');
    }
  } else if (e.key === 'p') {
    if (document.activeElement?.tagName !== 'INPUT') {
      callbacks.onToolChange('paint');
    }
  }
});

// ── Init ──
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
rebuildUI();
