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

if (PAGE_SLIDE.native) {
  // the browser is about to show the new page: tell it which way to slide
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    if (PAGE_SLIDE.from) e.viewTransition.types.add('from-' + PAGE_SLIDE.from);
    else e.viewTransition.skipTransition(); // other links (projects, images, back button): no slide
  });
} else if (PAGE_SLIDE.from) {
  // the old way: hide the page until js/nav.js slides it in
  document.documentElement.classList.add('page-entering');
}
