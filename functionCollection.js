// Sudoku logic only: nothing in this file touches the page.
// A board is an array of size * size numbers, row by row, where 0 means empty.

const EMPTY = 0;

// Share of the removed numbers that an easy puzzle gets back.
const EASY_RESTORED = 0.2;
// Limits on making a hard puzzle: total time (ms), and solver steps per check.
const HARD_TIME = 3000;
const UNIQUE_STEPS = 500;
// Longest time (ms) to spend counting the solutions of a shared puzzle.
const CHECK_TIME = 5000;

// Describes a grid: its box dimensions, its units (the rows, columns and boxes
// that must each hold every number once) and each cell's peers (the cells that
// share a unit with it). Prime sizes can't be split into boxes, so their "box"
// is a single row, which adds no extra rule.
function createShape(size) {
  let boxHeight = Math.floor(Math.sqrt(size));
  while (size % boxHeight !== 0) boxHeight--;
  const boxWidth = size / boxHeight;
  const hasBoxes = boxHeight > 1;

  const rows = [], cols = [], boxes = [];
  for (let i = 0; i < size; i++) {
    rows.push([]);
    cols.push([]);
    boxes.push([]);
  }
  const boxOf = [];
  for (let cell = 0; cell < size * size; cell++) {
    const row = Math.floor(cell / size);
    const col = cell % size;
    boxOf[cell] = Math.floor(row / boxHeight) * boxHeight + Math.floor(col / boxWidth);
    rows[row].push(cell);
    cols[col].push(cell);
    boxes[boxOf[cell]].push(cell);
  }

  const units = hasBoxes ? [...rows, ...cols, ...boxes] : [...rows, ...cols];
  const peers = boxOf.map((box, cell) => {
    const set = new Set([...rows[Math.floor(cell / size)], ...cols[cell % size], ...boxes[box]]);
    set.delete(cell);
    return [...set];
  });

  return { size, boxHeight, boxWidth, hasBoxes, boxOf, units, peers };
}

// Returns the set of cells that clash with another cell.
function findConflicts(board, shape) {
  return new Set(
    board.flatMap((value, cell) =>
      value !== EMPTY && shape.peers[cell].some((peer) => board[peer] === value) ? [cell] : []
    )
  );
}

function countBits(mask) {
  let count = 0;
  for (; mask; mask &= mask - 1) count++;
  return count;
}

