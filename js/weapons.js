// Guns, shooting, reload, health, medikits and HUD
const Weapons = {
  guns: [
    { name: 'Rifle', mag: 30, max: 90, delay: 0.11, auto: true, reload: 1.6, length: 0.75 },
    { name: 'Pistol', mag: 12, max: 48, delay: 0.25, auto: false, reload: 1.0, length: 0.34 },
    { name: 'SMG', mag: 60, max: 180, delay: 0.07, auto: true, reload: 2.0, length: 0.56 }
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
    for (const [x, y, z] of [[0, -0.09, 0.08], [-0.04, -0.07, -0.14]]) {
      Models.ball(this.hold, glove, 0.045, x, y, z);
      const arm = Models.add(this.hold, new THREE.CylinderGeometry(0.038, 0.06, 0.4, 10),
        sleeve, x + (z > 0 ? 0.06 : -0.1), y - 0.11, z + 0.17);
      arm.rotation.set(Math.PI / 2 - 0.55, 0, z > 0 ? 0.3 : -0.55);
    }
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
    this.load();
  },

  setModel(i, model) {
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
      g.ammo = save ? save.ammo[i][0] : g.mag;
      g.spare = save ? save.ammo[i][1] : g.max;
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
    if (code === 'KeyQ') { this.i = (this.i + 1) % 3; this.loading = 0; }
    if (code === 'KeyR' && !this.loading && g.ammo < g.mag && g.spare) this.loading = g.reload;
    if (code === 'KeyH' && this.medikits && this.health < 100) {
      this.medikits--;
      this.health = Math.min(100, this.health + 50);
    }
    if (code === 'KeyK') this.health = this.shown = Math.max(1, this.health - 25);   // TEST ONLY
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
    const end = camera.position.clone().addScaledVector(this.dir, this.range(camera.position, this.dir));
    const start = new THREE.Vector3(0.18, -0.16, -0.9).applyMatrix4(camera.matrixWorld);
    this.tracer.geometry.setFromPoints([start, end]);
    this.spark.position.copy(end);
  },

  update(dt, camera, time) {
    const g = this.guns[this.i];
    this.cooldown -= dt;
    if (this.loading && (this.loading -= dt) <= 0) {
      const n = Math.min(g.mag - g.ammo, g.spare);
      g.ammo += n;
      g.spare -= n;
      this.loading = 0;
    }
    camera.updateMatrixWorld();
    if ((this.clicked || (this.held && g.auto)) && this.cooldown <= 0 && !this.loading) {
      if (g.ammo) this.shoot(camera);
      else this.key('KeyR');
    }
    this.clicked = false;
    // Refill spare ammo and medikits at the ship
    if (Math.hypot(Player.pos.x, Player.pos.z - 160) < 14) {
      this.guns.forEach(w => w.spare = w.max);
      this.medikits = 3;
    }
    this.kick = Math.max(0, this.kick - dt * 9);
    const fresh = this.cooldown > g.delay - 0.04;
    this.tracer.visible = this.spark.visible = this.flash.visible = fresh;
    this.flash.position.set(0, 0.02, -g.length / 2 - 0.04);
    this.models.forEach((m, i) => m.visible = i === this.i);
    this.hold.position.set(0.17, -0.17 + Math.sin(time * 2) * 0.004 - (this.loading ? 0.12 : 0),
      -0.55 + this.kick * 0.05);
    this.hold.rotation.set(this.kick * 0.06 - (this.loading ? 0.6 : 0), 0.05, 0);

    // HUD. Health climbs slowly after a medikit.
    this.shown += Math.sign(this.health - this.shown) * Math.min(Math.abs(this.health - this.shown), 25 * dt);
    const $id = id => document.getElementById(id);
    $id('hp').textContent = Math.round(this.shown);
    $id('hpbar').style.width = this.shown + '%';
    $id('kits').textContent = 'Medikits ' + this.medikits + ' (H)';
    $id('gun').textContent = g.name + (this.loading ? ', reloading' : '');
    $id('ammo').textContent = g.ammo + ' / ' + g.spare;
    $id('ticks').style.width = 160 * g.ammo / g.mag + 'px';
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