// RAGDOLL (about page): grab any part, drag it, throw it.
// HOME: the same doll lives inside one of the gallery's frames (window.DOLL_FRAME = true before this
// file, see index.html). There it can't be grabbed - a click on the frame opens ABOUT.
// The pictures are in rightdata/doll/ (small, cropped copies of the parts in rightdata/).
// All numbers for the body are in "units": the original photo (4160 x 6240 px) divided by 5.
//
// How it works: the body is a handful of points (neck, shoulders, elbows ...) connected by bones that
// keep their length. The points fall, bounce and get dragged; each picture is laid over its bone.

const DOLL = {
  HEIGHT: 0.5,        // how tall it is: share of the screen's height ...
  MAX_HEIGHT: 440,    // ... but never taller than this (px)
  START_X: 0.84,      // where it falls in: share of the page's width (0 = left, 1 = right)
  SLIM: 900,          // screens narrower than this (px): the doll gets its own room below the text
  SLIM_START_X: 0.5,  // ... and falls in here
  PHONE_FLOOR: 46,    // phone: px the floor is above the page's end (SOUND / MUTE and EN / DE sit there)
  PHONE_ROOM: 60,     // slim: px of free space between the text and the doll
  GRAVITY: 3200,      // how strongly it falls (0 = it floats)
  AIR: 0.9995,        // how much speed the whole body keeps in the air (1 = all)
  SPIN: 0.982,        // how much of its SPINNING and flailing it keeps (1 = spins forever, lower = calms down sooner)
  HELD: 0.985,        // the same while it's held: how long it keeps swinging
  BOUNCE: 0.18,       // how much speed it keeps when it hits an edge (0 = none, 1 = all)
  FRICTION: 0.45,     // how much it's slowed down sliding on the floor (0 = ice, 1 = sticks)
  // STANDING UP: once it has calmed down on the floor, it tries to get up
  STAND: true,        // false = it just stays lying there
  STAND_WAIT: 1.1,    // seconds it lies still before it tries
  STAND_TIME: 2.2,    // seconds it takes to get up (higher = slower)
  STAND_FAIL: 0.3,    // how often a try fails and it slumps down again (0 = never, 1 = always; at most twice in a row)
  STRENGTH: 0.012,    // how strong its muscles are (lower = wobblier, too low = it can't get up)
  SWAY: 5,            // how much it sways while standing (units, 0 = stands still)
  PULL: 0.35,         // how tightly the grabbed part follows the pointer (0 to 1)
  // WALKING: once it stands, now and then it walks somewhere else, waits, walks again
  WALK: true,         // false = it just stands there
  WALK_WAIT: [2, 6],  // seconds it stands still between two walks (shortest, longest)
  WALK_SPEED: 150,    // how fast it walks (units per second, the body is 865 units tall)
  WALK_MIN: 180,      // it walks at least this far (units) - otherwise it stays
  STRIDE: 230,        // how far the body gets with two steps (units; bigger = longer steps)
  STEP_LIFT: 45,      // how high the feet are lifted (units)
  ARM_SWING: 0.5,     // how much the arms swing along (0 = not at all)
  // IN A FRAME (home)
  FRAME_ROOM: 1.3,    // how tall the frame is, in body heights (1 = the doll fills it exactly)
  FRAME_SHAPE: 0.8,   // the frame's width / height (keep the same as "aspect" of the doll in index.html)
  FRAME_SHARP: 0.6,   // px per unit it's drawn at, before it's scaled to the frame (higher = sharper, slower)
  // ARMS AND HEAD: while it stands still it does something now and then (see GESTURES in the code below)
  GESTURES: true,     // false = it only stands and walks
  GESTURE_WAIT: [1.5, 4], // seconds between two of them (shortest, longest)
  HEAD_MOVE: 14,      // how much the head moves by itself all the time (units, 0 = still)
  // FACES (rightdata/doll/head*.webp): which head it wears. The first rule that fits wins:
  //   1. held at the lower torso / groin -> GROIN      2. held and moved gently -> GENTLE
  //   3. getting up -> STANDING_UP                     4. moving its arms by itself -> ARMS
  //   5. not touched for a while -> BORED              6. otherwise -> NORMAL
  FACES: {
    NORMAL: 'head2',
    GENTLE: 'head5',
    GROIN: 'head',
    STANDING_UP: 'head3',
    BORED: 'head6',
    ARMS: 'head4',
  },
  GROIN_FROM: 0.6,    // the torso counts as "lower torso" from here down (0 = neck, 1 = hips) ...
  GROIN_THIGH: 0.25,  // ... and the top of the thighs up to here (0 = hip, 1 = knee)
  GENTLE_SPEED: 350,  // held and moved slower than this (units per second) = gentle (the body is 865 units tall)
  GENTLE_AFTER: 0.4,  // seconds it has to be gentle before the face changes (so a quick grab doesn't count)
  BORED_AFTER: 20,    // seconds without being touched before it gets bored
  VERY_BORED_AFTER: 45, // seconds without being touched before it's REALLY bored: now and then it pulls other faces
  FIDGET_WAIT: [1.5, 4],  // ... seconds of the bored face between two of them (shortest, longest)
  FIDGET_SHOW: [0.5, 1.4], // ... seconds each other face stays (shortest, longest)
  FACE_HOLD: 0.3,     // seconds a face stays at least (so it doesn't flicker)
};

