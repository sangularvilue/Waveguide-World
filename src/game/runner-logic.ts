/**
 * Per-tick update logic for the 3D runner level.
 */

import type { RunnerState } from './runner-state';
import type { InputState } from '../input/input-state';

const JUMP_DURATION = 30;
const JUMP_MAX_HEIGHT = 24;
const OBSTACLE_HIT_RANGE = 15;
const LUMEN_COLLECT_RANGE = 20;
const HIT_COOLDOWN_TICKS = 60;
const LANE_SWITCH_THRESHOLD = 0.4;

export function tickRunner(state: RunnerState, input: InputState): void {
  if (state.finished || state.dead) return;

  // Auto-advance camera
  state.cameraZ += state.speed;

  // Lane switching — debounced via prevMoveX threshold crossing
  if (input.moveX < -LANE_SWITCH_THRESHOLD && state.prevMoveX >= -LANE_SWITCH_THRESHOLD) {
    if (state.playerLane > 0) state.playerLane--;
  } else if (input.moveX > LANE_SWITCH_THRESHOLD && state.prevMoveX <= LANE_SWITCH_THRESHOLD) {
    if (state.playerLane < 2) state.playerLane++;
  }
  state.prevMoveX = input.moveX;

  // Smooth player X toward target lane
  const targetX = (state.playerLane - 1) * (state.levelData.corridorWidth / 3);
  state.playerX += (targetX - state.playerX) * 0.2;

  // Jump
  if (input.jumpPressed && state.playerJumpTimer === 0) {
    state.playerJumpTimer = JUMP_DURATION;
  }
  if (state.playerJumpTimer > 0) {
    state.playerJumpTimer--;
    // Parabolic arc: peaks at midpoint
    const t = 1 - state.playerJumpTimer / JUMP_DURATION;
    state.playerJumpHeight = JUMP_MAX_HEIGHT * 4 * t * (1 - t);
  } else {
    state.playerJumpHeight = 0;
  }

  // Hit cooldown
  if (state.hitCooldown > 0) state.hitCooldown--;

  // Obstacle collision
  for (const obs of state.levelData.obstacles) {
    if (!obs.active) continue;
    const dz = obs.z - state.cameraZ;
    if (Math.abs(dz) > OBSTACLE_HIT_RANGE) continue;
    if (obs.lane !== state.playerLane) continue;

    if (obs.type === 'ground' && state.playerJumpHeight > 8) {
      // Jumped over it
      continue;
    }

    // Hit!
    if (state.hitCooldown <= 0) {
      state.lives--;
      state.hitCooldown = HIT_COOLDOWN_TICKS;
      obs.active = false;
      if (state.lives <= 0) {
        state.dead = true;
        return;
      }
    }
  }

  // Lumen collection
  for (const lumen of state.levelData.lumens) {
    if (lumen.collected) continue;
    const dz = lumen.z - state.cameraZ;
    if (Math.abs(dz) > LUMEN_COLLECT_RANGE) continue;
    if (lumen.lane !== state.playerLane) continue;
    lumen.collected = true;
    state.lumensCollected++;
  }

  // Level complete
  if (state.cameraZ >= state.levelData.length) {
    state.finished = true;
  }
}
