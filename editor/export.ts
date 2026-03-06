/**
 * Level import/export for the editor.
 */

import type { LevelData } from '../shared/level-format';
import { serializeLevel, deserializeLevel } from '../shared/level-format';

/** Download level as JSON file. */
export function downloadLevel(level: LevelData): void {
  const json = serializeLevel(level);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${level.name.toLowerCase().replace(/\s+/g, '-')}-w${level.world}-${level.level}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Copy level JSON to clipboard. */
export async function copyLevelToClipboard(level: LevelData): Promise<void> {
  const json = serializeLevel(level);
  await navigator.clipboard.writeText(json);
}

/** Import level from a File object. */
export function importLevelFromFile(file: File): Promise<LevelData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const level = deserializeLevel(reader.result as string);
        resolve(level);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

/** Import level from clipboard text. */
export async function importLevelFromClipboard(): Promise<LevelData> {
  const text = await navigator.clipboard.readText();
  return deserializeLevel(text);
}

/** Open a file picker and import the selected level. */
export function openLevelFilePicker(): Promise<LevelData> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        reject(new Error('No file selected'));
        return;
      }
      try {
        const level = await importLevelFromFile(file);
        resolve(level);
      } catch (err) {
        reject(err);
      }
    };
    input.click();
  });
}

/** Save level to localStorage for test-play. */
export function saveLevelForTestPlay(level: LevelData): void {
  localStorage.setItem('waveguide-world-test-level', serializeLevel(level));
}
