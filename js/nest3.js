// Step 11c: the last nest and the parent creature
const Nest3 = {
  start() {
    Object.assign(Nest2, { t: 0, did: {}, shot: 0 });
    [this.x, this.z] = Nests.site();
    this.parent = null;
  },

  // The beast, much bigger, with spikes along its back
  makeParent(x, z) {
    const P = Nest2.creature(2.4, x, z), g = P.g;
    P.mixer && P.mixer.update(0.1);
    g.updateMatrixWorld(true);
    const top = new Array(9).fill(0), bones = [], v = new THREE.Vector3();
    g.traverse(o => {
      if (o.isBone) bones.push(o);
      if (!o.isSkinnedMesh) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {       // highest point of the back, slice by slice
        v.fromBufferAttribute(pos, i);
        o.boneTransform(i, v);
        g.worldToLocal(v.applyMatrix4(o.matrixWorld));
        const s = Math.floor((v.z + 3) / 1.2);
        if (s >= 0 && s < 9 && Math.abs(v.x) < 0.8) top[s] = Math.max(top[s], v.y);
      }
    });
    const horn = Models.mat(0xd8c8a0);
    top.forEach((y, s) => {
      if (!y) return;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1 - s * 0.07, 6), horn);
      spike.position.set(0, y + 0.35, s * 1.2 - 2.4);
      spike.rotation.x = 0.5;
      g.add(spike);
      g.updateMatrixWorld(true);
      const at = spike.getWorldPosition(new THREE.Vector3()), d = b => b.getWorldPosition(v).distanceTo(at);
      if (bones.length) bones.reduce((a, b) => d(a) < d(b) ? a : b).attach(spike);   // moves with the body
    });
    return P;
  },

  film(dt, camera) {
    const N = Nest2, t = N.t += dt, x = this.x, z = this.z, y = World.height(x, z);
    const me = Squad.commando || { g: Cutscene.commando };
    const lids = document.getElementById('lids');
    const cam = (px, py, pz, lx, ly, lz) => { camera.position.set(px, y + py, pz); camera.lookAt(lx, y + ly, lz); };

    if (t < 9) {                      // behind his head, looking at the nest
      N.place(me, x, z + 8, x, z);
      Squad.play(me, 'Idle_Gun_Pointing');
      cam(x + 0.55, 2.15, z + 9.8 - t * 0.04, x, 1.2, z);
      N.say('Commando', t < 1.5 ? '' : 'This is for my soldiers and for mankind. Feel the fire...');
      N.once('bomb', 2, () => {
        const b = this.bomb = Bombs.shape('normal');
        b.scale.setScalar(3);
        b.position.set(x + 0.45, y + 1.15, z + 7.6);
        Nests.scene.add(b);
        N.extras.push({ g: b });
      });
    } else if (t < 14) {              // the roar, then he turns
      N.once('roar', 9, () => {
        Sound.ctx && (Sound.roar(1), Sound.roar(0.8));
        this.parent = this.makeParent(x + 6, z + 44);
      });
      const p = this.parent.g.position;
      if (p.z > z + 17) p.z -= 8 * dt;
      p.y = World.height(p.x, p.z);
      this.parent.g.rotation.y = Math.atan2(p.x - x, p.z - (z + 8));
      N.place(me, x, z + 8, t > 10.5 ? p.x : x, t > 10.5 ? p.z : z);
      const shake = t < 11 ? Math.sin(t * 55) * 0.1 : 0;
      cam(x - 2.5 + shake, 1.4 + shake, z + 3.5, x + 2, 4 + (t - 9) * 0.3, z + 18);
      N.say('', t < 11 ? 'ROOOAAAR!' : '');
    } else if (t < 16) {              // it strikes
      const P = this.parent, p = P.g.position;
      N.once('lunge', 14, () => {
        if (!P.mixer) return;
        P.actions.Run.stop();
        P.actions.Attack.play();
      });
      if (p.z > z + 13) p.z -= 12 * dt;
      cam(x - 11, 3, z + 10, x + 1, 3.5, z + 11);
      N.once('bite', 15.2, () => {    // two pieces, shown without gore
        me.g.visible = false;
        if (this.bomb) this.bomb.visible = false;
        this.halves = [0, 1].map(top => {
          const h = Models.soldier(0x6a5136), legs = o => o.position.y === 0.95 && o.position.x !== 0;
          h.children.filter(c => top ? legs(c) : !legs(c)).forEach(c => h.remove(c));
          h.position.set(x, y, z + 8);
          Nests.scene.add(h);
          N.extras.push({ g: h });
          return h;
        });
        Sound.ctx && Sound.noise(0.5, 900, 0.9);
      });
      (this.halves || []).forEach((h, i) => {
        const k = t - 15.2;
        h.position.set(x + (i ? 2.5 : -0.5) * k, y + (i ? Math.sin(k * 3) * 2 : 0), z + 8);
        h.rotation.z = (i ? -3 : 1.6) * k;
      });
    } else if (t < 22) {              // the majestic roar
      const P = this.parent, p = P.g.position;
      N.once('end', 16.3, () => {
        Sound.ctx && (Sound.roar(1), Sound.tone(90, 40, 4, 0.7, 'sawtooth'));
        if (P.mixer) { P.actions.Attack.stop(); P.actions.Idle.reset().play(); }
      });
      const shake = Math.sin(t * 50) * 0.06;
      cam(p.x - 8 + shake, 1.2 + shake, p.z - 15 + (t - 16) * 0.5, p.x, 7, p.z);
      N.say('', '');
      document.getElementById('sub').hidden = true;
    } else if (t > 24) return Nests.end();

    lids.style.setProperty('--shut', Math.max(0, Math.min(1, (t - 20.5) / 1.5)) * 50 + 'vh');
    Squad.animate(me, dt);
    if (this.parent) {
      if (!this.parent.actions.Idle && this.parent.mixer)
        this.parent.actions.Idle = this.parent.mixer.clipAction(Story.actions.Idle.getClip());
      this.parent.mixer && this.parent.mixer.update(dt);
    }
  }
};