// Shared page code: what both tabs use, and switching between them.

const DEFAULT_SIZE = 9;

// Long work runs in slices of this many ms, so the page never freezes.
const SLICE = 12;

// Runs a generator to the end in slices, then calls onDone with its result.
// Calls onWait with the time spent so far (ms) after each unfinished slice.
// Returns a function that cancels the work.
function runInSlices(steps, { onWait, onDone }) {
  const started = performance.now();
  let timer;

  function work() {
    const sliceEnd = performance.now() + SLICE;
    while (performance.now() < sliceEnd) {
      const { value, done } = steps.next();
      if (done) {
        onDone(value);
        return;
      }
    }
    onWait(performance.now() - started);
    timer = setTimeout(work, 0);
  }

  work();
  return () => clearTimeout(timer);
}

function fillSizes(select) {
  for (let size = MIN_SIZE; size <= MAX_SIZE; size++) {
    const label = `${size} × ${size}${createShape(size).hasBoxes ? "" : " (no boxes)"}`;
    select.add(new Option(label, size, size === DEFAULT_SIZE, size === DEFAULT_SIZE));
  }
}

function positionLabel(cell, size) {
  return `Row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}`;
}

// Fills the table with empty cells and returns their inputs.
function buildGrid(table, shape) {
  const { size, boxWidth, boxHeight, hasBoxes } = shape;
  const cells = [];
  table.replaceChildren();
  table.style.setProperty("--size", size);

  for (let row = 0; row < size; row++) {
    const tr = table.insertRow();
    for (let col = 0; col < size; col++) {
      const td = tr.insertCell();
      if (hasBoxes) {
        td.classList.toggle("box-right", (col + 1) % boxWidth === 0 && col + 1 < size);
        td.classList.toggle("box-bottom", (row + 1) % boxHeight === 0 && row + 1 < size);
      }
      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "off";
      input.setAttribute("aria-label", positionLabel(cells.length, size));
      td.append(input);
      cells.push(input);
    }
  }
  return cells;
}

// Lets the page grow wider for large grids, and keeps cells that get the focus
// clear of a bar at the top of the screen.
function fitPage(size, barHeight = 0) {
  const { style } = document.documentElement;
  style.setProperty("--page-size", size);
  style.scrollPaddingTop = `${barHeight}px`;
}

// Tapping a cell can drop the selection made when it got the focus. Selecting
// its number again means that typing replaces it.
function selectText(target) {
  if (target.matches("input")) target.select();
}

// Lets a button work without taking the focus from the selected cell, which
// would close the phone's keyboard.
function keepCellFocused(button) {
  button.addEventListener("mousedown", (event) => event.preventDefault());
}

// When a phone's keyboard opens, scrolls so the whole grid is above it, or at
// least the selected cell if the grid doesn't fit.
function makeRoomForKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  let height = viewport.height;
  viewport.addEventListener("resize", () => {
    // Smaller changes come from the browser's own toolbars.
    const opened = height - viewport.height > 100;
    height = viewport.height;
    const cell = document.activeElement;
    const grid = cell.closest(".grid-scroll");
    if (!opened || !grid) return;
    const barHeight = parseFloat(document.documentElement.style.scrollPaddingTop);
    if (grid.offsetHeight + barHeight <= height) grid.scrollIntoView({ block: "start" });
    else cell.scrollIntoView({ block: "center", inline: "nearest" });
  });
}

// Shades the cells that share a unit with the selected one, and marks the cells
// that hold the same number.
function highlightRelated(cells, shape, board, selected) {
  const peers = new Set(selected === null ? [] : shape.peers[selected]);
  const digit = selected === null ? EMPTY : board[selected];
  cells.forEach((cell, i) => {
    cell.classList.toggle("selected", i === selected);
    cell.classList.toggle("related", peers.has(i));
    cell.classList.toggle("same", digit !== EMPTY && i !== selected && board[i] === digit);
  });
}

function setStatus(element, message, type = "") {
  element.textContent = message;
  element.className = `status ${type}`;
}

function markInvalid(cells, invalid) {
  cells.forEach((cell, i) => {
    if (invalid.has(i)) cell.setAttribute("aria-invalid", "true");
    else cell.removeAttribute("aria-invalid");
  });
}

