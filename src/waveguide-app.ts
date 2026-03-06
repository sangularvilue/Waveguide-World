/**
 * Waveguide World App — bridge lifecycle, game loop, render dispatch.
 * Top-level app mode: levelSelect → platformer | runner → levelSelect
 */

import {
  waitForEvenAppBridge,
  ImageRawDataUpdate,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import {
  BUF_W, BUF_H, IMAGE_WIDTH, IMAGE_HEIGHT,
  TICK_MS, SEND_INTERVAL_MS,
} from '../shared/constants';
import { encodeBmp } from '../shared/bmp';
import { composeStartupPage, TILE_CONTAINERS } from './render/composer';
import { renderFrame } from './render/game-renderer';
import { renderLevelSelect } from './render/level-select-renderer';
import { renderRunner } from './render/runner-renderer';
import { pollInput, resetInput, type InputState } from './input/input-state';
import { handleGlassesEvent } from './input/glasses-input';
import { applyMovement, createMovementState, type MovementState } from './physics/movement';
import { resolveCollision, checkHazardOverlap, getBumpedTile } from './physics/collision';
import { updateCamera, snapCamera } from './world/camera';
import { createTestLevel, loadTestLevel, loadRunnerLevel, type LoadedLevel } from './world/level-loader';
import { tickPlayerAnimation, hitPlayer, createPlayer, powerUp } from './entities/player';
import { tickEffects, addFlash, addParticles, clearEffects } from './render/effects';
import type { GameState, GamePhase } from './game/game-state';
import { checkFiberEntry, tickFiberTransit } from './game/fiber-pipe';
import { raycast, clearBeamHitFlags } from './physics/raycast';
import { getEntity } from '../shared/sprite-registry';
import { createLevelSelectState, type LevelSelectState, type LevelEntry } from './game/level-select-state';
import { createRunnerState, type RunnerState } from './game/runner-state';
import { tickRunner } from './game/runner-logic';

// ── App mode dispatch ──
type AppMode = 'levelSelect' | 'platformer' | 'runner';
let appMode: AppMode = 'levelSelect';
let levelSelectState: LevelSelectState = createLevelSelectState();
let runnerState: RunnerState | null = null;
let prevSelectMoveX = 0; // debounce for level select navigation

let bridge: EvenAppBridge | null = null;
let gameState: GameState | null = null;
let movementState: MovementState = createMovementState();
let pixelBuffer = new Uint8Array(BUF_W * BUF_H);
let running = false;
let lastTime = 0;
let accumulator = 0;
let sendThrottle = 0;

// Phone preview callback
let onFrameRendered: ((buf: Uint8Array) => void) | null = null;

export function setFrameCallback(cb: (buf: Uint8Array) => void): void {
  onFrameRendered = cb;
}

export function getGameState(): GameState | null {
  return gameState;
}

export function getAppMode(): AppMode {
  return appMode;
}

export function getRunnerState(): RunnerState | null {
  return runnerState;
}

export function getLevelSelectState(): LevelSelectState {
  return levelSelectState;
}

export function getBridge(): EvenAppBridge | null {
  return bridge;
}

/** Start the game. Call from main.ts after user clicks connect. */
export async function startGame(): Promise<void> {
  // Start in level select mode
  appMode = 'levelSelect';
  levelSelectState = createLevelSelectState();
  gameState = null;
  runnerState = null;
  running = true;
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);

  // Connect to glasses bridge in background (non-blocking)
  connectBridge();
}

async function connectBridge(): Promise<void> {
  try {
    bridge = await waitForEvenAppBridge();
    bridge.onEvenHubEvent((event: EvenHubEvent) => {
      handleGlassesEvent(event);
    });
    await bridge.createStartUpPageContainer(composeStartupPage());
    console.log('[WaveguideWorld] Bridge connected, glasses rendering active');
  } catch (err) {
    console.warn('[WaveguideWorld] Bridge connection failed, running in preview-only mode:', err);
  }
}

function loadAndStartLevel(entry: LevelEntry): void {
  if (entry.mode === 'platformer') {
    const loaded = loadTestLevel() ?? createTestLevel();
    initGameState(loaded);
    appMode = 'platformer';
  } else if (entry.mode === 'runner') {
    const levelData = loadRunnerLevel(entry.id);
    if (levelData) {
      runnerState = createRunnerState(levelData);
      gameState = null;
      appMode = 'runner';
    }
  }
}

function returnToLevelSelect(): void {
  appMode = 'levelSelect';
  levelSelectState = createLevelSelectState();
  gameState = null;
  runnerState = null;
  prevSelectMoveX = 0;
}

