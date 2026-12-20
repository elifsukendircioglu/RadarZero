# RadarZero

A terminal **Battleship** game (Turkish: *Amiral Battı*) on an 8×8 board, written in Python with the standard library only.
Term project for the *Modern Approaches to Software Development* course.

![RadarZero screenshot](docs/screenshot-game.png)

The game's on-screen text is in Turkish.

## Install and run

1. Install **Python 3** (3.8 or newer) from <https://www.python.org/downloads/>.
   On Windows, tick **"Add Python to PATH"** during setup.
2. Check that Python works:
   ```text
   python --version
   ```
   (On macOS/Linux use `python3` instead of `python`.)
3. Download the project:
   ```text
   git clone https://github.com/elifsukendircioglu/RadarZero.git
   cd RadarZero
   ```
   Or click **Code → Download ZIP** on GitHub, unzip it and open a terminal in the folder.
4. Start the game:
   ```text
   python main.py
   ```
5. Press **Enter** to start. Type a coordinate such as `C4` (row letter + column number) and press Enter. Lowercase works too (`c4`). Type `Q` to quit.

No extra packages are needed.

### Options

| Command | What it does |
|---|---|
| `python main.py --no-color` | Turns colours off (plain text) |
| `python main.py --color` | Forces colours even if the terminal cannot be detected |
| `python main.py --ascii` | Uses `+ - |` instead of box-drawing characters |

If the `NO_COLOR` environment variable is set, colours are turned off automatically.

## Rules

- 8×8 board; rows A–H, columns 1–8.
- Fleet: Battleship *Zırhlı* (4), Cruiser *Kruvazör* (3), Submarine *Denizaltı* (3), Destroyer *Muhrip* (2). Ships are placed at random, horizontal or vertical, never overlapping.
- The player and the computer take turns; the player goes first. You cannot fire at the same cell twice (you are asked again and do not lose your turn).
- The first side to sink all of the other side's ships wins.

| Symbol | Meaning |
|---|---|
| `~` | Sea / unknown cell |
| `G` | Ship (only on your own board) |
| `X` | Hit |
| `O` | Miss |
| `#` | Cell of a sunk ship |

## Project structure

```text
RadarZero/
├── main.py         # Game flow, user input, coordinate parsing, screen layout
├── board.py        # Board, ships, shooting, board drawing, colours
├── computer.py     # The computer's choice of where to shoot
├── docs/           # First presentation notes and screenshots
├── presentations/  # Presentation slides
├── README.md
└── Report.md       # Project report
```

`main.py` uses `board.py` and `computer.py`. `board.py` and `computer.py` do not import each other.
