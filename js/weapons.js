// Guns, shooting, reload, health, medikits and HUD
const Weapons = {
  guns: [
    { name: 'Rifle', mag: 30, max: 90, delay: 0.11, auto: true, reload: 1.6, length: 0.75 },
    { name: 'Pistol', mag: 12, max: 48, delay: 0.25, auto: false, reload: 1.0, length: 0.34 },
    { name: 'SMG', mag: 60, max: 180, delay: 0.07, auto: true, reload: 2.0, length: 0.56 },
    { name: 'Free hands', mag: 0, max: 0, delay: 0, auto: false, reload: 0, length: 0 }
  ],
  i: 0, health: 100, shown: 100, medikits: 3, cooldown: 0, loading: 0, kick: 0, held: false,

  init(scene) {
    this.world = scene;
    // The gun has its own scene, drawn on top, so it never pokes into walls
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x54405a, 1));
    const sun = new THREE.DirectionalLight(0xffdcb0, 1.2);
    sun.position.set(-1, 2, 1);
    this.scene.add(sun);
    this.hold = new THREE.Group();
    this.scene.add(this.hold);
    this.models = this.guns.map(g => {       // simple stand-in until the model loads
      const m = new THREE.Group();
      m.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, g.length),
        new THREE.MeshStandardMaterial({ color: 0x555f6e })));
      this.hold.add(m);
      return m;
    });
    // Gloved hands and sleeves
    const glove = Models.mat(0x1d1f22), sleeve = Models.mat(0x6a5136);
    // An arm from the wrist down and out of the screen
    const arm = (parent, from, to) => {
      const start = new THREE.Vector3(...from), dir = new THREE.Vector3(...to).sub(start);
      const part = (r0, r1, a0, a1, mat) => {
        const m = Models.add(parent, new THREE.CylinderGeometry(r1, r0, dir.length() * (a1 - a0), 14), mat);
        m.position.copy(start).addScaledVector(dir, (a0 + a1) / 2);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      };
      part(0.026, 0.032, 0, 0.14, glove);       // glove cuff
      part(0.034, 0.075, 0.12, 1, sleeve);      // sleeve
    };
    this.grip = Models.group(this.hold, 0, 0, 0);
    this.right = Models.group(this.grip, 0, 0, 0);
    this.left = Models.group(this.grip, 0, 0, 0);
    this.hand(this.right, glove, 0.035, -0.09, 0.08, -Math.PI / 2, 0.75);
    arm(this.right, [0.045, -0.1, 0.11], [0.27, -0.45, 0.5]);
    this.hand(this.left, glove, -0.07, -0.07, -0.14, Math.PI / 2, 0.75);
    arm(this.left, [-0.08, -0.08, -0.11], [-0.45, -0.45, 0.35]);
    this.empty = [-1, 1].map(s => {           // free hands
      const g = Models.group(this.models[3], 0, 0, 0), x = s * 0.21 - 0.17;
      this.hand(g, glove, x, -0.07, -0.05, s * 0.35, 0.3);
      arm(g, [x, -0.08, -0.01], [x + s * 0.18, -0.42, 0.45]);
      return g;
    });
    this.models[3].children.shift();   // drop the stand-in box
    this.sway = { x: 0, y: 0, yaw: 0, pitch: 0, phase: 0, move: 0, draw: 0, last: 0, px: 0, pz: 0 };
    this.flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.06),
      new THREE.MeshBasicMaterial({ color: 0xffd98a, blending: THREE.AdditiveBlending, transparent: true }));
    this.hold.add(this.flash);
    this.tracer = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xffe2a0 }));
    this.tracer.frustumCulled = false;
    this.spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), this.flash.material);
    scene.add(this.tracer, this.spark);
    this.dir = new THREE.Vector3();
    addEventListener('mousedown', e => {
      if (e.button === 0 && document.pointerLockElement) { this.held = true; this.clicked = true; }
    });
    addEventListener('mouseup', () => this.held = false);
    addEventListener('keydown', e => {
      if (e.code === 'KeyJ' && !e.repeat && document.pointerLockElement) this.held = this.clicked = true;
    });
    addEventListener('keyup', e => { if (e.code === 'KeyJ') this.held = false; });
    this.load();
  },

  // A gloved hand: palm, four curled fingers and a thumb. Fingers point to -z.
  hand(parent, mat, x, y, z, roll, curl) {
    const h = Models.group(parent, x, y, z);
    h.rotation.z = roll;
    Models.box(h, mat, 0.076, 0.03, 0.075, 0, 0, 0);
    const finger = (px, pz, turn, size) => {
      let joint = Models.group(h, px, 0, pz);
      joint.rotation.set(Math.PI / 2, 0, turn);
      for (let k = 0; k < 3; k++) {
        const len = size * (1 - k * 0.15);
        Models.limb(joint, mat, 0.0095 - k * 0.001, 0.0085 - k * 0.001, len);
        joint = Models.group(joint, 0, -len, 0);
        joint.rotation.x = -curl;
      }
    };
    for (let f = 0; f < 4; f++) finger(-0.028 + f * 0.0187, -0.036, 0, f === 3 ? 0.026 : 0.032);
    finger(roll > 0 ? 0.04 : -0.04, 0, roll > 0 ? 0.5 : -0.5, 0.028);   // thumb
    return h;
  },

  setModel(i, model) {
    if (i === 0) this.rifleReady = true;
    model.traverse(o => {
      if (!o.isMesh) return;
      const tone = { Main: 0x8f9aab, White: 0xdfe6ee, Grey: 0x3b414c, Black: 0x14171c }[o.material.name];
      o.material = new THREE.MeshStandardMaterial({ color: tone || 0x666666, metalness: 0.55, roughness: 0.35 });
    });
    const box = new THREE.Box3().setFromObject(model);
    const s = this.guns[i].length / (box.max.x - box.min.x);
    const c = box.getCenter(new THREE.Vector3());
    model.position.sub(c);
    const turn = new THREE.Group();
    turn.add(model);
    turn.scale.setScalar(s);
    turn.rotation.y = Math.PI / 2;     // barrel points forward
    this.models[i].clear();
    this.models[i].add(turn);
  },

  // Restore from a save, or start fresh
  load(save) {
    this.i = save ? save.gun : 0;
    this.health = this.shown = save ? save.health : 100;
    this.medikits = save ? save.medikits : 3;
    this.guns.forEach((g, i) => {
      g.ammo = save ? (save.ammo[i] || [0])[0] : g.mag;
      g.spare = save ? (save.ammo[i] || [0, 0])[1] : g.max;
    });
    this.loading = 0;
    this.held = this.clicked = false;
  },
  data() {
    return { gun: this.i, health: this.health, medikits: this.medikits,
      ammo: this.guns.map(g => [g.ammo, g.spare]) };
  },

  key(code) {
    const g = this.guns[this.i];
    if (code === 'KeyV') Bombs.cycle();
    if (code === 'KeyQ' && Bombs.kind) return Bombs.equip(null);
    if (code === 'KeyQ') { this.i = (this.i + 1) % 4; this.loading = 0; }
    if (code === 'KeyR' && !this.loading && g.ammo < g.mag && g.spare) this.loading = g.reload;
    if (code === 'KeyH' && this.medikits && this.health < 100) {
      this.medikits--;
      this.health = Math.min(100, this.health + 50);
    }
  },

  // How far the bullet flies before hitting ground, a tree, rock or the ship
  range(from, d) {
    let best = 120;
    const flat = d.x * d.x + d.z * d.z;
    for (const c of World.colliders) {
      const t = ((c.x - from.x) * d.x + (c.z - from.z) * d.z) / flat;
      if (t < 0 || t > best || Math.hypot(from.x + d.x * t - c.x, from.z + d.z * t - c.z) > c.r) continue;
      const y = from.y + d.y * t;
      if (y < c.top && y < World.height(c.x, c.z) + 12) best = t;
    }
    for (let t = 1; t < best; t++)
      if (from.y + d.y * t < World.height(from.x + d.x * t, from.z + d.z * t)) return t;
    return best;
  },

  shoot(camera) {
    const g = this.guns[this.i];
    g.ammo--;
    this.cooldown = g.delay;
    this.kick = 1;
    camera.getWorldDirection(this.dir);
    const power = [12, 20, 8][this.i] * this.boost();
    const reach = Nests.hit(camera.position, this.dir,
      Story.hit(camera.position, this.dir, this.range(camera.position, this.dir), power), power);
    const end = camera.position.clone().addScaledVector(this.dir, reach);
    const start = new THREE.Vector3(0.18, -0.16, -0.9).applyMatrix4(camera.matrixWorld);
    this.tracer.geometry.setFromPoints([start, end]);
    this.spark.position.copy(end);
  },

  // Special bullets: three times the damage, blue tracer, one used per shot
  boost() {
    const on = Forge.useSpecial && Forge.special > 0;
    if (on) Forge.special--;
    this.tracer.material.color.set(on ? 0x55e6ff : 0xffe2a0);
    return on ? 3 : 1;
  },

  update(dt, camera, time) {
    if (Story.stage === 'carry') { this.i = 3; this.loading = 0; }   // hands are full
    const g = this.guns[this.i];
    this.cooldown -= dt;
    if (this.loading && (this.loading -= dt) <= 0) {
      const n = Math.min(g.mag - g.ammo, g.spare);
      g.ammo += n;
      g.spare -= n;
      this.loading = 0;
    }
    camera.updateMatrixWorld();
    if (g.mag && (this.clicked || (this.held && g.auto)) && this.cooldown <= 0 && !this.loading) {
      if (g.ammo) this.shoot(camera);
      else this.key('KeyR');
    }
    this.clicked = false;
    this.kick = Math.max(0, this.kick - dt * 9);
    const fresh = this.cooldown > g.delay - 0.04;
    this.tracer.visible = this.spark.visible = this.flash.visible = fresh;
    this.flash.position.set(0, 0.02, -g.length / 2 - 0.04);
    this.models.forEach((m, i) => m.visible = i === this.i);
    this.grip.visible = !!g.mag;
    // Breathing, walking bob, running tilt, turning lag and drawing a new weapon
    const w = this.sway, step = Math.max(dt, 0.001);
    const speed = Math.hypot(Player.pos.x - w.px, Player.pos.z - w.pz) / step;
    w.px = Player.pos.x;
    w.pz = Player.pos.z;
    const ease = Math.min(1, dt * 8);
    w.move += ((speed > 0.5 && speed < 30 && Player.onGround ? Math.min(speed / 10, 1) : 0) - w.move) * ease;
    w.phase += dt * (6 + w.move * 7);
    const turn = THREE.MathUtils.clamp(Player.yaw - w.yaw, -0.1, 0.1);
    const tilt = THREE.MathUtils.clamp(Player.pitch - w.pitch, -0.1, 0.1);
    w.yaw = Player.yaw;
    w.pitch = Player.pitch;
    w.x += (turn * 1.2 - w.x) * ease;
    w.y += (-tilt * 1.2 - w.y) * ease;
    if (w.last !== this.i) { w.last = this.i; w.draw = 1; }
    w.draw = Math.max(0, w.draw - dt * 3.5);
    const run = Math.max(0, w.move - 0.55) * 2 * (this.cooldown > -0.4 ? 0 : 1);   // raise gun when firing
    const reload = this.loading ? Math.sin(Math.PI * (1 - this.loading / g.reload)) : 0;
    const bobX = Math.cos(w.phase / 2) * 0.022 * w.move, bobY = Math.abs(Math.sin(w.phase / 2)) * 0.03 * w.move;
    const breathe = Math.sin(time * 1.8) * 0.005;
    this.hold.position.set(0.17 + bobX + w.x * 0.3 - run * 0.04,
      -0.17 + bobY + breathe + w.y * 0.3 - reload * 0.06 - w.draw * 0.25 - run * 0.04,
      -0.55 + this.kick * 0.06);
    this.hold.rotation.set(this.kick * 0.07 - reload * 0.35 - w.draw * 0.6 - run * 0.25 + w.y,
      0.05 + w.x + run * 0.45, reload * 0.35 + bobX * 1.5);
    // Left hand drops to the magazine and back while reloading
    this.left.position.set(reload * 0.05, -reload * 0.14, reload * 0.12);
    // Empty hands swing when you run
    this.empty.forEach((h, i) => {
      const swing = Math.sin(w.phase / 2 + i * Math.PI) * w.move;
      h.position.set(0, swing * 0.05 - (1 - w.move) * 0.04, swing * 0.09);
    });

    // HUD. Health climbs slowly after a medikit.
    this.shown += Math.sign(this.health - this.shown) * Math.min(Math.abs(this.health - this.shown), 25 * dt);
    const $id = id => document.getElementById(id);
    $id('hp').textContent = Math.ceil(this.shown);
    $id('hpbar').style.width = this.shown + '%';
    $id('kits').textContent = 'Medikits ' + this.medikits + ' (H)';
    $id('gun').textContent = g.name + (this.loading ? ', reloading' : '');
    $id('ammo').textContent = g.mag ? g.ammo + ' / ' + g.spare : '';
    $id('ticks').style.width = (g.mag ? 160 * g.ammo / g.mag : 0) + 'px';
  },

  draw(renderer) {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
};