function makeDoll(framed = false) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BODY = 865;   // height of the body in units

  // THE POINTS: [x, y, how far it stays away from the edges]
  const POINTS = {
    head: [403, 322, 62], neck: [408, 400, 30],
    shoulderL: [326, 440, 36], shoulderR: [481, 440, 36],
    elbowL: [286, 577, 34], elbowR: [516, 572, 34],
    handL: [221, 727, 24], handR: [581, 731, 24],
    hipL: [366, 650, 44], hipR: [450, 650, 44],
    kneeL: [357, 864, 36], kneeR: [462, 862, 36],
    footL: [359, 1050, 36], footR: [463, 1050, 36],
  };
  // HOW HEAVY each point is: the torso pulls the light arms and legs along, not the other way round
  const WEIGHT = { neck: 3, shoulderL: 3, shoulderR: 3, hipL: 4, hipR: 4, head: 3, kneeL: 2, kneeR: 2, footL: 1.2, footR: 1.2, elbowL: 1, elbowR: 1, handL: 0.7, handR: 0.7 };
  const BONES = [
    ['neck', 'head'],
    // the torso: all points tied to each other, so it stays stiff
    ['neck', 'shoulderL'], ['neck', 'shoulderR'], ['neck', 'hipL'], ['neck', 'hipR'],
    ['shoulderL', 'shoulderR'], ['hipL', 'hipR'], ['shoulderL', 'hipL'], ['shoulderR', 'hipR'],
    ['shoulderL', 'hipR'], ['shoulderR', 'hipL'],
    ['shoulderL', 'elbowL'], ['elbowL', 'handL'], ['shoulderR', 'elbowR'], ['elbowR', 'handR'],
    ['hipL', 'kneeL'], ['kneeL', 'footL'], ['hipR', 'kneeR'], ['kneeR', 'footR'],
  ];
  // never closer together than this share of their normal distance (the head doesn't sink into the chest,
  // the knees don't fold up into the shoulders)
  const APART = [
    ['head', 'shoulderL', 0.88], ['head', 'shoulderR', 0.88],
    ['kneeL', 'shoulderL', 0.55], ['kneeR', 'shoulderR', 0.55],
    ['hipL', 'footL', 0.35], ['hipR', 'footR', 0.35],
    ['shoulderL', 'handL', 0.3], ['shoulderR', 'handR', 0.3],
  ];
  const TORSO = ['neck', 'shoulderL', 'shoulderR', 'hipL', 'hipR'];

  // THE PICTURES, from back to front:
  //   box = its place in the photo [x, y, width, height] | from, to = the two points it lies between
  //   a, b = where these two points are in the photo (the parts are pushed together a little,
  //          so no gap opens at the joints) | clip = cut off loose specks (top right bottom left)
  const PARTS = [
    { file: 'lowerleftleg',  box: [311, 886, 90, 235],  from: 'kneeL', to: 'footL', a: [353, 908], b: [355, 1094] },
    { file: 'lowerrightleg', box: [421, 882, 90, 237],  from: 'kneeR', to: 'footR', a: [467, 906], b: [468, 1094] },
    { file: 'upperleftleg',  box: [308, 640, 107, 260], from: 'hipL', to: 'kneeL', a: [362, 674], b: [353, 888] },
    { file: 'upperrightleg', box: [398, 629, 113, 282], from: 'hipR', to: 'kneeR', a: [455, 674], b: [467, 886] },
    { file: 'torso',         box: [207, 383, 379, 322], from: 'neck', to: 'hips', a: [408, 400], b: [408, 650], clip: '0 23% 0 29%' },
    { file: 'lowerleftarm',  box: [167, 572, 130, 184], from: 'elbowL', to: 'handL', a: [272, 592], b: [207, 742] },
    { file: 'lowerrightarm', box: [505, 565, 120, 202], from: 'elbowR', to: 'handR', a: [527, 588], b: [592, 747] },
    { file: 'upperleftarm',  box: [209, 420, 128, 268], from: 'shoulderL', to: 'elbowL', a: [312, 440], b: [272, 577], clip: '0 0 31% 0' },
    { file: 'upperrightarm', box: [473, 421, 77, 177],  from: 'shoulderR', to: 'elbowR', a: [492, 440], b: [527, 572] },
    { file: 'head',          box: [330, 249, 140, 185], from: 'neck', to: 'head', a: [408, 398], b: [403, 320] },
  ];

  const layer = document.createElement('div');
  layer.className = framed ? 'doll framed' : 'doll';
  if (!framed) document.body.appendChild(layer);
  const parts = PARTS.map((part) => {
    const el = document.createElement('img');
    el.src = `rightdata/doll/${part.file === 'head' ? DOLL.FACES.NORMAL : part.file}.webp`;
    el.alt = '';
    el.draggable = false;
    if (part.clip) el.style.clipPath = `inset(${part.clip})`;
    layer.appendChild(el);
    return { ...part, el, rest: Math.atan2(part.b[1] - part.a[1], part.b[0] - part.a[0]) };
  });

  const p = {};   // the moving points
  for (const name in POINTS) {
    const [x, y, r] = POINTS[name];
    p[name] = { x, y, px: x, py: y, r, m: WEIGHT[name], w: 1 / WEIGHT[name] };
  }
  const dist = (a, b) => Math.hypot(p[b].x - p[a].x, p[b].y - p[a].y);
  const bones = BONES.map(([a, b]) => [p[a], p[b], dist(a, b)]);
  const apart = APART.map(([a, b, share]) => [p[a], p[b], dist(a, b) * share]);
  const pointOf = (name) => name === 'hips'
    ? { x: (p.hipL.x + p.hipR.x) / 2, y: (p.hipL.y + p.hipR.y) / 2 }
    : p[name];

  // ---------- THE ROOM: the whole page, its edges are the walls and the floor ----------
  let scale = 1, W = 0, H = 0;   // px per unit | size of the room in units
  let placed = false, lastWidth = 0, height = 0;
  function room() {
    if (framed) return frameRoom();
    const phone = innerWidth <= 600;
    const slim = innerWidth < DOLL.SLIM;
    // (phones: the address bar comes and goes while scrolling - the doll keeps its size)
    if (innerWidth !== lastWidth || !slim) height = Math.min(DOLL.MAX_HEIGHT, innerHeight * DOLL.HEIGHT, innerWidth * 1.15);
    lastWidth = innerWidth;
    const before = { scale, W, H };
    scale = height / BODY;
    // slim: free space below the text, so the doll doesn't cover it
    document.body.style.paddingBottom = slim ? height + DOLL.PHONE_ROOM + (phone ? DOLL.PHONE_FLOOR : 0) + 'px' : '';
    const pageHeight = Math.max(innerHeight, Math.ceil(document.body.getBoundingClientRect().bottom + scrollY));
    layer.style.height = pageHeight + 'px';
    W = document.documentElement.clientWidth / scale;
    H = (pageHeight - (phone ? DOLL.PHONE_FLOOR : 0)) / scale;
    parts.forEach(({ el, box, a }) => {
      el.style.width = box[2] * scale + 'px';
      el.style.height = box[3] * scale + 'px';
      el.style.transformOrigin = `${(a[0] - box[0]) * scale}px ${(a[1] - box[1]) * scale}px`;
    });
    if (!placed) {
      // start: falls in from above (on a long page: just above the floor)
      placed = true;
      const x = W * (slim ? DOLL.SLIM_START_X : DOLL.START_X) - 404;
      const y = H - innerHeight / scale - BODY - 300;
      for (const name in p) {
        p[name].x += x; p[name].y += y;
        p[name].px = p[name].x + (Math.random() - 0.5) * 2; p[name].py = p[name].y;
      }
    } else if (before.scale) {
      // new window size: same place
      stand.x *= W / before.W;
      for (const name in p) {
        const q = p[name], vx = q.x - q.px, vy = q.y - q.py;
        q.x *= W / before.W; q.y += H - before.H;
        q.px = q.x - vx; q.py = q.y - vy;
      }
    }
    wake();
  }

  // IN A FRAME: a room of its own, always the same size in units; the layer is scaled to fit the frame
  let host = null;
  function frameRoom() {
    scale = DOLL.FRAME_SHARP;
    H = BODY * DOLL.FRAME_ROOM;
    W = H * DOLL.FRAME_SHAPE;
    layer.style.width = W * scale + 'px';
    layer.style.height = H * scale + 'px';
    parts.forEach(({ el, box, a }) => {
      el.style.width = box[2] * scale + 'px';
      el.style.height = box[3] * scale + 'px';
      el.style.transformOrigin = `${(a[0] - box[0]) * scale}px ${(a[1] - box[1]) * scale}px`;
    });
    if (!placed) {
      // falls in from above the frame
      placed = true;
      const x = W / 2 - 404, y = -1150;
      for (const name in p) {
        p[name].x += x; p[name].y += y;
        p[name].px = p[name].x + (Math.random() - 0.5) * 2; p[name].py = p[name].y;
      }
    }
    fit();
    wake();
  }
  function fit() {
    if (host) layer.style.transform = `scale(${host.clientHeight / (H * scale)})`;
  }
  const watch = framed && new ResizeObserver(fit);

  // ---------- DRAGGING ----------
  let grab = null;   // { part, along, across, x, y }
  const toUnits = (e) => {
    const r = layer.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  if (!framed) parts.forEach((part) => {
    part.el.addEventListener('pointerdown', (e) => {
      if (e.button || grab) return;
      e.preventDefault();
      try { part.el.setPointerCapture(e.pointerId); } catch {}
      const at = toUnits(e), a = pointOf(part.from), b = pointOf(part.to);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      grab = {
        part, id: e.pointerId, ...at,
        along: ((at.x - a.x) * dx + (at.y - a.y) * dy) / (len * len),     // where on the bone it's held
        across: (-(at.x - a.x) * dy + (at.y - a.y) * dx) / len,
        speed: 0, movedAt: performance.now(), gentle: 0,                  // for the faces: how fast it's moved
      };
      touchedAt = performance.now();
      layer.classList.add('dragging');
      letGo();
      stand.fails = 0;
      wake();
    });
    part.el.addEventListener('pointermove', (e) => {
      if (!grab || grab.id !== e.pointerId) return;
      const at = toUnits(e), now = performance.now(), dt = Math.max(1, now - grab.movedAt) / 1000;
      const speed = Math.hypot(at.x - grab.x, at.y - grab.y) / dt;
      grab.speed = grab.speed * 0.8 + speed * 0.2;   // smoothed
      grab.movedAt = now;
      Object.assign(grab, at);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) =>
      part.el.addEventListener(type, (e) => {
        if (!grab || grab.id !== e.pointerId) return;
        touchedAt = performance.now();
        grab = null;
        layer.classList.remove('dragging');
      }));
  });
  function pull() {
    const { part, along, across } = grab;
    const a = pointOf(part.from), b = pointOf(part.to);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const ex = (grab.x - (a.x + dx * along - (dy / len) * across)) * DOLL.PULL;
    const ey = (grab.y - (a.y + dy * along + (dx / len) * across)) * DOLL.PULL;
    if (part.to === 'hips') {
      TORSO.forEach((name) => { p[name].x += ex; p[name].y += ey; });
      return;
    }
    const t = Math.max(0, Math.min(1, along)), k = 1 / ((1 - t) ** 2 + t ** 2);
    a.x += ex * (1 - t) * k; a.y += ey * (1 - t) * k;
    b.x += ex * t * k; b.y += ey * t * k;
  }

  // ---------- STANDING UP ----------
  // The muscles pull every point towards a pose: first a crouch (feet under the body, leaning over,
  // hands down), then slowly upright. Touch it, and all muscles let go.
  const feetX = (POINTS.footL[0] + POINTS.footR[0]) / 2;
  const footY = POINTS.footL[1];
  const hipY = POINTS.hipL[1];
  const stand = { on: false, wait: 0, t: 0, x: 0, side: 1, failAt: 0, fails: 0, power: 0, up: false };
  const ease = (t) => t * t * (3 - 2 * t);
  const between = (a, b, t) => a + (b - a) * t;

  function letGo() { gesture.name = null; stand.on = false; stand.up = false; stand.wait = 0; stand.power = 0; walk.to = null; walk.w = 0; walk.idle = pause(); }

  // ---------- WALKING ----------
  // The body (stand.x) moves along; the feet take turns: one stays on the floor while the other
  // is lifted and swings forward. The arms swing the other way, the body leans in a little.
  const pause = () => DOLL.WALK_WAIT[0] + Math.random() * (DOLL.WALK_WAIT[1] - DOLL.WALK_WAIT[0]);
  const walk = { to: null, idle: pause(), dir: 1, phase: 0, w: 0 };   // w = how much it's walking (0 to 1)
  function walking() {
    if (calm || !DOLL.WALK) return;
    if (walk.to === null) {
      walk.w = Math.max(0, walk.w - DT * 3);                  // the last step settles
      walk.idle -= DT;
      if (walk.idle > 0 || stand.power < 0.95 || gesture.name) return;
      walk.idle = pause();
      const lo = 250, hi = W - 250;
      if (hi - lo < DOLL.WALK_MIN) return;                    // no room to walk
      let to;
      do to = lo + Math.random() * (hi - lo); while (Math.abs(to - stand.x) < DOLL.WALK_MIN);
      walk.to = to;
      walk.dir = Math.sign(to - stand.x);
      return;
    }
    const left = walk.to - stand.x;
    const goal = Math.max(0.25, Math.min(1, Math.abs(left) / 150));   // slows down before it arrives
    walk.w += Math.max(-DT * 3, Math.min(DT * 1.5, goal - walk.w));   // gets going / slows down gently
    const move = Math.min(Math.abs(left), DOLL.WALK_SPEED * walk.w * DT);
    stand.x += move * walk.dir;
    walk.phase = (walk.phase + move / (DOLL.STRIDE * Math.max(0.25, walk.w))) % 1;
    if (Math.abs(left) - move < 2) walk.to = null;
  }
  // ---------- ARMS AND HEAD ----------
  // GESTURES: where the elbows, hands and head go (in the photo's units, like POINTS above;
  // L = the arm on the left of the screen). t = 0 to 1 through the gesture, for movement within it.
  // time = how many seconds it lasts. Add your own: a name, a time and the points it moves.
  const GESTURES = {
    wave: { time: 2.6, pose: (t) => ({                     // waves with the right hand
      elbowR: [590, 430], handR: [640 + Math.sin(t * 30) * 45, 290], head: [418, 322] }) },
    stretch: { time: 2.4, pose: () => ({                   // both arms up
      elbowL: [300, 300], handL: [340, 165], elbowR: [505, 300], handR: [465, 165], head: [403, 315] }) },
    shrug: { time: 1.6, pose: () => ({                     // "no idea"
      elbowL: [255, 585], handL: [175, 520], elbowR: [555, 585], handR: [635, 520], head: [385, 326] }) },
    scratch: { time: 2.2, pose: (t) => ({                  // scratches its head
      elbowR: [600, 360], handR: [470 + Math.sin(t * 40) * 8, 270], head: [392, 324] }) },
    hips: { time: 3, pose: () => ({                        // hands on the hips
      elbowL: [235, 555], handL: [345, 640], elbowR: [575, 555], handR: [460, 640] }) },
    look: { time: 2.8, pose: (t) => ({                     // looks around: head left, then right
      head: [403 + Math.sin(t * Math.PI * 2) * 40, 324] }) },
  };
  const gesture = { name: null, t: 0, next: 2 };
  function gestures() {
    if (calm || !DOLL.GESTURES) return;
    if (gesture.name) {
      gesture.t += DT / GESTURES[gesture.name].time;
      if (gesture.t >= 1) { gesture.name = null; gesture.next = DOLL.GESTURE_WAIT[0] + Math.random() * (DOLL.GESTURE_WAIT[1] - DOLL.GESTURE_WAIT[0]); }
      return;
    }
    if (walk.to !== null || walk.w > 0.05 || stand.power < 0.95) return;   // not while walking
    gesture.next -= DT;
    if (gesture.next > 0) return;
    const names = Object.keys(GESTURES);
    gesture.name = names[(Math.random() * names.length) | 0];
    gesture.t = 0;
  }
  // where a point goes because of the gesture (null = not part of it), and how much (fades in and out)
  function gestureOf(name) {
    if (!gesture.name) return null;
    const to = GESTURES[gesture.name].pose(gesture.t)[name];
    if (!to) return null;
    const t = gesture.t, share = ease(Math.min(1, t / 0.2, (1 - t) / 0.2));
    return { x: to[0], y: to[1], share };
  }

  // where a foot is in its step: forward / back from where it stands (units) and how high it's lifted
  function gait(side) {
    const w = walk.w;
    if (!w) return { dx: 0, lift: 0 };
    const s = (walk.phase + (side === 'L' ? 0 : 0.5)) % 1, S = DOLL.STRIDE * w;
    if (s < 0.5) return { dx: walk.dir * S * (0.25 - s), lift: 0 };     // on the floor: stays put while the body moves on
    const u = (s - 0.5) * 2;                                            // in the air: swings forward
    return { dx: walk.dir * S * (-0.25 + 0.5 * ease(u)), lift: Math.sin(Math.PI * u) * DOLL.STEP_LIFT * w };
  }

  function tryToStand() {
    if (grab || !DOLL.STAND)   // held: all muscles let go
      return letGo();
    if (stand.on && stand.up) {
      // standing: tipped over too far to catch itself? Then it falls.
      const hips = pointOf('hips');
      if (Math.atan2(Math.abs(p.neck.x - hips.x), hips.y - p.neck.y) > 1.1 || !feetDown(80)) return letGo();
      stand.power = Math.min(1, stand.power + DT * 2.5);
      walking();
      gestures();
      return;
    }
    if (!stand.on) {
      // lying (nearly) still on the floor?
      let onFloor = false, speed = 0;
      for (const name in p) {
        const q = p[name];
        if (q.y > H - q.r - 2) onFloor = true;
        speed += Math.hypot(q.x - q.px, q.y - q.py) / 14;
      }
      stand.wait = onFloor && speed < 2.5 ? stand.wait + DT : 0;
      if (stand.wait < DOLL.STAND_WAIT) return;
      const hips = pointOf('hips');
      stand.on = true;
      stand.up = false;
      stand.t = 0;
      stand.x = Math.max(250, Math.min(W - 250, hips.x));
      stand.side = p.neck.x < hips.x ? -1 : 1;                         // the side it lies on
      const fails = stand.fails < 2 && Math.random() < DOLL.STAND_FAIL;
      stand.failAt = fails ? 0.35 + Math.random() * 0.4 : 0;           // how far it gets this time
    }
    stand.t += DT / DOLL.STAND_TIME;
    stand.power = Math.min(1, stand.power + DT * 2.5);
    if (stand.failAt && stand.t > stand.failAt) { stand.fails++; letGo(); }
    else if (stand.t > 1) {
      // really up? (otherwise it keeps pushing for a while, then rests and tries again)
      const hips = pointOf('hips');
      const tilt = Math.atan2(Math.abs(p.neck.x - hips.x), hips.y - p.neck.y);
      if (tilt < 0.35 && H - hips.y > (footY - hipY) * 0.8) { stand.up = true; stand.fails = 0; }
      else if (stand.t > 2.2) letGo();
    }
  }

  const feetDown = (slack) =>
    Math.max(p.footL.y + p.footL.r, p.footR.y + p.footR.r) > H - slack;
  // where a point should be right now
  function poseOf(name) {
    const [x, y] = POINTS[name];
    const up = ease(Math.max(0, Math.min(1, (stand.t - 0.25) / 0.75)));   // 0 = crouch, 1 = upright
    const floor = H - POINTS.footL[2];
    const time = performance.now() / 1000;
    const sway = calm ? 0 : DOLL.SWAY * Math.min(1, Math.max(0, stand.t - 0.8));
    const swing = (Math.sin(time * 1.3) + 0.5 * Math.sin(time * 2.9 + 1)) * sway * (1 - walk.w);
    const side = name.endsWith('L') ? 'L' : 'R';
    const step = gait(side);
    if (name.startsWith('foot')) {
      return { x: stand.x + (x - feetX) * between(1.5, 1, up) + step.dx, y: floor - step.lift };
    }
    // legs: the hips go down and the knees out in the crouch
    const hipHeight = (footY - hipY) * between(0.5, 1, up);
    if (name.startsWith('knee')) {
      const out = (x < feetX ? -1 : 1) * between(75, 0, up);
      // walking: the knee goes along with its foot, and forward + up while the foot is lifted
      return {
        x: stand.x + (x - feetX) + out + step.dx * 0.55 + walk.dir * step.lift * 0.6,
        y: floor - (footY - y) * between(0.75, 1, up) - step.lift * 0.7,
      };
    }
    // the upper body leans over to the side it was lying on, then straightens up
    const lean = stand.side * between(0.55, 0, up) + swing * 0.004 + walk.dir * 0.05 * walk.w;
    let dx = x - feetX, dy = y - hipY;
    if (name.startsWith('hand') && up < 0.5) {
      // hands push off the floor
      const side = x < feetX ? -1 : 1;
      return { x: stand.x + stand.side * 150 + side * 60, y: floor - between(0, 160, up * 2) };
    }
    // ARMS AND HEAD: the gesture (if there is one), and the head always moves a little by itself
    if (up >= 1) {
      const g = gestureOf(name);
      if (g) { dx = between(dx, g.x - feetX, g.share); dy = between(dy, g.y - hipY, g.share); }
      if (name === 'head' && !calm) {
        dx += (Math.sin(time * 0.6) + 0.4 * Math.sin(time * 1.9 + 2)) * DOLL.HEAD_MOVE + walk.dir * 18 * walk.w;
        dy += Math.sin(time * 0.9 + 1) * DOLL.HEAD_MOVE * 0.2;
      }
    }
    // walking: the arms swing against the legs (left arm with the right leg), the body bobs a little
    const arm = name.startsWith('hand') ? 1 : name.startsWith('elbow') ? 0.45 : 0;
    const armSwing = arm ? gait(side === 'L' ? 'R' : 'L').dx * DOLL.ARM_SWING * arm : 0;
    const bob = walk.w * 6 * Math.cos(walk.phase * 4 * Math.PI);
    return {
      x: stand.x + swing * 0.6 + dx * Math.cos(lean) - dy * Math.sin(lean) + armSwing,
      y: floor - hipHeight + dx * Math.sin(lean) + dy * Math.cos(lean) + bob - Math.abs(armSwing) * 0.2,
    };
  }

  // ---------- THE LEGS STAY WHERE THEY BELONG ----------
  // How far they may turn, in degrees, always (lying, thrown, held and standing up).
  // 0 = straight down from the body (or straight on from the thigh); outwards is +, inwards is -.
  const LEGS = {
    thigh: [-18, 110],        // the thigh, compared to the body: hardly inwards, far outwards
    knee: [-125, 12],         // the knee bends only one way
    shin: [-75, 115],         // the lower leg, compared to the body: doesn't cross the other leg much
  };
  const LEG_FIRM = 0.12;       // how firmly they're pushed back (0 = not at all)
  const LEG_MOST = 0.035;      // ... and at most this hard
  const RAD = Math.PI / 180;
  // turns the points in "move" around the point "c" until the direction c -> tip is within the limits;
  // the points in "back" (the other side of the joint) turn the other way a little, so it pushes against something
  function limit(dx, dy, c, tip, [low, high], out, move, back) {
    const ex = tip.x - c.x, ey = tip.y - c.y;
    const angle = Math.atan2(dx * ey - dy * ex, dx * ex + dy * ey) * out;
    let past = angle < low * RAD ? low * RAD - angle : angle > high * RAD ? high * RAD - angle : 0;
    if (!past) return;
    // turned all the way round: the shorter way back
    if (past > 0 && past > angle + 2 * Math.PI - high * RAD) past = high * RAD - 2 * Math.PI - angle;
    else if (past < 0 && -past > low * RAD + 2 * Math.PI - angle) past = low * RAD + 2 * Math.PI - angle;
    // (soft, like a muscle or a tendon - nothing is forced, so nothing trembles)
    let turn = Math.max(-LEG_MOST, Math.min(LEG_MOST, past * LEG_FIRM)) * out;
    const kicks = [];
    swivel(c, move, turn * 0.75, kicks);
    swivel(c, back, -turn * 0.25, kicks);
    // a body can't push itself along: the average is taken back out
    let mx = 0, my = 0, mass = 0;
    for (const [q, x, y] of kicks) { mx += x * q.m; my += y * q.m; mass += q.m; }
    for (const [q, x, y] of kicks) { q.kx += x - mx / mass; q.ky += y - my / mass; }
  }
  function swivel(c, list, turn, kicks) {
    for (const q of list) if (q !== c) kicks.push([q, -(q.y - c.y) * turn, (q.x - c.x) * turn]);
  }
  const torso = TORSO.map((name) => p[name]);
  function legs() {
    for (const name in p) p[name].kx = p[name].ky = 0;
    for (const [side, out] of [['L', 1], ['R', -1]]) {
      const hip = p['hip' + side], knee = p['knee' + side], foot = p['foot' + side];
      let hips = pointOf('hips');
      limit(hips.x - p.neck.x, hips.y - p.neck.y, hip, knee, LEGS.thigh, out, [knee, foot], torso);   // "down" along the body
      limit(knee.x - hip.x, knee.y - hip.y, knee, foot, LEGS.knee, out, [foot], [hip]);
      hips = pointOf('hips');
      limit(hips.x - p.neck.x, hips.y - p.neck.y, knee, foot, LEGS.shin, out, [foot], [hip]);
    }
  }
  // thrown so hard that the body got turned inside out (left and right swapped): turn it back
  function unflip() {
    const hips = pointOf('hips');
    const dx = hips.x - p.neck.x, dy = hips.y - p.neck.y;
    for (const part of ['hip', 'shoulder']) {
      const a = p[part + 'L'], b = p[part + 'R'];
      if ((b.x - a.x) * dy - (b.y - a.y) * dx >= 0) continue;
      for (const key of ['x', 'y', 'px', 'py']) [a[key], b[key]] = [b[key], a[key]];
    }
  }

  // ---------- ONE STEP ----------
  const DT = 1 / 120, MAX_SPEED = 30;   // units per step: never faster (nothing can fly apart)
  function step() {
    unflip();
    tryToStand();
    const power = stand.on ? stand.power : 0;
    // the movement of the body as a whole (falling, flying) is kept; everything on top of that
    // (spinning, flailing) dies down quickly, like with stiff joints
    let cx = 0, cy = 0, mass = 0;
    for (const name in p) {
      const q = p[name];
      cx += (q.x - q.px) * q.m; cy += (q.y - q.py) * q.m; mass += q.m;
    }
    cx /= mass; cy /= mass;
    legs();
    const turn = grab ? DOLL.HELD : DOLL.SPIN, air = grab ? DOLL.HELD : DOLL.AIR;
    for (const name in p) {
      const q = p[name];
      let vx = cx * air + (q.x - q.px - cx) * turn;
      let vy = cy * air + (q.y - q.py - cy) * turn;
      if (power) {
        const goal = poseOf(name);
        let mx = (goal.x - q.x) * DOLL.STRENGTH, my = (goal.y - q.y) * DOLL.STRENGTH;
        const pull = Math.hypot(mx, my), most = TORSO.includes(name) || name === 'head' ? 1.5 : 0.9;                    // muscles are only so strong
        if (pull > most) { mx *= most / pull; my *= most / pull; }
        vx = (vx + mx * power) * (1 - 0.14 * power);
        vy = (vy + my * power) * (1 - 0.14 * power);
      }
      vx += q.kx; vy += q.ky;
      const v = Math.hypot(vx, vy);
      if (v > MAX_SPEED) { vx *= MAX_SPEED / v; vy *= MAX_SPEED / v; }
      if (v < 0.6 && !grab && !power) { vx *= 0.9; vy *= 0.9; }   // almost still: calms down (no trembling)
      q.px = q.x; q.py = q.y;
      q.x += vx; q.y += vy + DOLL.GRAVITY * DT * DT * (1 - 0.8 * power);   // (the legs carry most of the weight)
    }
    for (let round = 0; round < 14; round++) {
      if (grab) pull();
      for (const [a, b, length] of bones) keep(a, b, length);
      for (const [a, b, least] of apart) if (Math.hypot(b.x - a.x, b.y - a.y) < least) keep(a, b, least);
      for (const name in p) edges(p[name], round === 13);
    }
  }
  function keep(a, b, length) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
    const k = (d - length) / d / (a.w + b.w);     // the lighter one moves more
    a.x += dx * k * a.w; a.y += dy * k * a.w;
    b.x -= dx * k * b.w; b.y -= dy * k * b.w;
  }
  function edges(q, last) {
    const vx = q.x - q.px, vy = q.y - q.py;
    const left = q.r, right = W - q.r, floor = H - q.r;
    if (q.x < left) { q.x = left; if (last && vx < 0) q.px = q.x + vx * DOLL.BOUNCE; }
    if (q.x > right) { q.x = right; if (last && vx > 0) q.px = q.x + vx * DOLL.BOUNCE; }
    if (q.y > floor) {
      q.y = floor;
      if (last) {
        if (vy > 2) q.py = q.y + vy * DOLL.BOUNCE;
        q.px += (q.x - q.px) * DOLL.FRICTION * (stand.on ? 0.3 : 1);
      }
    }
    // (no ceiling you can see: thrown up it comes back down)
    if (q.y < (framed ? 0 : H - innerHeight / scale) - BODY * 1.5 && vy < 0 && last) q.py = q.y;
  }

  // ---------- DRAW ----------
  function draw() {
    for (const { el, box, from, to, a, rest } of parts) {
      const A = pointOf(from), B = pointOf(to);
      const turn = Math.atan2(B.y - A.y, B.x - A.x) - rest;
      el.style.transform = `translate(${(A.x - (a[0] - box[0])) * scale}px, ${(A.y - (a[1] - box[1])) * scale}px) rotate(${turn}rad)`;
    }
  }

  // ---------- FACES ----------
  // Which head it wears (rules: FACES at the top). Checked 10 times a second.
  let touchedAt = performance.now();   // the last time someone held it
  const headPart = parts.find((part) => part.file === 'head');
  const faceSrc = (name) => `rightdata/doll/${name}.webp`;
  Object.values(DOLL.FACES).forEach((name) => { new Image().src = faceSrc(name); });   // load them all now: no blink when it changes
  const ARMS_GESTURES = ['wave', 'stretch', 'shrug', 'scratch', 'hips'];   // the ones that move the arms
  let face = DOLL.FACES.NORMAL, faceSince = 0;
  // REALLY BORED: the bored face, and now and then a random other one for a moment
  const fidgeting = { face: null, until: 0, next: 0 };
  const within = ([lo, hi]) => (lo + Math.random() * (hi - lo)) * 1000;
  function fidget(now) {
    if (fidgeting.face && now < fidgeting.until) return fidgeting.face;
    if (fidgeting.face) { fidgeting.face = null; fidgeting.next = now + within(DOLL.FIDGET_WAIT); }
    if (!fidgeting.next) fidgeting.next = now + within(DOLL.FIDGET_WAIT);
    if (now < fidgeting.next) return DOLL.FACES.BORED;
    const others = Object.values(DOLL.FACES).filter((name) => name !== DOLL.FACES.BORED);
    fidgeting.face = others[(Math.random() * others.length) | 0];
    fidgeting.until = now + within(DOLL.FIDGET_SHOW);
    return fidgeting.face;
  }
  function chooseFace() {
    const now = performance.now(), F = DOLL.FACES;
    let want = F.NORMAL;
    if (grab) {
      // no new movement for a moment: it's held still
      if (now - grab.movedAt > 80) grab.speed *= 0.6;
      grab.gentle = grab.speed < DOLL.GENTLE_SPEED ? grab.gentle + 0.1 : 0;
      const { file } = grab.part, along = grab.along;
      const groin = (file === 'torso' && along >= DOLL.GROIN_FROM) ||
                    (file.startsWith('upper') && file.endsWith('leg') && along <= DOLL.GROIN_THIGH);
      if (groin) want = F.GROIN;
      else if (grab.gentle >= DOLL.GENTLE_AFTER) want = F.GENTLE;
    } else if (stand.on && !stand.up) want = F.STANDING_UP;
    else if (ARMS_GESTURES.includes(gesture.name)) want = F.ARMS;
    else if (now - touchedAt > DOLL.VERY_BORED_AFTER * 1000) want = fidget(now);
    else if (now - touchedAt > DOLL.BORED_AFTER * 1000) want = F.BORED;
    // not really bored (any more): start the random faces from scratch next time
    if (now - touchedAt <= DOLL.VERY_BORED_AFTER * 1000) Object.assign(fidgeting, { face: null, until: 0, next: 0 });
    if (want === face || now - faceSince < DOLL.FACE_HOLD * 1000) return;
    face = want;
    faceSince = now;
    headPart.el.src = faceSrc(face);
  }
  setInterval(chooseFace, 100);

  // ---------- EVERY FRAME (sleeps while nothing moves) ----------
  let running = false, last = 0, left = 0, quiet = 0;
  function wake() {
    quiet = 0;
    if (running) return;
    running = true;
    last = performance.now();
    left = 0;
    requestAnimationFrame(frame);
  }
  function frame(now) {
    left += Math.min(0.05, (now - last) / 1000);
    last = now;
    let moved = 0;
    while (left >= DT) { step(); left -= DT; }
    for (const name in p) {
      const q = p[name];
      moved = Math.max(moved, Math.hypot(q.x - q.sx, q.y - q.sy) || 0);
      q.sx = q.x; q.sy = q.y;
    }
    draw();
    const busy = grab || (DOLL.STAND && !(stand.on && stand.t > 1.5 && (calm || !DOLL.SWAY)));
    quiet = moved < 0.3 && !busy ? quiet + 1 : 0;
    if (quiet > 60 || (framed && !host)) { running = false; return; }   // (in a frame: also while it's not shown)
    requestAnimationFrame(frame);
  }

  if (framed) {
    room();
    // put it into a frame (null = take it out)
    return {
      attach(el) {
        if (el === host) return;
        if (host) watch.unobserve(host);
        host = el;
        if (!el) return layer.remove();
        el.appendChild(layer);
        watch.observe(el);
        fit();
        wake();
      },
    };
  }
  addEventListener('resize', room);
  if (document.readyState === 'complete') room();
  else addEventListener('load', room);
  // EN / DE changes the length of the text (and dispatches "resize", js/lang.js)
}
if (window.DOLL_FRAME) window.makeDoll = makeDoll;
else makeDoll();
