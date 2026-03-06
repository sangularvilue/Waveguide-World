/**
 * Map Even Hub glasses events to game input.
 */

import { triggerPause } from './input-state';

export function handleGlassesEvent(event: any): void {
  const type = event?.type ?? event?.eventType;

  switch (type) {
    case 'single_tap':
    case 'SINGLE_TAP':
      triggerPause();
      break;
    // Double tap, swipes currently unused
  }
}
