// The two soldiers: animated models that follow the commando
const Squad = {
  slots: [[-2.5, -3], [2.5, -3]],   // [sideways, behind]. Negative = ahead of you
  list: [],

  init() {
    this.list = Cutscene.crew.slice(0, 2).map(g => ({ g, start: g.position.clone() }));
    World.colliders.splice(-2, 2);   // they move, so no fixed walls
    this.hand = new THREE.Vector3();
    this.list.forEach((s, i) => {
      s.cool = i * 0.3;
      s.tracer = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: 0xffd070 }));
      s.tracer.frustumCulled = false;
      s.tracer.visible = false;
      Cutscene.commando.parent.add(s.tracer);
    });
  },

  home() {
    this.list.forEach(s => {
      s.down = s.dead = false;
      s.g.visible = true;
      s.g.position.copy(s.start);
      s.g.rotation.set(0, 0, 0);
    });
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
    group.clear();
    group.add(model);
    const mixer = new THREE.AnimationMixer(model), actions = {};
    for (const name of ['Idle_Neutral', 'Idle_Gun_Pointing', 'Idle_Gun_Shoot', 'Walk', 'Run', 'Wave', 'Interact'])
      actions[name] = mixer.clipAction(anims.find(a => a.name.endsWith('|' + name)));
    actions.Idle_Neutral.play();
    return { mixer, actions, current: actions.Idle_Neutral };
  },

  // The walk animations expect bones to be attached a little differently
  // (that caused the foot bug), so re-attach them to match
  retarget(model, rig) {
    model.updateMatrixWorld(true);
    rig.traverse(src => {
      const name = src.parent && src.parent.name, bone = name && model.getObjectByName(src.name);
      if (!bone) return;
      let parent = model.getObjectByName(name);
      if (!parent) {
        parent = new THREE.Object3D();
        parent.name = name;
        parent.position.copy(src.parent.position);
        parent.quaternion.copy(src.parent.quaternion);
        parent.scale.copy(src.parent.scale);
        const up = model.getObjectByName(src.parent.parent.name);
        up.add(parent);
        up.updateMatrixWorld(true);
      }
      if (bone.parent !== parent) parent.attach(bone);
    });
  },

  useModel(gltf, anims, rig) {
    this.retarget(gltf.scene, rig);
    this.commando = this.dress(Cutscene.commando, gltf, anims, 0x7a5c38);
    this.commando.mixer.update(0.5);
    this.commando.g = Cutscene.commando;
    this.list.forEach(s => Object.assign(s, this.dress(s.g, gltf, anims, 0x51683f)));
  },

  inJaws(s, creature, k) {
    creature.updateMatrixWorld(true);
    let head = null;
    creature.traverse(o => { if (!head && o.isBone && /^head$/i.test(o.name)) head = o; });
    const p = head ? head.getWorldPosition(new THREE.Vector3())
      : creature.position.clone().add(new THREE.Vector3(0, 2 * k, 0));
    const yaw = creature.rotation.y, out = head ? 1.1 * k : 2 * k;
    // Lying crosswise: the middle of his body sits in the mouth
    s.g.position.set(p.x - Math.sin(yaw) * out - Math.cos(yaw) * 0.95, p.y - 0.35 * k,
      p.z - Math.cos(yaw) * out + Math.sin(yaw) * 0.95);
    s.g.quaternion.setFromEuler(new THREE.Euler(0, yaw, -Math.PI / 2, 'YXZ'));
  },

  // Play one animation cleanly (nothing left blending underneath)
  play(rig, name) {
    if (!rig.mixer || rig.current === rig.actions[name]) return;
    rig.mixer.stopAllAction();
    rig.current = rig.actions[name].reset().play();
  },

  // Advance a figure's animation and keep its rifle in its right hand
  animate(s, dt) {
    if (!s.mixer) return;
    s.mixer.update(dt);
    if (!s.gun && Weapons.rifleReady) {
      s.gun = Weapons.models[0].clone();
      s.gun.scale.setScalar(1.25);
      s.g.add(s.gun);
    }
    const hand = s.g.getObjectByName('HandR');
    if (!s.gun || !hand) return;
    s.gun.visible = true;
    s.g.updateMatrixWorld(true);
    s.g.worldToLocal(hand.getWorldPosition(this.hand));
    s.gun.position.set(this.hand.x, this.hand.y - 0.02, this.hand.z - 0.18);
  },

  update(dt, follow) {
    const sin = Math.sin(Robots.heading), cos = Math.cos(Robots.heading);
    this.list.forEach((s, i) => {
      const p = s.g.position;
      if (s.gun) s.gun.visible = !s.down;
      if (s.dead) { s.g.visible = false; s.tracer.visible = false; return; }
      if (s.scripted) return;                // a cutscene is moving him
      if (s.down) { s.tracer.visible = false; return; }   // wounded: Story moves him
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
      const b = Story.beast.position;
      const fighting = follow && (Story.stage === 'fight' || Story.stage === 'chase') && p.distanceTo(b) < 45;
      s.tracer.visible = fighting && s.cool > 0.45;
      if (fighting) {
        if (speed < 0.5) s.g.rotation.y = Math.atan2(p.x - b.x, p.z - b.z);
        s.cool -= dt;
        if (s.cool <= 0) {
          s.cool = 0.55;
          const miss = Math.random() < 0.35 ? 2.5 : 0;
          s.tracer.geometry.setFromPoints([p.clone().setY(p.y + 1.4), b.clone().setY(b.y + 2.2 + miss)]);
          if (!miss) Story.damage(7);
        }
      }
      if (!s.mixer) return;
      const next = s.actions[speed > 5 ? 'Run' : speed > 0.5 ? 'Walk' : fighting ? 'Idle_Gun_Pointing' : 'Idle_Neutral'];
      if (next !== s.current) {
        next.reset().play().crossFadeFrom(s.current, 0.25);
        s.current = next;
      }
      s.mixer.update(dt);
      // Copy the loaded rifle once, then keep it in the right hand
      if (!s.gun && Weapons.models[0].children[0] && Weapons.rifleReady) {
        s.gun = Weapons.models[0].clone();
        s.gun.visible = true;
        s.gun.scale.setScalar(1.25);
        s.g.add(s.gun);
      }
      const wrist = s.g.getObjectByName('HandR');
      if (s.gun && wrist) {
        s.g.updateMatrixWorld(true);
        s.g.worldToLocal(wrist.getWorldPosition(this.hand));
        s.gun.position.set(this.hand.x, this.hand.y - 0.02, this.hand.z - 0.18);
      }
    });
  }
};