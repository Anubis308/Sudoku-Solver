// Page behaviour: reads the grid, shows messages and runs the solver.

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

const grid = document.getElementById("grid");
const statusText = document.getElementById("status");
const solveBtn = document.getElementById("solve-btn");
const exampleBtn = document.getElementById("example-btn");
const clearBtn = document.getElementById("clear-btn");
const animateBox = document.getElementById("animate");
const speedSelect = document.getElementById("speed");

const cells = [];
let nextExample = 0;
let timer = null; // set while an animation is running

function buildGrid() {
  for (let row = 0; row < SIZE; row++) {
    const tr = grid.insertRow();
    for (let col = 0; col < SIZE; col++) {
      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.id = `cell-${cells.length}`;
      input.setAttribute("aria-label", `Row ${row + 1}, column ${col + 1}`);
      tr.insertCell().append(input);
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
  const conflicts = findConflicts(getBoard());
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

function handleInput(event) {
  const cell = event.target;
  // Keep only the last valid digit typed; anything else is dropped.
  cell.value = (cell.value.match(/[1-9]/g) || []).pop() || "";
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
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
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
    const [r, c] = moves[event.key].map((n) => (n + SIZE) % SIZE);
    cells[r * SIZE + c].focus();
  }
}

function setRunning(running) {
  cells.forEach((cell) => (cell.readOnly = running));
  exampleBtn.disabled = clearBtn.disabled = animateBox.disabled = running;
  solveBtn.textContent = running ? "Stop" : "Solve";
}

function stopAnimation() {
  clearTimeout(timer);
  timer = null;
  setRunning(false);
}

function animate(board) {
  const steps = solveSteps(board);
  let count = 0;
  setRunning(true);

  function tick() {
    const speed = SPEEDS[speedSelect.value];
    for (let i = 0; i < speed.steps; i++) {
      const { value, done } = steps.next();
      if (done) {
        stopAnimation();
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
    stopAnimation();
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
  const solution = solveSudoku(board);
  if (!solution) {
    showStatus("This puzzle has no solution.", "error");
    return;
  }

  if (animateBox.checked) {
    animate(board);
  } else {
    solution.forEach((digit, i) => {
      if (board[i] === EMPTY) setCell(i, digit, true);
    });
    showStatus("Solved!", "success");
  }
}

function loadBoard(digits, message) {
  cells.forEach((_, i) => setCell(i, Number(digits[i]), false));
  markConflicts();
  showStatus(message);
}

function handleExample() {
  loadBoard(EXAMPLES[nextExample], "Example loaded. Press Solve.");
  nextExample = (nextExample + 1) % EXAMPLES.length;
}

function handleClear() {
  loadBoard("0".repeat(SIZE * SIZE), "");
  cells[0].focus();
}

buildGrid();
grid.addEventListener("input", handleInput);
grid.addEventListener("keydown", handleKeydown);
grid.addEventListener("focusin", (event) => event.target.select());
solveBtn.addEventListener("click", handleSolve);
exampleBtn.addEventListener("click", handleExample);
clearBtn.addEventListener("click", handleClear);
