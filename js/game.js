import { getCollimatorPosition, LEVELS, WORLD } from './levels.js';
import { analyzeParallelism, createBeamState, createVolley, stepRay } from './physics.js';
import { createPlayer, findNearbyInteraction, updatePlayer } from './player.js';
import { configureCanvas, render } from './renderer.js';

export class Game {
  constructor(canvas, elements) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.elements = elements;
    this.levelIndex = 0;
    this.level = LEVELS[this.levelIndex];
    this.score = 0;
    this.aimAngle = this.level.startAngle * Math.PI / 180;
    this.collimator = this.createCollimator();
    this.alignmentReport = analyzeParallelism(this.level, this.aimAngle, this.collimator.alignment);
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
    this.elements.focus.addEventListener('input', () => {
      this.setAlignment(Number(this.elements.focus.value) / 100);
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
    } else if ((key === 'q' || key === 'r') && this.collimator.engaged) {
      event.preventDefault();
      this.setAimAngle(this.aimAngle + (key === 'q' ? -1 : 1) * Math.PI / 180);
    }
  }

  createCollimator() {
    return {
      position: { x: this.level.collimator.x, y: this.level.collimator.y },
      platform: this.level.collimator.platform,
      orientation: this.aimAngle,
      alignment: this.level.collimator.efficiency,
      lensRotation: 0,
      adjustmentPulse: 0,
      engaged: false,
    };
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
      this.collimator.engaged = !this.collimator.engaged;
      this.collimator.adjustmentPulse = 1;
      this.elements.status.textContent = this.collimator.engaged
        ? 'Rig engaged. Drag its wheel, use Q/R, or tune the angle and focus controls.'
        : 'Rig disengaged. The current lens settings are held.';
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
    const position = getCollimatorPosition(this.collimator, this.time);
    const physicsLevel = {
      ...this.level,
      collimator: { x: position.x, y: position.y, efficiency: this.collimator.alignment },
    };
    const targetLensRotation = this.collimator.orientation * 2.4 + (this.collimator.alignment - 0.8) * 1.6;
    this.collimator.lensRotation += (targetLensRotation - this.collimator.lensRotation) * Math.min(1, dt * 9);
    this.collimator.adjustmentPulse = Math.max(0, this.collimator.adjustmentPulse - dt * 1.8);

    for (const ray of this.rays) {
      const result = stepRay(ray, dt, physicsLevel, this.time);
      if (result) this.resolveRay(result);
    }
    this.rays = this.rays.filter(ray => ray.alive || ray.trail.length > 1);
    this.effects = this.effects
      .map(effect => ({ ...effect, age: effect.age + dt }))
      .filter(effect => effect.age < .42);
    this.updateTemperature();
    const beam = createBeamState(
      physicsLevel,
      this.collimator,
      this.time,
      this.rays.some(ray => ray.alive && ray.passedOptic),
    );
    this.alignmentReport = beam.report;
    this.syncAlignment(this.alignmentReport);
    render(this.context, {
      level: this.level,
      collimator: this.collimator,
      beam,
      parallelism: this.alignmentReport,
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
    this.collimator = this.createCollimator();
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
    this.collimator.orientation = this.aimAngle;
    this.collimator.adjustmentPulse = 1;
    if (updateSlider) this.elements.angle.value = String(this.aimAngle * 180 / Math.PI);
    this.elements.angleReadout.textContent = `${(this.aimAngle * 180 / Math.PI).toFixed(1)}°`;
    this.updateAlignmentReport();
  }

  setAlignment(alignment) {
    this.collimator.alignment = Math.max(0.55, Math.min(1, alignment));
    this.collimator.engaged = true;
    this.collimator.adjustmentPulse = 1;
    this.elements.focusReadout.textContent = `${Math.round(this.collimator.alignment * 100)}%`;
    this.updateAlignmentReport();
  }

  updateAlignmentReport() {
    const wasParallel = this.alignmentReport && this.alignmentReport.parallel;
    this.alignmentReport = analyzeParallelism(
      this.level,
      this.collimator.orientation,
      this.collimator.alignment,
      this.time,
    );
    this.syncAlignment(this.alignmentReport);
    if (!wasParallel && this.alignmentReport.parallel) {
      this.elements.status.textContent = this.alignmentReport.onTarget
        ? 'Parallel rays aligned with the target aperture.'
        : 'Ray bundle is parallel. Steer it toward the target aperture.';
    } else if (wasParallel && !this.alignmentReport.parallel) {
      this.elements.status.textContent = 'Ray bundle has drifted out of parallel. Tune the lens focus.';
    }
  }

  syncAlignment(report) {
    const progress = Math.round(report.progress);
    this.elements.alignmentProgress.style.width = `${progress}%`;
    this.elements.alignmentValue.textContent = `${progress}%`;
    this.elements.alignmentProgress.parentElement.setAttribute('aria-valuenow', String(progress));
    this.elements.alignmentState.textContent = report.parallel
      ? report.onTarget ? 'ON TARGET' : 'PARALLEL'
      : 'TUNING';
    this.elements.alignmentProgress.parentElement.classList.toggle('is-aligned', report.parallel);
  }

  getRigPosition() {
    return getCollimatorPosition(this.collimator, this.time);
  }

  pointerDown(event) {
    const point = this.pointerPosition(event);
    const rig = this.getRigPosition();
    const dx = point.x - rig.x;
    const dy = point.y - rig.y;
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
    const rig = this.getRigPosition();
    const angle = Math.atan2(point.y - rig.y, point.x - rig.x);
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
    this.elements.focus.value = String(Math.round(this.collimator.alignment * 100));
    this.elements.focusReadout.textContent = `${Math.round(this.collimator.alignment * 100)}%`;
    this.syncAlignment(this.alignmentReport);
    this.elements.fire.setAttribute('aria-label', this.complete ? 'Continue to next level' : 'Fire particle beam');
  }

  updateTemperature() {
    const temperature = -24 + this.thermalPhase * 14;
    this.elements.temperature.textContent = `${temperature.toFixed(0).replace('-', '−')}°`;
    this.elements.temperatureFill.style.width = `${18 + this.thermalPhase * 64}%`;
    this.elements.temperatureFill.nextElementSibling.style.left = `${18 + this.thermalPhase * 64}%`;
  }
}
