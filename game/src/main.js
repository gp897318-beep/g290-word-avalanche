// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the rain. ?shot=start|play|play2|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, BEST_WORD_KEY, FIELD, RUNS_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WORD } from './world.js';
import { ACTION_BANK, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readNumber(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function readText(key) {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function save(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): records then last this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game = {
    get state() {
      return scene.screen;
    },
    get player() {
      return world.state.catcher;
    },
    get score() {
      return world.state.score;
    },
    debugEnd() {},
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { bestWord: 'BRAVE', runs: 19 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let mouseX = null;
  const input = createInput(canvas, (fraction) => {
    mouseX = fraction * FIELD.width;
  });
  let screen = SCREEN_TITLE;
  let best = readNumber(BEST_KEY);
  let bestWord = readText(BEST_WORD_KEY);
  let runs = readNumber(RUNS_KEY);
  let isNewBest = false;
  let accumulator = 0;
  let last = performance.now();
  /** A bank press taken this frame, spent by the next world step. */
  let pendingBank = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each word.
  function announce(message) {
    status.textContent = message;
  }

  // The screenshot and playtest hook: the live state, the catcher and the score.
  const game = {
    get state() {
      return screen;
    },
    get player() {
      return world.state.catcher;
    },
    get score() {
      return world.state.score;
    },
    debugEnd() {
      world.state.timeLeft = 0.001;
    },
  };
  window.__game = game;

  function startGame() {
    world.reset();
    accumulator = 0;
    isNewBest = false;
    screen = SCREEN_PLAY;
    announce('Playing. Catch letters, spell words, keep the pile below the ledge.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    runs += 1;
    save(RUNS_KEY, runs);
    if (world.state.score > best) {
      best = world.state.score;
      isNewBest = true;
      save(BEST_KEY, best);
    }
    if (world.state.longestWord.length > bestWord.length) {
      bestWord = world.state.longestWord;
      save(BEST_WORD_KEY, bestWord);
    }
    announce(`Round over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_BANK && screen === SCREEN_PLAY) pendingBank = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, false, true);
      return;
    }
    if (mouseX !== null) world.moveTo(mouseX);
    const bank = pendingBank;
    pendingBank = false;
    const events = world.step(STEP, input.direction(), bank, false);
    if (events & EVENT_WORD) {
      const lastWord = world.state.wordsMade[world.state.wordsMade.length - 1];
      if (lastWord) announce(`${lastWord.word} banked for ${lastWord.points} points.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { bestWord, runs, isNewBest });
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Word Avalanche. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
