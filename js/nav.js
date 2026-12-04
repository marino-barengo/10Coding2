// INDEX DROPDOWN
// - opening and closing are both animated (the animations themselves are in style.css)
// - choosing a project: it gets a box, the dropdown closes as usual,
//   and in the nav the project title swaps in for INDEX (same animation as closing
//   the dropdown on a project page). Then the project page opens.

// Coming from a project click on another page? Then the title is already in place:
// don't play the INDEX -> title animation again.
if (sessionStorage.getItem('navArrived')) {
  sessionStorage.removeItem('navArrived');
  document.documentElement.classList.add('arrived');
}

// Project page: once the title has pushed INDEX away for the first time,
// mark it as "in place" - from then on only opening/closing the dropdown moves it.
const swapNew = document.querySelector('.swap-new');
if (swapNew) {
  swapNew.addEventListener(
    'animationend',
    () => document.documentElement.classList.add('arrived'),
    { once: true }
  );
}

// ---------- GRAIN DISSOLVE ----------
// While the dropdown is open, the images and videos crumble into grainy specks,
// so the project names are readable on a (mostly) white page.
// How: an SVG filter with random noise works like a stencil full of holes.
// Raising THRESHOLD makes more holes -> the image falls apart.

const DISSOLVE = {
  MODE: 'bright', // 'bright' = overexposed, as if light shines on it | 'pixel' = pixelated | 'blur' = soft blur (strength in style.css: --blur) | 'grain' = crumble into specks
  BRIGHT_STEPS: [0.35, 0.7, 1], // exposure per step (0 = normal, 1 = strong): the last one = how bright it gets (strength in style.css: "BRIGHT")
  PIXEL_STEPS: [4, 8, 14, 20], // pixel block size per step (px): the last one = how coarse it gets
  GRAIN: 0.55, // size of the grain: higher = finer specks (photocopy), lower = coarser (screen print)
  STEPS: [0.2, 0.32, 0.42, 0.5, 0.56, 0.6], // threshold per step: the last one = how much is left
  STEP_TIME: 80, // ms per step - stuttering on purpose, like stop-motion (~12 fps)
  BOIL_TIME: 180, // ms: while open, the specks keep crackling (new noise). 0 = off
  WOBBLE: 3, // px the specks get pushed around - makes the edges look torn
};

