// Fabricator (back of the ship) and medical cryopod (front of the ship)
const Stations = {
  FORGE: { x: -13.5, z: 160 },
  POD: { x: 13.5, z: 160 },
  t: 99, busy: 0, fab: null, bed: null,

  init(scene) {
    const metal = Models.mat(0x6d7889, 0.6, 0.4), dark = Models.mat(0x252b36, 0.5, 0.5),
          glow = new THREE.MeshBasicMaterial({ color: 0x55e6ff });
    const place = p => {
      const g = new THREE.Group();
      g.position.set(p.x, World.height(p.x, p.z), p.z);
      scene.add(g);
      return g;
    };
    // Fabricator: console model, work table and a moving print arm
    this.fab = place(this.FORGE);
    Models.box(this.fab, dark, 1.6, 0.9, 2.2, 0, 0.45, 0);
    Models.box(this.fab, metal, 1.7, 0.1, 2.3, 0, 0.95, 0);
    for (const z of [-1.05, 1.05]) Models.box(this.fab, metal, 0.12, 1.4, 0.12, 0, 1.7, z);
    Models.box(this.fab, metal, 0.14, 0.14, 2.2, 0, 2.4, 0);
    this.head = Models.group(this.fab, 0, 2.4, 0);
    Models.box(this.head, dark, 0.3, 0.25, 0.3, 0, -0.1, 0);
    Models.add(this.head, new THREE.ConeGeometry(0.07, 0.5, 8), metal, 0, -0.45, 0).rotation.x = Math.PI;
    this.spark = Models.ball(this.head, glow, 0.06, 0, -0.72, 0);
    this.item = Models.add(this.fab, new THREE.OctahedronGeometry(0.22), glow, 0, 1.25, 0);

    // Cryopod: bed base, soft light strip and a glass lid on a hinge
    this.bed = place(this.POD);
    this.base = Models.group(this.bed, 0, 0, 0);
    Models.box(this.base, metal, 3, 0.7, 1.3, 0, 0.35, 0);       // replaced by the model
    Models.box(this.bed, glow, 2.4, 0.06, 0.05, 0, 0.72, 0.7);
    this.lid = Models.group(this.bed, 0, 0.75, -0.7);
    const glass = new THREE.MeshStandardMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.28,
      side: THREE.DoubleSide, depthWrite: false, metalness: 0.3, roughness: 0.1 });
    const dome = Models.add(this.lid, new THREE.CylinderGeometry(0.7, 0.7, 2.7, 24, 1, true, 0, Math.PI),
      glass, 0, 0, 0.7);
    dome.rotation.z = Math.PI / 2;
    dome.castShadow = false;
    for (const x of [-1.35, 0, 1.35])
      Models.add(this.lid, new THREE.TorusGeometry(0.7, 0.05, 8, 24, Math.PI), metal, x, 0, 0.7)
        .rotation.y = Math.PI / 2;
    for (const p of [this.FORGE, this.POD])
    {
      p.solid = { x: p.x, z: p.z, r: 1.4, top: Infinity };
      World.colliders.push(p.solid);
    }
  },

  // Slide the fabricator against the engine end, so it looks built into the ship
  dock() {
    const ship = Level.shipGroup;
    ship.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), dir = new THREE.Vector3(1, 0, 0);
    let back = Infinity;
    for (const up of [0.8, 1.6, 2.4, 3.2, 4])
      for (const side of [-1, 0, 1]) {
        ray.set(new THREE.Vector3(-40, ship.position.y + up, 160 + side), dir);
        const hit = ray.intersectObject(ship, true)[0];
        if (hit) back = Math.min(back, hit.point.x);
      }
    if (back === Infinity) back = new THREE.Box3().setFromObject(ship).min.x;
    const x = THREE.MathUtils.clamp(back - 1.1, -13.5, -9.5);
    this.FORGE.x = this.fab.position.x = this.FORGE.solid.x = x;
    // Hatch frame and power ducts joining it to the hull
    const metal = Models.mat(0x59616e, 0.7, 0.35), glow = new THREE.MeshBasicMaterial({ color: 0xff9d4d });
    for (const z of [-1.55, 1.55]) {
      Models.box(this.fab, metal, 0.5, 3.2, 0.3, 1.5, 1.6, z);
      Models.box(this.fab, glow, 0.05, 2.6, 0.06, 1.23, 1.6, z);
      Models.add(this.fab, new THREE.CylinderGeometry(0.14, 0.14, 2.2, 10), metal, 2.2, 2.9, z * 0.7)
        .rotation.z = Math.PI / 2;
    }
    Models.box(this.fab, metal, 0.6, 0.35, 3.4, 1.5, 3.3, 0);
  },

  // Scale a downloaded model to an exact size, standing on y = 0
  fit(gltf, w, h, d, turn) {
    const model = gltf.scene;
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.material.metalness = Math.min(o.material.metalness, 0.3);
      if (o.material.name === 'Glass') { o.material.transparent = true; o.material.opacity = 0.35; }
    });
    const spin = new THREE.Group();
    spin.add(model);
    spin.rotation.set(...turn);
    const outer = new THREE.Group();
    outer.add(spin);
    const box = new THREE.Box3().setFromObject(outer), size = box.getSize(new THREE.Vector3()),
          c = box.getCenter(new THREE.Vector3());
    spin.position.set(-c.x, -box.min.y, -c.z);
    const scaled = new THREE.Group();
    scaled.add(outer);
    scaled.scale.set(w / size.x, h / size.y, d / size.z);
    return scaled;
  },

  useFabricator(gltf) {      // the big console stands behind the work table
    const m = this.fit(gltf, 0.9, 2.6, 2.2, [0, -Math.PI / 2, 0]);
    m.position.x = 1.25;
    this.fab.add(m);
  },
  usePod(gltf) {
    this.base.clear();
    this.base.add(this.fit(gltf, 3.1, 0.75, 1.4, [0, 0, Math.PI / 2]));
  },

  near(p, d = 4) { return Math.hypot(Player.pos.x - p.x, Player.pos.z - p.z) < d; },

  // E beside the pod while carrying the soldier
  interact() {
    if (Story.stage !== 'carry' || !this.near(this.POD)) return false;
    Story.placeNow = true;
    this.t = 0;
    if (Sound.ctx) { Sound.noise(1.2, 1500, 0.3); Sound.tone(200, 600, 1.2, 0.2); }
    return true;
  },

  placeSoldier() {
    const s = Squad.list[0], y = this.bed.position.y;
    s.down = true;
    s.g.visible = true;
    s.g.position.set(this.POD.x + 0.95, y + 0.95, this.POD.z);
    s.g.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  },

  deploy: 0,
  show(dt) {
    this.deploy = Cutscene.active ? 0 : Math.min(1, this.deploy + dt * 0.5);
    const inside = (1 - this.deploy) * 3;
    this.fab.visible = this.bed.visible = this.deploy > 0;
    this.fab.position.x = this.FORGE.x + inside;
    this.bed.position.x = this.POD.x - inside;
  },

  update(dt, time) {
    this.t += dt;
    this.busy = Math.max(0, this.busy - dt);
    const work = this.busy > 0;
    this.head.position.z = Math.sin(time * (work ? 9 : 0.7)) * (work ? 0.7 : 0.3);
    this.spark.visible = work && Math.random() > 0.3;
    this.item.visible = work || Forge.open;
    this.item.rotation.y = time * 2;
    // Lid: open while you bring him, stays open a moment, then closes
    const open = (Story.stage === 'carry' && this.near(this.POD, 7)) || this.t < 2.5;
    this.lid.rotation.x += ((open ? -1.9 : 0) - this.lid.rotation.x) * Math.min(1, dt * 3);
    if (Story.stage === 'carry' && this.near(this.POD)) {
      const hint = document.getElementById('hint');
      hint.hidden = false;
      hint.textContent = 'E: place him in the medical pod';
    }
  }
};