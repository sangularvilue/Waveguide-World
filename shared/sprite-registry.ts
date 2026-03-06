/**
 * Entity/sprite definitions for Waveguide World.
 * Sprites are pixel arrays (0/1) with named animation frames.
 */

export type EntityCategory = 'enemy' | 'item' | 'powerup' | 'checkpoint' | 'trigger' | 'spawn';

export interface EntityDef {
  type: string;
  name: string;
  category: EntityCategory;
  width: number;
  height: number;
  frames: Record<string, Uint8Array[]>;
  editorColor: string;
  defaultProps?: Record<string, any>;
}

/** Create a sprite frame from a visual string template. */
function frame(w: number, h: number, rows: string[]): Uint8Array {
  const arr = new Uint8Array(w * h);
  for (let y = 0; y < h && y < rows.length; y++) {
    const row = rows[y]!;
    for (let x = 0; x < w && x < row.length; x++) {
      arr[y * w + x] = row[x] === '#' ? 1 : 0;
    }
  }
  return arr;
}

// ── Lux (dim form) 10×16 ──
const luxDimIdle = frame(10, 16, [
  '...####...',
  '..######..',
  '.#..##..#.',
  '.########.',
  '.########.',
  '.#.####.#.',
  '..######..',
  '...####...',
  '...####...',
  '...####...',
  '..##..##..',
  '..##..##..',
  '..##..##..',
  '.##....##.',
  '.##....##.',
  '..#....#..',
]);

const luxDimRun1 = frame(10, 16, [
  '...####...',
  '..######..',
  '.#..##..#.',
  '.########.',
  '.########.',
  '.#.####.#.',
  '..######..',
  '...####...',
  '...####...',
  '..####....',
  '..##..##..',
  '.##....#..',
  '.#...##...',
  '..###.....',
  '....##....',
  '.....#....',
]);

const luxDimRun2 = frame(10, 16, [
  '...####...',
  '..######..',
  '.#..##..#.',
  '.########.',
  '.########.',
  '.#.####.#.',
  '..######..',
  '...####...',
  '...####...',
  '....####..',
  '..##..##..',
  '..#....##.',
  '...##...#.',
  '.....###..',
  '....##....',
  '....#.....',
]);

const luxDimJump = frame(10, 16, [
  '...####...',
  '..######..',
  '.#..##..#.',
  '.########.',
  '.#.####.#.',
  '..######..',
  '...####...',
  '..######..',
  '..##..##..',
  '..##..##..',
  '.##....##.',
  '.#......#.',
  '#........#',
  '..........',
  '..........',
  '..........',
]);

// ── Lux (bright form) 14×20 — bigger, radiating aura ──
const luxBrightIdle = frame(14, 20, [
  '..#..######..#',
  '.#..########..',
  '....########..',
  '..############',
  '.##..####..##.',
  '.##########.#.',
  '.############.',
  '.##.######.##.',
  '..##########..',
  '#..########..#',
  '....######....',
  '...########...',
  '...########...',
  '..##......##..',
  '..##......##..',
  '.##........##.',
  '.##........##.',
  '.##........##.',
  '#.#........#.#',
  '..#........#..',
]);

const luxBrightRun1 = frame(14, 20, [
  '..#..######..#',
  '.#..########..',
  '....########..',
  '..############',
  '.##..####..##.',
  '.##########.#.',
  '.############.',
  '.##.######.##.',
  '..##########..',
  '#..########..#',
  '....######....',
  '...#####......',
  '...###..###...',
  '..##.....##...',
  '..#....###....',
  '.##..###......',
  '.#.###........',
  '...##.........',
  '#..#..........',
  '..............',
]);

const luxBrightRun2 = frame(14, 20, [
  '#..######..#..',
  '..########..#.',
  '..########....',
  '############..',
  '.##..####..##.',
  '.#.##########.',
  '.############.',
  '.##.######.##.',
  '..##########..',
  '#..########..#',
  '....######....',
  '......#####...',
  '...###..###...',
  '...##.....##..',
  '....###....#..',
  '......###..##.',
  '........###.#.',
  '.........##...',
  '..........#..#',
  '..............',
]);

