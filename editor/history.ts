/**
 * Undo/redo stack for level editor operations.
 */

export interface HistoryEntry {
  /** Snapshot of tiles array before the action. */
  tiles: number[];
  /** Snapshot of bgTiles array before the action (if exists). */
  bgTiles?: number[];
  /** Snapshot of entities JSON before the action. */
  entitiesJson: string;
  /** Snapshot of playerStart. */
  playerStart: { x: number; y: number };
}

export class History {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private maxSize = 50;

  /** Push a snapshot before making changes. */
  push(entry: HistoryEntry): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift();
    }
    // Clear redo on new action
    this.redoStack.length = 0;
  }

  /** Undo: returns the previous state, pushing current state to redo. */
  undo(current: HistoryEntry): HistoryEntry | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(current);
    return prev;
  }

  /** Redo: returns the next state, pushing current state to undo. */
  redo(current: HistoryEntry): HistoryEntry | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(current);
    return next;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }
}
