// Step 4b: grazing bull-like herd and pterodactyl-like birds (atmosphere only)
const Animals = {
  bulls: [], birds: [], items: [],   // items = what can be scanned

  create(scene) {
    const hide = Models.mat(0x7a4f5e), horn = Models.mat(0xe8dcc0),
          wingMat = new THREE.MeshLambertMaterial({ color: 0x5a3f6b, side: THREE.DoubleSide });

    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group(), legs = [];
      Models.ball(g, hide, 0.7, 0, 1.15, 0).scale.set(0.85, 0.85, 1.5);      // body
      Models.ball(g, hide, 0.45, 0, 1.5, -0.55);                             // hump
      for (const x of [-0.35, 0.35]) for (const z of [-0.6, 0.6]) {
        const hip = Models.group(g, x, 0.9, z);
        Models.limb(hip, hide, 0.17, 0.09, 0.82);
        legs.push(hip);
      }
      const neck = Models.group(g, 0, 1.3, -0.95);                           // head faces -z
      Models.box(neck, hide, 0.42, 0.45, 0.65, 0, 0, -0.25);
      for (const s of [-1, 1]) {
        const h = Models.add(neck, new THREE.ConeGeometry(0.08, 0.6, 8), horn, s * 0.36, 0.27, -0.3);
        h.rotation.z = -s * 1;
      }
      scene.add(g);
      const x = Math.random() * 30 - 15, z = Math.random() * 30 - 315;
      g.position.set(x, World.height(x, z), z);
      const solid = { x, z, r: 0.9, top: Infinity };
      World.colliders.push(solid);
      const item = { id: 'bull' + i, x, z, y: g.position.y + 1.1, r: 1 };
      this.items.push(item);
      this.bulls.push({ g, legs, neck, solid, item, wait: Math.random() * 6, tx: x, tz: z });
    }

    const skin = Models.mat(0x8a4f78), beak = Models.mat(0xe0b878),
          eye = new THREE.MeshBasicMaterial({ color: 0xffd24a });
    const sheet = pts => {                 // flat wing membrane from triangles
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      geo.computeVertexNormals();
      return geo;
    };
    const inner = sheet([0,0,-0.3, 0.9,0,-0.45, 0.9,0,0.25,  0,0,-0.3, 0.9,0,0.25, 0,0,0.5]);
    const outer = sheet([0,0,-0.45, 1.3,0,0, 0,0,0.25,  0,0,0.25, 1.3,0,0, 0.55,0,0.18]);
    const cone = (g, mat, r, len, y, z, angle) =>
      Models.add(g, new THREE.ConeGeometry(r, len, 8), mat, 0, y, z).rotation.x = angle;
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group(), wings = [], tips = [];
      Models.ball(g, skin, 0.22, 0, 0, 0).scale.set(1, 0.9, 2);          // body
      Models.ball(g, skin, 0.14, 0, 0.14, -0.55);                        // head
      cone(g, beak, 0.08, 0.7, 0.1, -0.95, -Math.PI / 2);
      cone(g, skin, 0.07, 0.6, 0.27, -0.28, 1.25);                       // crest
      cone(g, skin, 0.07, 0.8, 0, 0.75, Math.PI / 2);                    // tail
      for (const s of [-1, 1]) Models.ball(g, eye, 0.03, s * 0.12, 0.19, -0.6);
      for (const s of [1, -1]) {
        const root = Models.group(g, s * 0.14, 0.05, 0);
        root.scale.x = s;
        Models.add(root, inner, wingMat);
        Models.box(root, skin, 0.9, 0.05, 0.07, 0.45, 0, -0.37);         // wing bone
        const tip = Models.group(root, 0.9, 0, 0);
        Models.add(tip, outer, wingMat);
        wings.push(root);
        tips.push(tip);
      }
      g.scale.setScalar(1.3);
      scene.add(g);
      const item = { id: 'bird' + i, x: 0, y: 0, z: 0, r: 0.9, range: 35, flying: true };
      this.items.push(item);
      this.birds.push({ g, wings, tips, item, cx: Math.random() * 120 - 60, cz: Math.random() * 160 - 360,
        rad: 10 + Math.random() * 25, h: 14 + Math.random() * 10, a: Math.random() * 6 });
    }
  },

  update(dt, time) {
    for (const b of this.bulls) {
      if (b.mixer) {                      // downloaded model: play its animations
        const next = b.wait > 0 ? b.eat : b.walk;
        if (next !== b.current) {
          next.reset().play().crossFadeFrom(b.current, 0.4);
          b.current = next;
        }
        b.mixer.update(dt);
      }
      if (this.stampede) {                // panic: everyone runs one way
        const q = b.g.position, s = this.stampede;
        q.x += s.x * 9 * dt;
        q.z += s.z * 9 * dt;
        q.y = World.height(q.x, q.z);
        b.g.rotation.y = Math.atan2(-s.x, -s.z);
        b.wait = 0;
        b.solid.x = b.item.x = q.x;
        b.solid.z = b.item.z = q.z;
        b.item.y = q.y + 1.1;
        continue;
      }
      const p = b.g.position, dx = b.tx - p.x, dz = b.tz - p.z, d = Math.hypot(dx, dz);
      let walking = false;
      if (b.wait > 0) b.wait -= dt;                       // grazing
      else if (d < 0.5) {                                 // arrived: graze, pick a new spot
        b.wait = 3 + Math.random() * 6;
        b.tx = Math.random() * 40 - 20;
        b.tz = Math.random() * 40 - 320;
      } else {
        walking = true;
        p.x += dx / d * 1.2 * dt;
        p.z += dz / d * 1.2 * dt;
        p.y = World.height(p.x, p.z);
        b.g.rotation.y = Math.atan2(-dx, -dz);
      }
      b.neck.rotation.x = walking ? 0 : -0.7;             // head down to eat
      b.legs.forEach((l, i) => l.rotation.x = walking ? Math.sin(time * 4 + (i % 3 ? Math.PI : 0)) * 0.35 : 0);
      b.solid.x = b.item.x = p.x;
      b.solid.z = b.item.z = p.z;
      b.item.y = p.y + 1.1;
    }
    for (const b of this.birds) {
      b.a += dt * 9 / b.rad;
      const x = b.cx + Math.cos(b.a) * b.rad, z = b.cz + Math.sin(b.a) * b.rad;
      b.g.position.set(x, World.height(b.cx, b.cz) + b.h, z);
      b.g.rotation.y = Math.PI - b.a;                     // face the way it flies
      const flap = Math.sin(time * 5 + b.a * 3);
      b.wings.forEach((w, i) => w.rotation.z = (i ? -1 : 1) * flap * 0.45);
      b.tips.forEach(t => t.rotation.z = Math.sin(time * 5 + b.a * 3 - 1) * 0.5);
      Object.assign(b.item, { x, y: b.g.position.y, z });
    }
    for (const t of this.items)
      if (t.marker) t.marker.position.set(t.x, t.y + t.r + 0.5, t.z);
  }
};