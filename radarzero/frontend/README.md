# RadarZero — Web version

The terminal game, fully playable in the browser. The rules are the same as in the Python code: `rules.js` is a line-by-line JavaScript port of `board.py`, `computer.py` and the coordinate parsing in `main.py`. No server, Python or installation is needed; it is a static site.

> The game's on-screen text is in Turkish. A Turkish version of this README is in [README.tr.md](README.tr.md).

## Running it

1. Open the `radarzero/frontend/` folder.
2. Double-click `index.html`. It opens in your default browser (Chrome, Edge, Firefox).

No Python, Node or internet connection is needed. Without internet, only the fonts fall back to the system font.

## Files

```text
frontend/
├── index.html          # Page structure: header, both boards, coordinate box, status, fleet, log, dialogs
├── style.css           # Radar theme, layout (phone/tablet/desktop), animations
├── rules.js            # Game rules: Board, Ship, Computer, parseCoordinate (JS port of the Python code)
├── game.js             # The role of main.py: turn flow, screen, animation, sound, input
├── tests/rules.test.js # Tests for rules.js (mirroring the Python tests)
├── README.md           # This file (English)
└── README.tr.md        # Turkish version of this file
```

## How to play

- Click a cell on the **target radar** (*Hedef radarı*), move with the arrow keys and press Enter, or, as in the terminal, type `C4` into the **target coordinate** box (*Hedef koordinat*) and press *Ateş* (Fire).
- An invalid coordinate shows the same warning as the Python version. If you pick a cell you already fired at, you keep your turn and choose again.
- Result: **Miss** (*Iska*, water rings), **Hit** (*İsabet*, flash), **Ship sunk** (*Gemi Batırıldı*, the ship is highlighted and a notice pops up).
- Then the computer "thinks" and fires at your board; the turn comes back to you.
- The first to sink the whole opposing fleet wins; the end screen shows statistics.

| Control | What it does |
|---|---|
| New Game (*Yeni Oyun*) | Places the ships again at random and restarts the game |
| Quit (*Oyunu Bırak*, or `Q` in the box) | Ends the game and reveals the enemy ships (like `Q` in Python) |
| Pause / Resume (*Duraklat / Devam Et*, `P`) | Freezes timers and animations |
| Sound (*Ses*, `M`) | Turns the Web Audio sound effects on/off (no sound files) |
| Reduce motion (*Hareketi azalt*) | Shortens animations and turns off the radar sweep. On by default if "reduce motion" is enabled in the operating system (`prefers-reduced-motion`) |

## Rules and relation to the Python version

The rules are the same as in the Python game: 8×8 board, A–H / 1–8, fleet Battleship *Zırhlı* (4), Cruiser *Kruvazör* (3), Submarine *Denizaltı* (3), Destroyer *Muhrip* (2); ships placed at random, horizontal or vertical, never overlapping; the player fires first; the computer picks at random among cells it has not fired at yet; the first to sink all of the opponent's ships wins.

| Python | Web |
|---|---|
| `board.py` (`Board`, `Ship`, `shoot`, `place_ships_randomly`) | `rules.js` (`Board`, `Ship`, `shoot`, `placeShipsRandomly`) |
| `computer.py` (`Computer.choose_shot`) | `rules.js` (`Computer.chooseShot`) |
| `main.py` (`parse_coordinate`, `QUIT_WORDS`) | `rules.js` (`parseCoordinate`, `isQuitWord`) |
| `main.py` (`play_game`, `Screen`) | `game.js` |

## Tests

If Node.js is installed (only needed for development, not for playing):

```text
cd radarzero/frontend
node --test
```
