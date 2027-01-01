// Downloaded models: Quaternius (quaternius.com), CC0 licence
const Assets = {
  load() {
    if (!THREE.GLTFLoader) return;
    const loader = new THREE.GLTFLoader();
    const get = (name, done) => loader.load('assets/' + name + '.glb', done, undefined,
      () => console.warn(name + ' model not loaded, keeping the simple one'));
    get('bull', g => this.useBull(g));
    [1, 2, 3].forEach(n => get('tree' + n, g => Flora.useTree(n - 1, g, Weapons.world)));
    get('fern', g => Flora.useFern(g));
    get('beast', g => Story.useModel(g));
    get('fabricator', g => Stations.useFabricator(g));
    get('cryopod', g => Stations.usePod(g));
    get('grenade', g => Bombs.model = g.scene);
    get('soldier', g => get('soldier_anims', a => Squad.useModel(g, a.animations, a.scene)));
    get('robot', g => this.useRobot(g));
    get('ship', g => this.useShip(g));
    ['rifle', 'pistol', 'smg'].forEach((n, i) => get(n, g => Weapons.setModel(i, g.scene)));
  },

  walkers: [],

  // Keep the colours right and turn on shadows
  prepare(model) {
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false;
      if (o.material.map) o.material.map.encoding = THREE.LinearEncoding;
      o.material.metalness = Math.min(o.material.metalness, 0.3);
    });
  },

  useRobot(gltf) {
    this.prepare(gltf.scene);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const scale = 1.4 / (box.max.y - box.min.y);
    const clip = n => gltf.animations.find(a => a.name.endsWith(n));
    for (const g of Robots.list) {
      const model = THREE.SkeletonUtils.clone(gltf.scene);
      model.scale.multiplyScalar(scale);
      model.rotation.y = Math.PI;
      g.clear();
      g.add(model);
      const mixer = new THREE.AnimationMixer(model);
      const idle = mixer.clipAction(clip('Idle')), walk = mixer.clipAction(clip('Walk'));
      this.walkers.push({ g, mixer, idle, walk, current: idle.play(), last: g.position.clone() });
    }
  },

  update(dt) {
    for (const w of this.walkers) {
      const next = w.last.distanceTo(w.g.position) > dt * 0.4 ? w.walk : w.idle;
      w.last.copy(w.g.position);
      if (next !== w.current) {
        next.reset().play().crossFadeFrom(w.current, 0.2);
        w.current = next;
      }
      w.mixer.update(dt);
    }
  },

  useShip(gltf) {
    this.prepare(gltf.scene);
    gltf.scene.rotation.y = Math.PI / 2;            // nose towards +x
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const scale = 20 / Math.max(size.x, size.z);
    const make = lift => {
      const g = new THREE.Group(), m = gltf.scene.clone();
      m.position.set(-c.x, -box.min.y, -c.z);
      g.add(m);
      g.scale.setScalar(scale);
      g.position.y = lift;
      return g;
    };
    Level.shipGroup.clear();
    Level.shipGroup.add(make(0));
    Stations.dock();
    Space.ship.remove(Space.ship.children[0]);
    Space.ship.add(make(-size.y * scale / 2));
  },

  useBull(gltf) {
    const colours = { Main: 0x7a3d52, Main_Light: 0xa8636a, Muzzle: 0x4a2a33,
      Horns: 0xe8d9b5, Hooves: 0x2b1c18, Eye_White: 0xffd24a, Eye_Black: 0x050505 };
    const clip = n => gltf.animations.find(a => a.name.endsWith('|' + n));
    for (const b of Animals.bulls) {
      const model = THREE.SkeletonUtils.clone(gltf.scene);
      model.traverse(o => {
        if (!o.isMesh) return;
        o.material = new THREE.MeshStandardMaterial({ roughness: 0.75, skinning: true,
          color: colours[o.material.name] || 0x7a3d52 });
        o.castShadow = true;
        o.frustumCulled = false;
      });
      model.scale.setScalar(0.48);
      model.rotation.y = Math.PI;          // the game's animals face -z
      b.g.clear();
      b.g.add(model);
      b.mixer = new THREE.AnimationMixer(model);
      b.walk = b.mixer.clipAction(clip('Walk'));
      b.eat = b.mixer.clipAction(clip('Eating'));
      b.current = b.eat.play();
    }
  }
};