# Sudoku Solver

A Sudoku solver for grids from 4 × 4 to 25 × 25 that runs entirely in your browser, written in plain HTML, CSS and JavaScript.

**Demo:** https://anubis308.github.io/Sudoku-Solver/

## Use it

Open the demo, or download the repo and open `index.html`. There is nothing to install or build.

- Pick a grid size. It starts at 9 × 9.
- Type the numbers you know, or press **Example** to load a puzzle.
- Move around the grid with the arrow keys. Numbers that clash turn red.
- Press **Solve**, or Enter while in the grid.
- Tick **Show the steps** to watch the solver work, including the guesses it undoes.

## Grid sizes

Boxes are as close to square as the size allows: 6 × 6 uses boxes of 2 rows by 3 columns, and 12 × 12 uses 3 by 4. Prime sizes such as 7 × 7 can't be split into boxes, so only the row and column rules apply.

Large grids can be far harder to solve. The page stays responsive while it works, and you can press **Stop** at any time.

## How it works

The solver uses backtracking: it makes a move, carries on, and undoes the move if it reaches a dead end.

To keep the number of guesses low, it always picks the most restricted choice on the board. That is either the cell with the fewest possible digits, or the digit with the fewest possible places in a row, column or box.

## Files

| File | Contents |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Styling, including dark mode |
| `functionCollection.js` | Sudoku rules, solver and puzzle generator |
| `index.js` | Grid input, messages and animation |
