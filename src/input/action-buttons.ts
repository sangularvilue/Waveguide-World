/**
 * Touch action buttons — three triangular wedges emanating from the bottom-right corner.
 * Each wedge is 30 degrees wide, extending ~1 inch out from the corner.
 *
 * Layout (from bottom edge going up):
 *   Jump  (A): 0–30° above the bottom edge (most accessible)
 *   Shoot (B): 30–60°
 *   Interact (C): 60–90° (along the right edge going up)
 *
 * Angles measured counter-clockwise from the negative-X axis (pointing left from corner).
 * In canvas coordinates (Y down), "bottom edge" = angle π, "right edge going up" = π/2 * 3.
 * We measure from the bottom-left direction (π) sweeping toward top (3π/2).
 */

import { setButton } from './input-state';

interface WedgeDef {
  id: 'jump' | 'shoot' | 'interact';
  label: string;
  /** Start angle in radians (measured CCW from positive-X, but we'll compute from corner). */
  startDeg: number;
  endDeg: number;
  color: string;
  activeColor: string;
}

// Wedge reach distance from corner (roughly 1 inch at ~96 DPI = 96px, but generous for varied screens)
const WEDGE_REACH = 140;
const WEDGE_GAP = 3; // px gap between wedges for visual separation

// Degrees measured as angle from the bottom edge (going left from corner),
// sweeping upward toward the right edge (going up from corner).
// 0° = pointing left along bottom, 90° = pointing up along right edge.
const WEDGES: WedgeDef[] = [
  {
    id: 'jump', label: 'A',
    startDeg: 0, endDeg: 30,
    color: 'rgba(100, 200, 255, 0.25)',
    activeColor: 'rgba(100, 200, 255, 0.55)',
  },
  {
    id: 'shoot', label: 'B',
    startDeg: 30, endDeg: 60,
    color: 'rgba(255, 200, 100, 0.25)',
    activeColor: 'rgba(255, 200, 100, 0.55)',
  },
  {
    id: 'interact', label: 'C',
    startDeg: 60, endDeg: 90,
    color: 'rgba(100, 255, 150, 0.25)',
    activeColor: 'rgba(100, 255, 150, 0.55)',
  },
];

/**
 * Convert a "wedge degree" (0 = left along bottom, 90 = up along right edge)
 * to a canvas radian angle measured from the corner at bottom-right.
 *
 * The corner is at (originX, originY). In canvas coords:
 *   - left along bottom = angle π (180°)
 *   - up along right edge = angle 3π/2 (270°)
 * So wedge 0° maps to canvas π, wedge 90° maps to canvas 3π/2.
 */
function wedgeDegToRad(deg: number): number {
  return Math.PI + (deg / 90) * (Math.PI / 2);
}

export class ActionButtons {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private activeTouches = new Map<number, 'jump' | 'shoot' | 'interact'>();
  private pressedButtons = new Set<'jump' | 'shoot' | 'interact'>();
  private originX = 0;
  private originY = 0;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'action-buttons-canvas';
    this.canvas.style.cssText = `
      position: absolute; top: 0; right: 0;
      width: 50%; height: 100%;
      touch-action: none;
    `;
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;

