// TUMBLEWORKS tuning: every number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 636 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PHYS = {
  gravity: 1500,
  airDrag: 0.999,
  groundFriction: 0.86,
  wallFriction: 0.9,
  bounce: 0.25,
  solverIterations: 12,
  substeps: 2,
  maxParticles: 900,
  maxConstraints: 1600,
};

export const PART = {
  beamLength: 150,
  plankLength: 120,
  boxSize: 46,
  ballRadius: 18,
  wheelRadius: 26,
  ropeLinks: 7,
  ropeLink: 20,
  springLength: 90,
  snapRadius: 30,
};

export const CHAOS = {
  breakPoints: 25,
  impactPoints: 5,
  topplePoints: 40,
  targetPoints: 60,
};

export const PALETTE = {
  skyTop: '#2b1d4e',
  skyMid: '#b34a6e',
  skyLow: '#ff9a5c',
  sun: '#ffd97a',
  cloud: 'rgba(255, 214, 180, 0.55)',
  hillFar: '#5c3a63',
  hillNear: '#3d2b52',
  ground: '#6b4a2f',
  groundTop: '#8a6a3f',
  grass: '#7fae4e',
  wood: '#c98f4e',
  woodDark: '#a06c33',
  woodLight: '#e0aa6a',
  metal: '#7d8aa0',
  metalDark: '#55627a',
  metalLight: '#aab8cc',
  rope: '#d8c49a',
  spring: '#e8e8f0',
  rubber: '#2e2e38',
  ball: '#ff5d5d',
  bomb: '#26262e',
  fuse: '#ffb347',
  fan: '#4fc3f7',
  anchor: '#8b93a3',
  panel: 'rgba(24, 20, 44, 0.88)',
  panelEdge: '#4a3f7a',
  text: '#fff6e8',
  muted: '#c9b8d8',
  accent: '#ffd23f',
  danger: '#ff5d5d',
  good: '#7be495',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_HEAVY = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best chaos score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';
