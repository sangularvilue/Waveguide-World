/**
 * AABB body for physics simulation.
 */

export interface Body {
  x: number;           // top-left x
  y: number;           // top-left y
  w: number;           // width
  h: number;           // height
  vx: number;          // velocity x
  vy: number;          // velocity y
  onGround: boolean;
  onWallLeft: boolean;
  onWallRight: boolean;
  facingRight: boolean;
}

export function createBody(x: number, y: number, w: number, h: number): Body {
  return {
    x, y, w, h,
    vx: 0, vy: 0,
    onGround: false,
    onWallLeft: false,
    onWallRight: false,
    facingRight: true,
  };
}

/** Check if two AABBs overlap. */
export function aabbOverlap(a: Body, b: Body): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Check if point is inside AABB. */
export function pointInBody(px: number, py: number, b: Body): boolean {
  return px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h;
}

/** Get center of body. */
export function bodyCenter(b: Body): { cx: number; cy: number } {
  return { cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
}
