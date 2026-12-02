// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const TOTAL_LAPS = 3;
export const COUNTDOWN_SECONDS = 3;

export const TRACK = {
  halfWidth: 46,
  sampleStep: 8,
  checkpoints: [0.25, 0.5, 0.75],
};

export const CAR = {
  length: 36,
  width: 19,
  engine: 340,
  brake: 420,
  reverseMax: 90,
  drag: 0.55,
  offTrackDrag: 2.6,
  offTrackMax: 150,
  grip: 9,
  driftGrip: 2.2,
  steerRate: 2.9,
  maxSpeed: 430,
  scrapeLoss: 0.55,
};

export const RIVAL = {
  count: 3,
  maxSpeed: 395,
  latAccel: 5200,
  rubberBand: 0.09,
};

export const PALETTE = {
  grass: '#2e5d33',
  grassDark: '#274e2c',
  asphalt: '#3a3f47',
  asphaltEdge: '#eef1f5',
  kerbRed: '#d64541',
  kerbWhite: '#f2f2f2',
  centerLine: '#cfd6df',
  player: '#29b6f6',
  playerStripe: '#ffffff',
  rivalA: '#ec407a',
  rivalB: '#ffa726',
  rivalC: '#9ccc65',
  tire: '#14161a',
  panel: 'rgba(12,16,22,0.78)',
  text: '#eef1f5',
  muted: '#a7b0bf',
  accent: '#ffd54f',
  go: '#66bb6a',
  stop: '#ef5350',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total race time (milliseconds) is kept between visits (this browser only). */
export const BEST_KEY = 'apex-ribbon.best';
