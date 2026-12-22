// Game state, undo history, saving and share links. Nothing here touches the page.

const MIN_SIZE = 4;
const MAX_SIZE = 25;
const MAX_UNDO = 500;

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

// Whether some loaded data is a complete, consistent game.
function isValidGame(game) {
  if (!game || !isValidSize(game.size)) return false;
  const { size, givens, values, solution, notes } = game;
  const isCount = (n) => Number.isFinite(n) && n >= 0;
  return (
    isValidBoard(givens, size) &&
    isValidBoard(values, size) &&
    isValidBoard(solution, size) &&
    Array.isArray(notes) &&
    notes.length === size * size &&
    notes.every((mask) => Number.isInteger(mask) && mask >= 0 && mask < 2 ** size) &&
    !solution.includes(EMPTY) &&
    findConflicts(solution, createShape(size)).size === 0 &&
    givens.every((digit, i) => digit === EMPTY || (digit === solution[i] && digit === values[i])) &&
    typeof game.level === "string" &&
    [game.elapsed, game.mistakes, game.hints].every(isCount) &&
    typeof game.finished === "boolean"
  );
}

function isValidSize(size) {
  return Number.isInteger(size) && size >= MIN_SIZE && size <= MAX_SIZE;
}

function isValidBoard(board, size) {
  return (
    Array.isArray(board) &&
    board.length === size * size &&
    board.every((digit) => Number.isInteger(digit) && digit >= EMPTY && digit <= size)
  );
}

// --- Undo history ---

// Remembers states so they can be undone and redone. States must not be changed
// after they are handed over.
function createHistory() {
  let past = [];
  let future = [];
  return {
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    // Call with the state from before a change.
    record(state) {
      past.push(state);
      if (past.length > MAX_UNDO) past.shift();
      future = [];
    },
    // Both take the current state and return the one to go to.
    undo(current) {
      future.push(current);
      return past.pop();
    },
    redo(current) {
      past.push(current);
      return future.pop();
    },
    clear() {
      past = [];
      future = [];
    },
  };
}

// --- Saving in this browser ---

// Storage can be blocked or full. The game still works then, it just isn't saved.
function save(key, value) {
  try {
    localStorage.setItem(`sudoku-${key}`, JSON.stringify(value));
  } catch {}
}

// Returns null if nothing usable was saved.
function load(key) {
  try {
    return JSON.parse(localStorage.getItem(`sudoku-${key}`));
  } catch {
    return null;
  }
}

// --- Share links ---

// A link ends in #puzzle=SIZE-CELLS, with one character per cell: 0 for empty,
// then 1-9 and a-p for 1 to 25.
function createLink(board, size) {
  const digits = board.map((digit) => digit.toString(36)).join("");
  return `${location.href.split("#")[0]}#puzzle=${size}-${digits}`;
}

// Returns { size, board }, or null if the link doesn't hold a valid puzzle.
function parseLink(hash) {
  const match = /^#puzzle=(\d+)-([0-9a-p]+)$/i.exec(hash);
  if (!match) return null;
  const size = Number(match[1]);
  const board = [...match[2]].map((digit) => parseInt(digit, 36));
  return isValidSize(size) && isValidBoard(board, size) ? { size, board } : null;
}
