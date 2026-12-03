// PAGE SLIDE - part 1. Loaded in <head> WITHOUT "defer", so it runs before the page is shown.
// (Part 2 - deciding the direction when you click HOME / ABOUT - is in js/nav.js.)
//
// Best case (Chrome, Safari 18.2+, opened through a server like Live Server):
//   the browser's own page transition. It takes a picture of the old and the new page
//   and slides BOTH at the same time - smooth, because only two pictures move.
//   The animation itself is in css/style.css ("PAGE SLIDE").
// Otherwise (file://, older browsers): js/nav.js slides the new page in by itself.

window.PAGE_SLIDE = {
  // which side the new page comes in from: 'right', 'left' or null (no slide)
  from: sessionStorage.getItem('pageSlideFrom'),
  // can the browser do it itself?
  native: 'onpagereveal' in window && location.protocol !== 'file:',
};
sessionStorage.removeItem('pageSlideFrom');

// THE TRAIL: the pages visited so far (in this tab), the one you're on is the last.
// PREVIOUS (js/project-nav.js) goes back along it: it takes the last page off and opens the one before.
window.PAGE_TRAIL = (() => {
  const here = location.pathname.split('/').pop() || 'index.html';
  const read = () => {
    try { return JSON.parse(sessionStorage.getItem('pageTrail')) || []; } catch { return []; }
  };
  const write = (trail) => sessionStorage.setItem('pageTrail', JSON.stringify(trail.slice(-50)));
  // add this page (the browser's own back button: take the last one off instead)
  function arrive(back) {
    const trail = read();
    if (trail[trail.length - 1] === here) return;                     // reload, or PREVIOUS
    if (back && trail[trail.length - 2] === here) trail.pop();
    else trail.push(here);
    write(trail);
  }
  const visit = performance.getEntriesByType('navigation')[0];
  arrive(!!visit && visit.type === 'back_forward');
  addEventListener('pageshow', (e) => { if (e.persisted) arrive(true); });
  return {
    // the page before this one (undefined = this is the first)
    previous() { const trail = read(); return trail[trail.length - 2]; },
    stepBack() { write(read().slice(0, -1)); },
  };
})();

if (PAGE_SLIDE.native) {
  // the browser is about to show the new page: tell it which way to slide
  // EVERY page change flickers (HOME / ABOUT, the dropdown, PREVIOUS / NEXT, the pictures on home,
  // the back button): the old page flickers out, the new one flickers in (css "PAGE SLIDE")
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    e.viewTransition.types.add(PAGE_SLIDE.from ? 'from-' + PAGE_SLIDE.from : 'flicker');
  });
} else if (PAGE_SLIDE.from) {
  // the old way: hide the page until js/nav.js slides it in
  document.documentElement.classList.add('page-entering');
}