const dissolve = (() => {
  // the filter, added once to the page
  const holder = document.createElement('div');
  holder.innerHTML = `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <filter id="grain-dissolve" x="0" y="0" width="100%" height="100%"
              color-interpolation-filters="sRGB">
        <!-- 1. random noise -->
        <feTurbulence type="fractalNoise" baseFrequency="${DISSOLVE.GRAIN}" numOctaves="1"
                      seed="1" result="noise"/>
        <!-- 2. turn the noise into a hard stencil: keep a pixel only where the noise
                is above the threshold (the threshold is set with "intercept") -->
        <feColorMatrix in="noise" type="matrix"
                       values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="noiseAlpha"/>
        <feComponentTransfer in="noiseAlpha" result="stencil">
          <feFuncA type="linear" slope="40" intercept="0"/>
        </feComponentTransfer>
        <!-- 3. push the image around a little, so it looks torn, not cleanly cut -->
        <feTurbulence type="turbulence" baseFrequency="0.03" numOctaves="1" seed="4" result="wobble"/>
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="0"
                           xChannelSelector="R" yChannelSelector="G" result="torn"/>
        <!-- 4. only show the image through the holes of the stencil -->
        <feComposite in="torn" in2="stencil" operator="in"/>
      </filter>
    </svg>`;
  document.body.appendChild(holder.firstElementChild);

  const noise = document.querySelector('#grain-dissolve feTurbulence');
  const threshold = document.querySelector('#grain-dissolve feFuncA');
  const displace = document.querySelector('#grain-dissolve feDisplacementMap');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let timers = [];
  let boil = null;

  function set(t) {
    threshold.setAttribute('intercept', -40 * t); // higher t = fewer specks left
    displace.setAttribute('scale', t > 0 ? DISSOLVE.WOBBLE : 0);
  }
  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    clearInterval(boil);
    boil = null;
  }

  // PIXELATED instead: an SVG filter takes one colour sample per block and spreads it over
  // the whole block. The block size grows step by step (PIXEL_STEPS), like the grain.
  if (DISSOLVE.MODE === 'pixel') {
    const holder = document.createElement('div');
    holder.innerHTML = `
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <filter id="pixelate" x="0" y="0" width="100%" height="100%">
          <!-- 1. one tiny dot in the middle of each block ... -->
          <feFlood x="2" y="2" width="1" height="1" result="dot"/>
          <!-- 2. ... repeated over the whole picture, one per block -->
          <feComposite in="dot" width="4" height="4" result="cell"/>
          <feTile in="cell" result="dots"/>
          <!-- 3. keep the picture only at those dots (= one sample per block) -->
          <feComposite in="SourceGraphic" in2="dots" operator="in" result="samples"/>
          <!-- 4. grow every sample until it fills its block -->
          <feMorphology in="samples" operator="dilate" radius="2"/>
        </filter>
      </svg>`;
    document.body.appendChild(holder.firstElementChild);
    const flood = document.querySelector('#pixelate feFlood');
    const cell = document.querySelector('#pixelate feComposite');
    const grow = document.querySelector('#pixelate feMorphology');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timers = [];

    function size(px) {
      const half = Math.floor(px / 2);
      flood.setAttribute('x', half);
      flood.setAttribute('y', half);
      cell.setAttribute('width', px);
      cell.setAttribute('height', px);
      grow.setAttribute('radius', half);
    }
    const stop = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const steps = DISSOLVE.PIXEL_STEPS;

    return {
      in() {
        stop();
        const list = calm ? steps.slice(-1) : steps;
        size(list[0]);
        document.body.classList.add('pixelated');
        list.forEach((px, i) => timers.push(setTimeout(() => size(px), i * DISSOLVE.STEP_TIME)));
      },
      out() {
        stop();
        const list = [...steps].reverse();
        list.forEach((px, i) => timers.push(setTimeout(() => size(px), i * DISSOLVE.STEP_TIME)));
        timers.push(setTimeout(() => document.body.classList.remove('pixelated'), list.length * DISSOLVE.STEP_TIME));
      },
      reset() {
        stop();
        document.body.classList.remove('pixelated');
      },
    };
  }

  // BRIGHT: the images and videos get overexposed in a few hard steps (BRIGHT_STEPS),
  // as if a bright light shines on them, so the project names are easy to read. CSS: "BRIGHT" in style.css
  if (DISSOLVE.MODE === 'bright') {
    const root = document.documentElement;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const steps = DISSOLVE.BRIGHT_STEPS;
    let timers = [];
    const stop = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const level = (v) => root.style.setProperty('--exposure', v);
    return {
      in() {
        stop();
        const list = calm ? steps.slice(-1) : steps;
        document.body.classList.add('brightened');
        list.forEach((v, i) => timers.push(setTimeout(() => level(v), i * DISSOLVE.STEP_TIME)));
      },
      out() {
        stop();
        const list = [...steps].reverse().slice(1).concat(0);
        list.forEach((v, i) => timers.push(setTimeout(() => level(v), i * DISSOLVE.STEP_TIME)));
        timers.push(setTimeout(() => document.body.classList.remove('brightened'), list.length * DISSOLVE.STEP_TIME));
      },
      reset() {
        stop();
        level(0);
        document.body.classList.remove('brightened');
      },
    };
  }

  // BLUR instead: only switches a class, CSS does the blurring and its animation
  if (DISSOLVE.MODE === 'blur') {
    return {
      in: () => document.body.classList.add('blurred'),
      out: () => document.body.classList.remove('blurred'),
      reset: () => document.body.classList.remove('blurred'),
    };
  }

  return {
    // crumble away, step by step
    in() {
      stop();
      set(0);
      document.body.classList.add('dissolving');
      const steps = calm ? DISSOLVE.STEPS.slice(-1) : DISSOLVE.STEPS;
      steps.forEach((t, i) => timers.push(setTimeout(() => set(t), i * DISSOLVE.STEP_TIME)));
      if (!calm && DISSOLVE.BOIL_TIME) {
        let seed = 1;
        boil = setInterval(() => noise.setAttribute('seed', ++seed), DISSOLVE.BOIL_TIME);
      }
    },
    // come back together, the same steps backwards
    out() {
      stop();
      const steps = [...DISSOLVE.STEPS].reverse().slice(1).concat(0);
      steps.forEach((t, i) => timers.push(setTimeout(() => set(t), i * DISSOLVE.STEP_TIME)));
      timers.push(
        setTimeout(() => document.body.classList.remove('dissolving'), steps.length * DISSOLVE.STEP_TIME)
      );
    },
    reset() {
      stop();
      set(0);
      document.body.classList.remove('dissolving');
    },
  };
})();
// other parts of a page can use the same effect (e.g. CV on ABOUT): pageExpose.in() / .out()
window.pageExpose = dissolve;

