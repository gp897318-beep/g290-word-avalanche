// The screenshot scenes behind ?shot=start|play|play2|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (slide under the
// lowest falling letter, bank the tray when it spells a word), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { CATCHER, FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { longestWordFrom } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const PLAY2_SECONDS = 42;
const END_LIMIT_SECONDS = 300;
const SAMPLE = STEP;
/** Recompute the bank decision only every N steps: the word search is the sim's hot spot. */
const BANK_EVERY = 15;

/** Slide toward the lowest falling letter; bank when the tray spells a word. */
function autopilot(state, bankAt, checkBank) {
  let lowest = null;
  for (const letter of state.letters) {
    if (lowest === null || letter.y > lowest.y) lowest = letter;
  }
  const centre = state.catcher.x + CATCHER.width / 2;
  const target = lowest === null ? FIELD.width / 2 : lowest.x + 17;
  const move = target > centre + 10 ? 1 : target < centre - 10 ? -1 : 0;
  if (!checkBank) return { move, bank: false };
  const word = longestWordFrom(state.tray);
  const bank = word !== null && state.tray.length >= bankAt;
  return { move, bank };
}

/** A careless keeper for the end scene: drifts, banks late, lets the pile climb. */
function carelessPilot(state, checkBank) {
  let lowest = null;
  for (const letter of state.letters) {
    if (lowest === null || letter.y > lowest.y) lowest = letter;
  }
  const centre = state.catcher.x + CATCHER.width / 2;
  const target = lowest === null ? FIELD.width / 2 : lowest.x + 17;
  // Half speed, half attention: the pile wins in the end, as a hurried player loses.
  const move = target > centre + 60 ? 1 : target < centre - 60 ? -1 : 0;
  if (!checkBank) return { move, bank: false };
  const word = longestWordFrom(state.tray);
  const bank = word !== null && state.tray.length >= 7;
  return { move, bank };
}

function runSim(world, seconds, pilot) {
  for (let index = 0; index < seconds / SAMPLE; index += 1) {
    const { move, bank } = pilot(world.state, index % BANK_EVERY === 0);
    if (world.step(SAMPLE, move, bank, false) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play, play2 or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'play2' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runSim(world, PLAY_SECONDS, (state, checkBank) => autopilot(state, 3, checkBank));
    if (world.state.moment === null) {
      world.state.moment = { text: 'KEEP CATCHING!', sub: 'Bank words before the pile climbs', left: 2.2, tone: 'good' };
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'play2') {
    // A surge scene: the keeper banks late, the meter fills, the pile climbs high.
    runSim(world, PLAY2_SECONDS, (state, checkBank) => autopilot(state, 6, checkBank));
    if (world.state.pile.length < 12) {
      for (let i = world.state.pile.length; i < 14; i += 1) world.state.pile.push('X');
    }
    world.state.avalanche = 7;
    world.state.moment = { text: 'AVALANCHE SURGE!', sub: '7 letters at once — catch or pile!', left: 2.2, tone: 'bad' };
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  runSim(world, END_LIMIT_SECONDS, carelessPilot);
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
