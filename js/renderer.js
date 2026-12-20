import { FLOATING_FLOES, getCollimatorPosition, WORLD } from './levels.js';
import { getCalvingState, getIcebergPositions } from './physics.js';

const RAY_COLORS = ['#7df5df', '#b4fff0', '#f7fff0', '#a8dfff', '#76c9f3'];
const PIXEL_SCALE = 2;
const pixelCanvas = document.createElement('canvas');
pixelCanvas.width = WORLD.width / PIXEL_SCALE;
pixelCanvas.height = WORLD.height / PIXEL_SCALE;
const pixelContext = pixelCanvas.getContext('2d');
const SNOW = Array.from({ length: 86 }, (_, index) => ({
  x: (index * 197 + 31) % WORLD.width,
  y: (index * 113 + 17) % WORLD.height,
  size: 1 + (index % 3),
  phase: index * 0.7,
  drift: (index % 5 - 2) * 1.3,
}));

export function configureCanvas(canvas, context) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(WORLD.width * dpr);
  canvas.height = Math.round(WORLD.height * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function render(context, state) {
  const {
    level, time, rays, effects, aimAngle, temperature, player, collimators = [],
    beam, parallelism, targetFeedback, thermal, reducedMotion,
  } = state;
  pixelContext.setTransform(1 / PIXEL_SCALE, 0, 0, 1 / PIXEL_SCALE, 0, 0);
  pixelContext.clearRect(0, 0, WORLD.width, WORLD.height);
  drawBackdrop(pixelContext, time, level.environment);
  drawMountainLayers(pixelContext);
  drawFjord(pixelContext, time, player, level.environment);
  drawSnowfall(pixelContext, time, level.environment, reducedMotion);
  drawTrack(pixelContext);
  drawParallelGuides(pixelContext, beam, parallelism);
  drawApertures(pixelContext, level.targets, targetFeedback);
  drawEmitter(pixelContext);
  drawRigLinks(pixelContext, collimators, time, parallelism);
  for (const rig of collimators) drawCollimatorPlatform(pixelContext, rig, time);
  for (const rig of collimators) drawCollimator(pixelContext, rig, time, thermal);
  for (const iceberg of getIcebergPositions(level, time)) drawIceberg(pixelContext, iceberg);
  drawCalvingWarning(pixelContext, getCalvingState(level, time), time);
  drawBeam(pixelContext, beam, parallelism, time);
  drawControlConsole(pixelContext);
  if (player) drawPlayer(pixelContext, player);
  drawRays(pixelContext, rays);
  drawEffects(pixelContext, effects);
  drawLabels(pixelContext, level, thermal, aimAngle);
  drawOverlay(pixelContext, state);

  context.save();
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, WORLD.width, WORLD.height);
  context.drawImage(pixelCanvas, 0, 0, WORLD.width, WORLD.height);
  context.restore();
}

function drawBackdrop(ctx, time, environment) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, '#102e43');
  gradient.addColorStop(.68, '#285268');
  gradient.addColorStop(1, '#8cbac0');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  drawAurora(ctx, time, environment.aurora);

  ctx.fillStyle = '#d7f0e9';
  ctx.fillRect(657, 67, 2, 2);
  ctx.fillRect(661, 63, 2, 2);
  ctx.fillRect(665, 67, 2, 2);
  ctx.fillRect(661, 71, 2, 2);
  ctx.fillStyle = 'rgba(226, 249, 242, .1)';
  ctx.fillRect(644, 54, 36, 36);
}

