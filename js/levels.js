export const WORLD = Object.freeze({ width: 800, height: 500 });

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
    subtitle: 'A calm channel. Start with a simple alignment.',
    objective: 'Align the five-ray beam through the relay and exit apertures.',
    playerStart: { x: 190, y: 337 },
    environment: { snowfall: 0.45, aurora: 0.28, waveMotion: 0.35 },
    startAngle: 0,
    aperture: { x: 724, y: 250, height: 88 },
    targets: [
      { id: 'relay', label: 'RELAY', type: 'circle', x: 520, y: 250, radius: 36 },
      { id: 'exit', label: 'EXIT', type: 'rect', x: 724, y: 250, width: 10, height: 88 },
    ],
    collimator: {
      x: 360, y: 250, efficiency: 0.88,
      platform: { y: 326, width: 126, height: 18, amplitude: 0.7, speed: 0.24, phase: 1.1 },
    },
    beamObstacles: [],
    scoreGoal: 8,
    timeLimit: 120,
    iceberg: { x: 568, baseY: 157, width: 40, height: 38, amplitude: 12, speed: 0.24, phase: 1.2 },
    thermal: {
      minTemperature: -20, maxTemperature: -16, cycleSpeed: 0.12, cycleOffset: 0.8,
      baseLensSpacing: 12, maxLensSpacing: 1.2, platformShiftX: 0.5, platformShiftY: 0.8,
      mechanicalDrift: 0.003, alignmentPenalty: 0.012,
    },
  },
  {
    id: 2,
    title: 'The Needle Fjord',
    subtitle: 'A narrow slit and a restless floe.',
    objective: 'Steer the parallel bundle through the moving relay and narrow exit.',
    playerStart: { x: 190, y: 337 },
    environment: { snowfall: 1, aurora: 0.85, waveMotion: 0.9 },
    startAngle: 0,
    aperture: { x: 724, y: 214, height: 46 },
    targets: [
      { id: 'relay', label: 'RELAY', type: 'circle', x: 610, y: 232, radius: 22 },
      { id: 'exit', label: 'EXIT', type: 'rect', x: 724, y: 214, width: 10, height: 46 },
    ],
    collimator: {
      id: 'fjord-primary', label: 'PRIMARY', x: 360, y: 250, efficiency: 0.96, inputRadius: 52,
      platform: { y: 326, width: 140, height: 20, amplitude: 3.5, speed: 0.72, phase: 2.2 },
    },
    additionalCollimators: [
      {
        id: 'fjord-relay', label: 'RELAY', x: 500, y: 250, efficiency: 0.92, startAngle: -0.04,
        inputRadius: 52, linkedTo: 'fjord-primary',
        platform: { y: 326, width: 112, height: 18, amplitude: 4.5, speed: 0.85, phase: 3.6 },
      },
    ],
    beamObstacles: [],
    scoreGoal: 10,
    timeLimit: 150,
    iceberg: { x: 550, baseY: 238, width: 50, height: 68, amplitude: 92, speed: 0.72, phase: 2.4 },
    thermal: {
      minTemperature: -28, maxTemperature: -8, cycleSpeed: 0.34, cycleOffset: 0.3,
      baseLensSpacing: 13, maxLensSpacing: 4, platformShiftX: 2, platformShiftY: 3.5,
      mechanicalDrift: 0.015, alignmentPenalty: 0.045,
    },
    calving: {
      warningDuration: 4,
      travelDuration: 16,
      restDuration: 4,
      events: [
        {
          id: 'west-calving',
          spawnX: 810, spawnY: 219,
          endX: 395, endY: 292,
          width: 66, height: 82,
          bobAmplitude: 14, phase: 1.4,
        },
        {
          id: 'east-calving',
          spawnX: -12, spawnY: 314,
          endX: 602, endY: 276,
          width: 60, height: 74,
          bobAmplitude: 11, phase: 3.1,
        },
      ],
    },
  },
];
