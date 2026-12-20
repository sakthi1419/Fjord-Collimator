import { getCollimatorPosition, LEVELS, WORLD } from './levels.js';
import {
  analyzeParallelism,
  createBeamState,
  createVolley,
  getCalvingState,
  getThermalState,
  stepRay,
} from './physics.js';
import { createPlayer, findNearbyInteraction, updatePlayer } from './player.js';
import { configureCanvas, render } from './renderer.js';

const MAX_STABILITY = 3;
const MISALIGNMENT_LIMIT = 3;
const ANGLE_LIMIT = 12 * Math.PI / 180;
const MOVEMENT_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];

export class Game {
  constructor(canvas, elements, audio) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.elements = elements;
    this.audio = audio;
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.paused = false;
    this.reducedMotion = false;
    this.time = 0;
    this.lastFrame = 0;
    this.thermalCompensation = .35;
    this.thermalState = getThermalState(0, this.level.thermal, this.thermalCompensation);
    this.rigs = this.createRigs();
    this.activeRigIndex = 0;
    this.rigs[0].engaged = true;
    this.aimAngle = this.rigs[0].orientation;
    this.player = createPlayer(this.level);
    this.keys = new Set();
    this.rays = [];
    this.effects = [];
    this.targetFeedback = {};
    this.apertureProgress = this.createApertureProgress();
    this.score = 0;
    this.timeRemaining = this.level.timeLimit;
    this.stability = MAX_STABILITY;
    this.misalignmentStreak = 0;
    this.volleyMisses = 0;
    this.volleyTargetPasses = 0;
    this.volleyIcebergHits = 0;
    this.complete = false;
    this.failed = false;
    this.draggingRigIndex = -1;
    this.lastAdjustSound = -Infinity;
    this.lastStepSound = -Infinity;
    this.lastTargetSound = -Infinity;
    this.lastThermalPhase = this.thermalState.phase;
    this.wasCalvingWarning = false;
    this.wasCalvingActive = false;
    this.boundResize = this.handleResize.bind(this);
    this.boundFrame = this.frame.bind(this);
    this.physicsLevel = this.createPhysicsLevel();
    this.alignmentReport = analyzeParallelism(this.physicsLevel);
    this.handleResize();
    this.bindEvents();
    this.syncInterface();
    requestAnimationFrame(this.boundFrame);
  }

  createRigs() {
    const configs = [this.level.collimator, ...(this.level.additionalCollimators || [])];
    return configs.map((config, index) => ({
      id: config.id || `collimator-${index + 1}`,
      label: config.label || `RIG ${index + 1}`,
      index,
      config,
      position: { x: config.x, y: config.y },
      platform: config.platform,
      orientation: config.startAngle ?? this.level.startAngle,
      alignment: config.efficiency,
      inputRadius: config.inputRadius || 52,
      thermalScale: config.thermalScale ?? 1,
      lensRotation: 0,
      lensSpacing: this.level.thermal.baseLensSpacing,
      adjustmentPulse: 0,
      engaged: false,
      actualOrientation: config.startAngle ?? this.level.startAngle,
      actualAlignment: config.efficiency,
      thermal: this.thermalState,
      worldPosition: { x: config.x, y: config.y },
    }));
  }

  createPhysicsLevel() {
    const units = this.rigs.map(rig => {
      rig.thermal = this.thermalState;
      rig.worldPosition = getCollimatorPosition(rig, this.time, this.thermalState);
      rig.lensSpacing = this.thermalState.lensSpacing;
      rig.actualOrientation = rig.orientation + this.thermalState.orientationDrift * rig.thermalScale;
      rig.actualAlignment = Math.max(.55, rig.alignment - this.thermalState.alignmentPenalty * rig.thermalScale);
      return {
        id: rig.id,
        x: rig.worldPosition.x,
        y: rig.worldPosition.y,
        orientation: rig.actualOrientation,
        efficiency: rig.actualAlignment,
        inputRadius: rig.inputRadius,
      };
    });
    return { ...this.level, collimator: units[0], collimators: units };
  }

  createApertureProgress() {
    return Object.fromEntries(this.level.targets.map(target => [target.id, 0]));
  }

  bindEvents() {
    this.elements.angle.addEventListener('input', () => {
      this.setAimAngle(Number(this.elements.angle.value) * Math.PI / 180, false);
    });
    this.elements.focus.addEventListener('input', () => {
      this.setAlignment(Number(this.elements.focus.value) / 100);
    });
    this.elements.thermal.addEventListener('input', () => {
      this.thermalCompensation = Number(this.elements.thermal.value) / 100;
      this.elements.thermalReadout.textContent = `${Math.round(this.thermalCompensation * 100)}%`;
      this.updateAlignmentReport(true);
    });
    this.elements.fire.addEventListener('click', () => {
      if (this.failed || this.complete && this.levelIndex === LEVELS.length - 1) this.restartLevel();
      else if (this.complete) this.nextLevel();
      else this.fire();
    });
    this.elements.reset.addEventListener('click', () => this.restartLevel());
    this.canvas.addEventListener('pointerdown', event => this.pointerDown(event));
    this.canvas.addEventListener('pointermove', event => this.pointerMove(event));
    this.canvas.addEventListener('pointerup', () => this.stopDragging());
    this.canvas.addEventListener('pointercancel', () => this.stopDragging());
    this.canvas.addEventListener('lostpointercapture', () => this.stopDragging());
    window.addEventListener('keydown', event => this.handleKeyDown(event));
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('resize', this.boundResize);
  }

  handleKeyDown(event) {
    if (event.target instanceof HTMLElement && event.target.closest('input, button, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (MOVEMENT_KEYS.includes(key)) {
      event.preventDefault();
      this.keys.add(key);
    } else if (key === 'e' && !event.repeat) {
      event.preventDefault();
      this.interact();
    } else if ((key === 'q' || key === 'r') && this.getActiveRig().engaged) {
      event.preventDefault();
      this.setAimAngle(this.aimAngle + (key === 'q' ? -1 : 1) * Math.PI / 180);
    }
  }

  handleResize() {
    configureCanvas(this.canvas, this.context);
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    this.lastFrame = 0;
    this.keys.clear();
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
  }

  loadLevel(levelIndex) {
    if (!Number.isInteger(levelIndex) || levelIndex < 0 || levelIndex >= LEVELS.length) {
      throw new RangeError(`Unknown Fjord Collimator level: ${levelIndex}`);
    }
    this.levelIndex = levelIndex;
    this.startLevel();
  }

  frame(timestamp) {
    if (this.paused) {
      this.lastFrame = timestamp;
      requestAnimationFrame(this.boundFrame);
      return;
    }
    const dt = this.lastFrame ? Math.min((timestamp - this.lastFrame) / 1000, .035) : 0;
    this.lastFrame = timestamp;
    if (!this.complete && !this.failed) {
      this.time += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    }
    this.thermalState = getThermalState(this.time, this.level.thermal, this.thermalCompensation);
    if (this.thermalState.phase !== this.lastThermalPhase) {
      this.audio.play('temperature');
      this.lastThermalPhase = this.thermalState.phase;
    }
    updatePlayer(this.player, this.keys, dt, this.level, this.time, this.thermalState);
    if (this.player.moving && this.time - this.lastStepSound > .8) {
      this.audio.play('ice-move');
      this.lastStepSound = this.time;
    }

    this.physicsLevel = this.createPhysicsLevel();
    for (const rig of this.rigs) {
      const targetRotation = rig.orientation * 2.4 + (rig.alignment - .8) * 1.6;
      rig.lensRotation += (targetRotation - rig.lensRotation) * Math.min(1, dt * 9);
      rig.adjustmentPulse = Math.max(0, rig.adjustmentPulse - dt * 1.8);
    }

    for (const ray of this.rays) {
      const result = stepRay(ray, dt, this.physicsLevel, this.time);
      if (result) this.resolveRay(result);
    }
    this.rays = this.rays.filter(ray => ray.alive || ray.trail.length > 1);
    this.effects = this.effects
      .map(effect => ({ ...effect, age: effect.age + dt }))
      .filter(effect => effect.age < .48);
    for (const targetId of Object.keys(this.targetFeedback)) {
      this.targetFeedback[targetId] = Math.max(0, this.targetFeedback[targetId] - dt * 1.8);
    }

    this.alignmentReport = analyzeParallelism(this.physicsLevel);
    this.syncAlignment(this.alignmentReport);
    this.updateTemperature();
    this.updateWarnings();
    this.updateCalvingAudio();
    if (!this.complete && !this.failed && this.timeRemaining <= 0) this.endGame('time');
    this.tryComplete();

    const beam = createBeamState(
      this.physicsLevel,
      this.rays.some(ray => ray.alive && ray.nextCollimatorIndex > 0),
    );
    render(this.context, {
      level: this.level,
      time: this.reducedMotion ? Math.floor(this.time * 2) / 2 : this.time,
      rays: this.rays,
      effects: this.effects,
      player: this.player,
      collimators: this.rigs,
      beam,
      parallelism: this.alignmentReport,
      targetFeedback: this.targetFeedback,
      thermal: this.thermalState,
      aimAngle: this.getActiveRig().orientation,
      temperature: this.thermalState.progress,
      complete: this.complete,
      failed: this.failed,
      score: this.score,
      timeRemaining: this.timeRemaining,
      reducedMotion: this.reducedMotion,
    });
    this.syncTimer();
    requestAnimationFrame(this.boundFrame);
  }

  updateCalvingAudio() {
    const calving = getCalvingState(this.level, this.time);
    if (calving.warning && !this.wasCalvingWarning) this.audio.play('calving');
    if (calving.active && !this.wasCalvingActive) this.audio.play('ice-move');
    this.wasCalvingWarning = calving.warning;
    this.wasCalvingActive = Boolean(calving.active);
  }

  getActiveRig() {
    return this.rigs[this.activeRigIndex];
  }

  getRigPosition(rig) {
    return getCollimatorPosition(rig, this.time, this.thermalState);
  }

  selectRig(index) {
    if (index < 0 || index >= this.rigs.length) return;
    this.rigs.forEach((rig, rigIndex) => {
      rig.engaged = rigIndex === index;
    });
    this.activeRigIndex = index;
    this.aimAngle = this.getActiveRig().orientation;
    this.audio.play('adjust');
    this.syncInterface();
    this.updateAlignmentReport(true);
  }

  interact() {
    if (this.complete || this.failed) return;
    const nearby = this.player.nearby || findNearbyInteraction(
      this.player, this.level, this.time, this.thermalState,
    );
    if (!nearby) {
      this.elements.status.textContent = 'Move close to a marked object to interact.';
      return;
    }

    if (nearby.id === 'console') {
      if (this.rays.some(ray => ray.alive)) {
        this.elements.status.textContent = 'The console is tracking the beam already.';
      } else {
        this.fire();
      }
    } else if (nearby.id === 'collimator') {
      this.selectRig(nearby.rigIndex);
      this.elements.status.textContent = `${this.getActiveRig().label} engaged. Drag its dial or use Q/R to rotate.`;
    } else if (nearby.id === 'sample') {
      this.player.sampleCollected = true;
      this.player.nearby = null;
      this.audio.play('ice-move');
      this.elements.status.textContent = 'Ice sample logged. Compare the temperature phase with lens drift.';
    }
  }

  fire() {
    if (this.complete || this.failed || this.rays.some(ray => ray.alive)) return;
    this.volleyMisses = 0;
    this.volleyTargetPasses = 0;
    this.volleyIcebergHits = 0;
    this.rays = createVolley(this.physicsLevel, this.getActiveRig().actualOrientation, this.thermalState.progress);
    this.audio.play('beam');
    this.elements.status.textContent = 'Beam emitted. Watch each relay and the moving ice.';
    this.setActionButton('IN TRANSIT', true);
  }

  resolveRay(result) {
    if (result.type === 'unit-pass') {
      const rig = this.rigs.find(item => item.id === result.unitId);
      if (rig) rig.adjustmentPulse = 1;
      this.effects.push({ ...result, type: 'unit', age: 0 });
    } else if (result.type === 'target-pass' || result.type === 'hit') {
      this.registerTargetPass(result.targetId, result);
      this.volleyTargetPasses += 1;
      if (this.time - this.lastTargetSound > .16) {
        this.audio.play('target');
        this.lastTargetSound = this.time;
      }
      if (result.type === 'hit') {
        this.score = Math.min(this.level.scoreGoal, this.score + 1);
        this.elements.status.textContent = 'A complete ray passed every required aperture.';
      } else {
        const target = this.level.targets.find(item => item.id === result.targetId);
        this.elements.status.textContent = `${target.label} aperture passed. Keep the beam on course.`;
      }
    } else if (result.type === 'miss') {
      this.volleyMisses += 1;
      this.elements.status.textContent = `Beam clipped the ${result.targetId || 'target'} aperture. Adjust the exit angle.`;
    } else if (result.type === 'blocked') {
      if (String(result.obstacleId).includes('iceberg') || String(result.obstacleId).includes('calving')) {
        this.volleyIcebergHits += 1;
      }
      this.elements.status.textContent = 'An iceberg or optical housing intercepted a ray.';
    }

    if (result.x !== undefined && result.y !== undefined) {
      this.effects.push({ ...result, type: result.type, age: 0 });
    }
    this.syncObjectives();
    this.syncScore();
    if (!this.rays.some(ray => ray.alive)) this.resolveVolleyEnd();
  }

  registerTargetPass(targetId) {
    if (!(targetId in this.apertureProgress)) return;
    this.apertureProgress[targetId] = Math.min(
      this.level.scoreGoal,
      this.apertureProgress[targetId] + 1,
    );
    this.targetFeedback[targetId] = 1;
  }

  resolveVolleyEnd() {
    if (this.complete || this.failed) return;
    if (this.volleyMisses >= 3 && this.volleyTargetPasses === 0) {
      this.misalignmentStreak += 1;
      if (this.misalignmentStreak >= MISALIGNMENT_LIMIT) {
        this.stability -= 1;
        this.misalignmentStreak = 0;
        this.elements.status.textContent = `Alignment failure. Field stability: ${Math.max(0, this.stability)}/${MAX_STABILITY}.`;
      }
    } else if (this.volleyTargetPasses > 0) {
      this.misalignmentStreak = 0;
    }

    if (this.volleyIcebergHits >= 3) {
      this.stability -= 1;
      this.elements.status.textContent = `Calving ice disrupted the beam. Field stability: ${Math.max(0, this.stability)}/${MAX_STABILITY}.`;
    }
    if (this.stability <= 0) {
      this.endGame('stability');
      return;
    }
    this.setActionButton('FIRE BEAM', false);
    this.syncInterface();
  }

  setAimAngle(angle, updateSlider = true) {
    const rig = this.getActiveRig();
    rig.orientation = Math.max(-ANGLE_LIMIT, Math.min(ANGLE_LIMIT, angle));
    rig.adjustmentPulse = 1;
    this.aimAngle = rig.orientation;
    if (updateSlider) this.elements.angle.value = String(this.aimAngle * 180 / Math.PI);
    this.elements.angleReadout.textContent = `${(this.aimAngle * 180 / Math.PI).toFixed(1)}°`;
    this.playAdjustSound();
    this.updateAlignmentReport(true);
  }

  setAlignment(alignment) {
    const rig = this.getActiveRig();
    rig.alignment = Math.max(.55, Math.min(1, alignment));
    rig.adjustmentPulse = 1;
    this.elements.focusReadout.textContent = `${Math.round(rig.alignment * 100)}%`;
    this.playAdjustSound();
    this.updateAlignmentReport(true);
  }

  playAdjustSound() {
    if (this.time - this.lastAdjustSound < .15) return;
    this.audio.play('adjust');
    this.lastAdjustSound = this.time;
  }

  updateAlignmentReport(showFeedback) {
    const previous = this.alignmentReport;
    this.physicsLevel = this.createPhysicsLevel();
    this.alignmentReport = analyzeParallelism(this.physicsLevel);
    this.syncAlignment(this.alignmentReport);
    if (!showFeedback || !previous) return;
    if (!previous.parallel && this.alignmentReport.parallel) {
      this.audio.play('target');
      this.elements.status.textContent = this.alignmentReport.onTarget
        ? 'Parallel rays aligned with the exit aperture.'
        : 'Rays are parallel. Rotate the relay unit toward the exit.';
    } else if (previous.parallel && !this.alignmentReport.parallel) {
      this.elements.status.textContent = 'Thermal drift separated the rays. Retune the active rig.';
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

  syncObjectives() {
    const targets = this.level.targets;
    const completed = targets.filter(target => this.apertureProgress[target.id] >= this.level.scoreGoal).length;
    const minimumHits = Math.min(...targets.map(target => this.apertureProgress[target.id]));
    const progress = Math.round(Math.min(1, minimumHits / this.level.scoreGoal) * 100);
    this.elements.targetProgress.style.width = `${progress}%`;
    this.elements.targetProgress.parentElement.setAttribute('aria-valuenow', String(progress));
    this.elements.targetProgressValue.textContent = `${completed} / ${targets.length}`;
    this.elements.objectiveText.textContent = this.level.objective;
  }

  syncScore() {
    this.elements.score.textContent = String(this.score).padStart(2, '0');
    this.elements.scoreGoal.textContent = `/ ${String(this.level.scoreGoal).padStart(2, '0')}`;
  }

  updateTemperature() {
    const state = this.thermalState;
    this.elements.temperature.textContent = `${state.temperature.toFixed(1).replace('-', '−')}°`;
    this.elements.temperaturePhase.textContent = state.phase;
    this.elements.temperaturePhase.dataset.phase = state.phase.toLowerCase();
    const fill = `${Math.round(state.progress * 100)}%`;
    this.elements.temperatureFill.style.width = fill;
    this.elements.temperatureFill.nextElementSibling.style.left = fill;
    this.elements.thermal.value = String(Math.round(this.thermalCompensation * 100));
    this.elements.thermalReadout.textContent = `${Math.round(this.thermalCompensation * 100)}%`;
  }

  updateWarnings() {
    const messages = [];
    if (this.timeRemaining <= 20) messages.push(`LOW TIME · ${Math.ceil(this.timeRemaining)}s`);
    const calving = getCalvingState(this.level, this.time);
    if (calving.warning) {
      messages.push(`CALVING ALERT · ICEBERG IN ${calving.secondsToSpawn.toFixed(1)}s`);
    } else if (calving.active) {
      messages.push('MOVING ICEBERG IN THE FJORD');
    }
    if (this.thermalState.alignmentPenalty > .02) messages.push('THERMAL DRIFT · COMPENSATE LENS ALIGNMENT');
    this.elements.warning.hidden = messages.length === 0;
    this.elements.warning.textContent = messages.join('  ·  ');
    this.elements.warning.classList.toggle('is-danger', this.timeRemaining <= 20 || this.volleyIcebergHits > 0);
  }

  syncTimer() {
    const seconds = Math.ceil(this.timeRemaining);
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    this.elements.timer.textContent = `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
    this.elements.timer.classList.toggle('is-low', this.timeRemaining <= 20);
    this.elements.stability.textContent = `${Math.max(0, this.stability)} / ${MAX_STABILITY}`;
  }

  tryComplete() {
    if (this.complete || this.failed || this.score < this.level.scoreGoal) return;
    const allTargetsReady = this.level.targets.every(
      target => this.apertureProgress[target.id] >= this.level.scoreGoal,
    );
    if (allTargetsReady && this.alignmentReport.parallel && this.alignmentReport.onTarget) this.finishLevel();
  }

  finishLevel() {
    if (this.complete) return;
    this.complete = true;
    this.audio.play('victory');
    this.elements.status.textContent = this.levelIndex === LEVELS.length - 1
      ? 'Field study complete. Every relay and exit aperture is aligned.'
      : 'Tutorial channel aligned. The advanced fjord is ready.';
    this.setActionButton(this.levelIndex < LEVELS.length - 1 ? 'NEXT LEVEL' : 'REPLAY LEVEL', false);
    if (this.level.id === 1) {
      localStorage.setItem('fjord-collimator-level-two-unlocked', 'true');
      window.dispatchEvent(new CustomEvent('fjord:level-complete', { detail: { levelId: 1 } }));
    }
    this.syncInterface();
  }

  endGame(reason) {
    if (this.failed || this.complete) return;
    this.failed = true;
    this.rays = [];
    this.audio.play('gameover');
    this.elements.status.textContent = reason === 'time'
      ? 'Time expired. Restart the level and try a cleaner alignment.'
      : 'Field stability lost. Restart and retune the optical units.';
    this.setActionButton('RESTART LEVEL', false);
    this.syncInterface();
  }

  nextLevel() {
    if (this.levelIndex >= LEVELS.length - 1) return;
    this.levelIndex += 1;
    this.startLevel();
  }

  restartLevel() {
    this.startLevel();
  }

  startLevel() {
    this.level = LEVELS[this.levelIndex];
    this.time = 0;
    this.lastFrame = 0;
    this.thermalCompensation = .35;
    this.thermalState = getThermalState(0, this.level.thermal, this.thermalCompensation);
    this.rigs = this.createRigs();
    this.activeRigIndex = 0;
    this.rigs[0].engaged = true;
    this.aimAngle = this.rigs[0].orientation;
    this.player = createPlayer(this.level);
    this.keys.clear();
    this.rays = [];
    this.effects = [];
    this.targetFeedback = {};
    this.apertureProgress = this.createApertureProgress();
    this.score = 0;
    this.timeRemaining = this.level.timeLimit;
    this.stability = MAX_STABILITY;
    this.misalignmentStreak = 0;
    this.volleyMisses = 0;
    this.volleyTargetPasses = 0;
    this.volleyIcebergHits = 0;
    this.complete = false;
    this.failed = false;
    this.draggingRigIndex = -1;
    this.lastThermalPhase = this.thermalState.phase;
    this.wasCalvingWarning = false;
    this.wasCalvingActive = false;
    this.physicsLevel = this.createPhysicsLevel();
    this.alignmentReport = analyzeParallelism(this.physicsLevel);
    this.elements.status.textContent = this.level.id === 1
      ? 'Tutorial: engage the rig, focus the lenses, then guide a pulse through both apertures.'
      : 'Coordinate both rigs, compensate for thermal drift, and time the calving ice.';
    this.setActionButton('FIRE BEAM', false);
    this.syncInterface();
  }

  setActionButton(label, disabled) {
    this.elements.fire.disabled = disabled;
    this.elements.fire.innerHTML = label === 'FIRE BEAM'
      ? '<span class="button-icon" aria-hidden="true">↗</span> FIRE BEAM'
      : label;
    this.elements.fire.setAttribute('aria-label', label);
  }

  syncInterface() {
    this.elements.levelName.textContent = `LEVEL 0${this.level.id}`;
    this.elements.levelTitle.textContent = this.level.title;
    this.elements.angleLabel.textContent = `RIG 0${this.activeRigIndex + 1} ALIGNMENT`;
    this.elements.angle.value = String(this.aimAngle * 180 / Math.PI);
    this.elements.angleReadout.textContent = `${(this.aimAngle * 180 / Math.PI).toFixed(1)}°`;
    this.elements.focus.value = String(Math.round(this.getActiveRig().alignment * 100));
    this.elements.focusReadout.textContent = `${Math.round(this.getActiveRig().alignment * 100)}%`;
    this.elements.thermal.value = String(Math.round(this.thermalCompensation * 100));
    this.elements.thermalReadout.textContent = `${Math.round(this.thermalCompensation * 100)}%`;
    this.elements.stability.textContent = `${Math.max(0, this.stability)} / ${MAX_STABILITY}`;
    this.syncScore();
    this.syncObjectives();
    this.syncTimer();
    this.syncAlignment(this.alignmentReport);
  }

  pointerDown(event) {
    const point = this.pointerPosition(event);
    let nearestIndex = -1;
    let nearestDistance = 56;
    this.rigs.forEach((rig, index) => {
      const position = this.getRigPosition(rig);
      const distance = Math.hypot(point.x - position.x, point.y - position.y);
      if (distance <= nearestDistance) {
        nearestIndex = index;
        nearestDistance = distance;
      }
    });
    if (nearestIndex >= 0) {
      this.selectRig(nearestIndex);
      this.draggingRigIndex = nearestIndex;
      this.canvas.setPointerCapture(event.pointerId);
      this.updateDialFromPoint(point);
    }
  }

  pointerMove(event) {
    if (this.draggingRigIndex < 0) return;
    if (this.activeRigIndex !== this.draggingRigIndex) this.selectRig(this.draggingRigIndex);
    this.updateDialFromPoint(this.pointerPosition(event));
  }

  updateDialFromPoint(point) {
    const position = this.getRigPosition(this.getActiveRig());
    this.setAimAngle(Math.atan2(point.y - position.y, point.x - position.x));
  }

  stopDragging() {
    this.draggingRigIndex = -1;
  }

  pointerPosition(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * WORLD.width / rect.width,
      y: (event.clientY - rect.top) * WORLD.height / rect.height,
    };
  }
}
