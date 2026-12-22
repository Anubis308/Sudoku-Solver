// The Play tab: new puzzles, notes, hints, mistakes and the timer.

const LEVELS = { easy: "Easy", medium: "Medium", hard: "Hard" };
// Smaller grids can always be solved by simple logic, so they have no hard level.
const MIN_HARD_SIZE = 6;
// Up to this size a cell has room to show its notes.
const MAX_SIZE_WITH_NOTES = 9;
// How long to wait for a possible second digit, in ms.
const SECOND_DIGIT_WAIT = 1000;

function initPlay() {
  const table = document.getElementById("play-grid");
  const sizeSelect = document.getElementById("play-size");
  const levelSelect = document.getElementById("play-level");
  const newBtn = document.getElementById("new-btn");
  const infoText = document.getElementById("play-info");
  const timeText = document.getElementById("play-time");
  const mistakesText = document.getElementById("play-mistakes");
  const statusText = document.getElementById("play-status");
  const notesText = document.getElementById("play-notes");
  const notesBtn = document.getElementById("notes-btn");
  const hintBtn = document.getElementById("hint-btn");
  const mistakesBox = document.getElementById("show-mistakes");
  const confirmDialog = document.getElementById("confirm-dialog");
  const winDialog = document.getElementById("win-dialog");

  let game = null;
  let shape = null;
  let cells = [];
  let selected = null; // the last cell used, even after a button takes focus
  let noteMode = false;
  let creating = false;
  let visible = false;
  let resumedAt = null; // when the timer last started, or null while paused
  let pending = null; // a cell whose typed number may get another digit
  let pendingTimer = null;

  // --- Timer ---

  function elapsed() {
    return game.elapsed + (resumedAt === null ? 0 : performance.now() - resumedAt);
  }

  // Starts or pauses the timer to match what is going on.
  function updateTimer() {
    const running = game !== null && !game.finished && !creating && visible && !document.hidden;
    if (running && resumedAt === null) {
      resumedAt = performance.now();
    } else if (!running && resumedAt !== null) {
      game.elapsed = elapsed();
      resumedAt = null;
    }
    showTime();
  }

  function formatTime(ms) {
    const seconds = Math.floor(ms / 1000);
    const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
    if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
    return parts.map((part) => String(part).padStart(2, "0")).join(":");
  }

  function showTime() {
    timeText.textContent = game ? formatTime(elapsed()) : "";
  }

  // --- Drawing ---

  function render() {
    const locked = creating || game.finished;
    const invalid = findConflicts(game.values, shape);
    if (mistakesBox.checked) {
      game.values.forEach((_, cell) => isWrong(game, cell) && invalid.add(cell));
    }
    cells.forEach((input, cell) => {
      const given = isGiven(game, cell);
      if (cell !== pending) input.value = game.values[cell] || "";
      input.readOnly = given || locked;
      input.classList.toggle("entered", !given);
      input.classList.toggle("selected", cell === selected);
      input.setAttribute("aria-label", cellLabel(cell, given));
      renderNotes(input, cell);
    });
    markInvalid(cells, invalid);

    mistakesText.textContent = mistakesBox.checked ? `Mistakes: ${game.mistakes}` : "";
    notesBtn.setAttribute("aria-pressed", noteMode);
    notesBtn.disabled = hintBtn.disabled = locked;
    newBtn.disabled = creating;
    showNotesList();
  }

  function cellLabel(cell, given) {
    const parts = [positionLabel(cell, shape.size)];
    if (given) parts.push("given");
    const notes = notesOf(game, cell);
    if (notes.length) parts.push(`notes ${notes.join(", ")}`);
    return parts.join(", ");
  }

  function renderNotes(input, cell) {
    const old = input.nextElementSibling;
    if (!game.notes[cell]) {
      if (old) old.remove();
      return;
    }
    const box = old || document.createElement("div");
    box.className = shape.size <= MAX_SIZE_WITH_NOTES ? "notes" : "notes-marker";
    if (shape.size <= MAX_SIZE_WITH_NOTES) {
      box.replaceChildren(
        ...Array.from({ length: shape.size }, (_, i) => {
          const span = document.createElement("span");
          span.textContent = game.notes[cell] & (1 << i) ? i + 1 : "";
          return span;
        })
      );
    }
    if (!old) {
      box.setAttribute("aria-hidden", "true"); // the cell's label lists them
      input.after(box);
    }
  }

  // Cells on large grids only show a marker, so list the selected cell's notes.
  function showNotesList() {
    const notes = selected === null ? [] : notesOf(game, selected);
    notesText.hidden = shape.size <= MAX_SIZE_WITH_NOTES;
    notesText.textContent = notes.length ? `Notes: ${notes.join(", ")}` : "";
  }

  function showStatus(message, type) {
    setStatus(statusText, message, type);
  }

  // --- New game ---

  function newGame() {
    const newShape = createShape(Number(sizeSelect.value));
    const level = levelSelect.value;
    creating = true;
    if (game) {
      updateTimer();
      render();
    }
    runInSlices(createPuzzle(newShape, level), {
      onWait: () => {
        newBtn.disabled = true;
        showStatus("Creating puzzle…");
      },
      onDone: (created) => {
        creating = false;
        shape = newShape;
        game = createGame(shape, level, created);
        selected = null;
        noteMode = false;
        resumedAt = null;
        cells = buildGrid(table, shape);
        infoText.textContent = `${shape.size} × ${shape.size} · ${LEVELS[level]}`;
        if (visible) setPageSize(shape.size);
        showStatus("");
        render();
        updateTimer();
      },
    });
  }

  function handleNewGame() {
    if (game && hasProgress(game)) confirmDialog.showModal();
    else newGame();
  }

  function updateLevels() {
    const hard = levelSelect.querySelector('[value="hard"]');
    hard.disabled = Number(sizeSelect.value) < MIN_HARD_SIZE;
    hard.textContent = hard.disabled ? `Hard (from ${MIN_HARD_SIZE} × ${MIN_HARD_SIZE})` : "Hard";
    if (hard.disabled && levelSelect.value === "hard") levelSelect.value = "medium";
  }

  // --- Playing ---

  function afterMove() {
    render();
    if (game.finished) {
      updateTimer();
      showStatus("Solved!", "success");
      document.getElementById("win-text").textContent =
        `${infoText.textContent} in ${formatTime(game.elapsed)}, with ` +
        `${plural(game.mistakes, "mistake")} and ${plural(game.hints, "hint")}.`;
      winDialog.showModal();
    } else if (!game.values.includes(EMPTY)) {
      showStatus("The grid is full, but some numbers are wrong.", "error");
    } else {
      showStatus("");
    }
  }

  function plural(count, word) {
    return `${count} ${word}${count === 1 ? "" : "s"}`;
  }

  function handleInput(event) {
    const cell = cells.indexOf(event.target);
    clearTimeout(pendingTimer);
    event.target.value = cleanNumber(event.target.value, shape.size);
    pending = cell;
    const digit = Number(event.target.value);
    // On a 16 × 16 grid, 1 may be the start of 12, so give it a moment.
    if (digit !== EMPTY && digit * 10 <= shape.size) {
      pendingTimer = setTimeout(commit, SECOND_DIGIT_WAIT);
    } else {
      commit();
    }
  }

  // Applies the number that was typed into the pending cell.
  function commit() {
    clearTimeout(pendingTimer);
    if (pending === null) return;
    const cell = pending;
    const digit = Number(cells[cell].value);
    pending = null;
    if (!noteMode) {
      placeNumber(game, shape, cell, digit);
    } else if (digit === EMPTY) {
      placeNumber(game, shape, cell, EMPTY);
    } else if (game.values[cell] === EMPTY) {
      toggleNote(game, cell, digit);
    }
    afterMove();
    if (noteMode && digit !== EMPTY && game.values[cell] !== EMPTY) {
      showStatus("Erase the number before adding notes.");
    }
  }

  function handleKeydown(event) {
    const cell = cells.indexOf(event.target);
    if (cell < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (moveWithArrows(event, cells, shape.size)) return;
    if (key === "enter") {
      commit();
    } else if (key === "n") {
      event.preventDefault();
      if (!notesBtn.disabled) toggleNoteMode();
    } else if (key === "h") {
      event.preventDefault();
      if (!hintBtn.disabled) handleHint();
    } else if ((key === "backspace" || key === "delete") && !event.target.value) {
      // Nothing to erase but notes, which the input event wouldn't report.
      if (event.target.readOnly || !game.notes[cell]) return;
      game.notes[cell] = 0;
      afterMove();
    }
  }

  function handleFocus(event) {
    const cell = cells.indexOf(event.target);
    if (cell < 0) return;
    if (selected !== null) cells[selected].classList.remove("selected");
    selected = cell;
    event.target.classList.add("selected");
    event.target.select();
    showNotesList();
  }

  function focusSelected() {
    if (selected !== null) cells[selected].focus();
  }

  function toggleNoteMode() {
    commit();
    noteMode = !noteMode;
    render();
    showStatus(noteMode ? "Notes on: numbers you type are pencil marks." : "Notes off.");
  }

  function handleHint() {
    commit();
    if (game.finished) return;
    selected = giveHint(game, shape, selected);
    afterMove();
    if (!game.finished) focusSelected();
  }

  fillSizes(sizeSelect);
  updateLevels();
  sizeSelect.addEventListener("change", updateLevels);
  newBtn.addEventListener("click", handleNewGame);
  table.addEventListener("input", handleInput);
  table.addEventListener("keydown", handleKeydown);
  table.addEventListener("focusin", handleFocus);
  table.addEventListener("focusout", commit);
  notesBtn.addEventListener("click", () => {
    toggleNoteMode();
    focusSelected();
  });
  hintBtn.addEventListener("click", handleHint);
  mistakesBox.addEventListener("change", () => game && render());
  confirmDialog.addEventListener("close", () => {
    if (confirmDialog.returnValue === "yes") newGame();
    confirmDialog.returnValue = "";
  });
  winDialog.addEventListener("close", () => {
    if (winDialog.returnValue === "new") newGame();
    winDialog.returnValue = "";
  });
  document.addEventListener("visibilitychange", updateTimer);
  setInterval(showTime, 250);
  newGame();

  return {
    show() {
      visible = true;
      if (shape) setPageSize(shape.size);
      updateTimer();
    },
    hide() {
      visible = false;
      updateTimer();
    },
  };
}
