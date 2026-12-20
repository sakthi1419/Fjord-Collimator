const RAY_ANGLES = [-0.105, -0.052, 0, 0.052, 0.105];
const RAY_SPEED = 430;
const EMITTER = { x: 86, y: 250 };
const COLLISION_PADDING = 2;
const INITIAL_ANGLE_SPREAD = RAY_ANGLES[RAY_ANGLES.length - 1] - RAY_ANGLES[0];

export function getThermalState(time, settings, compensation = 0) {
  const cycleSpeed = settings.cycleSpeed ?? 0.28;
  const cycleOffset = settings.cycleOffset ?? 0.8;
  const progress = (Math.sin(time * cycleSpeed - cycleOffset) + 1) / 2;
  const delta = (progress - 0.5) * 2 * (1 - Math.max(0, Math.min(1, compensation)));
  return {
    temperature: settings.minTemperature + progress * (settings.maxTemperature - settings.minTemperature),
    progress,
    phase: progress >= 0.5 ? 'EXPANSION' : 'CONTRACTION',
    displacementX: delta * (settings.platformShiftX ?? 1.5),
    displacementY: delta * (settings.platformShiftY ?? 2.5),
    lensSpacing: (settings.baseLensSpacing ?? 12) + delta * (settings.maxLensSpacing ?? 3),
    orientationDrift: delta * (settings.mechanicalDrift ?? 0.012),
    alignmentPenalty: Math.abs(delta) * (settings.alignmentPenalty ?? 0.035),
  };
}

export function createVolley(level, aimAngle, thermalPhase) {
  return RAY_ANGLES.map((angle, index) => ({
    x: EMITTER.x,
    y: EMITTER.y,
    vx: Math.cos(angle) * RAY_SPEED,
    vy: Math.sin(angle) * RAY_SPEED,
    incomingAngle: angle,
    passedOptic: false,
    colorIndex: index,
    alive: true,
    trail: [],
    nextCollimatorIndex: 0,
    nextTargetIndex: 0,
    targetPasses: [],
    aimAngle,
    thermalPhase,
    level,
  }));
}

export function analyzeParallelism(level) {
  const units = level.collimators || [{
    ...level.collimator,
    orientation: level.collimator.orientation || 0,
    efficiency: level.collimator.efficiency,
  }];
  const finalUnit = units[units.length - 1];
  const rays = RAY_ANGLES.map(incomingAngle => {
    let x = EMITTER.x;
    let y = EMITTER.y;
    let outgoingAngle = incomingAngle;
    let captured = true;
    const segments = [];
    for (const unit of units) {
      const crossingY = y + Math.tan(outgoingAngle) * (unit.x - x);
      segments.push({ x, y, toX: unit.x, toY: crossingY, angle: outgoingAngle, unitId: unit.id });
      if (Math.abs(crossingY - unit.y) > (unit.inputRadius || 52)) captured = false;
      outgoingAngle = unit.orientation + incomingAngle * (1 - unit.efficiency);
      x = unit.x;
      y = crossingY;
    }
    const originY = y;
    const targetY = originY + Math.tan(outgoingAngle) * (level.aperture.x - x);
    segments.push({ x, y, toX: level.aperture.x, toY: targetY, angle: outgoingAngle });
    return {
      incomingAngle,
      outgoingAngle,
      originY,
      targetY,
      segments,
      captured,
    };
  });
  const angles = rays.map(ray => ray.outgoingAngle);
  const angleSpread = Math.max(...angles) - Math.min(...angles);
  const intercepts = rays.map(ray => ray.targetY);
  const gaps = intercepts.slice(1).map((intercept, index) => intercept - intercepts[index]);
  const averageSpacing = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const spacingError = Math.max(...gaps.map(gap => Math.abs(gap - averageSpacing)));
  const meanOriginY = rays.reduce((sum, ray) => sum + ray.originY, 0) / rays.length;
  const apertureAngle = Math.atan2(level.aperture.y - meanOriginY, level.aperture.x - finalUnit.x);
  const aimError = Math.abs(Math.atan2(Math.sin(finalUnit.orientation - apertureAngle), Math.cos(finalUnit.orientation - apertureAngle)));
  const angleSpreadDegrees = angleSpread * 180 / Math.PI;
  const aimErrorDegrees = aimError * 180 / Math.PI;
  const progress = Math.max(0, Math.min(100, (1 - angleSpread / INITIAL_ANGLE_SPREAD) * 100));
  const parallel = angleSpreadDegrees <= 1.2 && spacingError <= 2 && rays.every(ray => ray.captured);

  return {
    rays,
    angleSpreadDegrees,
    averageSpacing,
    spacingError,
    aimErrorDegrees,
    progress,
    parallel,
    onTarget: aimErrorDegrees <= 0.8,
    unitCount: units.length,
    allCaptured: rays.every(ray => ray.captured),
  };
}

