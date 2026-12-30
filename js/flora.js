// Downloaded trees and ferns (Quaternius, CC0). Real models close to you,
// simple ones far away, so the frame rate survives.
const Flora = {
  trees: [],     // one entry per tree: position, size and its simple parts
  models: [],    // instanced meshes for the three real trees
  NEAR: 80,
  last: null,

  // Turn a model into parts that are 1 unit tall and stand on y = 0
  parts(gltf) {
    gltf.scene.updateMatrixWorld(true);
    const list = [], box = new THREE.Box3();
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      geo.computeBoundingBox();
      box.union(geo.boundingBox);
      const leaf = /green/i.test(o.material.name);
      list.push({ geo, mat: new THREE.MeshLambertMaterial({ color: leaf ? 0x41702f : 0x5a4330 }) });
    });
    const c = box.getCenter(new THREE.Vector3()), k = 1 / (box.max.y - box.min.y);
    list.forEach(p => { p.geo.translate(-c.x, -box.min.y, -c.z); p.geo.scale(k, k, k); });
    return list;
  },

  useTree(i, gltf, scene) {
    this.models[i] = this.parts(gltf).map(p => {
      const m = new THREE.InstancedMesh(p.geo, p.mat, 500);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = true;
      scene.add(m);
      return m;
    });
    this.last = null;   // rebuild
  },

  useFern(gltf) {
    const p = this.parts(gltf)[0];
    p.geo.scale(1.3, 1.3, 1.3);
    p.mat.color.set(0xffffff);    // each fern keeps its own shade
    for (const key in Level.cells) {
      const m = Level.cells[key];
      if (m.userData.fern) { m.geometry = p.geo; m.material = p.mat; }
    }
  },

  update(camera) {
    const at = camera.position;
    if (this.models.filter(Boolean).length < 3) return;
    if (this.last && this.last.distanceTo(at) < 8) return;
    this.last = at.clone();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0), d = new THREE.Object3D();
    this.models.forEach(set => set.forEach(m => m.count = 0));
    for (const t of this.trees) {
      const near = Math.hypot(t.x - at.x, t.z - at.z) < this.NEAR && this.models[t.kind][0].count < 500;
      if (near !== !!t.near) {      // hide or restore the simple version
        t.parts.forEach(p => {
          p.mesh.setMatrixAt(p.i, near ? zero : p.m);
          p.mesh.instanceMatrix.needsUpdate = true;
        });
        t.near = near;
      }
      if (!near) continue;
      d.position.set(t.x, t.y, t.z);
      d.rotation.y = t.x;           // varied but repeatable
      d.scale.setScalar(t.h);
      d.updateMatrix();
      this.models[t.kind].forEach(m => m.setMatrixAt(m.count++, d.matrix));
    }
    this.models.forEach(set => set.forEach(m => m.instanceMatrix.needsUpdate = true));
  }
};