const luxBrightJump = frame(14, 20, [
  '#....####....#',
  '.#..######..#.',
  '....######....',
  '..############',
  '.##..####..##.',
  '.############.',
  '.##.######.##.',
  '..##########..',
  '#..########..#',
  '...##########..',
  '...##......##..',
  '..##........##.',
  '.##..........##',
  '.#............#',
  '#..............#',
  '..............',
  '..............',
  '..............',
  '..............',
  '..............',
]);

// ── Dead Pixel (enemy) 12×12 ──
const deadPixelFrame1 = frame(12, 12, [
  '..########..',
  '.##########.',
  '##.##..##.##',
  '############',
  '############',
  '##..####..##',
  '##.######.##',
  '############',
  '############',
  '.##########.',
  '..########..',
  '...######...',
]);

const deadPixelFrame2 = frame(12, 12, [
  '...######...',
  '..########..',
  '.##########.',
  '##.##..##.##',
  '############',
  '############',
  '##..####..##',
  '############',
  '############',
  '.##########.',
  '..########..',
  '..########..',
]);

// ── Glitch (enemy) 10×14 ──
const glitchFrame1 = frame(10, 14, [
  '..######..',
  '.########.',
  '##..##..##',
  '##########',
  '.########.',
  '..######..',
  '...####...',
  '..######..',
  '..######..',
  '.##....##.',
  '.##....##.',
  '.#......#.',
  '.#......#.',
  '##......##',
]);

const glitchFrame2 = frame(10, 14, [
  '.########.',
  '##..##..##',
  '##########',
  '.########.',
  '..######..',
  '...####...',
  '..######..',
  '..######..',
  '.########.',
  '.##....##.',
  '.##....##.',
  '.#......#.',
  '##......##',
  '#........#',
]);

// ── Lumen (collectible) 8×8 ──
const lumenFrame1 = frame(8, 8, [
  '...##...',
  '..####..',
  '.######.',
  '########',
  '########',
  '.######.',
  '..####..',
  '...##...',
]);

const lumenFrame2 = frame(8, 8, [
  '..#..#..',
  '.#.##.#.',
  '#.####.#',
  '.######.',
  '.######.',
  '#.####.#',
  '.#.##.#.',
  '..#..#..',
]);

// ── Power-up 12×12 ──
const powerupFrame = frame(12, 12, [
  '....####....',
  '..########..',
  '.##......##.',
  '.#..####..#.',
  '#..######..#',
  '#.########.#',
  '#.########.#',
  '#..######..#',
  '.#..####..#.',
  '.##......##.',
  '..########..',
  '....####....',
]);

// ── Checkpoint flag 8×16 ──
const checkpointFrame = frame(8, 16, [
  '.#######',
  '.#######',
  '.#######',
  '.#######',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '.#......',
  '###.....',
]);

// ── Player spawn marker (editor only) 10×16 ──
const spawnMarker = frame(10, 16, [
  '....##....',
  '...####...',
  '..######..',
  '.########.',
  '....##....',
  '....##....',
  '..######..',
  '.#..##..#.',
  '.########.',
  '..######..',
  '...####...',
  '..##..##..',
  '..##..##..',
  '.##....##.',
  '.##....##.',
  '..#....#..',
]);

// ── Mirror entity 16×16 — two frames for 45° and 135° angles ──
const mirrorFrame45 = frame(16, 16, [
  '################',
  '#.............##',
  '#............##.',
  '#...........##..',
  '#..........##...',
  '#.........##....',
  '#........##.....',
  '#.......##......',
  '#......##.......',
  '#.....##........',
  '#....##.........',
  '#...##..........',
  '#..##...........',
  '#.##............',
  '##..............',
  '################',
]);

const mirrorFrame135 = frame(16, 16, [
  '################',
  '##.............#',
  '.##............#',
  '..##...........#',
  '...##..........#',
  '....##.........#',
  '.....##........#',
  '......##.......#',
  '.......##......#',
  '........##.....#',
  '.........##....#',
  '..........##...#',
  '...........##..#',
  '............##.#',
  '..............##',
  '################',
]);

