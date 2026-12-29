// Graphics presets. Tune these numbers if the game lags.
const Settings = {
  presets: {
    low:    { pixelRatio: 0.7, view: 180, shadows: false },
    medium: { pixelRatio: 1,   view: 280, shadows: false },
    high:   { pixelRatio: Math.min(window.devicePixelRatio, 2), view: 450, shadows: true }
  },
  name: 'medium',
  get current() { return this.presets[this.name]; },
  load() {
    try {
      const saved = localStorage.getItem('planetx-quality');
      if (this.presets[saved]) this.name = saved;
    } catch (e) { /* storage blocked: keep medium */ }
  },
  save(name) {
    this.name = name;
    try { localStorage.setItem('planetx-quality', name); } catch (e) {}
  }
};
Settings.load();