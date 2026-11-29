// TUMBLEWORKS world: the parts a player builds with, the presets that spawn whole
// machines, and the score. A part is a body: a few verlet particles plus the
// constraints that hold them together. Placing a part near other parts welds it to
// them with a joint, so towers, bridges and cars can be built by hand.
import { FIELD, PART, CHAOS } from './config.js';
import { createPhysics, createParticle, createConstraint, KIND_BEAM, KIND_ROPE, KIND_SPRING, KIND_JOINT, KIND_AXLE, KIND_EDGE } from './physics.js';

let nextId = 1;

function body(kind, particles, constraints, extra = {}) {
  return { id: nextId++, kind, particles, constraints, dead: false, motor: false, ...extra };
}

function rotate(x, y, cx, cy, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

export function createWorld(random) {
  const physics = createPhysics();
  const bodies = [];
  const state = {
    mode: 'build', // 'build' | 'play'
    time: 0,
    chaos: 0,
    points: 0,
    broken: 0,
    impacts: 0,
    toppled: 0,
    explosions: 0,
    parts: 0,
    slowmo: false,
    windOn: false,
    result: null, // { title, line } shown when a run ends
    best: 0,
  };
  const targets = []; // crate stacks that award points when knocked down
  const bombs = [];
  const fans = [];

  function register(b) {
    bodies.push(b);
    state.parts = bodies.filter((x) => !x.dead).length;
    return b;
  }

  function weldNearby(p, exceptBody) {
    // Welds are strong: they only tear under violent strain (an explosion), so
    // a tower stands until it is hit. Near-coincident points weld too: the
    // strain floor in the solver keeps a joint with a tiny rest length from
    // snapping at any nudge.
    for (const other of bodies) {
      if (other.dead || other === exceptBody) continue;
      for (const q of other.particles) {
        if (q.dead) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d >= PART.snapRadius) continue;
        physics.addConstraint(createConstraint(p, q, KIND_JOINT, { breakAt: 1.0, stiffness: 0.9 }));
      }
    }
  }

  function addBox(x, y, size = PART.boxSize, angle = 0, opts = {}) {
    const h = size / 2;
    const corners = [
      [-h, -h], [h, -h], [h, h], [-h, h],
    ].map(([dx, dy]) => {
      const [rx, ry] = rotate(x + dx, y + dy, x, y, angle);
      return createParticle(rx, ry, 7, opts.invMass ?? 1 / 9);
    });
    for (const p of corners) physics.addParticle(p);
    const cons = [];
    const link = (a, b, kind, o) => {
      const c = physics.addConstraint(createConstraint(a, b, kind, o));
      if (c) cons.push(c);
      return c;
    };
    link(corners[0], corners[1], KIND_EDGE, { breakAt: 0 });
    link(corners[1], corners[2], KIND_EDGE, { breakAt: 0 });
    link(corners[2], corners[3], KIND_EDGE, { breakAt: 0 });
    link(corners[3], corners[0], KIND_EDGE, { breakAt: 0 });
    link(corners[0], corners[2], KIND_EDGE, { breakAt: 0, stiffness: 0.9 });
    link(corners[1], corners[3], KIND_EDGE, { breakAt: 0, stiffness: 0.9 });
    const b = register(body('box', corners, cons, { size, color: opts.color ?? '#c98f4e', label: opts.label ?? 'crate' }));
    b.home = { x, y };
    for (const p of corners) weldNearby(p, b);
    return b;
  }

  function addBall(x, y, radius = PART.ballRadius, opts = {}) {
    const p = createParticle(x, y, radius, opts.invMass ?? 1 / 4);
    physics.addParticle(p);
    const b = register(body('ball', [p], [], { radius, color: opts.color ?? '#ff5d5d' }));
    b.home = { x, y };
    // noWeld is for balls held by a machine (the catapult's cup): a weld to the
    // arm would hold the ball after the cup lets go and kill the throw.
    if (!opts.noWeld) weldNearby(p, b);
    return b;
  }

  function addWheel(x, y, radius = PART.wheelRadius, motor = false) {
    const p = createParticle(x, y, radius, 1 / 6);
    physics.addParticle(p);
    const b = register(body('wheel', [p], [], { radius, color: '#2e2e38', motor }));
    b.home = { x, y };
    weldNearby(p, b);
    return b;
  }

  function addBeam(x0, y0, x1, y1, opts = {}) {
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const a = createParticle(x0, y0, 6, 1 / 6);
    const m = createParticle(mx, my, 5, 1 / 6);
    const b = createParticle(x1, y1, 6, 1 / 6);
    for (const p of [a, m, b]) physics.addParticle(p);
    const cons = [];
    for (const [u, v] of [[a, m], [m, b]]) {
      const c = physics.addConstraint(createConstraint(u, v, KIND_BEAM, { breakAt: opts.breakAt ?? 0.07, stiffness: 1 }));
      if (c) cons.push(c);
    }
    const bd = register(body('beam', [a, m, b], cons, { color: opts.color ?? '#c98f4e' }));
    bd.home = { x: mx, y: my };
    // noWeld is for machine arms (the catapult's): the arm must swing free on
    // its pivot, not weld itself to the ball it throws or the base it sits on.
    if (!opts.noWeld) {
      weldNearby(a, bd);
      weldNearby(b, bd);
    }
    return bd;
  }

  function addPlank(x, y, length = PART.plankLength, angle = 0) {
    const dx = (Math.cos(angle) * length) / 2;
    const dy = (Math.sin(angle) * length) / 2;
    const a = createParticle(x - dx, y - dy, 6, 1 / 7);
    const b = createParticle(x + dx, y + dy, 6, 1 / 7);
    for (const p of [a, b]) physics.addParticle(p);
    const c = physics.addConstraint(createConstraint(a, b, KIND_BEAM, { breakAt: 0.35 }));
    const bd = register(body('plank', [a, b], c ? [c] : [], { color: '#e0aa6a', length }));
    bd.home = { x, y };
    weldNearby(a, bd);
    weldNearby(b, bd);
    return bd;
  }

  function addRope(x0, y0, x1, y1) {
    const n = PART.ropeLinks;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const p = createParticle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 3, 1 / 3);
      physics.addParticle(p);
      pts.push(p);
    }
    const cons = [];
    for (let i = 0; i < n; i += 1) {
      // Ropes are strong (a chain of links stretches a little under load and the
      // stretch adds up), but they snap when truly torn apart — a blast flinging
      // a rope across the sky cuts it instead of leaving a taut line behind.
      const c = physics.addConstraint(createConstraint(pts[i], pts[i + 1], KIND_ROPE, { breakAt: 0.6, stiffness: 0.95 }));
      if (c) cons.push(c);
    }
    const bd = register(body('rope', pts, cons, { color: '#d8c49a' }));
    bd.home = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    weldNearby(pts[0], bd);
    weldNearby(pts[n], bd);
    return bd;
  }

  function addSpring(x0, y0, x1, y1) {
    const a = createParticle(x0, y0, 6, 1 / 5);
    const b = createParticle(x1, y1, 6, 1 / 5);
    for (const p of [a, b]) physics.addParticle(p);
    const c = physics.addConstraint(createConstraint(a, b, KIND_SPRING, { springy: true, breakAt: 0.6, stiffness: 0.8 }));
    const bd = register(body('spring', [a, b], c ? [c] : [], { color: '#e8e8f0' }));
    bd.home = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    weldNearby(a, bd);
    weldNearby(b, bd);
    return bd;
  }

  function addAnchor(x, y) {
    const p = createParticle(x, y, 8, 0);
    physics.addParticle(p);
    const bd = register(body('anchor', [p], [], { color: '#8b93a3' }));
    bd.home = { x, y };
    weldNearby(p, bd);
    return bd;
  }

  function addBomb(x, y) {
    const p = createParticle(x, y, 16, 1 / 8);
    physics.addParticle(p);
    const bd = register(body('bomb', [p], [], { color: '#26262e', fuse: 3 }));
    bd.home = { x, y };
    bombs.push(bd);
    weldNearby(p, bd);
    return bd;
  }

  function addFan(x, y, direction = 1) {
    const p = createParticle(x, y, 10, 0);
    physics.addParticle(p);
    const bd = register(body('fan', [p], [], { color: '#4fc3f7', direction }));
    bd.home = { x, y };
    fans.push(bd);
    return bd;
  }

  function detonate(bomb) {
    if (bomb.dead) return;
    const p = bomb.particles[0];
    physics.explode(p.x, p.y, 260, 900);
    state.explosions += 1;
    removeBody(bomb);
  }

  function removeBody(b) {
    if (b.dead) return;
    b.dead = true;
    for (const p of b.particles) physics.removeParticle(p);
    for (const c of b.constraints) physics.removeConstraint(c);
    state.parts = bodies.filter((x) => !x.dead).length;
  }

  function eraseAt(x, y) {
    let best = null;
    let bestD = 42;
    for (const b of bodies) {
      if (b.dead) continue;
      for (const p of b.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
    }
    if (best) removeBody(best);
    return best !== null;
  }

  // ---- presets: whole machines in one click ----

  function buildTower(x, baseY = FIELD.groundY, floors = 5) {
    const size = PART.boxSize;
    for (let f = 0; f < floors; f += 1) {
      const y = baseY - size / 2 - f * size;
      const wobble = f % 2 === 0 ? 0 : 2;
      addBox(x + wobble, y, size, (random.next() - 0.5) * 0.03);
    }
    addBox(x, baseY - size / 2 - floors * size, size * 0.7, 0.6, { color: '#ff5d5d' });
  }

  function buildBridge(x0, x1, y) {
    const n = 6;
    const stepX = (x1 - x0) / n;
    let prev = null;
    for (let i = 0; i <= n; i += 1) {
      const x = x0 + stepX * i;
      const plank = addPlank(x, y, stepX + 6, 0);
      if (prev) {
        const c = physics.addConstraint(createConstraint(prev.particles[1], plank.particles[0], KIND_JOINT, { breakAt: 1.0, stiffness: 0.95 }));
        if (c) prev.constraints.push(c);
      }
      prev = plank;
    }
    // Rope stays from the ends up to sky anchors.
    addAnchor(x0 - 10, y - 150);
    addAnchor(x1 + 10, y - 150);
    addRope(x0 - 10, y - 150, x0, y);
    addRope(x1 + 10, y - 150, x1, y);
  }

  function buildCar(x, y) {
    // Chassis sits just above the wheels; axles use their true rest length so the
    // wheels stay attached instead of being pushed away.
    const chassis = addBox(x, y - 46, 72, 0, { color: '#4fc3f7', label: 'car' });
    const w1 = addWheel(x - 26, y - 26, PART.wheelRadius, true);
    const w2 = addWheel(x + 26, y - 26, PART.wheelRadius, true);
    for (const w of [w1, w2]) {
      const axle = physics.addConstraint(createConstraint(chassis.particles[2], w.particles[0], KIND_AXLE, { breakAt: 0.6, stiffness: 0.8 }));
      if (axle) chassis.constraints.push(axle);
      const axle2 = physics.addConstraint(createConstraint(chassis.particles[3], w.particles[0], KIND_AXLE, { breakAt: 0.6, stiffness: 0.8 }));
      if (axle2) chassis.constraints.push(axle2);
    }
    return chassis;
  }

  function buildCatapult(x, y) {
    addBox(x - 40, y - 20, 40, 0, { color: '#7d8aa0' });
    addBox(x + 40, y - 20, 40, 0, { color: '#7d8aa0' });
    const pivot = addAnchor(x, y - 46);
    const arm = addBeam(x - 90, y - 30, x + 110, y - 120, { color: '#c98f4e', breakAt: 0, noWeld: true });
    const joint = physics.addConstraint(createConstraint(pivot.particles[0], arm.particles[1], KIND_JOINT, { breakAt: 0, stiffness: 1 }));
    if (joint) arm.constraints.push(joint);
    const ball = addBall(x + 104, y - 138, 16, { color: '#ffd23f', noWeld: true });
    const cup = physics.addConstraint(createConstraint(arm.particles[2], ball.particles[0], KIND_JOINT, { breakAt: 0.15, stiffness: 1 }));
    if (cup) arm.constraints.push(cup);
    arm.catapult = { ball, launched: false };
    return arm;
  }

  function launchCatapult(arm) {
    if (!arm.catapult || arm.catapult.launched) return;
    arm.catapult.launched = true;
    const tip = arm.particles[2];
    const ball = arm.catapult.ball;
    // Throw the ball free: cut the cup, then give the ball its own velocity.
    // A velocity put into one particle of a jointed body is mostly absorbed by
    // its constraints, so the ball has to leave the arm to fly at all.
    if (ball && !ball.dead) {
      const bp = ball.particles[0];
      for (const c of arm.constraints) {
        if (c.a === bp || c.b === bp) c.broken = true;
      }
      // Screen y grows downward, so a ball is thrown up by RAISING its previous
      // position: py += 8 is ~960 px/s up, px -= 2.5 is ~300 px/s forward.
      bp.py += 8;
      bp.px -= 2.5;
    }
    tip.py += 8;
    tip.px += 1;
    physics.quake(2);
  }

  function buildDominoes(x, y, count = 9) {
    // Dominoes are tall thin planks standing on end: easy to topple, fun to watch.
    const planks = [];
    for (let i = 0; i < count; i += 1) {
      const p = addPlank(x + i * 52, y - 34, 68, Math.PI / 2);
      p.color = i % 2 ? '#ff5d5d' : '#ffd23f';
      planks.push(p);
    }
    // Tip the first one over.
    const first = planks[0];
    if (first) {
      first.particles[1].px -= 5;
      first.particles[1].py -= 2;
    }
  }

  function buildCrane(x, y) {
    for (let f = 0; f < 4; f += 1) addBox(x, y - 23 - f * 46, 46, 0, { color: '#7d8aa0' });
    const jib = addBeam(x - 30, y - 200, x + 190, y - 210);
    const hookRope = addRope(x + 180, y - 208, x + 180, y - 120);
    addBall(x + 180, y - 104, 14, { color: '#ffd23f' });
    return jib;
  }

  function buildTarget(x, y) {
    // A stack of crates on a platform: knock them all down for bonus points.
    const crates = [];
    crates.push(addBox(x, y - 23, 46, 0, { color: '#7be495' }));
    crates.push(addBox(x - 48, y - 23, 46, 0, { color: '#7be495' }));
    crates.push(addBox(x - 24, y - 69, 46, 0, { color: '#7be495' }));
    for (const c of crates) targets.push({ body: c, counted: false });
    return crates;
  }

  function buildDefaultScene() {
    // The scene a player meets on load: a bridge, a tower, a car and a catapult.
    buildBridge(300, 560, 470);
    buildTower(150, FIELD.groundY, 5);
    buildCar(640, FIELD.groundY);
    buildCatapult(1010, FIELD.groundY);
    buildTarget(1120, FIELD.groundY);
    addBall(200, 300, 18, { color: '#ff5d5d' });
    addBall(700, 200, 16, { color: '#4fc3f7' });
    addBomb(150, 420);
    addFan(980, 560, 1);
    // A rope swing hanging from a sky anchor.
    addAnchor(90, 180);
    addRope(90, 180, 90, 300);
    addBall(90, 318, 15, { color: '#7be495' });
  }

  function reset() {
    for (const b of [...bodies]) removeBody(b);
    bodies.length = 0;
    targets.length = 0;
    bombs.length = 0;
    fans.length = 0;
    state.time = 0;
    state.chaos = 0;
    state.points = 0;
    state.broken = 0;
    state.impacts = 0;
    state.toppled = 0;
    state.explosions = 0;
    state.result = null;
    state.mode = 'build';
    physics.wind = 0;
  }

  function driveWheels(particles, h) {
    if (state.mode !== 'play') return;
    for (const b of bodies) {
      if (b.dead || b.kind !== 'wheel' || !b.motor) continue;
      const p = b.particles[0];
      const onGround = p.y + p.r >= FIELD.groundY - 2;
      if (!onGround) continue;
      const speed = 260;
      const vx = p.x - p.px;
      const want = speed * h;
      p.px -= (want - vx) * 0.25;
    }
  }

  function scoreEvents(events) {
    for (const e of events) {
      if (e.type === 'break') {
        state.broken += 1;
        state.points += CHAOS.breakPoints;
        state.chaos = Math.min(100, state.chaos + 4);
      } else if (e.type === 'impact') {
        state.impacts += 1;
        state.points += Math.round(CHAOS.impactPoints * e.strength);
        state.chaos = Math.min(100, state.chaos + e.strength * 2);
      } else if (e.type === 'boom') {
        state.chaos = Math.min(100, state.chaos + 12);
      }
    }
    // Targets: a crate counts as toppled once it has moved far from home.
    for (const t of targets) {
      if (t.counted || t.body.dead) continue;
      const c = t.body.particles[0];
      const moved = Math.hypot(c.x - t.body.home.x, c.y - t.body.home.y);
      if (moved > 70) {
        t.counted = true;
        state.toppled += 1;
        state.points += CHAOS.targetPoints;
        state.chaos = Math.min(100, state.chaos + 8);
      }
    }
  }

  function finishRun() {
    const wrecked = state.broken + state.toppled;
    let title = 'STILL STANDING';
    let line = 'Your build survived. Add weight, wind or a bomb and try again.';
    if (state.chaos >= 85) {
      title = 'TOTAL TUMBLE';
      line = `Chaos ${Math.round(state.chaos)} — everything came down. Magnificent.`;
    } else if (state.chaos >= 55) {
      title = 'GLORIOUS COLLAPSE';
      line = `Chaos ${Math.round(state.chaos)} — ${wrecked} parts broken or toppled.`;
    } else if (state.chaos >= 25) {
      title = 'WOBBLY BUT ALIVE';
      line = `Chaos ${Math.round(state.chaos)} — some of it held. Push it harder.`;
    }
    state.result = { title, line, points: state.points };
  }

  function step(dt) {
    if (state.mode === 'play') {
      state.time += dt;
      physics.wind = state.windOn ? 420 : 0;
      // Bombs detonate here, before the step: physics.step clears the shared
      // events list at its start, so a blast's break and boom events must be
      // copied out first or the score never sees them.
      const blastEvents = [];
      for (const b of bombs) {
        if (b.dead) continue;
        b.fuse -= dt;
        if (b.fuse <= 0) {
          const before = physics.events.length;
          detonate(b);
          blastEvents.push(...physics.events.slice(before));
        }
      }
      const events = physics.step(dt, driveWheels);
      const allEvents = [...blastEvents, ...events];
      scoreEvents(allEvents);
      return allEvents;
    }
    // Build mode: the world holds still so the player can place parts precisely.
    return [];
  }

  return {
    physics,
    bodies,
    targets,
    state,
    addBox,
    addBall,
    addWheel,
    addBeam,
    addPlank,
    addRope,
    addSpring,
    addAnchor,
    addBomb,
    addFan,
    detonate,
    removeBody,
    eraseAt,
    buildTower,
    buildBridge,
    buildCar,
    buildCatapult,
    launchCatapult,
    buildDominoes,
    buildCrane,
    buildTarget,
    buildDefaultScene,
    reset,
    finishRun,
    step,
  };
}