    this.canvas.addEventListener('touchstart', this.onTouch, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouch, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd, { passive: false });
    this.canvas.addEventListener('touchcancel', this.onTouchEnd, { passive: false });

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * devicePixelRatio;
    this.canvas.height = rect.height * devicePixelRatio;
    this.ctx.scale(devicePixelRatio, devicePixelRatio);
    this.originX = rect.width;
    this.originY = rect.height;
    this.draw();
  }

  private hitTest(x: number, y: number): 'jump' | 'shoot' | 'interact' | null {
    const dx = x - this.originX;
    const dy = y - this.originY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Must be within reach and not right at the corner (small dead zone)
    if (dist > WEDGE_REACH || dist < 10) return null;

    // Compute angle from origin in canvas coords, then convert to wedge degrees
    const canvasAngle = Math.atan2(dy, dx); // -π to π
    // Normalize to 0–2π
    const normalized = canvasAngle < 0 ? canvasAngle + 2 * Math.PI : canvasAngle;

    // Convert canvas angle to wedge degrees:
    // Canvas π (180°) = wedge 0°, canvas 3π/2 (270°) = wedge 90°
    // wedgeDeg = (normalized - π) / (π/2) * 90
    if (normalized < Math.PI || normalized > Math.PI * 1.5) return null; // outside the quadrant

    const wedgeDeg = ((normalized - Math.PI) / (Math.PI / 2)) * 90;

    for (const w of WEDGES) {
      if (wedgeDeg >= w.startDeg && wedgeDeg < w.endDeg) {
        return w.id;
      }
    }
    return null;
  }

  private onTouch = (e: TouchEvent): void => {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i]!;
      const x = touch.clientX - rect.left;
      const y = touch.clientY - rect.top;
      const btn = this.hitTest(x, y);

      if (btn) {
        const prev = this.activeTouches.get(touch.identifier);
        if (prev && prev !== btn) {
          this.activeTouches.delete(touch.identifier);
          this.refreshPressed();
        }
        this.activeTouches.set(touch.identifier, btn);
        this.refreshPressed();
      } else {
        if (this.activeTouches.has(touch.identifier)) {
          this.activeTouches.delete(touch.identifier);
          this.refreshPressed();
        }
      }
    }

    this.draw();
  };

  private onTouchEnd = (e: TouchEvent): void => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      this.activeTouches.delete(e.changedTouches[i]!.identifier);
    }
    this.refreshPressed();
    this.draw();
  };

  private refreshPressed(): void {
    const newPressed = new Set(this.activeTouches.values());
    for (const btn of ['jump', 'shoot', 'interact'] as const) {
      const isNow = newPressed.has(btn);
      if (isNow !== this.pressedButtons.has(btn)) {
        setButton(btn, isNow);
      }
    }
    this.pressedButtons = newPressed;
  }

  private draw(): void {
    const w = this.canvas.width / devicePixelRatio;
    const h = this.canvas.height / devicePixelRatio;
    this.ctx.clearRect(0, 0, w, h);

    for (const wedge of WEDGES) {
      const isPressed = this.pressedButtons.has(wedge.id);
      const startRad = wedgeDegToRad(wedge.startDeg) + (WEDGE_GAP / WEDGE_REACH);
      const endRad = wedgeDegToRad(wedge.endDeg) - (WEDGE_GAP / WEDGE_REACH);

      // Draw triangle: corner → arc edge point 1 → arc → arc edge point 2 → back to corner
      this.ctx.beginPath();
      this.ctx.moveTo(this.originX, this.originY);
      this.ctx.lineTo(
        this.originX + Math.cos(startRad) * WEDGE_REACH,
        this.originY + Math.sin(startRad) * WEDGE_REACH,
      );
      this.ctx.arc(this.originX, this.originY, WEDGE_REACH, startRad, endRad);
      this.ctx.lineTo(this.originX, this.originY);
      this.ctx.closePath();

      this.ctx.fillStyle = isPressed ? wedge.activeColor : wedge.color;
      this.ctx.fill();

      this.ctx.strokeStyle = isPressed
        ? 'rgba(255, 255, 255, 0.6)'
        : 'rgba(255, 255, 255, 0.15)';
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();

      // Label at centroid of the wedge (2/3 of the way out, centered in the angle range)
      const midRad = wedgeDegToRad((wedge.startDeg + wedge.endDeg) / 2);
      const labelDist = WEDGE_REACH * 0.55;
      const lx = this.originX + Math.cos(midRad) * labelDist;
      const ly = this.originY + Math.sin(midRad) * labelDist;
      this.ctx.fillStyle = isPressed ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)';
      this.ctx.font = 'bold 16px monospace';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(wedge.label, lx, ly);
    }
  }
}
