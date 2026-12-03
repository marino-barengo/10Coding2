// THUMBNAILS - the ?#@!+/ page (<body class="grid-page thumbs-page">, <div class="grid-gallery">)
//
// LAYOUT - the same rules as the small boxes on home:
//   - every thumbnail is 1 cell (50px) wide; its height follows its format,
//     but it's never taller than 1.5 cells (75px) - a very tall picture gets narrower instead
//   - one empty cell (50px) between two thumbnails: a new one every 2 cells, rows every 2 cells
//   - everything sits on the 50 x 50px grid (style.css "grid-page"), centred on the screen
//
// HOVER:
//   1. the hovered thumbnail GROWS to its big size (as big as fits on the screen, keeping its format)
//   2. while it grows it PUSHES the other thumbnails away, and they push each other on
//   3. all the other thumbnails get EXPOSED (blown out, like when the dropdown is open)
//   4. once it has reached its big size, the others FLY to NEW PLACES on the grid, as a CHAIN:
//      the ones nearest the big picture take the spots of their neighbours, those move one spot
//      further out, and so on - every thumbnail only moves a short way (see assign()).
//   Too many thumbnails for the room left around a big picture? Then the big picture stays a bit
//   smaller (1 cell at a time) until every thumbnail has its own free spot - none hides behind it.
//   Everything moves EXPONENTIALLY: fast at first, slowing down more and more towards the end.
// CLICK: the picture grows to its biggest size in the middle of the screen (see PIN_... below) and
//   STAYS big until you click again - anywhere, also on the picture itself (or press Escape).
//   (A picture with a data-link: clicking it again opens that project page.) Thumbnails without a free spot fade out meanwhile.
//   Mouse off: it shrinks back, the others fly back to their usual spots, the light goes back to normal.

const THUMBS = {
  // layout (in grid cells, 1 cell = 50px)
  WIDTH: 1,          // width of a thumbnail (1 = 50px)
  MAX_H: 1.5,        // never taller than this (1.5 = 75px)
  STEP: 2,           // a new thumbnail / a new row every 2 cells (= 1 empty cell between)
  NAV_ROWS: 2,       // rows kept free at the top (the nav)
  EDGE: 1,           // cells kept free at the other screen edges

  // PHONES: if the thumbnails don't fit on the screen, the page scrolls (only on screens narrower than this, px)
  SCROLL_BELOW: 900,
  SCROLL_END: 2,     // empty rows below the last thumbnail (FILTERS, SOUND / MUTE and EN / DE sit there)

  // the big picture
  BIG_MAX_H: 18,     // at most this tall (cells), and never bigger than the screen allows
  AROUND_X: 1.5,     // around a big picture the others move closer together: a new one every 1.5 cells
                     // (2 = same as normal, but then the big pictures get smaller)
  PUSH_GAP: 0.5,     // space the pushed thumbnails keep from the big picture (cells)
  NUDGE_GAP: 0.3,    // space the thumbnails keep from each other while being pushed (cells)

  // the CLICKED picture (px): space kept free to the screen edges
  PIN_PAD: 50,       // above and below (upright and square pictures: on all sides)
  PIN_PAD_WIDE: 150, // wide pictures: at least this much left and right
  PIN_PAD_PHONE: 10, // phones / small screens (narrower than 900px): the picture is 100vw wide minus this on each side

  // SPEEDS: how much of the remaining way is done per frame (0 to 1).
  // That's what makes it exponential: big steps first, smaller and smaller towards the end.
  GROW: 0.07,        // growing / shrinking (lower = slower, longer slow-down at the end)
  PUSH: 0.35,        // how tightly the others follow the push
  RETURN: 0.06,      // flying back into the grid
  EXPOSE: 0.08,      // the light on the others coming / going
  LOAD_STEP: 25,     // page load: ms between two thumbnails flickering in (higher = slower, more stagger)
  SETTLED: 0.995,    // "reached its final size" when it's this far (then the others fly back)
};