function initGameState(loaded: LoadedLevel): void {
  movementState = createMovementState();
  clearEffects();
  gameState = {
    phase: 'playing',
    level: loaded.level,
    player: loaded.player,
    camera: loaded.camera,
    entities: [],
    beams: [],
    beamCooldown: 0,
    tick: 0,
    deathTimer: 0,
    fiberTransit: null,
  };

  // Spawn entities from level data
  for (const spawn of loaded.level.entities) {
    if (spawn.type === 'player_spawn' || spawn.type === 'lux') continue;
    const def = getEntity(spawn.type);
    const w = def?.width ?? 12;
    const h = def?.height ?? 12;
    const defaultProps = def?.defaultProps ? { ...def.defaultProps } : {};
    gameState.entities.push({
      type: spawn.type,
      body: {
        x: spawn.x - w / 2, y: spawn.y - h / 2,
        w, h,
        vx: 0, vy: 0,
        onGround: false, onWallLeft: false, onWallRight: false,
        facingRight: true,
      },
      active: true,
      animKey: 'idle',
      animFrame: 0,
      animTimer: 0,
      facingRight: true,
      props: { ...defaultProps, ...(spawn.props ?? {}) },
    });
  }
}

function gameLoop(now: number): void {
  if (!running) return;

  const dt = now - lastTime;
  lastTime = now;
  accumulator += dt;
  sendThrottle += dt;

  // Fixed timestep physics
  while (accumulator >= TICK_MS) {
    const input = pollInput();
    updateTick(input);
    accumulator -= TICK_MS;
  }

  // Render based on app mode
  switch (appMode) {
    case 'levelSelect':
      renderLevelSelect(pixelBuffer, levelSelectState);
      break;
    case 'platformer':
      if (gameState) renderFrame(pixelBuffer, gameState);
      break;
    case 'runner':
      if (runnerState) renderRunner(pixelBuffer, runnerState);
      break;
  }

  onFrameRendered?.(pixelBuffer);

  // Send to glasses at throttled rate
  if (sendThrottle >= SEND_INTERVAL_MS && bridge) {
    sendToGlasses();
    sendThrottle = 0;
  }

  requestAnimationFrame(gameLoop);
}

function updateTick(input: InputState): void {
  switch (appMode) {
    case 'levelSelect':
      updateLevelSelect(input);
      break;
    case 'platformer':
      updatePlatformer(input);
      break;
    case 'runner':
      updateRunner(input);
      break;
  }
}

// ── Level Select ──

function updateLevelSelect(input: InputState): void {
  const count = levelSelectState.entries.length;
  const threshold = 0.4;

  // Navigate with moveX — debounced via threshold crossing
  if (input.moveX < -threshold && prevSelectMoveX >= -threshold) {
    if (levelSelectState.selectedIndex > 0) levelSelectState.selectedIndex--;
  } else if (input.moveX > threshold && prevSelectMoveX <= threshold) {
    if (levelSelectState.selectedIndex < count - 1) levelSelectState.selectedIndex++;
  }
  prevSelectMoveX = input.moveX;

  // Confirm with A button
  if (input.jumpPressed) {
    const entry = levelSelectState.entries[levelSelectState.selectedIndex]!;
    loadAndStartLevel(entry);
  }
}

// ── Platformer (existing logic) ──

function updatePlatformer(input: InputState): void {
  if (!gameState) return;
  gameState.tick++;

  switch (gameState.phase) {
    case 'playing':
      updatePlaying(input);
      break;
    case 'paused':
      if (input.pause) gameState.phase = 'playing';
      break;
    case 'dying':
      gameState.deathTimer--;
      tickEffects();
      if (gameState.deathTimer <= 0) respawn();
      break;
    case 'gameOver':
      if (input.jumpPressed) {
        returnToLevelSelect();
      }
      break;
    case 'levelComplete':
      if (input.jumpPressed) {
        returnToLevelSelect();
      }
      break;
  }
}

