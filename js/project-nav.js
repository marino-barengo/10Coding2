// PREVIOUS / NEXT (on every project page and ABOUT, loaded after js/nav.js)
//   PREVIOUS (left edge):  the page you visited before this one (PAGE_TRAIL in js/page-slide.js)
//   NEXT     (right edge): the next page in THE ORDER below
// At the edges the cursor turns into these words (on phones / tablets: a swipe, see SWIPE). A click opens that page with the same FLICKER as HOME <-> ABOUT:
// the old project flickers out, the new one flickers in.
//   Normally the browser does the animation itself (css "PROJECT TO PROJECT", js/page-slide.js).
//   Backup for file:// and older browsers: the code at the bottom of this file.

(() => {
  // THE ORDER: the same as the dropdown, then ABOUT. After the last one comes the first again.
  const PROJECTS = [
    // 2026
    'nevereatsoggywaffles.html',
    'fanfare.html',
    'cancerous.html',
    'toutbouge.html',
    // 2025
    'trafficjam.html',
    'cmy.html',
    'organicmatter.html',
    // 2024
    'timelessdesign.html',
    'nokia3410.html',
    // 2023-2026
    'experimental.html',
    'about.html',
  ];
  const EDGE_SHARE = 1 / 3; // how wide the PREVIOUS / NEXT areas are: share of the first / last column (1 = the whole column)
  const LABELS = {
    prev: { en: 'PREVIOUS', de: 'ZURÜCK' },
    next: { en: 'NEXT', de: 'WEITER' },
  };
  const FLICKER_TIME = 500; // ms - keep the same as the CSS flicker (PAGE_FLICKER_TIME in js/nav.js)

  const here = location.pathname.split('/').pop();
  const index = PROJECTS.indexOf(here);
  const PS = window.PAGE_SLIDE || { from: null, native: false };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (index === -1) return; // not one of these pages

  const target = (dir) =>
    dir === 'next' ? PROJECTS[(index + 1) % PROJECTS.length] : window.PAGE_TRAIL && PAGE_TRAIL.previous();

  // ---------- THE CURSOR LABEL ----------
  // only with a mouse (not on touch screens)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const label = document.createElement('div');
    label.className = 'edge-cursor';
    document.body.appendChild(label);
    let zone = null;

    // which zone is the mouse in? part of the first or last of the 6 columns (like the gallery grid)
    function zoneAt(e) {
      // not over things you can click anyway (nav, language, size slider, links ...)
      if (e.target.closest('.nav, .lang-toggle, .sound-toggle, .size-control, .scrollbar, .grid-gallery > *, .doll, .cv, a, button, input')) return null;
      if (document.querySelector('.dropdown[open]')) return null; // dropdown open: no
      // ?#@!+/ page, a picture is clicked big: a click only closes it (js/grid-gallery.js)
      if (document.body.classList.contains('picture-pinned')) return null;
      const W = document.documentElement.clientWidth;
      const column = (W - 2 * 10 - 5 * 10) / 6 + 10; // first column incl. the 10px page edge
      const area = column * EDGE_SHARE;
      if (e.clientX < area) return target('prev') ? 'prev' : null;   // (no page visited before: nothing)
      if (e.clientX > W - area) return 'next';
      return null;
    }

    // GLITCH between the square cursor and PREVIOUS / NEXT (both ways):
    // the square and the label flicker and jump ("cursor-glitch" in style.css),
    // and the letters scramble through these signs before the word appears (or disappears)
    const GLITCH_TIME = 280;                     // ms - keep the same as in style.css
    const GLITCH_SIGNS = '?#@!+/%&*$<>[]';
    let glitchTimer = null, scrambleTimer = null;
    function glitch(word, entering) {
      const html = document.documentElement;
      clearTimeout(glitchTimer);
      clearInterval(scrambleTimer);
      if (calm) {                                // reduced motion: no glitch, just switch
        label.textContent = word;
        label.classList.toggle('shown', entering);
        return;
      }
      html.classList.remove('cursor-glitch');
      void html.offsetWidth;                     // restart the CSS animation
      html.classList.add('cursor-glitch');
      label.classList.add('shown');
      const start = performance.now();
      const draw = () => {
        const t = Math.min(1, (performance.now() - start) / GLITCH_TIME);
        const real = entering ? t : 1 - t;       // share of the letters that are already real
        label.textContent = [...word]
          .map((c, i) => (i / word.length < real ? c : GLITCH_SIGNS[(Math.random() * GLITCH_SIGNS.length) | 0]))
          .join('');
        if (t >= 1) {
          clearInterval(scrambleTimer);
          label.textContent = word;
          if (!entering) label.classList.remove('shown');
        }
      };
      draw();
      scrambleTimer = setInterval(draw, 40);
      glitchTimer = setTimeout(() => html.classList.remove('cursor-glitch'), GLITCH_TIME);
    }

    addEventListener('mousemove', (e) => {
      const z = zoneAt(e);
      if (z !== zone) {
        const was = zone;
        zone = z;
        document.documentElement.classList.toggle('edge-zone', !!zone);
        const lang = document.documentElement.dataset.lang === 'de' ? 'de' : 'en';
        if (zone) {
          label.dataset.side = zone;
          glitch(LABELS[zone][lang], true);      // square -> PREVIOUS / NEXT
        } else {
          glitch(LABELS[was][lang], false);      // PREVIOUS / NEXT -> square
        }
      }
      label.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    });
    document.addEventListener('mouseleave', () => {
      zone = null;
      clearInterval(scrambleTimer);
      document.documentElement.classList.remove('edge-zone', 'cursor-glitch');
      label.classList.remove('shown');
    });

    // click in a zone: go there
    addEventListener(
      'click',
      (e) => {
        const z = zoneAt(e);
        if (!z) return;
        e.preventDefault();
        e.stopPropagation(); // nothing else reacts to this click
        go(z);
      },
      true
    );
  }

  // ---------- SWIPE (phones / tablets) ----------
  // There's no mouse to point at the edges, so PREVIOUS / NEXT is a swipe:
  //   swipe to the LEFT (finger moves left)  -> NEXT
  //   swipe to the RIGHT (finger moves right) -> PREVIOUS
  // Only a clear sideways swipe counts - scrolling up and down stays scrolling.
  const SWIPE_MIN = 60;      // px the finger has to travel sideways
  const SWIPE_STRAIGHT = 1.5; // ... at least this many times more sideways than up / down
  const SWIPE_TIME = 700;    // ms - a slow drag isn't a swipe
  let swipe = null;
  addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { swipe = null; return; }           // two fingers = zooming
    if (document.querySelector('.dropdown[open]')) { swipe = null; return; }
    if (e.target.closest && e.target.closest('.nav, .lang-toggle, .sound-toggle, .size-control, .scrollbar, .filters, .doll, .cv, input')) { swipe = null; return; }
    const t = e.touches[0];
    swipe = { x: t.clientX, y: t.clientY, time: performance.now() };
  }, { passive: true });
  addEventListener('touchend', (e) => {
    if (!swipe) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
    const quick = performance.now() - swipe.time < SWIPE_TIME;
    swipe = null;
    if (!quick || Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * SWIPE_STRAIGHT) return;
    go(dx < 0 ? 'next' : 'prev');
  }, { passive: true });
  addEventListener('touchcancel', () => (swipe = null), { passive: true });

  // ---------- GOING THERE ----------
  // the nav reacts too:
  //   project -> project:     the title glitches into the next one
  //   project -> ABOUT / HOME: the title turns back into PROJECTS, the box slides to ABOUT / HOME
  //   ABOUT -> project:       the title swaps in for PROJECTS, the box slides there
  let going = false;
  addEventListener('pageshow', (e) => { if (e.persisted) going = false; });
  function go(dir) {
    const page = target(dir);
    if (!page || going) return;
    going = true;
    if (dir === 'prev') window.PAGE_TRAIL.stepBack();
    // click sound 'next' or 'previous' (SOUNDS in js/glitch-sound.js) - the page waits until it has played
    const sound = window.glitchSound;
    const soundName = dir === 'next' ? 'next' : 'previous';
    if (sound) sound.confirm(soundName);
    const wait = sound ? sound.lengthOf(soundName) : 0;

    // to HOME / ABOUT: the same as clicking it in the nav
    const title = document.querySelector(`.nav > a[href="${page}"]`);
    if (title) return navBox.leave(title, wait);

    // from ABOUT to a project
    const project = document.querySelector(`.dropdown-list a[href="${page}"]`);
    if (project && !document.querySelector('.nav .swap-new')) return navBox.toProject(project, wait);

    // from project to project:
    // the new page knows which way to come in (js/page-slide.js),
    // and its nav title is already in place (no PROJECTS -> title push)
    sessionStorage.setItem('pageSlideFrom', dir);
    sessionStorage.setItem('navArrived', '1');
    // the title in the nav glitches out (css "TITLE GLITCH ON PREVIOUS / NEXT"),
    // the new page's title glitches in (see the end of this file)
    if (!calm) document.documentElement.classList.add('title-leave');
    if (PS.native || calm) {
      // the browser flickers by itself (css "PROJECT TO PROJECT")
      setTimeout(() => (location.href = page), wait);
      return;
    }
    // backup: the old page flickers out, then the new one is opened
    flicker('out');
    setTimeout(() => (location.href = page), Math.max(wait, FLICKER_TIME / 2));
  }

  // ---------- BACKUP FLICKER (file://, older browsers) ----------
  // the same steps as the CSS "page-flicker-out" / "page-flicker-in": each step jumps straight
  // to its opacity, no fading in between
  const content = () => document.querySelectorAll('body > :not(.nav):not(.lang-toggle):not(.sound-toggle):not(.scrollbar):not(.edge-cursor):not(.square-cursor):not(script):not(svg)');
  const FLICKER = {
    out: [[0, 1], [0.15, 0.2], [0.3, 1], [0.45, 0.2], [0.5, 0], [1, 0]],
    in: [[0, 0], [0.5, 0], [0.6, 1], [0.7, 0.2], [0.85, 1], [1, 1]],
  };
  function flicker(which) {
    const frames = FLICKER[which].map(([offset, opacity]) => ({ offset, opacity, easing: 'steps(1, end)' }));
    const running = [...content()].map((el) =>
      el.animate(frames, { duration: FLICKER_TIME, fill: which === 'out' ? 'forwards' : 'both' })
    );
    running.forEach((a) => (a.currentTime = 0)); // start right away (no flash of the page)
    return running;
  }

  // arriving with PREVIOUS / NEXT: the new title glitches in (css "TITLE GLITCH ON PREVIOUS / NEXT")
  if ((PS.from === 'next' || PS.from === 'prev') && !calm) {
    const html = document.documentElement;
    const title = document.querySelector('.nav .swap-new');
    if (title) {
      html.classList.add('title-arrive');
      title.addEventListener('animationend', () => html.classList.remove('title-arrive'), { once: true });
    }
  }
  // back button to a page that had glitched its title out: show the title again
  addEventListener('pageshow', (e) => {
    if (e.persisted) document.documentElement.classList.remove('title-leave');
  });

  // arriving without the browser's own transition: flicker in
  if ((PS.from === 'next' || PS.from === 'prev') && !PS.native) {
    if (!calm) {
      const running = flicker('in');
      Promise.all(running.map((a) => a.finished)).then(() => running.forEach((a) => a.cancel()));
    }
    document.documentElement.classList.remove('page-entering');
  }
})();
