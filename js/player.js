import { FLOATING_FLOES, PLAYER_INTERACTIONS, PLAYER_START, STATIC_SOLIDS } from './levels.js';
import { getIcebergPosition } from './physics.js';

const MOVE_SPEED = 158;
const HALF_WIDTH = 6;
const HALF_HEIGHT = 5;
const WORLD_BOUNDS = { left: 24, right: 776, top: 76, bottom: 472 };

export function createPlayer() {
  return {
    x: PLAYER_START.x,
    y: PLAYER_START.y,
    facing: 'down',
    moving: false,
    walkTime: 0,
    sampleCollected: false,
    nearby: null,
  };
}

export function updatePlayer(player, keys, dt, level, time) {
  let dx = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
  let dy = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'));
  player.moving = dx !== 0 || dy !== 0;

  if (player.moving) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    if (Math.abs(dx) > Math.abs(dy)) player.facing = dx < 0 ? 'left' : 'right';
    else player.facing = dy < 0 ? 'up' : 'down';

    const moveX = dx * MOVE_SPEED * dt;
    const moveY = dy * MOVE_SPEED * dt;
    if (canOccupy(player.x + moveX, player.y, level, time)) player.x += moveX;
    if (canOccupy(player.x, player.y + moveY, level, time)) player.y += moveY;
    player.walkTime += dt * 10;
  } else {
    player.walkTime = 0;
  }

  player.nearby = findNearbyInteraction(player, level, time);
}

export function findNearbyInteraction(player, level, time) {
  let nearest = null;
  let nearestDistance = Infinity;

  for (const interaction of PLAYER_INTERACTIONS) {
    if (interaction.id === 'sample' && player.sampleCollected) continue;
    const point = interaction.id === 'sample'
      ? getFloePosition(FLOATING_FLOES[0], time, -29)
      : interaction;
    const distance = Math.hypot(player.x - point.x, player.y - point.y);
    if (distance <= interaction.radius && distance < nearestDistance) {
      nearest = interaction;
      nearestDistance = distance;
    }
  }

  return nearest;
}

function canOccupy(x, feetY, level, time) {
  const left = x - HALF_WIDTH;
  const right = x + HALF_WIDTH;
  const top = feetY - HALF_HEIGHT * 2;
  const bottom = feetY;
  if (
    left < WORLD_BOUNDS.left ||
    right > WORLD_BOUNDS.right ||
    top < WORLD_BOUNDS.top ||
    bottom > WORLD_BOUNDS.bottom
  ) return false;

  const solids = [...STATIC_SOLIDS];
  const iceberg = getIcebergPosition(level.iceberg, time);
  solids.push({
    x: iceberg.x,
    y: iceberg.y,
    width: level.iceberg.width,
    height: level.iceberg.height,
  });
  for (const floe of FLOATING_FLOES) {
    const position = getFloePosition(floe, time);
    solids.push({
      x: position.x,
      y: position.y,
      width: 54 * floe.scale,
      height: 20 * floe.scale,
    });
  }

  return !solids.some(solid =>
    right > solid.x - solid.width / 2 &&
    left < solid.x + solid.width / 2 &&
    bottom > solid.y - solid.height / 2 &&
    top < solid.y + solid.height / 2
  );
}

function getFloePosition(floe, time, offsetY = 0) {
  return {
    x: floe.x,
    y: floe.y + Math.sin(time * 0.7 + floe.phase) * 2 + offsetY,
  };
}
