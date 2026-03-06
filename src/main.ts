/**
 * Phone companion UI for Waveguide World.
 * Shows preview + touch controller (joystick + action buttons).
 */

import './styles.css';
import { startGame, setFrameCallback, getGameState, getAppMode, getRunnerState, getLevelSelectState, togglePause } from './waveguide-app';
import { Joystick } from './input/joystick';
import { ActionButtons } from './input/action-buttons';
import { setJoystick, setButton } from './input/input-state';
import { BUF_W, BUF_H, DISPLAY_WIDTH, DISPLAY_HEIGHT, BOARD_DISPLAY_X, BOARD_DISPLAY_Y } from '../shared/constants';

const appRoot = document.querySelector<HTMLDivElement>('#app')!;

appRoot.innerHTML = `
  <div class="top-bar">
    <span class="title">Waveguide World</span>
    <span class="status" id="status">Ready</span>
    <span class="hud-info" id="hud-info"></span>
  </div>
  <div class="preview-area">
    <canvas class="preview-canvas" id="preview" width="${BUF_W}" height="${BUF_H}"></canvas>
  </div>
  <div class="controller-area" id="controller"></div>
  <div class="btn-bar">
    <button class="btn btn-primary" id="connect-btn">Connect</button>
    <button class="btn" id="pause-btn">Pause</button>
    <button class="btn" id="editor-btn">Editor</button>
  </div>
`;

const statusEl = document.getElementById('status')!;
const hudInfoEl = document.getElementById('hud-info')!;
const previewCanvas = document.getElementById('preview') as HTMLCanvasElement;
const previewCtx = previewCanvas.getContext('2d')!;
const controllerEl = document.getElementById('controller')!;
const connectBtn = document.getElementById('connect-btn') as HTMLButtonElement;
const pauseBtn = document.getElementById('pause-btn') as HTMLButtonElement;
const editorBtn = document.getElementById('editor-btn') as HTMLButtonElement;

// Scale preview canvas for display
const previewScale = Math.min(
  (window.innerWidth - 24) / BUF_W,
  120 / BUF_H,
);
previewCanvas.style.width = `${Math.floor(BUF_W * previewScale)}px`;
previewCanvas.style.height = `${Math.floor(BUF_H * previewScale)}px`;

// Create controller inputs
const joystick = new Joystick(controllerEl);
const actionButtons = new ActionButtons(controllerEl);

// Frame callback — draw preview
const previewImageData = previewCtx.createImageData(BUF_W, BUF_H);

setFrameCallback((buf: Uint8Array) => {
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i]! ? 255 : 0;
    previewImageData.data[i * 4] = v;
    previewImageData.data[i * 4 + 1] = v;
    previewImageData.data[i * 4 + 2] = v;
    previewImageData.data[i * 4 + 3] = 255;
  }
  previewCtx.putImageData(previewImageData, 0, 0);

  // Update HUD info
  const mode = getAppMode();
  if (mode === 'platformer') {
    const state = getGameState();
    if (state) {
      hudInfoEl.textContent = `${state.phase} | L:${state.player.lives} *${state.player.lumens}`;
    }
  } else if (mode === 'runner') {
    const rs = getRunnerState();
    if (rs) {
      hudInfoEl.textContent = `runner | L:${rs.lives} *${rs.lumensCollected}`;
    }
  } else {
    const ls = getLevelSelectState();
    hudInfoEl.textContent = `select | ${ls.entries[ls.selectedIndex]?.label ?? ''}`;
  }
});

// Auto-start game immediately (works in both simulator and standalone browser)
(async () => {
  connectBtn.disabled = true;
  statusEl.textContent = 'Starting...';
  try {
    await startGame();
    statusEl.textContent = 'Running (use arrows/WASD + space)';
    connectBtn.textContent = 'Running';
  } catch (err) {
    statusEl.textContent = 'Failed: ' + (err as Error).message;
    connectBtn.disabled = false;
  }
})();

// Keyboard controls for desktop testing
const keysDown = new Set<string>();
document.addEventListener('keydown', (e) => {
  if (keysDown.has(e.key)) return;
  keysDown.add(e.key);
  updateKeyboardInput();
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
    setButton('jump', true);
  }
  if (e.key === 'x' || e.key === 'z') {
    setButton('shoot', true);
  }
  if (e.key === 'c') {
    setButton('interact', true);
  }
});
document.addEventListener('keyup', (e) => {
  keysDown.delete(e.key);
  updateKeyboardInput();
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
    setButton('jump', false);
  }
  if (e.key === 'x' || e.key === 'z') {
    setButton('shoot', false);
  }
  if (e.key === 'c') {
    setButton('interact', false);
  }
});
function updateKeyboardInput() {
  let x = 0;
  if (keysDown.has('ArrowLeft') || keysDown.has('a')) x -= 1;
  if (keysDown.has('ArrowRight') || keysDown.has('d')) x += 1;
  setJoystick(x, 0);
}

// Pause
pauseBtn.addEventListener('click', () => togglePause());

// Editor link
editorBtn.addEventListener('click', () => {
  window.open('/editor/', '_blank');
});

// Debug API for browser automation / testing
(window as any).gameDebug = {
  moveRight: (ms: number = 2000) => {
    setJoystick(1, 0);
    setTimeout(() => setJoystick(0, 0), ms);
  },
  moveLeft: (ms: number = 2000) => {
    setJoystick(-1, 0);
    setTimeout(() => setJoystick(0, 0), ms);
  },
  jump: () => {
    setButton('jump', true);
    setTimeout(() => setButton('jump', false), 150);
  },
  stop: () => {
    setJoystick(0, 0);
    setButton('jump', false);
    setButton('shoot', false);
  },
};
