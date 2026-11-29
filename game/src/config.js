// Tumbleworks — a physics sandbox. Every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gravity in px per second squared; verlet uses g * STEP * STEP each step. */
export const GRAVITY = 980;

/** How many times the constraints are relaxed per step. */
export const ITERATIONS = 8;

/** Air drag kept per step (1 = none). */
export const DAMPING = 0.999;

/** Bounce kept on a hard surface hit. */
export const RESTITUTION = 0.25;

/** A hit harder than this speed (px/s) counts for sound and for collecting a star. */
export const HARD_HIT = 260;

export const TOOL = {
  GRAB: 'grab',
  BALL: 'ball',
  BOX: 'box',
  BEAM: 'beam',
  ROPE: 'rope',
  WHEEL: 'wheel',
  BOMB: 'bomb',
  ERASE: 'erase',
};

export const TOOLS = [
  { id: TOOL.GRAB, key: '1', label: 'Grab', hint: 'Drag things around' },
  { id: TOOL.BALL, key: '2', label: 'Ball', hint: 'Click to drop a ball' },
  { id: TOOL.BOX, key: '3', label: 'Box', hint: 'Click to drop a crate' },
  { id: TOOL.BEAM, key: '4', label: 'Beam', hint: 'Drag from one end to the other' },
  { id: TOOL.ROPE, key: '5', label: 'Rope', hint: 'Drag to string a rope' },
  { id: TOOL.WHEEL, key: '6', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: TOOL.BOMB, key: '7', label: 'Bomb', hint: 'Click to blast things apart' },
  { id: TOOL.ERASE, key: '8', label: 'Erase', hint: 'Click a thing to remove it' },
];

export const GRAVITY_MODES = [
  { id: 'earth', label: 'Gravity: Earth', g: 1 },
  { id: 'moon', label: 'Gravity: Moon', g: 0.35 },
  { id: 'zero', label: 'Gravity: Off', g: 0 },
  { id: 'flip', label: 'Gravity: Up', g: -0.8 },
];

export const WIND_MODES = [
  { id: 'calm', label: 'Wind: Calm', w: 0 },
  { id: 'left', label: 'Wind: Left', w: -160 },
  { id: 'right', label: 'Wind: Right', w: 160 },
];

export const PALETTE = {
  skyTop: '#2b3a55',
  skyBottom: '#7d9bbd',
  ground: '#5d7a4a',
  groundTop: '#7ba05b',
  grid: 'rgba(255,255,255,0.05)',
  ball: '#e8a13c',
  ballDark: '#c07f22',
  box: '#c96f4a',
  boxDark: '#a55736',
  beam: '#8a6d3b',
  beamDark: '#6d5529',
  rope: '#d8cdb4',
  wheel: '#4a7c9b',
  wheelDark: '#35617d',
  star: '#f2c94c',
  starDark: '#d9a92c',
  panel: '#20242e',
  panelEdge: '#39415a',
  text: '#eef1f5',
  muted: '#9aa5b8',
  accent: '#f2c94c',
};

/** Ball sizes the spawn tool cycles through, in px radius. */
export const BALL_RADII = [16, 24, 36];

export const BOX_SIZE = 44;
export const WHEEL_RADIUS = 30;
export const ROPE_LINKS = 8;
export const BOMB_RADIUS = 170;
export const BOMB_POWER = 2600;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';
