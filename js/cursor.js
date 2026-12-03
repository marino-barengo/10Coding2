// THE CURSOR - a black square instead of the normal mouse pointer.
// Over something clickable (links, buttons, the dropdown, the thumbnails, ...) it grows.
// Sizes and speed: see "SQUARE CURSOR" in style.css.
// Only with a real mouse - on phones / tablets nothing changes.
// Reloading or opening another page: it stays where it was (and keeps its size) -
// no waiting for the mouse to move before it shows up again.

(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  // everything that counts as clickable
  const CLICKABLE = [
    'a[href]', 'button', 'summary', 'label', 'select', 'input', 'textarea',
    '.dropdown-list .year',        // clickable like the project title
    '.grid-gallery > *',           // the thumbnails on ?#@!+/
    '.scrollbar',                  // the drawn scrollbar
    '.size-control',
    '.doll img',                   // the ragdoll on about
  ].join(',');

  const square = document.createElement('div');
  square.className = 'square-cursor';
  document.documentElement.classList.add('has-square-cursor');

  function isClickable(el) {
    if (!el || !el.closest) return false;
    if (el.closest(CLICKABLE)) return true;
    // things that get the hand cursor from a script (e.g. the boxes on home)
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (e.style && e.style.cursor === 'pointer') return true;
    }
    return false;
  }

  let last = null;   // where it is now: { x, y, big } - or null when the mouse is outside the window
  function place(x, y, big) {
    if (!square.isConnected) document.body.appendChild(square);
    square.style.transform = `translate(${x}px, ${y}px)`;
    square.classList.add('shown');
    square.classList.toggle('big', big);
    last = { x, y, big };
  }

  addEventListener('pointermove', (e) => place(e.clientX, e.clientY, isClickable(e.target)), { passive: true });

  // mouse leaves the window: hide it
  document.documentElement.addEventListener('pointerleave', () => {
    square.classList.remove('shown');
    last = null;
  });

  // LEAVING / RELOADING: remember where it was ...
  addEventListener('pagehide', () => {
    if (last) sessionStorage.setItem('squareCursor', JSON.stringify(last));
    else sessionStorage.removeItem('squareCursor');
  });
  // ... and on the new page put it straight back there, in the same size, without growing / shrinking
  // (once the page is drawn, it checks again whether there's something clickable under it)
  try {
    const before = JSON.parse(sessionStorage.getItem('squareCursor'));
    if (before) {
      square.style.transition = 'none';
      place(before.x, before.y, before.big);
      requestAnimationFrame(() => {
        square.style.transition = '';
        if (last !== null && last.x === before.x && last.y === before.y) {
          place(before.x, before.y, isClickable(document.elementFromPoint(before.x, before.y)));
        }
      });
    }
  } catch (err) { /* nothing remembered */ }
})();
