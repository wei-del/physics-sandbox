// Paints the world: sky, grid, ground, stars, bodies, bursts, and the aim
// preview. The canvas is the 1280x720 logical field scaled to the window;
// the toolbar and overlays are DOM, above it.
import { FIELD, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    // Size the canvas to its stage, keeping the 16:9 field: the toolbar and
    // the status bar take their own room above and below it.
    const stage = canvas.parentElement;
    const availW = stage?.clientWidth ?? window.innerWidth;
    const availH = stage?.clientHeight ?? window.innerHeight;
    const scale = Math.min(availW / FIELD.width, availH / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }

  function drawStar(cx, cy, r, color, dark) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const x = cx + Math.cos(angle) * rad;
      const y = cy + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = dark;
    ctx.stroke();
  }

  function drawBody(body) {
    const parts = body.parts;
    if (body.kind === 'ball') {
      const p = parts[0];
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.dark;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x - p.radius * 0.3, p.y - p.radius * 0.3, p.radius * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
      return;
    }
    if (body.kind === 'box') {
      ctx.beginPath();
      ctx.moveTo(parts[0].x, parts[0].y);
      for (let i = 1; i < 4; i += 1) ctx.lineTo(parts[i].x, parts[i].y);
      ctx.closePath();
      ctx.fillStyle = parts[0].color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = parts[0].dark;
      ctx.stroke();
      // A nail in each corner and a cross, so a crate reads as a crate.
      ctx.beginPath();
      ctx.moveTo(parts[0].x, parts[0].y);
      ctx.lineTo(parts[2].x, parts[2].y);
      ctx.moveTo(parts[1].x, parts[1].y);
      ctx.lineTo(parts[3].x, parts[3].y);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.stroke();
      return;
    }
    if (body.kind === 'beam') {
      ctx.beginPath();
      ctx.moveTo(parts[0].x, parts[0].y);
      ctx.lineTo(parts[1].x, parts[1].y);
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = parts[0].dark;
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.strokeStyle = parts[0].color;
      ctx.stroke();
      return;
    }
    if (body.kind === 'rope') {
      ctx.beginPath();
      ctx.moveTo(parts[0].x, parts[0].y);
      for (let i = 1; i < parts.length; i += 1) ctx.lineTo(parts[i].x, parts[i].y);
      ctx.lineWidth = 3;
      ctx.strokeStyle = parts[0].color;
      ctx.stroke();
      return;
    }
    if (body.kind === 'wheel') {
      const hub = parts[0];
      const rim = parts.slice(1);
      ctx.beginPath();
      ctx.arc(hub.x, hub.y, 30, 0, Math.PI * 2);
      ctx.fillStyle = hub.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = hub.dark;
      ctx.stroke();
      ctx.beginPath();
      for (const p of rim) {
        ctx.moveTo(hub.x, hub.y);
        ctx.lineTo(p.x, p.y);
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = hub.dark;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hub.x, hub.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = hub.dark;
      ctx.fill();
    }
  }

  function draw(state, screen, ui) {
    const scale = canvas.width / FIELD.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Grid.
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.groundY);
    }
    for (let y = 0; y <= FIELD.groundY; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
    }
    ctx.stroke();
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
    // Stars (targets), gently pulsing until collected.
    const pulse = 1 + Math.sin(state.time * 3) * 0.08;
    for (const star of state.stars) {
      if (star.hit) continue;
      drawStar(star.x, star.y, star.radius * pulse, PALETTE.star, PALETTE.starDark);
    }
    // Bodies.
    for (const body of state.bodies) drawBody(body);
    // Bursts.
    for (const b of state.bursts) {
      ctx.globalAlpha = Math.max(0, 1 - b.age / b.life);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
    }
    ctx.globalAlpha = 1;
    // Bomb flash.
    if (ui.flash > 0) {
      ctx.globalAlpha = Math.min(0.5, ui.flash);
      ctx.beginPath();
      ctx.arc(ui.flashX, ui.flashY, (1 - ui.flash) * 200 + 20, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb347';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Aim preview for the spawn tools.
    if (ui.preview) {
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = PALETTE.text;
      ctx.lineWidth = 2;
      if (ui.preview.kind === 'ball') {
        ctx.beginPath();
        ctx.arc(ui.preview.x, ui.preview.y, ui.preview.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (ui.preview.kind === 'box') {
        ctx.strokeRect(ui.preview.x - 22, ui.preview.y - 22, 44, 44);
      } else if (ui.preview.kind === 'wheel') {
        ctx.beginPath();
        ctx.arc(ui.preview.x, ui.preview.y, 30, 0, Math.PI * 2);
        ctx.stroke();
      } else if (ui.preview.kind === 'beam' || ui.preview.kind === 'rope') {
        ctx.beginPath();
        ctx.moveTo(ui.preview.x1, ui.preview.y1);
        ctx.lineTo(ui.preview.x2, ui.preview.y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // Title text on the canvas, so the staged start shot carries it.
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(16,20,28,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 84px ${FONT}`;
      ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 300);
      ctx.font = `400 26px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('Build it. Break it. Collect all three stars.', FIELD.width / 2, 350);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 20px ${FONT}`;
      ctx.fillText('Pick a tool, drop parts, press Space to play — or just start bombing.', FIELD.width / 2, 390);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(16,20,28,0.5)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 56px ${FONT}`;
      ctx.fillText('Paused', FIELD.width / 2, FIELD.height / 2);
    }
    if (screen === SCREEN_END) {
      ctx.fillStyle = 'rgba(16,20,28,0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 56px ${FONT}`;
      ctx.fillText('All three stars!', FIELD.width / 2, 300);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 26px ${FONT}`;
      ctx.fillText(`Score ${state.score} — build another scene and go again.`, FIELD.width / 2, 350);
    }
  }

  return { draw, fit };
}