// ---------- PAGE SLIDE (HOME <-> ABOUT) - part 2 ----------
// Clicking HOME / ABOUT: the old page flickers out, the new one flickers in.
// (Still called "slide" in a few places - it used to slide sideways.)
// Normally the browser does it itself (see js/page-slide.js + css "PAGE SLIDE").
// The code below is the backup for file:// and older browsers: it flickers everything
// except the nav (its opacity).

const PAGE_FLICKER_TIME = 500; // ms - keep the same as the CSS (animation-duration in "PAGE SLIDE")

// LEAVING: the moment a page change starts, <html> gets "leaving",
// so things on the page can glitch away first (css "LEAVING", e.g. INSTAGRAM on ABOUT).
function markLeaving() {
  document.documentElement.classList.add('leaving');
}
addEventListener('pageshow', (e) => {
  if (e.persisted) document.documentElement.classList.remove('leaving'); // back button: show it again
});

const pageSlide = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // everything on the page except the nav (and scripts / the hidden filter)
  const content = () => document.querySelectorAll('body > :not(.nav):not(.lang-toggle):not(.sound-toggle):not(script):not(svg)');
  let running = [];

  // FLICKER (same steps as the CSS "page-flicker-out" / "page-flicker-in"):
  // each step jumps straight to its opacity, no fading in between
  const FLICKER = {
    out: [[0, 1], [0.15, 0.2], [0.3, 1], [0.45, 0.2], [0.5, 0], [1, 0]],
    in: [[0, 0], [0.5, 0], [0.6, 1], [0.7, 0.2], [0.85, 1], [1, 1]],
  };
  function slide(which) {
    const frames = FLICKER[which].map(([offset, opacity]) => ({ offset, opacity, easing: 'steps(1, end)' }));
    running = [...content()].map((el) =>
      el.animate(frames, { duration: PAGE_FLICKER_TIME, fill: 'both' })
    );
    // start right now (otherwise the very first frame shows the page without the slide)
    running.forEach((a) => (a.currentTime = 0));
    return Promise.all(running.map((a) => a.finished)).catch(() => {});
  }

  // position of a title in the nav: HOME 0, PROJECTS 1, ABOUT 2
  function placeOf(el) {
    const items = [...document.querySelectorAll('.nav > a, .nav > .dropdown')];
    return items.findIndex((item) => item === el || item.contains(el));
  }

  // coming in: js/page-slide.js already read which side we come from.
  // If the browser slides by itself (native), there's nothing to do here.
  const PS = window.PAGE_SLIDE || { from: null, native: false };
  // ('next' / 'prev' = project to project, handled by js/project-nav.js; every other value flickers in here)
  const from = PS.from && PS.from !== 'next' && PS.from !== 'prev' ? PS.from : null;
  if (from && !calm && !PS.native) {
    slide('in').then(() => {
      running.forEach((a) => a.cancel()); // back to normal, nothing left over
      document.documentElement.style.overflowX = '';
    });
  }
  if (PS.from !== 'next' && PS.from !== 'prev') {
    document.documentElement.classList.remove('page-entering'); // now it may be seen (already off to the side)
  }

  // back button: the old page may still be pushed aside - put it back
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    running.forEach((a) => a.cancel());
    document.documentElement.style.overflowX = '';
  });

  return {
    // going out: slide away from the clicked title
    out(link) {
      if (calm) return;
      const current = document.querySelector('.nav > a.active, .nav summary.active');
      if (!current) return;
      const goingRight = placeOf(link) > placeOf(current);
      sessionStorage.setItem('pageSlideFrom', goingRight ? 'right' : 'left');
      if (PS.native) return; // the browser slides both pages together (css "PAGE SLIDE")
      slide('out');
    },
  };
})();

