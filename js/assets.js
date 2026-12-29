// Downloaded models: Quaternius (quaternius.com), CC0 licence
const Assets = {
  load() {
    if (!THREE.GLTFLoader) return;
    const loader = new THREE.GLTFLoader();
    const get = (name, done) => loader.load('assets/' + name + '.glb', done, undefined,
      () => console.warn(name + ' model not loaded, keeping the simple one'));
    get('bull', g => this.useBull(g));
    get('soldier', g => get('soldier_anims', a => Squad.useModel(g, a.animations)));
    ['rifle', 'pistol', 'smg'].forEach((n, i) => get(n, g => Weapons.setModel(i, g.scene)));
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