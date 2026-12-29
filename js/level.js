// The landing ship and the forest
const Level = {
  create(scene) {
    this.ship(scene);
    this.forest(scene);
  },

  ship(scene) {
    const ship = new THREE.Group();
    const hull = new THREE.MeshStandardMaterial({ map: Textures.hull(), metalness: 0.35, roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x343a4d, metalness: 0.6, roughness: 0.4 });
    const glow = new THREE.MeshBasicMaterial({ color: 0x8fe8ff });
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      ship.add(m);
      return m;
    };
    add(new THREE.CylinderGeometry(3, 3, 13, 12), hull, 0, 4, 0).rotation.z = Math.PI / 2;
    add(new THREE.ConeGeometry(3, 5, 12), hull, 9, 4, 0).rotation.z = -Math.PI / 2;
    add(new THREE.SphereGeometry(1.4, 20, 14), new THREE.MeshStandardMaterial(
      { color: 0x123247, metalness: 0.8, roughness: 0.1 }), 7.6, 5.3, 0).scale.set(1.5, 0.8, 1);   // cockpit glass
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(5, 0.4, 5), hull, -3, 3.5, s * 4.5);            // wing
      const eng = add(new THREE.CylinderGeometry(1.1, 1.4, 4, 10), dark, -6.5, 3.5, s * 6.5);
      eng.rotation.z = Math.PI / 2;
      add(new THREE.CircleGeometry(1, 12), glow, -8.55, 3.5, s * 6.5).rotation.y = -Math.PI / 2;
      for (const x of [-4, 4])
        {
        add(new THREE.CylinderGeometry(0.2, 0.3, 3, 10), dark, x, 1.5, s * 2.2).name = 'ground';
        add(new THREE.CylinderGeometry(0.7, 0.85, 0.25, 14), dark, x, 0.12, s * 2.2).name = 'ground';
      }
    }
    for (let x = -3; x <= 4; x += 1.75)
      add(new THREE.BoxGeometry(0.8, 0.6, 0.2), glow, x, 4.6, -2.95);           // windows
    add(new THREE.BoxGeometry(2.4, 2.4, 0.3), dark, -4.5, 3.2, -2.95);          // door
    for (const x of [-6, -2, 2, 6])                                             // hull ribs
      add(new THREE.TorusGeometry(3.02, 0.12, 8, 32), dark, x, 4, 0).rotation.y = Math.PI / 2;
    for (const s of [-1, 1])
      for (const x of [-8.5, -5])                                               // engine rings
        add(new THREE.TorusGeometry(1.3, 0.16, 8, 24), hull, x, 3.5, s * 6.5).rotation.y = Math.PI / 2;
    add(new THREE.BoxGeometry(3, 2.6, 0.25), hull, -5, 7.8, 0).rotation.z = 0.35;   // tail fin
    add(new THREE.CylinderGeometry(0.04, 0.04, 2.5), dark, 2, 8, 0);                // antenna
    const ramp = add(new THREE.BoxGeometry(2.4, 0.18, 4.1), dark, -4.5, 1, -4.75);
    ramp.rotation.x = -0.52;
    ramp.name = 'ground';
    ship.position.set(0, World.height(0, 160), 160);
    this.shipGroup = ship;
    scene.add(ship);

    // Solid circles along the hull and on the engines
    for (let x = -6; x <= 10; x += 2.7)
      World.colliders.push({ x, z: 160, r: 3, top: Infinity });
    for (const s of [-1, 1])
      World.colliders.push({ x: -6.5, z: 160 + s * 6.5, r: 1.8, top: Infinity });
  },

  climbable: [],
  seed: 7,
  // Repeatable random numbers, so the forest is the same every time
  rand() { return (this.seed = this.seed * 16807 % 2147483647) / 2147483647; },

  forest(scene) {
    const make = (geo, map, count, color) => {
      const m = new THREE.InstancedMesh(geo,
        new THREE.MeshLambertMaterial({ map, color: color || 0xffffff }), count);
      // Reserve a colour for EVERY instance (white by default), then start empty.
      // Without this, three.js makes room for only one colour and the rest turn black.
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceColor.array.fill(1);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = true;
      scene.add(m);
      return m;
    };
    const d = new THREE.Object3D(), tint = new THREE.Color();
    const put = (mesh, x, y, z, sx, sy, hue, ry = 0, rz = 0) => {
      d.position.set(x, y, z);
      d.scale.set(sx, sy, sx);
      d.rotation.set(0, ry, rz, 'YXZ');
      d.updateMatrix();
      const i = mesh.count++;
      mesh.setMatrixAt(i, d.matrix);
      if (hue !== undefined) mesh.setColorAt(i, tint.setHSL(hue, 0.45, 0.45));
    };
    const bark = Textures.bark(), leaves = Textures.leaves();
    const trunks = make(new THREE.CylinderGeometry(0.25, 0.45, 4, 6), bark, 1800);
    const cones = make(new THREE.ConeGeometry(2.4, 4, 7), leaves, 1800);
    const balls = make(new THREE.IcosahedronGeometry(2.4, 0), leaves, 1300);
    const bushes = make(new THREE.IcosahedronGeometry(1, 0), leaves, 1000);
    const bigTrunks = make(new THREE.CylinderGeometry(0.7, 1.1, 11, 8), bark, 30);
    const limbs = make(new THREE.CylinderGeometry(0.18, 0.35, 3.6, 6), bark, 150);
    const crowns = make(new THREE.IcosahedronGeometry(3.6, 1), leaves, 30);

    // Climbable trees have golden crowns. The first three are near the landing side.
    const spots = [[8, 62], [-16, 48], [22, 30]];
    while (spots.length < 28)
      spots.push([this.rand() * 300 - 150, this.rand() * 260 - 190]);
    for (const [x, z] of spots) {
      const y = World.height(x, z);
      put(bigTrunks, x, y + 5.5, z, 1, 1);
      for (let k = 0; k < 5; k++) {          // branches around the perch
        const a = k * Math.PI * 0.4;
        put(limbs, x + Math.cos(a) * 1.8, y + 6.5, z - Math.sin(a) * 1.8,
            1, 1, undefined, a, -1.4);
      }
      put(crowns, x, y + 12.5, z, 1, 0.7, 0.11);
      World.colliders.push({ x, z, r: 1.1, top: Infinity });
      this.climbable.push({ x, z, y: y + 6.7 });
    }

    // Normal trees: pine, round and tall
    for (let n = 0; n < 1600; ) {
      const x = this.rand() * 440 - 220, z = this.rand() * 360 - 250;
      if (Math.hypot(x, z - 160) < 75 || Math.hypot(x, z) < 28 ||   // meadow for the herd
          spots.some(p => Math.hypot(x - p[0], z - p[1]) < 5)) continue;
      const s = 0.7 + this.rand() * 0.7, y = World.height(x, z), type = n % 3;
      const hue = this.rand() < 0.75 ? 0.4 + this.rand() * 0.18 : 0.8;
      if (type === 0) {
        put(trunks, x, y + 1.8 * s, z, s, s);
        put(cones, x, y + 4.8 * s, z, s, s, hue);
        put(cones, x, y + 7 * s, z, s * 0.7, s * 0.9, hue);
      } else if (type === 1) {
        put(trunks, x, y + 2 * s, z, s * 1.3, s);
        put(balls, x, y + 5.2 * s, z, s, s * 0.8, hue);
      } else {
        put(trunks, x, y + 4 * s, z, s * 0.8, s * 2);
        put(balls, x, y + 9 * s, z, s * 0.6, s * 1.3, hue);
      }
      World.colliders.push({ x, z, r: 0.45 * s, top: Infinity });
      n++;
    }
    // Bushes are walk-through undergrowth
    this.bushList = [];
    while (bushes.count < 1000) {
      const x = this.rand() * 440 - 220, z = this.rand() * 360 - 250;
      if (Math.hypot(x, z - 160) < 70) continue;
      const s = 0.5 + this.rand() * 0.9;
      const y = World.height(x, z) + s * 0.4;
      this.bushList.push({ id: 'b' + bushes.count, x, y, z, r: s });
      put(bushes, x, y, z, s, s * 0.7, 0.35 + this.rand() * 0.2);
    }
  }
};