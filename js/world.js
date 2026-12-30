// Terrain, sky, fog, lights and scenery
const World = {
  size: 1200,

  // Ground height at any point. Player and rocks use this too.
  height(x, z) {
    const flat = Math.sin(x * 0.025) * Math.cos(z * 0.03) * 1.8
               + Math.sin((x + z) * 0.07) * 0.5;
    // The coast drops under the sea
    const coast = Math.min(1, Math.max(0, (Math.hypot(x, z) - 545) / 35));
    const base = flat * (1 - coast) - 10 * coast;
    // Landing mountain: flat top 40 m high at (0, 160)
    const t = Math.min(1, Math.max(0, (110 - Math.hypot(x, z - 160)) / 88));
    const s = t * t * (3 - 2 * t);
    return base * (1 - s) + 40 * s;
  },

  create(scene) {
    this.scene = scene;
    this.colliders = [];   // solid circles the player can't enter
    const haze = 0x6f8a80;
    scene.fog = new THREE.Fog(haze, 40, 280);

    // Terrain (600 x 600) with flat-shaded colours by height
    const geo = new THREE.PlaneGeometry(this.size, this.size, 240, 240).toNonIndexed();
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colors = [];
    const low = new THREE.Color(0x2c3a22), mid = new THREE.Color(0x3d5a2c),
          high = new THREE.Color(0x6b665a);
    for (let i = 0; i < pos.count; i++) {
      const y = this.height(pos.getX(i), pos.getZ(i));
      pos.setY(i, y);
      const c = y < 1 ? low.clone().lerp(mid, THREE.MathUtils.clamp((y + 6) / 7, 0, 1))
                      : mid.clone().lerp(high, THREE.MathUtils.clamp(y / 30, 0, 1));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo,
      new THREE.MeshLambertMaterial({ vertexColors: true, map: Textures.ground() }));
    ground.receiveShadow = true;
    scene.add(ground);

    const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000),
      new THREE.MeshStandardMaterial({ color: 0x1d5566, metalness: 0.5, roughness: 0.25 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -4;
    scene.add(sea);

    // Rocks: one instanced mesh is very cheap to draw
    this.rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),
      new THREE.MeshLambertMaterial({ map: Textures.rock() }), 700);
    const dummy = new THREE.Object3D();
    let seed = 11;   // repeatable random numbers
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 10; k++) rand();
    this.rockList = [];
    for (let i = 0; i < 700; i++) {
      let x = (rand() - 0.5) * 750;
      const z = (rand() - 0.5) * 750;
      if (Math.hypot(x, z - 160) < 30) x += 70;   // keep the landing pad clear
      dummy.position.set(x, this.height(x, z), z);
      dummy.scale.setScalar(0.3 + rand() * 1.5);
      dummy.rotation.set(rand() * 3, rand() * 3, 0);
      dummy.updateMatrix();
      this.rocks.setMatrixAt(i, dummy.matrix);
      this.rockList.push({ id: 'r' + i, x, z, y: dummy.position.y, r: dummy.scale.x });
      const size = dummy.scale.x;
      if (size > 0.6)
        this.colliders.push({ x, z, r: size * 0.85, top: dummy.position.y + size * 0.8 });
      // Slightly different colour for each rock
      this.rocks.setColorAt(i, new THREE.Color().setHSL(
        0.72 + rand() * 0.1, 0.18, 0.45 + rand() * 0.15));
    }
    this.rocks.castShadow = true;
    this.rocks.frustumCulled = false;
    scene.add(this.rocks);

    // Sky: a gradient dome that follows the camera
    this.sky = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying float h; void main(){ h = normalize(position).y;' +
          'gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(mix(' +
          'vec3(.44,.54,.50), vec3(.22,.38,.55), smoothstep(0.0,0.45,h)), 1.0); }'
      }));
    dome.renderOrder = -1;
    this.sky.add(dome);

    // A ringed planet in the sky
    const planet = new THREE.Group();
    planet.add(new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.MeshBasicMaterial({ map: Textures.planet(), fog: false })));
    const ring = new THREE.Mesh(new THREE.RingGeometry(95, 130, 64),
      new THREE.MeshBasicMaterial({ map: Textures.ring(), transparent: true,
        fog: false, side: THREE.DoubleSide }));
    ring.rotation.set(1.3, 0.3, 0);
    planet.add(ring);
    planet.position.set(280, 250, -650);
    this.sky.add(planet);
    scene.add(this.sky);

    // Floating spores that drift around the camera
    const pts = [];
    for (let i = 0; i < 300; i++)
      pts.push(Math.random() * 80 - 40, Math.random() * 20 - 5, Math.random() * 80 - 40);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.spores = new THREE.Points(sg,
      new THREE.PointsMaterial({ color: 0xaff5e0, size: 0.12 }));
    scene.add(this.spores);

    // Lights
    scene.add(new THREE.HemisphereLight(0xbcd0ff, 0x4a3a55, 0.75));
    this.sun = new THREE.DirectionalLight(0xffd2a1, 0.85);
    const s = this.sun.shadow;
    s.mapSize.set(1024, 1024);
    s.camera.left = s.camera.bottom = -60;
    s.camera.right = s.camera.top = 60;
    scene.add(this.sun, this.sun.target);
  },

  applyQuality() {
    const q = Settings.current;
    this.scene.fog.far = q.view;
    this.sun.castShadow = q.shadows;
  },

  update(camera, time) {
    this.sky.position.copy(camera.position);
    this.spores.position.set(camera.position.x, camera.position.y + Math.sin(time * 0.4), camera.position.z);
    this.spores.rotation.y = time * 0.03;
    this.sun.position.set(camera.position.x + 60, camera.position.y + 80, camera.position.z + 30);
    this.sun.target.position.copy(camera.position);
  }
};