// ── Beam switch target 16×16 ──
const beamSwitchFrame = frame(16, 16, [
  '....########....',
  '...#........#...',
  '..#..........#..',
  '..#....##....#..',
  '.#....####....#.',
  '.#...######...#.',
  '.#...######...#.',
  '.#...######...#.',
  '.#...######...#.',
  '.#...######...#.',
  '.#....####....#.',
  '..#....##....#..',
  '..#..........#..',
  '...#........#...',
  '....########....',
  '................',
]);

// ── Coherent powerup 12×12 — beam icon ──
const powerupCoherentFrame = frame(12, 12, [
  '....####....',
  '..########..',
  '.##.####.##.',
  '.#..#..#..#.',
  '#..######..#',
  '#.########.#',
  '#.########.#',
  '#..######..#',
  '.#..#..#..#.',
  '.##.####.##.',
  '..########..',
  '....####....',
]);

export const ENTITIES: EntityDef[] = [
  {
    type: 'player_spawn',
    name: 'Player Spawn',
    category: 'spawn',
    width: 10,
    height: 16,
    frames: { idle: [spawnMarker] },
    editorColor: '#00ff00',
  },
  {
    type: 'lux',
    name: 'Lux (Player)',
    category: 'spawn',
    width: 10,
    height: 16,
    frames: {
      idle: [luxDimIdle],
      run: [luxDimRun1, luxDimRun2],
      jump: [luxDimJump],
    },
    editorColor: '#ffff00',
  },
  {
    type: 'lux_bright',
    name: 'Lux (Bright)',
    category: 'spawn',
    width: 14,
    height: 20,
    frames: {
      idle: [luxBrightIdle],
      run: [luxBrightRun1, luxBrightRun2],
      jump: [luxBrightJump],
    },
    editorColor: '#ffffff',
  },
  {
    type: 'dead_pixel',
    name: 'Dead Pixel',
    category: 'enemy',
    width: 12,
    height: 12,
    frames: { idle: [deadPixelFrame1, deadPixelFrame2] },
    editorColor: '#ff0000',
    defaultProps: { patrolRange: 64, speed: 0.5 },
  },
  {
    type: 'glitch',
    name: 'Glitch',
    category: 'enemy',
    width: 10,
    height: 14,
    frames: { idle: [glitchFrame1, glitchFrame2] },
    editorColor: '#ff6600',
    defaultProps: { jumpInterval: 2000, speed: 0.8 },
  },
  {
    type: 'lumen',
    name: 'Lumen',
    category: 'item',
    width: 8,
    height: 8,
    frames: { idle: [lumenFrame1, lumenFrame2] },
    editorColor: '#ffdd00',
  },
  {
    type: 'powerup_bright',
    name: 'Brightness Up',
    category: 'powerup',
    width: 12,
    height: 12,
    frames: { idle: [powerupFrame] },
    editorColor: '#ff00ff',
    defaultProps: { powerType: 'bright' },
  },
  {
    type: 'checkpoint',
    name: 'Checkpoint',
    category: 'checkpoint',
    width: 8,
    height: 16,
    frames: { idle: [checkpointFrame] },
    editorColor: '#00ffff',
  },
  {
    type: 'mirror',
    name: 'Mirror',
    category: 'item',
    width: 16,
    height: 16,
    frames: { idle: [mirrorFrame45, mirrorFrame135] },
    editorColor: '#88cccc',
    defaultProps: { angle: 45, carried: false },
  },
  {
    type: 'beam_switch',
    name: 'Beam Switch',
    category: 'trigger',
    width: 16,
    height: 16,
    frames: { idle: [beamSwitchFrame] },
    editorColor: '#cccc00',
    defaultProps: { activated: false, doorGx: 0, doorGy: 0 },
  },
  {
    type: 'powerup_coherent',
    name: 'Coherence Up',
    category: 'powerup',
    width: 12,
    height: 12,
    frames: { idle: [powerupCoherentFrame] },
    editorColor: '#00ccff',
    defaultProps: { powerType: 'coherent' },
  },
];

/** Look up entity definition by type string. */
export function getEntity(type: string): EntityDef | undefined {
  return ENTITIES.find(e => e.type === type);
}

/** Get all entities of a given category. */
export function getEntitiesByCategory(category: EntityCategory): EntityDef[] {
  return ENTITIES.filter(e => e.category === category);
}
