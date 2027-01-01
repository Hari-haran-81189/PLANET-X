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

  cells: {},   // map squares, hidden when far away

  forest(scene) {
    const bark = Textures.bark(), leaves = Textures.leaves();
    const mat = (map, color, extra) => new THREE.MeshLambertMaterial(Object.assign({ map, color }, extra));
    const kinds = {
      trunk: [new THREE.CylinderGeometry(0.3, 0.6, 4, 6), mat(bark, 0x9a8a78)],
      crown: [new THREE.IcosahedronGeometry(2.6, 0), mat(leaves, 0xffffff)],
      cone:  [new THREE.ConeGeometry(2.4, 4, 7), mat(leaves, 0xffffff)],
      fern:  [this.fernShape(), mat(this.fernSkin(), 0xffffff, { alphaTest: 0.5, side: THREE.DoubleSide })],
      big:   [new THREE.CylinderGeometry(0.7, 1.1, 11, 8), mat(bark, 0xc0a080)],
      limb:  [new THREE.CylinderGeometry(0.18, 0.35, 3.6, 6), mat(bark, 0xc0a080)],
      gold:  [new THREE.IcosahedronGeometry(3.6, 1), mat(leaves, 0xffffff)]
    };
    const lists = {}, d = new THREE.Object3D();
    const put = (kind, x, y, z, sx, sy, hue, light = 0.27, ry = 0, rz = 0) => {
      d.position.set(x, y, z);
      d.scale.set(sx, sy, sx);
      d.rotation.set(0, ry, rz, 'YXZ');
      d.updateMatrix();
      const key = kind + ':' + Math.floor(x / 150) + ':' + Math.floor(z / 150);
      (lists[key] = lists[key] || []).push({ m: d.matrix.clone(),
        c: hue === undefined ? new THREE.Color(1, 1, 1) : new THREE.Color().setHSL(hue, 0.45, light) });
    };

    // Climbable trees have golden crowns
    const spots = [[8, 62], [-16, 48], [22, 30], [34, -294], [-32, -286], [4, -334]];
    while (spots.length < 60)
      spots.push([this.rand() * 700 - 350, this.rand() * 700 - 350]);
    for (const [x, z] of spots) {
      const y = World.height(x, z);
      put('big', x, y + 5.5, z, 1, 1);
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 0.4;
        put('limb', x + Math.cos(a) * 1.8, y + 6.5, z - Math.sin(a) * 1.8, 1, 1, undefined, 0, a, -1.4);
      }
      put('gold', x, y + 12.5, z, 1, 0.7, 0.12, 0.45);
      World.colliders.push({ x, z, r: 1.1, top: Infinity });
      this.climbable.push({ x, z, y: y + 6.7 });
    }

    // A random dry spot away from the mountain and the herd's meadow
    const spot = () => {
      for (;;) {
        const x = this.rand() * 1080 - 540, z = this.rand() * 1080 - 540;
        if (Math.hypot(x, z) < 535 && Math.hypot(x, z + 300) > 30 && Math.hypot(x, z - 160) > 92 &&
            !Drone.SITES.some(n => Math.hypot(x - n[0], z - n[1]) < 14) &&
            !spots.some(p => Math.hypot(x - p[0], z - p[1]) < 5)) return [x, z];
      }
    };
    for (let n = 0; n < 8500; n++) {
      const [x, z] = spot(), s = 0.7 + this.rand() * 0.8, y = World.height(x, z);
      const hue = 0.24 + this.rand() * 0.14, type = n % 4;
      const first = {};
      for (const k in lists) first[k] = lists[k].length;
      if (type === 0) {
        put('trunk', x, y + 2 * s, z, s * 0.8, s);
        put('cone', x, y + 5 * s, z, s, s, hue);
        put('cone', x, y + 7.2 * s, z, s * 0.7, s * 0.9, hue);
      } else {                                 // tall jungle tree
        put('trunk', x, y + 4.6 * s, z, s, s * 2.4);
        put('crown', x, y + 10.5 * s, z, s * 1.3, s * 0.65, hue);
        put('crown', x + s * 1.6, y + 8.8 * s, z, s * 0.6, s * 0.4, hue, 0.22);
      }
      World.colliders.push({ x, z, r: 0.5 * s, top: Infinity });
      // Remember this tree's simple parts so the real model can replace them
      const parts = [];
      for (const k in lists)
        for (let i = first[k] || 0; i < lists[k].length; i++) parts.push({ key: k, i, m: lists[k][i].m });
      Flora.trees.push({ x, y, z, parts, kind: type === 0 ? 1 : n % 7 === 3 ? 2 : 0, h: (type === 0 ? 9.5 : 13) * s });
    }
    // Ferns are walk-through (and scannable)
    this.bushList = [];
    for (let n = 0; n < 14000; n++) {
      const [x, z] = spot(), s = 0.6 + this.rand() * 0.9, y = World.height(x, z);
      this.bushList.push({ id: 'b' + n, x, y: y + s * 0.4, z, r: s * 0.8 });
      put('fern', x, y, z, s, s, 0.25 + this.rand() * 0.12, 0.33, this.rand() * 6);
    }

    for (const key in lists) {
      const [kind, cx, cz] = key.split(':'), list = lists[key];
      const mesh = new THREE.InstancedMesh(kinds[kind][0], kinds[kind][1], list.length);
      list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); mesh.setColorAt(i, it.c); });
      mesh.frustumCulled = false;
      mesh.castShadow = kind !== 'fern';
      mesh.userData = { x: cx * 150 + 75, z: cz * 150 + 75, fern: kind === 'fern' };
      (this.cells[key] = mesh);
      scene.add(mesh);
    }
    Flora.trees.forEach(t => t.parts.forEach(p => p.mesh = this.cells[p.key]));
  },

  // Hide map squares that the fog already covers
  update(camera) {
    for (const key in this.cells) {
      const m = this.cells[key], u = m.userData;
      const reach = (u.fern ? 90 : Settings.current.view) + 110;
      m.visible = Math.hypot(camera.position.x - u.x, camera.position.z - u.z) < reach;
    }
  },

  // Seven arching fronds around a centre
  fernShape() {
    const pos = [], uv = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const p = (r, y, w) => [c * r - s * w, y, s * r + c * w];
      const quad = (r0, y0, r1, y1, u0, u1) => {
        pos.push(...p(r0, y0, -0.28), ...p(r1, y1, -0.28), ...p(r1, y1, 0.28),
                 ...p(r0, y0, -0.28), ...p(r1, y1, 0.28), ...p(r0, y0, 0.28));
        uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
      };
      quad(0, 0, 0.7, 0.8, 0, 0.55);
      quad(0.7, 0.8, 1.4, 0.45, 0.55, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  },

  fernSkin() {
    return Textures.make(256, (c, n) => {
      c.strokeStyle = '#d8ffd0'; c.lineCap = 'round';
      const line = (x0, y0, x1, y1, w) => {
        c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      };
      line(0, n / 2, n, n / 2, 6);
      for (let x = 10; x < n - 20; x += 17) {
        const len = 100 * (1 - x / n) + 20;
        line(x, n / 2, x + 30, n / 2 - len, 9);
        line(x, n / 2, x + 30, n / 2 + len, 9);
      }
    });
  }
};