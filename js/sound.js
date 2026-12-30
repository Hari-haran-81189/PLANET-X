// All sound effects are made in code with Web Audio. M = mute.
const Sound = {
  ctx: null, muted: false, was: {}, timers: {},

  start() {                       // browsers only allow sound after a click or key
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const a = this.ctx = new AC();
    this.out = a.createGain();
    this.out.gain.value = 0.7;
    this.out.connect(a.destination);
    this.noiseData = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = this.noiseData.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Loops that stay silent until needed
    this.wind = this.loop(400, 'lowpass');
    this.fire = this.loop(900, 'bandpass');
    this.herd = this.loop(110, 'lowpass');
  },

  loop(freq, type) {
    const a = this.ctx, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = this.noiseData;
    src.loop = true;
    f.type = type;
    f.frequency.value = freq;
    g.gain.value = 0;
    src.connect(f).connect(g).connect(this.out);
    src.start();
    return g.gain;
  },

  fade(gain, value) { gain.setTargetAtTime(value, this.ctx.currentTime, 0.2); },

  // A burst of filtered noise: shots, steps, thumps
  noise(dur, freq, vol, delay = 0) {
    const a = this.ctx, t = a.currentTime + delay;
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = this.noiseData;
    f.type = 'lowpass';
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random());
    src.stop(t + dur);
  },

  // A sliding tone: beeps, chirps, roars
  tone(from, to, dur, vol, type = 'sine', delay = 0) {
    const a = this.ctx, t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur);
  },

  shot(i, vol) {
    const [dur, freq, low] = [[0.16, 2600, 110], [0.22, 1800, 90], [0.09, 3800, 160]][i];
    this.noise(dur, freq, vol);
    this.tone(low * 2, low * 0.5, dur, vol * 0.7, 'square');
  },

  roar(vol) {
    this.tone(190, 55, 1.6, vol, 'sawtooth');
    this.tone(143, 47, 1.7, vol * 0.8, 'sawtooth');
    this.noise(1.5, 700, vol * 0.8);
  },

  // True every `gap` seconds
  every(name, gap, dt) {
    this.timers[name] = (this.timers[name] || 0) - dt;
    if (this.timers[name] > 0) return false;
    this.timers[name] = gap;
    return true;
  },

  // Watches the game and plays a sound when something changes
  update(dt, state) {
    if (!this.ctx) return;
    if (state === 'paused') { if (this.ctx.state === 'running') this.ctx.suspend(); return; }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const playing = state === 'playing', was = this.was;
    const g = Weapons.guns[Weapons.i], beast = Story.beast;
    const near = beast.visible ? Math.max(0, 1 - beast.position.distanceTo(Player.pos) / 80) : 0;

    if (playing) {
      if (was.gun === Weapons.i && g.ammo < was.ammo) this.shot(Weapons.i, 0.5);
      if (Weapons.loading && !was.loading) {
        this.noise(0.08, 3000, 0.25);
        this.noise(0.1, 2000, 0.35, g.reload * 0.8);
      }
      if (Weapons.medikits < was.kits) this.tone(330, 880, 0.9, 0.2);
      if (Weapons.health < was.health - 0.5 && this.every('hurt', 0.5, 1)) this.tone(160, 70, 0.3, 0.4, 'triangle');
      const moved = Math.hypot(Player.pos.x - was.x, Player.pos.z - was.z);
      if (Player.onGround && !Player.perch && moved > dt * 1.5 &&
          this.every('step', moved > dt * 7 ? 0.29 : 0.45, dt)) this.noise(0.09, 500, 0.22);
      if (Scan.progress > 0 && this.every('scan', 0.18, dt)) this.tone(500 + Scan.progress * 900, 700 + Scan.progress * 900, 0.12, 0.1);
      if (Scan.done.length > was.scans) { this.tone(880, 880, 0.12, 0.2); this.tone(1320, 1320, 0.2, 0.2, 'sine', 0.13); }
      Squad.list.forEach((s, i) => {
        const on = !!(s.tracer && s.tracer.visible);
        if (on && !was['s' + i]) this.shot(0, 0.14);
        was['s' + i] = on;
      });
      if (Story.stage !== was.stage && ['sight', 'fight', 'adult', 'chase'].includes(Story.stage)) this.roar(0.5);
      if ((Story.stage === 'fight' || Story.stage === 'chase') && this.every('roar', 5 + Math.random() * 3, dt)) this.roar(0.2 + near * 0.3);
      if ((Story.stage === 'done' && was.stage === 'fight') || (Story.stage === 'drop' && was.stage === 'chase')) this.tone(220, 35, 2.2, 0.5, 'sawtooth');
      if (Story.stage === 'radio' && this.every('radio', 1.4, dt)) this.tone(1500, 900, 0.07, 0.06, 'square');
      // Jungle life: random bird calls
      if (this.every('bird', 2 + Math.random() * 5, dt)) {
        const f = 1400 + Math.random() * 1600;
        for (let k = 0; k < 3; k++) this.tone(f, f * 1.3, 0.11, 0.05, 'sine', k * 0.15);
      }
    }

    // Loops
    this.fade(this.wind, playing ? 0.035 : state === 'cutscene' ? 0.03 : 0.05);
    this.fade(this.fire, playing && Story.glow.intensity > 0 ? 0.15 + near * 0.5 : 0);
    let stamp = 0;
    if (playing && Animals.stampede) {
      const d = Math.min(...Animals.bulls.map(b => b.g.position.distanceTo(Player.pos)));
      stamp = Math.max(0.15, 1.2 - d / 60);
      if (this.every('hoof', 0.11, dt)) this.noise(0.12, 220, stamp * 0.6);
    }
    this.fade(this.herd, stamp);
    // Rumble of the jump drive
    const warp = state === 'cutscene' && Cutscene.inSpace() && Cutscene.lines[Cutscene.i][2] === 'warp';
    if (warp && !was.warp) { this.tone(60, 900, 6, 0.3, 'sawtooth'); this.noise(7, 600, 0.35); }

    Object.assign(was, { warp, gun: Weapons.i, ammo: g.ammo, loading: Weapons.loading, kits: Weapons.medikits,
      health: Weapons.health, x: Player.pos.x, z: Player.pos.z, scans: Scan.done.length, stage: Story.stage });
  }
};

addEventListener('mousedown', () => Sound.start());
addEventListener('keydown', e => {
  Sound.start();
  if (e.code === 'KeyM' && Sound.ctx) {
    Sound.muted = !Sound.muted;
    Sound.out.gain.value = Sound.muted ? 0 : 0.7;
  }
});