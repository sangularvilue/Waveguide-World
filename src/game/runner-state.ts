/**
 * State types for the 3D runner level ("Fiber Run").
 */

export interface RunnerObstacle {
  z: number;
  lane: number;
  type: 'ground' | 'floating';
  active: boolean;
}

export interface RunnerCurvePoint {
  z: number;
  dx: number;
}

export interface RunnerLumenPickup {
  z: number;
  lane: number;
  collected: boolean;
}

export interface RunnerLevelData {
  name: string;
  length: number;
  corridorWidth: number;
  speed: number;
  curves: RunnerCurvePoint[];
  obstacles: RunnerObstacle[];
  lumens: RunnerLumenPickup[];
}

export interface RunnerState {
  levelData: RunnerLevelData;
  cameraZ: number;
  playerX: number;
  playerLane: number; // 0=left, 1=center, 2=right
  playerJumpTimer: number;
  playerJumpHeight: number;
  speed: number;
  lumensCollected: number;
  lives: number;
  hitCooldown: number;
  finished: boolean;
  dead: boolean;
  prevMoveX: number;
}

export function createRunnerState(levelData: RunnerLevelData): RunnerState {
  return {
    levelData,
    cameraZ: 0,
    playerX: 0,
    playerLane: 1,
    playerJumpTimer: 0,
    playerJumpHeight: 0,
    speed: levelData.speed,
    lumensCollected: 0,
    lives: 3,
    hitCooldown: 0,
    finished: false,
    dead: false,
    prevMoveX: 0,
  };
}
