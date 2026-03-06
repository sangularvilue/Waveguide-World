/**
 * Toolbar, tile palette, and entity palette for the level editor.
 */

import { TILES, type TileDef } from '../shared/tile-registry';
import { ENTITIES, type EntityDef } from '../shared/sprite-registry';
import { GAME_TILE_SIZE } from '../shared/constants';

export type Tool = 'paint' | 'erase' | 'entity' | 'select' | 'playerStart';
export type Layer = 'fg' | 'bg' | 'entity';
export type ViewMode = 'color' | 'mono';

export interface ToolState {
  tool: Tool;
  layer: Layer;
  viewMode: ViewMode;
  selectedTileId: number;
  selectedEntityType: string | null;
  showGrid: boolean;
  showCamera: boolean;
}

export function createToolState(): ToolState {
  return {
    tool: 'paint',
    layer: 'fg',
    viewMode: 'color',
    selectedTileId: 1,
    selectedEntityType: null,
    showGrid: true,
    showCamera: true,
  };
}

/** Render a tile's pixel art onto a small canvas for the palette. */
function renderTileThumbnail(tile: TileDef, mode: ViewMode): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = GAME_TILE_SIZE;
  canvas.height = GAME_TILE_SIZE;
  const ctx = canvas.getContext('2d')!;

  if (mode === 'mono') {
    const imgData = ctx.createImageData(GAME_TILE_SIZE, GAME_TILE_SIZE);
    for (let i = 0; i < tile.pixels.length; i++) {
      const v = tile.pixels[i]! ? 255 : 0;
      imgData.data[i * 4] = v;
      imgData.data[i * 4 + 1] = v;
      imgData.data[i * 4 + 2] = v;
      imgData.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  } else {
    // Color mode: fill with editor color, overlay pattern
    ctx.fillStyle = tile.editorColor;
    ctx.fillRect(0, 0, GAME_TILE_SIZE, GAME_TILE_SIZE);
    // Draw pixel pattern as semi-transparent overlay
    const imgData = ctx.getImageData(0, 0, GAME_TILE_SIZE, GAME_TILE_SIZE);
    for (let i = 0; i < tile.pixels.length; i++) {
      if (tile.pixels[i]) {
        // Lighten existing color
        imgData.data[i * 4] = Math.min(255, imgData.data[i * 4]! + 80);
        imgData.data[i * 4 + 1] = Math.min(255, imgData.data[i * 4 + 1]! + 80);
        imgData.data[i * 4 + 2] = Math.min(255, imgData.data[i * 4 + 2]! + 80);
      } else {
        // Darken
        imgData.data[i * 4] = Math.floor(imgData.data[i * 4]! * 0.6);
        imgData.data[i * 4 + 1] = Math.floor(imgData.data[i * 4 + 1]! * 0.6);
        imgData.data[i * 4 + 2] = Math.floor(imgData.data[i * 4 + 2]! * 0.6);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas;
}

/** Render an entity sprite thumbnail. */
function renderEntityThumbnail(entity: EntityDef): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = entity.width;
  canvas.height = entity.height;
  const ctx = canvas.getContext('2d')!;
  const frame = entity.frames.idle?.[0];
  if (frame) {
    const imgData = ctx.createImageData(entity.width, entity.height);
    for (let i = 0; i < frame.length; i++) {
      const v = frame[i]! ? 255 : 0;
      imgData.data[i * 4] = v;
      imgData.data[i * 4 + 1] = v;
      imgData.data[i * 4 + 2] = v;
      imgData.data[i * 4 + 3] = frame[i]! ? 255 : 0;
    }
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas;
}

export interface ToolbarCallbacks {
  onToolChange: (tool: Tool) => void;
  onLayerChange: (layer: Layer) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onTileSelect: (id: number) => void;
  onEntitySelect: (type: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: () => void;
  onImport: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onTestPlay: () => void;
  onToggleGrid: () => void;
  onToggleCamera: () => void;
  onLevelPropChange: (prop: string, value: any) => void;
}

/** Build the toolbar UI. */
export function buildToolbar(
  toolbarEl: HTMLElement,
  state: ToolState,
  callbacks: ToolbarCallbacks,
): void {
  toolbarEl.innerHTML = '';

  // Tool buttons
  const toolGroup = el('div', 'tb-group');
  const tools: { id: Tool; label: string }[] = [
    { id: 'paint', label: 'Paint' },
    { id: 'erase', label: 'Erase' },
    { id: 'entity', label: 'Entity' },
    { id: 'playerStart', label: 'Spawn' },
  ];
  for (const t of tools) {
    const btn = el('button', `tb-btn${state.tool === t.id ? ' active' : ''}`);
    btn.textContent = t.label;
    btn.onclick = () => callbacks.onToolChange(t.id);
    toolGroup.appendChild(btn);
  }
  toolbarEl.appendChild(toolGroup);

  // Layer tabs
  const layerGroup = el('div', 'tb-group');
  const layerLabel = el('span', 'tb-label');
  layerLabel.textContent = 'Layer:';
  layerGroup.appendChild(layerLabel);
  const layers: { id: Layer; label: string }[] = [
    { id: 'fg', label: 'FG' },
    { id: 'bg', label: 'BG' },
    { id: 'entity', label: 'Ent' },
  ];
  for (const l of layers) {
    const btn = el('button', `tb-btn${state.layer === l.id ? ' active' : ''}`);
    btn.textContent = l.label;
    btn.onclick = () => callbacks.onLayerChange(l.id);
    layerGroup.appendChild(btn);
  }
  toolbarEl.appendChild(layerGroup);

  // View mode
  const viewGroup = el('div', 'tb-group');
  const colorBtn = el('button', `tb-btn${state.viewMode === 'color' ? ' active' : ''}`);
  colorBtn.textContent = 'Color';
  colorBtn.onclick = () => callbacks.onViewModeChange('color');
  const monoBtn = el('button', `tb-btn${state.viewMode === 'mono' ? ' active' : ''}`);
  monoBtn.textContent = 'Mono';
  monoBtn.onclick = () => callbacks.onViewModeChange('mono');
  viewGroup.appendChild(colorBtn);
  viewGroup.appendChild(monoBtn);
  toolbarEl.appendChild(viewGroup);

  // Grid/Camera toggles
  const toggleGroup = el('div', 'tb-group');
  const gridBtn = el('button', `tb-btn${state.showGrid ? ' active' : ''}`);
  gridBtn.textContent = 'Grid';
  gridBtn.onclick = () => callbacks.onToggleGrid();
  const camBtn = el('button', `tb-btn${state.showCamera ? ' active' : ''}`);
  camBtn.textContent = 'Cam';
  camBtn.onclick = () => callbacks.onToggleCamera();
  toggleGroup.appendChild(gridBtn);
  toggleGroup.appendChild(camBtn);
  toolbarEl.appendChild(toggleGroup);

  // Actions
  const actionGroup = el('div', 'tb-group');
  const undoBtn = el('button', 'tb-btn');
  undoBtn.textContent = 'Undo';
  undoBtn.onclick = callbacks.onUndo;
  const redoBtn = el('button', 'tb-btn');
  redoBtn.textContent = 'Redo';
  redoBtn.onclick = callbacks.onRedo;
  actionGroup.appendChild(undoBtn);
  actionGroup.appendChild(redoBtn);
  toolbarEl.appendChild(actionGroup);

  // File actions
  const fileGroup = el('div', 'tb-group');
  for (const [label, cb] of [
    ['Export', callbacks.onExport],
    ['Import', callbacks.onImport],
    ['Copy', callbacks.onCopy],
    ['Paste', callbacks.onPaste],
    ['Test', callbacks.onTestPlay],
  ] as const) {
    const btn = el('button', 'tb-btn');
    btn.textContent = label;
    btn.onclick = cb as () => void;
    fileGroup.appendChild(btn);
  }
  toolbarEl.appendChild(fileGroup);

  // Coordinate display
  const coordEl = el('span', 'coord-display');
  coordEl.id = 'coord-display';
  toolbarEl.appendChild(coordEl);
}

/** Build the tile palette in the sidebar. */
export function buildTilePalette(
  container: HTMLElement,
  state: ToolState,
  onSelect: (id: number) => void,
): void {
  container.innerHTML = '';
  const section = el('div', 'palette-section');
  const title = el('div', 'palette-title');
  title.textContent = 'Tiles';
  section.appendChild(title);

  const grid = el('div', 'palette-grid');
  for (const tile of TILES) {
    const item = el('div', `palette-item${state.selectedTileId === tile.id ? ' selected' : ''}`);
    item.style.backgroundColor = tile.editorColor + '33';
    item.appendChild(renderTileThumbnail(tile, state.viewMode));
    const label = el('div', 'label');
    label.textContent = tile.name;
    item.appendChild(label);
    item.onclick = () => onSelect(tile.id);
    item.title = `${tile.name} (${tile.collision})`;
    grid.appendChild(item);
  }
  section.appendChild(grid);
  container.appendChild(section);
}

/** Build the entity palette in the sidebar. */
export function buildEntityPalette(
  container: HTMLElement,
  state: ToolState,
  onSelect: (type: string) => void,
): void {
  container.innerHTML = '';
  const section = el('div', 'palette-section');
  const title = el('div', 'palette-title');
  title.textContent = 'Entities';
  section.appendChild(title);

  const grid = el('div', 'palette-grid entity-grid');
  for (const entity of ENTITIES) {
    const item = el('div', `palette-item${state.selectedEntityType === entity.type ? ' selected' : ''}`);
    item.style.backgroundColor = entity.editorColor + '33';
    item.appendChild(renderEntityThumbnail(entity));
    const label = el('div', 'label');
    label.textContent = entity.name;
    item.appendChild(label);
    item.onclick = () => onSelect(entity.type);
    item.title = `${entity.name} (${entity.category})`;
    grid.appendChild(item);
  }
  section.appendChild(grid);
  container.appendChild(section);
}

/** Build level properties panel. */
export function buildLevelProps(
  container: HTMLElement,
  levelProps: { name: string; world: number; level: number; width: number; height: number; theme: string },
  onChange: (prop: string, value: any) => void,
): void {
  container.innerHTML = '';
  const section = el('div', 'props-section palette-section');
  const title = el('div', 'palette-title');
  title.textContent = 'Level Properties';
  section.appendChild(title);

  const fields: { key: string; label: string; type: string; options?: string[] }[] = [
    { key: 'name', label: 'Name', type: 'text' },
    { key: 'world', label: 'World', type: 'number' },
    { key: 'level', label: 'Level', type: 'number' },
    { key: 'width', label: 'Width (tiles)', type: 'number' },
    { key: 'height', label: 'Height (tiles)', type: 'number' },
    { key: 'theme', label: 'Theme', type: 'select', options: ['micro-led', 'lens', 'waveguide', 'eye'] },
  ];

  for (const f of fields) {
    const lbl = document.createElement('label');
    lbl.textContent = f.label;
    section.appendChild(lbl);

    if (f.type === 'select') {
      const sel = document.createElement('select');
      for (const opt of f.options!) {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        if ((levelProps as any)[f.key] === opt) o.selected = true;
        sel.appendChild(o);
      }
      sel.onchange = () => onChange(f.key, sel.value);
      section.appendChild(sel);
    } else {
      const inp = document.createElement('input');
      inp.type = f.type;
      inp.value = String((levelProps as any)[f.key]);
      inp.onchange = () => {
        const val = f.type === 'number' ? parseInt(inp.value) || 0 : inp.value;
        onChange(f.key, val);
      };
      section.appendChild(inp);
    }
  }

  container.appendChild(section);
}

function el(tag: string, className: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  return e;
}
