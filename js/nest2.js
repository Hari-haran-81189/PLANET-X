// Step 11b: the second nest cutscene, played as a timeline
const Nest2 = {
  extras: [], did: {},

  once(name, time, fn) { if (this.t >= time && !this.did[name]) { this.did[name] = true; fn(); } },
  say(speaker, line) {
    document.getElementById('sub').hidden = false;
    document.getElementById('speaker').textContent = speaker;
    document.getElementById('line').textContent = line;
  },

  // A creature used only in this scene
  creature(scale, x, z) {
    const g = new THREE.Group();
    let mixer = null, actions = {};
    if (Story.model) {
      const body = THREE.SkeletonUtils.clone(Story.model);
      body.traverse(o => {
        if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ skinning: !!o.isSkinnedMesh, color: 0x6a241c });
      });
      body.scale.multiplyScalar(scale);
      g.add(body);
      mixer = new THREE.AnimationMixer(body);
      for (const n of ['Run', 'Attack']) actions[n] = mixer.clipAction(Story.actions[n].getClip());
      actions.Run.play();
    } else Models.box(g, Models.mat(0x6a241c), 1, 1.2, 2, 0, 0.8, 0);
    g.position.set(x, World.height(x, z), z);
    Nests.scene.add(g);
    const c = { g, mixer, actions };
    this.extras.push(c);
    return c;
  },

  tracer(from, to) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(
      [from.clone().setY(from.y + 1.4), to.clone().setY(to.y + 1.3)]),
      new THREE.LineBasicMaterial({ color: 0xffd070 }));
    Nests.scene.add(line);
    this.extras.push({ g: line, life: 0.07 });
    Sound.ctx && Sound.shot(0, 0.2);
  },

  start() {
    this.t = 0;
    this.did = {};
    this.shot = 0;
    const [x, z] = Nests.site();
    this.x = x;
    this.z = z;
    this.foes = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      this.foes.push(this.creature(0.45, x + Math.cos(a) * 13, z + 9 + Math.sin(a) * 13));
    }
    this.adult = null;
  },

  place(rig, x, z, faceX, faceZ, lift = 0) {
    const g = rig.g;
    g.visible = true;
    g.position.set(x, World.height(x, z) + lift, z);
    g.rotation.set(0, Math.atan2(x - faceX, z - faceZ), 0);
  },

  film(dt, camera) {
    const t = this.t += dt, x = this.x, z = this.z, y = World.height(x, z);
    const me = Squad.commando || { g: Cutscene.commando }, mate = Squad.list[1];
    const lids = document.getElementById('lids'), card = document.getElementById('card');
    const cam = (px, py, pz, lx, ly, lz) => { camera.position.set(px, y + py, pz); camera.lookAt(lx, y + ly, lz); };
    let shut = 0, text = '';

    if (t < 10) {                       // top view, back to back
      this.place(me, x - 0.4, z + 9, x - 9, z + 9);
      this.place(mate, x + 0.4, z + 9, x + 9, z + 9);
      cam(x + Math.sin(t * 0.25) * 6, 17 - t * 0.6, z + 14, x, 0, z + 9);
      const cheer = t > 7;
      Squad.play(me, cheer ? 'Wave' : 'Idle_Gun_Shoot');
      Squad.play(mate, cheer ? 'Wave' : 'Idle_Gun_Shoot');
      this.foes.forEach((f, i) => {
        const p = f.g.position, dx = x - p.x, dz = z + 9 - p.z, d = Math.hypot(dx, dz);
        if (!f.g.visible) return;
        if (d > 4) { p.x += dx / d * 2.5 * dt; p.z += dz / d * 2.5 * dt; p.y = World.height(p.x, p.z); }
        f.g.rotation.y = Math.atan2(-dx, -dz);
        if (t > 1.5 + i * 0.75) f.g.visible = false;     // shot down
      });
      const alive = this.foes.filter(f => f.g.visible);
      this.shot -= dt;
      if (alive.length && this.shot <= 0) {
        this.shot = 0.12;
        const from = Math.random() < 0.5 ? me : mate;
        this.tracer(from.g.position, alive[Math.floor(Math.random() * alive.length)].g.position);
      }
      this.say('Soldier 2', cheer ? 'Hoo-rah! That is all of them, sir!' : 'Back to back, sir! Keep firing!');
    } else if (t < 15) {                // planting the bomb
      this.place(me, x, z + 5.5, x, z, -0.45);
      this.place(mate, x + 4, z + 9, x + 8, z + 30);
      Squad.play(me, 'Interact');
      Squad.play(mate, 'Idle_Neutral');
      cam(x - 5, 2, z + 10, x + 1, 1, z + 6);
      this.say('Commando', 'Cover me. Setting the charge.');
    } else if (t < 28) {                // the adult attacks
      this.once('adult', 15, () => {
        this.adult = this.creature(1.3, x + 14, z + 42);
        Sound.ctx && Sound.roar(0.8);
        const b = this.bomb = Bombs.shape('normal');
        b.scale.setScalar(4);
        b.position.set(x, y + 0.5, z + 4);
        Nests.scene.add(b);
        this.extras.push({ g: b });
      });
      const a = this.adult, p = a.g.position, sx = x + 4, sz = z + 10;
      const d = Math.hypot(sx - p.x, sz - p.z);
      if (d > 4) { p.x += (sx - p.x) / d * 7 * dt; p.z += (sz - p.z) / d * 7 * dt; p.y = World.height(p.x, p.z); }
      a.g.rotation.y = Math.atan2(p.x - sx, p.z - sz);
      this.once('bite', 20, () => {
        if (!a.mixer) return;
        a.actions.Run.stop();
        a.actions.Attack.play();
      });
      this.place(me, x, z + 5.5, p.x, p.z);
      Squad.play(me, 'Idle_Gun_Shoot');
      if (t < 25) {
        this.place(mate, sx, sz, p.x, p.z);
        Squad.play(mate, 'Idle_Gun_Shoot');
      } else {                          // seized in its jaws
        Squad.inJaws(mate, a.g, 1.3);
      }
      this.shot -= dt;
      if (this.shot <= 0) { this.shot = 0.14; this.tracer(me.g.position, p); }
      this.once('beep0', 21, () => this.beeping = 0);
      if (t > 21 && (this.beeping -= dt) <= 0) {      // faster and faster
        this.beeping = Math.max(0.1, (30 - t) / 14);
        Sound.ctx && Sound.tone(1500, 1500, 0.08, 0.3, 'square');
      }
      cam(x - 10 + (t - 15) * 0.3, 3.5, z + 17, x + 4, 2, z + 10);
      this.say(t < 21 ? 'Commando' : 'Soldier 2', t < 21 ? 'Adult! Fire! Get it off the nest!'
        : t < 25 ? 'The bomb is about to blow! Go, sir!' : 'Go! I will hold it here!');
    } else if (t < 33) {                // sorry, soldier
      const run = Math.max(0, t - 30);
      const thrown = Math.max(0, t - 31.5);
      this.place(me, x - run * 2 - thrown * 6, z + 5.5 + run * 5 + thrown * 9, x - 30, z + 60,
        Math.sin(Math.min(1, thrown / 1.5) * Math.PI) * 4);
      if (thrown) me.g.rotation.x = thrown * 4;
      Squad.play(me, run ? 'Run' : 'Idle_Neutral');
      cam(x - 9, 2.5, z + 24, me.g.position.x, 1.5, me.g.position.z - 3);
      this.say('Commando', t < 30 ? "I'm sorry, soldier." : '');
      this.once('boom', 31.5, () => {
        for (const o of [0, 4, -4]) Bombs.explode(new THREE.Vector3(x + o, y + 1, z + Math.abs(o)), 'normal');
        Nests.burn(Drone.nests[Nests.done], true);
        mate.g.visible = false;
        this.adult.g.visible = false;
        this.bomb.visible = false;
      });
    } else if (t < 47) {                // blackout, waking up
      me.g.visible = false;
      shut = t < 35 ? (t - 33) / 2 : t < 38 ? 1 : t < 39.5 ? 1 - (t - 38) / 3
        : t < 40.5 ? 0.5 + (t - 39.5) / 3 : Math.max(0, 0.83 - (t - 40.5) / 2.5);
      cam(x - 4, 0.6, z + 26, x, 1.5, z);                 // lying on the ground
      camera.rotation.z = Math.max(0, 0.5 - Math.max(0, t - 41) * 0.15);
      this.once('wake', 38, () => { Weapons.health = Weapons.shown = 30; });
      this.once('kit', 44, () => Sound.ctx && Sound.tone(330, 880, 0.9, 0.3));
      this.say(t < 44 ? '' : 'Commando', t < 44 ? '' : 'Health at 30. Using a medikit... back to the ship.');
      document.getElementById('sub').hidden = t < 44;
      this.spot = t;
      // Fire on the ruined nest
      this.shot -= dt;
      if (this.shot <= 0) {
        this.shot = 0.08;
        const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: Story.fire[0].material.map, color: 0xff6a18,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        f.position.set(x + Math.random() * 8 - 4, y + 0.4, z + Math.random() * 8 - 4);
        f.scale.setScalar(1.5 + Math.random() * 1.5);
        Nests.scene.add(f);
        this.extras.push({ g: f, life: 0.8, rise: 2.5 });
      }
    } else if (t < 52) {
      shut = 1;
      text = 'A few weeks later';
      document.getElementById('sub').hidden = true;
    } else {                            // alone at the ship
      this.place(me, 6, 140, 6, 100);
      Squad.play(me, 'Idle_Gun_Pointing');
      camera.position.set(9 - (t - 52) * 0.3, World.height(6, 140) + 1.7, 135);
      camera.lookAt(6, World.height(6, 140) + 1.4, 140);
      this.say('Commando', 'One nest left. This time I face it alone.');
      if (t > 59) return Nests.end();
    }

    lids.style.setProperty('--shut', shut * 50 + 'vh');
    card.textContent = text;
    Squad.animate(me, dt);
    if (t < 25 || t > 33) Squad.animate(mate, dt);
    if (t >= 25 && t < 31.5 && this.adult) Squad.inJaws(mate, this.adult.g, 1.3);   // after it has moved
    this.extras.forEach(e => {
      if (e.mixer) e.mixer.update(dt);
      if (e.rise) e.g.position.y += e.rise * dt;
      if (e.life !== undefined && (e.life -= dt) <= 0) Nests.scene.remove(e.g);
    });
    this.extras = this.extras.filter(e => e.life === undefined || e.life > 0);
  },

  clear() {
    this.extras.forEach(e => Nests.scene.remove(e.g));
    this.extras = [];
    document.getElementById('lids').style.setProperty('--shut', '0vh');
    document.getElementById('card').textContent = '';
    document.getElementById('sub').hidden = true;
  }
};