// Setup, menus and game loop
const $ = id => document.getElementById(id);

const renderer = new THREE.WebGLRenderer({
  antialias: Settings.name !== 'low',   // changes after a page reload
  powerPreference: 'high-performance'
});
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1200);

World.create(scene);
Level.create(scene);
Cutscene.create(scene);
Space.create();
Animals.create(scene);
Robots.init();
Squad.init();
Scan.init(scene);
Weapons.init(scene);
Story.init(scene);
Trap.init(scene);
Bombs.init(scene);
Stations.init(scene);
Drone.init(scene);
Nests.init(scene);
Assets.load();
Player.init();
Player.reset();

let state = 'menu';   // 'menu', 'playing', 'cutscene' or 'paused'

// Saved position, kept in the browser
function saveGame() {
  try {
    localStorage.setItem('planetx-save',
      JSON.stringify({ x: Player.pos.x, z: Player.pos.z, yaw: Player.yaw, intro: !Cutscene.active, scans: Scan.done, weapons: Weapons.data(), story: Story.stage, forge: Forge.data(), trap: Trap.stage, drone: Drone.data(), nests: Nests.done }));
  } catch (e) {}
}
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem('planetx-save'));
    return s && isFinite(s.x) && isFinite(s.z) ? s : null;
  } catch (e) { return null; }
}

function applyQuality() {
  const q = Settings.current;
  renderer.setPixelRatio(q.pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  World.applyQuality();
  // Materials must rebuild when shadows are switched
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  document.querySelectorAll('[data-quality]').forEach(b =>
    b.classList.toggle('active', b.dataset.quality === Settings.name));
}

function setState(next) {
  if (state === 'playing') saveGame();
  state = next;
  if (next !== 'cutscene' && next !== 'paused') Space.look(75, 0, camera);
  if (next === 'paused') document.getElementById('flash').style.opacity = 0;
  $('continueBtn').disabled = !loadSave();
  $('menu').hidden = next !== 'menu';
  $('pause').hidden = next !== 'paused';
  $('lockMsg').textContent = '';
  Player.keys = {};
  $('sub').hidden = next !== 'cutscene';
  if (next === 'cutscene') $('subkeys').hidden = false;
  $('hint').hidden = true;
  $('objective').hidden = $('aim').hidden = next !== 'playing';
  $('hud').hidden = next !== 'playing';
  Weapons.held = false;
  $('scanbar').hidden = true;
}

function lockMouse() {
  const failed = () => {
    setState('paused');
    $('lockMsg').textContent = 'Wait a second, then click Resume again.';
  };
  const result = renderer.domElement.requestPointerLock();
  if (result && result.catch) result.catch(failed);
}

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) setState(Cutscene.active ? 'cutscene' : 'playing');
  else if (state === 'playing' || state === 'cutscene') setState('paused');
});

$('startBtn').onclick = () => { Player.reset(); Scan.load([]); Weapons.load(); Forge.load(); Trap.load(); Bombs.clear(); Drone.load(); Nests.load(); Story.load(); Cutscene.start(); saveGame(); lockMouse(); };
$('continueBtn').onclick = () => {
  const save = loadSave();
  if (!save) return;
  Player.reset();
  Cutscene.active = false;
  Level.shipGroup.position.y = World.height(0, 160);
  Cutscene.commando.visible = false;
  Cutscene.crew.forEach(c => c.visible = true);
  Scan.load(save.scans);
  Weapons.load(save.weapons);
  Forge.load(save.forge);
  Trap.load(save.trap);
  Drone.load(save.drone);
  Nests.load(save.nests);
  Bombs.clear();
  Story.load(save.story);
  if (save.intro === false) Cutscene.start();   // quit during the intro
  Player.pos.set(save.x, World.height(save.x, save.z), save.z);
  Player.yaw = save.yaw;
  lockMouse();
};
$('resumeBtn').onclick = lockMouse;
$('quitBtn').onclick = () => setState('menu');
document.querySelectorAll('button').forEach(b =>
  b.addEventListener('click', () => b.blur()));
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
  const panel = $(b.dataset.open), show = panel.hidden;
  $('quality').hidden = $('controls').hidden = true;
  panel.hidden = !show;
}));
document.querySelectorAll('[data-quality]').forEach(b => b.addEventListener('click', () => {
  Settings.save(b.dataset.quality);
  applyQuality();
}));

