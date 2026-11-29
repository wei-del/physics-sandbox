// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between three screens:
// title, play and paused; collecting all three stars shows the end screen.
//
// ?seed=N fixes the scene. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import {
  BEST_KEY, BALL_RADII, FIELD, GRAVITY_MODES, STEP, TOOL, TOOLS, WIND_MODES,
} from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_STAR } from './physics.js';
import {
  ACTION_CLEAR, ACTION_GRAVITY, ACTION_PAUSE, ACTION_SOUND, ACTION_WIND,
  createInput,
} from './input.js';
import { createSound } from './sound.js';
import { createRenderer, SCREEN_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const PRESETS = [
  { id: 'tower', label: 'Pyramid' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'dominoes', label: 'Dominoes' },
  { id: 'catapult', label: 'Catapult' },
];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const toolbar = document.getElementById('toolbar');
const statusBar = document.getElementById('statusbar');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

const ui = {
  tool: TOOL.GRAB,
  preset: 'tower',
  gravity: 0,
  wind: 0,
  soundOn: true,
  flash: 0,
  flashX: 0,
  flashY: 0,
  preview: null,
  ballSize: 1,
};

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// ---- toolbar ----

function buildToolbar() {
  const group = (id, label) => {
    const span = document.createElement('span');
    span.className = 'group';
    span.textContent = label;
    const div = document.createElement('div');
    div.className = 'group';
    div.id = id;
    div.appendChild(span);
    toolbar.appendChild(div);
    return div;
  };
  const toolsDiv = group('tools', 'Tools');
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.textContent = `${tool.label} ${tool.key}`;
    button.title = tool.hint;
    button.dataset.tool = tool.id;
    button.addEventListener('click', () => {
      ui.tool = tool.id;
      sound.unlock();
      sound.click();
      refreshToolbar();
    });
    toolsDiv.appendChild(button);
  }
  const scenesDiv = group('scenes', 'Scenes');
  for (const preset of PRESETS) {
    const button = document.createElement('button');
    button.textContent = preset.label;
    button.dataset.preset = preset.id;
    button.addEventListener('click', () => {
      ui.preset = preset.id;
      world.reset(preset.id);
      screen = SCREEN_PLAY;
      sound.unlock();
      sound.click();
      refreshToolbar();
      updateHud();
    });
    scenesDiv.appendChild(button);
  }
  const worldDiv = group('world', 'World');
  const gravityBtn = document.createElement('button');
  gravityBtn.id = 'gravity';
  gravityBtn.addEventListener('click', () => cycleGravity());
  worldDiv.appendChild(gravityBtn);
  const windBtn = document.createElement('button');
  windBtn.id = 'wind';
  windBtn.addEventListener('click', () => cycleWind());
  worldDiv.appendChild(windBtn);
  const pauseBtn = document.createElement('button');
  pauseBtn.id = 'pause';
  pauseBtn.textContent = 'Pause';
  pauseBtn.addEventListener('click', () => togglePause());
  worldDiv.appendChild(pauseBtn);
  const clearBtn = document.createElement('button');
  clearBtn.textContent = 'Clear';
  clearBtn.addEventListener('click', () => {
    world.reset(ui.preset);
    screen = SCREEN_PLAY;
    updateHud();
  });
  worldDiv.appendChild(clearBtn);
  const soundBtn = document.createElement('button');
  soundBtn.id = 'sound';
  soundBtn.textContent = 'Sound: on';
  soundBtn.addEventListener('click', () => {
    ui.soundOn = !ui.soundOn;
    sound.setEnabled(ui.soundOn);
    soundBtn.textContent = ui.soundOn ? 'Sound: on' : 'Sound: off';
    if (ui.soundOn) sound.click();
  });
  worldDiv.appendChild(soundBtn);
}

function refreshToolbar() {
  for (const button of toolbar.querySelectorAll('[data-tool]')) {
    button.classList.toggle('active', button.dataset.tool === ui.tool);
  }
  for (const button of toolbar.querySelectorAll('[data-preset]')) {
    button.classList.toggle('active', button.dataset.preset === ui.preset);
  }
  const gravityBtn = document.getElementById('gravity');
  if (gravityBtn) gravityBtn.textContent = GRAVITY_MODES[ui.gravity].label;
  const windBtn = document.getElementById('wind');
  if (windBtn) windBtn.textContent = WIND_MODES[ui.wind].label;
  const pauseBtn = document.getElementById('pause');
  if (pauseBtn) pauseBtn.textContent = screen === SCREEN_PAUSED ? 'Resume' : 'Pause';
}

function cycleGravity() {
  ui.gravity = (ui.gravity + 1) % GRAVITY_MODES.length;
  world.state.gravityMode = GRAVITY_MODES[ui.gravity].g;
  refreshToolbar();
}

function cycleWind() {
  ui.wind = (ui.wind + 1) % WIND_MODES.length;
  world.state.wind = WIND_MODES[ui.wind].w;
  refreshToolbar();
}

function togglePause() {
  if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  refreshToolbar();
}

