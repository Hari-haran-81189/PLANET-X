// The two soldiers: animated models that follow the commando
const Squad = {
  slots: [[-2.5, -3], [2.5, -3]],   // [sideways, behind]. Negative = ahead of you
  list: [],

  init() {
    this.list = Cutscene.crew.slice(0, 2).map(g => ({ g, start: g.position.clone() }));
    World.colliders.splice(-2, 2);   // they move, so no fixed walls
  },

  home() {
    this.list.forEach(s => { s.g.position.copy(s.start); s.g.rotation.y = 0; });
  },

  // Put a downloaded model inside one of the figure groups
  dress(group, gltf, anims, uniform) {
    const colours = { Swat: uniform, Swat_Black: 0x1c1f22, Skin: 0xb98263, Visor: 0x17384a };
    const model = THREE.SkeletonUtils.clone(gltf.scene);
    model.traverse(o => {
      if (!o.isMesh) return;
      o.material = new THREE.MeshStandardMaterial({ skinning: true, roughness: 0.7,
        color: colours[o.material.name] || 0x444444 });
      o.castShadow = true;
      o.frustumCulled = false;
    });
    model.rotation.y = Math.PI;   // face -z like the rest of the game
    model.position.y = -0.12;     // feet on the ground
    group.clear();
    group.add(model);
    const mixer = new THREE.AnimationMixer(model), actions = {};
    for (const name of ['Idle_Neutral', 'Walk', 'Run'])
      actions[name] = mixer.clipAction(anims.find(a => a.name.endsWith('|' + name)));
    actions.Idle_Neutral.play();
    return { mixer, actions, current: actions.Idle_Neutral };
  },

  useModel(gltf, anims) {
    this.dress(Cutscene.commando, gltf, anims, 0x7a5c38).mixer.update(0.5);
    this.list.forEach(s => Object.assign(s, this.dress(s.g, gltf, anims, 0x51683f)));
  },

  update(dt, follow) {
    const sin = Math.sin(Robots.heading), cos = Math.cos(Robots.heading);
    this.list.forEach((s, i) => {
      const p = s.g.position;
      let speed = 0;
      if (follow) {
        const [side, back] = this.slots[i];
        const tx = Player.pos.x + side * cos + back * sin;
        const tz = Player.pos.z - side * sin + back * cos;
        if (Math.hypot(Player.pos.x - p.x, Player.pos.z - p.z) > 30) p.set(tx, 0, tz);
        const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
        if (d > 0.6) {
          speed = Math.min(10.5, d * 2);
          const step = Math.min(d, speed * dt);
          p.x += dx / d * step;
          p.z += dz / d * step;
          s.g.rotation.y = Math.atan2(-dx, -dz);
        }
        for (const c of World.colliders) {   // slide around obstacles
          const cx = p.x - c.x, cz = p.z - c.z, min = c.r + 0.4;
          if (Math.abs(cx) > min || Math.abs(cz) > min) continue;
          const cd = Math.hypot(cx, cz);
          if (cd > 0 && cd < min) { p.x = c.x + cx / cd * min; p.z = c.z + cz / cd * min; }
        }
        p.y = World.height(p.x, p.z);
      }
      if (!s.mixer) return;
      const next = s.actions[speed > 5 ? 'Run' : speed > 0.5 ? 'Walk' : 'Idle_Neutral'];
      if (next !== s.current) {
        next.reset().play().crossFadeFrom(s.current, 0.25);
        s.current = next;
      }
      s.mixer.update(dt);
    });
  }
};