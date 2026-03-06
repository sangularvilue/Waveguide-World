/**
 * Level selector state — menu for choosing which level to play.
 */

export interface LevelEntry {
  id: string;
  label: string;
  sublabel: string;
  mode: 'platformer' | 'runner';
}

export interface LevelSelectState {
  entries: LevelEntry[];
  selectedIndex: number;
}

export const LEVEL_MANIFEST: LevelEntry[] = [
  { id: 'w1-1', label: 'W1-1', sublabel: 'WAVEGUIDE PLAINS', mode: 'platformer' },
  { id: 'w1-2', label: 'W1-2', sublabel: 'FIBER RUN', mode: 'runner' },
];

export function createLevelSelectState(): LevelSelectState {
  return {
    entries: LEVEL_MANIFEST,
    selectedIndex: 0,
  };
}
