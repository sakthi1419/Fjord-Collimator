export const WORLD = Object.freeze({ width: 800, height: 500 });

export const LEVELS = [
  {
    id: 1,
    title: 'The Stillwater Run',
    subtitle: 'A wide aperture, a first alignment.',
    startAngle: 0,
    aperture: { x: 724, y: 250, height: 88 },
    collimator: { x: 360, y: 250, efficiency: 0.88 },
    scoreGoal: 8,
    iceberg: { x: 548, baseY: 165, width: 44, height: 45, amplitude: 36, speed: 0.48, phase: 1.2 },
  },
  {
    id: 2,
    title: 'The Needle Fjord',
    subtitle: 'A narrow slit and a restless floe.',
    startAngle: 0,
    aperture: { x: 724, y: 214, height: 46 },
    collimator: { x: 360, y: 250, efficiency: 0.96 },
    scoreGoal: 10,
    iceberg: { x: 550, baseY: 238, width: 50, height: 68, amplitude: 92, speed: 0.72, phase: 2.4 },
  },
];