function updateHud() {
  const state = world.state;
  statusBar.textContent =
    `Score ${state.score}  ·  Stars ${state.starsHit}/3  ·  Best ${best}  ·  ` +
    `${state.bodies.length} parts  ·  ${TOOLS.find((t) => t.id === ui.tool)?.hint ?? ''}`;
}

function runShot(name) {
  buildToolbar();
  refreshToolbar();
  const scene = stageShot(name, world);
  updateHud();
  let painted = 0;
  function paint() {
    renderer.fit();
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  world.reset(ui.preset);
  buildToolbar();
  refreshToolbar();
  updateHud();
  renderer.fit();
  window.addEventListener('resize', () => renderer.fit());

  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    screen = SCREEN_PLAY;
    refreshToolbar();
  }

  function handlePointer() {
    const p = input.pointer;
    // Aim preview for the spawn tools.
    ui.preview = null;
    if (screen === SCREEN_PLAY && !p.down) {
      if (ui.tool === TOOL.BALL) ui.preview = { kind: 'ball', x: p.x, y: p.y, radius: BALL_RADII[ui.ballSize] };
      else if (ui.tool === TOOL.BOX) ui.preview = { kind: 'box', x: p.x, y: p.y };
      else if (ui.tool === TOOL.WHEEL) ui.preview = { kind: 'wheel', x: p.x, y: p.y };
    }
    if (screen === SCREEN_PLAY && p.down && (ui.tool === TOOL.BEAM || ui.tool === TOOL.ROPE)) {
      ui.preview = { kind: ui.tool, x1: p.dragX, y1: p.dragY, x2: p.x, y2: p.y };
    }
    if (!p.justPressed) return;
    sound.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (ui.tool === TOOL.GRAB) {
      // Hold the nearest particle.
      let nearest = null;
      let nearestD = 48;
      for (const part of world.state.particles) {
        const d = Math.hypot(part.x - p.x, part.y - p.y);
        if (d < nearestD) { nearestD = d; nearest = part; }
      }
      input.held = nearest;
      return;
    }
    if (ui.tool === TOOL.BALL) {
      world.spawnBall(p.x, p.y, BALL_RADII[ui.ballSize], false);
      ui.ballSize = (ui.ballSize + 1) % BALL_RADII.length;
      sound.click();
    } else if (ui.tool === TOOL.BOX) {
      world.spawnBox(p.x, p.y);
      sound.click();
    } else if (ui.tool === TOOL.WHEEL) {
      world.spawnWheel(p.x, p.y);
      sound.click();
    } else if (ui.tool === TOOL.BOMB) {
      world.explode(p.x, p.y);
      ui.flash = 1;
      ui.flashX = p.x;
      ui.flashY = p.y;
      sound.boom();
    } else if (ui.tool === TOOL.ERASE) {
      const body = world.bodyAt(p.x, p.y, 30);
      if (body !== null) {
        world.removeBody(body);
        sound.click();
      }
    }
    updateHud();
  }

  function handleRelease() {
    const p = input.pointer;
    if (input.held) {
      input.held = null;
      return;
    }
    if (screen !== SCREEN_PLAY || !p.justReleased || !p.moved) return;
    if (ui.tool === TOOL.BEAM) {
      const len = Math.hypot(p.x - p.dragX, p.y - p.dragY);
      if (len > 20) world.spawnBeam(p.dragX, p.dragY, p.x, p.y);
      sound.click();
    } else if (ui.tool === TOOL.ROPE) {
      const len = Math.hypot(p.x - p.dragX, p.y - p.dragY);
      if (len > 20) world.spawnRope(p.dragX, p.dragY, p.x, p.y, true);
      sound.click();
    }
    updateHud();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_TITLE) startGame();
      else togglePause();
    }
    if (actions & ACTION_CLEAR) {
      world.reset(ui.preset);
      screen = SCREEN_PLAY;
      refreshToolbar();
    }
    if (actions & ACTION_GRAVITY) cycleGravity();
    if (actions & ACTION_WIND) cycleWind();
    if (actions & ACTION_SOUND) {
      ui.soundOn = !ui.soundOn;
      sound.setEnabled(ui.soundOn);
      const soundBtn = document.getElementById('sound');
      if (soundBtn) soundBtn.textContent = ui.soundOn ? 'Sound: on' : 'Sound: off';
    }
    const toolKey = input.takeToolKey();
    if (toolKey !== null) {
      const tool = TOOLS.find((t) => t.key === toolKey);
      if (tool !== undefined) {
        ui.tool = tool.id;
        refreshToolbar();
      }
    }
  }

  function step() {
    const mouse = input.held ? { x: input.pointer.x, y: input.pointer.y, held: input.held } : null;
    const events = world.step(STEP, mouse);
    if (events & EVENT_STAR) {
      sound.pop();
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      if (world.state.starsHit >= 3) screen = SCREEN_END;
      updateHud();
    } else if (events & EVENT_HIT) {
      sound.thud(300);
    }
    if (ui.flash > 0) ui.flash = Math.max(0, ui.flash - 0.04);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handlePointer();
    handleRelease();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        world.step(STEP, null);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY || screen === SCREEN_END) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, ui);
    input.endFrame();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      refreshToolbar();
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
