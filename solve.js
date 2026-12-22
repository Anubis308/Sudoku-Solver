// The Solve tab: enter any puzzle and get the answer.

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

// After this long (ms), explain that the search may not finish soon.
const SLOW_AFTER = 10000;

function initSolve() {
  const table = document.getElementById("solve-grid");
  const statusText = document.getElementById("solve-status");
  const sizeSelect = document.getElementById("solve-size");
  const solveBtn = document.getElementById("solve-btn");
  const exampleBtn = document.getElementById("example-btn");
  const clearBtn = document.getElementById("clear-btn");
  const animateBox = document.getElementById("animate");
  const speedSelect = document.getElementById("speed");

  const savedBoards = new Map(); // what the user entered, by grid size
  let shape;
  let cells = [];
  let nextExample = 0;
  let running = false; // whether the solver or the animation is busy
  let cancel = () => {};

  function getBoard() {
    return cells.map((cell) => Number(cell.value));
  }

  function emptyBoard() {
    return new Array(shape.size ** 2).fill(EMPTY);
  }

  function setCell(index, digit, solved) {
    cells[index].value = digit || "";
    cells[index].classList.toggle("entered", solved && digit !== EMPTY);
  }

  function showStatus(message, type) {
    setStatus(statusText, message, type);
  }

  // Marks clashing cells and returns how many there are.
  function markConflicts() {
    const conflicts = findConflicts(getBoard(), shape);
    markInvalid(cells, conflicts);
    return conflicts.size;
  }

  // Removes the solver's digits, leaving only what the user entered.
  function removeSolution() {
    cells.forEach((cell, i) => {
      if (cell.classList.contains("entered")) setCell(i, EMPTY, false);
    });
  }

  function handleInput(event) {
    const cell = event.target;
    cell.value = cleanNumber(cell.value, shape.size);
    cell.classList.remove("entered");
    // The puzzle changed, so an earlier solution no longer applies.
    removeSolution();
    if (markConflicts()) {
      showStatus("The highlighted numbers clash.", "error");
    } else {
      showStatus("");
    }
  }

  function handleKeydown(event) {
    if (moveWithArrows(event, cells, shape.size)) return;
    if (event.key === "Enter" && !running) handleSolve();
  }

  function setRunning(value) {
    running = value;
    cells.forEach((cell) => (cell.readOnly = running));
    sizeSelect.disabled = exampleBtn.disabled = running;
    clearBtn.disabled = animateBox.disabled = running;
    solveBtn.textContent = running ? "Stop" : "Solve";
  }

  function animate(board) {
    const steps = solveSteps(board, shape);
    let count = 0;
    let timer;

    function tick() {
      const speed = SPEEDS[speedSelect.value];
      for (let i = 0; i < speed.steps; i++) {
        const { value, done } = steps.next();
        if (done) {
          setRunning(false);
          showStatus(`Solved in ${count.toLocaleString()} steps.`, "success");
          return;
        }
        count++;
        setCell(value.cell, value.digit, true);
      }
      timer = setTimeout(tick, speed.delay);
    }

    setRunning(true);
    showStatus("Solving…");
    tick();
    return () => clearTimeout(timer);
  }

  function handleSolve() {
    if (running) {
      cancel();
      setRunning(false);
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

    // Solve a copy first, so an unsolvable puzzle never changes the grid.
    const solution = [...board];
    let animation = null;
    const stopSolving = runInSlices(solveSteps(solution, shape), {
      onWait: (waited) => {
        if (!running) setRunning(true);
        showStatus(
          waited > SLOW_AFTER
            ? "Still solving. Some large grids can take a very long time."
            : "Solving…"
        );
      },
      onDone: (solved) => {
        setRunning(false);
        if (!solved) {
          showStatus("This puzzle has no solution.", "error");
        } else if (animateBox.checked) {
          animation = animate(board);
        } else {
          solution.forEach((digit, i) => {
            if (board[i] === EMPTY) setCell(i, digit, true);
          });
          showStatus("Solved!", "success");
        }
      },
    });
    cancel = () => {
      stopSolving();
      if (animation) animation();
    };
  }

  function loadBoard(board, message) {
    board.forEach((digit, i) => setCell(i, digit, false));
    markConflicts();
    showStatus(message);
  }

  function setSize(size) {
    shape = createShape(size);
    cells = buildGrid(table, shape);
  }

  function handleSizeChange() {
    removeSolution();
    savedBoards.set(shape.size, getBoard());
    setSize(Number(sizeSelect.value));
    setPageSize(shape.size);
    loadBoard(savedBoards.get(shape.size) || emptyBoard(), "");
  }

  function handleExample() {
    let board;
    if (shape.size === 9) {
      board = [...EXAMPLES[nextExample]].map(Number);
      nextExample = (nextExample + 1) % EXAMPLES.length;
    } else {
      // Medium puzzles take a few milliseconds, so there is no need for slices.
      const steps = createPuzzle(shape, "medium");
      let step = steps.next();
      while (!step.done) step = steps.next();
      board = step.value.puzzle;
    }
    loadBoard(board, "Example loaded. Press Solve.");
  }

  function handleClear() {
    loadBoard(emptyBoard(), "");
    cells[0].focus();
  }

  fillSizes(sizeSelect);
  setSize(DEFAULT_SIZE);
  sizeSelect.addEventListener("change", handleSizeChange);
  table.addEventListener("input", handleInput);
  table.addEventListener("keydown", handleKeydown);
  table.addEventListener("focusin", (event) => event.target.select());
  solveBtn.addEventListener("click", handleSolve);
  exampleBtn.addEventListener("click", handleExample);
  clearBtn.addEventListener("click", handleClear);

  return {
    show: () => setPageSize(shape.size),
    hide: () => {},
  };
}
