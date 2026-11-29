// The physics: verlet particles joined by distance constraints. A ball is one
// particle with a radius; a box is four particles with six sticks; a beam is two
// particles with one stick; a rope is a chain of particles; a wheel is a hub with
// a rim. Particles collide with the floor, the walls, balls, and the solid edges
// of boxes and beams, so a tower of crates really stacks, and a beam really holds
// a bridge up until it does not.
import {
  BALL_RADII, BOMB_POWER, BOMB_RADIUS, BOX_SIZE, DAMPING, FIELD, GRAVITY,
  HARD_HIT, ITERATIONS, RESTITUTION, ROPE_LINKS, STEP, WHEEL_RADIUS,
} from './config.js';

export const EVENT_STAR = 1;
export const EVENT_HIT = 2;

let nextId = 1;

function particle(x, y, invMass, radius, color, dark) {
  return {
    id: nextId++, x, y, px: x, py: y, invMass, radius, color, dark,
    body: 0, solid: false,
  };
}

function constraint(a, b, rest, stiff = 1) {
  return { a, b, rest, stiff };
}

/** Distance between two points. */
function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** A particle barely moving while in contact is asleep: zero its velocity, so a
 * resting stack stops creeping apart one correction at a time. Anything a
 * player actually pushes is moving far faster than this and is unaffected. */
const REST_SPEED = 0.6;
function dampRest(p) {
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  if (vx * vx + vy * vy < REST_SPEED * REST_SPEED) {
    p.px = p.x;
    p.py = p.y;
  }
}

