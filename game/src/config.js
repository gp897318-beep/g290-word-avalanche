// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// WORD AVALANCHE: letters rain from Mount Lexis. Wren the Letter Keeper catches them in her
// tray, spells words from the caught letters, and keeps the pile below THE LEDGE.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the pile can end it sooner. */
export const ROUND_SECONDS = 120;

/** The catcher tray Wren slides along the bottom of the play area. */
export const CATCHER = {
  width: 150,
  height: 26,
  y: 592,
  speed: 620,
  /** How many caught letters the tray holds before it is full. */
  capacity: 8,
};

/** Falling letters: size, speeds, spawn pacing, and the pile they feed when missed. */
export const LETTER = {
  size: 34,
  baseSpeed: 105,
  speedPerLevel: 16,
  maxSpeed: 300,
  spawnInterval: 0.62,
  minSpawnInterval: 0.3,
  /** A golden letter doubles the next word banked. A frozen letter freezes the fall. */
  goldenChance: 0.07,
  frozenChance: 0.09,
  /** Seconds a caught frozen letter holds every falling letter still. */
  freezeSeconds: 3,
  /** Pile letters a caught frozen letter melts away. */
  freezeMelts: 3,
};

/** The pile of missed letters at the bottom of the play area. */
export const PILE = {
  /** Letters in the pile when it touches THE LEDGE and the round ends. */
  ledgeCount: 26,
  /** Letters per row of the drawn pile. */
  perRow: 26,
  /** Height of one pile row, in pixels. */
  rowHeight: 15,
  /** The y of THE LEDGE line the pile must not reach. */
  ledgeY: 560,
};

/** The avalanche meter: every missed letter raises it; a full meter drops a surge. */
export const AVALANCHE = {
  /** Missed letters that fill the meter and trigger a surge. */
  perSurge: 8,
  /** Extra letters a surge drops at once. */
  surgeSize: 7,
};

/** Scoring: a banked word of length n pays n*n*10, times the combo multiplier. */
export const SCORE = {
  perLetterSquared: 10,
  /** A word of 6+ letters pays this bonus on top. */
  longWordBonus: 150,
  longWordAt: 6,
  /** A frozen letter caught pays this, a golden letter doubles the next word. */
  frozenCatch: 25,
};

/** Seconds of play per level; fall speed and spawn rate stop growing at the last level. */
export const LEVEL = { seconds: 18, max: 6 };

export const PALETTE = {
  backdrop: '#0e1420',
  skyTop: '#1b2a4a',
  skyBottom: '#0e1420',
  mountain: '#233656',
  mountainSnow: '#dfe9f5',
  ledge: '#e5534b',
  ledgeGlow: 'rgba(229,83,75,0.25)',
  panel: '#1a2233',
  panelEdge: '#31405e',
  text: '#eef1f5',
  muted: '#93a0b8',
  gold: '#f2c94c',
  goldDark: '#8a6d1d',
  ice: '#7fd4ff',
  iceDark: '#1d5a80',
  letter: '#f5f0e1',
  letterEdge: '#3a2f1d',
  tray: '#c98f2e',
  trayEdge: '#8a5f14',
  word: '#8be28b',
  bad: '#ff7a6e',
  accent: '#ffb347',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-avalanche.best';
/** Where the best word is kept between visits (this browser only). */
export const BEST_WORD_KEY = 'word-avalanche.best-word';
/** Where the run count is kept between visits (this browser only). */
export const RUNS_KEY = 'word-avalanche.runs';
