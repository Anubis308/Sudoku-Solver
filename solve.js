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
  const undoBtn = document.getElementById("solve-undo");
  const redoBtn = document.getElementById("solve-redo");
  const linkBtn = document.getElementById("solve-link");
  const padBox = document.getElementById("solve-pad");

  const saved = load("solve") || {};
  const boards = { ...saved.boards }; // what the user entered, by grid size
  const history = createHistory();
  let shape;
  let board; // the user's numbers, without any solution
  let selected = null; // the last cell used, even after a button takes focus
  let typingCell = null; // the cell being typed in, until it loses focus
  let cells = [];
  let nextExample = 0;
  let running = false; // whether the solver or the animation is busy
  let cancel = () => {};

  function emptyBoard() {
    return new Array(shape.size ** 2).fill(EMPTY);
  }

  function showStatus(message, type) {
    setStatus(statusText, message, type);
  }

  // Shows a number in a cell. Solver numbers look different from typed ones.
  function showDigit(index, digit, solved) {
    cells[index].value = digit || "";
    cells[index].classList.toggle("entered", solved && digit !== EMPTY);
  }

  function hasSolution() {
    return cells.some((cell) => cell.classList.contains("entered"));
  }

  function shownBoard() {
    return cells.map((cell) => Number(cell.value));
  }

  // Shows the user's numbers, without any solution, and returns whether they clash.
  function render() {
    board.forEach((digit, i) => showDigit(i, digit, false));
    const conflicts = findConflicts(board, shape);
    markInvalid(cells, conflicts);
    showRelated();
    updateButtons();
    return conflicts.size > 0;
  }

  function showRelated() {
    highlightRelated(cells, shape, shownBoard(), selected);
  }

  function updateButtons() {
    sizeSelect.disabled = exampleBtn.disabled = clearBtn.disabled = running;
    animateBox.disabled = linkBtn.disabled = running;
    undoBtn.disabled = running || !(history.canUndo() || hasSolution());
    redoBtn.disabled = running || !history.canRedo();
    solveBtn.textContent = running ? "Stop" : "Solve";
  }

  function saveBoards() {
    boards[shape.size] = board;
    save("solve", { size: shape.size, boards });
  }

  // Replaces the user's numbers and says if they clash.
  function changeBoard(newBoard, message = "") {
    board = newBoard;
    saveBoards();
    if (render()) showStatus("The highlighted numbers clash.", "error");
    else showStatus(message);
  }

  function setDigit(index, digit) {
    const newBoard = [...board];
    newBoard[index] = digit;
    changeBoard(newBoard);
  }

  function handleInput(event) {
    const index = cells.indexOf(event.target);
    const digit = Number(cleanNumber(event.target.value, shape.size));
    // Typing 1 then 2 to get 12 counts as one change.
    if (digit !== board[index] && typingCell !== index) {
      history.record(board);
      typingCell = index;
    }
    setDigit(index, digit);
  }

  function enterDigit(digit) {
    if (running) return;
    if (selected === null) {
      showStatus("Select a cell first.");
      return;
    }
    typingCell = null;
    if (board[selected] !== digit) history.record(board);
    setDigit(selected, digit);
  }

  function step(direction) {
    if (running) return;
    typingCell = null;
    if (direction === "undo" && hasSolution()) {
      changeBoard(board); // just hides the solution
    } else if (direction === "undo" ? history.canUndo() : history.canRedo()) {
      changeBoard(history[direction](board));
    }
  }

  function handleKeydown(event) {
    if (moveWithArrows(event, cells, shape.size)) return;
    if (event.key === "Enter" && !running) handleSolve();
  }

  function setRunning(value) {
    running = value;
    cells.forEach((cell) => (cell.readOnly = running));
    updateButtons();
  }

  function animate() {
    const steps = solveSteps([...board], shape);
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
        showDigit(value.cell, value.digit, true);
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
      render();
      showStatus("Stopped.");
      return;
    }

    if (render()) {
      showStatus("Fix the highlighted numbers first.", "error");
      return;
    }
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
          animation = animate();
        } else {
          solution.forEach((digit, i) => {
            if (board[i] === EMPTY) showDigit(i, digit, true);
          });
          showRelated();
          updateButtons();
          showStatus("Solved!", "success");
        }
      },
    });
    cancel = () => {
      stopSolving();
      if (animation) animation();
    };
  }

  function setSize(size) {
    shape = createShape(size);
    sizeSelect.value = size;
    selected = null;
    typingCell = null;
    history.clear();
    cells = buildGrid(table, shape);
    buildPad(padBox, size, { onDigit: enterDigit, onErase: () => enterDigit(EMPTY) });
    board = isValidBoard(boards[size], size) ? boards[size] : emptyBoard();
  }

  function handleSizeChange() {
    setSize(Number(sizeSelect.value));
    fitPage(shape.size, padBox);
    changeBoard(board);
  }

  // Replaces all numbers at once, which can be undone.
  function loadBoard(newBoard, message) {
    typingCell = null;
    if (board.some((digit, i) => digit !== newBoard[i])) history.record(board);
    changeBoard(newBoard, message);
  }

  function handleExample() {
    let example;
    if (shape.size === 9) {
      example = [...EXAMPLES[nextExample]].map(Number);
      nextExample = (nextExample + 1) % EXAMPLES.length;
    } else {
      // Medium puzzles take a few milliseconds, so there is no need for slices.
      const steps = createPuzzle(shape, "medium");
      let step = steps.next();
      while (!step.done) step = steps.next();
      example = step.value.puzzle;
    }
    loadBoard(example, "Example loaded. Press Solve.");
  }

  function handleLink() {
    if (board.some((digit) => digit !== EMPTY)) {
      copyLink(createLink(board, shape.size), showStatus);
    } else {
      showStatus("Enter some numbers to share first.");
    }
  }

  fillSizes(sizeSelect);
  sizeSelect.addEventListener("change", handleSizeChange);
  table.addEventListener("input", handleInput);
  table.addEventListener("keydown", handleKeydown);
  table.addEventListener("focusout", () => (typingCell = null));
  table.addEventListener("focusin", (event) => {
    selected = cells.indexOf(event.target);
    event.target.select();
    showRelated();
  });
  solveBtn.addEventListener("click", handleSolve);
  exampleBtn.addEventListener("click", handleExample);
  clearBtn.addEventListener("click", () => loadBoard(emptyBoard(), ""));
  undoBtn.addEventListener("click", () => step("undo"));
  redoBtn.addEventListener("click", () => step("redo"));
  linkBtn.addEventListener("click", handleLink);

  setSize(isValidSize(saved.size) ? saved.size : DEFAULT_SIZE);
  render();

  return {
    show: () => fitPage(shape.size, padBox),
    hide: () => {},
    undo: () => step("undo"),
    redo: () => step("redo"),
    showStatus,
    openShared(newShape, newBoard, message) {
      if (running) handleSolve(); // stops it
      if (newShape.size !== shape.size) {
        setSize(newShape.size);
        fitPage(shape.size, padBox);
      }
      loadBoard(newBoard, message);
    },
  };
}
