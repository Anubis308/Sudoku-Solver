// Sudoku logic only: nothing in this file touches the page.
// A board is an array of 81 numbers, row by row, where 0 means empty.

const SIZE = 9;
const EMPTY = 0;

// The 27 groups (rows, columns, boxes) that must each hold 1-9 exactly once.
const UNITS = [];
for (let i = 0; i < SIZE; i++) {
  const row = [], col = [], box = [];
  for (let j = 0; j < SIZE; j++) {
    row.push(i * SIZE + j);
    col.push(j * SIZE + i);
    box.push((Math.floor(i / 3) * 3 + Math.floor(j / 3)) * SIZE + (i % 3) * 3 + (j % 3));
  }
  UNITS.push(row, col, box);
}

// For each cell, every other cell that shares a unit with it.
const PEERS = Array.from({ length: SIZE * SIZE }, (_, cell) => {
  const peers = new Set(UNITS.filter((unit) => unit.includes(cell)).flat());
  peers.delete(cell);
  return [...peers];
});

// Returns the set of cells that clash with another cell.
function findConflicts(board) {
  return new Set(
    board.flatMap((value, cell) =>
      value !== EMPTY && PEERS[cell].some((peer) => board[peer] === value) ? [cell] : []
    )
  );
}

function canPlace(board, cell, digit) {
  return board[cell] === EMPTY && PEERS[cell].every((peer) => board[peer] !== digit);
}

// Returns the shortest list of alternative moves, one of which must be right:
// either all digits for one cell, or all places for one digit in a unit.
// An empty list means a dead end; null means the board is full.
function findBestMoves(board) {
  let best = null;

  for (let cell = 0; cell < board.length; cell++) {
    if (board[cell] !== EMPTY) continue;
    const moves = [];
    for (let digit = 1; digit <= SIZE; digit++) {
      if (canPlace(board, cell, digit)) moves.push({ cell, digit });
    }
    if (best === null || moves.length < best.length) best = moves;
    if (best.length <= 1) return best;
  }
  if (best === null) return null;

  for (const unit of UNITS) {
    for (let digit = 1; digit <= SIZE; digit++) {
      if (unit.some((cell) => board[cell] === digit)) continue;
      const moves = unit
        .filter((cell) => canPlace(board, cell, digit))
        .map((cell) => ({ cell, digit }));
      if (moves.length < best.length) best = moves;
      if (best.length <= 1) return best;
    }
  }
  return best;
}

// Backtracking solver. Fills `board` in place, yielding { cell, digit } for each
// change (digit is EMPTY when a guess is undone). Returns true if solved.
function* solveSteps(board) {
  const moves = findBestMoves(board);
  if (moves === null) return true;

  for (const { cell, digit } of moves) {
    board[cell] = digit;
    yield { cell, digit };
    if (yield* solveSteps(board)) return true;
    board[cell] = EMPTY;
    yield { cell, digit: EMPTY };
  }
  return false;
}

// Returns a solved copy of the board, or null if there is no solution.
function solveSudoku(board) {
  if (findConflicts(board).size > 0) return null;
  const copy = [...board];
  const steps = solveSteps(copy);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value ? copy : null;
}
