// Jointed soldiers and four-legged survey robots. All of them face -z.
const Models = {
  idle: [],   // parts that move a little so nobody looks frozen

  mat(color, metal = 0.1, rough = 0.8) {
    return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
  },
  add(parent, geo, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  },
  box(p, mat, w, h, d, x, y, z) { return this.add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z); },
  ball(p, mat, r, x, y, z) { return this.add(p, new THREE.SphereGeometry(r, 14, 10), mat, x, y, z); },
  group(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  },
  // Rounded limb hanging downwards from its joint
  limb(parent, mat, top, bottom, len) {
    this.ball(parent, mat, top, 0, 0, 0);
    this.add(parent, new THREE.CylinderGeometry(top, bottom, len, 12), mat, 0, -len / 2, 0);
    this.ball(parent, mat, bottom, 0, -len, 0);
  },

  soldier(uniform) {
    const g = new THREE.Group();
    const cloth = this.mat(uniform), armour = this.mat(0x353c38, 0.35, 0.55),
          boot = this.mat(0x1d1c1b), skin = this.mat(0xb98263, 0, 0.7),
          visor = this.mat(0x102a38, 0.8, 0.15);
    for (const s of [-1, 1]) {
      const hip = this.group(g, s * 0.13, 0.95, 0);
      this.limb(hip, cloth, 0.11, 0.085, 0.42);                    // thigh
      const knee = this.group(hip, 0, -0.42, 0);
      this.limb(knee, cloth, 0.085, 0.065, 0.42);                  // shin
      this.box(knee, armour, 0.13, 0.14, 0.07, 0, -0.02, -0.08);   // knee pad
      this.box(knee, boot, 0.17, 0.14, 0.3, 0, -0.46, -0.05);

      const shoulder = this.group(g, s * 0.29, 1.48, 0);
      shoulder.rotation.z = s * 0.1;
      this.limb(shoulder, cloth, 0.085, 0.065, 0.3);
      this.ball(shoulder, armour, 0.115, s * 0.02, 0.02, 0);
      const elbow = this.group(shoulder, 0, -0.3, 0);
      elbow.rotation.x = 0.25;                                     // slight bend
      this.limb(elbow, cloth, 0.065, 0.05, 0.28);
      this.ball(elbow, boot, 0.06, 0, -0.35, 0);                   // glove
    }
    const torso = this.group(g, 0, 0.95, 0);
    this.add(torso, new THREE.CylinderGeometry(0.25, 0.17, 0.58, 12), cloth, 0, 0.3, 0).scale.z = 0.65;
    this.box(torso, armour, 0.38, 0.34, 0.37, 0, 0.36, 0);         // vest
    for (const x of [-0.11, 0, 0.11]) this.box(torso, cloth, 0.09, 0.13, 0.06, x, 0.17, -0.19);
    this.box(torso, boot, 0.37, 0.07, 0.26, 0, 0.02, 0);           // belt
    this.box(torso, armour, 0.34, 0.42, 0.17, 0, 0.36, 0.26);      // backpack

    const head = this.group(g, 0, 1.69, 0);
    this.add(head, new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skin, 0, -0.1, 0);
    this.ball(head, skin, 0.12, 0, 0, 0).scale.y = 1.15;
    this.add(head, new THREE.SphereGeometry(0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      armour, 0, 0.03, 0.01);                                      // helmet
    this.box(head, visor, 0.2, 0.06, 0.04, 0, 0.02, -0.125);

    this.idle.push({ head, torso, seed: Math.random() * 6 });
    return g;
  },

  robot() {
    const g = new THREE.Group();
    const shell = this.mat(0xaeb6bd, 0.55, 0.35), frame = this.mat(0x2a2f36, 0.6, 0.45),
          lens = new THREE.MeshBasicMaterial({ color: 0x55e6ff });
    this.box(g, shell, 0.5, 0.28, 0.9, 0, 0.72, 0);
    this.box(g, frame, 0.54, 0.1, 0.7, 0, 0.6, 0);
    this.box(g, shell, 0.34, 0.1, 0.5, 0, 0.91, 0.1);
    for (const x of [-0.29, 0.29]) for (const z of [-0.33, 0.33]) {
      const hip = this.group(g, x, 0.66, z);
      (g.userData.legs = g.userData.legs || []).push(hip);
      hip.rotation.x = -0.45;
      this.limb(hip, frame, 0.07, 0.045, 0.34);
      const knee = this.group(hip, 0, -0.34, 0);
      knee.rotation.x = 0.9;
      this.limb(knee, shell, 0.05, 0.035, 0.36);
    }
    const head = this.group(g, 0, 0.98, -0.42);                    // sensor head
    this.box(head, frame, 0.28, 0.18, 0.2, 0, 0, 0);
    this.ball(head, lens, 0.06, 0, 0, -0.11);
    this.add(head, new THREE.CylinderGeometry(0.008, 0.008, 0.35), frame, 0.1, 0.22, 0.05);
    this.idle.push({ head, seed: Math.random() * 6 });
    return g;
  },

  animate(time) {
    for (const m of this.idle) {
      m.head.rotation.y = Math.sin(time * 0.6 + m.seed) * 0.35;
      if (m.torso) m.torso.scale.y = 1 + Math.sin(time * 1.8 + m.seed) * 0.012;
    }
  }
};