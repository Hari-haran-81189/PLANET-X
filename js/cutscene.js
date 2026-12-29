// Opening scene: crew models, camera shots and subtitles
const Cutscene = {
  active: false,
  // Each line: speaker, text, camera position, point the camera looks at
  lines: [
    // Space shots: speaker, text, shot name
    ['', 'Earth, our home. We took far more than it could give.', 'earth'],
    ['', 'Then researchers found a planet with water and signs of life: PLANET-X.', 'earth'],
    ['', 'A small crew is sent to find out whether people can settle there.', 'launch'],
    ['Commando', 'Engaging the jump drive. Everyone, hold on.', 'warp'],
    ['Soldier 1', 'There it is. PLANET-X.', 'arrive'],
    // Ground shots: speaker, text, camera position, look-at point
    ['', 'The ship breaks through the clouds.', [40, 48, 115], [0, 55, 160]],
    ['', 'Landing site: a mountain above a great forest.', [22, 36, 130], [0, 36, 160]],
    ['Commando', 'Touchdown. Soldiers, on me. Robots, test the air.', [0, 33, 139], [0, 31.5, 150]],
    ['Robot', 'Air and gases closely match Earth. Rivers and oceans detected.', [7, 32, 146], [2, 30.8, 152]],
    ['Soldier 1', 'Feels like home. The way it was before we ruined it.', [-4, 31.8, 144], [-3, 31.6, 148]],
    ['Commando', "Then let's be careful what we do with this one.", [2, 31.8, 144], [0, 31.6, 148]],
    ['Soldier 2', 'No creatures anywhere near the foot of the hill, sir.', [5, 31.8, 144], [3, 31.6, 148]],
    ['Commando', 'So we go into the forest. Scan everything and collect samples.', [0, 37, 168], [0, 15, 60]]
  ],

  create(scene) {
    const mat = c => new THREE.MeshLambertMaterial({ color: c });
    const figure = (body, head, x, z, s = 1) => {
      const g = new THREE.Group();
      const box = (w, h, d, c, px, py) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
        m.position.set(px, py, 0); m.castShadow = true; g.add(m);
      };
      box(0.25, 0.85, 0.3, 0x2b3040, -0.18, 0.42);   // legs
      box(0.25, 0.85, 0.3, 0x2b3040, 0.18, 0.42);
      box(0.75, 0.75, 0.4, body, 0, 1.22);           // torso
      box(0.18, 0.75, 0.22, body, -0.49, 1.2);       // arms
      box(0.18, 0.75, 0.22, body, 0.49, 1.2);
      box(0.4, 0.4, 0.4, head, 0, 1.82);             // helmet
      g.position.set(x, World.height(x, z), z);
      g.scale.setScalar(s);
      scene.add(g);
      World.colliders.push({ x, z, r: 0.45 * s, top: Infinity });
      return g;
    };
    this.commando = figure(0x6b4a2f, 0x3a2a1c, 0, 148, 1.05);
    this.crew = [figure(0x46603a, 0x2f3f28, -3, 148), figure(0x46603a, 0x2f3f28, 3, 148)];
    for (let i = 0; i < 5; i++)
      this.crew.push(figure(0xb9c3d6, 0x59d8ff, -5 + i * 2.5, 152, 0.8));
    World.colliders.splice(World.colliders.length - 8, 1);   // no invisible wall where you stood
    this.commando.visible = false;   // you ARE the commando in gameplay
  },

  start() { this.active = true; this.show(0); },

  show(i) {
    this.i = i;
    this.t = 0;
    const line = this.lines[i];
    document.getElementById('speaker').textContent = line[0];
    document.getElementById('line').textContent = line[1];
    this.commando.visible = i > 6;
    this.crew.forEach(c => c.visible = i > 6);
  },

  inSpace() { return this.active && typeof this.lines[this.i][2] === 'string'; },

  next() {
    if (this.i + 1 < this.lines.length) this.show(this.i + 1);
    else this.end();
  },

  end() {
    this.active = false;
    this.commando.visible = false;
    this.crew.forEach(c => c.visible = true);
    Level.shipGroup.position.y = World.height(0, 160);
    Player.reset();
    setState('playing');
    saveGame();
  },

  update(dt, camera) {
    this.t += dt;
    const [, text, pos, look] = this.lines[this.i];
    const len = 4 + text.length * 0.09;
    if (this.inSpace()) {
      Space.update(pos, this.t, len, dt, camera);
      if (this.t > len) this.next();
      return;
    }
    Space.look(75, 0, camera);
    camera.position.set(...pos);
    camera.lookAt(...look);
    // The ship comes down during the first two lines
    const drop = this.i === 5 ? 45 - this.t * 2.3 : this.i === 6 ? 17 - this.t * 2.2 : 0;
    Level.shipGroup.position.y = World.height(0, 160) + Math.max(0, drop);
    if (this.t > len) this.next();
  }
};