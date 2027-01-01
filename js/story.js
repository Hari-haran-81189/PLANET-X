// Step 6: stampede, first sighting, radio call, ambush and the young beast
const Story = {
  stage: 'survey', t: 0, lines: [], lineTime: 0, hp: 1200, MAX: 1200, hurtWait: 0, claw: 0, ram: 0,

  init(scene) {
    const b = this.beast = new THREE.Group();
    const skin = Models.mat(0x5b2a32), dark = Models.mat(0x2a1418), horn = Models.mat(0xe6d3a8),
          eye = new THREE.MeshBasicMaterial({ color: 0xffb020 });
    const spike = (p, x, y, z, len, tilt) =>
      Models.add(p, new THREE.ConeGeometry(0.09, len, 6), horn, x, y, z).rotation.x = tilt;
    Models.ball(b, skin, 0.6, 0, 1.15, 0).scale.set(0.9, 0.85, 1.7);      // body
    for (let i = 0; i < 9; i++) spike(b, (i % 3 - 1) * 0.22, 1.68, -0.6 + i * 0.15, 0.4, 0.5);
    Models.ball(b, skin, 0.4, 0, 1.55, -1.1);                              // head
    Models.ball(b, dark, 0.22, 0, 1.43, -1.45);                            // muzzle
    for (const s of [-1, 1]) {
      Models.ball(b, eye, 0.07, s * 0.18, 1.66, -1.43);
      spike(b, s * 0.24, 2.0, -1.05, 0.7, 0.5);                            // horns
    }
    this.legs = [];
    for (const x of [-0.4, 0.4]) for (const z of [-0.65, 0.65]) {
      const hip = Models.group(b, x, 1, z);
      Models.limb(hip, skin, 0.2, 0.1, 0.9);
      this.legs.push(hip);
    }
    this.tails = [-1, 0, 1].map(s => {
      let joint = Models.group(b, s * 0.2, 1.25, 0.95);
      joint.rotation.set(-1.1, 0, -s * 0.5);
      const chain = [joint];
      for (let i = 0; i < 4; i++) {
        Models.limb(joint, i < 3 ? skin : dark, 0.12 - i * 0.02, 0.1 - i * 0.02, 0.35);
        joint = Models.group(joint, 0, -0.35, 0);
        chain.push(joint);
      }
      return chain;
    });
    b.scale.setScalar(1.3);
    b.visible = false;
    scene.add(b);
    // Fire: soft glowing puffs, plus a light that flickers with it
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g2 = c.getContext('2d'), glow = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = glow;
    g2.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c);
    this.fire = Array.from({ length: 110 }, () => {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending }));
      scene.add(f);
      return f;
    });
    this.glow = new THREE.PointLight(0xff6a18, 0, 22);
    scene.add(this.glow);
    this.load();
  },

  load(saved) {
    const back = { stampede: 'survey', sight: 'wait', radio: 'wait', fight: 'wait',
      adult: 'done', chase: 'done', carry: 'drop' };
    this.stage = back[saved] || saved || 'survey';
    this.lines = [];
    this.lineTime = this.t = 0;
    this.hp = this.MAX;
    this.beast.visible = false;
    this.beast.rotation.z = 0;
    this.fire.forEach(f => f.visible = false);
    this.glow.intensity = 0;
    if (this.mixer) { this.mixer.stopAllAction(); this.current = null; }
    Animals.stampede = null;
    this.fallen = null;
    this.size(1);
    this.piled = false;
    this.placeNow = false;
    Stations.t = 99;
    World.colliders = World.colliders.filter(c => !c.pile);
    Robots.list.forEach(r => r.rotation.set(0, 0, 0));
    Assets.walkers.forEach(w => w.mixer.timeScale = 1);
    if (this.corpse) this.corpse.visible = false;
    if (Squad.list[0]) this.standUp();
    const broken = this.stage !== 'survey';
    Robots.list.forEach((r, i) => { r.userData.broken = broken && i > 0; r.rotation.z = broken && i > 0 ? 1.4 : 0; });
  },

  // Swap the simple creature for the downloaded dinosaur (Quaternius, CC0)
  useModel(gltf) {
    const colours = { Green: 0x4a1218, LightGreen: 0x742a22, LightYellow: 0xa8825a,
      Black: 0x0a0505, Red: 0xd8300c };
    const model = gltf.scene, head = [];
    model.traverse(o => {
      if (!o.isMesh) return;
      const red = o.material.name === 'Red';
      o.material = new THREE.MeshStandardMaterial({ skinning: !!o.isSkinnedMesh, roughness: 0.8,
        color: colours[o.material.name] || 0x4a1218, emissive: red ? 0x801800 : 0x000000 });
      o.castShadow = true;
      o.frustumCulled = false;
    });
    model.scale.multiplyScalar(0.28);
    model.rotation.y = Math.PI;
    const b = this.beast;
    b.clear();
    b.scale.setScalar(1);
    b.add(model);
    this.legs = this.tails = [];
    this.model = model;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const n of ['Idle', 'Run', 'Walk', 'Attack', 'Death'])
      this.actions[n] = this.mixer.clipAction(gltf.animations.find(a => a.name.endsWith('_' + n)));
    this.actions.Death.setLoop(THREE.LoopOnce);
    this.actions.Death.clampWhenFinished = true;
    this.current = null;
  },

  // 1 = young creature. Bigger numbers make a larger, darker adult
  size(k) {
    this.beast.scale.setScalar(k);
    this.beast.traverse(o => {
      if (!o.isMesh) return;
      o.userData.base = o.userData.base || o.material;
      o.material = o.userData.base;
      if (k > 1) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.45); }
    });
  },

  lay(x, y, z) {
    const s = Squad.list[0];
    s.down = true;
    s.g.position.set(x, y, z);
    s.g.rotation.set(-Math.PI / 2, 0, 0);
  },
  standUp() {
    const s = Squad.list[0];
    s.down = false;
    s.g.visible = true;
    s.g.rotation.set(0, 0, 0);
    s.g.position.set(Player.pos.x - 2, Player.pos.y, Player.pos.z);
  },

  // E key next to the wounded soldier
  tryPickUp() {
    if (this.stage !== 'drop' || !this.fallen) return false;
    if (Math.hypot(Player.pos.x - this.fallen.x, Player.pos.z - this.fallen.z) > 3.5) return false;
    this.go('carry');
    this.say(['Commando', "I've got you. We're going back to the ship."]);
    return true;
  },

  // Salvaged robots stacked as scrap beside the ship
  pile() {
    this.piled = true;
    const spots = [[0, 0.3, 0, 0, 0, 1.6], [1, 0.3, 0.3, 0.2, 2, -1.5], [0.4, 0.8, 0.1, 2.9, 1, 0.3], [0.6, 0.35, 1, 1.6, 4, 0.5]];
    Robots.list.slice(1).forEach((r, i) => {
      const [x, y, z, rx, ry, rz] = spots[i];
      r.userData.broken = true;
      r.position.set(14 + x, World.height(14 + x, 146 + z) + y, 146 + z);
      r.rotation.set(rx, ry, rz);
      const w = Assets.walkers.find(a => a.g === r);
      if (w) w.mixer.timeScale = 0;       // switched off
    });
    World.colliders.push({ x: 14.5, z: 146.4, r: 1.4, top: Infinity, pile: true });
  },

  say(...lines) { this.lines.push(...lines); },
  go(stage) { this.stage = stage; this.t = 0; saveGame(); },

  text() {
    return {
      survey: Scan.done.length < Scan.NEEDED ? Scan.text() : this.guide(0, -300, 'Go to the herd meadow '),
      stampede: 'Stampede! Climb a gold-topped tree (E).',
      sight: 'Stay hidden.', radio: 'Report to Earth.',
      wait: 'Ambush: climb a gold-topped tree (E) and wait.',
      fight: 'Kill the creature. Health left: ' + Math.ceil(this.hp / this.MAX * 100) + '%',
      done: 'Young creature down.',
      adult: 'Something bigger is coming!',
      chase: 'Chase it and keep shooting! Its health: ' + Math.ceil(this.hp / 9) + '%',
      drop: 'Go to Soldier 1 and press E to carry him.',
      carry: this.guide(13.5, 160, 'Carry him to the medical pod at the ship '),
      part1: 'PART 1 COMPLETE'
    }[this.stage];
  },

  // Arrow and distance to the herd, relative to where you look
  guide(x, z, label) {
    const dx = x - Player.pos.x, dz = z - Player.pos.z;
    const turn = Math.atan2(-dx, -dz) - Player.yaw;
    const i = ((Math.round(-turn / (Math.PI / 4)) % 8) + 8) % 8;
    return label + '↑↗→↘↓↙←↖'[i] + ' ' + Math.round(Math.hypot(dx, dz)) + ' m';
  },

  damage(n) {
    if (this.stage === 'chase') {          // adult hide: bullets barely get through
      this.hp -= n * 0.35;
      if (this.hp > 0) return;
      const p = this.beast.position, x = p.x + 3, z = p.z + 2;
      this.fallen = { x, z };
      this.lay(x, World.height(x, z) + 0.25, z);
      this.go('drop');
      this.say(['Commando', 'It let go. Its wounds finished it.'], ['Soldier 1', "Sir... I can't walk."]);
      return;
    }
    if (this.stage !== 'fight') return;
    this.hp -= n;
    if (this.hp > 0) return;
    this.go('done');
    this.say(['Soldier 2', "It's down! We got it!"], ['Commando', 'Look at its size. This was only a young one.']);
  },

  spawn(distance) {
    const a = Math.atan2(Player.pos.z, Player.pos.x) + Math.PI;   // from the centre side
    this.beast.position.set(Player.pos.x + Math.cos(a) * distance, 0, Player.pos.z + Math.sin(a) * distance);
    this.beast.visible = true;
  },

  hurt(n) {
    Weapons.health = Math.max(0, Weapons.health - n);
    if (Weapons.health) return;
    Weapons.health = 100;            // knocked out: retry, fully restocked
    Weapons.medikits = 3;
    Weapons.loading = 0;
    Weapons.guns.forEach(g => { g.ammo = g.mag; g.spare = g.max; });
    Player.perch = null;
    const stage = { stampede: 'survey', adult: 'done', chase: 'done' }[this.stage] || 'wait';
    if (this.stage !== 'part1') this.load(stage);
    this.say(['Soldier 1', 'Get up, sir! Try that again.']);
  },

  // Called for every bullet. Returns the distance to the beast if it was hit
  hit(from, dir, range, damage) {
    if (this.stage !== 'fight' && this.stage !== 'chase') return range;
    const k = this.beast.scale.x;
    const to = this.beast.position.clone().setY(this.beast.position.y + 2.2 * k).sub(from);
    const along = to.dot(dir);
    if (along < 0 || along > range || to.lengthSq() - along * along > 6 * k * k) return range;
    this.damage(damage);
    return along;
  },

  // Walk the beast towards a point
  chase(x, z, speed, dt) {
    const p = this.beast.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d > 0.1) {
      p.x += dx / d * speed * dt;
      p.z += dz / d * speed * dt;
      this.beast.rotation.y = Math.atan2(-dx, -dz);
    }
    return d;
  },

  update(dt, time) {
    this.t += dt;
    const P = Player.pos, meadow = Math.hypot(P.x, P.z + 300);
    let breathing = false;
    if (this.stage === 'survey' && Scan.done.length >= Scan.NEEDED && meadow < 45) {
      this.go('stampede');
      const d = meadow || 1;
      Animals.stampede = { x: P.x / d, z: meadow ? (P.z + 300) / d : 1 };
      this.say(['Soldier 1', "They're attacking us!"], ['Commando', "No. They're afraid of something. Get up the trees!"]);
    } else if (this.stage === 'stampede') {
      this.hurtWait -= dt;
      if (!Player.perch && this.hurtWait <= 0 &&
          Animals.bulls.some(b => Math.hypot(b.g.position.x - P.x, b.g.position.z - P.z) < 2)) {
        this.hurt(15);
        this.hurtWait = 1;
      }
      if (this.t > 3) Robots.list.forEach((r, i) => { if (i) { r.userData.broken = true; r.rotation.z = 1.4; } });
      if (this.t > 10) {
        Animals.stampede = null;
        this.spawn(35);
        this.go('sight');
        this.say(['Robot', 'Four units damaged. Unknown life form ahead.'],
                 ['Soldier 2', 'Look at those jaws... and it is breathing fire.']);
      }
    } else if (this.stage === 'sight') {
      this.chase(P.x + 14, P.z, 4, dt);
      breathing = this.t > 4 && this.t < 7;
      if (this.t > 9) {
        this.beast.visible = false;
        this.go('radio');
        this.say(['Commando', 'Base Earth, there is a hostile creature here.'],
                 ['Earth', 'It is just a single creature. Kill it and clean up the planet for our settlement.'],
                 ['Commando', "We don't know how many there are, or if our weapons are enough."],
                 ['Commando', "But we have no other option. Let's battle for mankind."]);
      }
    } else if (this.stage === 'radio') {
      if (!this.lines.length) this.go('wait');
    } else if (this.stage === 'wait') {
      if (!Player.perch) this.t = 0;
      else if (this.t > 6) {
        this.hp = this.MAX;
        this.ram = 0;
        this.spawn(40);
        this.go('fight');
        this.say(['Soldier 1', 'Quiet... here it comes. Open fire!']);
      }
    } else if (this.stage === 'fight') {
      // Circle and charge: it closes in, then backs off
      const d = Math.hypot(P.x - this.beast.position.x, P.z - this.beast.position.z);
      const charging = this.t % 6 < 4.5;
      if (d > (charging ? 4 : 10)) this.chase(P.x, P.z, charging ? 8.5 : 4, dt);
      else this.chase(P.x, P.z, 0, dt);
      // Claws on the ground
      this.claw -= dt;
      if (!Player.perch && d < 4.5 && this.claw <= 0) { this.claw = 1.1; this.hurt(14); }
      // Hiding up a tree only works for a while: it rams the trunk
      this.ram = Player.perch && d < 9 ? this.ram + dt : 0;
      if (this.ram > 2 && this.ram - dt <= 2) this.say(['Soldier 1', "It's ramming your tree!"]);
      if (this.ram > 4) {
        this.ram = 0;
        Player.interact();
        this.hurt(10);
      }
      breathing = d < 11 && this.t % 3.5 > 1.8;
      if (breathing) this.hurt(9 * dt);
    }

    const b = this.beast, soldier = Squad.list[0];
    // While they celebrate, the adult arrives
    if (this.stage === 'done' && !this.lines.length && this.t > 4) {
      if (b.visible && THREE.SkeletonUtils) {      // leave the young one's body behind
        this.corpse = THREE.SkeletonUtils.clone(b);
        b.parent.add(this.corpse);
      }
      if (this.mixer) { this.mixer.stopAllAction(); this.current = null; }
      this.size(1.45);
      this.hp = 900;
      this.spawn(30);
      this.go('adult');
      this.say(['Soldier 2', "That roar... there's a bigger one!"]);
    } else if (this.stage === 'adult') {
      const s = soldier.g.position;
      if (this.chase(s.x, s.z, 11, dt) < 5 || this.t > 6) {
        soldier.down = true;
        this.go('chase');
        this.say(['Soldier 1', 'It has me! Help!'], ['Commando', "Our bullets barely get through. Don't stop firing!"]);
      }
    } else if (this.stage === 'chase') {
      // Runs back towards the ship side, and slows if you fall behind
      const gap = Math.hypot(P.x - b.position.x, P.z - b.position.z);
      breathing = gap < 16 && this.t % 7 > 5;
      const goal = -110 + Math.sin(this.t * 0.2) * 20;
      if (breathing) this.chase(P.x, P.z, 0.2, dt);
      else this.chase(Math.sin(this.t * 0.35) * 45, goal, gap > 45 ? 1.5 : 6, dt);
      if (breathing) this.hurt(8 * dt);
    }
    // The soldier hangs from its jaws
    if (this.stage === 'chase') {
      soldier.down = true;
      Squad.inJaws(soldier, b, b.scale.x);
    }
    // After loading a save: put him beside you
    if (this.stage === 'drop' && !this.fallen) {
      this.fallen = { x: P.x + 2, z: P.z };
      this.lay(P.x + 2, World.height(P.x + 2, P.z) + 0.25, P.z);
    }
    if (this.stage === 'carry') { soldier.down = true; soldier.g.visible = false; }
    if (this.stage === 'carry' && this.placeNow) {
      this.placeNow = false;
      this.go('part1');
      this.say(['Soldier 2', "He's alive. Get him inside."], ['Commando', 'That one was an adult. The first was young, so our bullets got through.'],
        ['Soldier 1', 'There are more of them out there. We need better weapons, sir.'],
        ['Commando', "We'll use the ship's forge. Gather ferns for herbs and rocks for ore."],
        ['Commando', 'Then we find out how many there are.']);
    }
    if (this.stage === 'part1') {
      if (!this.piled) this.pile();
      Stations.placeSoldier();
    }

    if (b.visible) {
      b.position.y = World.height(b.position.x, b.position.z);
      const dead = ['done', 'drop', 'carry', 'part1'].includes(this.stage);
      if (this.mixer) {
        const d = Math.hypot(P.x - b.position.x, P.z - b.position.z);
        const name = dead ? 'Death' : this.stage === 'sight' ? 'Walk' : d < 5 ? 'Attack' : d < 10.5 && this.t % 6 >= 4.5 ? 'Idle' : 'Run';
        const next = this.actions[name];
        if (next !== this.current) {
          next.reset().play();
          if (this.current) next.crossFadeFrom(this.current, 0.25);
          this.current = next;
        }
        this.mixer.update(dt);
      } else if (dead) b.rotation.z = Math.min(1.5, b.rotation.z + dt * 2);
      this.legs.forEach((l, i) => l.rotation.x = dead ? 0 : Math.sin(time * 9 + (i % 3 ? Math.PI : 0)) * 0.4);
      this.tails.forEach((c, n) => c.forEach((j, i) => { if (i) j.rotation.x = Math.sin(time * 3 + i + n) * 0.3; }));
    }
    // A roaring cone of fire: white-yellow at the mouth, red at the end
    const fx = -Math.sin(b.rotation.y), fz = -Math.cos(b.rotation.y);
    const k0 = b.scale.x, mouth = (this.model ? 3.4 : 2) * k0;
    this.glow.intensity = breathing ? 2.5 + Math.random() * 1.5 : 0;
    this.glow.position.set(b.position.x + fx * 6, b.position.y + 2.5, b.position.z + fz * 6);
    this.fire.forEach((f, i) => {
      f.visible = breathing;
      if (!breathing) return;
      const k = (time * 1.8 + i / this.fire.length) % 1;
      const swirl = i * 2.4 + time * 5, wide = 0.15 + k * 1.8;
      const side = Math.cos(swirl) * wide, out = mouth + k * 8;
      f.position.set(b.position.x + fx * out - fz * side,
        b.position.y + (this.model ? 3 : 1.9) * k0 - k * 1.6 + Math.sin(swirl) * wide * 0.7,
        b.position.z + fz * out + fx * side);
      f.scale.setScalar((0.5 + k * 2.4) * k0);
      f.material.color.setHSL(0.14 * (1 - k), 1, 0.65 - k * 0.3);
      f.material.opacity = 0.95 * (1 - k * k);
    });

    // Subtitles during gameplay
    this.lineTime -= dt;
    const box = document.getElementById('sub');
    if (this.lineTime <= 0 && this.showing) { this.lines.shift(); this.showing = false; }
    if (!this.showing && this.lines.length) {
      this.showing = true;
      this.lineTime = 2.5 + this.lines[0][1].length * 0.06;
    }
    box.hidden = !this.showing || !this.lines.length;
    if (!box.hidden) {
      document.getElementById('speaker').textContent = this.lines[0][0];
      document.getElementById('line').textContent = this.lines[0][1];
    }
    document.getElementById('subkeys').hidden = true;
  }
};