# RadarZero

A terminal-based **Battleship** game (Turkish: *Amiral Battı*) written with the Python standard library only.
Term project for the *Modern Approaches to Software Development* course.

> The game's on-screen text is in Turkish. A Turkish version of this README is in [README.tr.md](README.tr.md).

## Running the game

Python 3.8+ is enough; no extra packages are needed.

```text
cd radarzero
python main.py
```

Coordinate example: `C4` (row letter + column number). Lowercase is accepted too (`c4`). Type `Q` to quit.

| Option | What it does |
|---|---|
| `python main.py --no-color` | Turns colours off (plain text) |
| `python main.py --color` | Forces colours even if the terminal cannot be detected |
| `python main.py --ascii` | Uses `+ - |` instead of box-drawing characters |

If the `NO_COLOR` environment variable is set, colours are turned off automatically. No colours are used when the output is redirected to a file or a pipe either.

## Web version

The `frontend/` folder holds a browser version with the same rules: just double-click `frontend/index.html`, no Python needed. The rules live in `frontend/rules.js`, a JavaScript port of `board.py` and `computer.py`. Details: [frontend/README.md](frontend/README.md).

## Tests

```text
cd radarzero
python -m unittest discover -s tests -v
```

## Files and responsibilities

```text
radarzero/
├── main.py        # Game flow, user input, coordinate parsing, screen layout
├── board.py       # Board, ships, shooting, board drawing, colour palette
├── computer.py    # The computer's choice of where to shoot
├── tests/         # unittest tests (board, computer, main)
├── frontend/      # Web version (HTML/CSS/JS, rules in rules.js)
├── README.md      # This file (English)
├── README.tr.md   # Turkish version of this file
└── docs/
    └── ilk-sunum.md
```

Dependencies point one way only: `main.py` → `board.py` and `computer.py`. `board.py` and `computer.py` do not import each other or `main.py`.

## Rules

- 8×8 board; rows A–H, columns 1–8.
- Fleet: Battleship *Zırhlı* (4), Cruiser *Kruvazör* (3), Submarine *Denizaltı* (3), Destroyer *Muhrip* (2). Ships are placed at random, horizontal or vertical, never overlapping.
- Players take turns firing; the player goes first. A cell cannot be fired at twice (the player does not lose the turn and is asked again).
- The first to sink all of the opponent's ships wins.

| Symbol | Meaning |
|---|---|
| `~` | Sea / unknown cell |
| `G` | Ship (only on your own board) |
| `X` | Hit |
| `O` | Miss |
| `#` | Cell of a sunk ship |

In colour mode the most recent shot is highlighted in reverse video.
