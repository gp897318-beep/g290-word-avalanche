// The world of WORD AVALANCHE: letters rain from Mount Lexis, Wren catches them in her tray,
// and the pile of missed letters climbs toward THE LEDGE. Pure state and rules here: no drawing,
// no input. A step moves the catcher, drops the letters, banks words and ends the round.

import { AVALANCHE, CATCHER, FIELD, LETTER, LEVEL, PILE, ROUND_SECONDS, SCORE, STEP } from './config.js';
import { RAIN_ALPHABET, WORD_LIST, longestWordFrom } from './words.js';

export const EVENT_WORD = 1;
export const EVENT_MISS = 2;
export const EVENT_SURGE = 4;
export const EVENT_OVER = 8;
export const EVENT_FREEZE = 16;

export const KIND_NORMAL = 'normal';
export const KIND_GOLDEN = 'golden';
export const KIND_FROZEN = 'frozen';

/** How far apart, in pixels, the rain lanes sit. */
const LANE_GAP = 46;
const LANES = Math.floor((FIELD.width - 480) / LANE_GAP);

/** The word the rain is spelling toward: its letters fall next, shuffled with decoys. */
function drawTargetWord(random) {
  return random.pick(WORD_LIST.filter((w) => w.length >= 4 && w.length <= 5));
}

