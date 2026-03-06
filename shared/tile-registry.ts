/**
 * Tile definitions for Waveguide World.
 * Each tile is 16×16 pixels, 1-bit monochrome.
 */

import { GAME_TILE_SIZE } from './constants';

export type CollisionType = 'solid' | 'platform' | 'hazard' | 'none' | 'breakable';

export interface TileDef {
  id: number;
  name: string;
  collision: CollisionType;
  pixels: Uint8Array;
  editorColor: string;
  properties?: {
    breakTime?: number;
    windX?: number;
    gravityMod?: number;
    flickerOn?: number;
    flickerOff?: number;
  };
}

const T = GAME_TILE_SIZE;

/** Create a 16×16 pixel array from a visual string template. */
function px(rows: string[]): Uint8Array {
  const arr = new Uint8Array(T * T);
  for (let y = 0; y < T && y < rows.length; y++) {
    const row = rows[y]!;
    for (let x = 0; x < T && x < row.length; x++) {
      arr[y * T + x] = row[x] === '#' ? 1 : 0;
    }
  }
  return arr;
}

/** Solid border pattern */
function solidBlock(): Uint8Array {
  return px([
    '################',
    '#..............#',
    '#.############.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.#..........#.#',
    '#.############.#',
    '#..............#',
    '################',
  ]);
}

/** Glass block — transparent center with border, light refraction lines */
function glassBlock(): Uint8Array {
  return px([
    '################',
    '#..............#',
    '#..............#',
    '#...##....##...#',
    '#....##..##....#',
    '#.....####.....#',
    '#......##......#',
    '#..............#',
    '#..............#',
    '#......##......#',
    '#.....####.....#',
    '#....##..##....#',
    '#...##....##...#',
    '#..............#',
    '#..............#',
    '################',
  ]);
}

