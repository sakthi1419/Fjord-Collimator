import { Game } from './game.js';

const canvas = document.querySelector('#game-canvas');

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Fjord Collimator could not find its game canvas.');
}

new Game(canvas, {
  angle: document.querySelector('#angle-control'),
  angleReadout: document.querySelector('#angle-readout'),
  focus: document.querySelector('#focus-control'),
  focusReadout: document.querySelector('#focus-readout'),
  alignmentProgress: document.querySelector('#alignment-progress'),
  alignmentValue: document.querySelector('#alignment-value'),
  alignmentState: document.querySelector('#alignment-state'),
  fire: document.querySelector('#fire-button'),
  reset: document.querySelector('#reset-button'),
  score: document.querySelector('#score'),
  scoreGoal: document.querySelector('#score-goal'),
  levelName: document.querySelector('#level-name'),
  status: document.querySelector('#status-message'),
  temperature: document.querySelector('#temperature-value'),
  temperatureFill: document.querySelector('#temperature-fill'),
});
