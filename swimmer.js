/* ==========================================================================
   Swim Smart - swimmer illustrations (swimmer.js)

   Every swimming picture on this website is drawn by this file. There are no
   photos: the swimmer is a simple 3D "skeleton" that is posed with angles and
   then drawn as SVG shapes. Because every picture comes from the same body
   model, all four strokes share one consistent style.

   How it works, in four steps:
   1. A STROKE is a list of key poses (keyframes) through one stroke cycle,
      for the body, one arm and one leg. Time "t" runs from 0 to 1.
   2. For any time t, the pose is worked out by blending smoothly between the
      key poses (Hermite / Catmull-Rom style curves).
   3. The pose gives 3D positions for the joints (shoulder, elbow, wrist, ...).
   4. The joints are projected onto the screen (side view or view from above)
      and drawn as rounded shapes, back to front.

   Directions for arms and legs are given in the SWIMMER'S OWN body frame:
     [s, a, r]  s = towards the head, a = towards the front of the body
                (the chest/belly), r = outwards, away from the middle.
   So [1, 0, 0] means "pointing past the head" whatever way the body is
   facing, which keeps the key poses easy to read and check.

   The same file also runs the interactive "technique player" (play, pause,
   phase buttons, slow motion, focus tabs, clicking on body parts).
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Small vector helpers (a 3D point or direction is [x, y, z])
        x = forwards (swimming direction), y = up, z = towards the viewer
     ------------------------------------------------------------------------ */
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return mul(a, 1 / l); }
  function wrap(t) { t = t % 1; return t < 0 ? t + 1 : t; }
  function r1(n) { return Math.round(n * 10) / 10; }
  var RAD = Math.PI / 180;

  /* ------------------------------------------------------------------------
     2. Body measurements (in drawing units, about 1 unit = 0.5 cm)
     ------------------------------------------------------------------------ */
  var L = {
    torso: 104,      // hip centre to shoulder centre
    neck: 13,
    headR: 21,       // head radius
    shoulder: 23,    // half the distance between the shoulders
    hip: 15,         // half the distance between the hip joints
    upperArm: 58, forearm: 48, hand: 30,
    thigh: 84, shin: 80, foot: 34
  };
  // Thickness of each body part [start, end]
  var W = {
    upperArm: [16, 12.5], forearm: [12.5, 9], hand: [9.5, 7],
    thigh: [26, 17], shin: [16.5, 10.5], foot: [10, 6.5], neck: [17, 17]
  };
  var COLOURS = {
    skin: '#C98A5E', skinFar: '#9E6744', 
    suit: '#0B2545', suitFar: '#071A33',
    cap: '#1E7FD8', capDark: '#1868B5',
    lens: '#3FE0F0', rim: '#0B2545',
    highlight: '#2BE3F5'
  };

  // Where things sit on the 720 x 330 drawing
  var VIEW_W = 720, VIEW_H = 330;
  var ORIGIN_X = 300;   // screen x of the hips
  var SURFACE = 150;    // screen y of the water surface (side view)
  var TOP_MID = 165;    // screen y of the body's middle line (view from above)
  var CROP_X = 70, CROP_W = 520;   // the part of the drawing that is shown

  /* ------------------------------------------------------------------------
     3. Smooth blending between key poses
        keys = [{ t: 0, ... }, { t: 0.2, ... }, ...]  (the cycle loops)
     ------------------------------------------------------------------------ */
  function sameValue(a, b) {
    if (typeof a === 'number') { return a === b; }
    for (var i = 0; i < a.length; i++) { if (a[i] !== b[i]) { return false; } }
    return true;
  }

  function sampleKeys(keys, t) {
    var n = keys.length;
    if (n === 1) { return keys[0]; }
    t = wrap(t);
    var i = n - 1;
    for (var k = 0; k < n; k++) { if (keys[k].t > t) { i = k - 1; break; } }
    if (i < 0) { i = n - 1; }
    // Four neighbouring keys, with their times "unwrapped" around the loop
    function key(j) { return keys[((j % n) + n) % n]; }
    function time(j) { return key(j).t + Math.floor(j / n); }
    var j1 = i, j0 = i - 1, j2 = i + 1, j3 = i + 2;
    var t1 = time(j1), t0 = time(j0), t2 = time(j2), t3 = time(j3);
    if (t1 > t) { t1 -= 1; t0 -= 1; t2 -= 1; t3 -= 1; }   // t sits before the first key
    var p0 = key(j0), p1 = key(j1), p2 = key(j2), p3 = key(j3);
    var span = t2 - t1;
    var u = span > 0 ? (t - t1) / span : 0;
    var u2 = u * u, u3 = u2 * u;
    var h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;

    var out = {};
    Object.keys(p1).forEach(function (name) {
      if (name === 't') { return; }
      var a = p0[name], b = p1[name], c = p2[name], d = p3[name];
      // A "hold" (two identical keys in a row) gives a flat tangent so the
      // body part stays still instead of drifting.
      var flat1 = sameValue(b, c) || sameValue(a, b);
      var flat2 = sameValue(b, c) || sameValue(c, d);
      function one(va, vb, vc, vd) {
        var m1 = flat1 ? 0 : (vc - va) / (t2 - t0) * span;
        var m2 = flat2 ? 0 : (vd - vb) / (t3 - t1) * span;
        return h00 * vb + h10 * m1 + h01 * vc + h11 * m2;
      }
      if (typeof b === 'number') {
        out[name] = one(a, b, c, d);
      } else {
        out[name] = [one(a[0], b[0], c[0], d[0]), one(a[1], b[1], c[1], d[1]), one(a[2], b[2], c[2], d[2])];
      }
    });
    return out;
  }

  /* ------------------------------------------------------------------------
     4. The four strokes (plus a few still poses for the basics page)

     body:  pitch = tilt of the body (degrees, + = head higher than hips)
            roll  = body roll (degrees, + = the front of the body turns
                    towards the swimmer's right)
            hipY  = height of the hips (0 = water surface, - = under water)
            neck  = head tilt (+ = chin forwards / up)
            turn  = head turn on top of the body roll (+ = to the right)
     arms / legs: u, f, h = upper arm, forearm, hand directions
                  th, sh, ft = thigh, shin, foot directions
     ------------------------------------------------------------------------ */
  var STROKES = {};

  /* ---- Freestyle (front crawl) -------------------------------------------
     The right arm (nearest you) leads the cycle; the left arm is half a
     cycle behind. The swimmer breathes to the right (towards you) as the
     right hand reaches the thigh and the left arm is stretched in front.
     Six small flutter kicks per arm cycle. */
  STROKES.freestyle = {
    name: 'Freestyle',
    supine: false,
    primary: 'right',
    seconds: 3.4,
    body: [
      { t: 0.00, pitch: 3, roll: -24, hipY: -21, neck: 8, turn: 24, lift: 0 },
      { t: 0.17, pitch: 3, roll: -42, hipY: -21, neck: 8, turn: 42, lift: 0 },
      { t: 0.42, pitch: 3, roll: -4, hipY: -21, neck: 8, turn: 4, lift: 0 },
      { t: 0.52, pitch: 3, roll: 28, hipY: -21, neck: 6, turn: 40, lift: 4 },
      { t: 0.62, pitch: 3, roll: 42, hipY: -21, neck: 4, turn: 56, lift: 7 },
      { t: 0.72, pitch: 3, roll: 36, hipY: -21, neck: 6, turn: 30, lift: 3 },
      { t: 0.84, pitch: 3, roll: 12, hipY: -21, neck: 8, turn: -12, lift: 0 }
    ],
    breath: [
      { from: 0.53, to: 0.71, state: 'in' },
      { from: 0.84, to: 1.0, state: 'out' },
      { from: 0.0, to: 0.44, state: 'out' }
    ],
    arms: {
      offset: 0.5,
      keys: [
        { t: 0.00, u: [0.93, 0.22, 0.10], f: [0.88, 0.46, 0.02], h: [0.8, 0.6, 0] },
        { t: 0.09, u: [0.98, 0.14, 0.08], f: [0.98, 0.17, 0.02], h: [0.97, 0.24, 0] },
        { t: 0.21, u: [0.86, 0.46, 0.2], f: [0.42, 0.9, 0.08], h: [0.25, 0.97, 0] },
        { t: 0.33, u: [0.3, 0.62, 0.72], f: [-0.35, 0.45, -0.82], h: [-0.7, 0.55, -0.45] },
        { t: 0.45, u: [-0.74, 0.62, 0.26], f: [-0.93, 0.36, 0.06], h: [-0.96, 0.28, 0] },
        { t: 0.53, u: [-0.94, 0.3, 0.17], f: [-0.97, 0.23, 0.04], h: [-0.98, 0.18, 0] },
        { t: 0.60, u: [-0.74, -0.42, 0.52], f: [-0.55, 0.8, 0.22], h: [-0.35, 0.93, 0.1] },
        { t: 0.73, u: [0.02, -0.74, 0.67], f: [0.38, 0.88, 0.28], h: [0.55, 0.83, 0.05] },
        { t: 0.87, u: [0.64, -0.5, 0.58], f: [0.84, 0.5, -0.2], h: [0.86, 0.5, -0.05] }
      ]
    },
    legs: {
      offset: 0.5,
      cycles: 3,
      keys: [
        { t: 0.00, th: [-0.99, 0.13, 0.02], sh: [-0.96, -0.27, 0], ft: [-0.89, -0.46, 0] },
        { t: 0.32, th: [-0.995, 0.1, 0.02], sh: [-0.98, 0.18, 0], ft: [-0.95, 0.31, 0] },
        { t: 0.66, th: [-0.99, -0.12, 0.02], sh: [-0.99, -0.14, 0], ft: [-0.97, -0.22, 0] }
      ]
    }
  };

  /* ---- Backstroke ---------------------------------------------------------
     On the back, so the swimmer's LEFT side faces you: the left arm leads the
     cycle. The head stays still (the neck turns against the body roll). */
  STROKES.backstroke = {
    name: 'Backstroke',
    supine: true,
    primary: 'left',
    seconds: 3.4,
    body: [
      { t: 0.00, pitch: 5, roll: 0, hipY: -15, neck: -12, turn: 0 },
      { t: 0.25, pitch: 5, roll: -38, hipY: -15, neck: -12, turn: 38 },
      { t: 0.50, pitch: 5, roll: 0, hipY: -15, neck: -12, turn: 0 },
      { t: 0.75, pitch: 5, roll: 38, hipY: -15, neck: -12, turn: -38 }
    ],
    breath: [
      { from: 0.56, to: 0.92, state: 'in' },
      { from: 0.06, to: 0.42, state: 'out' }
    ],
    arms: {
      offset: 0.5,
      keys: [
        { t: 0.00, u: [0.96, 0.08, 0.26], f: [0.96, 0.06, 0.26], h: [0.95, 0.02, 0.3] },
        { t: 0.12, u: [0.76, -0.36, 0.54], f: [0.7, -0.46, 0.55], h: [0.64, -0.52, 0.56] },
        { t: 0.28, u: [0.06, -0.3, 0.95], f: [0.15, 0.75, 0.64], h: [0.0, 0.7, 0.71] },
        { t: 0.42, u: [-0.74, -0.38, 0.56], f: [-0.86, -0.44, 0.26], h: [-0.82, -0.57, 0.02] },
        { t: 0.50, u: [-0.97, -0.17, 0.17], f: [-0.97, -0.2, 0.12], h: [-0.95, -0.3, 0] },
        { t: 0.56, u: [-0.9, 0.38, 0.22], f: [-0.9, 0.38, 0.2], h: [-0.88, 0.42, 0.2] },
        { t: 0.75, u: [0.02, 0.77, 0.64], f: [0.02, 0.77, 0.64], h: [0.02, 0.77, 0.64] },
        { t: 0.90, u: [0.74, 0.55, 0.39], f: [0.76, 0.53, 0.38], h: [0.77, 0.5, 0.4] }
      ]
    },
    legs: {
      offset: 0.5,
      cycles: 3,
      keys: [
        { t: 0.00, th: [-0.995, 0.08, 0.02], sh: [-0.96, -0.28, 0], ft: [-0.88, -0.47, 0] },
        { t: 0.32, th: [-0.995, 0.06, 0.02], sh: [-0.98, 0.18, 0], ft: [-0.94, 0.33, 0] },
        { t: 0.66, th: [-0.99, -0.14, 0.02], sh: [-0.98, -0.18, 0], ft: [-0.96, -0.25, 0] }
      ]
    }
  };

  /* ---- Breaststroke -------------------------------------------------------
     Arms and legs move as mirror images (both sides together).
     Order: pull (0 - 0.20), breathe (0.20 - 0.36), kick (0.36 - 0.58),
     glide (0.58 - 1). "Pull, breathe, kick, glide." */
  var BR_GLIDE_ARMS = { u: [0.99, 0.12, -0.07], f: [0.99, 0.11, -0.07], h: [0.99, 0.12, -0.04] };
  var BR_GLIDE_LEGS = { th: [-1, 0.03, 0.02], sh: [-1, 0.03, -0.01], ft: [-0.96, 0.26, 0] };
  function withT(t, obj) { var o = { t: t }; Object.keys(obj).forEach(function (k) { o[k] = obj[k]; }); return o; }

  STROKES.breaststroke = {
    name: 'Breaststroke',
    supine: false,
    primary: 'right',
    seconds: 3.8,
    body: [
      { t: 0.00, pitch: 0, roll: 0, hipY: -24, neck: 4, turn: 0 },
      { t: 0.12, pitch: 5, roll: 0, hipY: -26, neck: 8, turn: 0 },
      { t: 0.28, pitch: 17, roll: 0, hipY: -31, neck: 16, turn: 0 },
      { t: 0.40, pitch: 8, roll: 0, hipY: -30, neck: -2, turn: 0 },
      { t: 0.52, pitch: 1, roll: 0, hipY: -25, neck: 2, turn: 0 },
      { t: 0.62, pitch: 0, roll: 0, hipY: -24, neck: 4, turn: 0 },
      { t: 0.90, pitch: 0, roll: 0, hipY: -24, neck: 4, turn: 0 }
    ],
    breath: [
      { from: 0.20, to: 0.36, state: 'in' },
      { from: 0.48, to: 1.0, state: 'out' }
    ],
    arms: {
      offset: 0,
      keys: [
        withT(0.00, BR_GLIDE_ARMS),
        { t: 0.11, u: [0.86, 0.2, 0.47], f: [0.82, 0.3, 0.48], h: [0.76, 0.38, 0.5] },
        { t: 0.21, u: [0.74, 0.3, 0.6], f: [0.45, 0.74, 0.5], h: [0.3, 0.9, 0.3] },
        { t: 0.31, u: [0.1, 0.76, 0.64], f: [0.56, -0.36, -0.74], h: [0.86, -0.3, -0.4] },
        { t: 0.40, u: [0.72, 0.34, 0.6], f: [0.92, -0.05, -0.38], h: [0.97, 0.02, -0.2] },
        { t: 0.50, u: [0.97, 0.16, -0.04], f: [0.98, 0.14, -0.09], h: [0.98, 0.14, -0.05] },
        withT(0.58, BR_GLIDE_ARMS),
        withT(0.92, BR_GLIDE_ARMS)
      ]
    },
    legs: {
      offset: 0,
      cycles: 1,
      keys: [
        withT(0.00, BR_GLIDE_LEGS),
        withT(0.28, BR_GLIDE_LEGS),
        { t: 0.40, th: [-0.8, 0.56, 0.2], sh: [0.55, -0.62, 0.56], ft: [0.1, 0.25, 0.96] },
        { t: 0.47, th: [-0.92, 0.3, 0.22], sh: [-0.8, 0.22, 0.55], ft: [-0.55, 0.25, 0.8] },
        { t: 0.55, th: [-0.99, 0.09, 0.05], sh: [-0.99, 0.1, -0.04], ft: [-0.95, 0.3, -0.02] },
        withT(0.62, BR_GLIDE_LEGS),
        withT(0.92, BR_GLIDE_LEGS)
      ]
    }
  };

  /* ---- Butterfly ----------------------------------------------------------
     Both arms together; two dolphin kicks per arm cycle ("kick your arms in,
     kick your arms out"); the body moves in a small wave. */
  STROKES.butterfly = {
    name: 'Butterfly',
    supine: false,
    primary: 'right',
    seconds: 3.2,
    body: [
      { t: 0.00, pitch: -7, roll: 0, hipY: -15, neck: 0, turn: 0 },
      { t: 0.12, pitch: -4, roll: 0, hipY: -17, neck: 2, turn: 0 },
      { t: 0.28, pitch: 4, roll: 0, hipY: -25, neck: 8, turn: 0 },
      { t: 0.45, pitch: 10, roll: 0, hipY: -28, neck: 20, turn: 0 },
      { t: 0.58, pitch: 8, roll: 0, hipY: -27, neck: 8, turn: 0 },
      { t: 0.72, pitch: 1, roll: 0, hipY: -21, neck: -6, turn: 0 },
      { t: 0.88, pitch: -4, roll: 0, hipY: -16, neck: -4, turn: 0 }
    ],
    breath: [
      { from: 0.40, to: 0.57, state: 'in' },
      { from: 0.72, to: 1.0, state: 'out' },
      { from: 0.0, to: 0.30, state: 'out' }
    ],
    arms: {
      offset: 0,
      keys: [
        { t: 0.00, u: [0.94, 0.22, 0.26], f: [0.95, 0.26, 0.15], h: [0.92, 0.36, 0.1] },
        { t: 0.12, u: [0.82, 0.4, 0.42], f: [0.45, 0.86, 0.24], h: [0.3, 0.95, 0.1] },
        { t: 0.28, u: [0.15, 0.78, 0.6], f: [-0.25, 0.66, -0.7], h: [-0.6, 0.76, -0.24] },
        { t: 0.42, u: [-0.8, 0.5, 0.33], f: [-0.97, 0.14, 0.2], h: [-0.98, 0.1, 0.15] },
        { t: 0.50, u: [-0.82, -0.34, 0.46], f: [-0.85, -0.2, 0.48], h: [-0.8, -0.15, 0.58] },
        { t: 0.66, u: [-0.2, -0.5, 0.84], f: [0.12, -0.3, 0.95], h: [0.25, -0.12, 0.96] },
        { t: 0.84, u: [0.72, -0.2, 0.66], f: [0.82, 0.0, 0.57], h: [0.85, 0.15, 0.5] }
      ]
    },
    legs: {
      offset: 0,
      cycles: 1,
      keys: [
        { t: 0.06, th: [-0.97, 0.24, 0.02], sh: [-0.95, 0.3, 0], ft: [-0.88, 0.47, 0] },
        { t: 0.25, th: [-0.99, -0.12, 0.02], sh: [-0.98, -0.2, 0], ft: [-0.95, -0.3, 0] },
        { t: 0.40, th: [-0.98, 0.18, 0.02], sh: [-0.92, -0.36, 0], ft: [-0.85, -0.5, 0] },
        { t: 0.50, th: [-0.99, 0.1, 0.02], sh: [-0.98, 0.16, 0], ft: [-0.94, 0.32, 0] },
        { t: 0.70, th: [-0.99, -0.1, 0.02], sh: [-0.98, -0.18, 0], ft: [-0.95, -0.28, 0] },
        { t: 0.92, th: [-0.95, 0.3, 0.02], sh: [-0.95, -0.3, 0], ft: [-0.88, -0.46, 0] }
      ]
    }
  };

  /* ---- Still poses for the "water basics" page --------------------------- */
  function stillPose(name, supine, body, arm, leg, extra) {
    var s = {
      name: name, supine: supine, primary: 'right', seconds: 3, still: true,
      body: [withT(0, body)], breath: extra && extra.breath ? extra.breath : [],
      arms: { offset: 0, keys: [withT(0, arm)] },
      legs: { offset: 0, cycles: 1, keys: [withT(0, leg)] }
    };
    if (extra && extra.prop) { s.prop = extra.prop; }
    return s;
  }
  // Push and glide: long, narrow "streamline" shape
  STROKES.glide = stillPose('Push and glide', false,
    { pitch: 0, roll: 0, hipY: -30, neck: 0, turn: 0 },
    { u: [0.99, -0.06, -0.09], f: [0.99, 0.02, -0.08], h: [0.99, 0.06, -0.03] },
    { th: [-1, 0.02, 0.01], sh: [-1, 0.02, 0], ft: [-0.96, 0.27, 0] });
  // Floating on the back, arms out to the sides
  STROKES.backfloat = stillPose('Back float', true,
    { pitch: -6, roll: 0, hipY: -22, neck: -6, turn: 0 },
    { u: [0.35, -0.12, 0.93], f: [0.4, -0.1, 0.91], h: [0.42, -0.1, 0.9] },
    { th: [-0.99, -0.12, 0.14], sh: [-0.99, -0.1, 0.06], ft: [-0.9, 0.4, 0] },
    { breath: [{ from: 0, to: 1, state: 'easy' }] });
  // Star float on the front (best seen from above)
  STROKES.starfloat = stillPose('Star float', false,
    { pitch: 0, roll: 0, hipY: -24, neck: 2, turn: 0 },
    { u: [0.62, 0.1, 0.78], f: [0.62, 0.1, 0.78], h: [0.62, 0.12, 0.77] },
    { th: [-0.9, 0.08, 0.42], sh: [-0.9, 0.08, 0.42], ft: [-0.86, 0.3, 0.4] });
  // Kicking with a float (kickboard) held out in front
  STROKES.kickboard = {
    name: 'Kicking with a float', supine: false, primary: 'right', seconds: 1.4,
    body: [{ t: 0, pitch: 2, roll: 0, hipY: -26, neck: 6, turn: 0 }],
    breath: [{ from: 0, to: 1, state: 'out' }],
    arms: { offset: 0, keys: [{ t: 0, u: [0.97, -0.02, -0.03], f: [0.98, 0.04, -0.12], h: [0.98, 0.1, -0.1] }] },
    legs: STROKES.freestyle.legs,
    prop: 'board'
  };

  /* ------------------------------------------------------------------------
     5. Working out the joints for a time t
     ------------------------------------------------------------------------ */
  function bodyFrame(pitch, roll, supine) {
    var p = pitch * RAD, r = roll * RAD;
    var S = [Math.cos(p), Math.sin(p), 0];                                     // towards the head
    var A0 = supine ? [-Math.sin(p), Math.cos(p), 0] : [Math.sin(p), -Math.cos(p), 0]; // front of body
    var R0 = cross(A0, S);                                                     // swimmer's right
    var A = add(mul(A0, Math.cos(r)), mul(R0, Math.sin(r)));
    return { S: S, A: A, R: cross(A, S) };
  }

  function headFrame(F, neck, turn) {
    var n = neck * RAD, h = turn * RAD;
    var A = add(mul(F.A, Math.cos(n)), mul(F.S, Math.sin(n)));
    var S = sub(mul(F.S, Math.cos(n)), mul(F.A, Math.sin(n)));
    var R = cross(A, S);
    var A2 = add(mul(A, Math.cos(h)), mul(R, Math.sin(h)));
    return { S: S, A: A2, R: cross(A2, S) };
  }

  // Turn a body-frame direction [s, a, r] into a world direction.
  // side = +1 for the right limb, -1 for the left (r means "outwards").
  function dir(F, v, side) {
    return norm(add(add(mul(F.S, v[0]), mul(F.A, v[1])), mul(F.R, side * v[2])));
  }

  // Which breathing label to show at time t, and how strongly (it fades in
  // and out over a short time so it never flickers on and off)
  function breathAt(stroke, t) {
    for (var i = 0; i < stroke.breath.length; i++) {
      var b = stroke.breath[i];
      if (t >= b.from && t < b.to) {
        var fade = 0.035;
        var edgeIn = b.from === 0 ? 1 : (t - b.from) / fade;
        var edgeOut = b.to === 1 ? 1 : (b.to - t) / fade;
        return { state: b.state, alpha: Math.max(0, Math.min(1, edgeIn, edgeOut)) };
      }
    }
    return { state: null, alpha: 0 };
  }

  function solve(stroke, t) {
    t = wrap(t);
    var b = sampleKeys(stroke.body, t);
    var F = bodyFrame(b.pitch, b.roll, stroke.supine);
    var hip = [0, b.hipY, 0];
    var chest = add(hip, mul(F.S, L.torso));
    var H = headFrame(F, b.neck, b.turn);
    var neckTop = add(chest, mul(F.S, L.neck));
    var head = add(add(neckTop, mul(H.S, L.headR * 0.92)), mul(F.A, -6));
    if (b.lift) { head = add(head, [0, b.lift, 0]); }
    var br = breathAt(stroke, t);
    var pose = { F: F, H: H, hip: hip, chest: chest, neckTop: neckTop, head: head, breath: br.state, breathAlpha: br.alpha, arms: {}, legs: {} };

    ['right', 'left'].forEach(function (side) {
      var sgn = side === 'right' ? 1 : -1;
      var isPrimary = side === stroke.primary;
      // Arms
      var ta = isPrimary ? t : t + stroke.arms.offset;
      var ka = sampleKeys(stroke.arms.keys, ta);
      var sh = add(chest, mul(F.R, sgn * L.shoulder));
      var el = add(sh, mul(dir(F, ka.u, sgn), L.upperArm));
      var wr = add(el, mul(dir(F, ka.f, sgn), L.forearm));
      var tip = add(wr, mul(dir(F, ka.h, sgn), L.hand));
      pose.arms[side] = { a: sh, b: el, c: wr, d: tip };
      // Legs
      var tl = t * stroke.legs.cycles + (isPrimary ? 0 : stroke.legs.offset);
      var kl = sampleKeys(stroke.legs.keys, tl);
      var hp = add(hip, mul(F.R, sgn * L.hip));
      var kn = add(hp, mul(dir(F, kl.th, sgn), L.thigh));
      var an = add(kn, mul(dir(F, kl.sh, sgn), L.shin));
      var toe = add(an, mul(dir(F, kl.ft, sgn), L.foot));
      pose.legs[side] = { a: hp, b: kn, c: an, d: toe };
    });
    return pose;
  }

  /* ------------------------------------------------------------------------
     6. Drawing
        Each frame is described as a "scene": a list of simple shapes
        ({ tag, a: attributes, c: children, t: text }). The same scene can be
        turned into SVG text (for the still pictures) or used to update the
        shapes already on the page (for the animation, which avoids
        flickering because nothing is thrown away and rebuilt).
     ------------------------------------------------------------------------ */
  function el(tag, a, c, t) { return { tag: tag, a: a || {}, c: c || null, t: t || null }; }

  function project(P, view) {
    return view === 'top' ? [ORIGIN_X + P[0], TOP_MID + P[2]] : [ORIGIN_X + P[0], SURFACE - P[1]];
  }
  function depthOf(P, view) { return view === 'top' ? P[1] : P[2]; }
  function pt(p) { return r1(p[0]) + ' ' + r1(p[1]); }

  // A rounded, tapered body part between two screen points. Both ends are
  // fully rounded, so two parts that meet at a joint (an elbow or a knee)
  // overlap smoothly with no visible seam.
  function capsule(a, b, w1, w2) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var l = Math.sqrt(dx * dx + dy * dy) || 0.01;
    var nx = -dy / l, ny = dx / l, ra = w1 / 2, rb = w2 / 2;
    return 'M' + pt([a[0] + nx * ra, a[1] + ny * ra]) +
      'L' + pt([b[0] + nx * rb, b[1] + ny * rb]) +
      'A' + r1(rb) + ' ' + r1(rb) + ' 0 0 0 ' + pt([b[0] - nx * rb, b[1] - ny * rb]) +
      'L' + pt([a[0] - nx * ra, a[1] - ny * ra]) +
      'A' + r1(ra) + ' ' + r1(ra) + ' 0 0 0 ' + pt([a[0] + nx * ra, a[1] + ny * ra]) + 'Z';
  }

  // A smooth closed outline through a list of screen points
  function smoothClosed(points) {
    var n = points.length, d = 'M' + pt(points[0]);
    for (var i = 0; i < n; i++) {
      var p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
      var c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      var c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += 'C' + pt(c1) + ' ' + pt(c2) + ' ' + pt(p2);
    }
    return d + 'Z';
  }

  // How thick the chest or hips look from this viewing direction
  function projectedThickness(F, depth, width, view) {
    var S = F.S, n;
    if (view === 'top') { n = norm([-S[2], 0, S[0]]); } else { n = norm([-S[1], S[0], 0]); }
    var a = depth * dot(F.A, n), r = width * dot(F.R, n);
    return Math.sqrt(a * a + r * r);
  }

  function torsoPath(pose, view) {
    var F = pose.F;
    var h = project(pose.hip, view), c = project(pose.chest, view);
    var dx = c[0] - h[0], dy = c[1] - h[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    var tHip = projectedThickness(F, 40, 66, view) / 2;
    var tChest = projectedThickness(F, 46, 84, view) / 2;
    var len = L.torso * Math.max(0.3, l / L.torso);
    // [position along the body (0 = hips, 1 = shoulders), half thickness]
    var profile = [[-0.16, tHip * 0.82], [0.02, tHip], [0.36, tHip * 0.86], [0.66, tChest * 0.98], [0.92, tChest], [1.1, tChest * 0.62]];
    var left = [], right = [];
    profile.forEach(function (p) {
      var cx = h[0] + ux * len * p[0], cy = h[1] + uy * len * p[0];
      left.push([cx + nx * p[1], cy + ny * p[1]]);
      right.unshift([cx - nx * p[1], cy - ny * p[1]]);
    });
    return smoothClosed(left.concat(right));
  }

  // An arm or a leg: three rounded parts in one colour, with no outlines
  function limbShapes(limb, kind, view, near) {
    var A = project(limb.a, view), B = project(limb.b, view), C = project(limb.c, view), D = project(limb.d, view);
    var skin = near ? COLOURS.skin : COLOURS.skinFar;
    var names = kind === 'arm' ? ['upperArm', 'forearm', 'hand'] : ['thigh', 'shin', 'foot'];
    var out = [[A, B], [B, C], [C, D]].map(function (s, i) {
      var w = W[names[i]];
      return el('path', { d: capsule(s[0], s[1], w[0], w[1]), fill: skin });
    });
    if (kind === 'leg') {
      // The top of the thigh is covered by the swimsuit (like short swim shorts)
      var mid = [A[0] + (B[0] - A[0]) * 0.34, A[1] + (B[1] - A[1]) * 0.34];
      out.push(el('path', { d: capsule(A, mid, W.thigh[0], W.thigh[0] - 3), fill: COLOURS.suit }));
    }
    return out;
  }

  function headShapes(pose, view, uid) {
    var cam = view === 'top' ? [0, 1, 0] : [0, 0, 1];
    var H = pose.H, c = project(pose.head, view), R = L.headR;
    var faceVis = dot(H.A, cam);                       // 1 = face looking at you
    var faceDir = project(add(pose.head, H.A), view);  // screen direction of the face
    var fx = faceDir[0] - c[0], fy = faceDir[1] - c[1];
    var fl = Math.sqrt(fx * fx + fy * fy);
    var clip = uid + '-hc';
    var out = [];
    // The face is drawn inside the outline of the head (a clip path)
    out.push(el('clipPath', { id: clip }, [el('circle', { cx: r1(c[0]), cy: r1(c[1]), r: R })]));
    out.push(el('circle', { cx: r1(c[0]), cy: r1(c[1]), r: R, fill: COLOURS.cap }));
    var face = { rx: 0.01, ry: 0.01, cx: r1(c[0]), cy: r1(c[1]), transform: '' };
    if (faceVis > -0.35) {
      var off = fl > 0.001 ? R * 0.62 * Math.min(1, fl) : 0;
      var ex = fl > 0.001 ? fx / fl : 0, ey = fl > 0.001 ? fy / fl : 0;
      var fcx = c[0] + ex * off, fcy = c[1] + ey * off;
      var ang = Math.atan2(ey, ex) / RAD;
      face = { cx: r1(fcx), cy: r1(fcy), rx: r1(R * (0.5 + 0.36 * Math.max(0, faceVis))), ry: r1(R * 0.86),
        transform: 'rotate(' + r1(ang) + ' ' + r1(fcx) + ' ' + r1(fcy) + ')' };
    }
    face.fill = COLOURS.skin;
    out.push(el('g', { 'clip-path': 'url(#' + clip + ')' }, [el('ellipse', face)]));
    // Goggles: one lens for each eye, shown only when that eye faces you
    [-1, 1].forEach(function (side) {
      var eyeN = norm(add(H.A, mul(H.R, side * 0.75)));
      var vis = dot(eyeN, cam);
      var eye = add(add(pose.head, mul(H.A, R * 0.78)), add(mul(H.R, side * R * 0.42), mul(H.S, R * 0.14)));
      var e = project(eye, view);
      out.push(el('ellipse', { cx: r1(e[0]), cy: r1(e[1]), rx: r1(Math.max(0.01, 3.2 + 2.6 * vis)), ry: 4.6,
        fill: COLOURS.lens, stroke: COLOURS.rim, 'stroke-width': 2, opacity: vis < -0.05 ? 0 : 1 }));
    });
    // Mouth
    var mouth = add(add(pose.head, mul(H.A, R * 0.86)), mul(H.S, -R * 0.4));
    var m = project(mouth, view);
    out.push(el('circle', { cx: r1(m[0]), cy: r1(m[1]), r: 2.2, fill: '#6B2F25', opacity: dot(H.A, cam) > -0.2 ? 0.8 : 0 }));
    // Ear (helps show "ears in the water" for backstroke)
    var earSide = dot(H.R, cam) >= 0 ? 1 : -1;
    var ear = project(add(pose.head, add(mul(H.R, earSide * R * 0.7), mul(H.A, -R * 0.08))), view);
    out.push(el('ellipse', { cx: r1(ear[0]), cy: r1(ear[1]), rx: 3.4, ry: 5, fill: COLOURS.capDark,
      opacity: Math.abs(dot(H.R, cam)) > 0.45 ? 1 : 0 }));
    return { shapes: out, mouth: m, mouthY3: mouth[1] };
  }

  // Clean backgrounds: just water and air colours, no extra lines or marks
  function background(view, uid) {
    if (view === 'top') {
      return [el('rect', { width: VIEW_W, height: VIEW_H, fill: 'url(#' + uid + '-pool)' })];
    }
    return [
      el('rect', { width: VIEW_W, height: SURFACE, fill: 'url(#' + uid + '-air)' }),
      el('rect', { y: SURFACE, width: VIEW_W, height: VIEW_H - SURFACE, fill: 'url(#' + uid + '-water)' })
    ];
  }

  function defs(uid) {
    return el('defs', {}, [
      el('linearGradient', { id: uid + '-air', x1: 0, y1: 0, x2: 0, y2: 1 }, [el('stop', { offset: 0, 'stop-color': '#F4FAFE' }), el('stop', { offset: 1, 'stop-color': '#DDF0FA' })]),
      el('linearGradient', { id: uid + '-water', x1: 0, y1: 0, x2: 0, y2: 1 }, [el('stop', { offset: 0, 'stop-color': '#4FB3E2' }), el('stop', { offset: 1, 'stop-color': '#1A6EA8' })]),
      el('radialGradient', { id: uid + '-pool', cx: 0.5, cy: 0.45, r: 0.75 }, [el('stop', { offset: 0, 'stop-color': '#9EDAF3' }), el('stop', { offset: 1, 'stop-color': '#5DB5E0' })]),
      el('clipPath', { id: uid + '-under' }, [el('rect', { y: SURFACE + 2, width: VIEW_W, height: VIEW_H - SURFACE })])
    ]);
  }

  // The see-through water in front of the swimmer, and the water surface
  function waterOverlay(view, time) {
    if (view === 'top') {
      return [el('rect', { width: VIEW_W, height: VIEW_H, fill: '#4FB3E2', opacity: 0.1 })];
    }
    var shift = (time * 30) % 60;
    var wave = 'M' + r1(-60 + shift) + ' ' + SURFACE;
    for (var x = -60 + shift; x < VIEW_W + 60; x += 60) { wave += 'q15 -3 30 0t30 0'; }
    return [
      el('rect', { y: SURFACE, width: VIEW_W, height: VIEW_H - SURFACE, fill: '#1B8BD0', opacity: 0.17 }),
      el('path', { d: wave, fill: 'none', stroke: '#ffffff', 'stroke-width': 2.2, opacity: 0.95 })
    ];
  }

  function propShapes(stroke, pose, view) {
    if (stroke.prop !== 'board') { return []; }
    var a = pose.arms.right.d, b = pose.arms.left.d;
    var mid = mul(add(a, b), 0.5);
    var F = pose.F;
    var p1 = project(add(mid, mul(F.S, -34)), view), p2 = project(add(mid, mul(F.S, 14)), view);
    var w = view === 'top' ? 56 : 13;
    return [el('path', { d: capsule(p1, p2, w, w), fill: '#FFC857' })];
  }

  // The dotted path that the hand (or foot) follows during one cycle.
  // It is worked out once and then remembered, because it never changes.
  var pathCache = {};
  function motionPath(strokeId, focus, view, cycleIndex) {
    var key = strokeId + focus + view + cycleIndex;
    if (pathCache[key]) { return pathCache[key]; }
    var stroke = STROKES[strokeId], side = stroke.primary;
    var cycles = focus === 'legs' ? stroke.legs.cycles : 1, pts = [], steps = 72;
    for (var i = 0; i <= steps; i++) {
      var p = solve(stroke, (cycleIndex + i / steps) / cycles);
      pts.push(project(focus === 'arms' ? p.arms[side].d : p.legs[side].c, view));
    }
    pathCache[key] = 'M' + pts.map(pt).join('L');
    return pathCache[key];
  }

  function guides(strokeId, pose, focus, view, t) {
    var stroke = STROKES[strokeId], out = [];
    if (focus === 'body') {
      var F = pose.F;
      var from = project(add(pose.hip, mul(F.S, -215)), view);
      var to = project(add(pose.chest, mul(F.S, 75)), view);
      out.push(el('line', { x1: r1(from[0]), y1: r1(from[1]), x2: r1(to[0]), y2: r1(to[1]),
        stroke: COLOURS.highlight, 'stroke-width': 3, 'stroke-dasharray': '10 8', 'stroke-linecap': 'round' }));
    } else if (focus === 'arms' || focus === 'legs') {
      var cycles = focus === 'legs' ? stroke.legs.cycles : 1;
      out.push(el('path', { d: motionPath(strokeId, focus, view, Math.floor(wrap(t) * cycles)), fill: 'none', stroke: COLOURS.highlight,
        'stroke-width': 2.6, 'stroke-dasharray': '7 6', 'stroke-linecap': 'round' }));
      var now = project(focus === 'arms' ? pose.arms[stroke.primary].d : pose.legs[stroke.primary].c, view);
      out.push(el('circle', { cx: r1(now[0]), cy: r1(now[1]), r: 6.5, fill: COLOURS.highlight, stroke: '#0B2545', 'stroke-width': 2 }));
    }
    return out;
  }

  // "Breathe in" / "Breathe out" labels and bubbles
  function breathMarks(pose, headInfo, view, time, uid) {
    if (!pose.breath || pose.breathAlpha <= 0) { return []; }
    var m = headInfo.mouth, out = [];
    var underwater = view === 'side' ? headInfo.mouthY3 < -1 : pose.breath === 'out';
    if (pose.breath === 'out' && underwater) {
      var bubbles = [];
      for (var i = 0; i < 5; i++) {
        var ph = (time * 0.8 + i / 5) % 1;
        var top = view === 'side' ? SURFACE + 6 : m[1] - 40;
        var y = m[1] - ph * (m[1] - top);
        var x = m[0] - 6 - ph * 26 + Math.sin((ph + i) * 6) * 3;
        bubbles.push(el('circle', { cx: r1(x), cy: r1(y), r: r1(2.2 + (i % 3) * 1.1), fill: 'rgba(255,255,255,0.6)', opacity: r1((1 - ph * 0.7) * pose.breathAlpha) }));
      }
      // Bubbles are only drawn under the water surface
      out.push(el('g', view === 'side' ? { 'clip-path': 'url(#' + uid + '-under)' } : {}, bubbles));
      return out;
    }
    var label = pose.breath === 'in' ? 'Breathe in' : (pose.breath === 'out' ? 'Breathe out' : 'Breathe normally');
    var w = label.length * 7.4 + 20, h = 26;
    var cx = Math.max(CROP_X + w / 2 + 6, Math.min(CROP_X + CROP_W - w / 2 - 6, m[0] + 6));
    var by = Math.max(6, m[1] - 52);
    var tipX = Math.max(cx - w / 2 + 14, Math.min(cx + w / 2 - 14, m[0]));
    // A speech bubble: rounded box with a small point towards the mouth
    var d = 'M' + r1(cx - w / 2 + 13) + ' ' + r1(by) + 'H' + r1(cx + w / 2 - 13) + 'A13 13 0 0 1 ' + r1(cx + w / 2 - 13) + ' ' + r1(by + h) +
      'H' + r1(tipX + 7) + 'L' + r1(tipX) + ' ' + r1(by + h + 8) + 'L' + r1(tipX - 7) + ' ' + r1(by + h) +
      'H' + r1(cx - w / 2 + 13) + 'A13 13 0 0 1 ' + r1(cx - w / 2 + 13) + ' ' + r1(by) + 'Z';
    out.push(el('g', { opacity: r1(pose.breathAlpha) }, [
      el('path', { d: d, fill: '#0B2545' }),
      el('text', { x: r1(cx), y: r1(by + 17.5), 'text-anchor': 'middle', 'font-family': 'Inter, Arial, sans-serif', 'font-size': 13, 'font-weight': 600, fill: '#ffffff' }, null, label)
    ]));
    return out;
  }

  var PART_LABELS = { body: 'Body position', arms: 'Arms', legs: 'Legs', breathing: 'Head and breathing' };

  /* Work out everything that is drawn for one moment of a stroke.
     opts: view ('side' | 'top'), focus (null | 'body' | 'arms' | 'legs' |
     'breathing'), time (seconds, for bubbles and waves), uid (unique id),
     mini (small picture: no labels or bubbles) */
  function scene(strokeId, t, opts) {
    opts = opts || {};
    var stroke = STROKES[strokeId];
    var view = opts.view || 'side', uid = opts.uid || 'sw', time = opts.time || 0;
    var pose = solve(stroke, t);
    var groups = [];
    ['right', 'left'].forEach(function (side) {
      var arm = pose.arms[side], leg = pose.legs[side];
      var ad = (depthOf(arm.a, view) + depthOf(arm.b, view) + depthOf(arm.c, view)) / 3;
      var ld = (depthOf(leg.a, view) + depthOf(leg.b, view) + depthOf(leg.c, view)) / 3;
      groups.push({ key: 'arm-' + side, part: 'arms', depth: ad, shapes: limbShapes(arm, 'arm', view, ad >= 0) });
      groups.push({ key: 'leg-' + side, part: 'legs', depth: ld, shapes: limbShapes(leg, 'leg', view, ld >= 0) });
    });
    groups.push({ key: 'body', part: 'body', depth: 0, shapes: [el('path', { d: torsoPath(pose, view), fill: COLOURS.suit })] });
    var headInfo = headShapes(pose, view, uid);
    var neckA = project(pose.chest, view), neckB = project(pose.neckTop, view);
    groups.push({ key: 'head', part: 'breathing', depth: 0.5,
      shapes: [el('path', { d: capsule(neckA, neckB, W.neck[0], W.neck[1]), fill: COLOURS.skin })].concat(headInfo.shapes) });
    groups.sort(function (a, b) { return a.depth - b.depth; });
    return {
      view: view,
      defs: defs(uid),
      background: background(view, uid),
      groups: groups,
      prop: propShapes(stroke, pose, view),
      water: waterOverlay(view, time),
      guides: opts.focus ? guides(strokeId, pose, opts.focus, view, t) : [],
      marks: opts.mini ? [] : breathMarks(pose, headInfo, view, time, uid)
    };
  }

  /* ---- Scene -> SVG text (used for the still pictures) ---- */
  function escText(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toText(node) {
    var attrs = Object.keys(node.a).map(function (k) { return ' ' + k + '="' + escText(node.a[k]) + '"'; }).join('');
    var inner = (node.t ? escText(node.t) : '') + (node.c ? node.c.map(toText).join('') : '');
    return '<' + node.tag + attrs + (inner ? '>' + inner + '</' + node.tag + '>' : '/>');
  }
  function sceneText(sc, mini) {
    var s = toText(sc.defs) + sc.background.map(toText).join('');
    s += '<g class="swimmer-figure">' + sc.groups.map(function (g) {
      return '<g class="part part-' + g.part + '" data-part="' + g.part + '">' + (mini ? '' : '<title>' + PART_LABELS[g.part] + ' (click to learn more)</title>') +
        g.shapes.map(toText).join('') + '</g>';
    }).join('') + sc.prop.map(toText).join('') + '</g>';
    s += sc.water.map(toText).join('');
    s += '<g class="swimmer-guides" pointer-events="none">' + sc.guides.map(toText).join('') + '</g>';
    s += '<g pointer-events="none">' + sc.marks.map(toText).join('') + '</g>';
    return s;
  }
  function frame(strokeId, t, opts) { return sceneText(scene(strokeId, t, opts), opts && opts.mini); }

  // A complete standalone SVG picture (used for the still images)
  function svg(strokeId, t, opts) {
    opts = opts || {};
    var box = opts.viewBox || (CROP_X + ' 0 ' + CROP_W + ' ' + VIEW_H);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" role="img"' +
      (opts.title ? ' aria-label="' + escText(opts.title) + '"' : '') + '>' +
      (opts.title ? '<title>' + escText(opts.title) + '</title>' : '') + frame(strokeId, t, opts) + '</svg>';
  }

  /* ---- Scene -> shapes already on the page (used for the animation) ----
     The shapes are created once and then only their attributes change. */
  var SVG_NS = 'http://www.w3.org/2000/svg';
  function syncNode(dom, node) {
    Object.keys(node.a).forEach(function (k) {
      var v = String(node.a[k]);
      if (dom.getAttribute(k) !== v) { dom.setAttribute(k, v); }
    });
    if (node.t !== null && dom.textContent !== node.t) { dom.textContent = node.t; }
    if (node.c) { syncChildren(dom, node.c); }
  }
  function syncChildren(parent, nodes) {
    var kids = parent.children;
    nodes.forEach(function (node, i) {
      var dom = kids[i];
      if (!dom || dom.tagName !== node.tag) {
        var fresh = document.createElementNS(SVG_NS, node.tag);
        if (dom) { parent.replaceChild(fresh, dom); } else { parent.appendChild(fresh); }
        dom = fresh;
      }
      syncNode(dom, node);
    });
    while (kids.length > nodes.length) { parent.removeChild(parent.lastElementChild); }
  }

  /* ------------------------------------------------------------------------
     7. The technique player (only runs in the browser)
        Markup it looks for inside an element with [data-player]:
          svg[data-stage], [data-action] buttons (play, slow, restart,
          prev, next), [data-view] buttons, [data-phase] buttons (data-from,
          data-to, data-key), [data-phase-text] captions, input[data-scrub],
          [role="tab"][data-focus] tabs and their panels.
     ------------------------------------------------------------------------ */
  function Player(root) {
    var self = this;
    this.root = root;
    this.stroke = root.getAttribute('data-player');
    this.stage = root.querySelector('[data-stage]');
    this.uid = 'p' + Math.random().toString(36).slice(2, 7);
    this.t = parseFloat(root.getAttribute('data-start') || '0');
    this.time = 0;
    this.speed = 1;
    this.view = 'side';
    this.focus = null;
    this.playing = false;
    this.visible = true;
    this.last = 0;
    this.phases = Array.prototype.slice.call(root.querySelectorAll('[data-phase]'));
    this.captions = Array.prototype.slice.call(root.querySelectorAll('[data-phase-text]'));
    this.playBtn = root.querySelector('[data-action="play"]');
    this.slowBtn = root.querySelector('[data-action="slow"]');
    this.scrub = root.querySelector('[data-scrub]');
    this.tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"][data-focus]'));
    this.status = root.querySelector('[data-player-status]');
    this.buildStage();

    function on(sel, fn) { var b = root.querySelector(sel); if (b) { b.addEventListener('click', fn); } }
    on('[data-action="play"]', function () { self.setPlaying(!self.playing); });
    on('[data-action="restart"]', function () {
      self.t = self.phases.length ? parseFloat(self.phases[0].getAttribute('data-key')) : 0;
      self.draw();
      self.setPlaying(true);
      self.announce('Playing from the start');
    });
    on('[data-action="prev"]', function () { self.goToPhase((self.currentPhase() - 1 + self.phases.length) % self.phases.length); });
    on('[data-action="next"]', function () { self.goToPhase((self.currentPhase() + 1) % self.phases.length); });
    on('[data-action="slow"]', function () {
      self.speed = self.speed === 1 ? 0.4 : 1;
      self.slowBtn.setAttribute('aria-pressed', String(self.speed !== 1));
      self.announce(self.speed !== 1 ? 'Slow motion on' : 'Normal speed');
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-view]'), function (btn) {
      btn.addEventListener('click', function () { self.setView(btn.getAttribute('data-view')); });
    });
    this.phases.forEach(function (btn, i) {
      btn.addEventListener('click', function () { self.goToPhase(i); });
    });
    if (this.scrub) {
      this.scrub.addEventListener('input', function () {
        self.setPlaying(false);
        self.t = parseInt(self.scrub.value, 10) / 1000;
        self.draw();
      });
    }
    this.tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { self.setFocus(tab.getAttribute('data-focus'), true); });
      tab.addEventListener('keydown', function (e) {
        var k = e.key, next = null;
        if (k === 'ArrowRight' || k === 'ArrowDown') { next = (i + 1) % self.tabs.length; }
        if (k === 'ArrowLeft' || k === 'ArrowUp') { next = (i - 1 + self.tabs.length) % self.tabs.length; }
        if (k === 'Home') { next = 0; }
        if (k === 'End') { next = self.tabs.length - 1; }
        if (next !== null) {
          e.preventDefault();
          self.tabs[next].focus();
          self.setFocus(self.tabs[next].getAttribute('data-focus'), true);
        }
      });
    });
    // Clicking a body part in the picture opens the matching tab
    this.stage.addEventListener('click', function (e) {
      var part = e.target.closest ? e.target.closest('[data-part]') : null;
      if (part && self.tabs.length) { self.setFocus(part.getAttribute('data-part'), true); }
    });

    // Only animate while the player is on screen
    if ('IntersectionObserver' in global) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          self.visible = en.isIntersecting;
          if (self.visible && self.autoplayPending) {
            self.autoplayPending = false;
            self.setPlaying(true);
          }
        });
      }, { threshold: 0.25 }).observe(this.stage);
    }

    var initialTab = this.tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
    this.setFocus(initialTab ? initialTab.getAttribute('data-focus') : null, false);
    var reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && root.hasAttribute('data-autoplay')) { this.autoplayPending = true; }
    this.draw();
  }

  // Create the layers of the picture once: background, swimmer, water, guides, labels
  Player.prototype.buildStage = function () {
    var self = this, stage = this.stage;
    while (stage.firstChild) { stage.removeChild(stage.firstChild); }
    function layer(cls) {
      var g = document.createElementNS(SVG_NS, 'g');
      if (cls) { g.setAttribute('class', cls); }
      stage.appendChild(g);
      return g;
    }
    this.layers = {
      defs: layer(), background: layer(), figure: layer('swimmer-figure'), prop: layer(),
      water: layer(), guides: layer('swimmer-guides'), marks: layer()
    };
    ['water', 'guides', 'marks'].forEach(function (k) { self.layers[k].setAttribute('pointer-events', 'none'); });
    this.partGroups = {};
    this.order = '';
    this.drawnView = null;
  };

  Player.prototype.announce = function (msg) {
    if (this.status) { this.status.textContent = msg; }
  };

  Player.prototype.setPlaying = function (on) {
    var self = this;
    if (on === this.playing) { return; }
    this.playing = on;
    if (this.playBtn) {
      this.playBtn.setAttribute('aria-pressed', String(on));
      var label = this.playBtn.querySelector('[data-label]');
      if (label) { label.textContent = on ? 'Pause' : 'Play'; }
      this.playBtn.setAttribute('aria-label', on ? 'Pause the animation' : 'Play the animation');
    }
    this.root.classList.toggle('is-playing', on);
    if (on) {
      this.last = 0;
      global.requestAnimationFrame(function step(now) {
        if (!self.playing) { return; }
        if (self.last) {
          var dt = Math.min(0.1, (now - self.last) / 1000);
          if (self.visible) {
            self.t = wrap(self.t + dt * self.speed / STROKES[self.stroke].seconds);
            self.time += dt * self.speed;
            self.draw();
          }
        }
        self.last = now;
        global.requestAnimationFrame(step);
      });
    }
  };

  Player.prototype.setView = function (view) {
    this.view = view;
    Array.prototype.forEach.call(this.root.querySelectorAll('[data-view]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view));
    });
    this.root.setAttribute('data-current-view', view);
    this.announce(view === 'top' ? 'Showing the view from above' : 'Showing the side view');
    this.draw();
  };

  Player.prototype.goToPhase = function (i) {
    var btn = this.phases[i];
    if (!btn) { return; }
    this.setPlaying(false);
    this.t = parseFloat(btn.getAttribute('data-key'));
    this.draw();
    this.announce('Phase ' + (i + 1) + ': ' + btn.textContent.replace(/\s+/g, ' ').trim());
  };

  // Jump straight to a focus area, phase and view (used by "See it in the animation")
  Player.prototype.show = function (focus, phaseIndex, view) {
    if (view && view !== this.view) { this.setView(view); }
    if (focus) { this.setFocus(focus, false); }
    if (phaseIndex !== null && phaseIndex !== undefined && this.phases[phaseIndex]) { this.goToPhase(phaseIndex); }
  };

  Player.prototype.setFocus = function (focus, fromUser) {
    if (focus === 'overview') { focus = null; }
    this.focus = focus;
    var self = this;
    this.tabs.forEach(function (tab) {
      var f = tab.getAttribute('data-focus');
      var on = (f === 'overview' && !focus) || f === focus;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      var panel = self.root.querySelector('#' + tab.getAttribute('aria-controls'));
      if (panel) { panel.hidden = !on; }
    });
    this.stage.setAttribute('data-focus', focus || 'none');
    if (fromUser) { this.announce(focus ? 'Highlighting: ' + (PART_LABELS[focus] || focus) : 'Showing the whole stroke'); }
    this.draw();
  };

  Player.prototype.currentPhase = function () {
    var t = this.t;
    for (var i = 0; i < this.phases.length; i++) {
      var from = parseFloat(this.phases[i].getAttribute('data-from'));
      var to = parseFloat(this.phases[i].getAttribute('data-to'));
      if (from <= to ? (t >= from && t < to) : (t >= from || t < to)) { return i; }
    }
    return 0;
  };

  Player.prototype.draw = function () {
    var L2 = this.layers, self = this;
    var sc = scene(this.stroke, this.t, { view: this.view, focus: this.focus, time: this.time, uid: this.uid });
    if (this.drawnView !== this.view) {
      syncChildren(L2.defs, [sc.defs]);
      syncChildren(L2.background, sc.background);
      this.drawnView = this.view;
    }
    // Body parts: one group each, kept on the page and re-ordered back to front
    sc.groups.forEach(function (g) {
      var dom = self.partGroups[g.key];
      if (!dom) {
        dom = document.createElementNS(SVG_NS, 'g');
        dom.setAttribute('class', 'part part-' + g.part);
        dom.setAttribute('data-part', g.part);
        var title = document.createElementNS(SVG_NS, 'title');
        title.textContent = PART_LABELS[g.part] + ' (click to learn more)';
        dom.appendChild(title);
        dom.appendChild(document.createElementNS(SVG_NS, 'g'));
        self.partGroups[g.key] = dom;
        L2.figure.appendChild(dom);
      }
      syncChildren(dom.lastElementChild, g.shapes);
    });
    var order = sc.groups.map(function (g) { return g.key; }).join(',');
    if (order !== this.order) {
      sc.groups.forEach(function (g) { L2.figure.appendChild(self.partGroups[g.key]); });
      this.order = order;
    }
    syncChildren(L2.prop, sc.prop);
    syncChildren(L2.water, sc.water);
    syncChildren(L2.guides, sc.guides);
    syncChildren(L2.marks, sc.marks);

    var p = this.currentPhase();
    if (p !== this.shownPhase) {
      this.shownPhase = p;
      this.phases.forEach(function (b, i) { b.classList.toggle('is-current', i === p); b.setAttribute('aria-current', i === p ? 'step' : 'false'); });
      this.captions.forEach(function (c, i) { c.hidden = i !== p; });
    }
    if (this.scrub && document.activeElement !== this.scrub) { this.scrub.value = String(Math.round(this.t * 1000)); }
  };

  // Draw every still picture marked with data-swimmer="stroke" (and data-t)
  function drawStills(scope) {
    Array.prototype.forEach.call((scope || document).querySelectorAll('svg[data-swimmer]'), function (node, i) {
      var id = node.getAttribute('data-swimmer');
      if (!STROKES[id]) { return; }
      node.innerHTML = frame(id, parseFloat(node.getAttribute('data-t') || '0'), {
        view: node.getAttribute('data-view') || 'side', uid: 'still' + i, mini: node.hasAttribute('data-mini'), time: 0.6
      });
    });
  }

  var api = { STROKES: STROKES, solve: solve, scene: scene, frame: frame, svg: svg, Player: Player, drawStills: drawStills, VIEW_BOX: CROP_X + ' 0 ' + CROP_W + ' ' + VIEW_H };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;                 // used by the tool that saves the still pictures
  } else {
    global.SwimSmart = global.SwimSmart || {};
    global.SwimSmart.swimmer = api;
  }
})(typeof window !== 'undefined' ? window : this);
