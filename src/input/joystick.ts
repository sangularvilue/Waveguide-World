/**
 * Touch analog joystick — appears under left thumb on first touch.
 * Horizontal axis controls movement speed, dead zone in center.
 */

import { JOYSTICK_DEAD_ZONE, JOYSTICK_MAX_RADIUS } from '../../shared/constants';
import { setJoystick } from './input-state';

export class Joystick {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private touchId: number | null = null;
  private centerX = 0;
  private centerY = 0;
  private knobX = 0;
  private knobY = 0;
  private active = false;
  private maxRadius = JOYSTICK_MAX_RADIUS;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'joystick-canvas';
    this.canvas.style.cssText = `
      position: absolute; top: 0; left: 0;
      width: 50%; height: 100%;
      touch-action: none;
    `;
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;

    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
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
    this.draw();
  }

  private onTouchStart = (e: TouchEvent): void => {
    e.preventDefault();
    if (this.touchId !== null) return;
    const touch = e.changedTouches[0]!;
    this.touchId = touch.identifier;
    const rect = this.canvas.getBoundingClientRect();
    this.centerX = touch.clientX - rect.left;
    this.centerY = touch.clientY - rect.top;
    this.knobX = this.centerX;
    this.knobY = this.centerY;
    this.active = true;
    this.updateInput();
    this.draw();
  };

  private onTouchMove = (e: TouchEvent): void => {
    e.preventDefault();
    if (this.touchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i]!;
      if (touch.identifier !== this.touchId) continue;
      const rect = this.canvas.getBoundingClientRect();
      let dx = touch.clientX - rect.left - this.centerX;
      let dy = touch.clientY - rect.top - this.centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > this.maxRadius) {
        dx = (dx / dist) * this.maxRadius;
        dy = (dy / dist) * this.maxRadius;
      }
      this.knobX = this.centerX + dx;
      this.knobY = this.centerY + dy;
      this.updateInput();
      this.draw();
    }
  };

  private onTouchEnd = (e: TouchEvent): void => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i]!.identifier === this.touchId) {
        this.touchId = null;
        this.active = false;
        setJoystick(0, 0);
        this.draw();
        return;
      }
    }
  };

  private updateInput(): void {
    const dx = this.knobX - this.centerX;
    const dy = this.knobY - this.centerY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const norm = dist / this.maxRadius;

    if (norm < JOYSTICK_DEAD_ZONE) {
      setJoystick(0, 0);
    } else {
      const scaledMag = (norm - JOYSTICK_DEAD_ZONE) / (1 - JOYSTICK_DEAD_ZONE);
      const x = (dx / dist) * scaledMag;
      const y = (dy / dist) * scaledMag;
      setJoystick(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
    }
  }

  private draw(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    this.ctx.clearRect(0, 0, w, h);

    if (!this.active) return;

    // Outer circle
    this.ctx.beginPath();
    this.ctx.arc(this.centerX, this.centerY, this.maxRadius, 0, Math.PI * 2);
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    this.ctx.lineWidth = 2;
    this.ctx.stroke();

    // Dead zone
    this.ctx.beginPath();
    this.ctx.arc(this.centerX, this.centerY, this.maxRadius * JOYSTICK_DEAD_ZONE, 0, Math.PI * 2);
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    this.ctx.lineWidth = 1;
    this.ctx.stroke();

    // Knob
    this.ctx.beginPath();
    this.ctx.arc(this.knobX, this.knobY, 20, 0, Math.PI * 2);
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    this.ctx.fill();
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    this.ctx.lineWidth = 2;
    this.ctx.stroke();
  }
}
