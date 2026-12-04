// NOKIA ASSEMBLY (nokia3410.html)
// The section is several screens tall; inside it the "stage" sticks to the screen
// while you scroll through it. How far you've scrolled (0 -> 1) drives the animation:
//   0    - ROW_HOLD      the single parts stand in a row, side by side
//   ROW_HOLD - JOIN_END  they slide into the middle, on top of each other, and grow
//   JOIN_END - 1         the assembled phone (NokiaTogether.svg) fades in over them

(() => {
  const section = document.querySelector('.nokia-assembly');
  if (!section) return;
  const stage = section.querySelector('.nokia-stage');
  const parts = [...section.querySelectorAll('.nokia-part')];
  const together = section.querySelector('.nokia-together');

  // SETTINGS
  const ROW_HOLD = 0.12;     // share of the scroll the parts stay in their row
  const JOIN_END = 0.7;      // share of the scroll at which they're on top of each other
  const ROW_PART_W = 0.12;   // width of the widest part in the row, as a share of the screen width
  const END_H = 0.85;        // height of the assembled phone, as a share of the screen height

  // if NokiaTogether.svg isn't there (yet), the parts simply stay on top of each other
  let hasTogether = true;
  together.addEventListener('error', () => {
    hasTogether = false;
    together.style.display = 'none';
  });

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => t * t * (3 - 2 * t); // slow - fast - slow
  const mix = (a, b, t) => a + (b - a) * t;

  // sizes in "SVG units": every part keeps its size relative to the others
  const widest = Math.max(...parts.map((p) => +p.dataset.w));
  const tallest = +together.dataset.h;

  function draw() {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const rect = section.getBoundingClientRect();
    const progress = clamp(-rect.top / (section.offsetHeight - H));

    const join = ease(clamp((progress - ROW_HOLD) / (JOIN_END - ROW_HOLD)));
    const appear = clamp((progress - JOIN_END) / (1 - JOIN_END));

    const unitRow = (W * ROW_PART_W) / widest; // px per SVG unit in the row
    const unitEnd = (H * END_H) / tallest;     // px per SVG unit when together
    const unit = mix(unitRow, unitEnd, join);

    parts.forEach((img, i) => {
      // in the row: evenly spread over the width (5 parts -> centres at 10%, 30%, 50%, 70%, 90%)
      const rowX = ((i + 0.5) / parts.length) * W;
      const x = mix(rowX, W / 2, join);
      // data-scale: this part drawn smaller / bigger than its real size (e.g. 0.88 = 88%), so it fits inside the cover
      const scale = +(img.dataset.scale || 1);
      img.style.width = +img.dataset.w * unit * scale + 'px';
      img.style.height = +img.dataset.h * unit * scale + 'px';
      img.style.transform = `translate(${x}px, ${H / 2}px) translate(-50%, -50%)`;
      // parts with data-fade (the back cover) disappear while they come together
      const fade = img.hasAttribute('data-fade') ? 1 - join : 1;
      img.style.opacity = fade * (hasTogether ? 1 - appear : 1);
    });

    together.style.width = +together.dataset.w * unitEnd + 'px';
    together.style.height = tallest * unitEnd + 'px';
    together.style.transform = `translate(${W / 2}px, ${H / 2}px) translate(-50%, -50%)`;
    together.style.opacity = appear;
  }

  // redraw on scroll / resize, at most once per frame
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      draw();
    });
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  draw();
})();