export function createBeamState(level, active) {
  const units = level.collimators || [level.collimator];
  const finalUnit = units[units.length - 1];
  const report = analyzeParallelism(level);
  const position = finalUnit;
  const meanTargetY = report.rays.reduce((sum, ray) => sum + ray.targetY, 0) / report.rays.length;
  return {
    angle: finalUnit.orientation,
    direction: { x: Math.cos(finalUnit.orientation), y: Math.sin(finalUnit.orientation) },
    origin: { x: position.x + 12, y: position.y },
    target: { x: level.aperture.x, y: meanTargetY },
    width: Math.max(...report.rays.map(ray => ray.targetY)) - Math.min(...report.rays.map(ray => ray.targetY)),
    intensity: Math.min(1, 0.3 + finalUnit.efficiency * 0.7),
    active,
    particles: active ? 16 : 0,
    report,
    units,
  };
}

export function getIcebergPosition(iceberg, time) {
  return {
    x: iceberg.x,
    y: iceberg.baseY + Math.sin(time * iceberg.speed + iceberg.phase) * iceberg.amplitude,
  };
}

export function getCalvingState(level, time) {
  if (!level.calving || level.calving.events.length === 0) {
    return { warning: false, secondsToSpawn: 0, active: null };
  }
  const { warningDuration, travelDuration, restDuration, events } = level.calving;
  const cycleDuration = warningDuration + travelDuration + restDuration;
  const cycle = Math.floor(time / cycleDuration);
  const elapsed = time % cycleDuration;
  const event = events[cycle % events.length];
  if (elapsed < warningDuration) {
    return {
      warning: true,
      secondsToSpawn: warningDuration - elapsed,
      event,
      active: null,
    };
  }
  if (elapsed < warningDuration + travelDuration) {
    const progress = (elapsed - warningDuration) / travelDuration;
    return {
      warning: false,
      secondsToSpawn: 0,
      event,
      active: {
        id: event.id,
        x: event.spawnX + (event.endX - event.spawnX) * progress,
        y: event.spawnY + (event.endY - event.spawnY) * progress +
          Math.sin(progress * Math.PI * 2 + event.phase) * event.bobAmplitude,
        width: event.width,
        height: event.height,
        calving: true,
      },
    };
  }
  return {
    warning: false,
    secondsToSpawn: cycleDuration - elapsed + warningDuration,
    event: events[(cycle + 1) % events.length],
    active: null,
  };
}

export function getIcebergPositions(level, time) {
  const background = {
    id: 'moving-iceberg',
    ...getIcebergPosition(level.iceberg, time),
    width: level.iceberg.width,
    height: level.iceberg.height,
  };
  const calving = getCalvingState(level, time);
  return calving.active ? [background, calving.active] : [background];
}

