import { LEVELS, WORLD } from './levels.js';
import { createVolley, stepRay } from './physics.js';
import { createPlayer, findNearbyInteraction, updatePlayer } from './player.js';
import { configureCanvas, render } from './renderer.js';

const VOLLEY_SIZE = 5;

export class Game {
  constructor(canvas, elements) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.elements = elements;
    this.levelIndex = 0;
    this.level = LEVELS[this.levelIndex];
    this.score = 0;
    this.aimAngle = this.level.startAngle * Math.PI / 180;
    this.rays = [];
    this.effects = [];
    this.player = createPlayer();
    this.keys = new Set();
    this.time = 0;
    this.lastFrame = 0;
    this.lastFire = 0;
    this.thermalPhase = 0;
    this.complete = false;
    this.draggingDial = false;
    this.handleResize = this.handleResize.bind(this);
    this.frame = this.frame.bind(this);
    this.handleResize();
    this.bindEvents();
    this.syncInterface();
    requestAnimationFrame(this.frame);
  }

  bindEvents() {
    this.elements.angle.addEventListener('input', () => {
      this.setAimAngle(Number(this.elements.angle.value) * Math.PI / 180, false);
    });
    this.elements.fire.addEventListener('click', () => this.fire());
    this.elements.reset.addEventListener('click', () => this.resetLevel());
    this.canvas.addEventListener('pointerdown', event => this.pointerDown(event));
    this.canvas.addEventListener('pointermove', event => this.pointerMove(event));
    this.canvas.addEventListener('pointerup', () => this.stopDragging());
    this.canvas.addEventListener('pointercancel', () => this.stopDragging());
    this.canvas.addEventListener('lostpointercapture', () => this.stopDragging());
    window.addEventListener('keydown', event => this.handleKeyDown(event));
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('resize', this.handleResize);
  }

  handleKeyDown(event) {
    if (event.target instanceof HTMLElement && event.target.closest('input, button, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
      this.keys.add(key);
    } else if (key === 'e' && !event.repeat) {
      event.preventDefault();
      this.interact();
    }
  }

  interact() {
    const nearby = this.player.nearby || findNearbyInteraction(this.player, this.level, this.time);
    if (!nearby) {
      this.elements.status.textContent = 'Move close to a marked object to interact.';
      return;
    }

    if (nearby.id === 'console') {
      if (this.complete) {
        this.nextLevel();
      } else if (this.rays.some(ray => ray.alive)) {
        this.elements.status.textContent = 'The console is tracking the beam already.';
      } else {
        this.fire();
      }
    } else if (nearby.id === 'collimator') {
      this.elements.status.textContent = 'Collimator rig engaged. Adjust the angle slider or drag its dial.';
    } else if (nearby.id === 'sample') {
      this.player.sampleCollected = true;
      this.player.nearby = null;
      this.elements.status.textContent = 'Ice sample logged. Watch the floe temperature for thermal drift.';
    }
  }

  handleResize() {
    configureCanvas(this.canvas, this.context);
  }

  frame(timestamp) {
    const dt = this.lastFrame ? Math.min((timestamp - this.lastFrame) / 1000, 0.035) : 0;
    this.lastFrame = timestamp;
    this.time += dt;
    this.thermalPhase = (Math.sin(this.time * 0.28 - 0.8) + 1) / 2;
    updatePlayer(this.player, this.keys, dt, this.level, this.time);

    for (const ray of this.rays) {
      const result = stepRay(ray, dt, this.level, this.time);
      if (result) this.resolveRay(result);
    }
    this.rays = this.rays.filter(ray => ray.alive || ray.trail.length > 1);
    this.effects = this.effects
      .map(effect => ({ ...effect, age: effect.age + dt }))
      .filter(effect => effect.age < .42);
    this.updateTemperature();
    render(this.context, {
      level: this.level,
      time: this.time,
      rays: this.rays,
      effects: this.effects,
      player: this.player,
      aimAngle: this.aimAngle,
      temperature: this.thermalPhase,
      complete: this.complete,
    });
    requestAnimationFrame(this.frame);
  }

  fire() {
    if (this.complete || this.rays.some(ray => ray.alive) || this.time - this.lastFire < .25) return;
    this.lastFire = this.time;
    this.rays = createVolley(this.level, this.aimAngle, this.thermalPhase);
    this.elements.status.textContent = 'Beam in transit — watch the moving floe.';
    this.elements.fire.disabled = true;
    this.elements.fire.innerHTML = '<span class="button-icon" aria-hidden="true">…</span> IN TRANSIT';
  }

  resolveRay(result) {
    if (result.type === 'hit') {
      this.score += 1;
      this.effects.push({ ...result, type: 'hit', age: 0 });
      this.elements.status.textContent = 'A ray found the aperture. Nice alignment.';
      if (this.score >= this.level.scoreGoal) this.finishLevel();
    } else if (result.type === 'miss') {
      this.effects.push({ ...result, type: 'miss', age: 0 });
    } else {
      this.elements.status.textContent = 'An iceberg intercepted a ray. Try another timing.';
    }
    this.syncInterface();
    if (!this.rays.some(ray => ray.alive)) {
      this.elements.fire.disabled = this.complete;
      this.elements.fire.innerHTML = '<span class="button-icon" aria-hidden="true">↗</span> FIRE BEAM';
      if (!this.complete && this.score === 0) this.elements.status.textContent = 'No aperture hits yet. Tune the dial and try again.';
    }
  }

  finishLevel() {
    if (this.complete) return;
    this.complete = true;
    this.elements.status.textContent = this.levelIndex === LEVELS.length - 1
      ? 'Study complete — both fjord channels are aligned.'
      : 'Channel aligned. The next level is ready.';
    this.elements.fire.disabled = true;
    this.elements.fire.innerHTML = this.levelIndex === LEVELS.length - 1
      ? 'STUDY COMPLETE'
      : 'NEXT LEVEL';
    this.elements.fire.removeEventListener('click', this.boundNextLevel);
    this.boundNextLevel = () => this.nextLevel();
    if (this.levelIndex < LEVELS.length - 1) {
      this.elements.fire.addEventListener('click', this.boundNextLevel, { once: true });
      this.elements.fire.disabled = false;
    }
    this.syncInterface();
  }

  nextLevel() {
    if (!this.complete || this.levelIndex >= LEVELS.length - 1) return;
    this.levelIndex += 1;
    this.level = LEVELS[this.levelIndex];
    this.resetLevel();
  }

  resetLevel() {
    this.score = 0;
    this.rays = [];
    this.effects = [];
    this.player = createPlayer();
    this.keys.clear();
    this.complete = false;
    this.lastFire = this.time - 1;
    this.aimAngle = this.level.startAngle * Math.PI / 180;
    this.elements.fire.disabled = false;
    this.elements.fire.innerHTML = '<span class="button-icon" aria-hidden="true">↗</span> FIRE BEAM';
    if (this.boundNextLevel) this.elements.fire.removeEventListener('click', this.boundNextLevel);
    this.elements.status.textContent = this.level.id === 1
      ? 'Dial in your angle, then send a test pulse.'
      : 'A narrower aperture awaits. Adjust the floe and time your shot.';
    this.syncInterface();
  }

  setAimAngle(angle, updateSlider = true) {
    const limit = 12 * Math.PI / 180;
    this.aimAngle = Math.max(-limit, Math.min(limit, angle));
    if (updateSlider) this.elements.angle.value = String(this.aimAngle * 180 / Math.PI);
    this.elements.angleReadout.textContent = `${(this.aimAngle * 180 / Math.PI).toFixed(1)}°`;
  }

  pointerDown(event) {
    const point = this.pointerPosition(event);
    const dx = point.x - this.level.collimator.x;
    const dy = point.y - this.level.collimator.y;
    if (Math.hypot(dx, dy) <= 56) {
      this.draggingDial = true;
      this.canvas.setPointerCapture(event.pointerId);
      this.updateDialFromPoint(point);
    }
  }

  pointerMove(event) {
    if (!this.draggingDial) return;
    this.updateDialFromPoint(this.pointerPosition(event));
  }

  updateDialFromPoint(point) {
    const angle = Math.atan2(point.y - this.level.collimator.y, point.x - this.level.collimator.x);
    this.setAimAngle(angle);
  }

  stopDragging() {
    this.draggingDial = false;
  }

  pointerPosition(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * WORLD.width / rect.width,
      y: (event.clientY - rect.top) * WORLD.height / rect.height,
    };
  }

  syncInterface() {
    this.elements.score.textContent = String(this.score).padStart(2, '0');
    this.elements.scoreGoal.textContent = `/ ${String(this.level.scoreGoal).padStart(2, '0')}`;
    this.elements.levelName.textContent = `LEVEL 0${this.level.id}`;
    this.elements.angle.value = String(this.aimAngle * 180 / Math.PI);
    this.elements.angleReadout.textContent = `${(this.aimAngle * 180 / Math.PI).toFixed(1)}°`;
    this.elements.fire.setAttribute('aria-label', this.complete ? 'Continue to next level' : 'Fire particle beam');
  }

  updateTemperature() {
    const temperature = -24 + this.thermalPhase * 14;
    this.elements.temperature.textContent = `${temperature.toFixed(0).replace('-', '−')}°`;
    this.elements.temperatureFill.style.width = `${18 + this.thermalPhase * 64}%`;
    this.elements.temperatureFill.nextElementSibling.style.left = `${18 + this.thermalPhase * 64}%`;
  }
}