// ---------- SLIDING BOX ----------
// One black box in the nav that slides (with easing, see .nav-box in style.css)
// to whatever is highlighted: the current page, INDEX while the dropdown is open,
// or the title you just clicked.

const SLIDE_TIME = 450; // ms - keep the same as the .nav-box transition in style.css
const CLOSE_TIME = 650; // ms the dropdown takes to close - keep the same as the closing animation in style.css

const navBox = (() => {
  const nav = document.querySelector('.nav');
  if (!nav) return { to() {}, home() {}, leave() {}, isLeaving: () => false };

  const box = document.createElement('span');
  box.className = 'nav-box';
  nav.appendChild(box);
  nav.classList.add('has-box'); // switches the CSS from "box behind each title" to this box

  // the title of the page you're on
  const current = () => nav.querySelector(':scope > a.active, summary.active');

  // Move the box under a title.
  // textWidth: the width of the word that will be showing (INDEX / project title),
  // in case the title is still changing its width - otherwise it's measured.
  // shift: px the title will still move sideways (e.g. ABOUT while the title before it shrinks)
  function to(el, textWidth, instant, shift = 0) {
    if (!el) {
      box.style.opacity = 0;
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const width =
      textWidth != null
        ? textWidth + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
        : r.width;

    // the middle word stays centred while its width changes, so measure from its centre
    const left = textWidth != null ? r.left + r.width / 2 - width / 2 : r.left;

    if (instant) box.style.transition = 'none';
    box.style.opacity = 1;
    box.style.left = left - navRect.left + shift + 'px';
    box.style.top = r.top - navRect.top + 'px';
    box.style.width = width + 'px';
    box.style.height = r.height + 'px';
    if (instant) {
      box.offsetWidth; // apply right now
      box.style.transition = '';
    }
  }

  let leaving = false; // true once you clicked HOME/ABOUT: the box stays on that title

  // Back to the page you're on
  function home(instant) {
    if (leaving) return;
    const el = current();
    // INDEX/title box on a project page: use the width it's heading to
    const fixedWidth = el && el.style.width ? parseFloat(el.style.width) : null;
    to(el, fixedWidth, instant);
  }

  // Click HOME / ABOUT: slide there first, then open the page
  nav.querySelectorAll(':scope > a').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      // Already on this page: don't reload. If the dropdown is open, the click
      // closes it with its animation (see "Click anywhere else" in the dropdown code)
      // and the box slides back here.
      if (link.classList.contains('active')) return;
      leave(link);
    });
  });

  // (also used by PREVIOUS / NEXT, js/project-nav.js: wait = at least this many ms before the page changes)
  function leave(link, wait = 0) {
      leaving = true;
      markLeaving();
      // on a project page: turn the title back into INDEX first (see the dropdown code),
      // so the next page doesn't jump. It tells us how far the clicked title will move.
      const shift = api.beforeLeave ? api.beforeLeave(link) : 0;
      to(link, null, false, shift);
      pageSlide.out(link); // the page slides away sideways
      // if the dropdown is open, let it finish closing before the page changes
      const dropdownOpen = document.querySelector('.dropdown[open]');
      const delay = dropdownOpen ? Math.max(SLIDE_TIME, CLOSE_TIME) : SLIDE_TIME;
      setTimeout(() => (location.href = link.href), Math.max(delay, wait));
  }

  home(true);
  addEventListener('resize', () => home(true));
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return; // back button: start fresh
    leaving = false;
    home(true);
  });

  const api = {
    to,
    home,
    leave,
    toProject: null,   // filled in by the dropdown code below
    isLeaving: () => leaving,
    setLeaving: () => (leaving = true),
    beforeLeave: null, // filled in by the dropdown code below
  };
  return api;
})();

const dropdown = document.querySelector('.dropdown');