function updatePlaying(input: InputState): void {
  if (!gameState) return;

  // Pause
  if (input.pause) {
    gameState.phase = 'paused';
    return;
  }

  const { player, camera, level } = gameState;

  // Fiber pipe transit — skip normal physics while sliding through
  if (gameState.fiberTransit) {
    const done = tickFiberTransit(gameState.fiberTransit, player.body);
    if (done) {
      addParticles(player.body.x + player.body.w / 2, player.body.y + player.body.h / 2, 6);
      gameState.fiberTransit = null;
    }
    updateCamera(camera, player.body);
    updateEntities();
    tickEffects();
    return;
  }

  // Player movement
  const prevVy = player.body.vy;
  applyMovement(player.body, input, movementState);
  resolveCollision(player.body, level);

  // Check fiber pipe entry — player pushing into wall with adjacent fiber tile
  if (player.body.onWallLeft || player.body.onWallRight) {
    const transit = checkFiberEntry(player.body, level, gameState.tick);
    if (transit) {
      gameState.fiberTransit = transit;
      addParticles(player.body.x + player.body.w / 2, player.body.y + player.body.h / 2, 4);
      updateCamera(camera, player.body);
      tickEffects();
      return;
    }
  }

  tickPlayerAnimation(player);

  // Lens block bump (hit ? block from below)
  if (prevVy < 0 && player.body.vy === 0) {
    const bumped = getBumpedTile(player.body, level);
    if (bumped && bumped.tileId === 5) {
      // Turn lens block into a solid glass block (used up)
      level.tiles[bumped.gy * level.width + bumped.gx] = 1;
      // Spawn a lumen above the block that drifts randomly left or right
      const driftDir = Math.random() < 0.5 ? -0.5 : 0.5;
      gameState.entities.push({
        type: 'lumen',
        body: {
          x: bumped.gx * 16 + 4, y: bumped.gy * 16 - 12,
          w: 8, h: 8,
          vx: driftDir, vy: -1,
          onGround: false, onWallLeft: false, onWallRight: false,
          facingRight: driftDir > 0,
        },
        active: true,
        animKey: 'idle',
        animFrame: 0,
        animTimer: 0,
        facingRight: driftDir > 0,
        props: { drifting: true },
      });
      addParticles(bumped.gx * 16 + 8, bumped.gy * 16 + 8, 4);
    }
  }

  // Hazard check
  if (checkHazardOverlap(player.body, level)) {
    startDeath();
    return;
  }

  // Fall out of level
  if (player.body.y > level.height * 16 + 32) {
    startDeath();
    return;
  }

  // Mirror interaction (pick up / drop)
  if (input.interactPressed) {
    const carrying = gameState.entities.find(e => e.type === 'mirror' && e.props.carried);
    if (carrying) {
      // Drop mirror at current position
      carrying.props.carried = false;
    } else {
      // Try to pick up a nearby mirror
      for (const ent of gameState.entities) {
        if (!ent.active || ent.type !== 'mirror' || ent.props.carried) continue;
        if (isOverlapping(player.body, ent.body)) {
          ent.props.carried = true;
          break;
        }
      }
    }
  }

  // Beam firing
  if (gameState.beamCooldown > 0) gameState.beamCooldown--;
  if (input.shootPressed && (player.state === 'bright' || player.state === 'coherent')) {
    // If carrying a mirror, rotate it instead of firing
    const carried = gameState.entities.find(e => e.type === 'mirror' && e.props.carried);
    if (carried) {
      carried.props.angle = carried.props.angle === 45 ? 135 : 45;
    } else if (gameState.beamCooldown <= 0) {
      // Fire beam from player center in facing direction
      const cx = player.body.x + player.body.w / 2;
      const cy = player.body.y + player.body.h / 2;
      const dirX = player.body.facingRight ? 1 : -1;
      const dirY = 0;
      const { segments } = raycast(level, gameState.entities, cx, cy, dirX, dirY);
      clearBeamHitFlags(gameState.entities);
      gameState.beams.push({ segments, lifetime: 15 });
      gameState.beamCooldown = 10;
    }
  }

  // Beam lifetime tick
  for (let i = gameState.beams.length - 1; i >= 0; i--) {
    gameState.beams[i]!.lifetime--;
    if (gameState.beams[i]!.lifetime <= 0) {
      gameState.beams.splice(i, 1);
    }
  }

  // Update camera
  updateCamera(camera, player.body);

  // Simple entity AI + collision
  updateEntities();

  // Effects
  tickEffects();
}

