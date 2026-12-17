"""Board model for RadarZero: ships, shooting and text rendering.

This module only knows about one board. It does not read user input and it
does not import main.py or computer.py, so it can be tested on its own.
"""

import random
import re

BOARD_SIZE = 8
ROW_LABELS = "ABCDEFGH"

# The fleet as (name shown to the player, length) pairs.
# 4 ships / 12 cells keeps a game on an 8x8 board reasonably short.
FLEET = [
    ("Zırhlı", 4),
    ("Kruvazör", 3),
    ("Denizaltı", 3),
    ("Muhrip", 2),
]

# Possible results of Board.shoot(). Using named constants instead of bare
# strings avoids typos and makes the comparisons in main.py easy to read.
MISS = "miss"
HIT = "hit"
SUNK = "sunk"
ALREADY_SHOT = "already_shot"

# Cell symbols.
WATER = "~"
SHIP = "G"
HIT_MARK = "X"
MISS_MARK = "O"
SUNK_MARK = "#"

# ---------------------------------------------------------------------------
# Colours and frames
# ---------------------------------------------------------------------------
# ANSI escape codes. They are only used when colour is enabled, so the game
# still looks correct (just without colour) in terminals that lack support.
RESET = "\033[0m"
STYLES = {
    "frame": "\033[32m",          # green radar frame
    "label": "\033[92m",          # bright green row/column labels
    "title": "\033[1;92m",        # bold bright green
    "water": "\033[34m",          # blue sea
    "ship": "\033[1;97m",         # bold white ship
    "hit": "\033[1;91m",          # bold red hit
    "miss": "\033[33m",           # yellow miss
    "sunk": "\033[1;97;41m",      # white on red background
    "last": "\033[7m",            # reverse video for the latest shot
    "dim": "\033[2m",
    "warn": "\033[1;93m",
    "win": "\033[1;92m",
    "lose": "\033[1;91m",
    "info": "\033[96m",
}

UNICODE_FRAME = {"tl": "┌", "tr": "┐", "bl": "└", "br": "┘", "h": "─", "v": "│"}
ASCII_FRAME = {"tl": "+", "tr": "+", "bl": "+", "br": "+", "h": "-", "v": "|"}

ANSI_PATTERN = re.compile(r"\033\[[0-9;]*m")


def paint(text, style, enabled):
    """Wrap text in an ANSI colour code when colours are enabled."""
    if not enabled or style is None:
        return text
    return STYLES[style] + text + RESET


def visible_len(text):
    """Return the length of text as seen on screen (ignoring ANSI codes)."""
    return len(ANSI_PATTERN.sub("", text))


# ---------------------------------------------------------------------------
# Ships and boards
# ---------------------------------------------------------------------------
class Ship:
    """A ship: a name, the cells it covers and which of them were hit."""

    def __init__(self, name, cells):
        """Store the name and covered cells; no cell is hit yet."""
        self.name = name
        self.cells = list(cells)
        self.hits = set()

    def is_sunk(self):
        """A ship is sunk when every one of its cells has been hit."""
        return len(self.hits) == len(self.cells)


