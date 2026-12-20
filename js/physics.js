const RAY_ANGLES = [-0.105, -0.052, 0, 0.052, 0.105];
const RAY_SPEED = 430;
const EMITTER = { x: 86, y: 250 };
const COLLISION_PADDING = 2;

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
    aimAngle,
    thermalPhase,
    level,
  }));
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
  ray.trail.push({ x: ray.x, y: ray.y });
  if (ray.trail.length > 10) ray.trail.shift();

  ray.x += ray.vx * dt;
  ray.y += ray.vy * dt;

  if (!ray.passedOptic && previousX < level.collimator.x && ray.x >= level.collimator.x) {
    const heat = Math.abs(Math.sin(time * 0.28));
    const efficiency = level.collimator.efficiency * (0.91 + 0.09 * heat);
    const spread = ray.incomingAngle * (1 - efficiency);
    const outgoingAngle = ray.aimAngle + spread;
    const speed = Math.hypot(ray.vx, ray.vy);
    ray.vx = Math.cos(outgoingAngle) * speed;
    ray.vy = Math.sin(outgoingAngle) * speed;
    ray.passedOptic = true;
    ray.x = level.collimator.x;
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

  if (ray.x >= level.aperture.x) {
    ray.alive = false;
    return Math.abs(ray.y - level.aperture.y) <= level.aperture.height / 2
      ? { type: 'hit', x: level.aperture.x, y: ray.y }
      : { type: 'miss', x: level.aperture.x, y: ray.y };
  }

  if (ray.y < 12 || ray.y > 488 || ray.x > 790) {
    ray.alive = false;
    return { type: 'miss', x: ray.x, y: ray.y };
  }

  return null;
}
