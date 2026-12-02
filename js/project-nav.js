// PREVIOUS / NEXT PROJECT (on every project page, loaded after js/nav.js)
// In the first column (left) the cursor turns into "PREVIOUS", in the last column (right)
// into "NEXT". A click opens that project with the same FLICKER as HOME <-> ABOUT:
// the old project flickers out, the new one flickers in.
//   Normally the browser does the animation itself (css "PROJECT TO PROJECT", js/page-slide.js).
//   Backup for file:// and older browsers: the code at the bottom of this file.

(() => {
  // THE ORDER: the same as the dropdown. After the last one comes the first again.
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
  ];
  const LABELS = {
    prev: { en: 'PREVIOUS', de: 'ZURÜCK' },
    next: { en: 'NEXT', de: 'WEITER' },
  };
  const FLICKER_TIME = 500; // ms - keep the same as the CSS flicker (PAGE_FLICKER_TIME in js/nav.js)

  const here = location.pathname.split('/').pop();
  const index = PROJECTS.indexOf(here);
  const PS = window.PAGE_SLIDE || { from: null, native: false };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (index === -1) return; // not a project page

  const target = (dir) =>
    PROJECTS[(index + (dir === 'next' ? 1 : -1) + PROJECTS.length) % PROJECTS.length];

  // ---------- THE CURSOR LABEL ----------
  // only with a mouse (not on touch screens)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const label = document.createElement('div');
    label.className = 'edge-cursor';
    document.body.appendChild(label);
    let zone = null;

    // which zone is the mouse in? first or last of the 6 columns (like the gallery grid)
    function zoneAt(e) {
      // not over things you can click anyway (nav, language, size slider, links ...)
      if (e.target.closest('.nav, .lang-toggle, .sound-toggle, .size-control, .scrollbar, .grid-gallery > *, a, button, input')) return null;
      if (document.querySelector('.dropdown[open]')) return null; // dropdown open: no
      const W = document.documentElement.clientWidth;
      const column = (W - 2 * 10 - 5 * 10) / 6 + 10; // first column incl. the 10px page edge
      if (e.clientX < column) return 'prev';
      if (e.clientX > W - column) return 'next';
      return null;
    }

    addEventListener('mousemove', (e) => {
      const z = zoneAt(e);
      if (z !== zone) {
        zone = z;
        document.documentElement.classList.toggle('edge-zone', !!zone);
        label.classList.toggle('shown', !!zone);
        if (zone) {
          const lang = document.documentElement.dataset.lang === 'de' ? 'de' : 'en';
          label.textContent = LABELS[zone][lang];
          label.dataset.side = zone;
        }
      }
      label.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    });
    document.addEventListener('mouseleave', () => {
      zone = null;
      document.documentElement.classList.remove('edge-zone');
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

  // ---------- GOING THERE ----------
  function go(dir) {
    // the new page knows which way to come in (js/page-slide.js),
    // and its nav title is already in place (no PROJECTS -> title push)
    sessionStorage.setItem('pageSlideFrom', dir);
    sessionStorage.setItem('navArrived', '1');
    const url = target(dir);
    // click sound 'next' or 'previous' (SOUNDS in js/glitch-sound.js) - the page waits until it has played
    const sound = window.glitchSound;
    const soundName = dir === 'next' ? 'next' : 'previous';
    if (sound) sound.confirm(soundName);
    const wait = sound ? sound.lengthOf(soundName) : 0;
    if (PS.native || calm) {
      // the browser flickers by itself (css "PROJECT TO PROJECT")
      setTimeout(() => (location.href = url), wait);
      return;
    }
    // backup: the old page flickers out, then the new one is opened
    flicker('out');
    setTimeout(() => (location.href = url), Math.max(wait, FLICKER_TIME / 2));
  }

  // ---------- BACKUP FLICKER (file://, older browsers) ----------
  // the same steps as the CSS "page-flicker-out" / "page-flicker-in": each step jumps straight
  // to its opacity, no fading in between
  const content = () => document.querySelectorAll('body > :not(.nav):not(.lang-toggle):not(.sound-toggle):not(.scrollbar):not(.edge-cursor):not(script):not(svg)');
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

  // arriving without the browser's own transition: flicker in
  if ((PS.from === 'next' || PS.from === 'prev') && !PS.native) {
    if (!calm) {
      const running = flicker('in');
      Promise.all(running.map((a) => a.finished)).then(() => running.forEach((a) => a.cancel()));
    }
    document.documentElement.classList.remove('page-entering');
  }
})();
