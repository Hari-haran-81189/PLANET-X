// Step 4a: robots that follow you, and the sample survey mission

const Robots = {
  // Where each robot walks: [sideways, behind]. Negative behind = in front of you.
  slots: [[-2.5, -5], [2.5, -5], [-5, -6], [5, -6], [0, -8]],
  work: null,      // object being scanned
  worker: null,    // robot doing the scan
  arrived: false,
  heading: 0,      // the way you last WALKED (turning your head doesn't move them)

  init() {
    this.list = Cutscene.crew.slice(2);      // the 5 robots
    World.colliders.splice(-5, 5);           // they move, so no fixed walls
    this.start = this.list.map(r => r.position.clone());
    this.last = new THREE.Vector3();
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 1, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x55e6ff, transparent: true, opacity: 0.7, depthWrite: false }));
    this.beam.visible = false;
    Cutscene.commando.parent.add(this.beam);
  },

  home() {   // back beside the ship for the briefing
    this.list.forEach((r, i) => { r.position.copy(this.start[i]); r.rotation.y = 0; });
  },

  update(dt, time) {
    const mx = Player.pos.x - this.last.x, mz = Player.pos.z - this.last.z;
    if (Math.hypot(mx, mz) > 0.02) this.heading = Math.atan2(-mx, -mz);
    this.last.copy(Player.pos);
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);

    // Choose the closest robot for a new scan
    const w = this.work;
    if (!w) this.worker = null;
    else if (!this.worker) {
      const dist = r => Math.hypot(r.position.x - w.x, r.position.z - w.z);
      this.worker = this.list.filter(r => !r.userData.broken).reduce((a, b) => dist(a) < dist(b) ? a : b);
    }
    this.arrived = false;
    this.beam.visible = false;
    this.list.forEach((r, i) => {
      if (r.userData.broken) return;
      const [side, back] = this.slots[i];
      let tx = Player.pos.x + side * cos + back * sin;
      let tz = Player.pos.z - side * sin + back * cos;
      const p = r.position;
      const working = r === this.worker;
      if (working && !w.flying) {      // walk up to the object
        const ox = p.x - w.x, oz = p.z - w.z, od = Math.hypot(ox, oz) || 1;
        tx = w.x + ox / od * (w.r + 1.2);
        tz = w.z + oz / od * (w.r + 1.2);
      } else if (working) { tx = p.x; tz = p.z; }   // birds: stand still and aim up
      // Left far behind (stuck, or after Continue): jump to its place
      if (Math.hypot(Player.pos.x - p.x, Player.pos.z - p.z) > 30) p.set(tx, 0, tz);

      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      const moving = d > (working ? 0.3 : 1);
      if (moving) {
        const step = Math.min(d, Math.min(11, d * 2) * dt);
        p.x += dx / d * step;
        p.z += dz / d * step;
        r.rotation.y = Math.atan2(-dx, -dz);
      }
      // Slide around trees, rocks and the ship
      for (const c of World.colliders) {
        const cx = p.x - c.x, cz = p.z - c.z, min = c.r + 0.45;
        if (Math.abs(cx) > min || Math.abs(cz) > min) continue;
        const cd = Math.hypot(cx, cz);
        if (cd > 0 && cd < min) { p.x = c.x + cx / cd * min; p.z = c.z + cz / cd * min; }
      }
      p.y = World.height(p.x, p.z);
      if (working && (w.flying || Math.hypot(p.x - w.x, p.z - w.z) < w.r + 2.5)) {
        this.arrived = true;
        r.rotation.y = Math.atan2(p.x - w.x, p.z - w.z);
        this.shoot(p, w);
      }
      r.userData.legs.forEach((leg, n) => {
        leg.rotation.x = -0.45 + (moving ? Math.sin(time * 11 + (n === 1 || n === 2 ? Math.PI : 0)) * 0.35 : 0);
      });
    });
  },

  // Stretch the blue beam from the robot's head to the object
  shoot(p, w) {
    const from = new THREE.Vector3(p.x, p.y + 1, p.z), dir = new THREE.Vector3(w.x, w.y, w.z).sub(from);
    this.beam.scale.y = dir.length();
    this.beam.position.copy(from).addScaledVector(dir, 0.5);
    this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.beam.visible = true;
  }
};

const Scan = {
  NEEDED: 6,
  SECONDS: 2,
  done: [],        // ids of scanned objects
  target: null,
  progress: 0,

  init(scene) {
    this.scene = scene;
    this.items = World.rockList.concat(Level.bushList, Animals.items);
    this.markers = new THREE.Group();
    scene.add(this.markers);
    this.dir = new THREE.Vector3();
    this.to = new THREE.Vector3();
  },

  // Restore a saved list (or [] for a new game)
  load(ids) {
    this.done = [];
    this.markers.clear();
    this.progress = 0;
    Robots.work = null;
    Robots.beam.visible = false;
    this.items.forEach(t => delete t.marker);
    (ids || []).forEach(id => {
      const item = this.items.find(t => t.id === id);
      if (item) this.mark(item);
    });
  },

  mark(item) {
    this.done.push(item.id);
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.18),
      new THREE.MeshBasicMaterial({ color: 0x55e6ff }));
    m.position.set(item.x, item.y + item.r + 0.5, item.z);
    this.markers.add(m);
    item.marker = m;
  },

  // The unscanned object in the middle of the screen, if close enough
  find(camera) {
    camera.getWorldDirection(this.dir);
    let best = null, bestAlong = Infinity;
    for (const t of this.items) {
      const reach = (t.range || 6) + t.r;
      if (Math.abs(t.x - camera.position.x) > reach || Math.abs(t.z - camera.position.z) > reach) continue;
      this.to.set(t.x, t.y, t.z).sub(camera.position);
      const along = this.to.dot(this.dir);
      if (along < 0 || along > reach || along > bestAlong) continue;
      const off = Math.sqrt(Math.max(0, this.to.lengthSq() - along * along));
      if (off < t.r + 0.15 && !this.done.includes(t.id)) { best = t; bestAlong = along; }
    }
    return best;
  },

  update(dt, camera) {
    const found = Player.perch ? null : this.find(camera);
    if (found !== this.target) this.progress = 0;
    this.target = found;
    Robots.work = found && Player.keys.KeyE ? found : null;
    if (Robots.work) {
      this.waited = (this.waited || 0) + dt;
      // Fill the bar once the robot is there (or after 4 s if it is stuck)
      if (Robots.arrived || this.waited > 4) this.progress += dt / this.SECONDS;
      if (this.progress >= 1) {
        this.mark(found);
        this.target = null;
        this.progress = 0;
        Robots.work = null;
        saveGame();
      }
    } else this.progress = this.waited = 0;
  },

  text() {
    const n = this.done.length;
    return n < this.NEEDED
      ? 'Survey: point the robots at samples, hold E (' + Math.min(n, this.NEEDED) + '/' + this.NEEDED + ')'
      : 'Survey complete. All samples collected.';
  }
};