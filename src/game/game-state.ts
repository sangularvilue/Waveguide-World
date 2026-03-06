/**
 * Mutable game state — central state object for the game loop.
 */

import type { LevelData } from '../../shared/level-format';
import type { Player } from '../entities/player';
import type { Camera } from '../world/camera';
import type { Body } from '../physics/body';
import type { FiberTransit } from './fiber-pipe';

export type GamePhase = 'loading' | 'playing' | 'paused' | 'dying' | 'levelComplete' | 'gameOver';

export interface GameEntity {
  type: string;
  body: Body;
  active: boolean;
  animKey: string;
  animFrame: number;
  animTimer: number;
  facingRight: boolean;
  props: Record<string, any>;
}

export interface BeamState {
  segments: { x0: number; y0: number; x1: number; y1: number }[];
  lifetime: number; // ticks remaining (beam visible for ~15 ticks)
}

export interface GameState {
  phase: GamePhase;
  level: LevelData;
  player: Player;
  camera: Camera;
  entities: GameEntity[];
  beams: BeamState[];
  beamCooldown: number; // ticks until next beam can fire
  tick: number;
  deathTimer: number;
  fiberTransit: FiberTransit | null;
}
