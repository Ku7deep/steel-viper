/* Input Manager with keyboard, mouse fire, touch controls, and Konami code */
(function (global) {
  "use strict";

  const KONAMI = [
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
    "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight",
    "KeyB", "KeyA"
  ];

  const PREVENT_KEYS = new Set([
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    "Space", "Enter", "Tab"
  ]);

  class InputManager {
    constructor(canvas, onUnlock, onKonami) {
      this.canvas = canvas;
      this.onUnlock = onUnlock || (() => {});
      this.onKonami = onKonami || (() => {});
      this.keys = new Set();
      this.justPressed = new Set();
      this.touch = {
        left: false, right: false, up: false, down: false,
        jump: false, shoot: false, lock: false
      };
      this.prevTouchJump = false;
      this.touchJumpPressed = false;
      this.mouseShoot = false;
      this.konamiIdx = 0;
      this.konamiActivated = false;
      this.canvasClicked = false;

      this._bind();
    }

    _bind() {
      window.addEventListener("keydown", (e) => {
        if (PREVENT_KEYS.has(e.code)) {
          e.preventDefault();
        }
        this.onUnlock();
        if (!this.keys.has(e.code)) {
          this.justPressed.add(e.code);
          this._checkKonami(e.code);
        }
        this.keys.add(e.code);
      });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener("blur", () => {
        this.keys.clear();
        this.mouseShoot = false;
      });

      if (this.canvas) {
        this.canvas.addEventListener("pointerdown", (e) => {
          this.onUnlock();
          if (e.button === 0 || e.pointerType === "touch") {
            this.mouseShoot = true;
            this.canvasClicked = true;
          }
        });
        window.addEventListener("pointerup", () => {
          this.mouseShoot = false;
        });
      }

      const touchBtns = document.querySelectorAll("[data-touch]");
      touchBtns.forEach((btn) => {
        const action = btn.getAttribute("data-touch");
        const setActive = (val) => {
          this.onUnlock();
          this.touch[action] = val;
          btn.classList.toggle("active", val);
        };
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          setActive(true);
        });
        btn.addEventListener("pointerup", (e) => {
          e.preventDefault();
          setActive(false);
        });
        btn.addEventListener("pointercancel", () => setActive(false));
        btn.addEventListener("pointerleave", () => setActive(false));
      });
    }

    _checkKonami(code) {
      if (this.konamiActivated) return;
      if (code === KONAMI[this.konamiIdx]) {
        this.konamiIdx++;
        if (this.konamiIdx >= KONAMI.length) {
          this.konamiActivated = true;
          this.konamiIdx = 0;
          this.onKonami();
        }
      } else {
        this.konamiIdx = code === KONAMI[0] ? 1 : 0;
      }
    }

    beginFrame() {
      this.touchJumpPressed = this.touch.jump && !this.prevTouchJump;
      this.prevTouchJump = this.touch.jump;
    }

    endFrame() {
      this.justPressed.clear();
      this.canvasClicked = false;
    }

    isDown(...codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.keys.has(codes[i])) return true;
      }
      return false;
    }

    wasPressed(...codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.justPressed.has(codes[i])) return true;
      }
      return false;
    }

    get left() { return this.isDown("ArrowLeft", "KeyA") || this.touch.left; }
    get right() { return this.isDown("ArrowRight", "KeyD") || this.touch.right; }
    get up() { return this.isDown("ArrowUp", "KeyW") || this.touch.up; }
    get down() { return this.isDown("ArrowDown", "KeyS") || this.touch.down; }
    get lock() { return this.isDown("ShiftLeft", "ShiftRight", "KeyL") || this.touch.lock; }
    get shoot() { return this.isDown("KeyJ", "KeyX", "KeyF") || this.mouseShoot || this.touch.shoot; }
    get jumpPressed() { return this.wasPressed("Space", "KeyK", "KeyZ") || this.touchJumpPressed; }
    get jumpHeld() { return this.isDown("Space", "KeyK", "KeyZ") || this.touch.jump; }
    get startPressed() {
      return this.wasPressed("Enter", "Space", "KeyJ", "KeyX", "KeyZ") || this.canvasClicked || this.touchJumpPressed;
    }
    get pausePressed() { return this.wasPressed("KeyP", "Escape"); }
    get mutePressed() { return this.wasPressed("KeyM"); }
    get crtPressed() { return this.wasPressed("KeyC"); }
    get onePressed() { return this.wasPressed("Digit1"); }
    get twoPressed() { return this.wasPressed("Digit2"); }
    get threePressed() { return this.wasPressed("Digit3"); }
    get tabPressed() { return this.wasPressed("Tab"); }

    getPlayerControls(playerId, coop) {
      if (!coop) {
        return {
          left: this.left,
          right: this.right,
          up: this.up,
          down: this.down,
          lock: this.lock,
          shoot: this.shoot,
          jumpPressed: this.jumpPressed
        };
      }
      if (playerId === 1) {
        return {
          left: this.isDown("KeyA") || this.touch.left,
          right: this.isDown("KeyD") || this.touch.right,
          up: this.isDown("KeyW") || this.touch.up,
          down: this.isDown("KeyS") || this.touch.down,
          lock: this.isDown("ShiftLeft", "KeyQ") || this.touch.lock,
          shoot: this.isDown("KeyF", "KeyJ") || this.mouseShoot || this.touch.shoot,
          jumpPressed: this.wasPressed("Space", "KeyG", "KeyV") || this.touchJumpPressed
        };
      }
      return {
        left: this.isDown("ArrowLeft"),
        right: this.isDown("ArrowRight"),
        up: this.isDown("ArrowUp"),
        down: this.isDown("ArrowDown"),
        lock: this.isDown("ShiftRight"),
        shoot: this.isDown("Numpad1", "Slash", "KeyX", "KeyL"),
        jumpPressed: this.wasPressed("Numpad0", "KeyK", "ControlRight", "Enter")
      };
    }
  }

  global.SV = global.SV || {};
  global.SV.InputManager = InputManager;
})(window);
