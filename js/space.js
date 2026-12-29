// Separate scene for the Earth, launch, fast travel and arrival shots
const Space = {
  create() {
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(0x03040c);
    sc.add(new THREE.AmbientLight(0x56607a, 0.7));
    const sun = new THREE.DirectionalLight(0xfff0dd, 1.1);
    sun.position.set(1, 0.6, 1);
    sc.add(sun);

    // Planets: painted sphere plus a soft atmosphere shell
    const planet = (r, base, land, cloud, haze) => {
      const map = Textures.make(1024, (g, s) => {
        g.fillStyle = base; g.fillRect(0, 0, s, s);
        Textures.speckle(g, s, 90, 70, [land]);
        Textures.speckle(g, s, 900, 14, [land]);
        Textures.speckle(g, s, 500, 18, [cloud]);
      });
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32),
        new THREE.MeshLambertMaterial({ map }));
      m.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 48, 32),
        new THREE.MeshBasicMaterial({ color: haze, transparent: true, opacity: 0.18,
          blending: THREE.AdditiveBlending, depthWrite: false })));
      sc.add(m);
      return m;
    };
    this.earth = planet(40, '#3f4a52', '#7a5636', 'rgba(150,125,100,.3)', 0xc98a4a);
    this.planetX = planet(45, '#1d5f86', '#3f9a62', 'rgba(240,250,255,.22)', 0x6fd8ff);

    // Ship: copy of the landed one, with engine flames
    this.ship = new THREE.Group();
    const hull = Level.shipGroup.clone();
    hull.position.set(0, -4, 0);
    hull.traverse(o => { if (o.name === 'ground') o.visible = false; });   // gear up
    this.ship.add(hull);
    this.flames = [-1, 1].map(s => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.75,
          blending: THREE.AdditiveBlending, depthWrite: false }));
      f.rotation.z = Math.PI / 2;   // point backwards
      f.position.set(-11.5, -0.5, s * 6.5);
      this.ship.add(f);
      return f;
    });
    sc.add(this.ship);

    // Distant stars
    const pts = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < 1500; i++) {
      v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).setLength(500);
      pts.push(v.x, v.y, v.z);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    sc.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6 })));

    // Fast-travel streaks: 700 lines rushing past the ship
    this.streaks = Array.from({ length: 700 }, () => {
      const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * 70;
      return { x: Math.random() * 400 - 200, y: Math.sin(a) * r, z: Math.cos(a) * r };
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(700 * 6), 3));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({
      color: 0x9fd4ff, transparent: true, blending: THREE.AdditiveBlending }));
    this.lines.frustumCulled = false;
    sc.add(this.lines);
  },

  // shot name, seconds into the shot, shot length
  update(shot, t, len, dt, camera) {
    let fov = 75, flash = 0;
    this.earth.visible = shot === 'earth' || shot === 'launch';
    this.planetX.visible = shot === 'arrive';
    this.ship.visible = shot !== 'earth';
    this.lines.visible = shot === 'warp';
    this.earth.rotation.y += dt * 0.04;
    this.planetX.rotation.y += dt * 0.03;
    this.ship.position.set(0, 0, 0);
    this.flames.forEach(f => f.scale.y = 1 + Math.random() * 0.25);

    if (shot === 'earth') {
      this.earth.position.set(0, 0, 0);
      const a = t * 0.05;
      camera.position.set(Math.sin(a) * 105, 15, Math.cos(a) * 105);
      camera.lookAt(0, -8, 0);
    } else if (shot === 'launch') {
      this.earth.position.set(-85, -25, -45);
      this.ship.position.x = -18 + t * t * 0.45;   // speeds up
      camera.position.set(12, 8, 38);
      camera.lookAt(this.ship.position);
    } else if (shot === 'warp') {
      const speed = Math.min(1, t / 3);   // build up over 3 seconds
      const p = this.lines.geometry.attributes.position;
      this.streaks.forEach((s, i) => {
        s.x -= (30 + speed * 380) * dt;
        if (s.x < -200) s.x += 400;
        p.setXYZ(i * 2, s.x, s.y, s.z);
        p.setXYZ(i * 2 + 1, s.x + 1 + speed * 35, s.y, s.z);   // stretch
      });
      p.needsUpdate = true;
      this.flames.forEach(f => f.scale.y += speed * 1.5);
      fov = 75 + speed * 30;
      const shake = () => (Math.random() - 0.5) * speed * 0.5;
      camera.position.set(-27 + shake(), 8 + shake(), 14);
      camera.lookAt(12, 0, 0);
      flash = Math.max(0, t - (len - 0.8)) / 0.8;
    } else {   // arrive
      this.planetX.position.set(120, -18, -35);
      this.ship.position.x = -10 + t * 2;
      camera.position.set(-35, 10, 22);
      camera.lookAt(40, -4, -8);
      flash = Math.max(0, 1 - t);
    }
    this.look(fov, flash, camera);
  },

  look(fov, flash, camera) {
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    document.getElementById('flash').style.opacity = flash;
  }
};