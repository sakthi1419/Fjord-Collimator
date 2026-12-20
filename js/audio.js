const AUDIO_KEYS = Object.freeze({
  music: 'fjord-collimator-music',
  effects: 'fjord-collimator-effects',
});

const SOUND_PRESETS = Object.freeze({
  adjust: { start: 390, end: 520, duration: .12, type: 'triangle', volume: .06 },
  beam: { start: 170, end: 720, duration: .34, type: 'sawtooth', volume: .08 },
  target: { start: 660, end: 1050, duration: .2, type: 'sine', volume: .09 },
  temperature: { start: 310, end: 255, duration: .28, type: 'sine', volume: .035 },
  calving: { start: 92, end: 54, duration: .7, type: 'triangle', volume: .1 },
  'ice-move': { start: 185, end: 148, duration: .18, type: 'triangle', volume: .025 },
  victory: { start: 523, end: 784, duration: .72, type: 'sine', volume: .09 },
  gameover: { start: 280, end: 92, duration: .8, type: 'triangle', volume: .08 },
});

export class AudioManager {
  constructor() {
    this.context = null;
    this.musicEnabled = localStorage.getItem(AUDIO_KEYS.music) !== 'false';
    this.effectsEnabled = localStorage.getItem(AUDIO_KEYS.effects) !== 'false';
    this.musicGain = null;
    this.musicNodes = [];
  }

  unlock() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!this.context) this.context = new AudioContextClass();
    if (this.context.state === 'suspended') this.context.resume();
    if (this.musicEnabled) this.startMusic();
  }

  startMusic() {
    if (!this.context || this.musicNodes.length) {
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicEnabled ? .035 : 0, this.context.currentTime, .35);
      return;
    }

    const context = this.context;
    const master = context.createGain();
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    master.gain.value = 0;
    filter.connect(master);
    master.connect(context.destination);
    const oscillators = [
      { frequency: 55, gain: .52, type: 'sine' },
      { frequency: 82.41, gain: .24, type: 'triangle' },
      { frequency: 110, gain: .13, type: 'sine' },
    ].map(note => {
      const oscillator = context.createOscillator();
      const voiceGain = context.createGain();
      oscillator.type = note.type;
      oscillator.frequency.value = note.frequency;
      voiceGain.gain.value = note.gain;
      oscillator.connect(voiceGain);
      voiceGain.connect(filter);
      oscillator.start();
      return oscillator;
    });
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = .08;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    master.gain.setTargetAtTime(this.musicEnabled ? .035 : 0, context.currentTime, .8);
    this.musicGain = master;
    this.musicNodes = [...oscillators, lfo];
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    localStorage.setItem(AUDIO_KEYS.music, String(this.musicEnabled));
    if (this.musicEnabled) this.startMusic();
    else if (this.musicGain && this.context) {
      this.musicGain.gain.setTargetAtTime(0, this.context.currentTime, .15);
    }
  }

  setEffectsEnabled(enabled) {
    this.effectsEnabled = Boolean(enabled);
    localStorage.setItem(AUDIO_KEYS.effects, String(this.effectsEnabled));
  }

  play(name) {
    if (!this.effectsEnabled || !this.context) return;
    const preset = SOUND_PRESETS[name];
    if (!preset) return;
    if (name === 'victory') {
      [523, 659, 784].forEach((frequency, index) => {
        this.playTone({ ...preset, start: frequency, end: frequency * 1.18 }, index * .12);
      });
      return;
    }
    this.playTone(preset);
  }

  playTone(preset, delay = 0) {
    if (!this.context) return;
    const context = this.context;
    const startAt = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = preset.type;
    oscillator.frequency.setValueAtTime(preset.start, startAt);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, preset.end), startAt + preset.duration);
    volume.gain.setValueAtTime(.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(preset.volume, startAt + .025);
    volume.gain.exponentialRampToValueAtTime(.0001, startAt + preset.duration);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + preset.duration + .03);
  }
}
