/* RadarZero web game: screen, animations, sound and input.
 *
 * The rules themselves live in rules.js (a port of board.py, computer.py and
 * the coordinate helpers of main.py). This file plays the role of main.py:
 * it runs the turns and draws everything. No build step, no libraries.
 */
{
  'use strict';

  // ---------------------------------------------------------------------
  // Constants (mirroring board.py)
  // ---------------------------------------------------------------------
  const Rules = window.RadarRules;
  const N = Rules.BOARD_SIZE;
  const MISS = 1; // cell states used only for drawing
  const HIT = 2;
  const RESULT_TEXT = { miss: 'Iska', hit: 'İsabet', sunk: 'Gemi Batırıldı' };
  const BADGE_TEXT = { miss: 'Iska', hit: 'İsabet', sunk: 'Battı' };

  const $ = (sel) => document.querySelector(sel);
  const root = document.documentElement;
  // Random whole number from 0 to n-1 (used only for the computer's 'thinking' hops).
  const rand = (n) => Math.floor(Math.random() * n);
  // The screen numbers cells 0..63; the rules use [row, col] like Python.
  const rc = (i) => [Math.floor(i / N), i % N];
  // [row, col] back to a cell number 0..63.
  const idx = ([r, c]) => r * N + c;
  // Cell number to a label such as "C4".
  const coord = (i) => Rules.formatCoordinate(...rc(i));
  // Escape text before it goes into an HTML string (ship names, coordinates).
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  // ---------------------------------------------------------------------
  // Viewer preferences (sound, motion). Never used for game state.
  // ---------------------------------------------------------------------
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem('radarzero.' + key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('radarzero.' + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    },
  };
  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  // Sound on/off and the motion setting, remembered between visits.
  const prefs = { sound: store.get('sound', true), motion: store.get('motion', null) };
  root.dataset.motion = prefs.motion || (motionQuery.matches ? 'reduced' : 'full');

  // True when animations should be short (OS setting or the in-page button).
  const reduced = () => root.dataset.motion === 'reduced';
  /** Scale a delay down when motion is reduced, so turns still read clearly but faster. */
  const T = (ms) => (reduced() ? Math.round(ms * 0.45) : ms);

  // ---------------------------------------------------------------------
  // Pausable timers: every game delay goes through later()
  // ---------------------------------------------------------------------
  const timers = new Set();
  // True while the pause screen is shown; timers are frozen then.
  let paused = false;

  // Start (or restart) the real setTimeout for one pausable timer.
  function arm(t) {
    t.due = performance.now() + t.left;
    t.id = setTimeout(() => { timers.delete(t); t.fn(); }, t.left);
  }
  // Run fn after ms milliseconds; the wait stops while the game is paused.
  function later(ms, fn) {
    const t = { fn, left: ms };
    timers.add(t);
    if (!paused) arm(t);
  }
  // Pause: stop every timer and remember how much time it had left.
  function freezeTimers() {
    for (const t of timers) { clearTimeout(t.id); t.left = Math.max(0, t.due - performance.now()); }
  }
  // Resume: restart every timer with its remaining time.
  function thawTimers() { for (const t of timers) arm(t); }
  // New game / quit: throw away every pending timer.
  function clearTimers() { for (const t of timers) clearTimeout(t.id); timers.clear(); }

  // ---------------------------------------------------------------------
  // Sound: small synthesized effects with the Web Audio API (no files)
  // ---------------------------------------------------------------------
  const audio = { ctx: null, out: null };

  // Create the audio engine on first use (browsers allow it only after a click).
  function audioCtx() {
    if (!prefs.sound) return null;
    try {
      if (!audio.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audio.ctx = new Ctx();
        audio.out = audio.ctx.createGain();
        audio.out.gain.value = 0.5;
        audio.out.connect(audio.ctx.destination);
      }
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return audio.ctx;
    } catch (e) { return null; }
  }

  // Play one short beep: frequency, length, wave shape, volume, optional pitch slide.
  function tone(freq, dur, { type = 'sine', vol = 0.15, to = 0, at = 0 } = {}) {
    const a = audioCtx();
    if (!a) return;
    const t = a.currentTime + at;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(audio.out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // Play a burst of filtered noise: splashes and explosions.
  function noise(dur, { vol = 0.2, freq = 1200, at = 0 } = {}) {
    const a = audioCtx();
    if (!a) return;
    const t = a.currentTime + at;
    const len = Math.ceil(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    const src = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const gain = a.createGain();
    src.buffer = buf;
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.out);
    src.start(t);
  }

  // The sound of every game event, built from tone() and noise().
  const SFX = {
    lock() { tone(880, 0.08, { type: 'square', vol: 0.04 }); tone(1320, 0.08, { type: 'square', vol: 0.035, at: 0.09 }); },
    miss() { noise(0.5, { vol: 0.22, freq: 900 }); tone(380, 0.35, { vol: 0.07, to: 120 }); },
    hit() { noise(0.55, { vol: 0.4, freq: 520 }); tone(150, 0.4, { type: 'triangle', vol: 0.22, to: 45 }); },
    sunk() {
      noise(1, { vol: 0.45, freq: 380 });
      tone(180, 0.7, { type: 'sawtooth', vol: 0.05, to: 50 });
      tone(330, 0.22, { vol: 0.08, at: 0.45 });
      tone(247, 0.4, { vol: 0.08, at: 0.65 });
    },
    ping() { tone(1180, 0.6, { vol: 0.045 }); },
    tick() { tone(700, 0.05, { type: 'square', vol: 0.025 }); },
    win() { [523, 659, 784, 1047].forEach((f, k) => tone(f, 0.4, { type: 'triangle', vol: 0.12, at: k * 0.13 })); },
    lose() { [392, 330, 262, 196].forEach((f, k) => tone(f, 0.5, { type: 'triangle', vol: 0.1, at: k * 0.18 })); },
  };
  // Play a named sound; a failure never stops the game.
  const play = (name) => { try { SFX[name](); } catch (e) { /* audio is optional */ } };

  // ---------------------------------------------------------------------
  // Game model: thin helpers over rules.js
  // ---------------------------------------------------------------------
  function newBoard() {
    const board = new Rules.Board();
    board.placeShipsRandomly();
    return board;
  }
  /** MISS, HIT or 0 for screen cell i. */
  const shotAt = (b, i) => {
    const k = rc(i).join(',');
    if (b.hits.has(k)) return HIT;
    return b.misses.has(k) ? MISS : 0;
  };
  // How many shots were fired at a board (hits + misses).
  const shotCount = (b) => b.hits.size + b.misses.size;

  /** Whole game state, the same pieces main.py keeps. */
  function freshState() {
    return {
      phase: 'player', // 'player' | 'computer' | 'over'
      turn: 1,
      player: newBoard(), // the human's fleet, shot at by the computer
      enemy: newBoard(), // the computer's fleet, shot at by the human
      computer: new Rules.Computer(),
      log: [],
      last: null,
      lastCell: { player: -1, enemy: -1 },
      winner: null, // 'player' | 'computer' | 'quit'
    };
  }

  // The current game (see freshState). busy blocks clicks while a shot is animating.
  let state = null;
  let busy = false; // true while a shot animation is running

  // ---------------------------------------------------------------------
  // Building the boards
  // ---------------------------------------------------------------------
  const cellEls = { player: [], enemy: [] };
  // Layers above each board where reticles, splashes and flashes are drawn.
  const fxLayer = { player: $('#board-player .fx-layer'), enemy: $('#board-enemy .fx-layer') };

  /** Create the 8x8 grid of cells and the row/column labels for one board (once, at start). */
  function buildBoard(side) {
    const host = $(side === 'enemy' ? '#board-enemy' : '#board-player');
    host.querySelector('.cols').innerHTML = Array.from({ length: N }, (_, c) => `<span>${c + 1}</span>`).join('');
    host.querySelector('.rows').innerHTML = Array.from(Rules.ROW_LABELS.slice(0, N), (r) => `<span>${r}</span>`).join('');
    const field = host.querySelector('.field');
    const html = Array.from({ length: N * N }, (_, i) => {
      const pos = `data-i="${i}" style="--r:${Math.floor(i / N)};--c:${i % N}"`;
      return side === 'enemy'
        ? `<button class="cell" type="button" tabindex="-1" ${pos}><i></i></button>`
        : `<div class="cell" role="img" ${pos}><i></i></div>`;
    }).join('');
    field.insertAdjacentHTML('beforeend', html);
    cellEls[side] = Array.from(field.querySelectorAll('.cell'));
  }

  // ---------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------
  function renderBoard(side) {
    const b = state[side];
    const over = state.phase === 'over';
    const info = new Map();
    b.ships.forEach((s) => {
      const sunk = s.isSunk();
      s.cells.forEach((cell, k) => info.set(idx(cell), { s, k, sunk }));
    });

    cellEls[side].forEach((el, i) => {
      const shot = shotAt(b, i);
      const at = info.get(i);
      const cls = ['cell'];
      const showShip = at && (side === 'player' || at.sunk || over);
      if (showShip) {
        cls.push('ship', at.s.horizontal ? 'h' : 'v');
        if (at.k === 0) cls.push('bow');
        if (at.k === at.s.length - 1) cls.push('stern');
        if (side === 'enemy' && !at.sunk) cls.push('ghost');
      }
      if (shot === MISS) cls.push('miss');
      if (shot === HIT) cls.push(at.sunk ? 'sunk' : 'hit');
      if (state.lastCell[side] === i) cls.push('last');
      el.className = cls.join(' ');

      let label = 'bilinmiyor';
      if (shot === MISS) label = 'ıska';
      else if (shot === HIT) label = at.sunk ? 'batık gemi' : 'isabet';
      else if (side === 'player') label = at ? 'gemi' : 'deniz';
      el.setAttribute('aria-label', `${coord(i)}, ${label}`);
      if (side === 'enemy') el.setAttribute('aria-disabled', String(Boolean(shot) || state.phase !== 'player'));
    });
  }

  /** Show whose turn it is and the turn number. */
  function renderTurn() {
    $('#turn').dataset.who = state.phase;
    $('#turn-no').textContent = state.turn;
    $('#panel-enemy').classList.toggle('armed', state.phase === 'player');
    $('#panel-player').classList.toggle('under-fire', state.phase === 'computer');
  }

  /** Show the last shot result and the player's hit rate. pop plays a small bounce. */
  function renderStatus(pop) {
    const last = state.last;
    const box = $('#result');
    box.dataset.kind = last ? last.result : 'none';
    $('#result-text').textContent = last ? RESULT_TEXT[last.result] : 'Henüz atış yok';
    $('#result-who').textContent = last
      ? `${last.who === 'player' ? 'Sen' : 'Bilgisayar'} · ${last.coord}${last.ship ? ' · ' + last.ship : ''}`
      : 'Hedef radarından bir kare seç';
    if (pop) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }

    const shots = shotCount(state.enemy);
    const hits = state.enemy.hits.size;
    $('#acc').textContent = shots ? `%${Math.round((100 * hits) / shots)}` : '—';
  }

  /** HTML for the fleet list: one row per ship with a segment per cell. Enemy damage stays hidden until a ship sinks. */
  function fleetHTML(b, own) {
    return b.ships.map((s) => {
      const sunk = s.isSunk();
      const segs = s.cells.map((cell) => {
        if (own) return shotAt(b, idx(cell)) === HIT ? 'hit' : '';
        return sunk ? '' : 'unk'; // enemy damage stays hidden until the ship sinks
      }).map((c) => `<b class="${c}"></b>`).join('');
      return `<li class="${sunk ? 'sunk' : ''}"><span class="nm">${esc(s.name)} <em>${s.length}</em></span><span class="segs">${segs}</span></li>`;
    }).join('');
  }

  /** Update both fleet lists and the ships-afloat counters. */
  function renderFleets() {
    const own = state.player.shipsAfloat();
    const enemy = state.enemy.shipsAfloat();
    $('#own-fleet').innerHTML = fleetHTML(state.player, true);
    $('#enemy-fleet').innerHTML = fleetHTML(state.enemy, false);
    $('#own-count').textContent = `${own}/${state.player.ships.length}`;
    $('#enemy-count').textContent = `${enemy}/${state.enemy.ships.length}`;
    $('#own-tag').textContent = `${own}/${state.player.ships.length} gemi yüzüyor`;
  }

  /** Show the last six shots in the event log, newest first. */
  function renderLog(fresh) {
    const list = $('#log');
    if (!state.log.length) {
      list.innerHTML = '<li class="empty">Henüz atış yapılmadı. İlk atış senin.</li>';
      return;
    }
    list.innerHTML = state.log.slice(0, 6).map((e, k) => `
      <li class="${e.who}${k === 0 && fresh ? ' new' : ''}">
        <span class="t">T${Number(e.turn)}</span>
        <span>${e.who === 'player' ? 'Sen' : 'Bilgisayar'} → ${esc(e.coord)}${e.ship ? ' · ' + esc(e.ship) : ''}</span>
        <span class="badge ${esc(e.result)}">${BADGE_TEXT[e.result] || ''}</span>
      </li>`).join('');
  }

  /** Redraw every part of the screen from state. */
  function renderAll() {
    renderBoard('player');
    renderBoard('enemy');
    renderTurn();
    renderStatus(false);
    renderFleets();
    renderLog(false);
  }

  // Text for screen readers (read aloud, not shown).
  const announce = (text) => { $('#live').textContent = text; };

  // Pop-up message shown when a ship sinks; hides itself after 2.6 s.
  let toastTimer = 0;
  function toast(title, sub, tone) {
    const el = $('#toast');
    el.dataset.tone = tone;
    el.textContent = title;
    const small = document.createElement('small');
    small.textContent = sub;
    el.append(small);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ---------------------------------------------------------------------
  // Visual effects on the boards
  // ---------------------------------------------------------------------
  function fx(side, cls, i, autoRemove = true) {
    const el = document.createElement('div');
    el.className = 'fx ' + cls;
    el.style.setProperty('--r', Math.floor(i / N));
    el.style.setProperty('--c', i % N);
    if (autoRemove) el.addEventListener('animationend', () => el.remove(), { once: true });
    fxLayer[side].append(el);
    return el;
  }
  // Move an existing effect to another cell.
  function moveFx(el, i) {
    el.style.setProperty('--r', Math.floor(i / N));
    el.style.setProperty('--c', i % N);
  }
  /** Lock-on reticle plus crosshair lines across the row and column. */
  function aim(side, i) {
    fx(side, 'lock' + (side === 'player' ? ' enemy-fire' : ''), i, false);
    fx(side, 'hz', i);
    fx(side, 'vt', i);
  }
  // Remove reticles and the computer's seeker from a board.
  function clearAim(side) {
    fxLayer[side].querySelectorAll('.lock, .seek').forEach((el) => el.remove());
  }
  // Splash rings for a miss, flash + shock wave for a hit (bigger when sunk).
  function impact(side, i, result) {
    if (result === 'miss') {
      // water splash: three expanding rings
      [0, 1, 2].forEach((k) => {
        const ring = fx(side, 'ring', i);
        ring.style.animationDelay = `${k * 120}ms`;
      });
      return;
    }
    fx(side, 'flash', i);
    fx(side, 'shock', i);
    if (result === 'sunk') fx(side, 'shock big', i);
  }
  // Light up every cell of a ship that just sank, one after another.
  function sinkHighlight(side, ship) {
    ship.cells.forEach((cell, k) => {
      const el = cellEls[side][idx(cell)];
      el.style.setProperty('--k', k);
      el.classList.add('sinking');
    });
  }

  // ---------------------------------------------------------------------
  // Turn flow
  // ---------------------------------------------------------------------
  function playerFire(i) {
    if (!state || paused || busy || state.phase !== 'player') return;
    if (state.enemy.wasShot(...rc(i))) {
      // Same rule as Python: warn and ask again, the turn is not lost.
      const el = cellEls.enemy[i];
      el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny');
      $('#aim').textContent = `${coord(i)} zaten vuruldu`;
      warn(`${coord(i)} karesine zaten ateş ettin.`);
      return false;
    }
    warn('');
    busy = true;
    setFocus(i, false);
    play('lock');
    aim('enemy', i);
    later(T(420), () => resolve('player', i));
    return true;
  }

  /** Apply one shot through the rules (Board.shoot), update the screen, then end the game or pass the turn. */
  function resolve(who, i) {
    const side = who === 'player' ? 'enemy' : 'player';
    const board = state[side];
    const result = board.shoot(...rc(i));
    const ship = result === Rules.SUNK ? board.shipAt(...rc(i)) : null;

    state.lastCell[side] = i;
    const entry = { turn: state.turn, who, coord: coord(i), result, ship: ship ? ship.name : null };
    state.last = entry;
    state.log.unshift(entry);
    state.log.length = Math.min(state.log.length, 12);

    clearAim(side);
    renderBoard(side);
    impact(side, i, result);
    play(result);
    renderStatus(true);
    renderLog(true);
    renderFleets();

    const whoText = who === 'player' ? 'Sen' : 'Bilgisayar';
    announce(`${whoText} ${coord(i)}: ${RESULT_TEXT[result]}${ship ? ', ' + ship.name : ''}.`);
    if (ship) {
      sinkHighlight(side, ship);
      if (who === 'player') toast('Gemi Batırıldı', `Düşman ${ship.name} (${ship.length}) denizin dibinde`, 'enemy');
      else toast('Gemin Battı', `Bilgisayar ${ship.name} (${ship.length}) gemini batırdı`, 'own');
    }

    if (board.allSunk()) {
      state.phase = 'over';
      state.winner = who;
      renderTurn();
      renderBoard('enemy');
      later(T(ship ? 1400 : 900), finish);
      return;
    }

    const wait = T(ship ? 1500 : 850);
    if (who === 'player') {
      later(wait, () => {
        state.phase = 'computer';
        renderTurn();
        renderBoard('enemy');
        computerTurn();
      });
    } else {
      later(wait, () => {
        state.phase = 'player';
        state.turn += 1;
        busy = false;
        renderTurn();
        renderBoard('enemy');
        play('ping');
      });
    }
  }

  /** Computer: Computer.chooseShot() from rules.js. A seeker hops first so the turn reads as "thinking". */
  function computerTurn() {
    busy = true;
    const target = idx(state.computer.chooseShot(N));
    const free = [];
    for (let i = 0; i < N * N; i++) if (!shotAt(state.player, i)) free.push(i);
    const hops = [free[rand(free.length)], free[rand(free.length)]];

    const seeker = fx('player', 'seek', hops[0], false);
    let t = T(520);
    later(t, () => { moveFx(seeker, hops[1]); play('tick'); });
    t += T(400);
    later(t, () => { moveFx(seeker, target); play('tick'); });
    t += T(420);
    later(t, () => { clearAim('player'); play('lock'); aim('player', target); });
    t += T(420);
    later(t, () => resolve('computer', target));
  }

  /** Show the end card: win, loss or quit, with shot statistics (main.py show_result). */
  function finish() {
    const win = state.winner === 'player';
    const quit = state.winner === 'quit';
    renderBoard('enemy'); // reveals remaining enemy ships as outlines
    const shots = shotCount(state.enemy);
    const hits = state.enemy.hits.size;

    $('#end-card').dataset.win = String(win);
    $('#end-card').dataset.quit = String(quit);
    $('#end-title').textContent = win ? 'Zafer' : quit ? 'Oyun Bırakıldı' : 'Yenilgi';
    $('#end-text').textContent = win
      ? `Düşman filosunun tamamını ${state.turn}. turda batırdın.`
      : quit
        ? 'Oyun yarıda bırakıldı. Düşman gemilerinin yerleri radarda gösteriliyor.'
        : 'Bilgisayar filonun tamamını batırdı. Kalan düşman gemileri radarda gösteriliyor.';
    $('#st-shots').textContent = shots;
    $('#st-hits').textContent = hits;
    $('#st-acc').textContent = `%${shots ? Math.round((100 * hits) / shots) : 0}`;
    $('#end').hidden = false;
    $('#btn-again').focus();
    if (!quit) play(win ? 'win' : 'lose');
    announce(win ? 'Zafer! Düşman filosu battı.' : quit ? 'Oyun yarıda bırakıldı.' : 'Yenilgi. Filonun tamamı battı.');
  }

  // Hide the end card (the boards stay visible for review).
  function closeEnd() { $('#end').hidden = true; }

  /** Q / Çık in Python: stop the game and show the boards with enemy ships revealed. */
  function quitGame() {
    if (!state || state.phase === 'over') return;
    clearTimers();
    setPaused(false);
    busy = false;
    clearAim('enemy');
    clearAim('player');
    state.phase = 'over';
    state.winner = 'quit';
    renderTurn();
    renderBoard('enemy');
    finish();
  }

  // ---------------------------------------------------------------------
  // Typed coordinates ("C4"), the way the terminal game is played
  // ---------------------------------------------------------------------
  function warn(text) {
    const el = $('#coord-warn');
    el.textContent = text ? '! ' + text : '';
    el.hidden = !text;
  }

  /** Handle the coordinate box: Q quits, a bad coordinate shows the Python error text, a good one fires. */
  function submitCoordinate(e) {
    e.preventDefault();
    const input = $('#coord-input');
    const text = input.value;
    if (!text.trim()) { warn('Bir koordinat yaz (ör. C4).'); return; }
    if (Rules.isQuitWord(text)) { input.value = ''; quitGame(); return; }
    let cell;
    try {
      cell = Rules.parseCoordinate(text);
    } catch (err) {
      warn(err.message);
      input.select();
      return;
    }
    if (!state || state.phase !== 'player' || busy || paused) {
      warn('Sıra sende değil, bilgisayarın atışını bekle.');
      return;
    }
    if (playerFire(idx(cell))) input.value = '';
    else input.select();
  }

  /** Reset everything and start a new game with freshly placed fleets. */
  function newGame() {
    clearTimers();
    setPaused(false);
    busy = false;
    closeEnd();
    warn('');
    fxLayer.enemy.textContent = '';
    fxLayer.player.textContent = '';
    state = freshState();
    renderAll();
    bootCells();
    play('ping');
    announce('Yeni oyun başladı. Sıra sende.');
  }

  // Short fade-in of the cells after the intro or a new game.
  function bootCells() {
    root.classList.add('booting');
    setTimeout(() => root.classList.remove('booting'), 1300);
  }

  // ---------------------------------------------------------------------
  // Controls: new game, pause, sound, motion
  // ---------------------------------------------------------------------
  const ICON = {
    new: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    quit: '<svg viewBox="0 0 24 24"><path d="M5 4v17"/><path d="M5 4h11l-2 4 2 4H5"/></svg>',
    motion: '<svg viewBox="0 0 24 24"><path d="M3 12c3-6 6-6 9 0s6 6 9 0"/></svg>',
  };

  // Put an icon and a label into a toolbar button.
  function setButton(id, icon, text) {
    const b = $(id);
    b.innerHTML = icon;
    b.append(document.createTextNode(text));
  }

  /** Update toolbar labels to match the pause, sound and motion settings. */
  function renderControls() {
    setButton('#btn-new', ICON.new, 'Yeni Oyun');
    setButton('#btn-quit', ICON.quit, 'Oyunu Bırak');
    setButton('#btn-pause', paused ? ICON.play : ICON.pause, paused ? 'Devam Et' : 'Duraklat');
    $('#btn-pause').setAttribute('aria-pressed', String(paused));
    setButton('#btn-sound', prefs.sound ? ICON.soundOn : ICON.soundOff, prefs.sound ? 'Ses açık' : 'Ses kapalı');
    $('#btn-sound').setAttribute('aria-pressed', String(!prefs.sound));
    setButton('#btn-motion', ICON.motion, reduced() ? 'Hareket azaltıldı' : 'Hareketi azalt');
    $('#btn-motion').setAttribute('aria-pressed', String(reduced()));
  }

  /** Pause or resume: freezes timers and animations and shows the pause screen. */
  function setPaused(value) {
    if (value === paused) return;
    if (value && (!state || state.phase === 'over')) return;
    paused = value;
    if (paused) freezeTimers(); else thawTimers();
    $('#wrap').classList.toggle('paused', paused);
    $('#veil').hidden = !paused;
    if (paused) $('#btn-resume').focus();
    renderControls();
  }

  // Sound button / M key.
  function toggleSound() {
    prefs.sound = !prefs.sound;
    store.set('sound', prefs.sound);
    renderControls();
    if (prefs.sound) play('tick');
  }

  // 'Reduce motion' button.
  function toggleMotion() {
    root.dataset.motion = reduced() ? 'full' : 'reduced';
    prefs.motion = root.dataset.motion;
    store.set('motion', prefs.motion);
    renderControls();
  }

  // ---------------------------------------------------------------------
  // Keyboard navigation on the target grid (roving tabindex)
  // ---------------------------------------------------------------------
  let focusIdx = 0;
  // Keyboard focus on the target grid: only one cell is tabbable at a time.
  function setFocus(i, move) {
    cellEls.enemy[focusIdx].tabIndex = -1;
    focusIdx = i;
    cellEls.enemy[i].tabIndex = 0;
    if (move) cellEls.enemy[i].focus();
  }

  // Show the cell under the mouse or keyboard focus in the header ('Hedef: C4').
  function showAim(i) {
    if (!state) return;
    $('#aim').textContent = state.enemy.wasShot(...rc(i)) ? `${coord(i)} zaten vuruldu` : `Hedef: ${coord(i)}`;
  }

  // ---------------------------------------------------------------------
  // Opening animation
  // ---------------------------------------------------------------------
  function runIntro() {
    const intro = $('#intro');
    if (reduced()) { bootCells(); return; }
    intro.hidden = false;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      intro.classList.add('done');
      bootCells();
      setTimeout(() => { intro.hidden = true; }, 650);
    };
    intro.addEventListener('click', end);
    document.addEventListener('keydown', end, { once: true });
    setTimeout(end, 2200);
  }

  // ---------------------------------------------------------------------
  // Wiring
  // ---------------------------------------------------------------------
  function start() {
    buildBoard('player');
    buildBoard('enemy');
    cellEls.enemy[0].tabIndex = 0;

    const enemyField = $('#board-enemy .field');
    enemyField.addEventListener('click', (e) => {
      const el = e.target.closest('.cell');
      if (el) playerFire(Number(el.dataset.i));
    });
    enemyField.addEventListener('keydown', (e) => {
      const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      const m = moves[e.key];
      if (!m) return;
      e.preventDefault();
      const r = Math.min(N - 1, Math.max(0, Math.floor(focusIdx / N) + m[0]));
      const c = Math.min(N - 1, Math.max(0, (focusIdx % N) + m[1]));
      setFocus(r * N + c, true);
    });
    enemyField.addEventListener('pointerover', (e) => {
      const el = e.target.closest('.cell');
      if (el) showAim(Number(el.dataset.i));
    });
    enemyField.addEventListener('focusin', (e) => {
      const el = e.target.closest('.cell');
      if (el) { showAim(Number(el.dataset.i)); setFocus(Number(el.dataset.i), false); }
    });
    enemyField.addEventListener('pointerleave', () => { $('#aim').textContent = 'Hedef: —'; });

    $('#btn-new').addEventListener('click', newGame);
    $('#btn-quit').addEventListener('click', quitGame);
    $('#coord-form').addEventListener('submit', submitCoordinate);
    $('#btn-pause').addEventListener('click', () => setPaused(!paused));
    $('#btn-resume').addEventListener('click', () => setPaused(false));
    $('#btn-sound').addEventListener('click', toggleSound);
    $('#btn-motion').addEventListener('click', toggleMotion);
    $('#btn-again').addEventListener('click', newGame);
    $('#btn-review').addEventListener('click', () => { closeEnd(); $('#btn-new').focus(); });

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest && e.target.closest('input')) return; // typing a coordinate
      const key = e.key.toLowerCase();
      if (key === 'p') setPaused(!paused);
      else if (key === 'm') toggleSound();
      else if (key === 'escape') { if (paused) setPaused(false); else if (!$('#end').hidden) closeEnd(); }
    });

    if (!prefs.motion && motionQuery.addEventListener) {
      motionQuery.addEventListener('change', (e) => {
        if (prefs.motion) return;
        root.dataset.motion = e.matches ? 'reduced' : 'full';
        renderControls();
      });
    }

    renderControls();

    state = freshState();
    renderAll();
    runIntro();
  }

  // Hot-reload hooks exist only when hosted as a Claude artifact; elsewhere this is a no-op.
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start);
  else start();
}
