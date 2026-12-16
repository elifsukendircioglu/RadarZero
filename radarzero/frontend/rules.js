/* RadarZero game rules: a line-by-line JavaScript port of board.py,
 * computer.py and the coordinate helpers of main.py.
 *
 * This file knows nothing about the page. game.js draws the screen and
 * calls into it, the same way main.py uses board.py and computer.py.
 * It also loads in Node (module.exports), so tests/rules.test.js can run
 * the same checks as the Python unit tests.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RadarRules = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // -------------------------------------------------------------------
  // Constants (board.py)
  // -------------------------------------------------------------------
  const BOARD_SIZE = 8;
  const ROW_LABELS = 'ABCDEFGH';

  // The fleet as [name shown to the player, length] pairs.
  const FLEET = [
    ['Zırhlı', 4],
    ['Kruvazör', 3],
    ['Denizaltı', 3],
    ['Muhrip', 2],
  ];

  // Possible results of Board.shoot().
  const MISS = 'miss';
  const HIT = 'hit';
  const SUNK = 'sunk';
  const ALREADY_SHOT = 'already_shot';

  // Words that end the game early (main.py QUIT_WORDS).
  const QUIT_WORDS = new Set(['Q', 'ÇIK', 'CIK']);

  const key = (row, col) => row + ',' + col;

  /** Python's random.Random subset used by the game, on top of Math.random. */
  const defaultRng = {
    random: Math.random,
  };
  const randrange = (rng, n) => Math.floor(rng.random() * n);
  const choice = (rng, items) => items[randrange(rng, items.length)];

  // -------------------------------------------------------------------
  // Ships and boards (board.py)
  // -------------------------------------------------------------------
  /** A ship: a name, the cells it covers and which of them were hit. */
  class Ship {
    constructor(name, cells) {
      this.name = name;
      this.cells = cells.map(([r, c]) => [r, c]);
      this.hits = new Set();
    }

    get length() { return this.cells.length; }

    /** True when the ship lies along a row (used only for drawing). */
    get horizontal() { return this.cells.length < 2 || this.cells[0][0] === this.cells[1][0]; }

    covers(row, col) { return this.cells.some(([r, c]) => r === row && c === col); }

    /** A ship is sunk when every one of its cells has been hit. */
    isSunk() { return this.hits.size === this.cells.length; }
  }

  /** One player's square board with ships and the shots fired at it. */
  class Board {
    constructor(size = BOARD_SIZE) {
      this.size = size;
      this.ships = [];
      this.hits = new Set();    // cells shot that contained a ship ("r,c")
      this.misses = new Set();  // cells shot that were empty
      this.lastShot = null;
    }

    inBounds(row, col) {
      return row >= 0 && row < this.size && col >= 0 && col < this.size;
    }

    /** Return the ship covering (row, col), or null for open water. */
    shipAt(row, col) {
      return this.ships.find((ship) => ship.covers(row, col)) || null;
    }

    wasShot(row, col) {
      return this.hits.has(key(row, col)) || this.misses.has(key(row, col));
    }

    shipsAfloat() {
      return this.ships.filter((ship) => !ship.isSunk()).length;
    }

    /** List the cells a ship would cover, starting at (row, col). */
    static shipCells(length, row, col, horizontal) {
      const cells = [];
      for (let i = 0; i < length; i++) cells.push(horizontal ? [row, col + i] : [row + i, col]);
      return cells;
    }

    canPlace(length, row, col, horizontal) {
      return Board.shipCells(length, row, col, horizontal)
        .every(([r, c]) => this.inBounds(r, c) && this.shipAt(r, c) === null);
    }

    placeShip(name, length, row, col, horizontal) {
      if (!this.canPlace(length, row, col, horizontal)) return false;
      this.ships.push(new Ship(name, Board.shipCells(length, row, col, horizontal)));
      return true;
    }

    /** Place every ship at a random valid position, at most maxAttempts tries each. */
    placeShipsRandomly(fleet = FLEET, rng = defaultRng, maxAttempts = 1000) {
      this.ships = [];
      for (const [name, length] of fleet) {
        let placed = false;
        for (let attempt = 0; attempt < maxAttempts && !placed; attempt++) {
          const horizontal = choice(rng, [true, false]);
          const row = randrange(rng, this.size);
          const col = randrange(rng, this.size);
          placed = this.placeShip(name, length, row, col, horizontal);
        }
        if (!placed) throw new Error(`Could not place ship ${name}`);
      }
    }

    /** Fire at (row, col) and return MISS, HIT, SUNK or ALREADY_SHOT. */
    shoot(row, col) {
      if (!this.inBounds(row, col)) throw new RangeError('Shot is outside the board');
      if (this.wasShot(row, col)) return ALREADY_SHOT;

      this.lastShot = [row, col];
      const ship = this.shipAt(row, col);
      if (ship === null) {
        this.misses.add(key(row, col));
        return MISS;
      }
      this.hits.add(key(row, col));
      ship.hits.add(key(row, col));
      return ship.isSunk() ? SUNK : HIT;
    }

    allSunk() {
      return this.ships.every((ship) => ship.isSunk());
    }
  }

  // -------------------------------------------------------------------
  // Computer opponent (computer.py)
  // -------------------------------------------------------------------
  /** A simple opponent that fires at random cells, never twice at one. */
  class Computer {
    constructor(rng = defaultRng) {
      this.rng = rng;
      this.shotsTaken = new Set();
    }

    chooseShot(size) {
      const free = [];
      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          if (!this.shotsTaken.has(key(row, col))) free.push([row, col]);
        }
      }
      if (!free.length) throw new Error('Every cell has already been shot');
      const shot = choice(this.rng, free);
      this.shotsTaken.add(key(...shot));
      return shot;
    }
  }

  // -------------------------------------------------------------------
  // Coordinates (main.py)
  // -------------------------------------------------------------------
  /** Turn input such as "B4" into zero-based [row, col]: [1, 3].
   *  Throws an Error with the same Turkish message as the Python game. */
  function parseCoordinate(text, size = BOARD_SIZE) {
    const cleaned = String(text).trim().toUpperCase();
    if (cleaned.length !== 2) throw new Error('Koordinat iki karakter olmalı (ör. C4).');

    const rowChar = cleaned[0];
    const colChar = cleaned[1];
    const validRows = ROW_LABELS.slice(0, size);
    if (!validRows.includes(rowChar)) {
      throw new Error(`Satır harfi A-${validRows[validRows.length - 1]} arasında olmalı.`);
    }
    if (!'123456789'.includes(colChar) || Number(colChar) > size) {
      throw new Error(`Sütun numarası 1-${size} arasında olmalı.`);
    }
    return [validRows.indexOf(rowChar), Number(colChar) - 1];
  }

  function formatCoordinate(row, col) {
    return ROW_LABELS[row] + (col + 1);
  }

  const isQuitWord = (text) => QUIT_WORDS.has(String(text).trim().toUpperCase());

  return {
    BOARD_SIZE, ROW_LABELS, FLEET, MISS, HIT, SUNK, ALREADY_SHOT, QUIT_WORDS,
    Ship, Board, Computer, parseCoordinate, formatCoordinate, isQuitWord,
  };
});
