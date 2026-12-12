// Unified Input Manager: Gamepad (Mac & iPad) + Keyboard/Mouse + Touch Virtual Stick
export class InputManager {
  constructor() {
    this.keys = new Set();
    this.mouseAttack = false;
    this.mouseDash = false;

    this.touchVec = { x: 0, y: 0 };
    this.touchButtons = {
      attack: false,
      dash: false,
      magic: false,
      nova: false,
    };

    this.prevState = {
      attack: false,
      dash: false,
      magic: false,
      nova: false,
      pause: false,
    };

    this.gamepadConnected = false;
    this.gamepadName = '';
    this.touchForced = null; // null = auto, true/false = manual override

    this._initKeyboardMouse();
    this._initGamepadEvents();
    this._initTouchControls();
    this._updateTouchVisibility();
  }

  _initKeyboardMouse() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseAttack = false;
      this.mouseDash = false;
    });

    const canvas = document.getElementById('game-canvas');
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouseAttack = true;
      if (e.button === 2) this.mouseDash = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseAttack = false;
      if (e.button === 2) this.mouseDash = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _initGamepadEvents() {
    const badge = document.getElementById('gamepad-badge');
    const label = document.getElementById('gamepad-label');

    const refresh = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let active = null;
      for (const p of pads) {
        if (p && p.connected) {
          active = p;
          break;
        }
      }
      this.gamepadConnected = !!active;
      if (active) {
        const shortName = active.id.split('(')[0].trim().slice(0, 18) || 'Controller';
        this.gamepadName = shortName;
        badge.classList.add('connected');
        label.textContent = shortName;
      } else {
        badge.classList.remove('connected');
        label.textContent = 'No Controller';
      }
      this._updateTouchVisibility();
    };

    window.addEventListener('gamepadconnected', refresh);
    window.addEventListener('gamepaddisconnected', refresh);
    // Initial check in case already paired
    setTimeout(refresh, 200);
  }

  _initTouchControls() {
    const joyZone = document.getElementById('joystick-zone');
    const joyKnob = document.getElementById('joystick-knob');
    let joyPointerId = null;
    const maxRadius = 46;

    const updateStick = (clientX, clientY) => {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.touchVec.x = dx / maxRadius;
      this.touchVec.y = dy / maxRadius;
    };

    const resetStick = () => {
      joyPointerId = null;
      joyKnob.style.transform = 'translate(0px, 0px)';
      this.touchVec.x = 0;
      this.touchVec.y = 0;
    };

    joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      joyPointerId = e.pointerId;
      joyZone.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId === joyPointerId) {
        e.preventDefault();
        updateStick(e.clientX, e.clientY);
      }
    });
    joyZone.addEventListener('pointerup', (e) => {
      if (e.pointerId === joyPointerId) resetStick();
    });
    joyZone.addEventListener('pointercancel', (e) => {
      if (e.pointerId === joyPointerId) resetStick();
    });

    const bindBtn = (id, key) => {
      const el = document.getElementById(id);
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        this.touchButtons[key] = true;
        el.classList.add('pressed');
      });
      const release = () => {
        this.touchButtons[key] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
    };

    bindBtn('btn-attack', 'attack');
    bindBtn('btn-dash', 'dash');
    bindBtn('btn-magic', 'magic');
    bindBtn('btn-nova', 'nova');

    document.getElementById('btn-touch-toggle').addEventListener('click', () => {
      const el = document.getElementById('touch-controls');
      const currentlyVisible = el.classList.contains('visible');
      this.touchForced = !currentlyVisible;
      this._updateTouchVisibility();
    });
  }

  _updateTouchVisibility() {
    const el = document.getElementById('touch-controls');
    const toggleBtn = document.getElementById('btn-touch-toggle');
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const show = this.touchForced !== null ? this.touchForced : (isTouchDevice && !this.gamepadConnected);
    el.classList.toggle('visible', show);
    toggleBtn.classList.toggle('active', show);
  }

  poll() {
    let moveX = 0;
    let moveY = 0;

    // Keyboard
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    let attackHeld = this.keys.has('Space') || this.keys.has('KeyJ') || this.mouseAttack || this.touchButtons.attack;
    let dashHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyK') || this.mouseDash || this.touchButtons.dash;
    let magicHeld = this.keys.has('KeyE') || this.keys.has('KeyL') || this.touchButtons.magic;
    let novaHeld = this.keys.has('KeyQ') || this.keys.has('KeyR') || this.touchButtons.nova;
    let pauseHeld = this.keys.has('Escape') || this.keys.has('KeyP');

    // Touch Stick
    if (Math.hypot(this.touchVec.x, this.touchVec.y) > 0.12) {
      moveX += this.touchVec.x;
      moveY += this.touchVec.y;
    }

    // Gamepad API
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      if (!this.gamepadConnected) {
        this.gamepadConnected = true;
        const badge = document.getElementById('gamepad-badge');
        const label = document.getElementById('gamepad-label');
        badge.classList.add('connected');
        label.textContent = pad.id.split('(')[0].trim().slice(0, 18) || 'Controller';
        this._updateTouchVisibility();
      }

      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (Math.hypot(ax, ay) > 0.18) {
        moveX += ax;
        moveY += ay;
      }

      // D-Pad (standard mapping 12:up, 13:down, 14:left, 15:right)
      if (pad.buttons[14]?.pressed) moveX -= 1;
      if (pad.buttons[15]?.pressed) moveX += 1;
      if (pad.buttons[12]?.pressed) moveY -= 1;
      if (pad.buttons[13]?.pressed) moveY += 1;

      if (pad.buttons[0]?.pressed) attackHeld = true; // A / Cross
      if (pad.buttons[1]?.pressed) dashHeld = true;   // B / Circle
      if (pad.buttons[2]?.pressed) magicHeld = true;  // X / Square
      if (pad.buttons[3]?.pressed) novaHeld = true;   // Y / Triangle
      if (pad.buttons[9]?.pressed) pauseHeld = true;  // Start
      break;
    }

    // Normalize diagonal movement
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const state = {
      moveX,
      moveY,
      attackHeld,
      attackDown: attackHeld && !this.prevState.attack,
      attackUp: !attackHeld && this.prevState.attack,
      dashDown: dashHeld && !this.prevState.dash,
      magicDown: magicHeld && !this.prevState.magic,
      novaDown: novaHeld && !this.prevState.nova,
      pauseDown: pauseHeld && !this.prevState.pause,
    };

    this.prevState = {
      attack: attackHeld,
      dash: dashHeld,
      magic: magicHeld,
      nova: novaHeld,
      pause: pauseHeld,
    };

    return state;
  }
}
