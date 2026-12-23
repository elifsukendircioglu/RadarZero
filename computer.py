"""Computer opponent for RadarZero: chooses where to shoot.

The computer never looks at the board itself. It only receives the board
size, so this module does not depend on board.py or main.py.
"""

import random


class Computer:
    """A simple opponent that fires at random cells, never twice at one."""

    def __init__(self, rng=None):
        """Keep the random generator and remember every cell already fired at."""
        # A seeded random.Random can be passed in to make tests repeatable.
        self.rng = rng or random.Random()
        self.shots_taken = set()

    def choose_shot(self, size):
        """Return a random (row, col) that has not been chosen before."""
        # Every cell on the board that has not been chosen yet.
        free_cells = []
        for row in range(size):
            for col in range(size):
                if (row, col) not in self.shots_taken:
                    free_cells.append((row, col))

        if not free_cells:
            raise RuntimeError("Every cell has already been shot")

        shot = self.rng.choice(free_cells)
        self.shots_taken.add(shot)
        return shot