import { Action, Input } from './Input';

export class TouchControls {
  private ui: HTMLElement | null;
  private toggleBtn: HTMLElement | null;
  private dpad: HTMLElement | null;
  private enabled = false;
  private runLocked = false;
  private dpadTouchId: number | null = null;

  constructor(private input: Input, canvas: HTMLCanvasElement) {
    this.ui = document.getElementById('touch-ui');
    this.toggleBtn = document.getElementById('touch-toggle');
    this.dpad = document.getElementById('t-dpad');
    if (!this.ui) return;

    const isMobileEdition =
      document.body.dataset.mobile === '1' ||
      window.location.pathname.includes('/mobile') ||
      new URLSearchParams(window.location.search).get('mobile') === '1';

    // Default OFF on Desktop/Browser edition, default ON on /mobile/ edition
    this.setEnabled(isMobileEdition);

    if (this.toggleBtn) {
      const onToggle = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        this.setEnabled(!this.enabled);
      };
      this.toggleBtn.addEventListener('click', onToggle);
      this.toggleBtn.addEventListener('touchstart', onToggle, { passive: false });
    }

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyT') {
        this.setEnabled(!this.enabled);
      }
    });

    // Tapping the game canvas when touch controls are enabled confirms/starts cleanly
    canvas.addEventListener(
      'touchstart',
      (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        this.input.tapAction('door');
      },
      { passive: false }
    );

    this.bindDpad();
    this.bindHoldButton('t-jump', 'jump');
    this.bindHoldButton('t-whip', 'whip');
    this.bindHoldButton('t-bomb', 'bomb');
    this.bindHoldButton('t-rope', 'rope');
    this.bindHoldButton('t-door', 'door');
    this.bindTapButton('t-pause', 'pause');
    this.bindTapButton('t-restart', 'restart');

    // Toggleable Sprint Lock (huge comfort win for phone play!)
    const runBtn = document.getElementById('t-run');
    if (runBtn) {
      const toggleRun = (e: Event) => {
        e.preventDefault();
        this.runLocked = !this.runLocked;
        this.input.setTouchAction('run', this.runLocked);
        runBtn.classList.toggle('active', this.runLocked);
      };
      runBtn.addEventListener('touchstart', toggleRun, { passive: false });
      runBtn.addEventListener('mousedown', toggleRun);
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.ui?.classList.toggle('visible', on);
    document.body.dataset.touchOn = on ? '1' : '0';
    if (this.toggleBtn) {
      this.toggleBtn.textContent = on ? 'TOUCH: ON' : 'TOUCH: OFF';
      this.toggleBtn.classList.toggle('active', on);
    }
    if (!on) {
      // Clear any held touch actions when disabling
      for (const act of ['left', 'right', 'up', 'down', 'jump', 'whip', 'bomb', 'rope', 'door', 'run'] as Action[]) {
        this.input.setTouchAction(act, false);
      }
      this.runLocked = false;
      document.getElementById('t-run')?.classList.remove('active');
    }
    window.dispatchEvent(new Event('resize'));
  }

  show(): void {
    this.setEnabled(true);
  }

  private bindDpad(): void {
    const el = this.dpad;
    if (!el) return;

    const dUp = document.getElementById('d-up');
    const dDown = document.getElementById('d-down');
    const dLeft = document.getElementById('d-left');
    const dRight = document.getElementById('d-right');

    const applyVector = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dead = 14;

      const left = dx < -dead;
      const right = dx > dead;
      const up = dy < -dead;
      const down = dy > dead;

      this.input.setTouchAction('left', left);
      this.input.setTouchAction('right', right);
      this.input.setTouchAction('up', up);
      this.input.setTouchAction('down', down);

      dLeft?.classList.toggle('active', left);
      dRight?.classList.toggle('active', right);
      dUp?.classList.toggle('active', up);
      dDown?.classList.toggle('active', down);
    };

    const clearDpad = () => {
      this.dpadTouchId = null;
      this.input.setTouchAction('left', false);
      this.input.setTouchAction('right', false);
      this.input.setTouchAction('up', false);
      this.input.setTouchAction('down', false);
      dLeft?.classList.remove('active');
      dRight?.classList.remove('active');
      dUp?.classList.remove('active');
      dDown?.classList.remove('active');
    };

    el.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        if (this.dpadTouchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          this.dpadTouchId = t.identifier;
          applyVector(t.clientX, t.clientY);
        }
      },
      { passive: false }
    );

    el.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.dpadTouchId) {
            applyVector(t.clientX, t.clientY);
            break;
          }
        }
      },
      { passive: false }
    );

    const onEnd = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.dpadTouchId) {
          clearDpad();
          break;
        }
      }
    };
    el.addEventListener('touchend', onEnd, { passive: false });
    el.addEventListener('touchcancel', onEnd, { passive: false });
  }

  private bindHoldButton(id: string, action: Action): void {
    const btn = document.getElementById(id);
    if (!btn) return;
    const press = (e: Event) => {
      e.preventDefault();
      btn.classList.add('active');
      this.input.setTouchAction(action, true);
    };
    const release = (e: Event) => {
      e.preventDefault();
      btn.classList.remove('active');
      this.input.setTouchAction(action, false);
    };
    btn.addEventListener('touchstart', press, { passive: false });
    btn.addEventListener('touchend', release, { passive: false });
    btn.addEventListener('touchcancel', release, { passive: false });
  }

  private bindTapButton(id: string, action: Action): void {
    const btn = document.getElementById(id);
    if (!btn) return;
    const tap = (e: Event) => {
      e.preventDefault();
      btn.classList.add('active');
      this.input.tapAction(action);
      setTimeout(() => btn.classList.remove('active'), 120);
    };
    btn.addEventListener('touchstart', tap, { passive: false });
  }
}
