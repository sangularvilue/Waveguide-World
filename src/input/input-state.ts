/**
 * Unified input state polled each game tick.
 */

export interface InputState {
  moveX: number;           // -1 to 1 from joystick horizontal
  moveY: number;           // -1 to 1 from joystick vertical (tunnel mode only)
  jump: boolean;           // A held
  jumpPressed: boolean;    // A just pressed this frame
  jumpReleased: boolean;   // A just released this frame
  shoot: boolean;          // B held
  shootPressed: boolean;   // B just pressed
  interact: boolean;       // C held
  interactPressed: boolean;
  pause: boolean;          // from glasses tap
}

let current: InputState = createBlank();
let prevJump = false;
let prevShoot = false;
let prevInteract = false;
let pauseFlag = false;

function createBlank(): InputState {
  return {
    moveX: 0, moveY: 0,
    jump: false, jumpPressed: false, jumpReleased: false,
    shoot: false, shootPressed: false,
    interact: false, interactPressed: false,
    pause: false,
  };
}

/** Called by joystick each touchmove. */
export function setJoystick(x: number, y: number): void {
  current.moveX = x;
  current.moveY = y;
}

/** Called by action buttons on press/release. */
export function setButton(button: 'jump' | 'shoot' | 'interact', pressed: boolean): void {
  if (button === 'jump') current.jump = pressed;
  else if (button === 'shoot') current.shoot = pressed;
  else if (button === 'interact') current.interact = pressed;
}

/** Called by glasses tap handler. */
export function triggerPause(): void {
  pauseFlag = true;
}

/**
 * Snapshot the input state for this tick, computing edge-triggered flags.
 * Call once per physics tick.
 */
export function pollInput(): InputState {
  const snap: InputState = {
    moveX: current.moveX,
    moveY: current.moveY,
    jump: current.jump,
    jumpPressed: current.jump && !prevJump,
    jumpReleased: !current.jump && prevJump,
    shoot: current.shoot,
    shootPressed: current.shoot && !prevShoot,
    interact: current.interact,
    interactPressed: current.interact && !prevInteract,
    pause: pauseFlag,
  };

  prevJump = current.jump;
  prevShoot = current.shoot;
  prevInteract = current.interact;
  pauseFlag = false;

  return snap;
}

/** Reset all input (e.g. on pause). */
export function resetInput(): void {
  current = createBlank();
  prevJump = false;
  prevShoot = false;
  prevInteract = false;
  pauseFlag = false;
}
