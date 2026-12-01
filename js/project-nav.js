// PREVIOUS / NEXT PROJECT (on every project page, loaded after js/nav.js)
// In the first column (left) the cursor turns into "← PREVIOUS", in the last column (right)
// into "NEXT →". A click opens that project: the new page slides diagonally onto the old one -
// NEXT from the bottom right, PREVIOUS from the top left - while the old one moves back and fades.
//   Normally the browser does the animation itself (css "PROJECT STACKING", js/page-slide.js).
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
    prev: { en: '← PREVIOUS', de: '← ZURÜCK' },
    next: { en: 'NEXT →', de: 'WEITER →' },
  };
  const STACK_TIME = 700; // ms - keep the same as the CSS "PROJECT STACKING" animations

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
      if (e.target.closest('.nav, .lang-toggle, .size-control, a, button, input')) return null;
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
    if (PS.native || calm) {
      location.href = url; // the browser animates (css "PROJECT STACKING")
      return;
    }
    // backup: the old page sinks back, then the new one is opened
    const out = dir === 'next' ? FRAMES.outNext : FRAMES.outPrev;
    content().forEach((el) =>
      el.animate(out, { duration: STACK_TIME * 0.6, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' })
    );
    setTimeout(() => (location.href = url), STACK_TIME * 0.6);
  }

  // ---------- BACKUP ANIMATION (file://, older browsers) ----------
  const content = () => document.querySelectorAll('body > :not(.nav):not(.lang-toggle):not(.edge-cursor):not(script):not(svg)');
  const FRAMES = {
    // the new page slides in from a corner
    inNext: [{ transform: 'translate(70vw, 70vh)' }, { transform: 'none' }],
    inPrev: [{ transform: 'translate(-70vw, -70vh)' }, { transform: 'none' }],
    // the old page moves back a little and fades
    outNext: [
      { transform: 'none', opacity: 1 },
      { transform: 'translate(-6vw, -6vh)', opacity: 0.3 },
    ],
    outPrev: [
      { transform: 'none', opacity: 1 },
      { transform: 'translate(6vw, 6vh)', opacity: 0.3 },
    ],
  };

  // arriving without the browser's own transition: come in from the corner
  if ((PS.from === 'next' || PS.from === 'prev') && !PS.native) {
    if (!calm) {
      const frames = PS.from === 'next' ? FRAMES.inNext : FRAMES.inPrev;
      const running = [...content()].map((el) =>
        el.animate(frames, { duration: STACK_TIME, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'both' })
      );
      running.forEach((a) => (a.currentTime = 0)); // start right away (no flash of the flat page)
      Promise.all(running.map((a) => a.finished)).then(() => running.forEach((a) => a.cancel()));
    }
    document.documentElement.classList.remove('page-entering');
  }
})();