(() => {
  const box = document.querySelector('.thumbs-page .grid-gallery');
  if (!box) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const items = [...box.querySelectorAll('img, video')].map((el) => ({
    el,
    format: 1,
    base: null,        // its spot in the grid {x, y, w, h} (px)
    big: null,         // its big size and place {x, y, w, h} (px)
    g: 0,              // how grown: 0 = thumbnail, 1 = big
    ox: 0, oy: 0,      // how far it's pushed away from its spot (px)
    p: 0,              // how pinned (clicked): 0 = not, 1 = at its clicked size
    pin: null,         // its clicked size and place {x, y, w, h} (px)
    hide: 0,           // how faded out: 1 = gone (no room next to a clicked picture)
    out: false,        // not part of the chosen filter: stays exposed (FILTERS)
    tags: (el.dataset.tags || '').split(' '),
    lit: 0,            // how exposed: 0 = normal, 1 = blown out
  }));

  // RANDOM ORDER: shuffled once on every page load, so each reload puts every thumbnail
  // on a different grid spot (the grid itself stays the same). The order in the HTML doesn't matter.
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  let hovered = null;
  let pinned = null;     // the clicked picture
  let closing = null;    // the picture that was just closed (until it's small or the mouse has left it)
  let grid = null;       // the spots thumbnails can sit on (worked out in layout())
  let newPlaces = null;  // { for: the big picture, offsets: Map } - see findNewPlaces()

  const cellSize = () =>
    parseFloat(getComputedStyle(document.body).getPropertyValue('--grid-cell')) || 50;

  function formatOf(el) {
    const w = el.naturalWidth || el.videoWidth;
    const h = el.naturalHeight || el.videoHeight;
    return w && h ? w / h : 1;
  }

  // ---------- 1. THE GRID SPOTS + THE BIG SIZES ----------
  function layout() {
    const cell = cellSize();
    const { WIDTH, MAX_H, STEP, NAV_ROWS, EDGE, BIG_MAX_H } = THUMBS;
    const W = document.documentElement.clientWidth;
    const H = innerHeight;
    const cols = Math.floor(W / cell);
    const rows = Math.floor(H / cell);

    // how many thumbnails fit in a row, and how many rows that makes
    const room = cols - 2 * EDGE;
    const perRow = Math.max(1, Math.floor((room - WIDTH) / STEP) + 1);
    const rowCount = Math.ceil(items.length / perRow);
    const usedRows = (rowCount - 1) * STEP + Math.ceil(MAX_H);
    // PHONE: they don't all fit -> the page gets as long as it needs to be, and scrolls (css "THUMBNAILS PAGE")
    const scrolls = W < THUMBS.SCROLL_BELOW && NAV_ROWS + usedRows + EDGE > rows;
    const pageRows = scrolls ? NAV_ROWS + usedRows + THUMBS.SCROLL_END : rows;
    box.style.height = W < THUMBS.SCROLL_BELOW ? pageRows * cell + 'px' : '';
    // centred on the screen (by whole cells, so it stays on the grid), below the nav
    const firstRow = Math.max(NAV_ROWS, Math.floor((rows - usedRows) / 2));

    // the part of the grid a thumbnail may use (for finding new places around a big picture)
    grid = {
      cell,
      firstCol: EDGE,
      lastCol: cols - EDGE - WIDTH,
      firstRow: NAV_ROWS,
      lastRow: pageRows - EDGE - Math.ceil(MAX_H),   // a thumbnail must still fit above the bottom edge
      // the area the big picture may use (px)
      areaX: EDGE * cell,
      areaY: NAV_ROWS * cell,
      areaW: (cols - 2 * EDGE) * cell,
      areaH: Math.min(BIG_MAX_H, rows - NAV_ROWS - EDGE) * cell,
      areaBottom: (pageRows - EDGE) * cell,
    };
    newPlaces = null;

    items.forEach((it, i) => {
      it.format = formatOf(it.el);
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, items.length - row * perRow);   // the last row can be shorter
      const used = (inRow - 1) * STEP + WIDTH;
      const shift = W < THUMBS.SCROLL_BELOW
        ? (W / cell - used) / 2                                      // phone: exactly centred on the screen
        : Math.max(EDGE, Math.min(cols - EDGE - used, Math.round((W / cell - used) / 2)));   // centred, by whole cells only

      // thumbnail: 1 cell wide, at most 1.5 cells tall (then narrower)
      let w = WIDTH, h = WIDTH / it.format;
      if (h > MAX_H) { h = MAX_H; w = MAX_H * it.format; }
      it.base = {
        // (phone: a very tall picture is narrower than its cell - in the middle of it)
        x: (shift + (i % perRow) * STEP + (W < THUMBS.SCROLL_BELOW ? (WIDTH - w) / 2 : 0)) * cell,
        y: (firstRow + row * STEP) * cell,
        w: w * cell,
        h: h * cell,
      };

      it.big = bigRect(it, grid.areaH);   // as big as fits (checked again on hover, see fitBig())
      it.fitted = false;
      it.pin = pinRect(it, W, H);
    });
  }

  // the big picture of a thumbnail, at most maxH tall (px): as big as fits in the area,
  // keeping the format, centred on the thumbnail, inside the area, top-left corner on a grid line
  function bigRect(it, maxH) {
    const { cell, areaX, areaY, areaW, areaBottom } = grid;
    let bw = areaW, bh = areaW / it.format;
    if (bh > maxH) { bh = maxH; bw = maxH * it.format; }
    const cx = it.base.x + it.base.w / 2, cy = it.base.y + it.base.h / 2;
    let bx = Math.round((cx - bw / 2) / cell) * cell;
    let by = Math.round((cy - bh / 2) / cell) * cell;
    bx = Math.max(areaX, Math.min(areaX + areaW - bw, bx));
    by = Math.max(areaY, Math.min(areaBottom - bh, by));
    return { x: bx, y: by, w: bw, h: bh };
  }

  // the clicked picture: as big as the screen allows (PIN_...), in the middle of it
  function pinRect(it, W, H) {
    const wide = it.format > 1;
    const padX = W < 900 ? THUMBS.PIN_PAD_PHONE : wide ? THUMBS.PIN_PAD_WIDE : THUMBS.PIN_PAD;
    const h = Math.min(H - 2 * THUMBS.PIN_PAD, (W - 2 * padX) / it.format);
    const w = h * it.format;
    const top = W < THUMBS.SCROLL_BELOW ? scrollY : 0;   // the part you see
    return { x: (W - w) / 2, y: top + (H - h) / 2, w, h };
  }

  // on hover: make the big picture smaller (1 cell at a time) until every other thumbnail
  // finds a free spot around it. Worked out once per picture (again after a resize).
  function fitBig(it) {
    if (it.fitted) return;
    it.fitted = true;
    const cell = grid.cell;
    const home = (o) => [o.base.x / cell, o.base.y / cell];   // test from their usual spots
    let h = grid.areaH;
    while (true) {
      it.big = bigRect(it, h);
      const plan = assign(it, home);
      if (plan.allPlaced || h <= 2 * cell) return;
      h -= cell;
    }
  }

  // where a picture is right now (between its pushed thumbnail spot and its big size)
  function rectOf(it) {
    const s = { x: it.base.x + it.ox, y: it.base.y + it.oy, w: it.base.w, h: it.base.h };
    const mix = (a, b, t) => a + (b - a) * t;
    const at = (k) => mix(mix(s[k], it.big[k], it.g), it.pin[k], it.p);   // thumbnail -> hover size -> clicked size
    return { x: at('x'), y: at('y'), w: at('w'), h: at('h') };
  }

  // ---------- 2. THE PUSH ----------
  // Moves the centre (px, py) of a box (half sizes hw, hh) out of a rectangle r (plus gap),
  // straight away from the rectangle's centre. Returns the new centre.
  function pushOut(px, py, hw, hh, r, gap) {
    const rx = r.x + r.w / 2, ry = r.y + r.h / 2;
    const reachX = r.w / 2 + hw + gap, reachY = r.h / 2 + hh + gap;
    let dx = px - rx, dy = py - ry;
    if (Math.abs(dx) >= reachX || Math.abs(dy) >= reachY) return [px, py]; // not touching
    if (dx === 0 && dy === 0) dy = 1;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    // how far along that direction until it's clear (over the nearer side)
    const tx = ux ? (reachX - Math.abs(dx)) / Math.abs(ux) : Infinity;
    const ty = uy ? (reachY - Math.abs(dy)) / Math.abs(uy) : Infinity;
    const t = Math.min(tx, ty);
    return [px + ux * t, py + uy * t];
  }

  // where every thumbnail has to be so none touches the growing picture(s) - and they push each other on
  function pushTargets(growing) {
    const cell = cellSize();
    const gap = THUMBS.PUSH_GAP * cell, nudge = THUMBS.NUDGE_GAP * cell;
    const big = growing.map(rectOf);
    const others = items.filter((it) => !growing.includes(it));
    const pos = others.map((it) => [it.base.x + it.base.w / 2, it.base.y + it.base.h / 2]);

    for (let round = 0; round < 6; round++) {
      // out of the growing picture(s)
      others.forEach((it, i) => {
        for (const r of big) pos[i] = pushOut(pos[i][0], pos[i][1], it.base.w / 2, it.base.h / 2, r, gap);
      });
      // ... and out of each other: the one further away from the big picture moves on
      const c = big[0], cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      for (let i = 0; i < others.length; i++) {
        for (let j = i + 1; j < others.length; j++) {
          const di = Math.hypot(pos[i][0] - cx, pos[i][1] - cy);
          const dj = Math.hypot(pos[j][0] - cx, pos[j][1] - cy);
          const [near, far] = di < dj ? [i, j] : [j, i];
          const n = others[near].base;
          const r = { x: pos[near][0] - n.w / 2, y: pos[near][1] - n.h / 2, w: n.w, h: n.h };
          const f = others[far].base;
          pos[far] = pushOut(pos[far][0], pos[far][1], f.w / 2, f.h / 2, r, nudge);
        }
      }
    }
    const targets = new Map();
    others.forEach((it, i) => targets.set(it, [
      pos[i][0] - (it.base.x + it.base.w / 2),
      pos[i][1] - (it.base.y + it.base.h / 2),
    ]));
    return targets;
  }

  // ---------- 2b. NEW PLACES around the big picture ----------
  // Once the big picture has its final size, the others don't go back to where they were:
  // each one goes to a free grid spot near where it got pushed - as a CHAIN (see assign()):
  // the near ones take their neighbours' spots, those move one spot further out, and so on.
  //   A free spot: on any grid line (a little rule-breaking: not only every 2nd cell),
  //   with half an empty cell (AROUND_X) to the next thumbnail and 1 around the big picture.
  function findNewPlaces(bigIt) {
    if (newPlaces && newPlaces.for === bigIt) return newPlaces.offsets;
    const cell = grid.cell;
    // from where each one is right now (pushed away), in cells
    const now = (o) => [(o.base.x + o.ox) / cell, (o.base.y + o.oy) / cell];
    const plan = assign(bigIt, now, true);
    if (bigIt === pinned) {   // not everyone fits next to a clicked picture: the rest fade out
      newPlaces = { for: bigIt, offsets: plan.offsets, lost: plan.lost };
      return plan.offsets;
    }
    // (if that leaves one without a spot: from their usual spots instead - fitBig() made sure that fits)
    const offsets = plan.allPlaced ? plan.offsets
      : assign(bigIt, (o) => [o.base.x / cell, o.base.y / cell], true).offsets;
    newPlaces = { for: bigIt, offsets };
    return offsets;
  }

  // hands out the free spots around bigIt. from(it) = where it starts, in cells.
  // polish = also even out the trips (see POLISH below) - only for the real move
  function assign(bigIt, from, polish = false) {
    const { cell, firstCol, lastCol, firstRow, lastRow } = grid;
    const b = bigIt === pinned ? bigIt.pin : bigIt.big;
    const others = items.filter((it) => it !== bigIt);

    // every spot (also half-way between two grid lines) that isn't too close to the big picture (in cells)
    const bx = b.x / cell, by = b.y / cell, bw = b.w / cell, bh = b.h / cell;
    let spots = [];
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col += 0.5) {
        const clear = col + THUMBS.WIDTH <= bx - 1 || col >= bx + bw + 1 ||
                      row + THUMBS.MAX_H <= by - 1 || row >= by + bh + 1;
        if (clear) spots.push([col, row]);
      }
    }

    const at = new Map(others.map((it) => [it, from(it)]));
    // how far a spot (its middle) is from the big picture's edge, in cells (0 = touching / under it)
    const toBig = ([c, r]) => {
      const mx = c + THUMBS.WIDTH / 2, my = r + THUMBS.MAX_H / 2;
      return Math.hypot(Math.max(bx - mx, 0, mx - (bx + bw)), Math.max(by - my, 0, my - (by + bh)));
    };

    // CHAIN PUSH: the one CLOSEST to the big picture chooses first and simply takes the free spot
    // nearest to where it was pushed - even if that's the usual spot of another thumbnail.
    // That one is then pushed on to the next spot outwards, and so on, like a row of dominoes,
    // until the chain reaches empty space. So every thumbnail only moves a short way
    // (instead of a few making a long trip around everyone else).
    //   OUTWARD: a spot closer to the big picture than where it is now costs extra,
    //   so the chain keeps going AWAY from the big picture instead of sideways or back.
    const OUTWARD = 1.5;
    const allSpots = spots;
    const order = [...others].sort((a, b) => toBig(at.get(a)) - toBig(at.get(b)));
    const spotOf = new Map();   // thumbnail -> [col, row]
    for (const it of order) {
      if (!spots.length) break;   // no room left (the rest go back to their own spot)
      const p = at.get(it), dp = toBig(p);
      let best = null, bestCost = Infinity;
      for (const s of spots) {
        const cost = Math.hypot(s[0] - p[0], s[1] - p[1]) + OUTWARD * Math.max(0, dp - toBig(s));
        if (cost < bestCost) { bestCost = cost; best = s; }
      }
      spotOf.set(it, best);
      // spots too close to the one just taken are gone (half an empty cell between, rows 2 apart)
      spots = spots.filter(([c, r]) => Math.abs(c - best[0]) >= THUMBS.AROUND_X || Math.abs(r - best[1]) >= THUMBS.STEP);
    }
    const allPlaced = spotOf.size === others.length;

    // POLISH (only for the real move, not while fitBig() is just testing sizes):
    // swap two thumbnails' spots, or move one to a still-free spot, whenever that makes the
    // trips more EVEN. The trips are counted SQUARED, so one long trip of 6 cells (36) is worse
    // than three short ones of 2 (3 x 4 = 12) - that's what turns long trips into chains.
    if (polish && allPlaced) {
      const placedList = [...spotOf.keys()];
      const cost = (it, s) => { const p = at.get(it); return (s[0] - p[0]) ** 2 + (s[1] - p[1]) ** 2; };
      const free = (s, except) => placedList.every((o) => o === except ||
        Math.abs(spotOf.get(o)[0] - s[0]) >= THUMBS.AROUND_X || Math.abs(spotOf.get(o)[1] - s[1]) >= THUMBS.STEP);
      for (let pass = 0, better = true; better && pass < 30; pass++) {
        better = false;
        for (let i = 0; i < placedList.length; i++) {
          const a = placedList[i];
          for (let j = i + 1; j < placedList.length; j++) {
            const b = placedList[j], sa = spotOf.get(a), sb = spotOf.get(b);
            if (cost(a, sb) + cost(b, sa) < cost(a, sa) + cost(b, sb) - 0.01) {
              spotOf.set(a, sb); spotOf.set(b, sa); better = true;
            }
          }
          for (const s of allSpots) {
            if (cost(a, s) < cost(a, spotOf.get(a)) - 0.01 && free(s, a)) { spotOf.set(a, s); better = true; }
          }
        }
      }
    }

    const offsets = new Map();
    others.forEach((it) => {
      const s = spotOf.get(it);
      offsets.set(it, s ? [s[0] * cell - it.base.x, s[1] * cell - it.base.y] : [0, 0]);
    });
    return { offsets, allPlaced, lost: new Set(others.filter((it) => !spotOf.has(it))) };
  }

  // ---------- 3. EVERY FRAME ----------
  // "rate" per frame, corrected for the screen's refresh rate (so 120Hz isn't twice as fast)
  const step = (rate, dt) => (calm ? 1 : 1 - Math.pow(1 - rate, dt / 16.67));

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(64, now - last);
    last = now;

    // grow / shrink (a clicked picture stays big, whatever is hovered)
    const active = pinned || hovered;
    for (const it of items) {
      const pinGoal = it === pinned ? 1 : 0;
      it.p += (pinGoal - it.p) * step(THUMBS.GROW, dt);
      if (Math.abs(pinGoal - it.p) < 0.0005) it.p = pinGoal;
      const goal = it === active ? 1 : 0;
      it.g += (goal - it.g) * step(THUMBS.GROW, dt);
      if (Math.abs(goal - it.g) < 0.0005) it.g = goal;
    }

    // where the others go:
    //   still growing (not at its final size yet) -> pushed away
    //   at its final size                         -> fly to their NEW places around it
    //   nothing hovered                           -> fly back to their usual spots
    const growing = items.filter((it) => it === active &&
      (it === pinned ? Math.min(it.g, it.p) : it.g) < THUMBS.SETTLED);
    let targets = null, rate = THUMBS.RETURN;
    if (growing.length) { targets = pushTargets(growing); rate = THUMBS.PUSH; }
    else if (active) targets = findNewPlaces(active);
    for (const it of items) {
      const t = targets && targets.get(it);
      const [gx, gy] = t || [0, 0];
      it.ox += (gx - it.ox) * step(rate, dt);
      it.oy += (gy - it.oy) * step(rate, dt);
      if (Math.abs(gx - it.ox) < 0.05) it.ox = gx;
      if (Math.abs(gy - it.oy) < 0.05) it.oy = gy;

      // the light: on everything except the hovered one, while something is hovered
      const lit = it.out || (active && it !== active) ? 1 : 0;   // (or not part of the chosen filter)
      it.lit += (lit - it.lit) * step(THUMBS.EXPOSE, dt);
      if (Math.abs(lit - it.lit) < 0.002) it.lit = lit;

      // no free spot next to the clicked picture: fade out
      const hide = pinned && newPlaces && newPlaces.for === pinned && newPlaces.lost && newPlaces.lost.has(it) ? 1 : 0;
      it.hide += (hide - it.hide) * step(THUMBS.EXPOSE, dt);
      if (Math.abs(hide - it.hide) < 0.002) it.hide = hide;
    }

    // draw
    for (const it of items) {
      const r = rectOf(it);
      const s = it.el.style;
      s.pointerEvents = it.out ? 'none' : '';   // exposed by the filter: no hover, no click
      s.left = r.x + 'px';
      s.top = r.y + 'px';
      s.width = r.w + 'px';
      s.height = r.h + 'px';
      s.zIndex = it.g > 0 || it.p > 0 ? 10 + Math.round((it.g + it.p) * 100) : 1;   // the growing one on top
      s.setProperty('--lit', it.lit.toFixed(3));
      s.setProperty('--hide', it.hide.toFixed(3));
    }
    requestAnimationFrame(frame);
  }

  // ---------- 4. WHICH ONE IS HOVERED ----------
  const itemAt = (e) => {
    const el = e.target.closest && e.target.closest('.grid-gallery > *');
    return (el && items.find((o) => o.el === el)) || null;
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;   // fingers scroll and tap, they don't hover
    if (pinned) return;   // a clicked picture stays until the next click
    let it = itemAt(e);
    // just closed with a click on the picture: it shrinks all the way, even though the mouse is still on it
    if (it && it === closing && it.g > 0) it = null;
    else closing = null;
    // a new one, only while it's still small (so a grown picture doesn't jump in size)
    if (it && it !== hovered && it.g === 0) fitBig(it);
    hovered = it;
  });
  document.documentElement.addEventListener('pointerleave', () => (hovered = null));

  // ---------- 5. CLICK: stays big until the next click ----------
  const sound = (name) => window.glitchSound && glitchSound.confirm(name);   // js/glitch-sound.js
  let leaving = false;   // a project page is about to open
  // back button: the page comes back as it was left - clickable again
  addEventListener('pageshow', (e) => { if (e.persisted) leaving = false; });
  function unpin(quiet) {
    if (!quiet) sound('imageClose');
    closing = pinned;
    pinned = null;
    document.body.classList.remove('picture-pinned');
    hovered = null;
    newPlaces = null;
  }
  addEventListener('click', (e) => {
    const it = itemAt(e);
    if (pinned) {
      // on the big picture itself, if it has a data-link: open its project (the same way as from home)
      if (it === pinned && it.el.dataset.link) {
        if (leaving) return;
        leaving = true;
        sound('image');
        sessionStorage.setItem('pageSlideFrom', 'any');   // the project page flickers in
        const wait = window.glitchSound ? glitchSound.lengthOf('image') : 0;
        setTimeout(() => (location.href = it.el.dataset.link), wait);
        return;
      }
      if (leaving) return;
      // anywhere else: everything flies back (a button there makes its own sound)
      unpin(e.target.closest('.nav, .lang-toggle, .sound-toggle, .filters button'));
      return;
    }
    if (!it) return;
    if (it.g === 0) fitBig(it);     // (touch: there was no hover before the tap)
    sound('image');
    it.pin = pinRect(it, document.documentElement.clientWidth, innerHeight);   // where you've scrolled to
    pinned = it;
    document.body.classList.add('picture-pinned');   // switches PREVIOUS / NEXT off (js/project-nav.js)
    newPlaces = null;
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pinned) unpin();
  });

  // ---------- 6. FILTERS ----------
  // Like the nav: black boxes slide under the chosen words (css "FILTERS"). Several can be chosen:
  //   SKETCHES / COLLAGES / EXPERIMENTS / PHOTOGRAPHY: pictures of ANY of the chosen ones
  //   B&W / COLOUR: narrows that down (SKETCHES + B&W = the black and white sketches)
  // All other pictures get EXPOSED (the same light as around a clicked picture).
  // ALL (or switching the last one off, or choosing every one): nothing is exposed.
  // NARROW SCREENS: the word FILTERS opens / closes the options (upwards); it has a box
  // while they are open, and while anything but ALL is chosen.
  const bar = document.querySelector('.filters');
  if (bar) {
    const TONES = ['bw', 'colour'];
    const OPEN_TIME = 700, CLOSE_TIME = 300;       // ms - css "opening" (0.4s + the delays) / "closing"
    const narrow = matchMedia('(max-width: 899.98px)');
    const title = bar.querySelector('.filters-title');
    const list = bar.querySelector('.filters-list');
    const options = [...list.querySelectorAll('button')];
    const all = options.find((b) => b.dataset.filter === 'all');
    const chosen = new Set([all]);
    const boxes = new Map();                       // option -> its box
    options.forEach((b, i) => b.style.setProperty('--i', i));

    function newBox(parent) {
      const el = document.createElement('span');
      el.className = 'nav-box';
      parent.appendChild(el);
      return el;
    }
    // put a box under a word (instant = without sliding)
    function place(el, b, instant) {
      if (instant) el.style.transition = 'none';
      el.style.left = b.offsetLeft + 'px';
      el.style.top = b.offsetTop + 'px';
      el.style.width = b.offsetWidth + 'px';
      el.style.height = b.offsetHeight + 'px';
      if (instant) { el.offsetWidth; el.style.transition = ''; }
    }
    const titleBox = newBox(bar);
    titleBox.classList.add('title-box');

    function mark() {
      options.forEach((b) => {
        b.classList.toggle('active', chosen.has(b));
        b.setAttribute('aria-pressed', chosen.has(b));
      });
      const on = narrow.matches && (bar.classList.contains('open') || !chosen.has(all));
      titleBox.style.opacity = on ? 1 : 0;
      title.classList.toggle('active', on);
    }

    // every chosen word has its own box: boxes of words that were switched off slide to the new one
    function moveBoxes() {
      const off = [...boxes.keys()].filter((b) => !chosen.has(b));
      const on = [...chosen].filter((b) => !boxes.has(b));
      on.forEach((b) => {
        const from = off.shift();
        const el = from ? boxes.get(from) : newBox(list);
        boxes.delete(from);
        boxes.set(b, el);
        place(el, b, !from);
      });
      off.forEach((b) => {
        const el = boxes.get(b);
        boxes.delete(b);
        if (on.length) place(el, on[0]);           // (several -> ALL: they all slide there)
        else el.style.opacity = 0;
        setTimeout(() => el.remove(), 450);
      });
    }
    function placeAll() {
      boxes.forEach((el, b) => place(el, b, true));
      place(titleBox, title, true);
    }

    // the clicked word glitches; it keeps its width while the letters scramble, so nothing next to it moves
    function hold(b) {
      b.style.width = getComputedStyle(b).width;
    }
    function glitch(b) {
      if (calm) return;
      hold(b);
      b.classList.remove('glitch');
      b.offsetWidth;
      b.classList.add('glitch');
    }
    bar.addEventListener('animationend', (e) => {
      if (e.animationName !== 'title-glitch-in') return;
      e.target.classList.remove('glitch');
      setTimeout(() => (e.target.style.width = ''), 60);   // (the last scramble step)
    });

    // NARROW: open / close the options
    let timer = null;
    function toggle(open) {
      clearTimeout(timer);
      if (!calm) options.forEach(hold);
      placeAll();
      bar.classList.remove('opening', 'closing');
      bar.classList.toggle('open', open);
      title.setAttribute('aria-expanded', open);
      bar.classList.add(open ? 'opening' : 'closing');
      mark();
      timer = setTimeout(() => {
        bar.classList.remove('opening', 'closing');
        options.forEach((b) => (b.style.width = ''));
      }, calm ? 0 : open ? OPEN_TIME : CLOSE_TIME);
    }

    function choose(b) {
      if (b === all) { chosen.clear(); chosen.add(all); }
      else {
        chosen.delete(all);
        if (!chosen.delete(b)) chosen.add(b);
        // none left, or every single one chosen: that's ALL
        if (!chosen.size || chosen.size === options.length - 1) { chosen.clear(); chosen.add(all); }
      }
      mark();
      moveBoxes();
      const words = [...chosen].map((o) => o.dataset.filter);
      const kinds = words.filter((w) => w !== 'all' && !TONES.includes(w));
      const tones = words.filter((w) => TONES.includes(w));
      items.forEach((it) => {
        const fits = (group) => !group.length || group.some((w) => it.tags.includes(w));
        it.out = !(fits(kinds) && fits(tones));
      });
      hovered = null;
    }

    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b === title) {
        if (!narrow.matches) return;
        sound('filter');
        glitch(title);
        toggle(!bar.classList.contains('open'));
        return;
      }
      sound('filter');
      glitch(b);
      choose(b);
    });
    // a tap anywhere else closes the options (and does nothing else, except on the nav and the toggles)
    addEventListener('click', (e) => {
      if (!bar.classList.contains('open') || bar.contains(e.target)) return;
      toggle(false);
      if (e.target.closest('.nav, .lang-toggle, .sound-toggle')) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !bar.classList.contains('open')) return;
      toggle(false);
      title.focus();
    });

    function update() {                            // (also after EN / DE: the words change width)
      title.tabIndex = narrow.matches ? 0 : -1;
      if (!narrow.matches) {
        clearTimeout(timer);
        bar.classList.remove('open', 'opening', 'closing');
        options.forEach((b) => (b.style.width = ''));
      }
      mark();
      placeAll();
    }
    addEventListener('resize', update);
    addEventListener('load', update);
    mark();
    moveBoxes();
    update();
  }

  // ---------- START ----------
  items.forEach((it) => {
    it.el.draggable = false;
    it.el.addEventListener('load', layout);
    it.el.addEventListener('loadedmetadata', layout);
  });
  addEventListener('resize', layout);
  layout();
  requestAnimationFrame(frame);

  // ---------- LOADING ----------
  // like the boxes on home: the thumbnails flicker in one after the other, but in a RANDOM order
  // all over the screen (css "thumb-in"). Each one waits for its own picture, but a slow one doesn't hold up the rest.
  const turns = items.map((_, i) => i);      // 0, 1, 2 ... shuffled: whose turn it is when
  for (let i = turns.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [turns[i], turns[j]] = [turns[j], turns[i]];
  }
  items.forEach((it, i) => {
    const { el } = it;
    const loaded = new Promise((done) => {
      if (el.complete || el.readyState >= 1) return done();
      ['load', 'loadedmetadata', 'error'].forEach((type) => el.addEventListener(type, done, { once: true }));
    });
    const turn = new Promise((done) => setTimeout(done, calm ? 0 : turns[i] * THUMBS.LOAD_STEP));
    Promise.all([loaded, turn]).then(() => el.classList.add('shown'));
  });
})();