class Board:
    """One player's square board with ships and the shots fired at it."""

    def __init__(self, size=BOARD_SIZE):
        """Create an empty board: no ships and no shots yet."""
        self.size = size
        self.ships = []
        self.hits = set()     # cells shot that contained a ship
        self.misses = set()   # cells shot that were empty
        self.last_shot = None

    # --- small helpers -----------------------------------------------------
    def in_bounds(self, row, col):
        """Return True if (row, col) is inside the board."""
        return 0 <= row < self.size and 0 <= col < self.size

    def ship_at(self, row, col):
        """Return the ship covering (row, col), or None for open water."""
        for ship in self.ships:
            if (row, col) in ship.cells:
                return ship
        return None

    def was_shot(self, row, col):
        """Return True if this cell has already been fired at."""
        return (row, col) in self.hits or (row, col) in self.misses

    def ships_afloat(self):
        """Return how many ships are not sunk yet."""
        return sum(1 for ship in self.ships if not ship.is_sunk())

    # --- placement ---------------------------------------------------------
    @staticmethod
    def ship_cells(length, row, col, horizontal):
        """List the cells a ship would cover, starting at (row, col)."""
        if horizontal:
            return [(row, col + i) for i in range(length)]
        return [(row + i, col) for i in range(length)]

    def can_place(self, length, row, col, horizontal):
        """Check that a ship fits on the board and overlaps no other ship."""
        for r, c in self.ship_cells(length, row, col, horizontal):
            if not self.in_bounds(r, c) or self.ship_at(r, c) is not None:
                return False
        return True

    def place_ship(self, name, length, row, col, horizontal):
        """Place one ship if possible. Return True on success."""
        if not self.can_place(length, row, col, horizontal):
            return False
        self.ships.append(Ship(name, self.ship_cells(length, row, col, horizontal)))
        return True

    def place_ships_randomly(self, fleet=FLEET, rng=None, max_attempts=1000):
        """Place every ship of the fleet at a random valid position.

        Each ship gets at most `max_attempts` tries, so the loop can never run
        forever. `rng` can be a seeded random.Random for repeatable tests.
        """
        rng = rng or random.Random()
        self.ships = []
        for name, length in fleet:
            for _ in range(max_attempts):
                horizontal = rng.choice([True, False])
                row = rng.randrange(self.size)
                col = rng.randrange(self.size)
                if self.place_ship(name, length, row, col, horizontal):
                    break
            else:
                # The for-loop finished without `break`: no position was found.
                raise RuntimeError(f"Could not place ship {name!r}")

    # --- shooting ----------------------------------------------------------
    def shoot(self, row, col):
        """Fire at (row, col) and return MISS, HIT, SUNK or ALREADY_SHOT."""
        if not self.in_bounds(row, col):
            raise ValueError("Shot is outside the board")
        if self.was_shot(row, col):
            return ALREADY_SHOT

        self.last_shot = (row, col)
        ship = self.ship_at(row, col)
        # Open water: record a miss.
        if ship is None:
            self.misses.add((row, col))
            return MISS

        # A ship was hit: record it on the board and on the ship itself.
        self.hits.add((row, col))
        ship.hits.add((row, col))
        if ship.is_sunk():
            return SUNK
        return HIT

    def all_sunk(self):
        """Return True when every ship on this board is sunk."""
        return all(ship.is_sunk() for ship in self.ships)

    # --- rendering ---------------------------------------------------------
    def cell_symbol(self, row, col, show_ships):
        """Return (symbol, style name) for one cell."""
        if (row, col) in self.hits:
            if self.ship_at(row, col).is_sunk():
                return SUNK_MARK, "sunk"
            return HIT_MARK, "hit"
        if (row, col) in self.misses:
            return MISS_MARK, "miss"
        if show_ships and self.ship_at(row, col) is not None:
            return SHIP, "ship"
        return WATER, "water"

    def draw(self, show_ships, color=False, unicode=True):
        """Return the board as a multi-line string with row/column labels.

        show_ships: True for the player's own board, False for the enemy
        board (ships stay hidden until they are hit).
        """
        frame = UNICODE_FRAME if unicode else ASCII_FRAME
        inner_width = self.size * 2 + 1
        v = paint(frame["v"], "frame", color)

        # Column numbers 1..8 above the frame.
        header = "    " + " ".join(str(c + 1) for c in range(self.size))
        lines = [paint(header, "label", color)]
        lines.append("  " + paint(frame["tl"] + frame["h"] * inner_width + frame["tr"], "frame", color))

        # One line per row: row letter, frame side, cell symbols, frame side.
        for row in range(self.size):
            cells = []
            for col in range(self.size):
                symbol, style = self.cell_symbol(row, col, show_ships)
                text = paint(symbol, style, color)
                # Highlight the most recent shot in reverse video.
                if color and (row, col) == self.last_shot:
                    text = STYLES["last"] + text + RESET
                cells.append(text)
            label = paint(ROW_LABELS[row], "label", color)
            lines.append(f"{label} {v} {' '.join(cells)} {v}")

        # Bottom edge of the frame.
        lines.append("  " + paint(frame["bl"] + frame["h"] * inner_width + frame["br"], "frame", color))
        return "\n".join(lines)