export function createWorld(random) {
  const state = {
    score: 0,
    best: 0,
    timeLeft: ROUND_SECONDS,
    elapsed: 0,
    level: 1,
    /** The catcher tray: { x } plus the letters it holds. */
    catcher: { x: (FIELD.width - CATCHER.width) / 2 },
    tray: [],
    letters: [],
    /** Missed letters piled at the bottom, as characters in pile order. */
    pile: [],
    /** Missed letters since the last surge. */
    avalanche: 0,
    combo: 0,
    bestCombo: 0,
    /** Words banked this round, each { word, points }. */
    wordsMade: [],
    longestWord: '',
    lettersCaught: 0,
    lettersMissed: 0,
    frozenCaught: 0,
    goldenArmed: false,
    freezeLeft: 0,
    surgeFlash: 0,
    /** The big centre text: { text, sub, left, tone }. */
    moment: null,
    over: false,
    overReason: '',
    /** The next word the rain is spelling toward (shown as a hint). */
    targetWord: '',
    /** Letters of the target word still to fall. */
    targetQueue: [],
  };
  let spawnIn = 0.5;
  let surgePending = 0;

  function level() {
    return Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
  }

  function fallSpeed() {
    return Math.min(LETTER.maxSpeed, LETTER.baseSpeed + (state.level - 1) * LETTER.speedPerLevel);
  }

  function spawnInterval() {
    return Math.max(LETTER.minSpawnInterval, LETTER.spawnInterval * Math.pow(0.92, state.level - 1));
  }

  function showMoment(text, sub, tone) {
    state.moment = { text, sub, left: 2.2, tone: tone ?? 'good' };
  }

  function spawnLetter(char, kind, x) {
    const lane = x === undefined ? 250 + random.int(LANES) * LANE_GAP : x;
    state.letters.push({
      char,
      kind: kind ?? KIND_NORMAL,
      x: lane + (LETTER.size / 2 - 4),
      y: -LETTER.size - random.int(40),
      speed: fallSpeed() * (0.85 + random.next() * 0.3),
      wobble: random.next() * Math.PI * 2,
    });
  }

  function refillTarget() {
    state.targetWord = drawTargetWord(random);
    state.targetQueue = random.shuffle(state.targetWord.split(''));
  }

  /** The next falling letter: mostly the next letter of the word the rain is spelling toward. */
  function nextRainLetter() {
    if (state.targetQueue.length === 0) refillTarget();
    if (random.next() < 0.72 && state.targetQueue.length > 0) return state.targetQueue.pop();
    return random.pick(RAIN_ALPHABET);
  }

  function rollKind() {
    const roll = random.next();
    if (roll < LETTER.goldenChance) return KIND_GOLDEN;
    if (roll < LETTER.goldenChance + LETTER.frozenChance) return KIND_FROZEN;
    return KIND_NORMAL;
  }

  function spawnRain() {
    spawnLetter(nextRainLetter(), rollKind());
  }

  function dropSurge() {
    for (let i = 0; i < AVALANCHE.surgeSize; i += 1) spawnLetter(nextRainLetter(), rollKind());
    showMoment('AVALANCHE SURGE!', `${AVALANCHE.surgeSize} letters at once — catch or pile!`, 'bad');
  }

  function missLetter(letter) {
    state.pile.push(letter.char);
    state.lettersMissed += 1;
    state.avalanche += 1;
    if (state.avalanche >= AVALANCHE.perSurge) {
      state.avalanche = 0;
      surgePending += 1;
    }
    if (state.pile.length >= PILE.ledgeCount) {
      state.over = true;
      state.overReason = 'pile';
    }
  }

  function catchLetter(letter) {
    state.lettersCaught += 1;
    if (letter.kind === KIND_FROZEN) {
      state.frozenCaught += 1;
      state.freezeLeft = LETTER.freezeSeconds;
      state.pile.splice(0, Math.min(LETTER.freezeMelts, state.pile.length));
      state.score += SCORE.frozenCatch;
      showMoment('FROZEN!', `The fall holds ${LETTER.freezeSeconds}s · ${LETTER.freezeMelts} pile letters melt · +${SCORE.frozenCatch}`, 'ice');
      return EVENT_FREEZE;
    }
    if (letter.kind === KIND_GOLDEN) {
      state.goldenArmed = true;
      showMoment('GOLDEN LETTER!', 'Your next word pays DOUBLE', 'gold');
    }
    if (state.tray.length < CATCHER.capacity) state.tray.push(letter.char);
    else missLetter(letter);
    return 0;
  }

  /**
   * Bank the best word the tray can spell. Returns the events raised. A tray that spells
   * nothing spills its letters onto the pile instead.
   */
  function bankWord() {
    const word = longestWordFrom(state.tray);
    if (word === null) {
      if (state.tray.length > 0) {
        const spilled = state.tray.length;
        for (const char of state.tray) state.pile.push(char);
        state.tray = [];
        state.combo = 0;
        state.avalanche += Math.min(spilled, 3);
        showMoment('NOT A WORD', `${spilled} letters spill onto the pile — combo lost`, 'bad');
        if (state.pile.length >= PILE.ledgeCount) {
          state.over = true;
          state.overReason = 'pile';
        }
        return EVENT_MISS;
      }
      return 0;
    }
    let points = word.length * word.length * SCORE.perLetterSquared;
    if (word.length >= SCORE.longWordAt) points += SCORE.longWordBonus;
    const multiplier = 1 + Math.min(state.combo, 3);
    points *= multiplier;
    if (state.goldenArmed) {
      points *= 2;
      state.goldenArmed = false;
    }
    state.score += points;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    if (word.length > state.longestWord.length) state.longestWord = word;
    state.wordsMade.push({ word, points });
    // Take the word's letters out of the tray; leftovers stay to build on.
    const remaining = [...state.tray];
    for (const char of word) remaining.splice(remaining.indexOf(char), 1);
    state.tray = remaining;
    const comboText = state.combo > 1 ? ` · COMBO x${state.combo}` : '';
    showMoment(`${word}  +${points}`, `${word.length >= SCORE.longWordAt ? 'LONG WORD BONUS! ' : ''}${word.length} letters${comboText}`, 'good');
    return EVENT_WORD;
  }

  function reset() {
    state.score = 0;
    state.timeLeft = ROUND_SECONDS;
    state.elapsed = 0;
    state.level = 1;
    state.catcher.x = (FIELD.width - CATCHER.width) / 2;
    state.tray = [];
    state.letters = [];
    state.pile = [];
    state.avalanche = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.wordsMade = [];
    state.longestWord = '';
    state.lettersCaught = 0;
    state.lettersMissed = 0;
    state.frozenCaught = 0;
    state.goldenArmed = false;
    state.freezeLeft = 0;
    state.surgeFlash = 0;
    state.moment = null;
    state.over = false;
    state.overReason = '';
    spawnIn = 0.5;
    surgePending = 0;
    refillTarget();
    // A few letters already falling so the first frame is alive.
    for (let i = 0; i < 5; i += 1) {
      spawnLetter(nextRainLetter(), rollKind());
      state.letters[state.letters.length - 1].y = -random.int(200);
    }
  }

  /**
   * Advance the world one fixed step. `move` is -1, 0 or 1 for the catcher; `bank` banks the
   * tray's word; `attract` runs the title-screen demo (letters fall, nothing ends the round).
   * Returns the events raised this step.
   */
  function step(dt, move, bank, attract) {
    let events = 0;
    state.elapsed += dt;
    state.level = level();
    if (state.moment !== null) {
      state.moment.left -= dt;
      if (state.moment.left <= 0) state.moment = null;
    }
    if (state.freezeLeft > 0) state.freezeLeft -= dt;
    if (!attract && !state.over) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.over = true;
        state.overReason = 'time';
      }
    }
    // The catcher slides; the mouse sets its target in main.js through moveTo().
    state.catcher.x = Math.min(
      FIELD.width - 240 - CATCHER.width,
      Math.max(240, state.catcher.x + move * CATCHER.speed * dt),
    );
    if (bank && !state.over) events |= bankWord();
    if (state.over) return events | EVENT_OVER;

    spawnIn -= dt;
    if (spawnIn <= 0) {
      spawnRain();
      spawnIn = spawnInterval() * (0.7 + random.next() * 0.6);
    }
    if (surgePending > 0) {
      surgePending -= 1;
      dropSurge();
      events |= EVENT_SURGE;
    }
    const frozen = state.freezeLeft > 0;
    const trayTop = CATCHER.y;
    const trayLeft = state.catcher.x;
    const trayRight = state.catcher.x + CATCHER.width;
    for (let i = state.letters.length - 1; i >= 0; i -= 1) {
      const letter = state.letters[i];
      if (!frozen) {
        letter.y += letter.speed * dt;
        letter.wobble += dt * 2;
      }
      const cx = letter.x + LETTER.size / 2;
      if (!frozen && letter.y + LETTER.size >= trayTop && letter.y < trayTop + CATCHER.height &&
          cx > trayLeft - 6 && cx < trayRight + 6) {
        state.letters.splice(i, 1);
        events |= catchLetter(letter);
        continue;
      }
      if (letter.y > PILE.ledgeY + 90) {
        state.letters.splice(i, 1);
        if (!attract) {
          missLetter(letter);
          events |= EVENT_MISS;
          if (state.over) return events | EVENT_OVER;
        }
      }
    }
    return events;
  }

  /** Point the catcher at a screen x (mouse control). */
  function moveTo(x) {
    state.catcher.x = Math.min(
      FIELD.width - 240 - CATCHER.width,
      Math.max(240, x - CATCHER.width / 2),
    );
  }

  reset();
  return { state, step, reset, bankWord, moveTo, STEP };
}
