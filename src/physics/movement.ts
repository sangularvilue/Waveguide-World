/**
 * Player movement from joystick input — applies forces, handles jump mechanics.
 */

import type { InputState } from '../input/input-state';
import type { Body } from './body';
import {
  GRAVITY, MAX_FALL_SPEED, WALK_SPEED, RUN_SPEED,
  JUMP_VELOCITY, JUMP_CUT_VELOCITY,
  COYOTE_TIME, JUMP_BUFFER,
} from '../../shared/constants';

export interface MovementState {
  coyoteTimer: number;
  jumpBufferTimer: number;
  hasJumped: boolean;
}

export function createMovementState(): MovementState {
  return { coyoteTimer: 0, jumpBufferTimer: 0, hasJumped: false };
}

/**
 * Apply input to body each physics tick.
 */
export function applyMovement(body: Body, input: InputState, ms: MovementState): void {
  // ── Horizontal ──
  const targetSpeed = Math.abs(input.moveX) > 0.7 ? RUN_SPEED : WALK_SPEED;
  const moveDir = input.moveX;

  if (Math.abs(moveDir) > 0.01) {
    body.vx = moveDir * targetSpeed;
    body.facingRight = moveDir > 0;
  } else {
    // Decelerate
    body.vx *= 0.7;
    if (Math.abs(body.vx) < 0.1) body.vx = 0;
  }

  // ── Coyote time ──
  if (body.onGround) {
    ms.coyoteTimer = COYOTE_TIME;
    ms.hasJumped = false;
  } else {
    if (ms.coyoteTimer > 0) ms.coyoteTimer--;
  }

  // ── Jump buffer ──
  if (input.jumpPressed) {
    ms.jumpBufferTimer = JUMP_BUFFER;
  } else {
    if (ms.jumpBufferTimer > 0) ms.jumpBufferTimer--;
  }

  // ── Jump ──
  if (ms.jumpBufferTimer > 0 && ms.coyoteTimer > 0 && !ms.hasJumped) {
    body.vy = JUMP_VELOCITY;
    ms.hasJumped = true;
    ms.coyoteTimer = 0;
    ms.jumpBufferTimer = 0;
  }

  // Variable jump height — cut velocity on release
  if (input.jumpReleased && body.vy < JUMP_CUT_VELOCITY) {
    body.vy = JUMP_CUT_VELOCITY;
  }

  // ── Gravity ──
  body.vy += GRAVITY;
  if (body.vy > MAX_FALL_SPEED) body.vy = MAX_FALL_SPEED;
}
