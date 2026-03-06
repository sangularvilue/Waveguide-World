/**
 * Visual effects — flash, fade, death animation, particles.
 */

import { BUF_W, BUF_H } from '../../shared/constants';
import { setPixel } from '../../shared/draw';

export interface Effect {
  type: 'flash' | 'fade' | 'particles';
  timer: number;
  duration: number;
  data?: any;
}

const activeEffects: Effect[] = [];

export function addFlash(duration: number = 6): void {
  activeEffects.push({ type: 'flash', timer: 0, duration });
}

export function addFade(duration: number = 30): void {
  activeEffects.push({ type: 'fade', timer: 0, duration });
}

export function addParticles(x: number, y: number, count: number = 8): void {
  const particles: { x: number; y: number; vx: number; vy: number }[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    particles.push({
      x, y,
      vx: Math.cos(angle) * (1 + Math.random() * 2),
      vy: Math.sin(angle) * (1 + Math.random() * 2),
    });
  }
  activeEffects.push({ type: 'particles', timer: 0, duration: 20, data: particles });
}

/** Tick all active effects. */
export function tickEffects(): void {
  for (let i = activeEffects.length - 1; i >= 0; i--) {
    activeEffects[i]!.timer++;
    if (activeEffects[i]!.timer >= activeEffects[i]!.duration) {
      activeEffects.splice(i, 1);
    } else if (activeEffects[i]!.type === 'particles') {
      for (const p of activeEffects[i]!.data) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1; // gravity on particles
      }
    }
  }
}

/** Apply effects to the pixel buffer. */
export function drawEffects(buf: Uint8Array, camX: number, camY: number): void {
  for (const effect of activeEffects) {
    switch (effect.type) {
      case 'flash': {
        // Invert all pixels for flash effect
        const progress = effect.timer / effect.duration;
        if (progress < 0.5) {
          for (let i = 0; i < buf.length; i++) {
            buf[i] = buf[i] ? 0 : 1;
          }
        }
        break;
      }
      case 'fade': {
        // Gradually clear pixels from edges inward
        const progress = effect.timer / effect.duration;
        const border = Math.floor(progress * Math.min(BUF_W, BUF_H) / 2);
        for (let y = 0; y < BUF_H; y++) {
          for (let x = 0; x < BUF_W; x++) {
            if (x < border || x >= BUF_W - border || y < border || y >= BUF_H - border) {
              buf[y * BUF_W + x] = 0;
            }
          }
        }
        break;
      }
      case 'particles': {
        for (const p of effect.data) {
          const sx = Math.round(p.x - camX);
          const sy = Math.round(p.y - camY);
          setPixel(buf, BUF_W, sx, sy, 1);
          setPixel(buf, BUF_W, sx + 1, sy, 1);
          setPixel(buf, BUF_W, sx, sy + 1, 1);
          setPixel(buf, BUF_W, sx + 1, sy + 1, 1);
        }
        break;
      }
    }
  }
}

export function hasActiveEffects(): boolean {
  return activeEffects.length > 0;
}

export function clearEffects(): void {
  activeEffects.length = 0;
}
