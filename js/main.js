import { AudioManager } from './audio.js';
import { Game } from './game.js';
import { MenuController } from './menu.js';

const canvas = document.querySelector('#game-canvas');

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Fjord Collimator could not find its game canvas.');
}

const audio = new AudioManager();
const elements = {
  angle: document.querySelector('#angle-control'),
  angleLabel: document.querySelector('#angle-label'),
  angleReadout: document.querySelector('#angle-readout'),
  focus: document.querySelector('#focus-control'),
  focusReadout: document.querySelector('#focus-readout'),
  alignmentProgress: document.querySelector('#alignment-progress'),
  alignmentValue: document.querySelector('#alignment-value'),
  alignmentState: document.querySelector('#alignment-state'),
  targetProgress: document.querySelector('#target-progress'),
  targetProgressValue: document.querySelector('#target-progress-value'),
  objectiveText: document.querySelector('#objective-text'),
  timer: document.querySelector('#countdown-timer'),
  stability: document.querySelector('#field-stability'),
  thermal: document.querySelector('#thermal-control'),
  thermalReadout: document.querySelector('#thermal-readout'),
  temperature: document.querySelector('#temperature-value'),
  temperatureFill: document.querySelector('#temperature-fill'),
  temperaturePhase: document.querySelector('#temperature-phase'),
  warning: document.querySelector('#environment-warning'),
  fire: document.querySelector('#fire-button'),
  reset: document.querySelector('#reset-button'),
  score: document.querySelector('#score'),
  scoreGoal: document.querySelector('#score-goal'),
  levelName: document.querySelector('#level-name'),
  levelTitle: document.querySelector('#level-title'),
  status: document.querySelector('#status-message'),
};

let game = null;
let menu;
menu = new MenuController({
  gameApp: document.querySelector('#game-app'),
  menuLayer: document.querySelector('#menu-layer'),
  audio,
  elements: {
    play: document.querySelector('#play-button'),
    levels: document.querySelector('#levels-button'),
    how: document.querySelector('#how-button'),
    settings: document.querySelector('#settings-button'),
    backButtons: document.querySelectorAll('[data-menu]'),
    levelButtons: document.querySelectorAll('.level-launch'),
    levelTwoCard: document.querySelector('#level-two-card'),
    levelTwoButton: document.querySelector('#level-two-launch'),
    levelTwoLock: document.querySelector('#level-two-lock'),
    music: document.querySelector('#music-toggle'),
    effects: document.querySelector('#sfx-toggle'),
    motion: document.querySelector('#motion-toggle'),
    views: document.querySelectorAll('.menu-view'),
  },
  createGame: () => {
    game = new Game(canvas, elements, audio);
    document.querySelector('#menu-button').addEventListener('click', () => menu.showMenu());
    return game;
  },
});
