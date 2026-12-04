// COMING SOON (project pages without their text yet) - the same glitch as the captions on HOME:
// letters and signs that keep changing. Every SOON_EVERY the caption slowly forms "COMING SOON",
// letter by letter, stays for a moment, and slowly breaks up again.
// Meanwhile the body text (glitch "words") shrinks away and grows back.
//
// How to use on a page:
//   <p class="project-caption" data-coming-soon="word"></p>   = becomes COMING SOON / DEMNÄCHST
//   <div class="project-body"><p data-coming-soon="text"></p></div>   = glitch text that makes room
// When the real text is there: put it back in and remove this script.

(() => {
  const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ?#@!+/%&*$<>[]0123456789';
  const PACE = 70;            // ms between two changes (lower = more nervous) - same as HOME
  const SHARE = 0.3;          // share of the signs that change each time
  const SOON = { en: 'COMING SOON', de: 'DEMNÄCHST' };
  const SOON_EVERY = 10000;   // ms - one whole round: glitch, form, stay, break up
  const SOON_FORM = 2500;     // ms - how long the word takes to form
  const SOON_SHOW = 2000;     // ms - how long it stays
  const SOON_BREAK = 2500;    // ms - how long it takes to break up again
  const CAPTION_LENGTH = 34;  // signs in the caption while it's pure glitch
  const TEXT_LENGTH = 420;    // signs in the body text (incl. spaces)

  const sign = () => SIGNS[(Math.random() * SIGNS.length) | 0];
  const mix = (a, b, t) => a + (b - a) * t;
  const soft = (t) => t * t * (3 - 2 * t);
  const word = () => SOON[document.documentElement.dataset.lang === 'de' ? 'de' : 'en'];

  const parts = [...document.querySelectorAll('[data-coming-soon]')].map((el) => {
    el.setAttribute('aria-label', 'Coming soon');
    const isWord = el.dataset.comingSoon === 'word';
    // body: glitch "words" of 2 to 9 signs with spaces in between, so it wraps like real text
    let noise = [];
    if (isWord) noise = Array.from({ length: Math.max(CAPTION_LENGTH, ...Object.values(SOON).map((w) => w.length)) }, sign);
    else while (noise.length < TEXT_LENGTH) {
      const n = 2 + ((Math.random() * 8) | 0);
      noise.push(...Array.from({ length: n }, sign), ' ');
    }
    // every letter of the word locks in at its own moment (0.3 to 1) - so it forms bit by bit
    const locks = noise.map(() => 0.3 + 0.7 * Math.random());
    return { el, isWord, noise, locks };
  });
  if (!parts.length) return;

  // formed: 0 = pure glitch ... 1 = the word
  function draw(formed) {
    const w = word();
    const bend = Math.min(1, formed / 0.8);   // the lengths change first, a sign at a time
    parts.forEach(({ el, isWord, noise, locks }) => {
      if (isWord) {
        const n = Math.round(mix(CAPTION_LENGTH, w.length, bend));
        let text = '';
        for (let i = 0; i < n; i++) {
          const at = w.length - n + i;          // counted from the end: the word's end stays put
          text += at >= 0 && formed >= locks[at] ? w[at] : noise[i];
        }
        el.textContent = text;
      } else {
        // the signs that are "gone" stay invisible, so the text keeps its size (the images below don't jump)
        const n = Math.round(mix(noise.length, 0, bend));
        if (!el.firstChild || el.childNodes.length !== 2) {
          el.textContent = '';
          el.append(document.createTextNode(''), document.createElement('span'));
          el.lastChild.style.visibility = 'hidden';
        }
        el.firstChild.data = noise.slice(0, n).join('');
        el.lastChild.textContent = noise.slice(n).join('');
      }
    });
  }

  draw(0);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // calm: stays still
  const start = performance.now();
  setInterval(() => {
    // where in the round are we? pure glitch first, then form, stay, break up
    const at = ((performance.now() - start) % SOON_EVERY) - (SOON_EVERY - SOON_FORM - SOON_SHOW - SOON_BREAK);
    let formed = 0;
    if (at >= SOON_FORM + SOON_SHOW) formed = soft(1 - (at - SOON_FORM - SOON_SHOW) / SOON_BREAK);
    else if (at >= SOON_FORM) formed = 1;
    else if (at > 0) formed = soft(at / SOON_FORM);
    // the signs get calmer the more the word is formed
    const share = SHARE * (1 - 0.6 * formed);
    parts.forEach(({ noise }) => noise.forEach((c, i) => {
      if (c !== ' ' && Math.random() < share) noise[i] = sign();
    }));
    draw(formed);
  }, PACE);
})();
