/**
 * Lux — the player character.
 * State machine: dim (default) → bright (powered up) → coherent (beam) → shifted (hit)
 */

import { createBody, type Body } from '../physics/body';
import { getEntity } from '../../shared/sprite-registry';

export type PlayerState = 'dim' | 'bright' | 'coherent' | 'shifted';

export interface Player {
  body: Body;
  state: PlayerState;
  lives: number;
  lumens: number;
  invincibleTimer: number;  // ticks remaining of invincibility after hit
  animFrame: number;
  animTimer: number;
  checkpointX: number;
  checkpointY: number;
}

export function createPlayer(x: number, y: number): Player {
  const def = getEntity('lux');
  const w = def?.width ?? 10;
  const h = def?.height ?? 16;

  return {
    body: createBody(x - w / 2, y - h, w, h),
    state: 'dim',
    lives: 3,
    lumens: 0,
    invincibleTimer: 0,
    animFrame: 0,
    animTimer: 0,
    checkpointX: x,
    checkpointY: y,
  };
}

/** Get the current animation key based on body state. */
export function getPlayerAnimKey(player: Player): string {
  if (!player.body.onGround && player.body.vy < 0) return 'jump';
  if (!player.body.onGround) return 'jump';
  if (Math.abs(player.body.vx) > 0.3) return 'run';
  return 'idle';
}

/** Advance animation frame. */
export function tickPlayerAnimation(player: Player): void {
  player.animTimer++;
  if (player.animTimer >= 8) {
    player.animTimer = 0;
    player.animFrame++;
  }

  if (player.invincibleTimer > 0) {
    player.invincibleTimer--;
  }
}

/** Hit the player — lose a life or power down. */
export function hitPlayer(player: Player): boolean {
  if (player.invincibleTimer > 0) return false;

  if (player.state === 'bright' || player.state === 'coherent') {
    player.state = 'dim';
    player.invincibleTimer = 90; // 1.5 seconds
    return false;
  }

  // Dim state — lose a life
  player.lives--;
  player.invincibleTimer = 90;
  return player.lives <= 0;
}

/** Collect a lumen. */
export function collectLumen(player: Player): void {
  player.lumens++;
  // Extra life every 100 lumens
  if (player.lumens % 100 === 0) {
    player.lives++;
  }
}

/** Power up the player. */
export function powerUp(player: Player, type: string): void {
  if (type === 'bright') {
    player.state = 'bright';
  } else if (type === 'coherent') {
    player.state = 'coherent';
  }
  player.invincibleTimer = 30;
}
