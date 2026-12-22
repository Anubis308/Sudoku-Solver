// Page behaviour: reads the grid, shows messages and runs the solver.

const MIN_SIZE = 4;
const MAX_SIZE = 25;
const DEFAULT_SIZE = 9;

// Hand-picked 9 × 9 puzzles; other sizes get a random one.
const EXAMPLES = [
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
  "000260701680070090190004500820100040004602900050003028009300074040050036703018000",
  "800000000003600000070090200050007000000045700000100030001000068008500010090000400",
];

// How many solver steps to draw per tick, and the pause between ticks.
const SPEEDS = {
  slow: { steps: 1, delay: 180 },
  normal: { steps: 1, delay: 35 },
  fast: { steps: 12, delay: 16 },
};

// The solver works in slices this long (ms), so the page never freezes.
const SLICE = 12;
// After this long (ms), explain that the search may not finish soon.
const SLOW_AFTER = 10000;

const grid = document.getElementById("grid");
const statusText = document.getElementById("status");
const sizeSelect = document.getElementById("size");
const solveBtn = document.getElementById("solve-btn");
const exampleBtn = document.getElementById("example-btn");
const clearBtn = document.getElementById("clear-btn");
const animateBox = document.getElementById("animate");
const speedSelect = document.getElementById("speed");

const savedBoards = new Map(); // what the user entered, by grid size
let shape;
let cells = [];
let nextExample = 0;
let timer = null; // set while solving or animating

function fillSizes() {
  for (let size = MIN_SIZE; size <= MAX_SIZE; size++) {
    const label = `${size} × ${size}${createShape(size).hasBoxes ? "" : " (no boxes)"}`;
    sizeSelect.add(new Option(label, size, size === DEFAULT_SIZE, size === DEFAULT_SIZE));
  }
}

function buildGrid(size) {
  shape = createShape(size);
  cells = [];
  grid.replaceChildren();
  document.documentElement.style.setProperty("--size", size);

  for (let row = 0; row < size; row++) {
    const tr = grid.insertRow();
    for (let col = 0; col < size; col++) {
      const td = tr.insertCell();
      if (shape.hasBoxes) {
        td.classList.toggle("box-right", (col + 1) % shape.boxWidth === 0 && col + 1 < size);
        td.classList.toggle("box-bottom", (row + 1) % shape.boxHeight === 0 && row + 1 < size);
      }
      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.id = `cell-${cells.length}`;
      input.setAttribute("aria-label", `Row ${row + 1}, column ${col + 1}`);
      td.append(input);
      cells.push(input);
    }
  }
}

function getBoard() {
  return cells.map((cell) => Number(cell.value));
}

function setCell(index, digit, solved) {
  cells[index].value = digit || "";
  cells[index].classList.toggle("solved", solved && digit !== EMPTY);
}

function showStatus(message, type = "") {
  statusText.textContent = message;
  statusText.className = type;
}

// Marks clashing cells and returns how many there are.
function markConflicts() {
  const conflicts = findConflicts(getBoard(), shape);
  cells.forEach((cell, i) => {
    if (conflicts.has(i)) cell.setAttribute("aria-invalid", "true");
    else cell.removeAttribute("aria-invalid");
  });
  return conflicts.size;
}

// Removes the solver's digits, leaving only what the user entered.
function removeSolution() {
  cells.forEach((cell, i) => {
    if (cell.classList.contains("solved")) setCell(i, EMPTY, false);
  });
}

// Returns the valid number in some typed text, or "" if there is none. When the
// whole text isn't valid, the latest digits win: 53 on a 9 × 9 grid becomes 3.
function cleanInput(text) {
  const digits = text.replace(/\D/g, "");
  const isValid = (part) => /^[1-9]/.test(part) && Number(part) <= shape.size;
  for (let start = 0; start < digits.length; start++) {
    if (isValid(digits.slice(start))) return digits.slice(start);
  }
  for (let end = digits.length - 1; end > 0; end--) {
    if (isValid(digits.slice(0, end))) return digits.slice(0, end);
  }
  return "";
}

function handleInput(event) {
  const cell = event.target;
  cell.value = cleanInput(cell.value);
  cell.classList.remove("solved");
  // The puzzle changed, so an earlier solution no longer applies.
  removeSolution();
  if (markConflicts()) {
    showStatus("The highlighted numbers clash.", "error");
  } else {
    showStatus("");
  }
}

