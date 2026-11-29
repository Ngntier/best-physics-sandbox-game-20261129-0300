// TUMBLEWORKS physics: a hand-written 2D verlet engine. Everything in the world
// is a particle (a point with mass, a radius, a previous position) plus distance
// constraints between particles. Boxes are four particles with edge and diagonal
// constraints, beams are two or three particles, ropes are chains, springs are soft
// constraints. Constraints can snap under strain, which is how towers topple and
// bridges collapse. No library, no copied engine.
import { FIELD, PHYS } from './config.js';

export const KIND_BEAM = 'beam';
export const KIND_ROPE = 'rope';
export const KIND_SPRING = 'spring';
export const KIND_JOINT = 'joint';
export const KIND_AXLE = 'axle';
export const KIND_EDGE = 'edge';

export function createParticle(x, y, radius, invMass) {
  return { x, y, px: x, py: y, r: radius, invMass, fixed: invMass === 0, dead: false };
}

export function createConstraint(a, b, kind, opts = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a,
    b,
    kind,
    rest: opts.rest ?? Math.hypot(dx, dy),
    stiffness: opts.stiffness ?? 1,
    breakAt: opts.breakAt ?? 0,
    broken: false,
    springy: opts.springy ?? false,
  };
}

/** The world the engine steps: particles, constraints, wind, shake and events. */
export function createPhysics() {
  const particles = [];
  const constraints = [];
  const events = [];
  let wind = 0;
  let shake = 0;

  function addParticle(p) {
    if (particles.length >= PHYS.maxParticles) return null;
    particles.push(p);
    return p;
  }

  function addConstraint(c) {
    if (constraints.length >= PHYS.maxConstraints) return null;
    constraints.push(c);
    return c;
  }

  function removeParticle(p) {
    p.dead = true;
    for (const c of constraints) if (c.a === p || c.b === p) c.broken = true;
  }

  function removeConstraint(c) {
    c.broken = true;
  }

  function explode(x, y, radius, power) {
    shake = Math.min(26, shake + 14);
    for (const p of particles) {
      if (p.dead || p.fixed) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.01) {
        // Cap the kick so light parts are thrown hard but not clean across the
        // yard: a displacement of 8 px a substep is about 960 px/s.
        const f = Math.min((1 - d / radius) * power, 500);
        p.px -= (dx / d) * f * 0.016;
        p.py -= (dy / d) * f * 0.016 - f * 0.008;
      }
    }
    for (const c of constraints) {
      if (c.broken || c.kind === KIND_EDGE) continue;
      const mx = (c.a.x + c.b.x) / 2 - x;
      const my = (c.a.y + c.b.y) / 2 - y;
      // Strain-breakable parts snap in a blast; ropes are cut by it too.
      if (Math.hypot(mx, my) < radius * 0.7 && (c.breakAt > 0 || c.kind === KIND_ROPE)) {
        c.broken = true;
        events.push({ type: 'break', x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, kind: c.kind });
      }
    }
    events.push({ type: 'boom', x, y, radius });
  }

  function quake(power) {
    shake = Math.min(30, shake + power);
    for (const p of particles) {
      if (p.dead || p.fixed) continue;
      p.px -= (Math.random() - 0.5) * power * 0.35;
      p.py -= Math.random() * power * 0.12;
    }
    events.push({ type: 'quake' });
  }

  function solveConstraint(c) {
    if (c.broken) return;
    const { a, b } = c;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.0001) return;
    const diff = (dist - c.rest) / dist;
    const w = a.invMass + b.invMass;
    if (w === 0) return;
    const k = c.stiffness * (c.springy ? 0.35 : 1);
    const ox = dx * diff * k;
    const oy = dy * diff * k;
    a.x += (ox * a.invMass) / w;
    a.y += (oy * a.invMass) / w;
    b.x -= (ox * b.invMass) / w;
    b.y -= (oy * b.invMass) / w;
  }

  /** Break constraints whose strain is still too high once the solver has
   * converged. Checking mid-solve would break joints on the transient stretch
   * of an early iteration, before the later iterations pull them back. */
  function checkBreaks() {
    for (const c of constraints) {
      if (c.broken || c.breakAt <= 0) continue;
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy);
      // Strain is measured against a floor of 20 px: a joint whose rest length
      // is only a few pixels would otherwise snap at any nudge, since a 1 px
      // move is a huge share of its rest length.
      const strain = Math.abs(dist - c.rest) / Math.max(c.rest, 20);
      if (strain > c.breakAt) {
        c.broken = true;
        events.push({ type: 'break', x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, kind: c.kind });
      }
    }
  }

  function collideParticles() {
    for (let i = 0; i < particles.length; i += 1) {
      const a = particles[i];
      if (a.dead) continue;
      for (let j = i + 1; j < particles.length; j += 1) {
        const b = particles[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const ox = dx * push * 0.5;
        const oy = dy * push * 0.5;
        a.x -= (ox * 2 * a.invMass) / w;
        a.y -= (oy * 2 * a.invMass) / w;
        b.x += (ox * 2 * b.invMass) / w;
        b.y += (oy * 2 * b.invMass) / w;
      }
    }
  }

  function collideBounds(p) {
    if (p.x - p.r < 0) {
      p.x = p.r;
      p.px = p.x + (p.x - p.px) * PHYS.wallFriction;
    } else if (p.x + p.r > FIELD.width) {
      p.x = FIELD.width - p.r;
      p.px = p.x + (p.x - p.px) * PHYS.wallFriction;
    }
    if (p.y < p.r) {
      p.y = p.r;
      p.py = p.y;
    }
    if (p.y + p.r > FIELD.groundY) {
      const impact = p.py - p.y;
      p.y = FIELD.groundY - p.r;
      // Friction on the ground: scrub horizontal velocity, keep a little bounce.
      p.px = p.x - (p.x - p.px) * PHYS.groundFriction;
      p.py = p.y + (p.y - p.py) * -PHYS.bounce;
      if (impact > 260) {
        events.push({ type: 'impact', x: p.x, y: FIELD.groundY, strength: Math.min(1, impact / 900) });
      }
    }
  }

  /** One fixed step. `drive` is called with each particle so wheels can motor. */
  function step(dt, drive) {
    events.length = 0;
    const sub = PHYS.substeps;
    const h = dt / sub;
    for (let s = 0; s < sub; s += 1) {
      for (const p of particles) {
        if (p.dead || p.fixed) continue;
        const vx = (p.x - p.px) * PHYS.airDrag;
        const vy = (p.y - p.py) * PHYS.airDrag;
        p.px = p.x;
        p.py = p.y;
        p.x += vx + wind * h * h * 60;
        p.y += vy + PHYS.gravity * h * h;
      }
      if (drive) drive(particles, h);
      for (let i = 0; i < PHYS.solverIterations; i += 1) {
        for (const c of constraints) solveConstraint(c);
      }
      checkBreaks();
      collideParticles();
      for (const p of particles) if (!p.dead) collideBounds(p);
    }
    shake = Math.max(0, shake - dt * 40);
    // Drop broken constraints and dead particles so the lists stay small.
    if (constraints.some((c) => c.broken)) {
      for (let i = constraints.length - 1; i >= 0; i -= 1) if (constraints[i].broken) constraints.splice(i, 1);
    }
    if (particles.some((p) => p.dead)) {
      for (let i = particles.length - 1; i >= 0; i -= 1) if (particles[i].dead) particles.splice(i, 1);
    }
    return events;
  }

  return {
    particles,
    constraints,
    events,
    get wind() { return wind; },
    set wind(v) { wind = v; },
    get shake() { return shake; },
    addParticle,
    addConstraint,
    removeParticle,
    removeConstraint,
    explode,
    quake,
    step,
  };
}
