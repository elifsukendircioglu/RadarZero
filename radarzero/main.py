"""RadarZero: terminal Battleship on an 8x8 board.

This module holds the game flow, user input, coordinate parsing and the
screen layout. Run it with:

    python main.py            # colours when the terminal supports them
    python main.py --no-color # force plain text
    python main.py --ascii    # plain ASCII frames instead of box drawing
"""

import os
import sys

from board import (
    ALREADY_SHOT,
    BOARD_SIZE,
    HIT,
    HIT_MARK,
    MISS,
    MISS_MARK,
    ROW_LABELS,
    SHIP,
    SUNK,
    SUNK_MARK,
    WATER,
    Board,
    paint,
    visible_len,
)
from computer import Computer

PLAYER_WINS = "player"
COMPUTER_WINS = "computer"
QUIT = "quit"

QUIT_WORDS = {"Q", "ÇIK", "CIK"}
SCREEN_WIDTH = 50


# ---------------------------------------------------------------------------
# Coordinates
# ---------------------------------------------------------------------------
def parse_coordinate(text, size=BOARD_SIZE):
    """Turn input such as "B4" into zero-based (row, col) indexes: (1, 3).

    Lowercase input ("b4") is accepted and surrounding spaces are ignored.
    Raises ValueError with a Turkish message the player can read.
    """
    cleaned = text.strip().upper()
    if len(cleaned) != 2:
        raise ValueError("Koordinat iki karakter olmalı (ör. C4).")

    row_char, col_char = cleaned[0], cleaned[1]
    valid_rows = ROW_LABELS[:size]
    if row_char not in valid_rows:
        raise ValueError(f"Satır harfi A-{valid_rows[-1]} arasında olmalı.")
    if col_char not in "123456789" or int(col_char) > size:
        raise ValueError(f"Sütun numarası 1-{size} arasında olmalı.")

    return valid_rows.index(row_char), int(col_char) - 1


def format_coordinate(row, col):
    """Turn (1, 3) back into "B4" for messages."""
    return f"{ROW_LABELS[row]}{col + 1}"


# ---------------------------------------------------------------------------
# Terminal capabilities
# ---------------------------------------------------------------------------
def supports_color(argv, stream=sys.stdout, environ=os.environ):
    """Decide whether to use ANSI colours, with a safe plain-text fallback."""
    if "--no-color" in argv or "NO_COLOR" in environ:
        return False
    if "--color" in argv:
        return True
    if not hasattr(stream, "isatty") or not stream.isatty():
        return False  # output is redirected to a file or pipe
    if environ.get("TERM") == "dumb":
        return False
    if os.name == "nt":
        os.system("")  # well-known trick: enables ANSI codes on Windows 10+
    return True


def supports_unicode(stream=sys.stdout):
    """Return True if the terminal encoding can show box-drawing characters."""
    encoding = getattr(stream, "encoding", None) or "ascii"
    try:
        "═─│■□»→·".encode(encoding)
        return True
    except (UnicodeEncodeError, LookupError):
        return False


