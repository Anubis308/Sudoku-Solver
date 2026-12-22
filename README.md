# Sudoku

A Sudoku game and solver for grids from 4 × 4 to 25 × 25. It runs entirely in your browser and is written in plain HTML, CSS and JavaScript.

**Demo:** https://anubis308.github.io/Sudoku-Solver/

## Use it

Open the demo, or download the repo and open `index.html`. There is nothing to install or build.

**Play** gives you a new puzzle:

- Pick a size and level, then press **New game**.
- **Notes** (or `N`) turns pencil marks on and off. On grids above 9 × 9, a dot marks cells with notes, and the selected cell's notes are listed above the grid.
- **Hint** (or `H`) fills in the selected cell, or the easiest one to work out next.
- **Show mistakes** marks wrong numbers. Without it, only numbers that clash turn red.
- The timer pauses while you are away from the game.

**Solve** answers a puzzle you enter:

- Type the numbers you know, or press **Example**, then press **Solve** or Enter.
- Tick **Show the steps** to watch the solver work, including the guesses it undoes.

In both tabs:

- Use the arrow keys to move, and type to enter numbers. On a phone, tap a cell to open its number keyboard.
- Press Backspace to erase a number or a cell's notes.
- Undo with `Ctrl+Z` and redo with `Ctrl+Y` (`Cmd` on a Mac), or use the buttons.
- **Copy link** makes a link to the puzzle's starting numbers, without your progress.
- Your puzzles, settings and theme are saved in your browser. Nothing is sent to a server.

## Levels

Every puzzle has exactly one solution.

| Level | What it takes |
| --- | --- |
| Easy | Simple logic, with extra numbers filled in |
| Medium | Simple logic, with fewer numbers to start from |
| Hard | More than simple logic, from 6 × 6 up |

"Simple logic" means there is always a cell with only one possible number, or a number with only one possible place.

## Grid sizes

Boxes are as close to square as the size allows: 6 × 6 uses boxes of 2 rows by 3 columns, and 12 × 12 uses 3 by 4. Prime sizes such as 7 × 7 can't be split into boxes, so only the row and column rules apply.

Large grids can be far harder to solve. The page stays responsive while it works, and you can press **Stop** at any time.

## How the solver works

The solver uses backtracking: it makes a move, carries on, and undoes the move if it reaches a dead end.

To keep the number of guesses low, it always picks the most restricted choice on the board. That is either the cell with the fewest possible digits, or the digit with the fewest possible places in a row, column or box.

## Files

| File | Contents |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Styling, including dark mode |
| `functionCollection.js` | Sudoku rules, solver and puzzle generator |
| `game.js` | Game state, undo history, saving and share links |
| `play.js` | The Play tab |
| `solve.js` | The Solve tab |
| `index.js` | Code shared by both tabs |