/** Mirror block — diagonal reflection lines */
function mirrorBlock(): Uint8Array {
  return px([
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
}

/** Cracked glass — glass with crack lines */
function crackedGlass(): Uint8Array {
  return px([
    '################',
    '#..............#',
    '#....#.........#',
    '#...#..........#',
    '#..#...........#',
    '#..#...........#',
    '#...#..#.......#',
    '#....##........#',
    '#.....#........#',
    '#....#.#.......#',
    '#...#...#......#',
    '#..#.....#.....#',
    '#..............#',
    '#..............#',
    '#..............#',
    '################',
  ]);
}

/** One-way platform — thin top surface */
function oneWayPlatform(): Uint8Array {
  return px([
    '################',
    '################',
    '................',
    '..#..#..#..#..#.',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
}

/** Lens block — ? block equivalent, circle pattern */
function lensBlock(): Uint8Array {
  return px([
    '################',
    '#..............#',
    '#....######....#',
    '#...#......#...#',
    '#..#........#..#',
    '#..#...##...#..#',
    '#..#..#..#..#..#',
    '#..#.....#..#..#',
    '#..#....#...#..#',
    '#..#...#....#..#',
    '#..#........#..#',
    '#...#..##..#...#',
    '#....######....#',
    '#..............#',
    '#..............#',
    '################',
  ]);
}

/** Fiber segment — horizontal lines */
function fiberSegment(): Uint8Array {
  return px([
    '................',
    '################',
    '................',
    '################',
    '................',
    '################',
    '................',
    '################',
    '................',
    '################',
    '................',
    '################',
    '................',
    '################',
    '................',
    '################',
  ]);
}

/** Sliding prism track — dotted track */
function prismTrack(): Uint8Array {
  return px([
    '................',
    '................',
    '..############..',
    '..#..........#..',
    '..#..........#..',
    '..############..',
    '................',
    '.#.#.#.#.#.#.#.#',
    '.#.#.#.#.#.#.#.#',
    '................',
    '..############..',
    '..#..........#..',
    '..#..........#..',
    '..############..',
    '................',
    '................',
  ]);
}

/** Smudge zone — fuzzy dots */
function smudgeZone(): Uint8Array {
  return px([
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
    '.#..#..#..#..#..',
    '..#..#..#..#..#.',
  ]);
}

/** Burn zone — flame pattern */
function burnZone(): Uint8Array {
  return px([
    '..#...#...#...#.',
    '.#.#.#.#.#.#.#.#',
    '#.#.#.#.#.#.#.#.',
    '.#.#.#.#.#.#.#.#',
    '#.#.#.#.#.#.#.#.',
    '.#.#.#.#.#.#.#.#',
    '#.#.#.#.#.#.#.#.',
    '################',
    '################',
    '#.#.#.#.#.#.#.#.',
    '.#.#.#.#.#.#.#.#',
    '#.#.#.#.#.#.#.#.',
    '.#.#.#.#.#.#.#.#',
    '#.#.#.#.#.#.#.#.',
    '.#.#.#.#.#.#.#.#',
    '..#...#...#...#.',
  ]);
}

/** Refraction zone — wavy lines */
function refractionZone(): Uint8Array {
  return px([
    '................',
    '..##....##....##',
    '.#..#..#..#..#..',
    '#....##....##...',
    '................',
    '..##....##....##',
    '.#..#..#..#..#..',
    '#....##....##...',
    '................',
    '..##....##....##',
    '.#..#..#..#..#..',
    '#....##....##...',
    '................',
    '..##....##....##',
    '.#..#..#..#..#..',
    '#....##....##...',
  ]);
}

/** Scattering wind — horizontal arrows */
function scatteringWind(): Uint8Array {
  return px([
    '................',
    '....#...........',
    '.....#..........',
    '######..........',
    '.....#..........',
    '....#...........',
    '................',
    '..........#.....',
    '...........#....',
    '....########....',
    '...........#....',
    '..........#.....',
    '................',
    '....#...........',
    '.....#..........',
    '######..........',
  ]);
}

/** Absorption pit edge — spikes pointing up */
function absorptionPitEdge(): Uint8Array {
  return px([
    '................',
    '.......##.......',
    '......####......',
    '.....######.....',
    '....########....',
    '...##########...',
    '..############..',
    '.##############.',
    '################',
    '################',
    '################',
    '################',
    '################',
    '################',
    '################',
    '################',
  ]);
}

/** Light switch (off) — target circle with cross */
function lightSwitchOff(): Uint8Array {
  return px([
    '................',
    '....########....',
    '...#........#...',
    '..#..........#..',
    '..#....##....#..',
    '.#....####....#.',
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
}

/** Light switch (on) — filled glowing circle */
function lightSwitchOn(): Uint8Array {
  return px([
    '..#..######..#..',
    '.#..########..#.',
    '...##########...',
    '..############..',
    '.##############.',
    '#..############.',
    '#.##############',
    '#.##############',
    '#.##############',
    '#.##############',
    '.##############.',
    '.##############.',
    '..############..',
    '...##########...',
    '.#..########..#.',
    '..#..######..#..',
  ]);
}

/** Light door (closed) — barred gate pattern */
function lightDoorClosed(): Uint8Array {
  return px([
    '################',
    '#.##.##.##.##.##',
    '#.##.##.##.##.##',
    '################',
    '#.##.##.##.##.##',
    '#.##.##.##.##.##',
    '################',
    '#.##.##.##.##.##',
    '#.##.##.##.##.##',
    '################',
    '#.##.##.##.##.##',
    '#.##.##.##.##.##',
    '################',
    '#.##.##.##.##.##',
    '#.##.##.##.##.##',
    '################',
  ]);
}

/** Light door (open) — faded/dithered gate */
function lightDoorOpen(): Uint8Array {
  return px([
    '#...#...#...#...',
    '................',
    '................',
    '...#...#...#...#',
    '................',
    '................',
    '#...#...#...#...',
    '................',
    '................',
    '...#...#...#...#',
    '................',
    '................',
    '#...#...#...#...',
    '................',
    '................',
    '...#...#...#...#',
  ]);
}

/** Air — empty tile */
function airTile(): Uint8Array {
  return new Uint8Array(T * T);
}

export const TILES: TileDef[] = [
  { id: 0, name: 'Air', collision: 'none', pixels: airTile(), editorColor: '#1a1a2e' },
  { id: 1, name: 'Glass Block', collision: 'solid', pixels: glassBlock(), editorColor: '#4a90d9' },
  { id: 2, name: 'Mirror Block', collision: 'solid', pixels: mirrorBlock(), editorColor: '#7ecece' },
  { id: 3, name: 'Cracked Glass', collision: 'breakable', pixels: crackedGlass(), editorColor: '#a0c4ff', properties: { breakTime: 500 } },
  { id: 4, name: 'One-Way Platform', collision: 'platform', pixels: oneWayPlatform(), editorColor: '#90ee90' },
  { id: 5, name: 'Lens Block', collision: 'solid', pixels: lensBlock(), editorColor: '#ffd700' },
  { id: 6, name: 'Fiber Segment', collision: 'solid', pixels: fiberSegment(), editorColor: '#ff8c00' },
  { id: 7, name: 'Prism Track', collision: 'none', pixels: prismTrack(), editorColor: '#da70d6' },
  { id: 8, name: 'Smudge Zone', collision: 'hazard', pixels: smudgeZone(), editorColor: '#808080', properties: { gravityMod: 0.5 } },
  { id: 9, name: 'Burn Zone', collision: 'hazard', pixels: burnZone(), editorColor: '#ff4444', properties: { flickerOn: 300, flickerOff: 200 } },
  { id: 10, name: 'Refraction Zone', collision: 'none', pixels: refractionZone(), editorColor: '#9370db', properties: { gravityMod: 0.3 } },
  { id: 11, name: 'Scattering Wind', collision: 'none', pixels: scatteringWind(), editorColor: '#87ceeb', properties: { windX: 1.5 } },
  { id: 12, name: 'Absorption Pit', collision: 'hazard', pixels: absorptionPitEdge(), editorColor: '#2d1b2e' },
  { id: 13, name: 'Solid Block', collision: 'solid', pixels: solidBlock(), editorColor: '#666666' },
  { id: 14, name: 'Light Switch (off)', collision: 'none', pixels: lightSwitchOff(), editorColor: '#cccc00' },
  { id: 15, name: 'Light Switch (on)', collision: 'none', pixels: lightSwitchOn(), editorColor: '#ffff66' },
  { id: 16, name: 'Light Door (closed)', collision: 'solid', pixels: lightDoorClosed(), editorColor: '#996633' },
  { id: 17, name: 'Light Door (open)', collision: 'none', pixels: lightDoorOpen(), editorColor: '#cc9966' },
];

/** Look up tile by ID. Returns air tile if not found. */
export function getTile(id: number): TileDef {
  return TILES[id] ?? TILES[0]!;
}

/** Get total number of tile types. */
export function tileCount(): number {
  return TILES.length;
}
