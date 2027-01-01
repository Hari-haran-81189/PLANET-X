// Bombs: V takes one in hand, hold J to aim, release J to throw
const Bombs = {
  kind: null,     // null, 'normal' or 'special' (blue)
  aiming: false, flying: [], blasts: [], model: null, gunBefore: 0,

  init(scene) {
    this.scene = scene;
    this.held = Models.group(Weapons.scene, 0.12, -0.14, -0.42);
    this.path = new THREE.Points(new THREE.BufferGeometry(),
      new THREE.PointsMaterial({ size: 0.16, color: 0xffa040 }));
    this.path.frustumCulled = false;
    this.path.visible = false;
    scene.add(this.path);
    this.light = new THREE.PointLight(0xffffff, 0, 30);
    scene.add(this.light);
    addEventListener('keydown', e => {
      if (e.code === 'KeyJ' && !e.repeat && this.kind && document.pointerLockElement) this.aiming = true;
    });
    addEventListener('keyup', e => {
      if (e.code === 'KeyJ' && this.aiming && this.camera) this.launch();
    });
  },

  count(kind) { return kind === 'special' ? Forge.superBombs : Forge.bombs; },

  // A bomb shape: the downloaded grenade, or a ball until it loads
  shape(kind) {
    const colour = kind === 'special' ? 0x2fb8ff : 0xff5a1a;
    const g = new THREE.Group();
    if (this.model) {
      const m = this.model.clone();
      m.traverse(o => {
        if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ color: 0x59616e, metalness: 0.5, roughness: 0.4 });
      });
      const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
      m.position.sub(box.getCenter(new THREE.Vector3()));
      const turn = new THREE.Group();
      turn.add(m);
      turn.scale.setScalar(0.16 / Math.max(size.x, size.y, size.z));
      g.add(turn);
    } else g.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), Models.mat(0x59616e)));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 20),      // coloured band
      new THREE.MeshBasicMaterial({ color: colour })));
    return g;
  },

  // V: normal bomb, then special, then put it away
  cycle() {
    const order = [null, 'normal', 'special'];
    let i = order.indexOf(this.kind);
    do i = (i + 1) % 3; while (order[i] && !this.count(order[i]));
    this.equip(order[i]);
  },

  equip(kind) {
    if (!this.kind && kind) this.gunBefore = Weapons.i;
    if (this.kind && !kind) Weapons.i = this.gunBefore;
    this.kind = kind;
    this.aiming = false;
    this.path.visible = false;
    this.held.clear();
    if (!kind) return;
    this.held.add(this.shape(kind));
    Weapons.i = 3;        // gun away
  },

  // Start point and speed of a throw
  throwFrom() {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const pos = this.camera.position.clone().addScaledVector(dir, 0.8);
    return { pos, vel: dir.multiplyScalar(17).add(new THREE.Vector3(0, 4, 0)) };
  },

  // One step of flight. Returns true when it lands on something
  step(b, dt) {
    b.vel.y -= 20 * dt;
    b.pos.addScaledVector(b.vel, dt);
    if (b.pos.y <= World.height(b.pos.x, b.pos.z) + 0.15) return true;
    for (const c of World.colliders)
      if (Math.abs(b.pos.x - c.x) < c.r && Math.abs(b.pos.z - c.z) < c.r &&
          b.pos.y < Math.min(c.top, World.height(c.x, c.z) + 10)) return true;
    return false;
  },

  launch() {
    const b = this.throwFrom(), kind = this.kind;
    if (!kind) return;
    if (kind === 'special') Forge.superBombs--; else Forge.bombs--;
    b.kind = kind;
    b.mesh = this.shape(kind);
    b.mesh.scale.setScalar(2.5);
    this.scene.add(b.mesh);
    this.flying.push(b);
    this.equip(null);
    if (Sound.ctx) Sound.tone(500, 150, 0.3, 0.2, 'triangle');
    saveGame();
  },

  explode(pos, kind) {
    const special = kind === 'special', radius = special ? 12 : 8;
    if (pos.distanceTo(Player.pos) < radius * 0.6) Story.hurt(30);
    if (Story.beast.visible && Story.beast.position.distanceTo(pos) < radius) Story.damage(special ? 600 : 250);
    Nests.blast(pos, radius);
    const colours = special ? [0xd8f6ff, 0x2fb8ff, 0x1440c0] : [0xfff2b0, 0xff7a1a, 0x8a1a05];
    const puffs = Array.from({ length: 70 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Story.fire[0].material.map,
        color: colours[i % 3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.position.copy(pos);
      this.scene.add(s);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5)
        .normalize().multiplyScalar(radius * (0.4 + Math.random() * 0.9));
      return { s, v };
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40),
      new THREE.MeshBasicMaterial({ color: colours[1], transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(pos);
    this.scene.add(ring);
    this.light.position.copy(pos).y += 2;
    this.light.color.set(colours[1]);
    this.blasts.push({ puffs, ring, radius, t: 0 });
    if (Sound.ctx) { Sound.noise(1.4, 600, 0.9); Sound.tone(special ? 500 : 120, 30, 1, 0.7, 'square'); }
  },

  // Remove everything (new game or load)
  clear() {
    this.equip(null);
    this.flying.forEach(b => this.scene.remove(b.mesh));
    this.blasts.forEach(b => this.scene.remove(b.ring, ...b.puffs.map(p => p.s)));
    this.flying = [];
    this.blasts = [];
    this.light.intensity = 0;
  },

  update(dt, camera) {
    this.camera = camera;
    this.path.visible = this.aiming;
    if (this.aiming) {
      const b = this.throwFrom(), pts = [];
      for (let i = 0; i < 80; i++) {
        const hit = this.step(b, 0.035);
        pts.push(b.pos.clone());
        if (hit) break;
      }
      this.path.geometry.setFromPoints(pts);
      this.path.material.color.set(this.kind === 'special' ? 0x55c8ff : 0xffa040);
    }
    this.held.position.z = this.aiming ? -0.34 : -0.42;     // pulls back when aiming
    this.flying = this.flying.filter(b => {
      const hit = this.step(b, dt);
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.x += dt * 9;
      if (!hit) return true;
      this.scene.remove(b.mesh);
      this.explode(b.pos, b.kind);
      return false;
    });
    this.light.intensity = 0;
    this.blasts = this.blasts.filter(b => {
      b.t += dt;
      const k = b.t / 0.9;
      b.puffs.forEach(p => {
        p.s.position.addScaledVector(p.v, dt * (1 - k) * 2);
        p.s.scale.setScalar(1 + k * b.radius * 0.3);
        p.s.material.opacity = Math.max(0, 1 - k);
      });
      b.ring.scale.setScalar(1 + k * b.radius);
      b.ring.material.opacity = Math.max(0, 1 - k);
      this.light.intensity = Math.max(0, 5 * (1 - k * 2));
      if (k < 1) return true;
      this.scene.remove(b.ring, ...b.puffs.map(p => p.s));
      return false;
    });
  }
};