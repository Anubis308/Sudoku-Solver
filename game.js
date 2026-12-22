// Rules of play: the state of one game, with nothing that touches the page.

// `givens`, `values` and `solution` are boards. `notes` holds one bitmask per
// cell, where bit n - 1 stands for the number n.
function createGame(shape, level, { puzzle, solution }) {
  return {
    size: shape.size,
    level,
    givens: puzzle,
    values: [...puzzle],
    solution,
    notes: new Array(puzzle.length).fill(0),
    elapsed: 0, // ms
    mistakes: 0,
    hints: 0,
    finished: false,
  };
}

function isGiven(game, cell) {
  return game.givens[cell] !== EMPTY;
}

function isWrong(game, cell) {
  return game.values[cell] !== EMPTY && game.values[cell] !== game.solution[cell];
}

function hasProgress(game) {
  return (
    !game.finished &&
    (game.values.some((value, cell) => value !== game.givens[cell]) || game.notes.some(Boolean))
  );
}

// Enters a number (or EMPTY to erase), and removes it from related notes.
function placeNumber(game, shape, cell, digit) {
  if (game.values[cell] === digit) return;
  game.values[cell] = digit;
  if (digit !== EMPTY) {
    game.notes[cell] = 0;
    for (const peer of shape.peers[cell]) game.notes[peer] &= ~(1 << (digit - 1));
    if (isWrong(game, cell)) game.mistakes++;
  }
  game.finished = game.values.every((value, i) => value === game.solution[i]);
}

function toggleNote(game, cell, digit) {
  game.notes[cell] ^= 1 << (digit - 1);
}

function notesOf(game, cell) {
  return Array.from({ length: game.size }, (_, i) => i + 1).filter(
    (digit) => game.notes[cell] & (1 << (digit - 1))
  );
}

// Fills in one right number and returns its cell: the preferred cell if it needs
// one, otherwise the cell that is easiest to work out next.
function giveHint(game, shape, preferred) {
  let cell = preferred;
  if (cell === null || game.values[cell] === game.solution[cell]) {
    const correct = game.values.map((value, i) => (value === game.solution[i] ? value : EMPTY));
    cell = solveSteps(correct, shape).next().value.cell;
  }
  placeNumber(game, shape, cell, game.solution[cell]);
  game.hints++;
  return cell;
}