function handleKeydown(event) {
  const index = cells.indexOf(event.target);
  if (index < 0) return;
  const { size } = shape;
  const row = Math.floor(index / size);
  const col = index % size;
  const moves = {
    ArrowUp: [row - 1, col],
    ArrowDown: [row + 1, col],
    ArrowLeft: [row, col - 1],
    ArrowRight: [row, col + 1],
  };
  if (event.key === "Enter") {
    if (timer === null) handleSolve();
  } else if (moves[event.key]) {
    event.preventDefault();
    const [r, c] = moves[event.key].map((n) => (n + size) % size);
    cells[r * size + c].focus();
  }
}

function setRunning(running) {
  cells.forEach((cell) => (cell.readOnly = running));
  sizeSelect.disabled = exampleBtn.disabled = clearBtn.disabled = animateBox.disabled = running;
  solveBtn.textContent = running ? "Stop" : "Solve";
}

function stopRunning() {
  clearTimeout(timer);
  timer = null;
  setRunning(false);
}

// Solves the board in slices, then calls onDone with the solution, or null.
function findSolution(board, onDone) {
  const solution = [...board];
  const steps = solveSteps(solution, shape);
  const started = performance.now();

  function work() {
    const sliceEnd = performance.now() + SLICE;
    while (performance.now() < sliceEnd) {
      const { value, done } = steps.next();
      if (done) {
        stopRunning();
        onDone(value ? solution : null);
        return;
      }
    }
    if (timer === null) {
      setRunning(true);
      showStatus("Solving…");
    } else if (performance.now() - started > SLOW_AFTER) {
      showStatus("Still solving. Some large grids can take a very long time.");
    }
    timer = setTimeout(work, 0);
  }

  work();
}

function animate(board) {
  const steps = solveSteps(board, shape);
  let count = 0;
  setRunning(true);

  function tick() {
    const speed = SPEEDS[speedSelect.value];
    for (let i = 0; i < speed.steps; i++) {
      const { value, done } = steps.next();
      if (done) {
        stopRunning();
        showStatus(`Solved in ${count.toLocaleString()} steps.`, "success");
        return;
      }
      count++;
      setCell(value.cell, value.digit, true);
    }
    timer = setTimeout(tick, speed.delay);
  }

  showStatus("Solving…");
  tick();
}

function handleSolve() {
  if (timer !== null) {
    stopRunning();
    removeSolution();
    showStatus("Stopped.");
    return;
  }

  removeSolution();
  if (markConflicts()) {
    showStatus("Fix the highlighted numbers first.", "error");
    return;
  }
  const board = getBoard();
  if (!board.includes(EMPTY)) {
    showStatus("This puzzle is already solved.", "success");
    return;
  }
  findSolution(board, (solution) => {
    if (!solution) {
      showStatus("This puzzle has no solution.", "error");
    } else if (animateBox.checked) {
      animate(board);
    } else {
      solution.forEach((digit, i) => {
        if (board[i] === EMPTY) setCell(i, digit, true);
      });
      showStatus("Solved!", "success");
    }
  });
}

function loadBoard(board, message) {
  board.forEach((digit, i) => setCell(i, digit, false));
  markConflicts();
  showStatus(message);
}

function handleExample() {
  let board;
  if (shape.size === 9) {
    board = [...EXAMPLES[nextExample]].map(Number);
    nextExample = (nextExample + 1) % EXAMPLES.length;
  } else {
    board = createPuzzle(shape);
  }
  loadBoard(board, "Example loaded. Press Solve.");
}

function emptyBoard() {
  return new Array(shape.size ** 2).fill(EMPTY);
}

function handleSizeChange() {
  removeSolution();
  savedBoards.set(shape.size, getBoard());
  buildGrid(Number(sizeSelect.value));
  loadBoard(savedBoards.get(shape.size) || emptyBoard(), "");
}

function handleClear() {
  loadBoard(emptyBoard(), "");
  cells[0].focus();
}

fillSizes();
buildGrid(DEFAULT_SIZE);
sizeSelect.addEventListener("change", handleSizeChange);
grid.addEventListener("input", handleInput);
grid.addEventListener("keydown", handleKeydown);
grid.addEventListener("focusin", (event) => event.target.select());
solveBtn.addEventListener("click", handleSolve);
exampleBtn.addEventListener("click", handleExample);
clearBtn.addEventListener("click", handleClear);
