/**
 * Shared constants for Waveguide World.
 * 400×200 display using 4 image tiles (200×100 each) in a 2×2 grid.
 */

// G2 display
export const DISPLAY_WIDTH = 576;
export const DISPLAY_HEIGHT = 288;

// Image containers (max 200×100 per Even SDK)
export const IMAGE_WIDTH = 200;
export const IMAGE_HEIGHT = 100;

// 2×2 grid layout
export const TILE_COLS = 2;
export const TILE_ROWS = 2;

// Virtual canvas (400×200)
export const BUF_W = IMAGE_WIDTH * TILE_COLS; // 400
export const BUF_H = IMAGE_HEIGHT * TILE_ROWS; // 200

// Position of the 400×200 area centered on 576×288 display
export const BOARD_DISPLAY_X = Math.floor((DISPLAY_WIDTH - BUF_W) / 2); // 88
export const BOARD_DISPLAY_Y = Math.floor((DISPLAY_HEIGHT - BUF_H) / 2); // 44

// Container IDs
export const CONTAINER_ID_TL = 1;
export const CONTAINER_ID_TR = 2;
export const CONTAINER_ID_BL = 3;
export const CONTAINER_ID_BR = 4;

export const CONTAINER_NAME_TL = 'game-tl';
export const CONTAINER_NAME_TR = 'game-tr';
export const CONTAINER_NAME_BL = 'game-bl';
export const CONTAINER_NAME_BR = 'game-br';

// Game tile size
export const GAME_TILE_SIZE = 16;

// Physics constants
export const GRAVITY = 0.25;
export const MAX_FALL_SPEED = 4;
export const WALK_SPEED = 1.2;
export const RUN_SPEED = 2.2;
export const JUMP_VELOCITY = -5.8;
export const JUMP_CUT_VELOCITY = -2.5;
export const COYOTE_TIME = 5;
export const JUMP_BUFFER = 5;
export const WALL_SLIDE_SPEED = 0.5;

// Game loop timing
export const TICK_MS = 1000 / 60;
export const SEND_INTERVAL_MS = 50; // 20fps max to glasses

// Joystick
export const JOYSTICK_DEAD_ZONE = 0.15;
export const JOYSTICK_MAX_RADIUS = 60;

// HUD
export const HUD_HEIGHT = 10;
