// SCROLLBAR - drawn by the page itself on every page (except home, which has its own),
// so it can look like the nav: an outlined rectangle (no fill) with a bar inside,
// blended with "difference" (look in style.css, "SCROLLBAR").
// The browser's own scrollbar is hidden. Drag the bar or click the rectangle to scroll.

(() => {
  if (document.querySelector('.scrollbar')) return; // home already has one

  const MIN_THUMB = 30; // px: the bar never gets shorter than this

  const bar = document.createElement('div');
  bar.className = 'scrollbar';
  bar.innerHTML = '<div class="thumb"></div>';
  document.body.appendChild(bar);
  const thumb = bar.firstElementChild;
  const root = document.documentElement;

  // size and place the bar: its length shows how much of the page fits on the screen
  function draw() {
    const page = root.scrollHeight;
    const screen = innerHeight;
    const scrolls = page > screen + 1;
    bar.style.display = scrolls ? '' : 'none'; // nothing to scroll (e.g. CMY): no scrollbar
    if (!scrolls) return;
    const height = Math.max(MIN_THUMB, (screen / page) * screen);
    const top = (scrollY / (page - screen)) * (screen - height);
    thumb.style.height = height + 'px';
    thumb.style.transform = `translateY(${top}px)`;
  }

  // drag (or click): the page follows the pointer
  let grab = 0; // where on the bar it was grabbed
  function scrollToPointer(y) {
    const page = root.scrollHeight;
    const height = thumb.offsetHeight;
    const share = Math.max(0, Math.min(1, (y - grab) / (innerHeight - height)));
    scrollTo(0, share * (page - innerHeight));
  }
  bar.addEventListener('pointerdown', (e) => {
    const rect = thumb.getBoundingClientRect();
    // grabbed the bar itself: keep that spot under the pointer | the empty part: jump there
    grab = e.clientY >= rect.top && e.clientY <= rect.bottom ? e.clientY - rect.top : thumb.offsetHeight / 2;
    bar.setPointerCapture(e.pointerId);
    bar.classList.add('dragging');
    scrollToPointer(e.clientY);
  });
  bar.addEventListener('pointermove', (e) => {
    if (bar.hasPointerCapture(e.pointerId)) scrollToPointer(e.clientY);
  });
  bar.addEventListener('pointerup', () => bar.classList.remove('dragging'));

  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', draw);
  addEventListener('load', draw); // images / videos change the page length
  new ResizeObserver(draw).observe(document.body);
  draw();
})();
