export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointer = {
      active: false,
      x: 0,
      y: 0,
      down: false,
    };
    this.dashRequested = false;
    this.previousPointerId = null;
    this.attachEvents();
  }

  attachEvents() {
    window.addEventListener('keydown', (event) => {
      this.keys.add(event.key.toLowerCase());
      if (event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        this.requestDash();
      }
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });

    const setPointer = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = event.clientX - rect.left;
      this.pointer.y = event.clientY - rect.top;
      this.pointer.active = true;
    };

    this.canvas.addEventListener('pointerdown', (event) => {
      this.canvas.setPointerCapture(event.pointerId);
      this.previousPointerId = event.pointerId;
      this.pointer.down = true;
      setPointer(event);
    });

    this.canvas.addEventListener('pointermove', (event) => {
      if (this.pointer.down || this.previousPointerId === event.pointerId) {
        setPointer(event);
      }
    });

    const releasePointer = (event) => {
      if (this.previousPointerId === event.pointerId) {
        this.pointer.down = false;
        this.pointer.active = false;
        this.previousPointerId = null;
      }
    };

    this.canvas.addEventListener('pointerup', releasePointer);
    this.canvas.addEventListener('pointercancel', releasePointer);
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointer.down = false;
      this.pointer.active = false;
      this.previousPointerId = null;
    });
  }

  isDown(key) {
    return this.keys.has(key.toLowerCase());
  }

  hasMovementKey() {
    return this.isDown('w') || this.isDown('a') || this.isDown('s') || this.isDown('d') || this.isDown('arrowup') || this.isDown('arrowleft') || this.isDown('arrowdown') || this.isDown('arrowright');
  }

  requestDash() {
    this.dashRequested = true;
  }

  consumeDashRequest() {
    const requested = this.dashRequested;
    this.dashRequested = false;
    return requested;
  }

  getKeyboardVector() {
    let x = 0;
    let y = 0;

    if (this.isDown('a') || this.isDown('arrowleft')) {
      x -= 1;
    }
    if (this.isDown('d') || this.isDown('arrowright')) {
      x += 1;
    }
    if (this.isDown('w') || this.isDown('arrowup')) {
      y -= 1;
    }
    if (this.isDown('s') || this.isDown('arrowdown')) {
      y += 1;
    }

    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  getPointerTarget() {
    return this.pointer.active ? { x: this.pointer.x, y: this.pointer.y } : null;
  }
}
