export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'whip'
  | 'bomb'
  | 'rope'
  | 'run'
  | 'door'
  | 'pause'
  | 'restart';

const KEY_MAP: Record<string, Action> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyZ: 'jump',
  Space: 'jump',
  KeyK: 'jump',
  KeyX: 'whip',
  KeyJ: 'whip',
  KeyC: 'bomb',
  KeyL: 'bomb',
  KeyV: 'rope',
  KeyI: 'rope',
  KeyU: 'rope',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  KeyE: 'door',
  Enter: 'door',
  Escape: 'pause',
  KeyP: 'pause',
  KeyR: 'restart',
};

const ALL_ACTIONS: Action[] = [
  'left',
  'right',
  'up',
  'down',
  'jump',
  'whip',
  'bomb',
  'rope',
  'run',
  'door',
  'pause',
  'restart',
];

export class Input {
  private keyDown = new Set<string>();
  private keyTapQueue = new Set<string>();
  private touchDown = new Set<Action>();
  private touchTapQueue = new Set<Action>();
  private curr = new Map<Action, boolean>();
  private prev = new Map<Action, boolean>();
  private buffers = new Map<Action, number>();
  public gamepadConnected = false;

  setTouchAction(action: Action, active: boolean): void {
    if (active) {
      if (!this.touchDown.has(action)) {
        this.touchTapQueue.add(action);
      }
      this.touchDown.add(action);
    } else {
      this.touchDown.delete(action);
    }
  }

  tapAction(action: Action): void {
    this.touchTapQueue.add(action);
  }

  constructor() {
    for (const a of ALL_ACTIONS) {
      this.curr.set(a, false);
      this.prev.set(a, false);
      this.buffers.set(a, 0);
    }

    window.addEventListener('keydown', (e) => {
      if (KEY_MAP[e.code]) {
        e.preventDefault();
      }
      if (!this.keyDown.has(e.code)) {
        this.keyTapQueue.add(e.code);
      }
      this.keyDown.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keyDown.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keyDown.clear();
    });

    window.addEventListener('gamepadconnected', () => {
      this.gamepadConnected = true;
    });
    window.addEventListener('gamepaddisconnected', () => {
      this.gamepadConnected = false;
    });
  }

  update(): void {
    for (const a of ALL_ACTIONS) {
      this.prev.set(a, this.curr.get(a) ?? false);
      this.curr.set(a, false);
    }

    // Keyboard
    for (const code of this.keyDown) {
      const act = KEY_MAP[code];
      if (act) this.curr.set(act, true);
    }
    for (const code of this.keyTapQueue) {
      const act = KEY_MAP[code];
      if (act) this.curr.set(act, true);
    }
    this.keyTapQueue.clear();

    // Virtual Touch Gamepad
    for (const act of this.touchDown) {
      this.curr.set(act, true);
    }
    for (const act of this.touchTapQueue) {
      this.curr.set(act, true);
    }
    this.touchTapQueue.clear();

    // Gamepad (Standard mapping — Steam Deck / Xbox / PlayStation)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      this.gamepadConnected = true;
      const axX = gp.axes[0] ?? 0;
      const axY = gp.axes[1] ?? 0;
      const dead = 0.32;

      if (axX < -dead || gp.buttons[14]?.pressed) this.curr.set('left', true);
      if (axX > dead || gp.buttons[15]?.pressed) this.curr.set('right', true);
      if (axY < -dead || gp.buttons[12]?.pressed) this.curr.set('up', true);
      if (axY > dead || gp.buttons[13]?.pressed) this.curr.set('down', true);

      if (gp.buttons[0]?.pressed) this.curr.set('jump', true); // A / Cross
      if (gp.buttons[2]?.pressed) this.curr.set('whip', true); // X / Square
      if (gp.buttons[1]?.pressed || gp.buttons[5]?.pressed) this.curr.set('bomb', true); // B / RB
      if (gp.buttons[3]?.pressed || gp.buttons[4]?.pressed) this.curr.set('rope', true); // Y / LB
      if (gp.buttons[6]?.pressed || gp.buttons[7]?.pressed) this.curr.set('run', true); // LT / RT
      if (gp.buttons[8]?.pressed) this.curr.set('door', true); // Select/Back
      if (gp.buttons[9]?.pressed) this.curr.set('pause', true); // Start
      break;
    }

    // Update buffers
    for (const a of ALL_ACTIONS) {
      const b = this.buffers.get(a) ?? 0;
      if (this.justPressed(a)) {
        this.buffers.set(a, 6);
      } else if (b > 0) {
        this.buffers.set(a, b - 1);
      }
    }
  }

  down(action: Action): boolean {
    return this.curr.get(action) ?? false;
  }

  justPressed(action: Action): boolean {
    return (this.curr.get(action) ?? false) && !(this.prev.get(action) ?? false);
  }

  justReleased(action: Action): boolean {
    return !(this.curr.get(action) ?? false) && (this.prev.get(action) ?? false);
  }

  buffered(action: Action): boolean {
    return (this.buffers.get(action) ?? 0) > 0;
  }

  consumeBuffer(action: Action): void {
    this.buffers.set(action, 0);
  }

  anyConfirm(): boolean {
    return this.justPressed('jump') || this.justPressed('whip') || this.justPressed('door');
  }
}
