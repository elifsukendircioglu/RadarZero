# RadarZero – Project Report

**Course:** Modern Approaches to Software Development
**Group:** Group 3 · Sıla Kaplan, Elifsu Kendircioğlu
**Repository:** <https://github.com/elifsukendircioglu/RadarZero>

## 1. Introduction

RadarZero is a Battleship game (*Amiral Battı*) that runs in the terminal. The player and the computer each have an 8×8 board with four hidden ships. They take turns firing at coordinates such as `C4`. The first side to sink all of the other side's ships wins.

Our goal was to build a small, complete game with clean and readable code that every team member can explain. We use only Python and its standard library, so the game is easy to install and run on any computer.

## 2. Related work

We looked at three similar Battleship games:

| Game | Good | Not so good for us |
|---|---|---|
| Official Battleship | The well-known classic rules | Adds special commanders and extra powers, so the game gets complex |
| Sea Battle 2 | Online matches and ranks | In-app purchase menus and extra weapons; too much for a quick game |
| BattleShip.ru | Easy to open in a browser | Needs internet, closed-source, few modes |

**Takeaway:** easy access is important, but the classic, simple game is often lost. RadarZero keeps the pure classic rules, needs no internet, account or setup, and has small, readable modules that a beginner can learn from.

## 3. Requirements and scope

### Functional requirements

1. The game creates two 8×8 boards and places 4 ships (lengths 4, 3, 3, 2) at random, with no overlap.
2. The player enters a coordinate (for example `C4` or `c4`). Wrong input shows a clear message and asks again.
3. A shot returns miss, hit or sunk. Firing at the same cell twice is not allowed; the player does not lose the turn.
4. The computer fires at a random cell and never fires at the same cell twice.
5. The game shows both boards side by side, the last shots and how many ships are left.
6. The game ends when all ships of one side are sunk, or when the player types `Q`. The final screen shows the result and the player's accuracy.

### Non-functional requirements

- Runs with Python 3 and no extra packages, on Windows, macOS and Linux.
- Works in terminals without colour or without Unicode (`--no-color`, `--ascii`).
- Code is simple and readable, with short functions and comments.
- The main logic can be checked on its own, without the keyboard or the screen.

### Out of scope (for now)

- Online or two-human multiplayer
- Saving and loading games
- A graphical / web interface (will be discussed in the next presentation)

### Possible extensions (if time allows)

- "Hunter" mode for the computer: after a hit, fire at the neighbouring cells
- Letting the player place their own ships
- Difficulty levels

## 4. Design

### Main parts

```mermaid
flowchart LR
    Player([Player]) -->|types C4| Main[main.py<br/>game flow, input, screen]
    Main -->|shoot, draw| Board[board.py<br/>ships, shots, drawing]
    Main -->|choose_shot| Computer[computer.py<br/>computer's shots]
```

| Module | Responsibility | Main functions |
|---|---|---|
| `board.py` | Ships, placing ships, shooting, sunk check, drawing a board | `place_ships_randomly()`, `shoot(row, col)`, `all_sunk()`, `draw(show_ships)` |
| `computer.py` | Chooses where the computer fires, never the same cell twice | `choose_shot(size)` |
| `main.py` | Reads and checks input, runs the turns, prints the screen | `parse_coordinate(text)`, `ask_player_shot()`, `play_game(...)`, `main()` |

### One turn

1. The screen shows both boards and the last shots.
2. The player enters a coordinate; `parse_coordinate()` turns `C4` into `(2, 3)`.
3. `enemy_board.shoot()` returns `MISS`, `HIT`, `SUNK` or `ALREADY_SHOT`.
4. If all enemy ships are sunk, the player wins.
5. The computer picks a cell with `choose_shot()` and fires at the player's board.
6. If all player ships are sunk, the computer wins. Otherwise the next turn starts.

### Design decisions

- **One-way dependencies.** `board.py` and `computer.py` do not know each other. The computer only gets the board size, so it cannot "cheat" by looking at the ships. Each module can be changed and checked alone.
- **Named result constants.** `shoot()` returns constants such as `HIT` instead of free text, so typos are caught early.
- **No endless loops.** Random placement tries each ship at most 1000 times, then raises an error.
- **A set for used cells.** The computer stores its shots in a `set`, so it never repeats a cell.
- **Input passed as a function.** `play_game()` gets the player's shot from a function. The real game uses `input()`, but a whole game can also be played with a fixed list of shots, without a keyboard.
- **Screen separate from rules.** All printing goes through the `Screen` class in `main.py`. The game rules do not contain colour or frame code.

### Screen

![Game screen](docs/screenshot-game.png)

## 5. Team contributions

_To be completed by 12 January._

## 6. Testing

_To be completed by 12 January._

## 7. AI usage

_To be completed by 12 January._

## 8. Conclusion

_To be completed by 12 January._