# ---------------------------------------------------------------------------
# Screen: every print of the game goes through this class
# ---------------------------------------------------------------------------
class Screen:
    """Formats and prints the game so the game logic stays free of styling."""

    def __init__(self, color=False, unicode=True, output=print):
        """Choose colour/Unicode support and the characters used for frames and markers."""
        self.color = color
        self.unicode = unicode
        self.output = output
        # Characters that have an ASCII replacement.
        if unicode:
            self.chars = {"dbl": "═", "line": "─", "side": "║", "full": "■",
                          "empty": "□", "arrow": "→", "bullet": "»", "dot": "·",
                          "tl": "╔", "tr": "╗", "bl": "╚", "br": "╝"}
        else:
            self.chars = {"dbl": "=", "line": "-", "side": "|", "full": "#",
                          "empty": ".", "arrow": "->", "bullet": ">", "dot": "-",
                          "tl": "+", "tr": "+", "bl": "+", "br": "+"}

    def p(self, text, style):
        """Shortcut for paint() with this screen's colour setting."""
        return paint(text, style, self.color)

    def clear(self):
        """Clear the terminal when ANSI codes are available."""
        if self.color:
            self.output("\033[2J\033[H", end="")
        else:
            self.output()

    def box(self, lines, style):
        """Draw text lines centred inside a double-line box."""
        c = self.chars
        inner = SCREEN_WIDTH - 2
        self.output(self.p(c["tl"] + c["dbl"] * inner + c["tr"], style))
        for line in lines:
            self.output(self.p(c["side"] + line.center(inner) + c["side"], style))
        self.output(self.p(c["bl"] + c["dbl"] * inner + c["br"], style))

    def rule(self, text, style="frame"):
        """Print a horizontal line with a label in the middle."""
        self.output(self.p(f" {text} ".center(SCREEN_WIDTH, self.chars["line"]), style))

    def banner(self):
        """Print the game title box at the top of the screen."""
        self.box(["R A D A R Z E R O", f"Amiral Battı {self.chars['dot']} 8x8 Radar"], "title")

    def legend(self):
        """Print one line explaining what every cell symbol means."""
        items = [
            (WATER, "water", "deniz"),
            (SHIP, "ship", "gemi"),
            (HIT_MARK, "hit", "isabet"),
            (MISS_MARK, "miss", "ıska"),
            (SUNK_MARK, "sunk", "batık"),
        ]
        parts = [f"{self.p(symbol, style)} {name}" for symbol, style, name in items]
        self.output("  " + "   ".join(parts))

    def fleet_bar(self, board):
        """Return a ■■□□ style gauge of ships still afloat."""
        afloat = board.ships_afloat()
        sunk = len(board.ships) - afloat
        gauge = self.p(self.chars["full"] * afloat, "info") + self.p(self.chars["empty"] * sunk, "dim")
        return f"Filo {gauge} {afloat}/{len(board.ships)}"

    def side_by_side(self, left, right, gap=6):
        """Print two multi-line blocks next to each other."""
        left_lines = left.split("\n")
        right_lines = right.split("\n")
        width = max(visible_len(line) for line in left_lines)
        for a, b in zip(left_lines, right_lines):
            padding = " " * (width - visible_len(a) + gap)
            self.output("  " + a + padding + b)

    def show_boards(self, player_board, enemy_board, reveal_enemy=False):
        """Print the player board and the enemy radar side by side with fleet gauges."""
        titles = (self.p("SENİN FİLON", "title"), self.p("DÜŞMAN RADARI", "title"))
        left = player_board.draw(True, self.color, self.unicode)
        right = enemy_board.draw(reveal_enemy, self.color, self.unicode)
        self.side_by_side(f"  {titles[0]}\n" + left + f"\n  {self.fleet_bar(player_board)}",
                          f"  {titles[1]}\n" + right + f"\n  {self.fleet_bar(enemy_board)}")

    def describe_shot(self, shooter, target, result, ship_name):
        """Return one coloured log line such as '» Sen  B4 → İSABET!'."""
        if result == MISS:
            text, style = "ıska", "miss"
        elif result == HIT:
            text, style = "İSABET!", "hit"
        else:
            text, style = f"BATTI! {ship_name} denizin dibinde.", "sunk"
        coord = format_coordinate(*target)
        c = self.chars
        return f"  {self.p(c['bullet'], 'info')} {shooter:<10} {coord} {c['arrow']} {self.p(text, style)}"

    def show_game(self, player_board, enemy_board, log, reveal_enemy=False):
        """Redraw the whole game screen for one turn."""
        self.clear()
        self.banner()
        self.output()
        self.show_boards(player_board, enemy_board, reveal_enemy)
        self.output()
        self.legend()
        self.output()
        if log:
            self.rule("SON ATIŞLAR", "dim")
            for line in log:
                self.output(line)
        self.output()

    def show_turn(self, turn):
        """Print the "TUR n · SIRA SENDE" line before asking for a coordinate."""
        self.rule(f"TUR {turn} {self.chars['dot']} SIRA SENDE", "label")

    def warning(self, text):
        """Print an input error (for example a bad coordinate) in warning colour."""
        self.output("  " + self.p("! " + text, "warn"))

    def show_intro(self):
        """Print the welcome screen: title, how to enter coordinates and the legend."""
        self.clear()
        self.banner()
        self.output()
        self.output("  Görevin: düşman filosunu radarda bulup batırmak.")
        self.output("  Koordinatı satır harfi + sütun numarası olarak gir")
        self.output(f"  (ör. {self.p('C4', 'info')}). Çıkmak için {self.p('Q', 'info')} yaz.")
        self.output()
        self.legend()
        self.output()

    def show_result(self, winner, player_board, enemy_board, log):
        """Show the final boards (enemy ships revealed) and a result box."""
        self.show_game(player_board, enemy_board, log, reveal_enemy=True)
        shots = len(enemy_board.hits) + len(enemy_board.misses)
        hits = len(enemy_board.hits)
        accuracy = round(100 * hits / shots) if shots else 0
        stats = f"Atış: {shots}  {self.chars['dot']}  İsabet: {hits}  {self.chars['dot']}  Oran: %{accuracy}"

        if winner == PLAYER_WINS:
            self.box(["", "Z A F E R", "Düşman filosunun tamamını batırdın!", stats, ""], "win")
        elif winner == COMPUTER_WINS:
            self.box(["", "Y E N İ L G İ", "Bilgisayar filonun tamamını batırdı.", stats, ""], "lose")
        else:
            self.box(["Oyun yarıda bırakıldı.", stats], "dim")