addEventListener('keydown', e => {
  if (e.code === 'KeyF') $('fps').hidden = !$('fps').hidden;
  if (e.repeat) return;
  if (state === 'playing' && !filming() && e.code === 'KeyE' && (Player.perch || !Scan.target)) Player.interact();
  if (state === 'playing' && filming()) { if (Drone.active) Drone.key(e.code); else if (e.code === 'KeyQ') Nests.end(); }
  else if (state === 'playing') { Weapons.key(e.code); Forge.key(e.code); Trap.key(e.code); Drone.key(e.code); }
  else if (state === 'cutscene') {
    if (e.code === 'Space' || e.code === 'Enter') Cutscene.next();
    else if (e.code === 'KeyQ') Cutscene.end();
  }
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  applyQuality();
});

applyQuality();
$('continueBtn').disabled = !loadSave();
setInterval(() => { if (state === 'playing') saveGame(); }, 5000);
addEventListener('beforeunload', () => { if (state === 'playing') saveGame(); });

const clock = new THREE.Clock();
let time = 0, frames = 0, fpsTimer = 0;

function loop() {
  requestAnimationFrame(loop);
  const raw = clock.getDelta();
  const dt = Math.min(raw, 0.05);   // avoid huge jumps after a stall
  time += dt;

  if (state === 'menu') {
    // Slow fly-around behind the title
    const a = time * 0.04;
    camera.position.set(Math.cos(a) * 90, 30, Math.sin(a) * 90);
    camera.lookAt(Math.cos(a + 1.3) * 90, 14, Math.sin(a + 1.3) * 90);
  } else if (state === 'playing' && filming()) {
    if (Drone.active) Drone.film(dt, camera); else Nests.film(dt, camera);
    ['hud', 'objective', 'aim', 'hint', 'scanbar'].forEach(id => $(id).hidden = true);
  } else if (state === 'playing') {
    ['hud', 'objective', 'aim'].forEach(id => $(id).hidden = false);
    Drone.update();
    Nests.update(dt);
    Player.update(dt, camera);
    const tree = Player.perch || Player.nearTree();
    Robots.update(dt, time);
    Scan.update(dt, camera);
    Weapons.update(dt, camera, time);
    $('hint').hidden = !tree && !Scan.target;
    $('hint').textContent = Scan.target ? 'Hold E: scan' : Player.perch ? 'E: climb down' : 'E: climb';
    Story.update(dt, time);
    Trap.update(dt, time);
    Bombs.update(dt, camera);
    Stations.update(dt, time);
    $('objective').textContent = Nests.text() || Drone.text() || Trap.text() || Story.text();
    $('scanbar').hidden = !Scan.progress;
    $('scanbar').value = Scan.progress;
  } else if (state === 'cutscene') {
    Cutscene.update(dt, camera);
  }
  World.update(camera, time);
  Models.animate(time);
  Stations.show(dt);
  Level.update(camera);
  Sound.update(dt, state);
  Hud.update(time, state);
  Forge.update(state);
  Flora.update(camera);
  if (state !== 'paused') Assets.update(dt);
  if (state !== 'paused') Squad.update(dt, state === 'playing');
  if (state !== 'paused') Animals.update(dt, time);
  renderer.render(state !== 'menu' && Cutscene.inSpace() ? Space.scene : scene, camera);
  if (state === 'playing' && !filming()) Weapons.draw(renderer);

  frames++; fpsTimer += raw;
  if (fpsTimer >= 0.5) {
    $('fps').textContent = Math.round(frames / fpsTimer) + ' FPS';
    frames = fpsTimer = 0;
  }
}
loop();