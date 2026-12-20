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
    nextTargetIndex: 0,
    targetPasses: [],
    aimAngle,
    thermalPhase,
    level,
  }));
}

export function analyzeParallelism(level, orientation, alignment) {
  const effectiveAlignment = Math.max(0, Math.min(1, alignment));
  const optic = level.collimator;
  const distanceToOptic = optic.x - EMITTER.x;
  const distanceToTarget = level.aperture.x - optic.x;
  const rays = RAY_ANGLES.map(incomingAngle => {
    const originY = EMITTER.y + Math.tan(incomingAngle) * distanceToOptic;
    const outgoingAngle = orientation + incomingAngle * (1 - effectiveAlignment);
    return {
      incomingAngle,
      outgoingAngle,
      originY,
      targetY: originY + Math.tan(outgoingAngle) * distanceToTarget,
    };
  });
  const angles = rays.map(ray => ray.outgoingAngle);
  const angleSpread = Math.max(...angles) - Math.min(...angles);
  const intercepts = rays.map(ray => ray.targetY);
  const gaps = intercepts.slice(1).map((intercept, index) => intercept - intercepts[index]);
  const averageSpacing = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const spacingError = Math.max(...gaps.map(gap => Math.abs(gap - averageSpacing)));
  const apertureAngle = Math.atan2(level.aperture.y - optic.y, level.aperture.x - optic.x);
  const aimError = Math.abs(Math.atan2(Math.sin(orientation - apertureAngle), Math.cos(orientation - apertureAngle)));
  const angleSpreadDegrees = angleSpread * 180 / Math.PI;
  const aimErrorDegrees = aimError * 180 / Math.PI;
  const progress = Math.max(0, Math.min(100, (1 - angleSpread / INITIAL_ANGLE_SPREAD) * 100));
  const parallel = angleSpreadDegrees <= 1.2 && spacingError <= 2;

  return {
    rays,
    angleSpreadDegrees,
    averageSpacing,
    spacingError,
    aimErrorDegrees,
    progress,
    parallel,
    onTarget: aimErrorDegrees <= 0.8,
  };
}

export function createBeamState(level, collimator, time, active) {
  const report = analyzeParallelism(level, collimator.orientation, collimator.alignment, time);
  const position = level.collimator;
  const meanTargetY = report.rays.reduce((sum, ray) => sum + ray.targetY, 0) / report.rays.length;
  return {
    angle: collimator.orientation,
    direction: { x: Math.cos(collimator.orientation), y: Math.sin(collimator.orientation) },
    origin: { x: position.x + 12, y: position.y },
    target: { x: level.aperture.x, y: meanTargetY },
    width: Math.max(...report.rays.map(ray => ray.targetY)) - Math.min(...report.rays.map(ray => ray.targetY)),
    intensity: Math.min(1, 0.3 + collimator.alignment * 0.7),
    active,
    particles: active ? 16 : 0,
    report,
  };
}

export function getIcebergPosition(iceberg, time) {
  return {
    x: iceberg.x,
    y: iceberg.baseY + Math.sin(time * iceberg.speed + iceberg.phase) * iceberg.amplitude,
  };
}

export function stepRay(ray, dt, level, time) {
  if (!ray.alive) return null;

  const previousX = ray.x;
  const previousY = ray.y;
  ray.trail.push({ x: ray.x, y: ray.y });
  if (ray.trail.length > 10) ray.trail.shift();

  ray.x += ray.vx * dt;
  ray.y += ray.vy * dt;

  if (!ray.passedOptic && previousX < level.collimator.x && ray.x >= level.collimator.x) {
    const crossingRatio = (level.collimator.x - previousX) / (ray.x - previousX);
    ray.y = previousY + (ray.y - previousY) * crossingRatio;
    const efficiency = level.collimator.efficiency;
    const spread = ray.incomingAngle * (1 - efficiency);
    const outgoingAngle = ray.aimAngle + spread;
    const speed = Math.hypot(ray.vx, ray.vy);
    ray.vx = Math.cos(outgoingAngle) * speed;
    ray.vy = Math.sin(outgoingAngle) * speed;
    ray.passedOptic = true;
    ray.x = level.collimator.x;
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

  const iceberg = getIcebergPosition(level.iceberg, time);
  if (
    ray.passedOptic &&
    ray.x >= iceberg.x - level.iceberg.width / 2 &&
    ray.x <= iceberg.x + level.iceberg.width / 2 &&
    ray.y >= iceberg.y - level.iceberg.height / 2 - COLLISION_PADDING &&
    ray.y <= iceberg.y + level.iceberg.height / 2 + COLLISION_PADDING
  ) {
    ray.alive = false;
    return { type: 'blocked' };
  }

  if (ray.y < 12 || ray.y > 488 || ray.x > 790) {
    ray.alive = false;
    return { type: 'miss', x: ray.x, y: ray.y };
  }

  return null;
}