// Backtracking solver. Fills `board` in place, yielding { cell, digit, isGuess }
// for each change (digit is EMPTY when a move is undone). A move is a guess when
// there were alternatives to it. Returns true if solved.
// The board must not contain conflicts. If `avoid` is given, that solution is
// skipped, so the search finds a different one or none.
//
// Sets of numbers are stored as bitmasks: bit n - 1 stands for the number n.
function* solveSteps(board, shape, avoid = null) {
  const { size, boxOf, units } = shape;
  const all = 2 ** size - 1;
  const rowUsed = new Array(size).fill(0);
  const colUsed = new Array(size).fill(0);
  const boxUsed = new Array(size).fill(0);

  // Adds the number to its row, column and box, or removes it if already there.
  function toggleUsed(cell, digit) {
    const bit = 1 << (digit - 1);
    rowUsed[Math.floor(cell / size)] ^= bit;
    colUsed[cell % size] ^= bit;
    boxUsed[boxOf[cell]] ^= bit;
  }

  function candidates(cell) {
    return all & ~(rowUsed[Math.floor(cell / size)] | colUsed[cell % size] | boxUsed[boxOf[cell]]);
  }

  // Returns the shortest list of alternative moves, one of which must be right:
  // either all numbers for one cell, or all places for one number in a unit.
  // An empty list means a dead end; null means the board is full.
  function findBestMoves() {
    const free = new Array(board.length).fill(0);
    let bestCell = -1;
    let bestCount = Infinity;
    for (let cell = 0; cell < board.length; cell++) {
      if (board[cell] !== EMPTY) continue;
      free[cell] = candidates(cell);
      const count = countBits(free[cell]);
      if (count === 0) return [];
      if (count < bestCount) {
        bestCell = cell;
        bestCount = count;
      }
    }
    if (bestCell < 0) {
      return avoid !== null && board.every((digit, i) => digit === avoid[i]) ? [] : null;
    }

    let bestUnit = null;
    let bestDigit = 0;
    if (bestCount > 1) {
      const places = new Array(size + 1);
      for (const unit of units) {
        places.fill(0);
        for (const cell of unit) {
          if (board[cell] !== EMPTY) places[board[cell]] = Infinity;
          for (let mask = free[cell]; mask; mask &= mask - 1) {
            places[32 - Math.clz32(mask & -mask)]++;
          }
        }
        for (let digit = 1; digit <= size; digit++) {
          if (places[digit] === 0) return [];
          if (places[digit] < bestCount) {
            bestUnit = unit;
            bestDigit = digit;
            bestCount = places[digit];
          }
        }
      }
    }

    if (bestUnit) {
      const bit = 1 << (bestDigit - 1);
      return bestUnit
        .filter((cell) => free[cell] & bit)
        .map((cell) => ({ cell, digit: bestDigit }));
    }
    const moves = [];
    for (let digit = 1; digit <= size; digit++) {
      if (free[bestCell] & (1 << (digit - 1))) moves.push({ cell: bestCell, digit });
    }
    return moves;
  }

  board.forEach((digit, cell) => {
    if (digit !== EMPTY) toggleUsed(cell, digit);
  });

  // Each entry is a choice point: its alternative moves and how many were tried.
  const stack = [];
  let moves = findBestMoves();
  while (moves !== null) {
    stack.push({ moves, tried: 0 });

    // Make the next untried move, undoing earlier choices that ran out of moves.
    let placed = false;
    while (!placed) {
      if (stack.length === 0) return false;
      const choice = stack[stack.length - 1];
      if (choice.tried > 0) {
        const { cell, digit } = choice.moves[choice.tried - 1];
        toggleUsed(cell, digit);
        board[cell] = EMPTY;
        yield { cell, digit: EMPTY, isGuess: false };
      }
      if (choice.tried < choice.moves.length) {
        const { cell, digit } = choice.moves[choice.tried++];
        toggleUsed(cell, digit);
        board[cell] = digit;
        yield { cell, digit, isGuess: choice.moves.length > 1 };
        placed = true;
      } else {
        stack.pop();
      }
    }
    moves = findBestMoves();
  }
  return true;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Returns a random full, valid board.
function createFullBoard(shape) {
  const { size, boxHeight, boxWidth } = shape;
  // Shuffling lines within a band, and the bands themselves, keeps a grid valid.
  const shuffleLines = (bandSize) => {
    const bands = Array.from({ length: size / bandSize }, (_, band) =>
      shuffle(Array.from({ length: bandSize }, (_, i) => band * bandSize + i))
    );
    return shuffle(bands).flat();
  };
  const rows = shuffleLines(boxHeight);
  const cols = shuffleLines(boxWidth);
  const digits = shuffle(Array.from({ length: size }, (_, i) => i + 1));
  return rows.flatMap((row) =>
    cols.map((col) => {
      const shift = boxWidth * (row % boxHeight) + Math.floor(row / boxHeight);
      return digits[(shift + col) % size];
    })
  );
}

function fits(board, shape, cell, digit) {
  return board[cell] === EMPTY && shape.peers[cell].every((peer) => board[peer] !== digit);
}

// Whether an empty cell's number follows directly from the rest of the board:
// nothing else fits the cell, or the number fits nowhere else in some unit.
function isForced(board, shape, cell, digit) {
  let onlyDigit = true;
  for (let other = 1; other <= shape.size && onlyDigit; other++) {
    if (other !== digit && fits(board, shape, cell, other)) onlyDigit = false;
  }
  return (
    onlyDigit ||
    shape.units.some(
      (unit) => unit.includes(cell) && unit.every((other) => other === cell || !fits(board, shape, other, digit))
    )
  );
}

// Finds out how many solutions a board has. This is a generator so that it can
// run in slices; it returns { count, solution }, where count is 0, 1 or 2 (for
// two or more), or null if the check took longer than CHECK_TIME.
function* checkSolutions(board, shape) {
  if (findConflicts(board, shape).size > 0) return { count: 0, solution: null };
  const deadline = performance.now() + CHECK_TIME;
  let solution = null;
  for (let count = 0; count < 2; count++) {
    const attempt = [...board];
    const steps = solveSteps(attempt, shape, solution);
    let step = steps.next();
    while (!step.done) {
      if (performance.now() > deadline) return { count: null, solution: null };
      yield;
      step = steps.next();
    }
    if (!step.value) return { count, solution };
    solution = attempt;
  }
  return { count: 2, solution };
}

// Whether a puzzle can be solved without ever having to guess.
function isSolvedByLogic(puzzle, shape) {
  for (const { isGuess } of solveSteps([...puzzle], shape)) {
    if (isGuess) return false;
  }
  return true;
}

// Whether a puzzle with one solution still has just one after emptying this cell.
// Also returns false if that would take too long to prove.
function* staysUnique(board, shape, cell) {
  const digit = board[cell];
  const test = [...board];
  test[cell] = EMPTY;
  let stepsLeft = UNIQUE_STEPS;
  for (let other = 1; other <= shape.size; other++) {
    if (other === digit || !fits(test, shape, cell, other)) continue;
    const attempt = [...test];
    attempt[cell] = other;
    const steps = solveSteps(attempt, shape);
    let step = steps.next();
    while (!step.done) {
      if (--stepsLeft < 0) return false;
      yield;
      step = steps.next();
    }
    if (step.value) return false;
  }
  return true;
}

// Creates a random puzzle with exactly one solution. This is a generator so that
// slow puzzles can be made in slices; it returns { puzzle, solution }.
//
// Medium: a number is only removed if it can be worked out directly from what
// is left, so the puzzle never needs a guess. Easy: the same, with some numbers
// put back. Hard: keeps removing numbers for as long as the solution is unique.
function* createPuzzle(shape, level) {
  const deadline = performance.now() + HARD_TIME;
  while (true) {
    const solution = createFullBoard(shape);
    const puzzle = [...solution];
    const removed = [];
    for (const cell of shuffle(solution.keys())) {
      puzzle[cell] = EMPTY;
      if (isForced(puzzle, shape, cell, solution[cell])) removed.push(cell);
      else puzzle[cell] = solution[cell];
      yield;
    }

    if (level === "easy") {
      const restored = Math.ceil(removed.length * EASY_RESTORED);
      for (const cell of removed.slice(0, restored)) puzzle[cell] = solution[cell];
    }
    if (level !== "hard") return { puzzle, solution };

    for (const cell of shuffle(solution.keys())) {
      if (performance.now() > deadline) break;
      if (puzzle[cell] !== EMPTY && (yield* staysUnique(puzzle, shape, cell))) {
        puzzle[cell] = EMPTY;
      }
    }
    // Now and then the result still needs no guess, so try another one.
    if (!isSolvedByLogic(puzzle, shape) || performance.now() > deadline) {
      return { puzzle, solution };
    }
  }
}