if (dropdown) {
  const summary = dropdown.querySelector('summary');
  const list = dropdown.querySelector('.dropdown-list');

  // remember how INDEX looked, to reset it after the browser's back button
  const originalSummary = summary.innerHTML;
  const originalClass = summary.className;

  // the year next to a project works like its title: a click opens that project
  list.querySelectorAll('.year').forEach((year) =>
    year.addEventListener('click', () => year.parentElement.querySelector('a').click())
  );

  // a name that has flickered in: take its animation off (css "SETTLED")
  list.addEventListener('animationend', (e) => {
    if (e.animationName === 'name-flicker-in') e.target.classList.add('settled');
  });
  const unsettle = () => list.querySelectorAll('.settled').forEach((el) => el.classList.remove('settled'));

  // TIMING (milliseconds) - CLOSE_TIME and SLIDE_TIME are at the top of this file
  const HIGHLIGHT_TIME = 250; // how long the box sits on the chosen project before closing

  let busy = false; // true while an animation runs, so clicks don't interrupt it

  // BOX WIDTH: the box is exactly as wide as the word that's showing.
  // (Both words sit in the same spot, so without this the box would always
  //  be as wide as the longer one.) CSS animates the change.
  function fitBoxTo(word) {
    if (word) summary.style.width = word.getBoundingClientRect().width + 'px';
  }
  function fitBoxWithoutAnimation(word) {
    summary.style.transition = 'none';
    fitBoxTo(word);
    summary.offsetWidth; // apply now
    summary.style.transition = '';
  }
  // project page: box fits the title.
  // Opened directly (e.g. from an image on HOME): start at PROJECTS and grow to the title
  // together with the swap animation in style.css (.swap-old / .swap-new, 0.3s delay),
  // so HOME and ABOUT slide apart instead of jumping.
  const oldWord = summary.querySelector('.swap-old');
  const newWord = summary.querySelector('.swap-new');
  const playIntro = newWord && !document.documentElement.classList.contains('arrived');
  fitBoxWithoutAnimation(playIntro ? oldWord : newWord);
  navBox.home(true);
  if (playIntro) {
    setTimeout(() => {
      if (dropdown.open || navBox.isLeaving()) return; // you were faster than the intro
      fitBoxTo(newWord);
      navBox.home();
    }, 300);
  }

  // width of a word (INDEX / project title), or null if it doesn't exist
  const widthOf = (word) => (word ? word.getBoundingClientRect().width : null);

  // LEAVING A PROJECT PAGE for HOME / ABOUT: the title turns back into INDEX
  // (INDEX comes back down, the title drops out - CSS ".unswap") and the box shrinks,
  // so the next page, which shows INDEX, doesn't jump.
  // Returns how far the clicked title will slide sideways because of the shrinking.
  navBox.beforeLeave = (link) => {
    const index = summary.querySelector('.swap-old');
    if (!index) return 0; // not a project page: nothing to undo
    dropdown.classList.add('unswap');
    if (dropdown.open) return 0; // INDEX is already showing

    const before = parseFloat(summary.style.width);
    const after = widthOf(index);
    summary.style.width = after + 'px'; // CSS animates the shrinking

    // the title stays centred, so HOME and ABOUT each move by half the difference:
    // ABOUT (after it) moves left, HOME (before it) moves right
    const linkIsAfter = summary.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING;
    const half = (after - before) / 2;
    return linkIsAfter ? half : -half;
  };

  // Close with animation: add "closing", wait until the lines are gone, then really close
  function close() {
    busy = true;
    // project page: box grows back to the title - unless you're leaving for HOME/ABOUT,
    // then INDEX stays (that's what the next page shows)
    if (!navBox.isLeaving()) fitBoxTo(summary.querySelector('.swap-new'));
    navBox.home(); // box slides back to the page you're on
    dissolve.out(); // images come back together
    if (window.glitchSound) glitchSound.close(); // short glitch noise (js/glitch-sound.js)
    dropdown.classList.add('closing');
    setTimeout(() => {
      dropdown.open = false;
      dropdown.classList.remove('closing');
      busy = false;
    }, CLOSE_TIME);
  }

  // Click on INDEX: open, or close with animation
  summary.addEventListener('click', (e) => {
    e.preventDefault(); // we decide ourselves when it opens/closes
    if (busy) return;
    if (dropdown.open) close();
    else {
      unsettle();
      dropdown.open = true; // the opening animation starts by itself (CSS)
      fitBoxTo(summary.querySelector('.swap-old')); // project page: box shrinks to INDEX
      navBox.to(summary, widthOf(summary.querySelector('.swap-old'))); // box slides to INDEX
      dissolve.in(); // images crumble into grain
      if (window.glitchSound) glitchSound.open(); // flickering glitch noise (js/glitch-sound.js)
    }
  });

  // Click anywhere else on the page: close
  document.addEventListener('click', (e) => {
    if (dropdown.open && !busy && !dropdown.contains(e.target)) close();
  });

  // Put the chosen project's title into the nav, hidden below INDEX, ready to swap in.
  // On a project page the title is already there - only its text changes.
  function prepareTitle(title) {
    let newTitle = summary.querySelector('.swap-new');
    if (!newTitle) {
      // keep the word that's showing (PROJECTS or PROJEKTE, see js/lang.js)
      const word = summary.textContent.trim();
      summary.innerHTML =
        '<span class="swap"><span class="swap-old"></span><span class="swap-new"></span></span>';
      summary.querySelector('.swap-old').textContent = word;
      newTitle = summary.querySelector('.swap-new');
    }
    newTitle.textContent = title;
  }

  // PREVIOUS / NEXT from a page without a project title (ABOUT) to a project: the title swaps in
  // for PROJECTS and the box slides there, like choosing it in the dropdown. Then the page opens.
  const SWAP_TIME = 800; // ms - css ".swap-old / .swap-new" (0.5s + 0.3s delay)
  navBox.toProject = (link, wait = 0) => {
    busy = true;
    markLeaving();
    navBox.setLeaving();
    summary.style.transition = 'none';
    summary.style.width = getComputedStyle(summary).width;
    summary.offsetWidth;
    summary.style.transition = '';
    document.documentElement.classList.remove('arrived');   // so the swap plays
    dropdown.classList.add('picked');
    prepareTitle(link.textContent);
    summary.classList.add('active');
    const word = summary.querySelector('.swap-new');
    setTimeout(() => {
      fitBoxTo(word);
      navBox.to(summary, widthOf(word));
    }, 300);
    setTimeout(() => {
      sessionStorage.setItem('navArrived', '1');
      sessionStorage.setItem('pageSlideFrom', 'any'); // the new page flickers in
      location.href = link.href;
    }, Math.max(SWAP_TIME, wait));
  };

  // Click on a project
  list.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      if (busy) return;
      if (link.getAttribute('href') === '#') return; // this project has no page yet

      busy = true;
      markLeaving();

      // 1. box on the chosen project
      link.parentElement.classList.add('selected');
      if (window.glitchSound) glitchSound.confirm('dropdown'); // its own click sound (SOUNDS in js/glitch-sound.js)

      setTimeout(() => {
        // 2. get the title ready under INDEX ("choosing" holds everything still for a moment)
        dropdown.classList.add('choosing', 'picked'); // "picked": no other title gets its box back
        // fix the box at INDEX's current width...
        summary.style.transition = 'none';
        summary.style.width = getComputedStyle(summary).width;
        summary.offsetWidth;
        summary.style.transition = '';
        prepareTitle(link.textContent);
        summary.classList.add('active'); // the title keeps the box after closing
        summary.offsetWidth; // let the browser draw this state first
        fitBoxTo(summary.querySelector('.swap-new')); // ...then let it grow to the new title
        navBox.to(summary, widthOf(summary.querySelector('.swap-new'))); // box follows

        // 3. close as usual: the lines retract, and the title swaps in for INDEX
        //    (exactly like closing the dropdown on a project page)
        dropdown.classList.remove('choosing');
        dropdown.classList.add('closing');

        // 4. open the project page once it's done
        setTimeout(() => {
          sessionStorage.setItem('navArrived', '1');
          sessionStorage.setItem('pageSlideFrom', 'any'); // the new page flickers in
          location.href = link.href;
        }, CLOSE_TIME);
      }, HIGHLIGHT_TIME);
    });
  });

  // Coming back with the browser's back button: reset everything
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    dropdown.open = false;
    dissolve.reset();
    dropdown.classList.remove('closing', 'choosing', 'picked', 'unswap');
    summary.innerHTML = originalSummary;
    summary.className = originalClass;
    summary.style.width = '';
    fitBoxWithoutAnimation(summary.querySelector('.swap-new'));
    navBox.home(true);
    list.querySelectorAll('.selected').forEach((li) => li.classList.remove('selected'));
    busy = false;
  });
}

