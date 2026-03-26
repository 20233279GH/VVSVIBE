import { InputManager } from './input.js';

const WORLD_MARGIN = 30;
const PLAYER_RADIUS = 18;
const PLAYER_SPEED = 230;
const DASH_SPEED = 720;
const DASH_DURATION = 0.18;
const DASH_COOLDOWN = 1.7;
const DASH_STAMINA_MAX = 100;
const DASH_STAMINA_COST = 45;
const DASH_STAMINA_REGEN = 24;
const INVULN_DURATION = 3;
const FREEZE_DURATION = 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalize(x, y) {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function circleRectCollision(circle, rect) {
  const closestX = clamp(circle.x, rect.x, rect.x + rect.width);
  const closestY = clamp(circle.y, rect.y, rect.y + rect.height);
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return {
    hit: dx * dx + dy * dy < circle.radius * circle.radius,
    dx,
    dy,
    closestX,
    closestY,
  };
}

function formatTime(ms) {
  const total = Math.max(0, ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = Math.floor(total % 1000);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = PLAYER_RADIUS;
    this.velocityX = 0;
    this.velocityY = 0;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.stamina = DASH_STAMINA_MAX;
    this.invulnTimer = 0;
    this.slowTimer = 0;
    this.facingX = 1;
    this.facingY = 0;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.velocityX = 0;
    this.velocityY = 0;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.stamina = DASH_STAMINA_MAX;
    this.invulnTimer = 0;
    this.slowTimer = 0;
    this.facingX = 1;
    this.facingY = 0;
  }

  applyEffect(effect) {
    if (effect === 'invuln') {
      this.invulnTimer = INVULN_DURATION;
    }
  }

  update(dt, input, arena, obstacles, dashRequested) {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.slowTimer = Math.max(0, this.slowTimer - dt);
    this.stamina = clamp(this.stamina + DASH_STAMINA_REGEN * dt, 0, DASH_STAMINA_MAX);

    const keyboard = input.getKeyboardVector();
    const pointerTarget = input.getPointerTarget();
    const usePointer = pointerTarget && !input.hasMovementKey();

    let moveX = keyboard.x;
    let moveY = keyboard.y;

    if (usePointer) {
      const toward = normalize(pointerTarget.x - this.x, pointerTarget.y - this.y);
      moveX = toward.x;
      moveY = toward.y;
    }

    let speed = PLAYER_SPEED;
    if (this.slowTimer > 0) {
      speed *= 0.58;
    }

    if (this.dashTimer > 0) {
      speed = DASH_SPEED;
    }

    if (dashRequested && this.canDash()) {
      const dashVector = moveX !== 0 || moveY !== 0 ? normalize(moveX, moveY) : { x: this.facingX, y: this.facingY };
      this.velocityX = dashVector.x * DASH_SPEED;
      this.velocityY = dashVector.y * DASH_SPEED;
      this.dashTimer = DASH_DURATION;
      this.dashCooldownTimer = DASH_COOLDOWN;
      this.stamina = clamp(this.stamina - DASH_STAMINA_COST, 0, DASH_STAMINA_MAX);
      this.facingX = dashVector.x;
      this.facingY = dashVector.y;
    }

    if (moveX !== 0 || moveY !== 0) {
      const direction = normalize(moveX, moveY);
      this.facingX = direction.x;
      this.facingY = direction.y;
      if (this.dashTimer <= 0) {
        this.velocityX = direction.x * speed;
        this.velocityY = direction.y * speed;
      }
    } else if (this.dashTimer <= 0) {
      this.velocityX *= 0.86;
      this.velocityY *= 0.86;
    }

    this.x += this.velocityX * dt;
    this.y += this.velocityY * dt;

    this.resolveBounds(arena);
    for (const obstacle of obstacles) {
      this.resolveObstacle(obstacle);
    }
  }

  canDash() {
    return this.dashCooldownTimer <= 0 && this.stamina >= DASH_STAMINA_COST;
  }

  resolveBounds(arena) {
    this.x = clamp(this.x, arena.left + this.radius, arena.right - this.radius);
    this.y = clamp(this.y, arena.top + this.radius, arena.bottom - this.radius);
  }

  resolveObstacle(obstacle) {
    const collision = circleRectCollision(this, obstacle);
    if (!collision.hit) {
      return;
    }

    const overlapLeft = this.x + this.radius - obstacle.x;
    const overlapRight = obstacle.x + obstacle.width - (this.x - this.radius);
    const overlapTop = this.y + this.radius - obstacle.y;
    const overlapBottom = obstacle.y + obstacle.height - (this.y - this.radius);
    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

    if (minOverlap === overlapLeft) {
      this.x = obstacle.x - this.radius;
    } else if (minOverlap === overlapRight) {
      this.x = obstacle.x + obstacle.width + this.radius;
    } else if (minOverlap === overlapTop) {
      this.y = obstacle.y - this.radius;
    } else {
      this.y = obstacle.y + obstacle.height + this.radius;
    }

    this.velocityX *= 0.8;
    this.velocityY *= 0.8;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const bodyColor = this.invulnTimer > 0 ? '#f8f2ba' : '#f4d6a3';
    const shadowColor = 'rgba(0, 0, 0, 0.25)';

    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.ellipse(0, 12, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8e5d31';
    ctx.beginPath();
    ctx.arc(-8, -2, 5, 0, Math.PI * 2);
    ctx.arc(8, -2, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f7efe6';
    ctx.beginPath();
    ctx.arc(-6, -4, 3, 0, Math.PI * 2);
    ctx.arc(6, -4, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b5653b';
    ctx.beginPath();
    ctx.arc(0, 8, 6, 0, Math.PI * 1.1);
    ctx.strokeStyle = '#8b4526';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();

    ctx.strokeStyle = '#8e5d31';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 13);
    ctx.lineTo(-21, 20);
    ctx.moveTo(-2, 13);
    ctx.lineTo(-4, 22);
    ctx.moveTo(2, 13);
    ctx.lineTo(4, 22);
    ctx.moveTo(16, 13);
    ctx.lineTo(21, 20);
    ctx.stroke();

    ctx.restore();
  }
}

class Enemy {
  constructor(x, y, type = 'basic') {
    this.x = x;
    this.y = y;
    this.type = type;
    this.radius = type === 'turbo' ? 16 : type === 'seeker' ? 17 : 18;
    this.baseSpeed = type === 'turbo' ? 180 : type === 'seeker' ? 140 : 120;
    this.velocityX = 0;
    this.velocityY = 0;
    this.turnRate = type === 'seeker' ? 1.8 : 0;
    this.freezeTimer = 0;
    this.angle = Math.random() * Math.PI * 2;
  }

  initializeVelocity(targetX, targetY) {
    const direction = normalize(targetX - this.x, targetY - this.y);
    this.velocityX = direction.x * this.baseSpeed;
    this.velocityY = direction.y * this.baseSpeed;
  }

  freeze(duration) {
    this.freezeTimer = Math.max(this.freezeTimer, duration);
  }

  update(dt, player, arena, obstacles, speedMultiplier) {
    this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.freezeTimer > 0) {
      return;
    }

    const effectiveSpeed = this.baseSpeed * speedMultiplier;

    if (this.type === 'seeker') {
      const desired = normalize(player.x - this.x, player.y - this.y);
      const current = normalize(this.velocityX || Math.cos(this.angle), this.velocityY || Math.sin(this.angle));
      const blend = clamp(this.turnRate * dt, 0, 1);
      const steer = normalize(
        current.x * (1 - blend) + desired.x * blend,
        current.y * (1 - blend) + desired.y * blend,
      );
      this.velocityX = steer.x * (effectiveSpeed + 25);
      this.velocityY = steer.y * (effectiveSpeed + 25);
    }

    if (this.velocityX === 0 && this.velocityY === 0) {
      this.initializeVelocity(player.x, player.y);
    }

    const velocityScale = Math.hypot(this.velocityX, this.velocityY) || 1;
    const speedRatio = effectiveSpeed / velocityScale;
    const moveX = this.velocityX * speedRatio;
    const moveY = this.velocityY * speedRatio;

    this.x += moveX * dt;
    this.y += moveY * dt;
    this.angle = Math.atan2(moveY, moveX);

    this.bounceOnBounds(arena);
    for (const obstacle of obstacles) {
      this.bounceOnObstacle(obstacle);
    }
  }

  bounceOnBounds(arena) {
    if (this.x - this.radius <= arena.left) {
      this.x = arena.left + this.radius;
      this.velocityX = Math.abs(this.velocityX);
    } else if (this.x + this.radius >= arena.right) {
      this.x = arena.right - this.radius;
      this.velocityX = -Math.abs(this.velocityX);
    }

    if (this.y - this.radius <= arena.top) {
      this.y = arena.top + this.radius;
      this.velocityY = Math.abs(this.velocityY);
    } else if (this.y + this.radius >= arena.bottom) {
      this.y = arena.bottom - this.radius;
      this.velocityY = -Math.abs(this.velocityY);
    }
  }

  bounceOnObstacle(obstacle) {
    const collision = circleRectCollision(this, obstacle);
    if (!collision.hit) {
      return;
    }

    const overlapLeft = this.x + this.radius - obstacle.x;
    const overlapRight = obstacle.x + obstacle.width - (this.x - this.radius);
    const overlapTop = this.y + this.radius - obstacle.y;
    const overlapBottom = obstacle.y + obstacle.height - (this.y - this.radius);
    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

    if (minOverlap === overlapLeft) {
      this.x = obstacle.x - this.radius;
      this.velocityX = -Math.abs(this.velocityX);
    } else if (minOverlap === overlapRight) {
      this.x = obstacle.x + obstacle.width + this.radius;
      this.velocityX = Math.abs(this.velocityX);
    } else if (minOverlap === overlapTop) {
      this.y = obstacle.y - this.radius;
      this.velocityY = -Math.abs(this.velocityY);
    } else {
      this.y = obstacle.y + obstacle.height + this.radius;
      this.velocityY = Math.abs(this.velocityY);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle + Math.PI / 2);

    const body = this.type === 'turbo' ? '#cf4c4c' : this.type === 'seeker' ? '#758cff' : '#f4f4f4';
    const accent = this.type === 'turbo' ? '#ff9e9e' : this.type === 'seeker' ? '#d0d9ff' : '#dedede';

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 11, this.radius + 8, this.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -3, this.radius * 0.46, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#9d9d9d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius - 2, Math.PI * 0.1, Math.PI * 1.9);
    ctx.stroke();

    if (this.type === 'seeker') {
      ctx.strokeStyle = '#2a2f52';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(6, -8);
      ctx.stroke();
    }

    ctx.restore();
  }
}

class Collectible {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 12;
    this.life = 10;
    this.pulse = 0;
  }

  update(dt) {
    this.life -= dt;
    this.pulse += dt * 5;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const glow = 0.8 + Math.sin(this.pulse) * 0.08;
    ctx.fillStyle = `rgba(255, 215, 90, ${0.28 * glow})`;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd75a';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5c6';
    ctx.beginPath();
    ctx.arc(-4, -4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class Puddle {
  constructor(x, y, width, height) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.life = 14;
  }

  update(dt) {
    this.life -= dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = 'rgba(110, 160, 190, 0.3)';
    ctx.beginPath();
    ctx.ellipse(this.width / 2, this.height / 2, this.width / 2, this.height / 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  containsPoint(x, y) {
    return x >= this.x && x <= this.x + this.width && y >= this.y && y <= this.y + this.height;
  }
}

export class Game {
  constructor(dom) {
    this.canvas = dom.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.timeLabel = dom.timeLabel;
    this.dashLabel = dom.dashLabel;
    this.statusLabel = dom.statusLabel;
    this.startButton = dom.startButton;
    this.restartButton = dom.restartButton;
    this.overlay = dom.overlay;
    this.overlayStart = dom.overlayStart;
    this.gameover = dom.gameover;
    this.overlayRestart = dom.overlayRestart;
    this.finalTime = dom.finalTime;
    this.dashButton = dom.dashButton;
    this.input = new InputManager(this.canvas);
    this.lastTimestamp = 0;
    this.running = false;
    this.state = 'menu';
    this.elapsed = 0;
    this.freezeEnemiesTimer = 0;
    this.speedMultiplier = 1;
    this.enemies = [];
    this.items = [];
    this.puddles = [];
    this.obstacles = [];
    this.nextEnemySpawnAt = 10;
    this.nextItemSpawnAt = 8;
    this.nextPuddleSpawnAt = 6;
    this.player = new Player(0, 0);
    this.boundResize = () => this.resize();
    this.boundLoop = (timestamp) => this.loop(timestamp);
  }

  boot() {
    this.bindUI();
    this.resize();
    window.addEventListener('resize', this.boundResize);
    this.reset();
    requestAnimationFrame(this.boundLoop);
  }

  bindUI() {
    const start = () => this.start();
    const restart = () => this.restart();
    this.startButton.addEventListener('click', start);
    this.overlayStart.addEventListener('click', start);
    this.restartButton.addEventListener('click', restart);
    this.overlayRestart.addEventListener('click', restart);
    this.dashButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.input.requestDash();
    });
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.floor(width * ratio);
    this.canvas.height = Math.floor(height * ratio);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.width = width;
    this.height = height;
    this.arena = {
      left: WORLD_MARGIN,
      top: WORLD_MARGIN,
      right: width - WORLD_MARGIN,
      bottom: height - WORLD_MARGIN,
    };
    this.buildLevel();
  }

  buildLevel() {
    const { left, top, right, bottom } = this.arena;
    const width = right - left;
    const height = bottom - top;
    this.obstacles = [
      { x: left + width * 0.14, y: top + height * 0.18, width: 140, height: 54, color: '#2f2f33', label: 'sofa' },
      { x: right - width * 0.28, y: top + height * 0.15, width: 150, height: 58, color: '#3a2f36', label: 'sofa' },
      { x: left + width * 0.08, y: bottom - height * 0.28, width: 110, height: 150, color: '#44424a', label: 'plant' },
      { x: right - width * 0.2, y: bottom - height * 0.28, width: 140, height: 120, color: '#4e4334', label: 'tv' },
      { x: left + width * 0.38, y: top + height * 0.34, width: 120, height: 68, color: '#362f29', label: 'table' },
    ];
    this.spawnFloorHazards();
  }

  spawnFloorHazards() {
    this.floorHazards = [
      { x: this.arena.left + 80, y: this.arena.bottom - 110, width: 68, height: 34 },
      { x: this.arena.right - 170, y: this.arena.top + 120, width: 70, height: 30 },
    ];
  }

  reset() {
    this.elapsed = 0;
    this.freezeEnemiesTimer = 0;
    this.speedMultiplier = 1;
    this.enemies = [];
    this.items = [];
    this.puddles = [];
    this.nextEnemySpawnAt = 10;
    this.nextItemSpawnAt = 8;
    this.nextPuddleSpawnAt = 6;
    this.player.reset((this.arena.left + this.arena.right) / 2, (this.arena.top + this.arena.bottom) / 2 + 40);

    this.spawnInitialEnemies();
    this.updateUI('대기');
    this.timeLabel.textContent = formatTime(0);
    this.dashLabel.textContent = 'Ready';
    this.hideGameover();
    this.showMenu();
  }

  spawnInitialEnemies() {
    const placements = [
      [this.arena.left + 110, this.arena.top + 110],
      [this.arena.right - 120, this.arena.top + 100],
      [this.arena.left + 140, this.arena.bottom - 120],
    ];
    for (const [x, y] of placements) {
      const enemy = new Enemy(x, y, 'basic');
      enemy.initializeVelocity(this.player.x, this.player.y);
      this.enemies.push(enemy);
    }
  }

  start() {
    this.state = 'playing';
    this.running = true;
    this.elapsed = 0;
    this.lastTimestamp = performance.now();
    this.hideMenu();
    this.updateUI('진행');
  }

  restart() {
    this.reset();
    this.start();
  }

  gameOver() {
    this.state = 'gameover';
    this.running = false;
    this.finalTime.textContent = `버틴 시간: ${formatTime(this.elapsed * 1000)}`;
    this.showGameover();
    this.updateUI('게임오버');
  }

  showMenu() {
    this.overlay.classList.add('visible');
    this.overlay.classList.remove('hidden');
    this.startButton.classList.remove('hidden');
    this.restartButton.classList.add('hidden');
  }

  hideMenu() {
    this.overlay.classList.add('hidden');
    this.overlay.classList.remove('visible');
    this.startButton.classList.add('hidden');
    this.restartButton.classList.add('hidden');
  }

  showGameover() {
    this.gameover.classList.remove('hidden');
  }

  hideGameover() {
    this.gameover.classList.add('hidden');
  }

  updateUI(statusText) {
    this.statusLabel.textContent = statusText;
  }

  loop(timestamp) {
    const dt = Math.min(0.033, (timestamp - this.lastTimestamp) / 1000 || 0);
    this.lastTimestamp = timestamp;

    if (this.state === 'playing') {
      this.update(dt);
    }
    this.render();
    requestAnimationFrame(this.boundLoop);
  }

  update(dt) {
    this.elapsed += dt;
    this.updateSpeedMultiplier();
    this.handleSpawning();

    if (this.freezeEnemiesTimer > 0) {
      this.freezeEnemiesTimer = Math.max(0, this.freezeEnemiesTimer - dt);
    }

    const dashRequested = this.input.consumeDashRequest();
    this.player.update(dt, this.input, this.arena, this.obstacles, dashRequested);

    for (const puddle of this.puddles) {
      puddle.update(dt);
      if (puddle.containsPoint(this.player.x, this.player.y)) {
        this.player.slowTimer = Math.max(this.player.slowTimer, 0.8);
      }
    }
    this.puddles = this.puddles.filter((puddle) => puddle.life > 0);

    for (const enemy of this.enemies) {
      if (this.freezeEnemiesTimer > 0) {
        enemy.freeze(this.freezeEnemiesTimer);
      }
      enemy.update(dt, this.player, this.arena, this.obstacles, this.speedMultiplier);
      if (distance(this.player, enemy) < this.player.radius + enemy.radius - 1) {
        if (this.player.invulnTimer <= 0) {
          this.gameOver();
          return;
        }
      }
    }

    for (const item of this.items) {
      item.update(dt);
      if (distance(this.player, item) < this.player.radius + item.radius) {
        this.applyItemEffect();
        item.life = 0;
      }
    }

    this.items = this.items.filter((item) => item.life > 0);
    this.puddles = this.puddles.filter((puddle) => puddle.life > 0);
    this.enemies = this.enemies.filter((enemy) => !this.isEnemyOffscreen(enemy));

    this.timeLabel.textContent = formatTime(this.elapsed * 1000);
    this.dashLabel.textContent = this.player.canDash() ? 'Ready' : `${Math.ceil(this.player.dashCooldownTimer * 10) / 10}s`;
    this.updateUI('진행');
  }

  updateSpeedMultiplier() {
    if (this.elapsed <= 40) {
      this.speedMultiplier = 1;
      return;
    }
    const steps = Math.floor((this.elapsed - 40) / 10) + 1;
    this.speedMultiplier = 1 + steps * 0.1;
  }

  handleSpawning() {
    if (this.elapsed >= this.nextEnemySpawnAt) {
      this.spawnEnemyByPhase();
      this.nextEnemySpawnAt += this.elapsed < 20 ? 2 : this.elapsed < 40 ? 3 : 2.5;
    }

    if (this.elapsed >= this.nextItemSpawnAt && this.items.length < 2) {
      this.spawnItem();
      this.nextItemSpawnAt += 12 + Math.random() * 7;
    }

    if (this.elapsed >= this.nextPuddleSpawnAt) {
      this.spawnPuddle();
      this.nextPuddleSpawnAt += 10 + Math.random() * 6;
    }
  }

  spawnEnemyByPhase() {
    let type = 'basic';
    if (this.elapsed >= 30) {
      type = Math.random() < 0.55 ? 'seeker' : 'turbo';
    } else if (this.elapsed >= 15) {
      type = Math.random() < 0.4 ? 'turbo' : 'basic';
    }
    const side = Math.floor(Math.random() * 4);
    let x = this.arena.left + 40;
    let y = this.arena.top + 40;
    if (side === 0) {
      x = this.arena.left + 20;
      y = this.arena.top + 40 + Math.random() * (this.arena.bottom - this.arena.top - 80);
    } else if (side === 1) {
      x = this.arena.right - 20;
      y = this.arena.top + 40 + Math.random() * (this.arena.bottom - this.arena.top - 80);
    } else if (side === 2) {
      x = this.arena.left + 40 + Math.random() * (this.arena.right - this.arena.left - 80);
      y = this.arena.top + 20;
    } else {
      x = this.arena.left + 40 + Math.random() * (this.arena.right - this.arena.left - 80);
      y = this.arena.bottom - 20;
    }
    const enemy = new Enemy(x, y, type);
    enemy.initializeVelocity(this.player.x, this.player.y);
    this.enemies.push(enemy);
  }

  spawnItem() {
    const x = this.arena.left + 60 + Math.random() * (this.arena.right - this.arena.left - 120);
    const y = this.arena.top + 60 + Math.random() * (this.arena.bottom - this.arena.top - 120);
    this.items.push(new Collectible(x, y));
  }

  spawnPuddle() {
    const x = this.arena.left + 70 + Math.random() * (this.arena.right - this.arena.left - 140);
    const y = this.arena.top + 70 + Math.random() * (this.arena.bottom - this.arena.top - 140);
    this.puddles.push(new Puddle(x, y, 72, 36));
  }

  applyItemEffect() {
    const effect = Math.random() < 0.5 ? 'invuln' : 'stun';
    if (effect === 'invuln') {
      this.player.applyEffect(effect);
    } else {
      this.freezeEnemiesTimer = FREEZE_DURATION;
    }
  }

  isEnemyOffscreen(enemy) {
    return enemy.x < this.arena.left - 120 || enemy.x > this.arena.right + 120 || enemy.y < this.arena.top - 120 || enemy.y > this.arena.bottom + 120;
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawBackground(ctx);
    this.drawFurniture(ctx);
    this.drawFloorHazards(ctx);

    for (const puddle of this.puddles) {
      puddle.draw(ctx);
    }
    for (const item of this.items) {
      item.draw(ctx);
    }
    for (const enemy of this.enemies) {
      enemy.draw(ctx);
    }
    this.player.draw(ctx);

    if (this.state === 'menu') {
      this.drawCenterHint(ctx, '게임 시작을 눌러주세요');
    }
    if (this.state === 'gameover') {
      this.drawCenterHint(ctx, '다시 시작하려면 버튼을 누르세요');
    }

    this.drawBoundary(ctx);
  }

  drawBackground(ctx) {
    ctx.save();
    const gradient = ctx.createLinearGradient(0, 0, this.width, this.height);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.globalAlpha = 0.25;
    for (let y = this.arena.top + 10; y < this.arena.bottom; y += 42) {
      for (let x = this.arena.left + 10; x < this.arena.right; x += 42) {
        ctx.fillStyle = (Math.floor((x + y) / 42) % 2 === 0) ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.03)';
        ctx.fillRect(x, y, 30, 30);
      }
    }
    ctx.restore();
  }

  drawBoundary(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 3;
    ctx.strokeRect(this.arena.left, this.arena.top, this.arena.right - this.arena.left, this.arena.bottom - this.arena.top);
    ctx.restore();
  }

  drawFurniture(ctx) {
    for (const obstacle of this.obstacles) {
      ctx.save();
      ctx.fillStyle = obstacle.color;
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(obstacle.x + 8, obstacle.y + 8, obstacle.width - 16, 8);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      ctx.restore();
    }
  }

  drawFloorHazards(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(72, 79, 88, 0.34)';
    for (const hazard of this.floorHazards) {
      ctx.fillRect(hazard.x, hazard.y, hazard.width, hazard.height);
    }
    ctx.restore();
  }

  drawCenterHint(ctx, text) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(0, this.height * 0.42, this.width, 64);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '700 18px ui-rounded, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, this.width / 2, this.height * 0.42 + 39);
    ctx.restore();
  }
}