// Returns the valid number in some typed text, or "" if there is none. When the
// whole text isn't valid, the latest digits win: 53 on a 9 × 9 grid becomes 3.
function cleanNumber(text, size) {
  const digits = text.replace(/\D/g, "");
  const isValid = (part) => /^[1-9]/.test(part) && Number(part) <= size;
  for (let start = 0; start < digits.length; start++) {
    if (isValid(digits.slice(start))) return digits.slice(start);
  }
  for (let end = digits.length - 1; end > 0; end--) {
    if (isValid(digits.slice(0, end))) return digits.slice(0, end);
  }
  return "";
}

// Moves the focus if an arrow key was pressed, and returns whether it was.
function moveWithArrows(event, cells, size) {
  const index = cells.indexOf(event.target);
  const row = Math.floor(index / size);
  const col = index % size;
  const targets = {
    ArrowUp: [row - 1, col],
    ArrowDown: [row + 1, col],
    ArrowLeft: [row, col - 1],
    ArrowRight: [row, col + 1],
  };
  if (index < 0 || !targets[event.key]) return false;
  event.preventDefault();
  const [r, c] = targets[event.key].map((n) => (n + size) % size);
  cells[r * size + c].focus();
  return true;
}

async function copyLink(link, showStatus) {
  try {
    await navigator.clipboard.writeText(link);
    showStatus("Link copied.", "success");
  } catch {
    // The browser doesn't allow copying, so let the user do it.
    const input = document.getElementById("link-text");
    input.value = link;
    document.getElementById("link-dialog").showModal();
    input.select();
  }
}

// Returns an object to switch tabs with, and to find the current one.
function initTabs(views) {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  let current;

  function select(name) {
    current = name;
    for (const tab of tabs) {
      const isChosen = tab.id === `${name}-tab`;
      tab.setAttribute("aria-selected", isChosen);
      tab.tabIndex = isChosen ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !isChosen;
    }
    for (const other in views) if (other !== name) views[other].hide();
    views[name].show();
    save("tab", name);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab.id.replace("-tab", "")));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const other = tabs[(i + 1) % tabs.length]; // there are only two
      other.click();
      other.focus();
    });
  });
  return { select, currentView: () => views[current] };
}

// Opens the puzzle in the page address, if there is one: in Play if it has one
// solution, otherwise in Solve with an explanation.
function openLink() {
  if (!location.hash.startsWith("#puzzle=")) return;
  const shared = parseLink(location.hash);
  // Drop the puzzle from the address, so a reload keeps the player's progress.
  history.replaceState(null, "", location.href.split("#")[0]);
  if (!shared) {
    tabs.currentView().showStatus("That puzzle link is broken or incomplete.", "error");
    return;
  }

  const shape = createShape(shared.size);
  runInSlices(checkSolutions(shared.board, shape), {
    onWait: () => tabs.currentView().showStatus("Checking the shared puzzle…"),
    onDone: ({ count, solution }) => {
      tabs.currentView().showStatus("");
      if (count === 1 && shared.board.includes(EMPTY)) {
        tabs.select("play");
        views.play.openShared(shape, shared.board, solution);
        return;
      }
      const reasons = {
        0: "This shared puzzle has no solution.",
        1: "This shared puzzle is already solved.",
        2: "This shared puzzle has more than one solution, so it opened here.",
      };
      tabs.select("solve");
      views.solve.openShared(
        shape,
        shared.board,
        reasons[count] || "This shared puzzle took too long to check, so it opened here."
      );
    },
  });
}

function handleShortcuts(event) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  if (document.querySelector("dialog[open]")) return;
  const key = event.key.toLowerCase();
  if (key === "z" || key === "y") {
    event.preventDefault();
    const view = tabs.currentView();
    if (key === "y" || event.shiftKey) view.redo();
    else view.undo();
  }
}

// The saved theme is applied in index.html, before the page is drawn.
function initTheme() {
  const select = document.getElementById("theme");
  select.value = document.documentElement.dataset.theme || "auto";
  select.addEventListener("change", () => {
    if (select.value === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = select.value;
    save("theme", select.value);
  });
}

const views = { play: initPlay(), solve: initSolve() };
const tabs = initTabs(views);
initTheme();
makeRoomForKeyboard();
tabs.select(load("tab") === "solve" ? "solve" : "play");
document.addEventListener("keydown", handleShortcuts);
window.addEventListener("hashchange", openLink);
openLink();
