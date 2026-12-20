import {
  ENVIRONMENT_SOLIDS,
  FLOATING_FLOES,
  getCollimatorPosition,
  PLAYER_INTERACTIONS,
  PLAYER_START,
  STATIC_SOLIDS,
} from './levels.js';

import { getIcebergPositions } from './physics.js';

const MOVE_SPEED = 158;
const HALF_WIDTH = 6;
const HALF_HEIGHT = 5;
const WORLD_BOUNDS = { left: 24, right: 776, top: 76, bottom: 472 };

export function createPlayer(level) {
  return {
    x: level.playerStart.x,
    y: level.playerStart.y,
    facing: 'down',
    moving: false,
    walkTime: 0,
    sampleCollected: false,
    nearby: null,
  };
}

export function updatePlayer(player, keys, dt, level, time, thermal) {
  let dx = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
  let dy = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'));
  player.moving = dx !== 0 || dy !== 0;

  if (player.moving) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    if (Math.abs(dx) > Math.abs(dy)) player.facing = dx < 0 ? 'left' : 'right';
    else player.facing = dy < 0 ? 'up' : 'down';

    let moveX = dx * MOVE_SPEED * dt;
    let moveY = dy * MOVE_SPEED * dt;
    const steps = Math.max(1, Math.ceil(Math.hypot(moveX, moveY) / 4));
    for (let step = 0; step < steps; step += 1) {
      if (moveX && canOccupy(player.x + moveX / steps, player.y, level, time, thermal)) {
        player.x += moveX / steps;
      } else {
        moveX = 0;
      }
      if (moveY && canOccupy(player.x, player.y + moveY / steps, level, time, thermal)) {
        player.y += moveY / steps;
      } else {
        moveY = 0;
      }
    }
    player.walkTime += dt * 10;
  } else {
    player.walkTime = 0;
  }

  player.nearby = findNearbyInteraction(player, level, time, thermal);
}

export function findNearbyInteraction(player, level, time, thermal) {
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

  const units = [level.collimator, ...(level.additionalCollimators || [])];
  units.forEach((unit, rigIndex) => {
    const position = getCollimatorPosition({
      position: { x: unit.x, y: unit.y },
      platform: unit.platform,
      thermal,
    }, time);
    const point = { x: position.x, y: position.y + 60 };
    const distance = Math.hypot(player.x - point.x, player.y - point.y);
    if (distance <= 48 && distance < nearestDistance) {
      nearest = {
        id: 'collimator',
        rigIndex,
        x: point.x,
        y: point.y,
        radius: 48,
        label: unit.label || `RIG ${rigIndex + 1}`,
      };
      nearestDistance = distance;
    }
  });

  return nearest;
}

function canOccupy(x, feetY, level, time, thermal) {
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

  const solids = [...ENVIRONMENT_SOLIDS, ...STATIC_SOLIDS];
  const units = [level.collimator, ...(level.additionalCollimators || [])];
  for (const unit of units) {
    const rigPosition = getCollimatorPosition({
      position: { x: unit.x, y: unit.y },
      platform: unit.platform,
      thermal,
    }, time);
    solids.push({
      x: rigPosition.x,
      y: rigPosition.y,
      width: 28,
      height: 60,
    });
    if (unit.platform) {
      const platform = unit.platform;
      solids.push({
        x: rigPosition.x,
        y: rigPosition.y + platform.y - unit.y,
        width: platform.width,
        height: platform.height,
      });
    }
  }
  for (const iceberg of getIcebergPositions(level, time)) {
    solids.push({
      x: iceberg.x,
      y: iceberg.y,
      width: iceberg.width,
      height: iceberg.height,
    });
  }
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
