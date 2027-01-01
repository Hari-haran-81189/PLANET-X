// Step 10: disc drone launch cutscene, three nests, supply mission
const Drone = {
  SITES: [[-330, -120], [300, -250], [180, 320]],
  NEED: { herb: 6, ore: 8 },
  stage: 'none', active: false, t: 0, base: { herb: 0, ore: 0 }, said: -1,

  init(scene) {
    this.scene = scene;
    const hull = Models.mat(0xaab4c4, 0.75, 0.25), dark = Models.mat(0x20242e, 0.6, 0.4),
          glow = new THREE.MeshBasicMaterial({ color: 0x55e6ff });
    // Disc drone: a smooth lathed saucer, dome, spinning ring of lights
    const profile = [[0, -0.3], [0.7, -0.26], [1.5, -0.06], [1.6, 0.02], [1.45, 0.1], [0.7, 0.3], [0, 0.34]]
      .map(p => new THREE.Vector2(p[0], p[1]));
    this.disc = new THREE.Group();
    Models.add(this.disc, new THREE.LatheGeometry(profile, 40), hull);
    Models.ball(this.disc, dark, 0.45, 0, 0.27, 0).scale.y = 0.55;
    Models.ball(this.disc, glow, 0.25, 0, -0.3, 0).scale.y = 0.4;
    this.ring = Models.group(this.disc, 0, 0, 0);
    Models.add(this.ring, new THREE.TorusGeometry(1.62, 0.05, 8, 48), dark).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      Models.ball(this.ring, glow, 0.09, Math.cos(a) * 1.62, 0, Math.sin(a) * 1.62);
    }
    this.beam = Models.add(this.disc, new THREE.ConeGeometry(7, 20, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x55e6ff, transparent: true, opacity: 0.18,
        depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 0, -10.3, 0);
    this.disc.visible = false;
    scene.add(this.disc);

    // Roof hatch: dark opening with two sliding doors
    this.hatch = new THREE.Group();
    Models.box(this.hatch, dark, 3.6, 0.08, 3.6, 0, 0, 0);
    this.doors = [-1, 1].map(s => Models.box(this.hatch, hull, 1.75, 0.12, 3.5, s * 0.88, 0.1, 0));
    this.hatch.visible = false;
    scene.add(this.hatch);

    // Nests: woven branches, glowing eggs and bones
    const wood = Models.mat(0x4a3424), egg = new THREE.MeshStandardMaterial({ color: 0xd8a860, emissive: 0x7a2a08 }),
          bone = Models.mat(0xe4dcc4);
    this.nests = [];
    for (const [x, z] of this.SITES) {
      const n = new THREE.Group();
      n.position.set(x, World.height(x, z), z);
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * 6.28, r = 4 + Math.random() * 2;
        const stick = Models.add(n, new THREE.CylinderGeometry(0.1, 0.18, 3, 5), i % 9 ? wood : bone,
          Math.cos(a) * r, 0.3 + Math.random() * 0.9, Math.sin(a) * r);
        stick.rotation.set(Math.PI / 2 + Math.random() * 0.5 - 0.25, 0, a + Math.random() * 0.6, 'YXZ');
        stick.rotation.y = -a;
      }
      for (let i = 0; i < 5; i++)
        Models.ball(n, egg, 0.55, Math.cos(i * 1.3) * 1.7, 0.6, Math.sin(i * 1.3) * 1.7).scale.y = 1.4;
      scene.add(n);
      this.nests.push(n);
    }
    this.load();
  },

  load(save) {
    this.stage = save ? save.stage : 'none';
    this.base = save ? save.base : { herb: 0, ore: 0 };
    this.active = false;
    this.disc.visible = this.hatch.visible = false;
  },
  data() { return { stage: this.stage, base: this.base }; },
  revealed() { return this.stage === 'supplies' || this.stage === 'ready'; },

  got(kind) { return Math.min(this.NEED[kind], Forge.gathered[kind] - this.base[kind]); },

  text() {
    if (this.stage === 'launch') return Story.guide(0, 160, 'Press N at the ship to launch the drone ');
    if (this.stage === 'supplies') return 'Prepare for the nests: herbs ' + this.got('herb') + '/6, ore ' +
      this.got('ore') + '/8, bombs ' + Math.min(2, Forge.bombs + Forge.superBombs) + '/2';
    if (this.stage === 'ready') return 'Ready. Three nests are marked on your map.';
    return null;
  },

  key(code) {
    if (code === 'KeyN' && this.stage === 'launch' && !this.active && Math.hypot(Player.pos.x, Player.pos.z - 160) < 30) {
      // Find the roof of whatever ship model is loaded
      const hit = new THREE.Raycaster(new THREE.Vector3(0, 100, 160), new THREE.Vector3(0, -1, 0))
        .intersectObject(Level.shipGroup, true)[0];
      this.roof = hit ? hit.point.y + 0.05 : World.height(0, 160) + 7;
      this.hatch.position.set(0, this.roof, 160);
      this.hatch.visible = true;
      this.active = true;
      this.t = 0;
      this.said = -1;
      this.scene.fog.far = 650;
      Player.keys = {};
      Weapons.held = false;
      if (Sound.ctx) { Sound.noise(2.5, 350, 0.6); Sound.tone(70, 110, 2.5, 0.3, 'sawtooth'); }
    } else if (code === 'KeyQ' && this.active) this.end();
  },

  caption(i, speaker, line) {
    const box = document.getElementById('sub');
    box.hidden = false;
    document.getElementById('speaker').textContent = speaker;
    document.getElementById('line').textContent = line;
    if (this.said !== i) {
      this.said = i;
      if (Sound.ctx) Sound.tone(900, 1500, 0.3, 0.15);
    }
  },

  end() {
    this.active = false;
    this.disc.visible = this.hatch.visible = false;
    document.getElementById('sub').hidden = true;
    World.applyQuality();      // normal fog again
    this.stage = 'supplies';
    this.base = { herb: Forge.gathered.herb, ore: Forge.gathered.ore };
    Story.say(['Commando', 'Three nests. Gather supplies and build bombs before we go.']);
    saveGame();
  },

  // Camera shots. Returns after placing the camera
  film(dt, camera) {
    const t = this.t += dt, d = this.disc, y = this.roof;
    this.ring.rotation.y += dt * 7;
    this.doors.forEach((m, i) => m.position.x = (i ? 1 : -1) * (0.88 + Math.min(1.7, Math.max(0, t - 0.8))));
    d.visible = t > 3;
    this.beam.visible = t > 12;
    if (t < 12) {
      const lift = Math.min(4, Math.max(0, t - 3.5) * 1.3), away = Math.max(0, t - 9);
      d.position.set(away * away * -7, y + lift + away * away * 5, 160 - away * away * 9);
      if (t < 4) camera.position.set(9 - t * 0.6, y + 4, 148 + t * 0.4);
      else {
        const a = (t - 4) * 0.35;
        camera.position.set(Math.sin(a) * 10, y + 3.5, 160 - Math.cos(a) * 10);
      }
      camera.lookAt(t < 4 ? new THREE.Vector3(0, y, 160) : d.position);
      this.caption(t < 4 ? 0 : 1, 'Robot', t < 4 ? 'Opening the drone bay.' : 'Survey drone launched.');
    } else {
      const i = Math.min(2, Math.floor((t - 12) / 4.5)), k = (t - 12) % 4.5;
      const [x, z] = this.SITES[i], ground = World.height(x, z), a = k * 0.25 + i * 2;
      d.position.set(x - 8 + k * 3.5, ground + 21, z);
      camera.position.set(x + Math.cos(a) * 34, ground + 44 - k * 3, z + Math.sin(a) * 34);
      camera.lookAt(x, ground + 6, z);
      this.caption(2 + i, 'Commando', ['There. A nest, and eggs.', 'A second one. Bigger than I feared.',
        'Three nests. That is where they breed.'][i]);
      if (t > 25.5) this.end();
    }
    document.getElementById('subkeys').hidden = false;
  },

  update() {
    if (this.stage === 'none' && Trap.stage === 'done' && !Story.lines.length) this.stage = 'launch';
    if (this.stage === 'supplies' && this.got('herb') >= 6 && this.got('ore') >= 8 &&
        Forge.bombs + Forge.superBombs >= 2) {
      this.stage = 'ready';
      Story.say(['Soldier 2', 'We have what we need. Time to destroy those nests.']);
      saveGame();
    }
  }
};