export function createWorld(random) {
  const state = {
    particles: [],
    constraints: [],
    bodies: [],
    stars: [],
    bursts: [],
    score: 0,
    starsHit: 0,
    gravityMode: 1,
    wind: 0,
    time: 0,
    spawned: 0,
  };

  function addParticle(p) {
    state.particles.push(p);
    return p;
  }

  function addBody(kind, parts, links, solidEdges) {
    const body = { id: nextId++, kind, parts, solidEdges: solidEdges ?? [] };
    for (const p of parts) p.body = body.id;
    state.bodies.push(body);
    return body;
  }

  function removeBody(body) {
    const partIds = new Set(body.parts.map((p) => p.id));
    state.particles = state.particles.filter((p) => !partIds.has(p.id));
    state.constraints = state.constraints.filter(
      (c) => !partIds.has(c.a.id) && !partIds.has(c.b.id),
    );
    state.bodies = state.bodies.filter((b) => b !== body);
  }

  function spawnBall(x, y, radius = 24, heavy = false) {
    const p = particle(x, y, heavy ? 0.35 : 1, radius, '#e8a13c', '#c07f22');
    addParticle(p);
    addBody('ball', [p], []);
    state.spawned += 1;
    return p;
  }

  function spawnRect(x, y, w, h) {
    const hw = w / 2;
    const hh = h / 2;
    const corners = [
      particle(x - hw, y - hh, 1, 2, '#c96f4a', '#a55736'),
      particle(x + hw, y - hh, 1, 2, '#c96f4a', '#a55736'),
      particle(x + hw, y + hh, 1, 2, '#c96f4a', '#a55736'),
      particle(x - hw, y + hh, 1, 2, '#c96f4a', '#a55736'),
    ];
    for (const p of corners) addParticle(p);
    const links = [];
    const edge = (a, b) => {
      const c = constraint(corners[a], corners[b], dist(corners[a].x, corners[a].y, corners[b].x, corners[b].y));
      state.constraints.push(c);
      links.push(c);
    };
    edge(0, 1); edge(1, 2); edge(2, 3); edge(3, 0); edge(0, 2); edge(1, 3);
    addBody('box', corners, links, [links[0], links[1], links[2], links[3]]);
    state.spawned += 1;
    return corners;
  }

  function spawnBox(x, y, size = BOX_SIZE) {
    return spawnRect(x, y, size, size);
  }

  function spawnBeam(x1, y1, x2, y2) {
    const a = particle(x1, y1, 1, 6, '#8a6d3b', '#6d5529');
    const b = particle(x2, y2, 1, 6, '#8a6d3b', '#6d5529');
    addParticle(a); addParticle(b);
    const c = constraint(a, b, dist(x1, y1, x2, y2));
    state.constraints.push(c);
    addBody('beam', [a, b], [c], [c]);
    state.spawned += 1;
    return [a, b];
  }

  function spawnRope(x1, y1, x2, y2, pinned = true) {
    const parts = [];
    for (let i = 0; i <= ROPE_LINKS; i += 1) {
      const t = i / ROPE_LINKS;
      const p = particle(
        x1 + (x2 - x1) * t, y1 + (y2 - y1) * t,
        i === 0 && pinned ? 0 : 1, 3, '#d8cdb4', '#b3a887',
      );
      addParticle(p);
      parts.push(p);
    }
    const links = [];
    for (let i = 0; i < ROPE_LINKS; i += 1) {
      const c = constraint(parts[i], parts[i + 1], dist(parts[i].x, parts[i].y, parts[i + 1].x, parts[i + 1].y), 0.9);
      state.constraints.push(c);
      links.push(c);
    }
    addBody('rope', parts, links, []);
    state.spawned += 1;
    return parts;
  }

  function spawnWheel(x, y, radius = WHEEL_RADIUS) {
    const hub = particle(x, y, 1, 6, '#4a7c9b', '#35617d');
    addParticle(hub);
    const rim = [];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const p = particle(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 1, 5, '#4a7c9b', '#35617d');
      addParticle(p);
      rim.push(p);
    }
    const links = [];
    const link = (a, b, stiff = 1) => {
      const c = constraint(a, b, dist(a.x, a.y, b.x, b.y), stiff);
      state.constraints.push(c);
      links.push(c);
    };
    for (let i = 0; i < 6; i += 1) {
      link(hub, rim[i]);
      link(rim[i], rim[(i + 1) % 6]);
    }
    addBody('wheel', [hub, ...rim], links, []);
    state.spawned += 1;
    return hub;
  }

  function addStar(x, y) {
    const star = { x, y, radius: 22, hit: false };
    state.stars.push(star);
    return star;
  }

  function explode(x, y) {
    const events = 0;
    for (const p of state.particles) {
      if (p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < BOMB_RADIUS && d > 0.01) {
        const force = (1 - d / BOMB_RADIUS) * BOMB_POWER * STEP;
        p.px -= (dx / d) * force;
        p.py -= (dy / d) * force;
      }
    }
    for (let i = 0; i < 26; i += 1) {
      state.bursts.push({
        x, y,
        vx: random.range(-260, 260), vy: random.range(-320, 40),
        life: random.range(0.35, 0.7), age: 0, color: '#f2a541', size: random.range(2, 5),
      });
    }
    return events;
  }

  function bodyAt(x, y, radius = 26) {
    let best = null;
    let bestD = radius;
    for (const body of state.bodies) {
      for (const p of body.parts) {
        const d = dist(x, y, p.x, p.y) + p.radius;
        if (d < bestD) { bestD = d; best = body; }
      }
    }
    return best;
  }

  function clear() {
    state.particles = [];
    state.constraints = [];
    state.bodies = [];
    state.stars = [];
    state.bursts = [];
    state.score = 0;
    state.starsHit = 0;
    state.spawned = 0;
  }

  function step(dt, mouse) {
    const g = GRAVITY * state.gravityMode * dt * dt;
    const wind = state.wind * dt * dt;
    let events = 0;

    // Integrate.
    for (const p of state.particles) {
      if (p.invMass === 0) continue;
      const vx = (p.x - p.px) * DAMPING;
      const vy = (p.y - p.py) * DAMPING;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + wind;
      p.y += vy + g;
    }

    // Mouse grab: a temporary spring between the cursor and the held particle.
    if (mouse && mouse.held) {
      const p = mouse.held;
      const dx = mouse.x - p.x;
      const dy = mouse.y - p.y;
      p.px = p.x - dx * 0.2;
      p.py = p.y - dy * 0.2;
      p.x += dx * 0.2;
      p.y += dy * 0.2;
    }

    // Relax constraints. The sweep runs forward one step and backward the
    // next: a one-direction sweep leans a stack a little the same way every
    // step, and a tall stack walks itself apart.
    const forward = Math.floor(state.time / STEP) % 2 === 0;
    for (let it = 0; it < ITERATIONS; it += 1) {
      const list = forward ? state.constraints : [...state.constraints].reverse();
      for (const c of list) {
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = ((d - c.rest) / d) * c.stiff;
        const w1 = c.a.invMass;
        const w2 = c.b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        const f1 = (w1 / sum) * diff;
        const f2 = (w2 / sum) * diff;
        c.a.x += dx * f1;
        c.a.y += dy * f1;
        c.b.x -= dx * f2;
        c.b.y -= dy * f2;
      }
    }

    // Collisions: floor, walls, balls, solid edges.
    const floor = FIELD.groundY;
    for (const p of state.particles) {
      if (p.invMass === 0) continue;
      if (p.y + p.radius > floor) {
        const vy = p.y - p.py;
        p.y = floor - p.radius;
        p.py = p.y + vy * RESTITUTION;
        p.px = p.x - (p.x - p.px) * 0.92;
        dampRest(p);
        if (Math.abs(vy) > HARD_HIT * STEP) events |= EVENT_HIT;
      }
      if (p.x - p.radius < 0) {
        p.x = p.radius;
        p.px = p.x + (p.x - p.px) * RESTITUTION;
      }
      if (p.x + p.radius > FIELD.width) {
        p.x = FIELD.width - p.radius;
        p.px = p.x + (p.x - p.px) * RESTITUTION;
      }
      if (p.y - p.radius < 0) {
        p.y = p.radius;
        p.py = p.y + (p.y - p.py) * RESTITUTION;
      }
    }
    // Ball-on-ball and ball-on-segment.
    const ps = state.particles;
    // One corner pair is met through several edges (a box's top edge and its
    // side edge share the same corner): count each pair once per step, or the
    // same contact is pushed four times and the stack is launched apart.
    const handled = new Set();
    for (let i = 0; i < ps.length; i += 1) {
      const a = ps[i];
      if (a.radius < 10) continue;
      for (let j = i + 1; j < ps.length; j += 1) {
        const b = ps[j];
        if (b.radius < 10 || a.body === b.body) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        // Keep each ball's velocity: the push is a positional correction,
        // not a launch.
        const avx = a.x - a.px; const avy = a.y - a.py;
        const bvx = b.x - b.px; const bvy = b.y - b.py;
        a.x -= dx * push * (w1 / sum);
        a.y -= dy * push * (w1 / sum);
        b.x += dx * push * (w2 / sum);
        b.y += dy * push * (w2 / sum);
        a.px = a.x - avx;
        a.py = a.y - avy;
        b.px = b.x - bvx;
        b.py = b.y - bvy;
      }
    }
    for (const body of state.bodies) {
      // The body's centre: an edge's outward normal points away from it.
      let cx = 0; let cy = 0;
      for (const p of body.parts) { cx += p.x; cy += p.y; }
      cx /= body.parts.length; cy /= body.parts.length;
      for (const edge of body.solidEdges) {
        const ax = edge.a.x; const ay = edge.a.y;
        const bx = edge.b.x; const by = edge.b.y;
        const ex = bx - ax; const ey = by - ay;
        const len2 = ex * ex + ey * ey || 0.0001;
        const len = Math.sqrt(len2);
        // Outward normal of this edge (away from the body's centre).
        let onx = -ey / len;
        let ony = ex / len;
        const mx = (ax + bx) / 2 - cx;
        const my = (ay + by) / 2 - cy;
        if (onx * mx + ony * my < 0) { onx = -onx; ony = -ony; }
        for (const p of ps) {
          if (p.body === body.id || p.invMass === 0) continue;
          let t = ((p.x - ax) * ex + (p.y - ay) * ey) / len2;
          t = Math.max(0, Math.min(1, t));
          const min = p.radius + 2;
          // Near an edge's end the same two corners meet through two edges
          // (top edge and side edge share the corner): count the pair once,
          // through the first edge, or the side edge shoves the crate sideways.
          if (t <= 0.05 || t >= 0.95) {
            const end = t <= 0.05 ? edge.a : edge.b;
            const key = p.id < end.id ? `${p.id}:${end.id}` : `${end.id}:${p.id}`;
            if (handled.has(key)) continue;
            handled.add(key);
          }
          const ccx = ax + ex * t;
          const ccy = ay + ey * t;
          const dx = p.x - ccx;
          const dy = p.y - ccy;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2);
          // Push along the edge's outward normal when close to the line (the
          // radial direction is noise there), else radially from the closest
          // point. A crate's corner resting on the crate below is pushed
          // straight back up, never sideways through the corner.
          let nx; let ny;
          if (d < 2) {
            nx = onx; ny = ony;
          } else {
            nx = dx / d;
            ny = dy / d;
          }
          const pushDist = min - d;
          // The push is a positional correction, not a velocity: take the
          // velocity from before the push, or the crate is launched upward
          // by its own contact correction.
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          p.x += nx * pushDist;
          p.y += ny * pushDist;
          const vn = vx * nx + vy * ny;
          const vnNew = vn < 0 ? -vn * RESTITUTION : vn;
          const tx = (vx - vn * nx) * 0.8;
          const ty = (vy - vn * ny) * 0.8;
          p.px = p.x - (nx * vnNew + tx);
          p.py = p.y - (ny * vnNew + ty);
          dampRest(p);
        }
      }
    }

    // A segment push can shove a particle below the floor after the first
    // clamp, so clamp the floor and walls once more before moving on.
    for (const p of ps) {
      if (p.invMass === 0) continue;
      if (p.y + p.radius > floor) {
        const vy = p.y - p.py;
        p.y = floor - p.radius;
        p.py = p.y + vy * RESTITUTION;
      }
      if (p.x - p.radius < 0) p.x = p.radius;
      if (p.x + p.radius > FIELD.width) p.x = FIELD.width - p.radius;
    }

    // Stars: a hard hit collects one.
    for (const star of state.stars) {
      if (star.hit) continue;
      for (const p of ps) {
        if (p.invMass === 0) continue;
        const speed = Math.hypot(p.x - p.px, p.y - p.py) / STEP;
        if (speed < HARD_HIT) continue;
        if (dist(p.x, p.y, star.x, star.y) < star.radius + p.radius + 4) {
          star.hit = true;
          state.starsHit += 1;
          state.score += 100;
          events |= EVENT_STAR;
          for (let i = 0; i < 18; i += 1) {
            state.bursts.push({
              x: star.x, y: star.y,
              vx: random.range(-240, 240), vy: random.range(-300, 60),
              life: random.range(0.4, 0.8), age: 0, color: '#f2c94c', size: random.range(2, 5),
            });
          }
          break;
        }
      }
    }

    // Bursts age.
    for (const b of state.bursts) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 500 * dt;
    }
    state.bursts = state.bursts.filter((b) => b.age < b.life);

    state.time += dt;
    return events;
  }

  // ---- preset scenes ----

  function presetTower() {
    clear();
    // A pyramid of crates: each upper crate sits wedged in the gap between
    // two below, so the pile stands until something knocks it down.
    const baseY = FIELD.groundY;
    const s = BOX_SIZE;
    for (let row = 0; row < 4; row += 1) {
      const n = 4 - row;
      for (let i = 0; i < n; i += 1) {
        const x = 640 + (i - (n - 1) / 2) * (s + 2);
        spawnBox(x, baseY - s / 2 - row * (s - 6));
      }
    }
    spawnBall(640, baseY - 4 * (s - 6) - 60, 26);
    addStar(300, 300);
    addStar(980, 260);
    addStar(640, 120);
  }

  function presetBridge() {
    clear();
    // Two cliffs and a deck of beams between them, ropes hanging below.
    spawnRect(150, FIELD.groundY - 60, 120, 120);
    spawnRect(1130, FIELD.groundY - 60, 120, 120);
    const y = 470;
    for (let i = 0; i < 6; i += 1) {
      const x1 = 210 + i * 140;
      spawnBeam(x1, y, x1 + 140, y);
    }
    spawnRope(280, y, 280, y + 90, false);
    spawnRope(1000, y, 1000, y + 90, false);
    spawnBall(280, y - 60, 22);
    spawnBall(640, y - 60, 22, true);
    addStar(640, 330);
    addStar(280, 580);
    addStar(1000, 580);
  }

  function presetDominoes() {
    clear();
    const baseY = FIELD.groundY;
    // Tall thin crates standing in a row; the heavy ball on the left starts the run.
    for (let i = 0; i < 9; i += 1) {
      const x = 300 + i * 80;
      spawnRect(x, baseY - 50, 36, 100);
    }
    spawnBall(170, baseY - 30, 30, true);
    addStar(1080, 420);
    addStar(640, 180);
    addStar(1080, 180);
  }

  function presetCatapult() {
    clear();
    // A beam seesaw resting on a fulcrum crate: drop the heavy ball on the
    // right end and the light ball on the left gets launched at the stars.
    spawnBox(640, FIELD.groundY - 22, 44);
    spawnBeam(500, FIELD.groundY - 56, 780, FIELD.groundY - 56);
    spawnBall(540, FIELD.groundY - 110, 24);
    spawnBall(740, FIELD.groundY - 220, 30, true);
    spawnWheel(200, FIELD.groundY - 30);
    addStar(980, 200);
    addStar(340, 200);
    addStar(640, 100);
  }

  const presets = { tower: presetTower, bridge: presetBridge, dominoes: presetDominoes, catapult: presetCatapult };

  function reset(preset = 'tower') {
    (presets[preset] ?? presetTower)();
  }

  return {
    state,
    step,
    spawnBall, spawnBox, spawnRect, spawnBeam, spawnRope, spawnWheel, addStar,
    explode, bodyAt, removeBody, clear, reset, presets,
  };
}

/** The ball sizes the tool cycles through. */
export { BALL_RADII };
