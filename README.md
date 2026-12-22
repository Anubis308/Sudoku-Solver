# Sudoku Solver

A Sudoku solver that runs entirely in your browser, written in plain HTML, CSS and JavaScript.

**Demo:** https://anubis308.github.io/Sudoku-Solver/

## Use it

Open the demo, or download the repo and open `index.html`. There is nothing to install or build.

- Type the numbers you know, or press **Example** to load a puzzle.
- Move around the grid with the arrow keys. Numbers that clash turn red.
- Press **Solve**, or Enter while in the grid.
- Tick **Show the steps** to watch the solver work, including the guesses it undoes.

## How it works

The solver uses backtracking: it makes a move, carries on, and undoes the move if it reaches a dead end.

To keep the number of guesses low, it always picks the most restricted choice on the board. That is either the cell with the fewest possible digits, or the digit with the fewest possible places in a row, column or box.

## Files

| File | Contents |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Styling, including dark mode |
| `functionCollection.js` | Sudoku rules and solver |
| `index.js` | Grid input, messages and animation |
