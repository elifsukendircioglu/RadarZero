// Tests for rules.js, mirroring tests/test_board.py, test_computer.py and the
// coordinate tests in test_main.py. Run from radarzero/frontend:
//   node --test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../rules.js');

/** Small seeded generator so random tests are repeatable (like random.Random(seed)). */
function seeded(seed) {
  let x = seed >>> 0;
  return { random: () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32) };
}

test('random placement puts the whole fleet on the board without overlap', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const b = new R.Board();
    b.placeShipsRandomly(R.FLEET, seeded(seed));
    assert.deepEqual(b.ships.map((s) => [s.name, s.length]), R.FLEET);
    const seen = new Set();
    for (const s of b.ships) {
      for (const [r, c] of s.cells) {
        assert.ok(b.inBounds(r, c));
        assert.ok(!seen.has(r + ',' + c), 'ships overlap');
        seen.add(r + ',' + c);
      }
      const rows = new Set(s.cells.map(([r]) => r));
      const cols = new Set(s.cells.map(([, c]) => c));
      assert.ok(rows.size === 1 || cols.size === 1, 'ship is straight');
    }
    assert.equal(seen.size, 12);
  }
});

test('placement gives up instead of looping forever', () => {
  const b = new R.Board(2);
  assert.throws(() => b.placeShipsRandomly([['Uzun', 5]], seeded(3), 50), /Could not place/);
});

test('cannot place outside the board or on another ship', () => {
  const b = new R.Board();
  assert.equal(b.placeShip('A', 3, 0, 6, true), false);
  assert.equal(b.placeShip('A', 3, 6, 0, false), false);
  assert.equal(b.placeShip('A', 3, 0, 0, true), true);
  assert.equal(b.placeShip('B', 2, 0, 1, false), false);
});

test('shoot returns miss, hit, sunk and already_shot', () => {
  const b = new R.Board();
  b.placeShip('Muhrip', 2, 0, 0, true);
  b.placeShip('Kruvazör', 3, 2, 2, false);
  assert.equal(b.shoot(7, 7), R.MISS);
  assert.equal(b.shoot(7, 7), R.ALREADY_SHOT);
  assert.equal(b.shoot(0, 0), R.HIT);
  assert.equal(b.shoot(0, 0), R.ALREADY_SHOT);
  assert.equal(b.shoot(0, 1), R.SUNK);
  assert.equal(b.shipsAfloat(), 1);
  assert.equal(b.allSunk(), false);
  b.shoot(2, 2); b.shoot(3, 2);
  assert.equal(b.shoot(4, 2), R.SUNK);
  assert.equal(b.allSunk(), true);
  assert.deepEqual(b.lastShot, [4, 2]);
  assert.throws(() => b.shoot(8, 0), RangeError);
});

test('computer never shoots the same cell twice and covers the board', () => {
  const comp = new R.Computer(seeded(7));
  const seen = new Set();
  for (let k = 0; k < 64; k++) {
    const [r, c] = comp.chooseShot(8);
    assert.ok(!seen.has(r + ',' + c));
    seen.add(r + ',' + c);
  }
  assert.throws(() => comp.chooseShot(8), /Every cell/);
});

test('parseCoordinate matches main.parse_coordinate', () => {
  assert.deepEqual(R.parseCoordinate('A1'), [0, 0]);
  assert.deepEqual(R.parseCoordinate('H8'), [7, 7]);
  assert.deepEqual(R.parseCoordinate('B4'), [1, 3]);
  assert.deepEqual(R.parseCoordinate('  c4 '), [2, 3]);
  assert.throws(() => R.parseCoordinate('C'), { message: 'Koordinat iki karakter olmalı (ör. C4).' });
  assert.throws(() => R.parseCoordinate('C10'), { message: 'Koordinat iki karakter olmalı (ör. C4).' });
  assert.throws(() => R.parseCoordinate('I1'), { message: 'Satır harfi A-H arasında olmalı.' });
  assert.throws(() => R.parseCoordinate('A9'), { message: 'Sütun numarası 1-8 arasında olmalı.' });
  assert.throws(() => R.parseCoordinate('A0'), { message: 'Sütun numarası 1-8 arasında olmalı.' });
  assert.equal(R.formatCoordinate(1, 3), 'B4');
});

test('quit words match the terminal game', () => {
  for (const w of ['q', 'Q', ' çık ', 'cik', 'ÇIK']) assert.ok(R.isQuitWord(w), w);
  assert.ok(!R.isQuitWord('C4'));
});
