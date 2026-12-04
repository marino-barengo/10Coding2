// GLITCH SOUND - a short flickering noise when the dropdown opens (and a shorter one when it closes),
// and click sounds (noise + beeps) for every button - each kind of button its own (see SOUNDS
// and BUTTON_SOUNDS below).
// Made by the browser itself (Web Audio), no sound file needed:
//   crackling noise that cuts in and out in hard steps (like the flicker on screen),
//   each step through a different "radio" filter, plus a few short digital buzzes.
// Loaded before js/nav.js, which calls glitchSound.open() / glitchSound.close().

window.glitchSound = (() => {
  // SETTINGS
  const VOLUME = 0.15;        // how loud (0 = silent, 1 = very loud)
  const OPEN_TIME = 0.25;     // length of the sound when opening (seconds)
  const CLOSE_TIME = 0.25;    // ... when closing
  const STEP = 0.02;          // length of one flicker step (seconds): lower = faster stutter
  const SILENT_SHARE = 0.4;   // share of the steps that are silent (the "cuts")
  const BUZZES = 2;           // how many short digital buzzes are mixed in

  let ctx = null;   // the browser's sound engine, created on the first click (browsers require that)
  let noise = null; // one second of random noise, reused every time

  // MUTE: remembered between pages and visits (like the language)
  let muted = localStorage.getItem('muted') === '1';

  function setup() {
    if (ctx) return ctx;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    ctx = new Context();
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  // PHONES only allow sound after a touch on the page - and typing on the phone's own keyboard is none.
  // So every touch (e.g. the tap into the text field) already switches the sound engine on.
  ['touchend', 'pointerup', 'click', 'keydown'].forEach((type) =>
    document.addEventListener(type, () => {
      if (muted || !setup() || ctx.state === 'running') return;
      ctx.resume();
      const silent = ctx.createBufferSource();     // (iPhones also want something to be played, so: silence)
      silent.buffer = ctx.createBuffer(1, 1, 22050);
      silent.connect(ctx.destination);
      silent.start();
    }, { capture: true, passive: true }));

  function play(length) {
    if (muted || !setup()) return;
    if (ctx.state !== 'running') ctx.resume();
    const now = ctx.currentTime;

    const out = ctx.createGain();
    out.gain.value = VOLUME;
    out.connect(ctx.destination);

    // 1. NOISE that flickers: every STEP a new filter frequency and a new volume (or silence)
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2;
    const gate = ctx.createGain();
    source.connect(filter).connect(gate).connect(out);

    for (let t = 0; t < length; t += STEP) {
      const on = Math.random() > SILENT_SHARE;
      const fade = 1 - t / length; // gets quieter towards the end
      gate.gain.setValueAtTime(on ? (0.4 + Math.random() * 0.6) * fade : 0, now + t);
      filter.frequency.setValueAtTime(300 + Math.random() * 5000, now + t);
    }
    gate.gain.setValueAtTime(0, now + length);
    source.start(now);
    source.stop(now + length + 0.05);

    // 2. a few short digital BUZZES (square waves) at random moments
    for (let i = 0; i < BUZZES; i++) {
      const at = now + Math.random() * length * 0.8;
      const dur = STEP * (1 + Math.floor(Math.random() * 2));
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 80 + Math.random() * 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.15, at);
      g.gain.setValueAtTime(0, at + dur);
      osc.connect(g).connect(out);
      osc.start(at);
      osc.stop(at + dur + 0.01);
    }
  }

  // ========== THE CLICK SOUNDS ==========
  // Every click sound = a short burst of the glitch noise, then one or more beeps.
  // Each one has a name; BUTTON_SOUNDS (further down) says which button plays which.
  //   noise:    length of the noise burst before the beeps (seconds, 0 = no noise)
  //   beeps:    pitch of each beep in Hz, played one after the other (higher number = higher note)
  //             rising = "yes / go", falling = "back"
  //   beepTime: length of one beep (seconds)
  //   wave:     the beep's sound colour: 'square' = buzzy, 8-bit | 'triangle' = soft, round |
  //             'sawtooth' = harsh, bright | 'sine' = pure, clean
  const SOUNDS = {
    nav:      { noise: 0.06, beeps: [440, 660],       beepTime: 0.07, wave: 'triangle' }, // HOME / ABOUT
    dropdown: { noise: 0.06, beeps: [660, 990],       beepTime: 0.07, wave: 'square' },   // choosing a project in the dropdown
    image:    { noise: 0.04, beeps: [990, 1320],      beepTime: 0.05, wave: 'square' },   // the pictures on home, opening one on the ?#@!+/ page
    imageClose: { noise: 0.04, beeps: [1320, 990],    beepTime: 0.05, wave: 'square' },   // closing it again (falling)
    language: { noise: 0.03, beeps: [880],            beepTime: 0.06, wave: 'sine' },     // EN / DE
    filter:   { noise: 0.03, beeps: [660],            beepTime: 0.06, wave: 'triangle' }, // the filters on the ?#@!+/ page
    next:     { noise: 0.06, beeps: [523, 784],       beepTime: 0.07, wave: 'sawtooth' }, // NEXT (rising)
    previous: { noise: 0.06, beeps: [784, 523],       beepTime: 0.07, wave: 'sawtooth' }, // PREVIOUS (falling)
    soundOn:  { noise: 0.06, beeps: [523, 659, 784],  beepTime: 0.06, wave: 'square' },   // switching SOUND back on
  };
  const BEEP_GAP = 0.02; // seconds of silence between two beeps

  // play one of the SOUNDS above by its name
  function confirm(name = 'dropdown') {
    const s = SOUNDS[name] || SOUNDS.dropdown;
    if (muted || !setup()) return;
    if (s.noise) play(s.noise);
    const start = ctx.currentTime + s.noise;
    const out = ctx.createGain();
    out.gain.value = VOLUME;
    out.connect(ctx.destination);
    s.beeps.forEach((pitch, i) => {
      const at = start + i * (s.beepTime + BEEP_GAP);
      const osc = ctx.createOscillator();
      osc.type = s.wave;
      osc.frequency.value = pitch;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, at);
      g.gain.setValueAtTime(0, at + s.beepTime * 0.35);   // the stutter: a tiny gap
      g.gain.setValueAtTime(0.18, at + s.beepTime * 0.5);
      g.gain.setValueAtTime(0, at + s.beepTime);
      osc.connect(g).connect(out);
      osc.start(at);
      osc.stop(at + s.beepTime + 0.01);
    });
  }

  // how long a sound lasts (ms): links that open a new page wait this long,
  // otherwise the new page would cut the sound off
  function lengthOf(name = 'dropdown') {
    const s = SOUNDS[name] || SOUNDS.dropdown;
    return Math.round((s.noise + s.beeps.length * (s.beepTime + BEEP_GAP)) * 1000);
  }

  // TICK: a tiny crackle for things you drag (the size slider, the scrollbar on home)
  const TICK_TIME = 0.025;   // length of one tick (seconds)
  const TICK_GAP = 60;       // ms: at most one tick per this time while dragging
  let lastTick = 0;
  function tick() {
    const now = performance.now();
    if (now - lastTick < TICK_GAP) return;
    lastTick = now;
    play(TICK_TIME);
  }

  // ========== TYPING ON THE NOKIA PAGE ==========
  // Every key is a short ELECTRIC ZAP: a buzzing tone that drops and stutters, with a crackle of sparks on top.
  // Every letter has the pitch of its key on the phone (A B C = key 2, D E F = key 3, ... higher key = higher),
  // and each zap is a little different, so it never sounds like a machine gun.
  //   space = 0 | new line = # | deleting = * (a lower zap) | all other signs = 1
  const KEY_TIME = 0.085;    // seconds one zap lasts
  const KEY_VOLUME = 0.4;    // how loud (compared to the other sounds)
  const KEY_LOW = 40;       // pitch of key 1 (Hz) ...
  const KEY_STEP = 1.16;     // ... every next key is this much higher
  const KEY_STEPS = 9;       // how many tiny steps a zap has (more = finer stutter)
  const KEY_CUTS = 0.3;      // share of the steps that are silent (0 = smooth, higher = more broken)
  const KEY_SPARKS = 0.7;    // how loud the crackle is (0 = only the tone)
  const KEYPAD = ['123', '456', '789', '*0#'];
  const KEY_LETTERS = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ' };

  function keyFor(char) {
    if (/\s/.test(char)) return char === '\n' ? '#' : '0';
    const plain = char.normalize('NFD')[0].toUpperCase();   // Ä sounds like A, É like E ...
    if (/[0-9*#]/.test(plain)) return plain;
    return Object.keys(KEY_LETTERS).find((k) => KEY_LETTERS[k].includes(plain)) || '1';
  }
  function key(k) {
    const place = KEYPAD.join('').indexOf(k);          // 1 2 3 ... 9 * 0 #
    if (place < 0 || muted || !setup()) return;
    if (ctx.state !== 'running') ctx.resume();
    const now = ctx.currentTime, step = KEY_TIME / KEY_STEPS;
    const pitch = KEY_LOW * KEY_STEP ** (k === '*' ? -3 : place) * (0.97 + Math.random() * 0.06);

    const out = ctx.createGain();
    out.gain.value = VOLUME * KEY_VOLUME;
    out.connect(ctx.destination);

    // 1. THE TONE: two slightly detuned saws = the electric buzz, dropping and jumping in hard steps
    const tone = ctx.createGain();
    tone.gain.value = 0;
    const edge = ctx.createBiquadFilter();             // takes the sharpest highs off
    edge.type = 'lowpass';
    edge.frequency.value = 5200;
    tone.connect(edge).connect(out);
    const saws = [1, 1.013].map((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.connect(tone);
      osc.start(now);
      osc.stop(now + KEY_TIME + 0.02);
      return { osc, detune };
    });

    // 2. THE SPARKS: a bit of noise, cut into the same steps
    const spark = ctx.createBufferSource();
    spark.buffer = noise;
    spark.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3;
    const sparks = ctx.createGain();
    sparks.gain.value = 0;
    spark.connect(filter).connect(sparks).connect(out);
    spark.start(now, Math.random());
    spark.stop(now + KEY_TIME + 0.02);

    for (let i = 0; i < KEY_STEPS; i++) {
      const t = now + i * step, left = 1 - i / KEY_STEPS;
      const on = i === 0 || Math.random() > KEY_CUTS;  // the first step always sounds: the key feels direct
      const jump = Math.random() < 0.2 ? 2 : 1;        // now and then it jumps up an octave
      saws.forEach(({ osc, detune }) => osc.frequency.setValueAtTime(pitch * (0.55 + 0.75 * left) * jump * detune, t));
      tone.gain.setTargetAtTime(on ? 0.3 * left : 0, t, 0.001);       // (tiny fades: no clicking noise)
      filter.frequency.setValueAtTime(1800 + Math.random() * 5000, t);
      sparks.gain.setTargetAtTime(Math.random() > 0.45 ? KEY_SPARKS * left : 0, t, 0.001);
    }
    tone.gain.setTargetAtTime(0, now + KEY_TIME, 0.002);
    sparks.gain.setTargetAtTime(0, now + KEY_TIME, 0.002);
  }
  // "input" (not "keydown"): also works with the keyboards on phones
  let typed = '';        // the text before this key
  document.addEventListener('input', (e) => {
    const field = e.target.closest('.type-tester');
    if (!field) return;
    const before = typed, type = e.inputType || '';
    typed = field.textContent;
    // (Android sends the whole word again with every key - so a shorter text means: deleted)
    if (type.startsWith('delete') || typed.length < before.length) return key('*');
    if (type === 'insertParagraph' || type === 'insertLineBreak') return key('#');
    if (e.data) key(keyFor([...e.data].pop()));
    else if (type.startsWith('insert')) key('1');                   // pasted
  });

  // ========== WHICH BUTTON PLAYS WHICH SOUND ==========
  //   [ what you click (CSS selector),   name of the sound in SOUNDS above ]
  // To give something else a sound: add a line. To change a button's sound: change the name.
  // (Four are set elsewhere, because they need their own timing:
  //   choosing a project in the dropdown -> 'dropdown' (js/nav.js)
  //   PREVIOUS / NEXT -> 'previous' / 'next' (js/project-nav.js)
  //   opening / closing a picture on the ?#@!+/ page -> 'image' / 'imageClose' (js/grid-gallery.js)
  //   SOUND back on -> 'soundOn' (the mute toggle below))
  const BUTTON_SOUNDS = [
    ['.nav > a:not(.active)',            'nav'],      // HOME / ABOUT (not the page you're on)
    ['.lang-toggle button:not(.active)', 'language'], // EN / DE
    ['.box',                             'image'],    // the pictures on home
    ['.bottom-links a',                  'nav'],      // INSTAGRAM (about page)
  ];
  document.addEventListener('click', (e) => {
    const match = BUTTON_SOUNDS.find(([selector]) => e.target.closest(selector));
    if (match) confirm(match[1]);
  }, true);
  // dragging: the size slider (nokia3410.html) and the scrollbar on home
  document.addEventListener('input', (e) => {
    if (e.target.matches('input[type="range"]')) tick();
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.scrollbar')) tick();
  });
  document.addEventListener('pointermove', (e) => {
    if (e.buttons && e.target.closest('.scrollbar')) tick();
  });

  // THE MUTE TOGGLE: top left, same look as EN / DE (css "SOUND TOGGLE")
  //   SOUND = sounds on | MUTE = silent. The chosen one gets the box.
  const toggle = document.createElement('div');
  toggle.className = 'sound-toggle';
  toggle.innerHTML =
    '<button type="button" data-sound="on" data-de="TON">SOUND</button>' +
    '<button type="button" data-sound="off" data-de="STUMM">MUTE</button>';
  document.body.appendChild(toggle);
  if (window.applyWords) applyWords(); // German words if DE is chosen (js/lang.js)

  function showMuted() {
    toggle.querySelectorAll('button').forEach((b) =>
      b.classList.toggle('active', (b.dataset.sound === 'off') === muted)
    );
  }
  showMuted();

  toggle.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || button.classList.contains('active')) return;
    muted = button.dataset.sound === 'off';
    localStorage.setItem('muted', muted ? '1' : '0');
    showMuted();
    confirm('soundOn'); // only heard when switching the sound back ON
  });

  return {
    open: () => play(OPEN_TIME),
    close: () => play(CLOSE_TIME),
    confirm,
    lengthOf,
    key,
    tick,
  };
})();
