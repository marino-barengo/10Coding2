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

// ---------- SLIDING BOX ----------
// One black box in the nav that slides (with easing, see .nav-box in style.css)
// to whatever is highlighted: the current page, INDEX while the dropdown is open,
// or the title you just clicked.

const SLIDE_TIME = 450; // ms - keep the same as the .nav-box transition in style.css
const CLOSE_TIME = 650; // ms the dropdown takes to close - keep the same as the closing animation in style.css

const navBox = (() => {
  const nav = document.querySelector('.nav');
  if (!nav) return { to() {}, home() {}, isLeaving: () => false };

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

    if (instant) box.style.transition = 'none';
    box.style.opacity = 1;
    box.style.left = r.left - navRect.left + shift + 'px';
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

      leaving = true;
      // on a project page: turn the title back into INDEX first (see the dropdown code),
      // so the next page doesn't jump. It tells us how far the clicked title will move.
      const shift = api.beforeLeave ? api.beforeLeave(link) : 0;
      to(link, null, false, shift);
      // if the dropdown is open, let it finish closing before the page changes
      const dropdownOpen = document.querySelector('.dropdown[open]');
      const delay = dropdownOpen ? Math.max(SLIDE_TIME, CLOSE_TIME) : SLIDE_TIME;
      setTimeout(() => (location.href = link.href), delay);
    });
  });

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
    isLeaving: () => leaving,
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
  // project page: box fits the title from the start
  fitBoxWithoutAnimation(summary.querySelector('.swap-new'));
  navBox.home(true);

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

    // only titles AFTER INDEX (= ABOUT) move
    const linkIsAfter = summary.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING;
    return linkIsAfter ? after - before : 0;
  };

  // Close with animation: add "closing", wait until the lines are gone, then really close
  function close() {
    busy = true;
    // project page: box grows back to the title - unless you're leaving for HOME/ABOUT,
    // then INDEX stays (that's what the next page shows)
    if (!navBox.isLeaving()) fitBoxTo(summary.querySelector('.swap-new'));
    navBox.home(); // box slides back to the page you're on
    dissolve.out(); // images come back together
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
      dropdown.open = true; // the opening animation starts by itself (CSS)
      fitBoxTo(summary.querySelector('.swap-old')); // project page: box shrinks to INDEX
      navBox.to(summary, widthOf(summary.querySelector('.swap-old'))); // box slides to INDEX
      dissolve.in(); // images crumble into grain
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
      summary.innerHTML =
        '<span class="swap"><span class="swap-old">INDEX</span><span class="swap-new"></span></span>';
      newTitle = summary.querySelector('.swap-new');
    }
    newTitle.textContent = title;
  }

  // Click on a project
  list.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      if (busy) return;
      if (link.getAttribute('href') === '#') return; // this project has no page yet

      busy = true;

      // 1. box on the chosen project
      link.parentElement.classList.add('selected');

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