function drawAurora(ctx, time, strength) {
  const glow = ctx.createRadialGradient(440, 105, 12, 440, 115, 320);
  glow.addColorStop(0, 'rgba(83, 223, 191, .22)');
  glow.addColorStop(1, 'rgba(83, 223, 191, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(160, 10, 520, 200);

  const drift = Math.sin(time * .11) * 9;
  ctx.globalAlpha = .16 * strength;
  fillPolygon(ctx, [
    [170 + drift, 140], [270 + drift, 89], [344 + drift, 105], [420 + drift, 49],
    [510 + drift, 70], [610 + drift, 36], [687 + drift, 55], [580 + drift, 86],
    [495 + drift, 95], [416 + drift, 123], [312 + drift, 120], [235 + drift, 153],
  ], '#76f0cb');
  ctx.globalAlpha = .23 * strength;
  fillPolygon(ctx, [
    [247 - drift * .5, 154], [327 - drift * .5, 124], [398 - drift * .5, 133],
    [474 - drift * .5, 96], [558 - drift * .5, 101], [632 - drift * .5, 74],
    [582 - drift * .5, 117], [492 - drift * .5, 126], [414 - drift * .5, 153],
    [338 - drift * .5, 148],
  ], '#8acfff');
  ctx.globalAlpha = 1;
}

function drawMountainLayers(ctx) {
  fillPolygon(ctx, [
    [0, 254], [0, 191], [54, 134], [97, 184], [152, 118], [205, 196],
    [270, 147], [327, 218], [389, 146], [454, 212], [508, 126], [569, 204],
    [633, 139], [704, 207], [762, 151], [800, 182], [800, 310], [0, 310],
  ], '#294b60');
  fillPolygon(ctx, [
    [0, 202], [54, 134], [82, 171], [62, 157], [53, 166], [42, 156],
    [20, 198], [104, 194], [152, 118], [181, 161], [158, 143], [146, 150],
    [134, 140], [111, 201], [222, 209], [270, 147], [301, 190], [281, 175],
    [267, 179], [250, 169], [232, 214], [389, 146], [425, 184], [403, 168],
    [390, 177], [376, 165], [356, 215], [508, 126], [542, 173], [521, 153],
    [505, 161], [490, 148], [470, 211], [633, 139], [669, 182], [648, 165],
    [632, 172], [615, 157], [592, 209], [762, 151], [800, 182], [800, 222],
  ], '#b9dce0');
  fillPolygon(ctx, [
    [0, 287], [0, 228], [83, 187], [135, 231], [192, 193], [259, 271],
    [324, 218], [398, 279], [463, 213], [527, 273], [587, 194], [657, 258],
    [720, 208], [800, 270], [800, 340], [0, 340],
  ], '#183849');
}

function drawFjord(ctx, time, player, environment) {
  const water = ctx.createLinearGradient(0, 195, 0, WORLD.height);
  water.addColorStop(0, '#315f70');
  water.addColorStop(.35, '#174355');
  water.addColorStop(1, '#0b293b');
  ctx.fillStyle = water;
  ctx.fillRect(0, 206, WORLD.width, WORLD.height - 206);

  fillPolygon(ctx, [
    [0, 206], [44, 192], [91, 207], [126, 238], [158, 277], [188, 336],
    [224, 500], [0, 500],
  ], '#577d89', '#a8d5d7');
  fillPolygon(ctx, [
    [800, 195], [752, 184], [714, 207], [687, 245], [662, 287], [632, 350],
    [598, 500], [800, 500],
  ], '#4b7481', '#a3d4d7');

  fillPolygon(ctx, [
    [0, 205], [44, 192], [91, 207], [126, 238], [158, 277], [125, 268],
    [99, 242], [64, 224], [30, 230],
  ], '#d9eff0');
  fillPolygon(ctx, [
    [800, 195], [752, 184], [714, 207], [687, 245], [662, 287], [694, 265],
    [718, 231], [751, 215], [779, 226],
  ], '#d4eded');

  ctx.fillStyle = 'rgba(117, 200, 202, .18)';
  fillPolygon(ctx, [[265, 226], [514, 226], [694, 500], [132, 500]], 'rgba(117, 200, 202, .12)');
  ctx.fillStyle = 'rgba(170, 231, 227, .12)';
  for (let i = 0; i < 10; i += 1) {
    const y = 282 + i * 19;
    const drift = Math.sin(time * .65 + i) * 9 * environment.waveMotion;
    const inset = (y - 270) * .24;
    ctx.fillRect(202 + inset + drift, y, 80 + (i % 3) * 25, 2);
    ctx.fillRect(516 - inset - drift, y + 7, 45 + (i % 4) * 12, 1);
  }

  drawDistantIceberg(ctx, 474, 196, .7, time);
  drawDistantIceberg(ctx, 625, 204, .48, time + 1.5);
  for (const floe of FLOATING_FLOES) {
    drawFloatingFloe(ctx, floe.x, floe.y, floe.scale, time, floe.phase);
  }
  drawFloeSample(ctx, 252, 342 + Math.sin(time * .7 + FLOATING_FLOES[0].phase) * 2, player?.sampleCollected);
  ctx.fillStyle = 'rgba(194, 242, 238, .33)';
  ctx.fillRect(0, 310, 5, 2);
  ctx.fillRect(795, 326, 5, 2);
}

function drawSnowfall(ctx, time, environment, reducedMotion = false) {
  for (let index = 0; index < SNOW.length; index += reducedMotion ? 2 : 1) {
    const flake = SNOW[index];
    const fall = reducedMotion
      ? flake.y
      : (flake.y + time * (3 + flake.size * 2) * environment.snowfall) % WORLD.height;
    const drift = (Math.sin(time * .4 + flake.phase) * 5 + flake.drift) * environment.snowfall;
    ctx.globalAlpha = (.12 + (Math.sin(time * .65 + flake.phase) + 1) * .11) * environment.snowfall;
    ctx.fillStyle = flake.size === 3 ? '#dffafa' : '#b8e4ed';
    ctx.fillRect(Math.round(flake.x + drift), Math.round(fall), flake.size, flake.size);
  }
  ctx.globalAlpha = 1;
}

function drawDistantIceberg(ctx, x, y, scale, time) {
  const bob = Math.sin(time * .38 + x) * 2;
  const shape = [
    [-34, 12], [-26, -1], [-19, 3], [-9, -23], [2, -8], [11, -18],
    [21, 2], [33, 10], [28, 22], [-28, 22],
  ].map(([px, py]) => [x + px * scale, y + py * scale + bob]);
  fillPolygon(ctx, shape, '#648f9d', 'rgba(189, 231, 231, .7)');
  fillPolygon(ctx, [
    [x - 9 * scale, y - 10 * scale + bob],
    [x - 9 * scale, y - 20 * scale + bob],
    [x - 2 * scale, y - 10 * scale + bob],
    [x + 2 * scale, y - 15 * scale + bob],
    [x + 9 * scale, y - 3 * scale + bob],
  ], '#e0f5f2');
}

function drawFloatingFloe(ctx, x, y, scale, time, phase) {
  const bob = Math.sin(time * .7 + phase) * 2;
  const points = [
    [-31, 1], [-21, -6], [-10, -5], [-4, -12], [12, -9],
    [28, -1], [21, 7], [5, 10], [-14, 8], [-27, 6],
  ].map(([px, py]) => [x + px * scale, y + py * scale + bob]);
  fillPolygon(ctx, points, '#82b8c2', '#c2ecea');
  fillPolygon(ctx, [
    [x - 21 * scale, y + bob],
    [x - 11 * scale, y - 5 * scale + bob],
    [x - 3 * scale, y - 7 * scale + bob],
    [x + 9 * scale, y - 5 * scale + bob],
    [x + 20 * scale, y - scale + bob],
  ], '#e1f4ef');
  ctx.fillStyle = 'rgba(194, 240, 235, .38)';
  ctx.fillRect(x - 9 * scale, y + 3 * scale + bob, 13 * scale, 2 * scale);
}

function drawFloeSample(ctx, x, y, collected) {
  ctx.fillStyle = collected ? '#82c6c2' : '#f6d998';
  ctx.fillRect(x - 2, y - 5, 4, 2);
  ctx.fillRect(x - 4, y - 3, 8, 4);
  ctx.fillRect(x - 2, y + 1, 4, 2);
  ctx.fillStyle = collected ? '#477d83' : '#fff1c8';
  ctx.fillRect(x - 1, y - 4, 2, 4);
}

function drawControlConsole(ctx) {
  ctx.fillStyle = 'rgba(7, 27, 38, .55)';
  ctx.fillRect(108, 347, 39, 4);
  ctx.fillStyle = '#294c5b';
  ctx.fillRect(112, 314, 28, 27);
  ctx.fillRect(117, 307, 18, 8);
  ctx.fillStyle = '#8bb2b8';
  ctx.fillRect(115, 311, 22, 2);
  ctx.fillStyle = '#163748';
  ctx.fillRect(116, 318, 20, 12);
  ctx.fillStyle = '#76ebd1';
  ctx.fillRect(119, 321, 14, 2);
  ctx.fillRect(119, 325, 8, 2);
  ctx.fillStyle = '#e5c986';
  ctx.fillRect(129, 325, 3, 3);
  ctx.fillStyle = '#abcdd0';
  ctx.fillRect(117, 334, 18, 3);
  ctx.fillStyle = '#395e69';
  ctx.fillRect(114, 340, 25, 5);
  ctx.fillStyle = '#b7e5df';
  ctx.fillRect(119, 342, 3, 2);
  ctx.fillRect(131, 342, 3, 2);
}

function drawPlayer(ctx, player) {
  const x = Math.round(player.x);
  const feet = Math.round(player.y);
  const step = player.moving && Math.floor(player.walkTime) % 2 === 0 ? 2 : 0;
  const bob = player.moving && Math.floor(player.walkTime) % 2 === 1 ? 1 : 0;

  ctx.fillStyle = 'rgba(3, 18, 26, .48)';
  ctx.fillRect(x - 9, feet - 1, 18, 3);

  ctx.fillStyle = '#172d3a';
  ctx.fillRect(x - 6 - step, feet - 6, 5, 5);
  ctx.fillRect(x + 1 + step, feet - 6, 5, 5);
  ctx.fillStyle = '#d5e6df';
  ctx.fillRect(x - 6 - step, feet - 2, 6, 2);
  ctx.fillRect(x + step, feet - 2, 6, 2);

  ctx.fillStyle = '#304e60';
  ctx.fillRect(x - 5, feet - 11 + bob, 10, 6);
  ctx.fillStyle = '#e58850';
  ctx.fillRect(x - 8, feet - 21 + bob, 16, 11);
  ctx.fillRect(x - 10, feet - 19 + bob, 4, 8);
  ctx.fillRect(x + 6, feet - 19 + bob, 4, 8);
  ctx.fillStyle = '#f2b66f';
  ctx.fillRect(x - 10, feet - 12 + bob, 4, 3);
  ctx.fillRect(x + 6, feet - 12 + bob, 4, 3);
  ctx.fillStyle = '#f4d18e';
  ctx.fillRect(x - 7, feet - 22 + bob, 14, 3);
  ctx.fillRect(x - 4, feet - 23 + bob, 8, 2);

  ctx.fillStyle = '#dcebed';
  ctx.fillRect(x - 6, feet - 31 + bob, 12, 10);
  ctx.fillRect(x - 8, feet - 28 + bob, 3, 6);
  ctx.fillRect(x + 5, feet - 28 + bob, 3, 6);
  ctx.fillStyle = '#2c5365';
  ctx.fillRect(x - 4, feet - 28 + bob, 8, 6);

  if (player.facing === 'up') {
    ctx.fillStyle = '#254458';
    ctx.fillRect(x - 4, feet - 28 + bob, 8, 6);
    ctx.fillStyle = '#eaf3e9';
    ctx.fillRect(x - 3, feet - 28 + bob, 6, 2);
  } else {
    ctx.fillStyle = '#f2c56f';
    if (player.facing === 'left') {
      ctx.fillRect(x - 5, feet - 26 + bob, 3, 2);
    } else if (player.facing === 'right') {
      ctx.fillRect(x + 2, feet - 26 + bob, 3, 2);
    } else {
      ctx.fillRect(x - 4, feet - 26 + bob, 3, 2);
      ctx.fillRect(x + 1, feet - 26 + bob, 3, 2);
    }
    ctx.fillStyle = '#91d9d3';
    ctx.fillRect(x - 4, feet - 23 + bob, 8, 2);
  }

  if (player.nearby) {
    const text = `E  ${player.nearby.label}`;
    ctx.font = '8px monospace';
    const width = Math.ceil(ctx.measureText(text).width) + 10;
    ctx.fillStyle = 'rgba(8, 28, 39, .9)';
    ctx.fillRect(x - width / 2, feet - 45, width, 13);
    ctx.fillStyle = '#7cebd3';
    ctx.fillRect(x - width / 2 + 3, feet - 42, 8, 7);
    ctx.fillStyle = '#102b37';
    ctx.fillText('E', x - width / 2 + 5, feet - 36);
    ctx.fillStyle = '#e1f4ef';
    ctx.fillText(player.nearby.label, x - width / 2 + 14, feet - 36);
  }
}

function fillPolygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawTrack(ctx) {
  ctx.save();
  ctx.setLineDash([2, 8]);
  ctx.strokeStyle = 'rgba(167, 224, 222, .1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(78, 250);
  ctx.lineTo(738, 250);
  ctx.stroke();
  ctx.restore();
  for (let x = 96; x <= 720; x += 52) {
    ctx.fillStyle = 'rgba(188, 237, 228, .24)';
    ctx.fillRect(x, 247, 1, 6);
  }
}

function drawEmitter(ctx) {
  ctx.save();
  ctx.shadowColor = '#7cebd3';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#9bffe9';
  ctx.beginPath();
  ctx.arc(86, 250, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(171, 246, 232, .8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(67, 239);
  ctx.lineTo(83, 239);
  ctx.lineTo(87, 250);
  ctx.lineTo(83, 261);
  ctx.lineTo(67, 261);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(176, 230, 226, .64)';
  ctx.font = '9px monospace';
  ctx.fillText('SOURCE', 66, 280);
}

function drawParallelGuides(ctx, beam, parallelism) {
  if (!beam || !parallelism) return;
  const color = parallelism.parallel ? '#83f0d2' : '#f3c778';
  ctx.save();
  ctx.setLineDash([5, 7]);
  ctx.lineWidth = 1;
  ctx.globalAlpha = parallelism.parallel ? .4 : .3;
  ctx.strokeStyle = color;
  for (const ray of parallelism.rays) {
    for (const segment of ray.segments) {
      ctx.beginPath();
      ctx.moveTo(segment.x, segment.y);
      ctx.lineTo(segment.toX, segment.toY);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillRect(beam.target.x - 1, ray.targetY - 1, 3, 3);
  }
  ctx.restore();
}

function drawRigLinks(ctx, rigs, time, parallelism) {
  if (rigs.length < 2) return;
  ctx.save();
  ctx.strokeStyle = parallelism.parallel ? 'rgba(126, 246, 216, .5)' : 'rgba(245, 196, 120, .5)';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  for (let index = 0; index < rigs.length - 1; index += 1) {
    const first = getCollimatorPosition(rigs[index], time, rigs[index].thermal);
    const second = getCollimatorPosition(rigs[index + 1], time, rigs[index + 1].thermal);
    ctx.beginPath();
    ctx.moveTo(first.x + 42, first.y);
    ctx.lineTo(second.x - 42, second.y);
    ctx.stroke();
    ctx.setLineDash([]);
    fillPolygon(ctx, [
      [second.x - 38, second.y],
      [second.x - 46, second.y - 4],
      [second.x - 46, second.y + 4],
    ], ctx.fillStyle);
    ctx.setLineDash([6, 5]);
  }
  ctx.restore();
}

function drawCalvingWarning(ctx, calving, time) {
  if (!calving.warning || !calving.event) return;
  const x = Math.max(26, Math.min(WORLD.width - 26, calving.event.spawnX));
  const y = Math.max(82, Math.min(190, calving.event.spawnY));
  const pulse = Math.sin(time * 10) > 0;
  ctx.fillStyle = pulse ? '#ffd48a' : '#e5a962';
  fillPolygon(ctx, [
    [x, y - 10],
    [x + 8, y + 6],
    [x - 8, y + 6],
  ], ctx.fillStyle);
  ctx.fillStyle = '#283744';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('!', x - 2, y + 3);
  ctx.fillStyle = '#ffd995';
  ctx.font = '8px monospace';
  ctx.fillText('CALVING', x - 22, y + 17);
}

function drawCollimatorPlatform(ctx, rig, time) {
  if (!rig) return;
  const position = getCollimatorPosition(rig, time, rig.thermal);
  const platform = rig.platform;
  const y = position.y + platform.y - rig.position.y;
  const halfWidth = platform.width / 2;
  ctx.fillStyle = 'rgba(4, 22, 31, .45)';
  fillPolygon(ctx, [
    [position.x - halfWidth + 8, y + platform.height / 2],
    [position.x + halfWidth - 8, y + platform.height / 2],
    [position.x + halfWidth - 18, y + platform.height / 2 + 11],
    [position.x - halfWidth + 18, y + platform.height / 2 + 11],
  ], 'rgba(4, 22, 31, .45)');
  fillPolygon(ctx, [
    [position.x - halfWidth, y],
    [position.x - halfWidth + 12, y - 8],
    [position.x - 18, y - 10],
    [position.x - 5, y - 6],
    [position.x + 14, y - 10],
    [position.x + halfWidth - 12, y - 5],
    [position.x + halfWidth, y],
    [position.x + halfWidth - 8, y + platform.height / 2],
    [position.x - halfWidth + 9, y + platform.height / 2],
  ], '#568c9a', '#b7e5e5');
  ctx.fillStyle = '#d7eeee';
  ctx.fillRect(position.x - halfWidth + 12, y - 3, platform.width - 24, 3);
  ctx.fillStyle = 'rgba(218, 250, 245, .3)';
  ctx.fillRect(position.x - 27, y + 4, 54, 2);
}

function drawCollimator(ctx, rig, time, thermal) {
  if (!rig) return;
  const position = getCollimatorPosition(rig, time, thermal);
  const platformTop = position.y + rig.platform.y - rig.position.y - rig.platform.height / 2;
  const lensSpacing = rig.lensSpacing || thermal.lensSpacing;
  const engagedColor = rig.engaged ? '#91ffe0' : '#99dedc';

  ctx.fillStyle = '#355e6d';
  ctx.fillRect(position.x - 7, position.y + 28, 14, platformTop - position.y - 27);
  ctx.fillStyle = '#c1e6e5';
  ctx.fillRect(position.x - 12, position.y + 25, 24, 4);
  ctx.fillStyle = '#557f8b';
  ctx.fillRect(position.x - 18, position.y + 19, 36, 5);

  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.rotate(rig.lensRotation);
  ctx.fillStyle = rig.engaged ? 'rgba(115, 245, 208, .24)' : 'rgba(133, 223, 225, .2)';
  ctx.strokeStyle = engagedColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 37, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#264d5d';
  for (let tooth = 0; tooth < 12; tooth += 1) {
    ctx.save();
    ctx.rotate(tooth * Math.PI / 6);
    ctx.fillRect(-3, -43, 6, 7);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.strokeStyle = 'rgba(197, 242, 235, .62)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#204a5c';
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();

  const pulse = rig.adjustmentPulse;
  for (const side of [-1, 1]) {
    const lensX = side * lensSpacing / 2;
    ctx.fillStyle = `rgba(124, 245, 230, ${.2 + pulse * .16})`;
    ctx.beginPath();
    ctx.ellipse(lensX, 0, 5, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = side < 0 ? '#d5f8ee' : '#8be9e2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(lensX, 0, 5, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#a4f8e6';
  ctx.fillRect(-2, -3, 4, 6);

  ctx.restore();

  drawAdjustmentCog(ctx, position.x - 35, position.y + 23, 8, rig.lensRotation * 1.8);
  drawAdjustmentCog(ctx, position.x + 35, position.y + 23, 8, -rig.lensRotation * 1.4);

  const knobAngle = rig.actualOrientation ?? rig.orientation;
  const knobX = position.x + Math.cos(knobAngle) * 49;
  const knobY = position.y + Math.sin(knobAngle) * 49;
  ctx.strokeStyle = 'rgba(130, 239, 216, .78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(position.x, position.y);
  ctx.lineTo(knobX, knobY);
  ctx.stroke();
  ctx.fillStyle = rig.engaged ? '#a7ffe3' : '#84e6d4';
  ctx.shadowColor = '#70f4d8';
  ctx.shadowBlur = 7 + rig.adjustmentPulse * 12;
  ctx.fillRect(knobX - 4, knobY - 4, 8, 8);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#274f5e';
  ctx.fillRect(position.x - 29, position.y - 4, 9, 8);
  ctx.fillRect(position.x + 20, position.y - 4, 12, 8);
  ctx.fillStyle = '#bdf7e9';
  ctx.fillRect(position.x + 28, position.y - 3, 7, 6);
  ctx.fillStyle = '#86f1d8';
  ctx.shadowColor = '#72f1d6';
  ctx.shadowBlur = 9;
  ctx.fillRect(position.x + 34, position.y - 2, 3, 4);
  ctx.shadowBlur = 0;

  const statusLabel = rig.engaged ? 'RIG ONLINE' : 'FLOE COLLIMATOR';
  ctx.fillStyle = rig.engaged ? '#a5f8dd' : 'rgba(188, 228, 223, .75)';
  ctx.font = '8px monospace';
  ctx.fillText(statusLabel, position.x - 36, platformTop + rig.platform.height + 13);
}

function drawAdjustmentCog(ctx, x, y, radius, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = '#274b5b';
  ctx.strokeStyle = '#b2e3df';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let tooth = 0; tooth < 8; tooth += 1) {
    ctx.save();
    ctx.rotate(tooth * Math.PI / 4);
    ctx.fillRect(-1, -radius - 2, 3, 4);
    ctx.restore();
  }
  ctx.fillStyle = '#91f1da';
  ctx.fillRect(-1, -1, 3, 3);
  ctx.restore();
}

function drawBeam(ctx, beam, parallelism, time) {
  if (!beam || !parallelism) return;
  const color = parallelism.parallel ? '#8fffe1' : '#ffcf7e';
  const rays = parallelism.rays;
  const opticX = beam.origin.x - 12;
  const startTop = rays[0].originY + Math.tan(rays[0].outgoingAngle) * (beam.origin.x - opticX);
  const startBottom = rays[rays.length - 1].originY +
    Math.tan(rays[rays.length - 1].outgoingAngle) * (beam.origin.x - opticX);
  const endTop = rays[0].targetY;
  const endBottom = rays[rays.length - 1].targetY;
  const alpha = beam.active ? .38 : .14;

  ctx.save();
  ctx.globalAlpha = alpha * beam.intensity;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = beam.active ? 13 : 4;
  fillPolygon(ctx, [
    [beam.origin.x, startTop],
    [beam.target.x, endTop],
    [beam.target.x, endBottom],
    [beam.origin.x, startBottom],
  ], color);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = beam.active ? .86 : .45;
  ctx.strokeStyle = color;
  ctx.lineWidth = beam.active ? 2 : 1;
  ctx.setLineDash(parallelism.parallel ? [] : [5, 5]);
  ctx.beginPath();
  ctx.moveTo(beam.origin.x, beam.origin.y);
  ctx.lineTo(beam.target.x, beam.target.y);
  ctx.stroke();
  ctx.restore();

  const directionX = Math.cos(beam.angle);
  const directionY = Math.sin(beam.angle);
  const markerX = beam.origin.x + directionX * 62;
  const markerY = beam.origin.y + directionY * 62;
  ctx.fillStyle = color;
  fillPolygon(ctx, [
    [markerX + directionX * 7, markerY + directionY * 7],
    [markerX - directionY * 4, markerY + directionX * 4],
    [markerX + directionY * 4, markerY - directionX * 4],
  ], color);

  if (beam.active) {
    for (let index = 0; index < beam.particles; index += 1) {
      const progress = (time * .72 + index / beam.particles) % 1;
      const x = beam.origin.x + (beam.target.x - beam.origin.x) * progress;
      const y = beam.origin.y + Math.tan(beam.angle) * (x - beam.origin.x);
      ctx.globalAlpha = .35 + (index % 3) * .2;
      ctx.fillStyle = index % 4 === 0 ? '#ffffff' : color;
      ctx.fillRect(Math.round(x), Math.round(y), index % 3 === 0 ? 2 : 1, 2);
    }
    ctx.globalAlpha = 1;
  }
}

function drawApertures(ctx, targets, feedback = {}) {
  for (const target of targets) {
    const flash = feedback[target.id] || 0;
    const glow = Math.min(1, flash);
    const color = glow > 0 ? '#9dffe2' : '#a9e5e2';
    if (target.type === 'circle') {
      const radius = target.radius;
      const width = target.width || 10;
      ctx.fillStyle = 'rgba(8, 23, 33, .85)';
      ctx.fillRect(target.x - width / 2, 0, width, target.y - radius);
      ctx.fillRect(target.x - width / 2, target.y + radius, width, WORLD.height - target.y - radius);
      ctx.fillStyle = '#567b88';
      ctx.fillRect(target.x - width / 2 - 3, target.y - radius - 3, width + 6, 3);
      ctx.fillRect(target.x - width / 2 - 3, target.y + radius, width + 6, 3);
      ctx.strokeStyle = color;
      ctx.lineWidth = glow > 0 ? 3 : 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = glow * 12;
      ctx.beginPath();
      ctx.arc(target.x, target.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d5f9ef';
      ctx.font = '8px monospace';
      ctx.fillText(target.label, target.x - 16, target.y - radius - 9);
    } else {
      const top = target.y - target.height / 2;
      const bottom = target.y + target.height / 2;
      const width = target.width || 10;
      ctx.fillStyle = 'rgba(8, 23, 33, .88)';
      ctx.fillRect(target.x - width / 2, 0, width, top);
      ctx.fillRect(target.x - width / 2, bottom, width, WORLD.height - bottom);
      ctx.fillStyle = glow ? 'rgba(113, 237, 207, .35)' : 'rgba(116, 240, 218, .18)';
      ctx.fillRect(target.x - width / 2 - 3, top - 3, width + 6, 3);
      ctx.fillRect(target.x - width / 2 - 3, bottom, width + 6, 3);
      ctx.strokeStyle = color;
      ctx.lineWidth = glow > 0 ? 3 : 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = glow * 12;
      ctx.beginPath();
      ctx.moveTo(target.x, top);
      ctx.lineTo(target.x, bottom);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d5f9ef';
      ctx.font = '8px monospace';
      ctx.fillText(target.label, target.x - 12, top - 9);
    }
  }
}

function drawIceberg(ctx, icebergConfig) {
  const iceberg = typeof icebergConfig.baseY === 'number'
    ? {
        x: icebergConfig.x,
        y: icebergConfig.baseY + Math.sin(icebergConfig.time || 0) * icebergConfig.amplitude,
      }
    : icebergConfig;
  const w = icebergConfig.width;
  const h = icebergConfig.height;
  ctx.save();
  ctx.translate(iceberg.x, iceberg.y);
  ctx.shadowColor = iceberg.calving ? 'rgba(255, 197, 125, .45)' : 'rgba(124, 233, 239, .35)';
  ctx.shadowBlur = iceberg.calving ? 12 : 8;
  const gradient = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  gradient.addColorStop(0, '#b7eeee');
  gradient.addColorStop(.45, '#5eabb9');
  gradient.addColorStop(1, '#2b6277');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(-w * .5, -h * .18);
  ctx.lineTo(-w * .28, -h * .43);
  ctx.lineTo(-w * .06, -h * .5);
  ctx.lineTo(w * .12, -h * .2);
  ctx.lineTo(w * .46, -h * .12);
  ctx.lineTo(w * .38, h * .33);
  ctx.lineTo(w * .12, h * .46);
  ctx.lineTo(-w * .35, h * .35);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(225, 255, 250, .48)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawRays(ctx, rays) {
  for (const ray of rays) {
    ctx.save();
    ctx.strokeStyle = RAY_COLORS[ray.colorIndex];
    ctx.lineWidth = ray.passedOptic ? 2 : 1.2;
    ctx.globalAlpha = ray.passedOptic ? .78 : .4;
    ctx.shadowColor = RAY_COLORS[ray.colorIndex];
    ctx.shadowBlur = ray.passedOptic ? 11 : 4;
    ctx.beginPath();
    for (let i = 0; i < ray.trail.length; i += 1) {
      const point = ray.trail[i];
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    }
    if (ray.alive) ctx.lineTo(ray.x, ray.y);
    ctx.stroke();
    ctx.fillStyle = RAY_COLORS[ray.colorIndex];
    ctx.beginPath();
    ctx.arc(ray.x, ray.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawEffects(ctx, effects) {
  for (const effect of effects) {
    const progress = Math.min(effect.age / .42, 1);
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = effect.type === 'hit' ? '#9affdc' : '#f6bc9d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, 4 + progress * 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawLabels(ctx, level, thermal, angle) {
  ctx.fillStyle = 'rgba(201, 231, 228, .72)';
  ctx.font = '10px monospace';
  ctx.fillText(`LEVEL 0${level.id}  /  ${level.id === 1 ? 'STILLWATER RUN' : 'NEEDLE FJORD'}`, 25, 30);
  ctx.fillStyle = 'rgba(137, 183, 184, .72)';
  ctx.font = '9px monospace';
  ctx.fillText(`FLOE ${formatDegrees(angle)}  ·  ${thermal.phase} ${thermal.temperature.toFixed(1)}°`, 25, 46);
  ctx.fillStyle = 'rgba(160, 207, 204, .58)';
  ctx.fillText(level.subtitle.toUpperCase(), 25, 477);
}

function drawOverlay(ctx, state) {
  if (!state.complete && !state.failed) return;
  ctx.fillStyle = 'rgba(4, 18, 27, .7)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.failed ? '#ffc17d' : '#98f7df';
  ctx.font = '11px monospace';
  ctx.fillText(state.failed ? 'FIELD STUDY INTERRUPTED' : 'APERTURE NETWORK ALIGNED', WORLD.width / 2, 208);
  ctx.fillStyle = '#f3fffb';
  ctx.font = '600 30px sans-serif';
  ctx.fillText(state.failed ? 'The fjord shifted.' : 'Beautifully collimated.', WORLD.width / 2, 249);
  ctx.fillStyle = 'rgba(226, 249, 242, .75)';
  ctx.font = '12px sans-serif';
  ctx.fillText(state.failed
    ? `${state.level.title}  ·  Score ${state.score}  ·  ${Math.ceil(state.timeRemaining)}s`
    : `${state.level.title}  ·  ${state.score} aperture hits`,
  WORLD.width / 2, 278);
  ctx.fillStyle = '#a5f4dd';
  ctx.font = '10px monospace';
  ctx.fillText(state.failed ? 'PRESS RESTART LEVEL TO TRY AGAIN' : 'LEVEL CLEAR  ·  PRESS THE ACTION BUTTON TO CONTINUE', WORLD.width / 2, 310);
  ctx.textAlign = 'start';
}

function formatDegrees(angle) {
  const degrees = (angle * 180 / Math.PI).toFixed(1);
  return `${Number(degrees) > 0 ? '+' : ''}${degrees}°`;
}