export function stepRay(ray, dt, level, time) {
  if (!ray.alive) return null;

  const previousX = ray.x;
  const previousY = ray.y;
  ray.trail.push({ x: ray.x, y: ray.y });
  if (ray.trail.length > 10) ray.trail.shift();

  ray.x += ray.vx * dt;
  ray.y += ray.vy * dt;

  const units = level.collimators || [level.collimator];
  const unit = units[ray.nextCollimatorIndex];
  if (unit && previousX < unit.x && ray.x >= unit.x) {
    const crossingRatio = (unit.x - previousX) / (ray.x - previousX);
    ray.y = previousY + (ray.y - previousY) * crossingRatio;
    if (Math.abs(ray.y - unit.y) > (unit.inputRadius || 52)) {
      ray.alive = false;
      return { type: 'blocked', x: unit.x, y: ray.y, obstacleId: unit.id };
    }
    const outgoingAngle = unit.orientation + ray.incomingAngle * (1 - unit.efficiency);
    const speed = Math.hypot(ray.vx, ray.vy);
    ray.vx = Math.cos(outgoingAngle) * speed;
    ray.vy = Math.sin(outgoingAngle) * speed;
    ray.nextCollimatorIndex += 1;
    ray.passedOptic = ray.nextCollimatorIndex >= units.length;
    ray.x = unit.x;
    ray.targetPasses.push(unit.id);
    return { type: 'unit-pass', x: unit.x, y: ray.y, unitId: unit.id };
  }

  const icebergsNow = getIcebergPositions(level, time);
  const icebergsBefore = getIcebergPositions(level, Math.max(0, time - dt));
  const obstacles = [...(level.beamObstacles || [])];
  for (const iceberg of icebergsNow) {
    const previous = icebergsBefore.find(item => item.id === iceberg.id) || iceberg;
    obstacles.push({
      ...iceberg,
      y: (iceberg.y + previous.y) / 2,
      height: iceberg.height + Math.abs(iceberg.y - previous.y),
    });
  }
  if (ray.nextCollimatorIndex > 0) {
    for (const obstacle of obstacles) {
      if (segmentIntersectsRect(
        previousX, previousY, ray.x, ray.y,
        obstacle.x - obstacle.width / 2 - COLLISION_PADDING,
        obstacle.y - obstacle.height / 2 - COLLISION_PADDING,
        obstacle.width + COLLISION_PADDING * 2,
        obstacle.height + COLLISION_PADDING * 2,
      )) {
        ray.alive = false;
        return { type: 'blocked', x: ray.x, y: ray.y, obstacleId: obstacle.id };
      }
    }
  }

  const targets = level.targets || [{
    id: 'exit',
    type: 'rect',
    x: level.aperture.x,
    y: level.aperture.y,
    height: level.aperture.height,
  }];
  const target = targets[ray.nextTargetIndex];
  if (target && ray.x >= target.x) {
    const crossingRatio = previousX < target.x
      ? (target.x - previousX) / (ray.x - previousX)
      : 1;
    const crossingY = previousY + (ray.y - previousY) * crossingRatio;
    const inAperture = target.type === 'circle'
      ? Math.abs(crossingY - target.y) <= target.radius
      : Math.abs(crossingY - target.y) <= target.height / 2;
    if (!inAperture) {
      ray.alive = false;
      return { type: 'miss', x: target.x, y: crossingY, targetId: target.id };
    }

    ray.targetPasses.push(target.id);
    ray.nextTargetIndex += 1;
    if (ray.nextTargetIndex === targets.length) {
      ray.alive = false;
      return { type: 'hit', x: target.x, y: crossingY, targetId: target.id };
    }
    return { type: 'target-pass', x: target.x, y: crossingY, targetId: target.id };
  }

  if (ray.y < 12 || ray.y > 488 || ray.x > 790) {
    ray.alive = false;
    return { type: 'miss', x: ray.x, y: ray.y };
  }

  return null;
}

function segmentIntersectsRect(x1, y1, x2, y2, left, top, width, height) {
  let tMin = 0;
  let tMax = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const axes = [
    [-dx, x1 - left],
    [dx, left + width - x1],
    [-dy, y1 - top],
    [dy, top + height - y1],
  ];
  for (const [direction, distance] of axes) {
    if (Math.abs(direction) < Number.EPSILON) {
      if (distance < 0) return false;
      continue;
    }
    const ratio = distance / direction;
    if (direction < 0) tMin = Math.max(tMin, ratio);
    else tMax = Math.min(tMax, ratio);
    if (tMin > tMax) return false;
  }
  return true;
}
