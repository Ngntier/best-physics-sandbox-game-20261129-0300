// TUMBLEWORKS boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Build mode holds the world still so parts can be
// placed precisely; PLAY runs gravity, motors, fuses and the chaos score.
//
// ?seed=N fixes the scene. ?shot=start|play|flight|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_TOGGLE_PLAY, ACTION_RESET, ACTION_SLOWMO, ACTION_QUAKE,
  ACTION_CANNON, ACTION_LAUNCH, ACTION_CLEAR, ACTION_MUTE, createInput,
} from './input.js';
import { createRenderer, hitToolbar } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

world.state.best = readBest();
world.buildDefaultScene();

// A small read-only handle for automated play-tests (mode, chaos, score, counts).
window.__tw = {
  state() {
    const s = world.state;
    const car = world.bodies.find((b) => b.label === 'car' && !b.dead);
    let carX = null;
    if (car) {
      carX = Math.round(car.particles.reduce((sum, p) => sum + p.x, 0) / car.particles.length);
    }
    return { mode: s.mode, chaos: Math.round(s.chaos), points: s.points, parts: s.parts, broken: s.broken, time: Math.round(s.time * 10) / 10, carX };
  },
};

function announce(message) {
  status.textContent = message;
}

/** Apply the current tool at a field point (or a drag from `from` to the point). */
function applyTool(point, from) {
  const tool = input.tool;
  const { x, y } = point;
  audio.unlock();
  if (tool === 'eraser') {
    if (world.eraseAt(x, y)) audio.pop();
    return;
  }
  if (tool === 'beam' && from) {
    if (Math.hypot(x - from.x, y - from.y) > 30) world.addBeam(from.x, from.y, x, y);
    return;
  }
  if (tool === 'rope' && from) {
    if (Math.hypot(x - from.x, y - from.y) > 40) world.addRope(from.x, from.y, x, y);
    return;
  }
  if (tool === 'spring' && from) {
    if (Math.hypot(x - from.x, y - from.y) > 30) world.addSpring(from.x, from.y, x, y);
    return;
  }
  if (tool === 'plank' && from) {
    if (Math.hypot(x - from.x, y - from.y) > 30) {
      const len = Math.hypot(x - from.x, y - from.y);
      const ang = Math.atan2(y - from.y, x - from.x);
      world.addPlank((x + from.x) / 2, (y + from.y) / 2, Math.min(len, 240), ang);
    }
    return;
  }
  switch (tool) {
    case 'plank': world.addPlank(x, y); break;
    case 'box': world.addBox(x, y); break;
    case 'ball': world.addBall(x, y); break;
    case 'wheel': world.addWheel(x, y, 26, true); break;
    case 'bomb': world.addBomb(x, y); break;
    case 'fan': world.addFan(x, y, x < 640 ? 1 : -1); break;
    case 'anchor': world.addAnchor(x, y); break;
    default: break;
  }
  audio.pop();
}

function spawnPreset(id) {
  const x = 300 + Math.random() * 500;
  audio.unlock();
  switch (id) {
    case 'tower': world.buildTower(x, 636, 5); break;
    case 'bridge': world.buildBridge(280, 640, 460); break;
    case 'car': world.buildCar(x, 636); break;
    case 'catapult': world.buildCatapult(x, 636); break;
    case 'dominoes': world.buildDominoes(x, 636, 9); break;
    case 'crane': world.buildCrane(x, 636); break;
    default: break;
  }
  audio.pop();
  announce(`Spawned ${id}.`);
}

function togglePlay() {
  if (world.state.mode === 'play') {
    world.state.mode = 'build';
    announce('Build mode. Place parts, then press Space to play.');
  } else {
    world.state.mode = 'play';
    world.state.result = null;
    announce('Playing. Watch it tumble.');
  }
}

function fireCannon() {
  const y = 120 + Math.random() * 200;
  world.addBall(60, y, 18, { color: '#ffd23f' });
  const ball = world.bodies[world.bodies.length - 1];
  if (ball) {
    const p = ball.particles[0];
    p.px -= 4;
    p.py += 1;
  }
  audio.pop();
}

function handleToolbar(hit) {
  if (!hit) return true; // not a toolbar click: the field gets it
  audio.unlock();
  audio.click();
  if (hit.type === 'tool') {
    input.setTool(hit.id);
    announce(`Tool: ${hit.id}.`);
  } else if (hit.type === 'preset') {
    spawnPreset(hit.id);
  } else if (hit.type === 'action') {
    switch (hit.id) {
      case 'play': togglePlay(); break;
      case 'slowmo':
        world.state.slowmo = !world.state.slowmo;
        announce(world.state.slowmo ? 'Slow motion on.' : 'Slow motion off.');
        break;
      case 'wind':
        world.state.windOn = !world.state.windOn;
        announce(world.state.windOn ? 'Wind on.' : 'Wind off.');
        break;
      case 'quake':
        world.physics.quake(14);
        audio.thud(1);
        break;
      case 'cannon': fireCannon(); break;
      case 'reset':
        world.reset();
        world.buildDefaultScene();
        announce('Rebuilt the yard.');
        break;
      default: break;
    }
  }
  return false;
}

input.onClick((point) => {
  const hit = hitToolbar(point.x, point.y);
  if (hit) {
    handleToolbar(hit);
    return;
  }
  if (point.y >= 644) return;
  const from = point.dragged ? point.dragStart : null;
  applyTool(point, from);
});

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_TOGGLE_PLAY) togglePlay();
  if (actions & ACTION_RESET) {
    world.reset();
    world.buildDefaultScene();
    announce('Rebuilt the yard.');
  }
  if (actions & ACTION_SLOWMO) world.state.slowmo = !world.state.slowmo;
  if (actions & ACTION_QUAKE) {
    world.physics.quake(14);
    audio.thud(1);
  }
  if (actions & ACTION_CANNON) fireCannon();
  if (actions & ACTION_LAUNCH) {
    const arm = world.bodies.find((b) => b.catapult && !b.catapult.launched);
    if (arm) world.launchCatapult(arm);
  }
  if (actions & ACTION_CLEAR) {
    world.reset();
    announce('Cleared. An empty yard, ready to build.');
  }
  if (actions & ACTION_MUTE) audio.toggle();
}

/** Turn physics events into sound and particles. */
function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'break') {
      audio.snap();
      renderer.spawnFx('spark', e.x, e.y, 6, '#e0aa6a');
      renderer.spawnFx('dust', e.x, e.y, 5);
    } else if (e.type === 'impact') {
      audio.thud(e.strength);
      renderer.spawnFx('dust', e.x, e.y, Math.round(3 + e.strength * 8));
    } else if (e.type === 'boom') {
      audio.boom();
      renderer.spawnFx('boom', e.x, e.y, 26, '#ffb347');
      renderer.spawnFx('dust', e.x, e.y, 18);
    } else if (e.type === 'quake') {
      audio.thud(0.8);
    }
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, { time: 3, dt: 0.016, tool: 'beam', banner: scene.banner, showResult: scene.result });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += frameDt;
    handleActions();
    const stepDt = STEP * (world.state.slowmo ? 0.35 : 1);
    accumulator += frameDt;
    while (accumulator >= STEP) {
      const events = world.step(stepDt);
      handleEvents(events);
      accumulator -= STEP;
    }
    renderer.draw(world, { time: elapsed, dt: frameDt, tool: input.tool, mouse: input.mouse, banner: false });
  }

  announce('TUMBLEWORKS. Build with the toolbar, press Space to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
