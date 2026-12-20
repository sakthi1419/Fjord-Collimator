export const WORLD = Object.freeze({ width: 800, height: 500 });

export const PLAYER_START = Object.freeze({ x: 190, y: 337 });

export const ENVIRONMENT_SOLIDS = Object.freeze([
  Object.freeze({ x: 42, y: 274, width: 82, height: 74 }),
  Object.freeze({ x: 758, y: 274, width: 84, height: 78 }),
]);

export const FLOATING_FLOES = Object.freeze([
  Object.freeze({ x: 252, y: 371, scale: 1, phase: 0.45 }),
  Object.freeze({ x: 649, y: 416, scale: 0.76, phase: 0.8 }),
  Object.freeze({ x: 410, y: 447, scale: 0.48, phase: 0.3 }),
]);

export const PLAYER_INTERACTIONS = Object.freeze([
  Object.freeze({ id: 'console', x: 157, y: 327, radius: 46, label: 'FIELD CONSOLE' }),
  Object.freeze({ id: 'collimator', x: 360, y: 310, radius: 48, label: 'COLLIMATOR RIG' }),
  Object.freeze({ id: 'sample', x: 252, y: 342, radius: 37, label: 'ICE SAMPLE' }),
]);

export function getCollimatorPosition(collimator, time) {
  const platform = collimator.platform;
  const bob = platform ? Math.sin(time * platform.speed + platform.phase) * platform.amplitude : 0;
  const base = collimator.position || collimator;
  return {
    x: base.x + (collimator.thermal?.displacementX || 0),
    y: base.y + bob + (collimator.thermal?.displacementY || 0),
  };
}

export const STATIC_SOLIDS = Object.freeze([
  Object.freeze({ x: 126, y: 326, width: 27, height: 34 }),
]);

export const LEVELS = [
  {
    id: 1,
    title: 'The Stillwater Run',
    subtitle: 'A wide aperture, a first alignment.',
    startAngle: 0,
    aperture: { x: 724, y: 250, height: 88 },
    targets: [
      { id: 'relay', label: 'RELAY', type: 'circle', x: 520, y: 250, radius: 16 },
      { id: 'exit', label: 'EXIT', type: 'rect', x: 724, y: 250, width: 10, height: 88 },
    ],
    collimator: {
      x: 360, y: 250, efficiency: 0.88,
      platform: { y: 326, width: 126, height: 18, amplitude: 2.5, speed: 0.56, phase: 1.1 },
    },
    beamObstacles: [],
    scoreGoal: 8,
    iceberg: { x: 548, baseY: 165, width: 44, height: 45, amplitude: 36, speed: 0.48, phase: 1.2 },
  },
  {
    id: 2,
    title: 'The Needle Fjord',
    subtitle: 'A narrow slit and a restless floe.',
    startAngle: 0,
    aperture: { x: 724, y: 214, height: 46 },
    targets: [
      { id: 'relay', label: 'RELAY', type: 'circle', x: 520, y: 234, radius: 13 },
      { id: 'exit', label: 'EXIT', type: 'rect', x: 724, y: 214, width: 10, height: 46 },
    ],
    collimator: {
      x: 360, y: 250, efficiency: 0.96,
      platform: { y: 326, width: 140, height: 20, amplitude: 3.5, speed: 0.72, phase: 2.2 },
    },
    beamObstacles: [],
    scoreGoal: 10,
    iceberg: { x: 550, baseY: 238, width: 50, height: 68, amplitude: 92, speed: 0.72, phase: 2.4 },
  },
];
