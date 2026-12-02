// THE CURSOR - a black square instead of the normal mouse pointer.
// Over something clickable (links, buttons, the dropdown, the thumbnails, ...) it grows.
// Sizes and speed: see "SQUARE CURSOR" in style.css.
// Only with a real mouse - on phones / tablets nothing changes.

(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  // everything that counts as clickable
  const CLICKABLE = [
    'a[href]', 'button', 'summary', 'label', 'select', 'input', 'textarea',
    '.dropdown-list .year',        // clickable like the project title
    '.grid-gallery > *',           // the thumbnails on ?#@!+/
    '.scrollbar',                  // the drawn scrollbar
    '.size-control',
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

  addEventListener('pointermove', (e) => {
    if (!square.isConnected) document.body.appendChild(square);
    square.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    square.classList.add('shown');
    square.classList.toggle('big', isClickable(e.target));
  }, { passive: true });

  // mouse leaves the window: hide it
  document.documentElement.addEventListener('pointerleave', () => square.classList.remove('shown'));
})();
