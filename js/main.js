// Setup, menus and game loop
const $ = id => document.getElementById(id);

const renderer = new THREE.WebGLRenderer({
  antialias: Settings.name === 'high',   // changes after a page reload
  powerPreference: 'high-performance'
});
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1200);

World.create(scene);
Level.create(scene);
Cutscene.create(scene);
Space.create();
Player.init();
Player.reset();

let state = 'menu';   // 'menu', 'playing', 'cutscene' or 'paused'

// Saved position, kept in the browser
function saveGame() {
  try {
    localStorage.setItem('planetx-save',
      JSON.stringify({ x: Player.pos.x, z: Player.pos.z, yaw: Player.yaw, intro: !Cutscene.active }));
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
  $('hint').hidden = true;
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

$('startBtn').onclick = () => { Player.reset(); Cutscene.start(); saveGame(); lockMouse(); };
$('continueBtn').onclick = () => {
  const save = loadSave();
  if (!save) return;
  Player.reset();
  Cutscene.active = false;
  Level.shipGroup.position.y = World.height(0, 160);
  Cutscene.commando.visible = false;
  Cutscene.crew.forEach(c => c.visible = true);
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
  if (state === 'playing' && e.code === 'KeyE') Player.interact();
  if (state === 'cutscene') {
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
  } else if (state === 'playing') {
    Player.update(dt, camera);
    const tree = Player.perch || Player.nearTree();
    $('hint').hidden = !tree;
    $('hint').textContent = Player.perch ? 'E: climb down' : 'E: climb';
  } else if (state === 'cutscene') {
    Cutscene.update(dt, camera);
  }
  World.update(camera, time);
  renderer.render(state !== 'menu' && Cutscene.inSpace() ? Space.scene : scene, camera);

  frames++; fpsTimer += raw;
  if (fpsTimer >= 0.5) {
    $('fps').textContent = Math.round(frames / fpsTimer) + ' FPS';
    frames = fpsTimer = 0;
  }
}
loop();