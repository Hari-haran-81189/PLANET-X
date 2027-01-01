// Step 11a: creature waves, planting the bomb, first nest cutscene
const filming = () => Drone.active || Nests.filming;

const Nests = {
  done: 0, wave: 0, foes: [], filming: false, t: 0,

  init(scene) { this.scene = scene; this.load(); },

  load(done) {
    this.done = done || 0;
    this.reset();
    Squad.list[1].dead = this.done >= 2;
    Drone.nests.forEach((n, i) => this.burn(n, i < this.done));
  },

  reset() {
    this.foes.forEach(f => this.scene.remove(f.g));
    this.foes = [];
    this.wave = 0;
    this.filming = false;
    Squad.list.forEach(s => s.scripted = false);
    Nest2.clear();
  },

  // Flatten and blacken a destroyed nest (or restore it)
  burn(nest, burnt) {
    nest.scale.y = burnt ? 0.2 : 1;
    nest.traverse(o => {
      if (!o.isMesh) return;
      o.userData.fresh = o.userData.fresh || o.material;
      o.material = burnt ? new THREE.MeshBasicMaterial({ color: 0x14100e }) : o.userData.fresh;
    });
  },

  site() { return Drone.SITES[this.done]; },
  active() { return Drone.stage === 'ready' && this.done < 3; },

  text() {
    if (Drone.stage !== 'ready') return null;
    if (this.done >= 3) return 'The commando has fallen. The next chapter comes in the next update.';
    const [x, z] = this.site();
    if (!this.wave) return Story.guide(x, z, ['Go to the first nest ', 'Go to the second nest ', 'Go to the last nest '][this.done]);
    if (this.foes.length) return 'Wave ' + this.wave + ' of 3. Creatures left: ' + this.foes.length;
    return 'Get to the nest and press E to plant a bomb.';
  },

  spawnWave() {
    this.wave++;
    const [x, z] = this.site();
    for (let i = 0; i < this.wave + 2; i++) {
      const g = new THREE.Group();
      let mixer = null;
      if (Story.model) {
        const body = THREE.SkeletonUtils.clone(Story.model);
        body.traverse(o => {
          if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ skinning: !!o.isSkinnedMesh, color: 0x7a2e22 });
        });
        body.scale.multiplyScalar(0.45);
        g.add(body);
        mixer = new THREE.AnimationMixer(body);
        mixer.clipAction(Story.actions.Run.getClip()).play();
      } else Models.box(g, Models.mat(0x7a2e22), 0.8, 1, 1.8, 0, 0.8, 0);
      const a = i / (this.wave + 2) * 6.28;
      g.position.set(x + Math.cos(a) * 28, 0, z + Math.sin(a) * 28);
      this.scene.add(g);
      this.foes.push({ g, mixer, hp: 120, bite: 1 });
    }
    Story.say([this.done < 2 ? 'Soldier 2' : 'Commando', ['Here they come!', 'More of them!', 'Last group. Hold the line!'][this.wave - 1]]);
    if (Sound.ctx) Sound.roar(0.4);
  },

  damage(f, n) {
    f.hp -= n;
    if (f.hp > 0) return;
    this.scene.remove(f.g);
    this.foes.splice(this.foes.indexOf(f), 1);
  },

  // Bullet check: returns how far the bullet travels
  hit(from, dir, range, power) {
    let best = null;
    for (const f of this.foes) {
      const to = f.g.position.clone().setY(f.g.position.y + 1.1).sub(from), along = to.dot(dir);
      if (along > 0 && along < range && to.lengthSq() - along * along < 1.8) { best = f; range = along; }
    }
    if (best) this.damage(best, power);
    return range;
  },

  blast(pos, radius) {
    [...this.foes].forEach(f => { if (f.g.position.distanceTo(pos) < radius) this.damage(f, 200); });
  },

  // E at the cleared nest
  plant() {
    if (!this.active() || this.wave < 3 || this.foes.length) return false;
    const [x, z] = this.site();
    if (Math.hypot(Player.pos.x - x, Player.pos.z - z) > 10) return false;
    if (Forge.bombs) Forge.bombs--;
    else if (Forge.superBombs) Forge.superBombs--;
    else { Story.say(['Soldier 2', 'We are out of bombs, sir. Make more at the ship.']); return true; }
    this.filming = true;
    this.t = 0;
    this.boomed = false;
    Story.lines = [];
    Player.keys = {};
    Weapons.held = false;
    Squad.list[1].scripted = true;
    if (Sound.ctx) Sound.tone(1200, 1200, 0.2, 0.3, 'square');
    if (this.done === 1) Nest2.start();
    if (this.done === 2) Nest3.start();
    return true;
  },

  // Low camera: two soldiers walk towards us as the nest explodes behind them
  film(dt, camera) {
    if (this.done === 1) return Nest2.film(dt, camera);
    if (this.done === 2) return Nest3.film(dt, camera);
    const t = this.t += dt, [x, z] = this.site();
    const c = Cutscene.commando, s = Squad.list[1];
    const walk = 7 + t * 1.6;
    [[c, Squad.commando, -0.8], [s.g, s, 0.8]].forEach(([g, rig, side]) => {
      g.visible = true;
      g.position.set(x + side, World.height(x + side, z + walk), z + walk);
      g.rotation.set(0, Math.PI, 0);       // backs to the nest
      if (!rig || !rig.mixer) return;
      Squad.play(rig, 'Walk');          // one clean animation
      rig.mixer.timeScale = 1.1;        // step length matches the ground speed
      Squad.animate(rig, dt);           // also keeps the rifle in hand
    });
    camera.position.set(x + 2.2, World.height(x + 2, z + 24) + 0.5, z + 24);
    camera.lookAt(x, World.height(x, z) + 3, z);
    if (t > 5 && !this.boomed) {
      this.boomed = true;
      const p = new THREE.Vector3(x, World.height(x, z) + 1, z);
      Bombs.explode(p, 'normal');
      Bombs.explode(p.clone().setX(x + 4), 'normal');
      Bombs.explode(p.clone().setX(x - 4), 'normal');
      this.burn(Drone.nests[this.done], true);
    }
    if (this.boomed && t < 6.5) camera.position.y += Math.sin(t * 60) * 0.12;   // shake
    if (t > 10) this.end();
  },

  end() {
    const [x, z] = this.site();
    this.burn(Drone.nests[this.done], true);
    const second = this.done === 1, last = this.done === 2;
    this.done++;
    this.reset();
    [Squad.commando, Squad.list[1]].forEach(r => r && r.mixer && (r.mixer.timeScale = 1));
    Cutscene.commando.visible = false;
    if (Squad.commando && Squad.commando.gun) Squad.commando.gun.visible = false;
    if (last) {                         // the story passes to his son next
      Weapons.health = Weapons.shown = 100;
      Player.pos.set(6, World.height(6, 140), 140);
    } else if (second) {                // alone now, back at the ship
      Squad.list[1].dead = true;
      Weapons.health = Weapons.shown = 80;
      Weapons.medikits = Math.max(0, Weapons.medikits - 1);
      Player.pos.set(6, World.height(6, 140), 140);
    } else {
      Player.pos.set(x, World.height(x, z + 18), z + 18);
      Story.say(['Commando', 'One nest down. Two to go.']);
    }
    saveGame();
  },

  update(dt) {
    if (!this.active()) return;
    const [x, z] = this.site(), P = Player.pos;
    if (!this.wave && Math.hypot(P.x - x, P.z - z) < 35) this.spawnWave();
    else if (this.wave && this.wave < 3 && !this.foes.length) this.spawnWave();
    let hurt = 0;
    for (const f of this.foes) {
      const p = f.g.position, dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d > 2.4) { p.x += dx / d * 5 * dt; p.z += dz / d * 5 * dt; }
      else if (!Player.perch && (f.bite -= dt) <= 0) { f.bite = 1.3; hurt += 6; }
      for (const o of this.foes) {          // don't stack on each other
        const ox = p.x - o.g.position.x, oz = p.z - o.g.position.z, od = Math.hypot(ox, oz);
        if (o !== f && od > 0 && od < 2) { p.x += ox / od * dt * 3; p.z += oz / od * dt * 3; }
      }
      p.y = World.height(p.x, p.z);
      f.g.rotation.y = Math.atan2(-dx, -dz);
      if (f.mixer) f.mixer.update(dt);
    }
    if (hurt) Story.hurt(hurt);
    // Knocked out: Story.hurt has refilled health and ammo, restart the waves
    if (Weapons.health === 100 && this.lastHealth <= hurt && hurt) {
      this.reset();                       // back away from the nest and try again
      P.set(x, World.height(x, z + 60), z + 60);
    }
    this.lastHealth = Weapons.health;
    // Soldier 2 helps
    const s = Squad.list[1];
    if (s.dead) return;
    s.cool -= dt;
    s.tracer.visible = s.cool > 0.45;
    const foe = this.foes.find(f => f.g.position.distanceTo(s.g.position) < 35);
    if (foe && s.cool <= 0) {
      s.cool = 0.55;
      s.tracer.geometry.setFromPoints([s.g.position.clone().setY(s.g.position.y + 1.4),
        foe.g.position.clone().setY(foe.g.position.y + 1.1)]);
      this.damage(foe, 10);
    }
  }
};