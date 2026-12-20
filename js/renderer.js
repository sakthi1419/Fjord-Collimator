import { WORLD } from './levels.js';

const RAY_COLORS = ['#7df5df', '#b4fff0', '#f7fff0', '#a8dfff', '#76c9f3'];
const SNOW = Array.from({ length: 44 }, (_, index) => ({
  x: (index * 197 + 31) % WORLD.width,
  y: (index * 113 + 17) % WORLD.height,
  size: 0.6 + (index % 4) * 0.3,
  phase: index * 0.7,
}));

export function configureCanvas(canvas, context) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(WORLD.width * dpr);
  canvas.height = Math.round(WORLD.height * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function render(context, state) {
  const { level, time, rays, effects, aimAngle, temperature } = state;
  context.clearRect(0, 0, WORLD.width, WORLD.height);
  drawBackdrop(context, time);
  drawFjord(context, time);
  drawTrack(context);
  drawAperture(context, level.aperture);
  drawEmitter(context);
  drawCollimator(context, level.collimator, aimAngle, temperature);
  drawIceberg(context, level.iceberg, time);
  drawRays(context, rays);
  drawEffects(context, effects);
  drawLabels(context, level, temperature, aimAngle);
  drawOverlay(context, state);
}

function drawBackdrop(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  gradient.addColorStop(0, '#102f40');
  gradient.addColorStop(.58, '#123747');
  gradient.addColorStop(1, '#071c2a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  const glow = ctx.createRadialGradient(440, 150, 8, 440, 190, 410);
  glow.addColorStop(0, 'rgba(95, 188, 192, .16)');
  glow.addColorStop(1, 'rgba(95, 188, 192, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  for (const flake of SNOW) {
    ctx.globalAlpha = .2 + (Math.sin(time * .65 + flake.phase) + 1) * .17;
    ctx.fillStyle = '#d7ffff';
    ctx.beginPath();
    ctx.arc(flake.x, (flake.y + time * (4 + flake.size * 3)) % WORLD.height, flake.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFjord(ctx, time) {
  ctx.fillStyle = '#0a2432';
  ctx.beginPath();
  ctx.moveTo(0, 365);
  ctx.lineTo(0, 176);
  ctx.lineTo(44, 219);
  ctx.lineTo(102, 120);
  ctx.lineTo(174, 245);
  ctx.lineTo(222, 169);
  ctx.lineTo(298, 294);
  ctx.lineTo(348, 224);
  ctx.lineTo(409, 305);
  ctx.lineTo(477, 180);
  ctx.lineTo(553, 294);
  ctx.lineTo(626, 170);
  ctx.lineTo(703, 275);
  ctx.lineTo(755, 202);
  ctx.lineTo(800, 254);
  ctx.lineTo(800, 500);
  ctx.lineTo(0, 500);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(124, 205, 209, .09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 366 + Math.sin(time * .4) * 2);
  ctx.bezierCurveTo(180, 355, 410, 380, 800, 360 + Math.sin(time * .4 + 1) * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(12, 48, 61, .8)';
  ctx.fillRect(0, 370, WORLD.width, 130);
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

function drawCollimator(ctx, optic, angle, temperature) {
  ctx.save();
  ctx.translate(optic.x, optic.y);
  ctx.strokeStyle = 'rgba(134, 220, 218, .18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();

  const heat = temperature;
  ctx.fillStyle = `rgba(111, 223, 210, ${.06 + heat * .05})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 33, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(165, 248, 231, .88)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 33, 0, 0, Math.PI * 2);
  ctx.stroke();

  const knobX = Math.cos(angle) * 48;
  const knobY = Math.sin(angle) * 48;
  ctx.strokeStyle = 'rgba(130, 239, 216, .62)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(knobX, knobY);
  ctx.stroke();
  ctx.fillStyle = '#95f6df';
  ctx.shadowColor = '#70f4d8';
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.arc(knobX, knobY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();

  ctx.fillStyle = 'rgba(188, 228, 223, .7)';
  ctx.font = '9px monospace';
  ctx.fillText('FLOE COLLIMATOR', optic.x - 47, optic.y + 69);
}

function drawAperture(ctx, aperture) {
  const top = aperture.y - aperture.height / 2;
  const bottom = aperture.y + aperture.height / 2;
  ctx.fillStyle = 'rgba(8, 19, 30, .65)';
  ctx.fillRect(aperture.x - 2, 0, 4, top);
  ctx.fillRect(aperture.x - 2, bottom, 4, WORLD.height - bottom);
  ctx.fillStyle = 'rgba(116, 240, 218, .15)';
  ctx.fillRect(aperture.x - 5, top - 4, 10, 4);
  ctx.fillRect(aperture.x - 5, bottom, 10, 4);
  ctx.strokeStyle = 'rgba(133, 255, 228, .7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(aperture.x, top);
  ctx.lineTo(aperture.x, bottom);
  ctx.stroke();
  ctx.fillStyle = '#b7fff0';
  ctx.font = '9px monospace';
  ctx.fillText('TARGET', aperture.x - 21, top - 13);
}

function drawIceberg(ctx, icebergConfig, time) {
  const iceberg = {
    x: icebergConfig.x,
    y: icebergConfig.baseY + Math.sin(time * icebergConfig.speed + icebergConfig.phase) * icebergConfig.amplitude,
  };
  const w = icebergConfig.width;
  const h = icebergConfig.height;
  ctx.save();
  ctx.translate(iceberg.x, iceberg.y);
  ctx.shadowColor = 'rgba(124, 233, 239, .35)';
  ctx.shadowBlur = 14;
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

function drawLabels(ctx, level, temperature, angle) {
  ctx.fillStyle = 'rgba(201, 231, 228, .72)';
  ctx.font = '10px monospace';
  ctx.fillText(`LEVEL 0${level.id}  /  ${level.id === 1 ? 'STILLWATER RUN' : 'NEEDLE FJORD'}`, 25, 30);
  ctx.fillStyle = 'rgba(137, 183, 184, .72)';
  ctx.font = '9px monospace';
  ctx.fillText(`FLOE ${formatDegrees(angle)}  ·  THERMAL ${Math.round(temperature * 100)}%`, 25, 46);
  ctx.fillStyle = 'rgba(160, 207, 204, .58)';
  ctx.fillText(level.subtitle.toUpperCase(), 25, 477);
}

function drawOverlay(ctx, state) {
  if (!state.complete) return;
  ctx.fillStyle = 'rgba(4, 18, 27, .7)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#98f7df';
  ctx.font = '11px monospace';
  ctx.fillText(state.level.id === 1 ? 'APERTURE ALIGNED' : 'THE FJORD IS YOURS', WORLD.width / 2, 220);
  ctx.fillStyle = '#f3fffb';
  ctx.font = '600 30px sans-serif';
  ctx.fillText(state.level.id === 1 ? 'Beautifully collimated.' : 'A perfect passage.', WORLD.width / 2, 260);
  ctx.fillStyle = 'rgba(226, 249, 242, .75)';
  ctx.font = '12px sans-serif';
  ctx.fillText(state.level.id === 1 ? 'The next channel is narrower.' : 'Field study complete.', WORLD.width / 2, 290);
  ctx.textAlign = 'start';
}

function formatDegrees(angle) {
  const degrees = (angle * 180 / Math.PI).toFixed(1);
  return `${Number(degrees) > 0 ? '+' : ''}${degrees}°`;
}
