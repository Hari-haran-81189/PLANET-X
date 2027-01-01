// First-person movement and mouse look
const Player = {
  keys: {},
  pos: new THREE.Vector3(),
  yaw: 0, pitch: 0, velY: 0, eye: 1.7, onGround: true,

  reset() {
    this.pos.set(0, World.height(0, 142), 142);   // beside the ship
    this.yaw = this.pitch = this.velY = 0;
    this.eye = 1.7;
    this.keys = {};
    this.perch = null;
    this.stamina = 100;
    this.tired = false;
  },

  // Climbable tree within reach, if any
  nearTree() {
    return Level.climbable.find(t => Math.hypot(this.pos.x - t.x, this.pos.z - t.z) < 3);
  },

  // E key: climb up, or drop back down
  interact() {
    if (Nests.plant() || Stations.interact() || Story.tryPickUp() || Trap.interact() || Story.stage === 'carry') return;
    if (this.perch) {
      this.pos.x = this.perch.x + 2.5;
      this.pos.z = this.perch.z;
      this.perch = null;
      this.onGround = false;
    } else if (this.onGround) this.perch = this.nearTree() || null;
  },

  init() {
    addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', e => this.keys[e.code] = false);
    addEventListener('mousemove', e => {
      if (!document.pointerLockElement) return;
      this.yaw -= e.movementX * 0.002;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.002, -1.5, 1.5);
    });
  },

  update(dt, camera) {
    const k = this.keys;
    const forward = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    const side = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const crouch = k.KeyC;
    const sprint = k.ShiftLeft && forward > 0 && !crouch && !this.tired && !this.perch;
    this.stamina = THREE.MathUtils.clamp(this.stamina + (sprint ? -18 : 14) * dt, 0, 100);
    if (this.stamina === 0) this.tired = true;          // must recover a bit first
    else if (this.stamina > 30) this.tired = false;
    const bar = document.getElementById('stbar');
    bar.style.width = this.stamina + '%';
    bar.style.background = this.tired ? '#ff6a4d' : '#ffd24a';
    let speed = crouch ? 2.5 : sprint ? 10 : 5;
    if (Story.stage === 'carry') speed = Math.min(speed, 7);
    if (forward && side) speed *= 0.707;   // no faster diagonals

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    this.pos.x += (side * cos - forward * sin) * speed * dt;
    this.pos.z += (-side * sin - forward * cos) * speed * dt;

    // Up a tree: climb smoothly, then move only along the branches
    if (this.perch) {
      const t = this.perch;
      this.pos.y = Math.min(t.y, this.pos.y + 6 * dt);
      const dx = this.pos.x - t.x, dz = this.pos.z - t.z, d = Math.hypot(dx, dz) || 1;
      const r = THREE.MathUtils.clamp(d, 1.5, 3);
      this.pos.x = t.x + dx / d * r;
      this.pos.z = t.z + dz / d * r;
      this.velY = 0;
      this.eye = 1.7;
      camera.position.set(this.pos.x, this.pos.y + this.eye, this.pos.z);
      camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      return;
    }

    // Keep the player inside the mountain ring
    const dist = Math.hypot(this.pos.x, this.pos.z);
    if (dist > 545) { this.pos.x *= 545 / dist; this.pos.z *= 545 / dist; }

    // Push out of trees, rocks and the ship
    for (const c of World.colliders) {
      const dx = this.pos.x - c.x, dz = this.pos.z - c.z, min = c.r + 0.4;
      if (Math.abs(dx) > min || Math.abs(dz) > min || this.pos.y >= c.top) continue;
      const d = Math.hypot(dx, dz);
      if (d > 0 && d < min) {
        this.pos.x = c.x + dx / d * min;
        this.pos.z = c.z + dz / d * min;
      }
    }

    // Jump and gravity
    const ground = World.height(this.pos.x, this.pos.z);
    if (k.Space && this.onGround) { this.velY = 7; this.onGround = false; }
    this.velY -= 20 * dt;
    this.pos.y += this.velY * dt;
    // Stick to the ground when walking downhill
    if (this.pos.y <= ground || (this.onGround && this.pos.y - ground < 0.5)) {
      this.pos.y = ground; this.velY = 0; this.onGround = true;
    } else this.onGround = false;

    this.eye = THREE.MathUtils.lerp(this.eye, crouch ? 1 : 1.7, Math.min(1, dt * 10));
    camera.position.set(this.pos.x, this.pos.y + this.eye, this.pos.z);
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
};