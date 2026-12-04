// FAVICON - the icon in the browser tab, drawn here and made to glitch now and then.
//   HOME / ABOUT:   three stacked squares            data-squares="3"
//   project pages:  one square                       data-squares="1"
//   EXPERIMENTAL:   four squares, 2 x 2              data-squares="4"
// Which one a page gets is set on its script tag:
//   <script src="js/favicon.js" data-squares="3"></script>
// Going from one page to another with a different icon, the icon MORPHS with a glitch
// (e.g. the stack collapses into one square, or one square splits into four).
// Every few seconds a short glitch: squares jump sideways, flicker, invert,
// and slices of the icon shift.
// The plain icons without movement are favicon-1.svg / favicon-3.svg / favicon-4.svg (also used
// by browsers that don't redraw the tab icon, e.g. Safari).

(() => {
  const S = 64;   // size of the drawn icon (the browser scales it down)

  // THE ICONS: every square is { x, y, s } (top-left corner and size), from back to front
  const LAYOUTS = {
    1: [{ x: 11, y: 11, s: 42 }],
    3: [{ x: 2, y: 2, s: 42 }, { x: 11, y: 11, s: 42 }, { x: 20, y: 20, s: 42 }],
    4: [{ x: 2, y: 2, s: 26 }, { x: 36, y: 2, s: 26 }, { x: 2, y: 36, s: 26 }, { x: 36, y: 36, s: 26 }],
  };
  const LINE = 4;   // line width

  const script = document.currentScript;
  const MODE = (script && LAYOUTS[script.dataset.squares]) ? script.dataset.squares : '3';

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  const clean = document.createElement('canvas');   // the frame before the slices are shifted
  clean.width = clean.height = S;
  const cctx = clean.getContext('2d');

  // the <link rel="icon"> of the page (made if the page has none)
  let link = document.querySelector('link[rel~="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }

  const rand = (a, b) => a + Math.random() * (b - a);
  const chance = (p) => Math.random() < p;
  const snap = (v) => Math.round(v / 2) * 2;   // keep it on a pixel grid, looks more digital

  const layout = (mode) => LAYOUTS[mode].map((q) => ({ ...q }));   // a copy we may change
  const base = () => layout(MODE);

  // squares: [{ x, y, s, hide, invert }] from back to front
  // slices:  how many horizontal bands get shifted
  function draw(squares, slices = 0) {
    cctx.clearRect(0, 0, S, S);
    cctx.lineWidth = LINE;
    for (const q of squares) {
      if (q.hide) continue;
      cctx.fillStyle = q.invert ? '#000' : '#fff';
      cctx.strokeStyle = q.invert ? '#fff' : '#000';
      cctx.fillRect(q.x, q.y, q.s, q.s);
      cctx.strokeRect(q.x, q.y, q.s, q.s);
    }

    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(clean, 0, 0);
    for (let i = 0; i < slices; i++) {
      const y = snap(rand(0, S - 8));
      const h = snap(rand(4, 14));
      const dx = snap(rand(4, 12)) * (chance(0.5) ? 1 : -1);
      ctx.clearRect(0, y, S, h);
      ctx.drawImage(clean, 0, y, S, h, dx, y, S, h);
    }
    link.href = canvas.toDataURL('image/png');
  }

  // one broken frame
  function glitchFrame() {
    let squares = base();
    // project page: the old stack flickers back behind the single square
    if (MODE === '1' && chance(0.45)) {
      const stack = layout('3');
      squares = [stack[0], ...squares, stack[2]];
    }
    for (const q of squares) {
      if (chance(0.5)) q.x += snap(rand(-8, 8));
      if (chance(0.12)) q.hide = true;
      if (chance(0.15)) q.invert = true;
    }
    draw(squares, chance(0.6) ? Math.ceil(rand(0, 3)) : 0);
  }

  // only ONE thing runs at a time (a burst or a morph) - starting one stops the other
  let timer = null;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

  // a short burst of broken frames, then calm again
  function burst(done) {
    let frames = Math.round(rand(3, 6));
    const next = () => {
      if (frames-- > 0) {
        glitchFrame();
        later(next, rand(45, 90));
      } else {
        draw(base());
        done && done();
      }
    };
    next();
  }

  function loop() {
    later(() => burst(loop), rand(1500, 4500));
  }

  // MORPH from one icon to another, glitching on the way.
  // t = 0: the icon before, t = 1: this page's icon. The steps jump back and forth on purpose,
  // so it flickers between the two like a bad signal before it settles.
  const STEPS = [0, 1, 0, 0.33, 0.66, 0.33, 1, 0.66, 1];

  function morph(fromMode, done) {
    const from = layout(fromMode);
    const to = base();
    // both need the same number of squares: the extra ones come out of / go into
    // the square that is nearest in the list (e.g. 1 -> 4: all four come out of the one)
    const n = Math.max(from.length, to.length);
    const pick = (list, i) => list[Math.min(list.length - 1, Math.floor(i * list.length / n))];
    const pairs = Array.from({ length: n }, (_, i) => [pick(from, i), pick(to, i)]);

    let i = 0;
    const next = () => {
      if (i >= STEPS.length) { draw(base()); done(); return; }
      const t = STEPS[i++];
      const last = i === STEPS.length;
      const squares = pairs.map(([a, b]) => {
        const q = {
          x: snap(a.x + (b.x - a.x) * t),
          y: snap(a.y + (b.y - a.y) * t),
          s: snap(a.s + (b.s - a.s) * t),
        };
        if (!last) {
          if (chance(0.45)) q.x += snap(rand(-8, 8));
          if (chance(0.15)) q.invert = true;
          if (chance(0.08)) q.hide = true;
        }
        return q;
      });
      draw(squares, last ? 0 : Math.ceil(rand(0, 3)));
      later(next, rand(50, 110));
    };
    next();
  }

  // which icon the page before showed (remembered for this tab only)
  const KEY = 'faviconSquares';
  function arrive() {
    let before = sessionStorage.getItem(KEY);
    if (!LAYOUTS[before]) before = '3';   // first page of the visit: as if coming from HOME
    sessionStorage.setItem(KEY, MODE);
    if (before === MODE) {                // same icon as the page before: no morph
      draw(base());
      loop();
      return;
    }
    draw(layout(before));                 // start as the icon of the page before...
    later(() => morph(before, loop), 300);   // ...then morph into this one
  }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    sessionStorage.setItem(KEY, MODE);
    draw(base());   // just the icon, no movement
    return;
  }

  arrive();
  // browser BACK / FORWARD can bring a page back without loading it again: check again
  addEventListener('pageshow', (e) => { if (e.persisted) arrive(); });
})();
