// Step 9: trap a young creature, research the sample, unlock new weapons
const Trap = {
  stage: 'none', t: 0,

  init(scene) {
    this.scene = scene;
    const metal = Models.mat(0x8f9aab, 0.6, 0.35),
          glow = new THREE.MeshBasicMaterial({ color: 0x55e6ff });
    this.cage = new THREE.Group();
    this.door = new THREE.Group();
    for (let i = -3; i <= 3; i++) {
      for (const s of [-1, 1]) Models.box(this.cage, metal, 0.12, 3, 0.12, s * 2.4, 1.5, i * 0.8);
      Models.box(this.cage, metal, 0.12, 3, 0.12, i * 0.8, 1.5, 2.4);        // back wall
      Models.box(this.door, metal, 0.12, 3, 0.12, i * 0.8, 1.5, -2.4);       // front door
    }
    Models.box(this.cage, metal, 5, 0.15, 0.15, 0, 3, 2.4);
    for (const s of [-1, 1]) {
      Models.box(this.cage, metal, 0.15, 0.15, 5, s * 2.4, 3, 0);
      Models.ball(this.cage, glow, 0.16, s * 2.4, 3.2, -2.4);
    }
    this.cage.add(this.door);
    this.cage.visible = false;
    scene.add(this.cage);
    this.load();
  },

  load(saved) {
    const back = { lure: 'place', sample: 'place' };
    this.stage = back[saved] || saved || 'none';
    this.t = 0;
    this.cage.visible = false;
    this.removeWalls();
    if (this.young) { this.scene.remove(this.young); this.young = null; this.mixer = null; }
      },

  go(stage) { this.stage = stage; this.t = 0; saveGame(); },

  text() {
    return {
      none: null,
      place: 'Trap: move 80 m or more from the ship and press T.',
      lure: 'Lure it into the cage. Stand behind the cage and let it charge.',
      sample: 'Press E at the cage to take a sample.',
      return: Story.guide(0, 160, 'Take the sample to the ship '),
      research: 'Researching the sample...',
      done: 'Unlocked: special bullets and bombs. Craft them at the forge (B).'
    }[this.stage];
  },

  // A small copy of the beast
  spawnYoung() {
    let body;
    if (Story.model) {
      body = THREE.SkeletonUtils.clone(Story.model);
      body.traverse(o => {
        if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ skinning: !!o.isSkinnedMesh, color: 0x8a3a24 });
      });
      body.scale.multiplyScalar(0.55);
      this.mixer = new THREE.AnimationMixer(body);
      this.mixer.clipAction(Story.actions.Run.getClip()).play();
    } else body = new THREE.Mesh(new THREE.BoxGeometry(1, 1.2, 2), Models.mat(0x8a3a24));
    const g = this.young = new THREE.Group();
    g.add(body);
    // Comes from the far side of the cage, opposite to you
    const c = this.cage.position;
    const dx = c.x - Player.pos.x, dz = c.z - Player.pos.z, d = Math.hypot(dx, dz) || 1;
    g.position.set(c.x + dx / d * 22, 0, c.z + dz / d * 22);
    this.scene.add(g);
  },

  interact() {
    if (this.stage !== 'sample' || Player.pos.distanceTo(this.cage.position) > 6) return false;
    this.go('return');
    Story.say(['Robot', 'Tissue sample secured.'], ['Commando', 'Back to the ship. Let us see what it is made of.']);
    return true;
  },

  key(code) {
    const p = Player.pos;
    if (code === 'KeyT' && this.stage === 'place' && Math.hypot(p.x, p.z - 160) >= 80) {
      // Cage goes 5 m ahead, with its open door facing away from you
      const x = p.x - Math.sin(Player.yaw) * 6, z = p.z - Math.cos(Player.yaw) * 6;
      this.cage.position.set(x, World.height(x, z), z);
      this.cage.rotation.y = Player.yaw;
      this.cage.visible = true;
      this.door.position.y = 3;
      this.removeWalls();
      const sides = [];
      for (let i = -3; i <= 3; i++) sides.push([-2.4, i * 0.8], [2.4, i * 0.8], [i * 0.8, 2.4]);
      this.wall(sides);
      this.go('lure');
      Story.say(['Soldier 2', 'Trap set. Something is coming.']);
    }
    if (code === 'KeyX' && this.stage === 'done') Forge.useSpecial = !Forge.useSpecial;
  },

  // Solid bars. The door gets its own once it has dropped
  wall(points) {
    const c = this.cage.position, a = this.cage.rotation.y, cos = Math.cos(a), sin = Math.sin(a);
    for (const [x, z] of points)
      World.colliders.push({ x: c.x + x * cos + z * sin, z: c.z - x * sin + z * cos,
        r: 0.45, top: c.y + 3, cage: true });
  },
  removeWalls() { World.colliders = World.colliders.filter(c => !c.cage); },

  update(dt, time) {
    this.t += dt;
    if (this.stage === 'none' && Story.stage === 'part1' && !Story.lines.length) this.go('place');
    // After loading: the cage and creature are not saved
    if (this.stage === 'lure' && this.t > 2) {
      if (!this.young) this.spawnYoung();
      const p = this.young.position, c = this.cage.position;
      const dx = Player.pos.x - p.x, dz = Player.pos.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d > 2.5) { p.x += dx / d * 6 * dt; p.z += dz / d * 6 * dt; }
      else if (!Player.perch && (this.bite = (this.bite || 0) - dt) <= 0) { this.bite = 1.2; Story.hurt(8); }
      for (const w of World.colliders) {          // it can't pass through the bars
        if (!w.cage) continue;
        const wx = p.x - w.x, wz = p.z - w.z, wd = Math.hypot(wx, wz), min = w.r + 0.6;
        if (wd > 0 && wd < min) { p.x = w.x + wx / wd * min; p.z = w.z + wz / wd * min; }
      }
      p.y = World.height(p.x, p.z);
      this.young.rotation.y = Math.atan2(-dx, -dz);    // face the way it runs
      if (Math.hypot(p.x - c.x, p.z - c.z) < 1.5) {
        p.copy(c);
        const front = [];
        for (let i = -3; i <= 3; i++) front.push([i * 0.8, -2.4]);
        this.wall(front);
        this.go('sample');
        Story.say(['Soldier 2', 'The door is down. We caught it!']);
      }
    }
    if (this.stage === 'sample') this.door.position.y = Math.max(0, this.door.position.y - dt * 12);
    if (this.mixer) this.mixer.update(this.stage === 'lure' ? dt : dt * 0.3);
    if (this.stage === 'return' && Math.hypot(Player.pos.x, Player.pos.z - 160) < 20) {
      this.go('research');
      Story.say(['Robot', 'Analysing. Its skin breaks under a hardened, charged core.'],
        ['Commando', 'Then we make special bullets. And bombs.'],
        ['Soldier 2', 'We did this to Earth. Now we are doing it here.']);
    }
    if (this.stage === 'research' && !Story.lines.length && this.t > 3) this.go('done');
  }
};