# ---------------------------------------------------------------------------
# Input
# ---------------------------------------------------------------------------
def ask_player_shot(board=None, screen=None, input_func=input):
    """Ask until the player enters a valid, not yet used coordinate.

    Returns (row, col), or None if the player wants to quit.
    When `board` is given, cells that were already shot are rejected too.
    """
    screen = screen or Screen(color=False)
    prompt = "  Hedef koordinat (ör. C4, çıkış: Q) " + screen.chars["bullet"] + " "
    while True:
        try:
            text = input_func(prompt)
        except EOFError:
            return None  # input stream closed (e.g. Ctrl+D)

        if text.strip().upper() in QUIT_WORDS:
            return None
        # Bad format: show the reason and ask again.
        try:
            row, col = parse_coordinate(text)
        except ValueError as error:
            screen.warning(str(error))
            continue
        # Same cell twice: warn and ask again, the turn is not lost.
        if board is not None and board.was_shot(row, col):
            screen.warning(f"{format_coordinate(row, col)} karesine zaten ateş ettin.")
            continue
        return row, col


# ---------------------------------------------------------------------------
# Game flow
# ---------------------------------------------------------------------------
def play_game(player_board, enemy_board, computer, get_player_shot, screen=None):
    """Run turns until someone wins or the player quits.

    get_player_shot is a function returning (row, col) or None. Passing it in
    (instead of calling input() here) lets the tests play a whole game.
    Returns (PLAYER_WINS / COMPUTER_WINS / QUIT, last log lines).
    """
    # Without a screen (in tests) nothing is printed.
    screen = screen or Screen(color=False, output=lambda *args, **kwargs: None)
    turn = 1
    log = []

    while True:
        screen.show_game(player_board, enemy_board, log)
        screen.show_turn(turn)

        # 1-3. Player shoots at the computer's board.
        target = get_player_shot()
        if target is None:
            return QUIT, log
        result = enemy_board.shoot(*target)
        if result == ALREADY_SHOT:
            continue  # the player does not lose the turn
        ship = enemy_board.ship_at(*target)
        log = [screen.describe_shot("Sen", target, result, ship and ship.name)]
        if enemy_board.all_sunk():
            return PLAYER_WINS, log

        # 4-5. Computer shoots at the player's board.
        target = computer.choose_shot(player_board.size)
        result = player_board.shoot(*target)
        ship = player_board.ship_at(*target)
        log.append(screen.describe_shot("Bilgisayar", target, result, ship and ship.name))
        if player_board.all_sunk():
            return COMPUTER_WINS, log

        # 6. Not finished: next turn.
        turn += 1


def main(argv=None):
    """Set up both boards, run the game and announce the winner."""
    argv = sys.argv[1:] if argv is None else argv
    if hasattr(sys.stdout, "reconfigure"):
        # Never crash on a character the terminal cannot show.
        sys.stdout.reconfigure(errors="replace")

    # Decide how the screen looks from the terminal and the command-line flags.
    screen = Screen(color=supports_color(argv),
                    unicode=supports_unicode() and "--ascii" not in argv)

    # Each side gets its own randomly placed fleet; the computer picks shots.
    player_board = Board()
    player_board.place_ships_randomly()
    enemy_board = Board()
    enemy_board.place_ships_randomly()
    computer = Computer()

    # Welcome screen, then the turn loop. Ctrl+C / Ctrl+D count as quitting.
    screen.show_intro()
    try:
        input("  Radar hazır. Başlamak için Enter'a bas...")
        winner, log = play_game(
            player_board,
            enemy_board,
            computer,
            lambda: ask_player_shot(enemy_board, screen),
            screen,
        )
    except (KeyboardInterrupt, EOFError):
        winner, log = QUIT, []

    # Final boards with enemy ships revealed, plus the result box.
    screen.show_result(winner, player_board, enemy_board, log)


if __name__ == "__main__":
    main()
