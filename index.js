// Shared page code: what both tabs use, and switching between them.

const MIN_SIZE = 4;
const MAX_SIZE = 25;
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

// Lets the page grow wider for large grids.
function setPageSize(size) {
  document.documentElement.style.setProperty("--page-size", size);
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

function initTabs(views) {
  const tabs = [...document.querySelectorAll('[role="tab"]')];

  function select(chosen) {
    for (const tab of tabs) {
      const isChosen = tab === chosen;
      tab.setAttribute("aria-selected", isChosen);
      tab.tabIndex = isChosen ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !isChosen;
      if (!isChosen) views[tab.id].hide();
    }
    views[chosen.id].show();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const other = tabs[(i + 1) % tabs.length]; // there are only two
      select(other);
      other.focus();
    });
  });
  select(tabs[0]);
}

initTabs({ "play-tab": initPlay(), "solve-tab": initSolve() });
