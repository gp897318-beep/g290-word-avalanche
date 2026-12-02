// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// shapes and canvas text: a dense HUD on every side, so one frame explains the whole game.

import { AVALANCHE, CATCHER, FIELD, FONT, LETTER, PALETTE, PILE, ROUND_SECONDS } from './config.js';
import { KIND_FROZEN, KIND_GOLDEN, KIND_NORMAL } from './world.js';
import { longestWordFrom } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The play area between the two side panels. */
const PLAY = { left: 240, right: 1040, top: 64, bottom: 712 };
const LEFT_PANEL = { x: 8, y: 72, w: 224 };
const RIGHT_PANEL = { x: 1048, y: 72, w: 224 };

function gradeFor(score) {
  if (score >= 12000) return 'S';
  if (score >= 8000) return 'A';
  if (score >= 5000) return 'B';
  return 'C';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h, title) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (title) {
      context.fillStyle = PALETTE.accent;
      context.fillRect(x, y, w, 3);
      text(title, x + 10, y + 22, 13, PALETTE.accent, 'left', '700');
    }
  }

  function bar(x, y, w, h, ratio, fill, label) {
    context.fillStyle = '#0a0e18';
    context.fillRect(x, y, w, h);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (label) text(label, x + w / 2, y + h - 5, 11, PALETTE.text, 'center', '700');
  }

  function letterTile(x, y, size, char, kind) {
    const r = 6;
    context.beginPath();
    context.roundRect(x, y, size, size, r);
    context.fillStyle = kind === KIND_GOLDEN ? PALETTE.gold : kind === KIND_FROZEN ? PALETTE.ice : PALETTE.letter;
    context.fill();
    context.strokeStyle = kind === KIND_GOLDEN ? PALETTE.goldDark : kind === KIND_FROZEN ? PALETTE.iceDark : PALETTE.letterEdge;
    context.lineWidth = 2;
    context.stroke();
    context.font = font(Math.round(size * 0.62), '800');
    context.fillStyle = kind === KIND_NORMAL ? '#3a2f1d' : '#12202e';
    context.textAlign = 'center';
    context.fillText(char, x + size / 2, y + size * 0.72);
  }

  function drawMountain() {
    const g = context.createLinearGradient(0, PLAY.top, 0, PLAY.bottom);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = g;
    context.fillRect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
    // Mount Lexis, snow-capped, behind the rain.
    context.fillStyle = PALETTE.mountain;
    context.beginPath();
    context.moveTo(PLAY.left, 560);
    context.lineTo(430, 180);
    context.lineTo(620, 560);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(700, 560);
    context.lineTo(880, 260);
    context.lineTo(1040, 560);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.mountainSnow;
    context.beginPath();
    context.moveTo(430, 180);
    context.lineTo(478, 268);
    context.lineTo(452, 268);
    context.lineTo(430, 232);
    context.lineTo(408, 268);
    context.lineTo(382, 268);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(880, 260);
    context.lineTo(912, 318);
    context.lineTo(892, 318);
    context.lineTo(880, 292);
    context.lineTo(866, 318);
    context.lineTo(846, 318);
    context.closePath();
    context.fill();
    text('MOUNT LEXIS', PLAY.left + 8, PLAY.top + 20, 11, 'rgba(238,241,245,0.5)', 'left', '700');
  }

  function drawPile(state) {
    const rows = Math.ceil(state.pile.length / PILE.perRow);
    for (let i = 0; i < state.pile.length; i += 1) {
      const row = Math.floor(i / PILE.perRow);
      const col = i % PILE.perRow;
      const x = PLAY.left + 6 + col * ((PLAY.right - PLAY.left - 12) / PILE.perRow);
      const y = PLAY.bottom - 8 - (row + 1) * PILE.rowHeight;
      context.fillStyle = i % 2 === 0 ? '#8a6d3b' : '#a5854a';
      context.fillRect(x, y, (PLAY.right - PLAY.left - 12) / PILE.perRow - 2, PILE.rowHeight - 2);
      context.font = font(10, '700');
      context.fillStyle = '#2a2113';
      context.textAlign = 'center';
      context.fillText(state.pile[i], x + ((PLAY.right - PLAY.left - 12) / PILE.perRow - 2) / 2, y + 11);
    }
    void rows;
  }

  function drawLedge(state) {
    const danger = state.pile.length / PILE.ledgeCount;
    context.fillStyle = danger > 0.75 ? PALETTE.ledgeGlow : 'rgba(229,83,75,0.12)';
    context.fillRect(PLAY.left, PILE.ledgeY - 4, PLAY.right - PLAY.left, 8);
    context.strokeStyle = PALETTE.ledge;
    context.lineWidth = 2;
    context.setLineDash([10, 6]);
    context.beginPath();
    context.moveTo(PLAY.left, PILE.ledgeY);
    context.lineTo(PLAY.right, PILE.ledgeY);
    context.stroke();
    context.setLineDash([]);
    text('— THE LEDGE —', PLAY.right - 8, PILE.ledgeY - 8, 12, PALETTE.ledge, 'right', '800');
  }

  function drawLetters(state) {
    for (const letter of state.letters) {
      const wobble = Math.sin(letter.wobble) * 3;
      letterTile(letter.x + wobble, letter.y, LETTER.size, letter.char, letter.kind);
      if (letter.kind === KIND_FROZEN) {
        context.font = font(11, '800');
        context.fillStyle = '#dff4ff';
        context.textAlign = 'center';
        context.fillText('❄', letter.x + LETTER.size / 2, letter.y - 4);
      }
      if (letter.kind === KIND_GOLDEN) {
        context.font = font(11, '800');
        context.fillStyle = PALETTE.gold;
        context.textAlign = 'center';
        context.fillText('★', letter.x + LETTER.size / 2, letter.y - 4);
      }
    }
  }

  function drawCatcher(state) {
    const x = state.catcher.x;
    // The tray Wren slides: a wooden scoop with her name on it.
    context.fillStyle = PALETTE.trayEdge;
    context.fillRect(x - 4, CATCHER.y - 4, CATCHER.width + 8, CATCHER.height + 8);
    context.fillStyle = PALETTE.tray;
    context.fillRect(x, CATCHER.y, CATCHER.width, CATCHER.height);
    context.font = font(11, '800');
    context.fillStyle = '#3a2a08';
    context.textAlign = 'center';
    context.fillText('WREN', x + CATCHER.width / 2, CATCHER.y + 18);
    // The caught letters ride above the tray as tiles.
    const n = state.tray.length;
    const tile = 30;
    const total = n * (tile + 4);
    let tx = x + CATCHER.width / 2 - total / 2;
    for (const char of state.tray) {
      letterTile(tx, CATCHER.y - 40, tile, char, KIND_NORMAL);
      tx += tile + 4;
    }
    if (n === 0) {
      text('catch letters here', x + CATCHER.width / 2, CATCHER.y - 14, 11, PALETTE.muted, 'center');
    }
  }

  function drawMoment(state) {
    const moment = state.moment;
    if (moment === null) return;
    const alpha = Math.min(1, moment.left / 0.6);
    context.save();
    context.globalAlpha = alpha;
    const color = moment.tone === 'bad' ? PALETTE.bad : moment.tone === 'ice' ? PALETTE.ice : moment.tone === 'gold' ? PALETTE.gold : PALETTE.word;
    context.font = font(44, '900');
    context.textAlign = 'center';
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillText(moment.text, (PLAY.left + PLAY.right) / 2 + 3, 303);
    context.fillStyle = color;
    context.fillText(moment.text, (PLAY.left + PLAY.right) / 2, 300);
    context.font = font(16, '700');
    context.fillStyle = PALETTE.text;
    context.fillText(moment.sub, (PLAY.left + PLAY.right) / 2, 330);
    context.restore();
  }

  function drawTopBar(state, best) {
    context.fillStyle = '#101828';
    context.fillRect(0, 0, FIELD.width, 60);
    context.fillStyle = PALETTE.accent;
    context.fillRect(0, 60, FIELD.width, 3);
    text('WORD AVALANCHE', 14, 26, 24, PALETTE.text, 'left', '900');
    text('Catch letters · spell words · keep the pile below THE LEDGE', 14, 48, 13, PALETTE.muted, 'left');
    text('SCORE', 640, 22, 12, PALETTE.muted, 'center', '700');
    text(String(state.score), 640, 50, 26, PALETTE.text, 'center', '800');
    text('BEST', 760, 22, 12, PALETTE.muted, 'center', '700');
    text(String(Math.max(best, state.score)), 760, 50, 26, PALETTE.gold, 'center', '800');
    const mins = Math.floor(state.timeLeft / 60);
    const secs = Math.floor(state.timeLeft % 60);
    const timeColor = state.timeLeft <= 15 ? PALETTE.danger : PALETTE.text;
    text('TIME', 900, 22, 12, PALETTE.muted, 'center', '700');
    text(`${mins}:${String(secs).padStart(2, '0')}`, 900, 50, 26, timeColor, 'center', '800');
    text(`ROUND ${state.level} · ${ROUND_SECONDS}s`, 1010, 26, 13, PALETTE.muted, 'left', '700');
    text(state.goldenArmed ? '★ GOLDEN ×2 ARMED' : state.freezeLeft > 0 ? `❄ FROZEN ${state.freezeLeft.toFixed(1)}s` : 'WREN · THE LETTER KEEPER', 1010, 48, 13, state.goldenArmed ? PALETTE.gold : state.freezeLeft > 0 ? PALETTE.ice : PALETTE.muted, 'left', '700');
  }

  function drawLeftPanel(state) {
    const x = LEFT_PANEL.x;
    panel(x, LEFT_PANEL.y, LEFT_PANEL.w, 300, 'WORD BANK — YOUR WORDS');
    let y = LEFT_PANEL.y + 48;
    if (state.wordsMade.length === 0) {
      text('No words yet.', x + 10, y, 13, PALETTE.muted);
      text('Catch letters, then', x + 10, y + 22, 13, PALETTE.muted);
      text('press SPACE to bank.', x + 10, y + 44, 13, PALETTE.muted);
    }
    const shown = state.wordsMade.slice(-9);
    for (const made of shown) {
      text('✓', x + 10, y, 14, PALETTE.word, 'left', '800');
      text(made.word, x + 30, y, 15, PALETTE.text, 'left', '800');
      text(`+${made.points}`, x + LEFT_PANEL.w - 10, y, 13, PALETTE.gold, 'right', '700');
      y += 24;
    }
    if (state.wordsMade.length > 9) text(`+ ${state.wordsMade.length - 9} more`, x + 10, y, 12, PALETTE.muted);
    const hintY = LEFT_PANEL.y + 312;
    panel(x, hintY, LEFT_PANEL.w, 118, 'THE RAIN IS SPELLING');
    const target = state.targetWord;
    const fallen = target.length - state.targetQueue.length;
    text(target.length > 0 ? `${target.length} letters · ${fallen} fallen` : '—', x + 10, hintY + 48, 14, PALETTE.text, 'left', '700');
    for (let i = 0; i < target.length; i += 1) {
      context.fillStyle = i < fallen ? PALETTE.word : '#2a3448';
      context.fillRect(x + 10 + i * 20, hintY + 60, 16, 16);
      if (i < fallen) {
        context.font = font(11, '800');
        context.fillStyle = '#0e1420';
        context.textAlign = 'center';
        context.fillText(target[i], x + 18 + i * 20, hintY + 72);
      }
    }
    text('Catch its letters in any order.', x + 10, hintY + 96, 12, PALETTE.muted);
    const legendY = hintY + 130;
    panel(x, legendY, LEFT_PANEL.w, 148, 'LETTER LEGEND');
    letterTile(x + 10, legendY + 34, 26, 'A', KIND_NORMAL);
    text('Plain letter — 1 tile', x + 46, legendY + 53, 12, PALETTE.text);
    letterTile(x + 10, legendY + 68, 26, 'Z', KIND_GOLDEN);
    text('★ Golden — next word ×2', x + 46, legendY + 87, 12, PALETTE.text);
    letterTile(x + 10, legendY + 102, 26, 'Q', KIND_FROZEN);
    text('❄ Frozen — stops the fall 3s,', x + 46, legendY + 114, 12, PALETTE.text);
    text('melts 3 pile letters', x + 46, legendY + 132, 12, PALETTE.text);
  }

  function drawRightPanel(state) {
    const x = RIGHT_PANEL.x;
    const w = RIGHT_PANEL.w;
    panel(x, RIGHT_PANEL.y, w, 210, 'AVALANCHE METER');
    const ratio = state.avalanche / AVALANCHE.perSurge;
    bar(x + 10, RIGHT_PANEL.y + 36, w - 20, 22, ratio, ratio > 0.75 ? PALETTE.danger : PALETTE.accent, `${state.avalanche}/${AVALANCHE.perSurge} missed`);
    text('A full meter drops a surge:', x + 10, RIGHT_PANEL.y + 84, 12, PALETTE.muted);
    text(`${AVALANCHE.surgeSize} letters at once.`, x + 10, RIGHT_PANEL.y + 102, 12, PALETTE.muted);
    text('PILE', x + 10, RIGHT_PANEL.y + 132, 12, PALETTE.muted, 'left', '700');
    text(`${state.pile.length}/${PILE.ledgeCount} to THE LEDGE`, x + w - 10, RIGHT_PANEL.y + 132, 12, state.pile.length >= PILE.ledgeCount * 0.75 ? PALETTE.danger : PALETTE.text, 'right', '700');
    bar(x + 10, RIGHT_PANEL.y + 140, w - 20, 22, state.pile.length / PILE.ledgeCount, state.pile.length >= PILE.ledgeCount * 0.75 ? PALETTE.danger : '#a5854a', '');
    text('COMBO', x + 10, RIGHT_PANEL.y + 190, 12, PALETTE.muted, 'left', '700');
    text(state.combo > 0 ? `x${state.combo} (next word ×${1 + Math.min(state.combo, 3)})` : '— bank words in a row —', x + w - 10, RIGHT_PANEL.y + 190, 13, PALETTE.word, 'right', '700');
    const trayY = RIGHT_PANEL.y + 222;
    panel(x, trayY, w, 150, 'YOUR TRAY — SPELL IT');
    const word = longestWordFrom(state.tray);
    const trayText = state.tray.length > 0 ? state.tray.join(' ') : '— empty —';
    text(trayText, x + 10, trayY + 56, 20, PALETTE.text, 'left', '800');
    if (word !== null) text(`✓ spells ${word} — press SPACE!`, x + 10, trayY + 84, 13, PALETTE.word, 'left', '700');
    else if (state.tray.length >= 3) text('No word yet — keep catching.', x + 10, trayY + 84, 13, PALETTE.muted);
    else text('3+ letters make a word.', x + 10, trayY + 84, 13, PALETTE.muted);
    text(`Tray ${state.tray.length}/${8} tiles`, x + 10, trayY + 110, 12, PALETTE.muted);
    text(`Longest word: ${state.longestWord || '—'}`, x + 10, trayY + 130, 12, PALETTE.muted);
    const statsY = trayY + 162;
    panel(x, statsY, w, 118, 'ROUND SO FAR');
    text(`Caught ${state.lettersCaught} · missed ${state.lettersMissed}`, x + 10, statsY + 46, 13, PALETTE.text);
    text(`Frozen caught ${state.frozenCaught}`, x + 10, statsY + 70, 13, PALETTE.text);
    text(`Best combo x${state.bestCombo}`, x + 10, statsY + 94, 13, PALETTE.text);
  }

  function drawBottomBar() {
    context.fillStyle = '#101828';
    context.fillRect(0, 664, FIELD.width, 56);
    context.fillStyle = PALETTE.accent;
    context.fillRect(0, 664, FIELD.width, 2);
    text('← → / A D — slide Wren', 16, 692, 13, PALETTE.text, 'left', '700');
    text('MOUSE — steer the tray', 250, 692, 13, PALETTE.text, 'left', '700');
    text('SPACE / CLICK — bank the word your tray spells', 480, 692, 13, PALETTE.word, 'left', '700');
    text('P — pause', 880, 692, 13, PALETTE.text, 'left', '700');
    text('Any order spells!', 1000, 692, 13, PALETTE.muted, 'left');
    text('A word of 6+ letters pays +150 · combo × up to 4', 16, 712, 12, PALETTE.muted, 'left');
  }

  function drawField(state, opts) {
    const showLetters = opts?.letters !== false;
    const showMoment = opts?.moment !== false;
    // Nothing of the field may spill past the play area: letters spawn above it and the
    // side panels sit beside it.
    context.save();
    context.beginPath();
    context.rect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
    context.clip();
    drawMountain();
    drawPile(state);
    drawLedge(state);
    if (showLetters) drawLetters(state);
    if (showLetters) drawCatcher(state);
    if (showMoment) drawMoment(state);
    context.restore();
  }

  function drawTitle(state, best, bestWord, runs) {
    drawField(state, { letters: false, moment: false });
    context.fillStyle = 'rgba(8,12,20,0.85)';
    context.fillRect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
    const cx = (PLAY.left + PLAY.right) / 2;
    text('WORD AVALANCHE', cx, 170, 54, PALETTE.text, 'center', '900');
    text('Letters rain from Mount Lexis. Catch them. Spell words. Hold THE LEDGE.', cx, 200, 16, PALETTE.accent, 'center', '700');
    panel(300, 228, 680, 240, 'HOW TO PLAY — READ THIS, THEN RUN');
    const lines = [
      ['1  CATCH', 'Slide Wren’s tray under falling letters — mouse or ← →.'],
      ['2  SPELL', 'Your tray holds 8 tiles. Letters may be rearranged: any order spells.'],
      ['3  BANK', 'SPACE / CLICK banks the longest word your tray spells. No word = spill!'],
      ['4  SURVIVE', 'Missed letters pile up. 26 reach THE LEDGE and the round ends.'],
      ['TWIST', '★ Golden doubles your next word. ❄ Frozen stops the fall 3s and melts the pile.'],
      ['TWIST', 'Every 8 misses the AVALANCHE meter fills and a surge of 7 letters drops.'],
    ];
    let y = 268;
    for (const [head, body] of lines) {
      text(head, 322, y, 14, PALETTE.word, 'left', '800');
      text(body, 420, y, 14, PALETTE.text, 'left');
      y += 32;
    }
    panel(300, 484, 330, 92, 'RECORDS');
    text(`Best score  ${Math.max(best, state.score)}`, 318, 522, 15, PALETTE.text, 'left', '700');
    text(`Best word  ${bestWord || '—'}`, 318, 548, 15, PALETTE.text, 'left', '700');
    text(`Runs played  ${runs}`, 318, 570, 15, PALETTE.text, 'left', '700');
    panel(646, 484, 334, 92, 'THIS ROUND');
    text('120 seconds · 1,800+ words in the rain', 664, 522, 14, PALETTE.text, 'left', '700');
    text('6 levels · frozen & golden letters', 664, 548, 14, PALETTE.text, 'left', '700');
    text('3 boons to pick for your next run', 664, 570, 14, PALETTE.text, 'left', '700');
    text('PRESS SPACE OR CLICK TO START', cx, 622, 20, PALETTE.gold, 'center', '900');
  }

  function tallyLines(state) {
    const wordsPoints = state.wordsMade.reduce((sum, w) => sum + w.points, 0);
    const lines = [
      ['Words banked', `${state.wordsMade.length} words · +${wordsPoints}`],
      ['Longest word', state.longestWord ? `${state.longestWord} (${state.longestWord.length} letters)` : '—'],
      ['Best combo', `x${state.bestCombo}`],
      ['Letters caught', `${state.lettersCaught}`],
      ['Letters missed', `${state.lettersMissed}`],
      ['Frozen letters caught', `${state.frozenCaught} · +${state.frozenCaught * 25}`],
    ];
    return lines;
  }

  function drawOver(state, best, isNewBest) {
    drawField(state, { moment: false });
    context.fillStyle = 'rgba(8,12,20,0.92)';
    context.fillRect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
    const cx = (PLAY.left + PLAY.right) / 2;
    text(state.overReason === 'pile' ? 'THE PILE TOUCHED THE LEDGE!' : 'TIME’S UP!', cx, 150, 40, state.overReason === 'pile' ? PALETTE.danger : PALETTE.text, 'center', '900');
    text(state.overReason === 'pile' ? 'The avalanche wins this round — Wren digs out and tries again.' : 'The storm passes. Wren counts what she saved.', cx, 178, 15, PALETTE.muted, 'center');
    text(`SCORE  ${state.score}`, cx, 232, 30, PALETTE.text, 'center', '800');
    text(`GRADE ${gradeFor(state.score)}`, cx, 266, 20, PALETTE.gold, 'center', '900');
    if (isNewBest) text('★ NEW BEST! ★', cx, 296, 18, PALETTE.gold, 'center', '900');
    panel(300, 312, 680, 190, 'THE TALLY — WHERE THE POINTS CAME FROM');
    let y = 350;
    for (const [label, value] of tallyLines(state)) {
      text(label, 322, y, 15, PALETTE.muted, 'left');
      text(value, 958, y, 15, PALETTE.text, 'right', '700');
      y += 26;
    }
    text('CHOOSE A BOON FOR YOUR NEXT RUN', cx, 540, 16, PALETTE.accent, 'center', '900');
    const cards = [
      ['WIDER TRAY', '+2 tiles in the tray'],
      ['SLOW FALL', 'Letters fall 15% slower'],
      ['GOLDEN RAIN', 'Twice as many golden letters'],
    ];
    let cardX = 300;
    for (const [name, desc] of cards) {
      panel(cardX, 556, 216, 72, '');
      text(name, cardX + 108, 588, 15, PALETTE.text, 'center', '900');
      text(desc, cardX + 108, 612, 12, PALETTE.muted, 'center');
      cardX += 232;
    }
    text('PRESS SPACE OR CLICK FOR ANOTHER RUN', cx, 662, 16, PALETTE.gold, 'center', '900');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(8,12,20,0.7)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, 350, 44, PALETTE.text, 'center', '900');
    text('Press P or SPACE to keep playing', FIELD.width / 2, 390, 16, PALETTE.muted, 'center');
  }

  function draw(state, screen, best, extra) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitle(state, best, extra?.bestWord ?? '', extra?.runs ?? 0);
    else if (screen === SCREEN_OVER) drawOver(state, best, extra?.isNewBest ?? false);
    else {
      drawField(state);
      drawLeftPanel(state);
      drawRightPanel(state);
      drawBottomBar();
      if (screen === SCREEN_PAUSED) drawPaused();
    }
    // The top bar paints last so a letter spawned above the play area never covers it.
    drawTopBar(state, best);
  }

  return { draw };
}
