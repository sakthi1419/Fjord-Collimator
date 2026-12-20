const STORAGE = Object.freeze({
  levelTwoUnlocked: 'fjord-collimator-level-two-unlocked',
  reducedMotion: 'fjord-collimator-reduced-motion',
});

export class MenuController {
  constructor({ gameApp, menuLayer, createGame, audio, elements }) {
    this.gameApp = gameApp;
    this.menuLayer = menuLayer;
    this.createGame = createGame;
    this.audio = audio;
    this.elements = elements;
    this.game = null;
    this.reducedMotion = localStorage.getItem(STORAGE.reducedMotion) === 'true';
    this.bindEvents();
    this.updateSettings();
    this.updateLevelLock();
  }

  bindEvents() {
    this.elements.play.addEventListener('click', () => this.play());
    this.elements.levels.addEventListener('click', () => this.show('levels'));
    this.elements.how.addEventListener('click', () => this.show('how'));
    this.elements.settings.addEventListener('click', () => this.show('settings'));
    for (const button of this.elements.backButtons) {
      button.addEventListener('click', () => this.show(button.dataset.menu || 'main'));
    }
    for (const button of this.elements.levelButtons) {
      button.addEventListener('click', () => this.startLevel(Number(button.dataset.level)));
    }
    this.elements.music.addEventListener('click', () => {
      this.audio.setMusicEnabled(!this.audio.musicEnabled);
      this.updateSettings();
    });
    this.elements.effects.addEventListener('click', () => {
      this.audio.setEffectsEnabled(!this.audio.effectsEnabled);
      this.updateSettings();
    });
    this.elements.motion.addEventListener('click', () => {
      this.reducedMotion = !this.reducedMotion;
      localStorage.setItem(STORAGE.reducedMotion, String(this.reducedMotion));
      document.body.classList.toggle('reduced-motion', this.reducedMotion);
      if (this.game) this.game.setReducedMotion(this.reducedMotion);
      this.updateSettings();
    });
    window.addEventListener('fjord:level-complete', event => {
      if (event.detail.levelId === 1) {
        localStorage.setItem(STORAGE.levelTwoUnlocked, 'true');
        this.updateLevelLock();
      }
    });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !this.menuLayer.hidden) this.play();
    });
  }

  show(view) {
    this.menuLayer.hidden = false;
    for (const panel of this.elements.views) panel.hidden = panel.id !== `menu-${view}`;
  }

  showMenu() {
    if (this.game) this.game.setPaused(true);
    this.gameApp.hidden = true;
    this.show('main');
  }

  play() {
    if (this.game) {
      this.enterGame();
      return;
    }
    this.startLevel(0);
  }

  startLevel(levelIndex) {
    if (levelIndex === 1 && !this.isLevelTwoUnlocked()) return;
    if (!this.game) this.game = this.createGame();
    this.game.loadLevel(levelIndex);
    this.enterGame();
  }

  enterGame() {
    this.audio.unlock();
    this.game.setReducedMotion(this.reducedMotion);
    this.game.setPaused(false);
    this.menuLayer.hidden = true;
    this.gameApp.hidden = false;
  }

  updateLevelLock() {
    const unlocked = this.isLevelTwoUnlocked();
    this.elements.levelTwoCard.classList.toggle('is-locked', !unlocked);
    this.elements.levelTwoButton.disabled = !unlocked;
    this.elements.levelTwoLock.textContent = unlocked ? 'AVAILABLE' : 'LOCKED';
    this.elements.levelTwoButton.textContent = unlocked ? 'ENTER CHANNEL ↗' : 'COMPLETE LEVEL 01 TO UNLOCK';
  }

  isLevelTwoUnlocked() {
    return localStorage.getItem(STORAGE.levelTwoUnlocked) === 'true';
  }

  updateSettings() {
    this.setToggle(this.elements.music, this.audio.musicEnabled);
    this.setToggle(this.elements.effects, this.audio.effectsEnabled);
    this.setToggle(this.elements.motion, this.reducedMotion);
    document.body.classList.toggle('reduced-motion', this.reducedMotion);
  }

  setToggle(button, enabled) {
    button.textContent = enabled ? 'ON' : 'OFF';
    button.setAttribute('aria-pressed', String(enabled));
    button.classList.toggle('is-on', enabled);
  }
}
