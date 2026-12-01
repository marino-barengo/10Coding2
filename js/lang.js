// LANGUAGE TOGGLE (EN / DE) - top right corner, English by default.
// Loaded in <head> WITHOUT "defer", BEFORE js/nav.js.
//
// How to translate something:
//   - short words (nav titles): give the element a data-de attribute with the German word
//       <a href="about.html" data-de="ÜBER MICH">ABOUT</a>
//   - longer texts: write both versions, each with a lang attribute.
//     Only the one for the chosen language is shown (see "LANGUAGE" in style.css):
//       <p lang="en">English text</p>
//       <p lang="de">Deutscher Text</p>
// The choice is remembered (localStorage), so every page opens in the same language.

const LANGS = ['en', 'de'];
let lang = localStorage.getItem('lang');
if (!LANGS.includes(lang)) lang = 'en';

// right away (before the page is shown): the CSS hides the texts of the other language
document.documentElement.dataset.lang = lang;
document.documentElement.lang = lang;

// swap the short words (elements with data-de)
function applyWords() {
  // placeholders (the grey hint text in text fields): data-de-placeholder
  // (input / textarea: the placeholder attribute | other elements: data-placeholder)
  document.querySelectorAll('[data-de-placeholder]').forEach((el) => {
    const native = 'placeholder' in el;
    if (el.dataset.enPlaceholder == null) el.dataset.enPlaceholder = native ? el.placeholder : el.dataset.placeholder;
    const text = lang === 'de' ? el.dataset.dePlaceholder : el.dataset.enPlaceholder;
    if (native) el.placeholder = text;
    else el.dataset.placeholder = text;
  });
  document.querySelectorAll('[data-de]').forEach((el) => {
    if (el.children.length) return; // only plain words, never replace something built inside
    if (el.dataset.en == null) el.dataset.en = el.textContent.trim(); // remember the English
    el.textContent = lang === 'de' ? el.dataset.de : el.dataset.en;
  });
}

// FLICKER when the language changes: the page content flickers on / off (like a page change,
// but shorter) while the words swap. The nav and the toggles stay steady.
const LANG_FLICKER_TIME = 300; // ms
function langFlicker() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const frames = [[0, 0.2], [0.25, 1], [0.5, 0.2], [0.75, 1], [1, 1]].map(([offset, opacity]) => ({
    offset, opacity, easing: 'steps(1, end)',
  }));
  document
    .querySelectorAll('body > :not(.nav):not(.lang-toggle):not(.sound-toggle):not(.scrollbar):not(script):not(svg)')
    .forEach((el) => el.animate(frames, { duration: LANG_FLICKER_TIME }));
}

function setLang(next) {
  langFlicker();
  lang = next;
  localStorage.setItem('lang', lang);
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang;
  applyWords();
  document.querySelectorAll('.lang-toggle button').forEach((b) =>
    b.classList.toggle('active', b.dataset.setLang === lang)
  );
  // the words changed width: the nav and its black box measure themselves again
  dispatchEvent(new Event('resize'));
}

// once the page is read, but BEFORE js/nav.js measures the nav
document.addEventListener('readystatechange', function ready() {
  if (document.readyState !== 'interactive') return;
  document.removeEventListener('readystatechange', ready);

  applyWords();

  // the toggle itself
  const toggle = document.createElement('div');
  toggle.className = 'lang-toggle';
  toggle.innerHTML = LANGS.map(
    (l) => `<button type="button" data-set-lang="${l}"${l === lang ? ' class="active"' : ''}>${l.toUpperCase()}</button>`
  ).join('');
  toggle.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button && button.dataset.setLang !== lang) setLang(button.dataset.setLang);
  });
  document.body.appendChild(toggle);
});
