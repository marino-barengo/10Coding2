// TITLE GLITCH - the letters of the nav title scramble while it changes
// (PROJECTS <-> the project title, when the dropdown opens / closes or a project is chosen).
// The flicker and the slices are the CSS animations "title-glitch-in" / "title-glitch-out"
// in style.css - this only adds the letters, and it starts by itself whenever one of those plays:
//   glitching IN:  the real letters appear from the MIDDLE of the word outwards
//   glitching OUT: the word breaks up from the MIDDLE outwards
// Same signs as the PREVIOUS / NEXT cursor (js/project-nav.js).

(() => {
  const SIGNS = '?#@!+/%&*$<>[]';
  const STEP = 40;   // ms between two scrambles
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const running = new Map();   // word element -> { real text, what it shows now, timer }

  function scramble(el, entering) {
    // already scrambling? start again from its real text
    // (unless the page put a new word in meanwhile, e.g. the chosen title or EN / DE)
    const before = running.get(el);
    if (before) clearInterval(before.timer);
    const real = before && el.textContent === before.shown ? before.real : el.textContent;
    const time = parseFloat(getComputedStyle(el).animationDuration) * 1000 || 400;

    // how far each letter is from the middle: 0 = middle, 1 = first / last letter
    const mid = (real.length - 1) / 2;
    const away = [...real].map((_, i) => (mid ? Math.abs(i - mid) / mid : 0));

    const start = performance.now();
    const state = { real, shown: real, timer: null };
    const draw = () => {
      // the page changed the word itself meanwhile: stop, keep the new word
      if (el.textContent !== state.shown) {
        clearInterval(state.timer);
        running.delete(el);
        return;
      }
      const t = Math.min(1, (performance.now() - start) / time);
      el.textContent = state.shown = [...real].map((c, i) => {
        if (c === ' ') return ' ';                        // keep the gaps between words
        const isReal = entering ? away[i] <= t : away[i] > t;
        return isReal ? c : SIGNS[(Math.random() * SIGNS.length) | 0];
      }).join('');
      if (t >= 1) {
        clearInterval(state.timer);
        el.textContent = state.shown = real;              // always ends on the real word
        running.delete(el);
      }
    };
    running.set(el, state);
    draw();
    state.timer = setInterval(draw, STEP);
  }

  document.addEventListener('animationstart', (e) => {
    if (e.animationName === 'title-glitch-in') scramble(e.target, true);
    if (e.animationName === 'title-glitch-out') scramble(e.target, false);
  });
})();