function updateEntities(): void {
  if (!gameState) return;
  const { player, entities, level } = gameState;

  for (const ent of entities) {
    if (!ent.active) continue;

    // Animation (skip for mirrors — frame controlled by angle prop)
    if (ent.type !== 'mirror') {
      ent.animTimer++;
      if (ent.animTimer >= 12) {
        ent.animTimer = 0;
        ent.animFrame++;
      }
    }

    if (ent.type === 'dead_pixel' || ent.type === 'glitch') {
      // Simple patrol AI
      const speed = ent.props.speed ?? 0.5;
      const range = ent.props.patrolRange ?? 64;
      ent.body.vx = ent.facingRight ? speed : -speed;
      ent.body.vy += 0.25; // gravity
      if (ent.body.vy > 4) ent.body.vy = 4;

      resolveCollision(ent.body, level);

      // Reverse on wall or at patrol range edge
      if (ent.body.onWallLeft || ent.body.onWallRight) {
        ent.facingRight = !ent.facingRight;
      }

      // Player collision
      if (ent.active && isOverlapping(player.body, ent.body)) {
        // Stomp from above
        if (player.body.vy > 0 && player.body.y + player.body.h - 4 < ent.body.y + ent.body.h / 2) {
          ent.active = false;
          player.body.vy = -3; // bounce
          addParticles(ent.body.x + ent.body.w / 2, ent.body.y + ent.body.h / 2);
        } else {
          // Player takes damage
          const dead = hitPlayer(player);
          if (dead) {
            startDeath();
            return;
          }
          addFlash(4);
        }
      }
    } else if (ent.type === 'lumen') {
      // Drifting lumens keep moving in a straight line
      if (ent.props.drifting) {
        ent.body.x += ent.body.vx;
        // Dampen the initial upward pop, then float horizontally
        if (ent.body.vy < 0) {
          ent.body.y += ent.body.vy;
          ent.body.vy += 0.05;
        }
      }
      // Collectible
      if (isOverlapping(player.body, ent.body)) {
        ent.active = false;
        player.lumens++;
        if (player.lumens % 100 === 0) player.lives++;
      }
    } else if (ent.type === 'powerup_bright') {
      if (isOverlapping(player.body, ent.body)) {
        ent.active = false;
        powerUp(player, 'bright');
        addFlash(3);
      }
    } else if (ent.type === 'powerup_coherent') {
      if (isOverlapping(player.body, ent.body)) {
        ent.active = false;
        powerUp(player, 'coherent');
        addFlash(3);
      }
    } else if (ent.type === 'mirror') {
      // Set display frame based on angle (frame 0 = 45°, frame 1 = 135°)
      ent.animFrame = ent.props.angle === 135 ? 1 : 0;
      ent.animTimer = 0; // prevent auto-cycling
      if (ent.props.carried) {
        // Float above player's head
        ent.body.x = player.body.x + player.body.w / 2 - ent.body.w / 2;
        ent.body.y = player.body.y - ent.body.h;
      }
    } else if (ent.type === 'checkpoint') {
      if (isOverlapping(player.body, ent.body)) {
        player.checkpointX = ent.body.x + ent.body.w / 2;
        player.checkpointY = ent.body.y;
      }
    }
  }
}

function isOverlapping(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function startDeath(): void {
  if (!gameState) return;
  const p = gameState.player;
  addParticles(p.body.x + p.body.w / 2, p.body.y + p.body.h / 2, 12);
  addFlash(6);
  p.lives--;
  if (p.lives <= 0) {
    gameState.phase = 'gameOver';
    gameState.deathTimer = 120;
  } else {
    gameState.phase = 'dying';
    gameState.deathTimer = 60; // 1 second
  }
}

function respawn(): void {
  if (!gameState) return;
  const p = gameState.player;
  const newPlayer = createPlayer(p.checkpointX, p.checkpointY);
  newPlayer.lives = p.lives;
  newPlayer.lumens = p.lumens;
  newPlayer.checkpointX = p.checkpointX;
  newPlayer.checkpointY = p.checkpointY;
  gameState.player = newPlayer;
  movementState = createMovementState();
  snapCamera(gameState.camera, p.checkpointX, p.checkpointY);
  gameState.phase = 'playing';
  clearEffects();
}

// ── Runner mode ──

function updateRunner(input: InputState): void {
  if (!runnerState) return;

  if (runnerState.finished) {
    if (input.jumpPressed) returnToLevelSelect();
    return;
  }
  if (runnerState.dead) {
    if (input.jumpPressed) {
      // Restart runner level
      const levelData = loadRunnerLevel('w1-2');
      if (levelData) {
        runnerState = createRunnerState(levelData);
      } else {
        returnToLevelSelect();
      }
    }
    return;
  }

  tickRunner(runnerState, input);
}

function sendToGlasses(): void {
  if (!bridge) return;
  for (const tile of TILE_CONTAINERS) {
    const bmp = encodeBmp(pixelBuffer, BUF_W, tile.offX, tile.offY, IMAGE_WIDTH, IMAGE_HEIGHT);
    void bridge.updateImageRawData(new ImageRawDataUpdate({
      containerID: tile.id,
      containerName: tile.name,
      imageData: bmp,
    }));
  }
}

/** Stop the game loop. */
export function stopGame(): void {
  running = false;
}

/** Toggle pause from phone UI. */
export function togglePause(): void {
  if (appMode === 'platformer' && gameState) {
    if (gameState.phase === 'playing') gameState.phase = 'paused';
    else if (gameState.phase === 'paused') gameState.phase = 'playing';
  }
}
