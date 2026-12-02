/* silent sounds of the in between.
   The drawing and the bed are ported from the ii sky (js/sky.js) and White Noise (js/noise.js):
   hard star squares, sdot glow plus a hard core, 1px hairlines, haze sheets, fog banks,
   dust, rain streaks, cloud, touch ripples, the moon, and the pink/brown/white bed.
   Night is the warm bed. 1bit is that same room under a mid-grey field. The moon is a J. */
(function () {
  'use strict';

  var cv = document.getElementById('sky'), cx = cv.getContext('2d', { alpha: false });
  var tuneEl = document.getElementById('tune'), markEl = document.getElementById('mark'), redEl = document.getElementById('reddot'), padEl = document.getElementById('modepad'), bitEl = document.getElementById('bitbtn'), bitDial = document.getElementById('bitdials');
  var W = 1, H = 1, DPR = 1, M = 1;
  var reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function ease(u) { u = clamp(u, 0, 1); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function lum(c) { return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function toward(cur, to, dt, tau) { return reduced ? to : cur + (to - cur) * (1 - Math.exp(-dt / tau)); }
  function mod7(v) { return ((v % 7) + 7) % 7; }
  function rndf(sd) { return function () { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }; }

  /* ii washes, js/sky.js WASH */
  var WASH = [
    [-90, '#04070b', '#070d18', '#121c2e'], [-12, '#05090f', '#0a1222', '#1a2540'],
    [-6, '#08101e', '#1a2440', '#4a3a58'], [-2, '#0d1628', '#2b3352', '#9a5a4c'],
    [1, '#142240', '#3a4466', '#d08848'], [6, '#18263f', '#3a4c68', '#a8825e'],
    [14, '#1b2b44', '#3f5672', '#71859a'], [90, '#1e3150', '#46607e', '#7d90a4']
  ].map(function (r) { return [r[0], hex(r[1]), hex(r[2]), hex(r[3])]; });
  function washAt(alt) {
    for (var i = 1; i < WASH.length; i++) if (alt <= WASH[i][0]) {
      var a = WASH[i - 1], b = WASH[i], t = (alt - a[0]) / (b[0] - a[0]);
      return [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
    }
    return [WASH[7][1], WASH[7][2], WASH[7][3]];
  }

  /* Gill's presets. First load, and every arrival, starts here. */
  var PRE = [
    { id: '01', name: 'misty forest', when: 'first light', sun: -4, rain: .08, cloud: .62, haze: .9, dust: .12, fog: .78, wind: .12, fg: .92, soft: .78, tall: .86, deep: .82, water: .12, bed: 1.05, warm: .58, level: .4, front: .58, fdens: .64, fsoft: .82, lamp: .64, temp: .76, lkey: .4, lx: .46, ly: .64, layer: 'mist' },
    { id: '02', name: 'rain on the window', when: 'morning grey', sun: 9, rain: .92, cloud: .98, haze: .45, dust: .04, fog: .3, wind: .18, fg: .8, soft: .42, tall: .7, deep: .28, water: .02, bed: 1.35, warm: .42, level: .46, front: .72, fdens: .78, fsoft: .86, lamp: .5, temp: .58, lkey: .34, lx: .42, ly: .52, layer: 'glass' },
    { id: '03', name: 'wind', when: 'late morning', sun: 24, rain: 0, cloud: .5, haze: .16, dust: .62, fog: .04, wind: .92, fg: .76, soft: .7, tall: .78, deep: .48, water: 0, bed: .65, warm: .22, level: .38, front: .3, fdens: .36, fsoft: .62, lamp: .58, temp: .5, lkey: .52, lx: .64, ly: .4, layer: 'wind' },
    { id: '04', name: 'shoreline', when: 'midday', sun: 46, rain: 0, cloud: .28, haze: .14, dust: .18, fog: .06, wind: .32, fg: .6, soft: .64, tall: .62, deep: .55, water: .9, bed: .85, warm: .28, level: .4, front: .24, fdens: .32, fsoft: .58, lamp: .72, temp: .66, lkey: .56, lx: .72, ly: .36, layer: 'lap' },
    { id: '05', name: 'water', when: 'surface to under', sun: 34, rain: 0, cloud: .34, haze: .2, dust: .08, fog: .1, wind: .16, fg: .2, soft: .5, tall: .18, deep: .4, water: 1, bed: 1, warm: .34, level: .42, front: .36, fdens: .42, fsoft: .72, lamp: .52, temp: .6, lkey: .4, lx: .5, ly: .56, layer: 'lap' },
    { id: '06', name: 'night sky', when: 'moon on the water', sun: -26, rain: .12, cloud: .32, haze: .18, dust: .4, fog: .1, wind: .1, fg: .22, soft: .55, tall: .12, deep: .5, water: 1, bed: 1.15, warm: .5, level: .34, front: .42, fdens: .5, fsoft: .78, lamp: .68, temp: .86, lkey: .36, lx: .4, ly: .7, layer: 'night' },
    { id: '07', name: 'white noise', when: 'the rooms fall away', sun: -16, rain: 0, cloud: .06, haze: .1, dust: .06, fog: .04, wind: 0, fg: 0, soft: .4, tall: 0, deep: .2, water: 0, bed: 1, warm: .35, level: .5, front: .16, fdens: .22, fsoft: .9, lamp: .42, temp: .72, lkey: .24, lx: .5, ly: .6, layer: 'bed' }
  ];
  /* Field recordings, later. Named slots only: nothing is fetched, so a missing file cannot 404.
     Pass a decoded buffer to ISO.loadField(id, audioBuffer) when a recording exists. */
  var FIELD = {
    '01': 'audio/01-misty-forest.wav', '02': 'audio/02-rain-on-glass.wav', '03': 'audio/03-wind.wav',
    '04': 'audio/04-shore.wav', '05': 'audio/05-water.wav', '06': 'audio/06-night-water.wav', '07': 'audio/07-white-noise.wav'
  };
  var fieldBuf = {};

  /* ii sound sky, js/player-data.js. Stars with a 1 in the fourth place are the quiet ones. */
  var SHAPE = {"s":[[0.058,0.493,0.35,0],[0.143,0.434,0.45,0],[0.195,0.295,0.63,0],[0.186,0.645,0.45,0],[0.282,0.392,0.53,0],[0.338,0.216,0.8,0],[0.347,0.763,0.55,0],[0.441,0.135,0.92,0],[0.442,0.812,0.62,0],[0.498,0.253,0.71,0],[0.567,0.183,0.86,0],[0.57,0.827,0.58,0],[0.659,0.355,0.57,0],[0.718,0.259,0.66,0],[0.719,0.711,0.47,0],[0.807,0.434,0.44,0],[0.886,0.419,0.5,0],[0.941,0.497,0.35,0],[0.26,0.93,0.2,1],[0.61,0.06,0.24,1],[0.9,0.88,0.26,1],[0.15,0.7,0.3,1]],"e":[[2,3],[5,6],[7,8],[10,11],[13,14],[0,1],[1,2],[2,4],[4,5],[5,7],[7,9],[9,10],[10,12],[12,13],[13,15],[15,16],[16,17]]};
  var LOST = [0.391,0.329,0.462,0.401,0.505,0.449,0.45,0.727,0.464,0.8,0.412,0.475,0.378,0.394,0.612,0.449,0.544,0.721,0.789,0.967,0.407,0.493,0.371,0.451,0.579,0.395,0.529,0.43,0.914,0.975,0.594,0.427,0.331,0.474,0.525,0.352,0.443,0.404,0.701,0.362,0.613,0.395,0.333,0.449,0.394,0.496,0.446,0.454];
  var ROOMSTAR = [];
  ROOMSTAR = [0, 2, 5, 7, 10, 13, 17];

  var look = 'night';
  var dayT = 0, dayX = 0, sinkT = 0, sinkX = 0;
  var lookX = 0, lookY = 0, lookXT = 0, lookYT = 0;
  var openK = 0, openT = 0, openUntil = 0;
  var orbAng = 0;
  var overview = false, tuneOn = false, owner = false;
  var atmo = 1, gLamp = null, gTemp = null;   // the dimmer and the warmth the visitor sets; they carry from room to room
  var toggles = { rain: true, cloud: true, haze: true, dust: true, fog: true, fg: true, front: true, lamp: true };
  var over = null;
  var tAcc = 0, last = 0;
  var ui = { dial: null, orb: null, box: null, stars: [], names: [] };
  var q = new URLSearchParams(location.search);
  if (q.get('owner') === '1') owner = true;
  if (q.get('room')) { var ri = Math.max(0, Math.min(6, (parseInt(q.get('room'), 10) || 1) - 1)); dayT = dayX = ri; }
  if (q.get('reduce') === '1') reduced = true;
  var navQ = (q.get('nav') || 'D').toUpperCase();
  var nav = 'ABCD'.indexOf(navQ) < 0 ? 'D' : navQ;
  var zoom = 1, zoomT = 1, listOn = false, quickOn = false, detentK = 0, wheelAcc = 0;
  var pts = {};
  var scene = { fg: 0, soft: 0, tall: 0, deep: 0 };
  (function () {
    var p = PRE[Math.round(mod7(dayT)) % 7];
    scene.fg = p.fg; scene.soft = p.soft; scene.tall = p.tall; scene.deep = p.deep;
  })();
  var veil = { front: 0, fdens: 0, fsoft: 0, lamp: 0, temp: 0, lkey: 0, lx: .5, ly: .5 };
  (function () {
    var p = PRE[Math.round(mod7(dayT)) % 7];
    veil.front = p.front; veil.fdens = p.fdens; veil.fsoft = p.fsoft;
    veil.lamp = p.lamp; veil.temp = p.temp; veil.lkey = p.lkey; veil.lx = p.lx; veil.ly = p.ly;
  })();
  var bitBt = .46, bitCt = .62, bitBx = .46, bitCx = .62, bitK = 0, overGrey = 0;
  try { var sb = JSON.parse(localStorage.getItem('iso-v3e-bit') || 'null'); if (sb) { bitBt = bitBx = Math.max(0, Math.min(1, +sb.b)); bitCt = bitCx = Math.max(0, Math.min(1, +sb.c)); } } catch (e) {}
  var bitTh = .48, bitGrain = .55, bitGrid = .7, bitFleck = .82;
  var inkBt = 1, inkCt = 0, inkBx = 1, inkCx = 0, redK = 0, redKind = '';

  function family() { return look === 'red' || look === 'rose' || look === 'full'; }
  function paintLook() {
    var root = document.documentElement;
    root.classList.toggle('red', look === 'red');
    root.classList.toggle('rose', look === 'rose');
    root.classList.toggle('full', look === 'full');
    root.classList.toggle('bit', look === '1bit');
    redEl.setAttribute('aria-pressed', family() ? 'true' : 'false');
    bitEl.setAttribute('aria-pressed', look === '1bit' ? 'true' : 'false');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', family() ? '#3a0806' : look === '1bit' ? '#8E8E8C' : '#03050b');
    markPad();
  }
  function setLook(id) {
    if (id !== 'night' && id !== 'red' && id !== 'rose' && id !== 'full' && id !== '1bit') return false;
    look = id;
    if (family()) redKind = look;
    paintLook();
    return true;
  }
  function redHi() {
    var kind = redKind || 'red';
    return kind === 'rose' ? [255, 176, 184] : kind === 'full' ? [255, 68, 87] : [210, 58, 42];
  }
  function mapped(rgb) {
    if (redK < .004) return rgb;
    var L = lum(rgb) / 255, lo = [58, 8, 6], hi = redHi();
    var mid = redKind === 'rose' ? [168, 96, 104] : redKind === 'full' ? [168, 32, 28] : [138, 20, 16];
    var m = L < .5 ? mix(lo, mid, L * 2) : mix(mid, hi, (L - .5) * 2);
    return mix(rgb, m, redK);
  }
  function col(rgb, a) {
    var c = mapped(rgb);
    if (overGrey > .02) {
      if (lum(c) > 170) c = mix(c, [52, 50, 48], overGrey);
      c = [Math.min(176, c[0]), Math.min(176, c[1]), Math.min(176, c[2])];
    }
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
  }
  function accent(night) {
    if (redK < .04) return night;
    return mix(night, redHi(), redK);
  }
  function redText() {
    var c = mix([138, 20, 16], [210, 58, 42], inkBx);
    c = mix(c, [232, 140, 148], inkCx * .45);
    return c.map(function (v) { return Math.min(232, Math.max(0, v)); });
  }

  function nearer() { var d = mod7(dayX); return Math.round(d) % 7; }
  function envNow() {
    var d = mod7(dayX), i = Math.floor(d) % 7, f = d - Math.floor(d), a = PRE[i], b = PRE[(i + 1) % 7];
    function L(k) { return a[k] + (b[k] - a[k]) * f; }
    var nr = nearer(), dist = Math.min(Math.abs(d - 4), 7 - Math.abs(d - 4));
    var o = {
      i: i, f: f, id: nr === i || f < .5 ? a.id : b.id, name: (f < .5 ? a : b).name, when: (f < .5 ? a : b).when,
      layer: (f < .5 ? a : b).layer, sun: L('sun'), rain: L('rain'), cloud: L('cloud'), haze: L('haze'),
      dust: L('dust'), fog: L('fog'), wind: L('wind'), fg: L('fg'), water: L('water'),
      soft: L('soft'), tall: L('tall'), deep: L('deep'),
      front: L('front'), fdens: L('fdens'), fsoft: L('fsoft'),
      lamp: L('lamp'), temp: L('temp'), lkey: L('lkey'), lx: L('lx'), ly: L('ly'),
      bed: L('bed'), warm: L('warm'), level: L('level'), sink: sinkX * Math.max(0, 1 - dist)
    };
    if (o.sink > .55) o.layer = 'under';
    ['rain', 'cloud', 'haze', 'dust', 'fog', 'fg'].forEach(function (k) {
      if (over && over.room === nr && over[k] != null) o[k] = over[k];
      else o[k] *= (toggles[k] === false ? 0 : 1) * atmo;
    });
    ['soft', 'tall', 'deep', 'fdens', 'fsoft', 'temp', 'lkey', 'lx', 'ly'].forEach(function (k) {
      if (over && over.room === nr && over[k] != null) o[k] = over[k];
    });
    if (toggles.front === false) o.front = 0;
    else if (over && over.room === nr && over.front != null) o.front = over.front;
    if (gLamp != null && !(over && over.room === nr && over.lamp != null)) o.lamp = gLamp;
    if (gTemp != null && !(over && over.room === nr && over.temp != null)) o.temp = gTemp;
    if (toggles.lamp === false) o.lamp = 0;
    else if (over && over.room === nr && over.lamp != null) o.lamp = over.lamp;
    if (owner && over && over.room === nr) {
      ['sun', 'wind', 'warm', 'level', 'bed'].forEach(function (k) { if (over[k] != null) o[k] = over[k]; });
    }
    o.room = nr;
    return o;
  }

  /* ---------- White Noise bed, ported from js/noise.js (Kellet pink, leaky brown, seamed loops) ---------- */
  var ac = null, master = null, lp = null, beds = [], layers = {}, layerNow = '', audioOn = false, recDest = null, recOrder = null, recBits = [];
  function seam(d, sr) {
    var n = Math.min(d.length >> 2, Math.round(sr * .08)), L = d.length - n, i;
    for (i = 0; i < n; i++) { var u = i / n, a = Math.sin(u * Math.PI / 2), b = Math.cos(u * Math.PI / 2); d[i] = d[i] * a + d[L + i] * b; }
    return L;
  }
  function toBuf(d) {
    var L = seam(d, ac.sampleRate), rms = 0, i, peak = 0;
    for (i = 0; i < L; i++) rms += d[i] * d[i];
    rms = Math.sqrt(rms / L) || 1;
    var k = .11 / rms;
    for (i = 0; i < L; i++) { d[i] *= k; if (Math.abs(d[i]) > peak) peak = Math.abs(d[i]); }
    var buf = ac.createBuffer(1, L, ac.sampleRate); buf.getChannelData(0).set(d.subarray(0, L)); return buf;
  }
  function make(kind, secs) {
    var sr = ac.sampleRate, n = Math.round(secs * sr), d = new Float32Array(n), i, w;
    if (kind === 0) for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    else if (kind === 1) {
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (i = 0; i < n; i++) {
        w = Math.random() * 2 - 1;
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
        b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362; b6 = w * .115926;
      }
    } else { var last = 0; for (i = 0; i < n; i++) { w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last; } }
    return toBuf(d);
  }
  function makeShaped(kind, secs) {
    var sr = ac.sampleRate, n = Math.round(secs * sr), d = new Float32Array(n), i, last = 0, env = 0;
    for (i = 0; i < n; i++) {
      var w = Math.random() * 2 - 1, t = i / sr;
      if (kind === 'glass') { if (Math.random() < .0022) env = .5 + Math.random(); env *= .965; d[i] = w * env; }
      else if (kind === 'wind') { last = (last + .02 * w) / 1.02; d[i] = last * (.3 + .7 * (.5 + .5 * Math.sin(t * .7))); }
      else if (kind === 'lap') d[i] = w * Math.pow(Math.max(0, Math.sin(t * 1.15)), 2);
      else if (kind === 'under') { last = (last + .02 * w) / 1.02; d[i] = last * .8 + Math.sin(t * 90 * 6.2832) * .12; }
      else { last = (last + .01 * w) / 1.01; d[i] = last * (.45 + .15 * Math.sin(t * .2)); }
    }
    return toBuf(d);
  }
  function loopOf(buf, pan) {
    var s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    s.buffer = buf; s.loop = true; s.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); } else g.connect(lp);
    if (p) p.connect(lp);
    s.start(0, Math.random() * buf.duration);
    return { src: s, g: g, ph: Math.random() * 6.28, sp: .035 + Math.random() * .04 };
  }
  function ensure() {
    if (ac) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0;
    lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.value = 9000;
    lp.connect(master); master.connect(ac.destination);
    recDest = ac.createMediaStreamDestination(); master.connect(recDest);
    var lens = [6.1, 9.7];
    for (var k = 0; k < 3; k++) {
      var g = ac.createGain(); g.gain.value = 0; g.connect(lp);
      var bufs = lens.map(function (s) { return make(k, s); });
      var ls = bufs.map(function (b, j) { var l = loopOf(b, j ? .35 : -.35); l.g.disconnect(); l.g.connect(g); return l; });
      beds.push({ g: g, loops: ls });
    }
    ['mist', 'glass', 'wind', 'lap', 'under', 'night'].forEach(function (name) {
      var g = ac.createGain(); g.gain.value = 0; g.connect(lp);
      var flt = ac.createBiquadFilter();
      flt.type = name === 'glass' ? 'bandpass' : 'lowpass';
      flt.frequency.value = name === 'glass' ? 1800 : name === 'under' ? 180 : name === 'wind' ? 500 : 900;
      flt.Q.value = name === 'glass' ? .7 : .4;
      g.disconnect(); flt.connect(lp); 
      var b = makeShaped(name === 'night' ? 'mist' : name, name === 'glass' ? 7.3 : 5.6);
      var s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); g.connect(flt); s.start(0, Math.random() * b.duration);
      layers[name] = g;
    });
    return true;
  }
  function chime(freq) {
    if (!ensure()) return;
    var o = ac.createOscillator(), g = ac.createGain(), now = ac.currentTime;
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.00001, now);
    g.gain.linearRampToValueAtTime(0.028, now + (reduced ? .02 : .09));
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.5);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + 1.65);
  }
  function followAudio(e) {
    if (!ac || !audioOn) return;
    var now = ac.currentTime, tc = reduced ? .2 : 1.25;
    var blend = clamp(e.bed, 0, 2);
    beds.forEach(function (b, i) {
      var w = Math.cos(clamp(Math.abs(blend - i), 0, 1) * Math.PI / 2);
      b.g.gain.setTargetAtTime(w, now, tc);
      b.loops.forEach(function (l) { l.g.gain.setTargetAtTime(.86 + .14 * Math.sin(now * l.sp + l.ph), now, .6); });
    });
    lp.frequency.setTargetAtTime(18000 * Math.pow(350 / 18000, clamp(e.warm, 0, 1)), now, tc);
    var want = e.layer === 'bed' ? '' : e.layer;
    Object.keys(layers).forEach(function (k) { layers[k].gain.setTargetAtTime(k === want ? .85 : 0, now, tc); });
    if (fieldBuf[e.id]) { /* a real recording, once one is handed in, replaces the layer */ }
    var lv = (e.level * e.level) * (e.id === '07' ? 1 : .9);
    master.gain.setTargetAtTime(lv, now, tc);
    layerNow = want;
  }
  function startBed() {
    if (!ensure()) return;
    var p = ac.resume(); if (p && p.catch) p.catch(function () {});
    if (audioOn) return;
    audioOn = true;
    master.gain.setValueAtTime(0, ac.currentTime);
    master.gain.linearRampToValueAtTime(.08, ac.currentTime + (reduced ? .2 : 1.2));
  }

  /* ---------- textures, ported from js/sky.js makeFog / makeHaze / glow ---------- */
  var fogTex = null, hazeTex = null, glows = {};
  function makeFog() {
    var c = document.createElement('canvas'); c.width = 768; c.height = 160;
    var g = c.getContext('2d'), r = rndf(91), i;
    for (i = 0; i < 90; i++) {
      var x = r() * 768, y = 40 + r() * 80, rx = 40 + r() * 120, a = .03 + r() * .07;
      [x - 768, x, x + 768].forEach(function (xx) {
        var gr = g.createRadialGradient(xx, y, 0, xx, y, rx);
        gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.save(); g.translate(xx, y); g.scale(1, .38); g.translate(-xx, -y);
        g.fillStyle = gr; g.beginPath(); g.arc(xx, y, rx, 0, 6.283); g.fill(); g.restore();
      });
    }
    return c;
  }
  function makeHaze() {
    var N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    var g = c.getContext('2d'), img = g.createImageData(N, N), r = rndf(7);
    var oct = [[8, .5], [16, .28], [32, .14], [64, .08]].map(function (o) {
      var grid = []; for (var i = 0; i < o[0] * o[0]; i++) grid.push(r()); return { n: o[0], a: o[1], g: grid };
    });
    function sm(t) { return t * t * (3 - 2 * t); }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var v = 0;
      oct.forEach(function (o) {
        var fx = x / N * o.n, fy = y / N * o.n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
        var aa = o.g[(y0 % o.n) * o.n + (x0 % o.n)], bb = o.g[(y0 % o.n) * o.n + ((x0 + 1) % o.n)];
        var cc = o.g[((y0 + 1) % o.n) * o.n + (x0 % o.n)], dd = o.g[((y0 + 1) % o.n) * o.n + ((x0 + 1) % o.n)];
        v += o.a * ((aa + (bb - aa) * tx) + ((cc + (dd - cc) * tx) - (aa + (bb - aa) * tx)) * ty);
      });
      var k = Math.max(0, Math.min(1, (v - .32) * 1.9)), i4 = (y * N + x) * 4;
      img.data[i4] = img.data[i4 + 1] = img.data[i4 + 2] = 255; img.data[i4 + 3] = Math.round(k * k * 255);
    }
    g.putImageData(img, 0, 0); return c;
  }
  var tintC = null, tintKey = '';
  function tint(tex, rgb) {
    var key = (rgb[0] | 0) + ',' + (rgb[1] | 0) + ',' + (rgb[2] | 0) + ':' + tex.width;
    if (!tintC) tintC = document.createElement('canvas');
    if (key === tintKey && tintC.width === tex.width) return tintC;
    tintKey = key; tintC.width = tex.width; tintC.height = tex.height;
    var g = tintC.getContext('2d'); g.clearRect(0, 0, tex.width, tex.height);
    g.drawImage(tex, 0, 0); g.globalCompositeOperation = 'source-in';
    g.fillStyle = 'rgb(' + (rgb[0] | 0) + ',' + (rgb[1] | 0) + ',' + (rgb[2] | 0) + ')';
    g.fillRect(0, 0, tex.width, tex.height); g.globalCompositeOperation = 'source-over';
    return tintC;
  }
  function glow(rgb) {
    var key = (rgb[0] | 0) + ',' + (rgb[1] | 0) + ',' + (rgb[2] | 0);
    if (glows[key]) return glows[key];
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(' + key + ',.95)'); gr.addColorStop(.16, 'rgba(' + key + ',.42)');
    gr.addColorStop(.42, 'rgba(' + key + ',.10)'); gr.addColorStop(1, 'rgba(' + key + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); glows[key] = c; return c;
  }
  function sdot(x, y, rad, a, gw, gs) {
    if (a < .012) return;
    cx.globalAlpha = a * .85; cx.drawImage(gw, x - gs / 2, y - gs / 2, gs, gs);
    cx.globalAlpha = 1; cx.fillStyle = col([244, 248, 255], a);
    cx.beginPath(); cx.arc(x, y, Math.max(.4, rad), 0, 6.283); cx.fill();
  }

  var FIELDSTARS = [], DUST = [], REEDS = [], TREES = [];
  (function () {
    var r = rndf(7), i;
    for (i = 0; i < 900; i++) FIELDSTARS.push({ u: r() * 2.6 - 1.3, v: r() * 2.2 - 1.15, z: .18 + Math.pow(r(), 1.6) * .7, b: r() < .06 ? .9 + r() * .5 : .25 + r() * .5, ph: r() * 6.28, w: r() < .16 });
    for (i = 0; i < 36; i++) DUST.push({ u: r() * 1.6 - .8, v: r() * 1.4 - .7, z: 1.7 + r() * 1.6, rad: 8 + r() * 22, a: .04 + r() * .06 });
    for (i = 0; i < 28; i++) REEDS.push({ x: r(), h: .08 + r() * .16, lean: r(), seed: r() });
    for (i = 0; i < 18; i++) TREES.push({ x: r(), h: .12 + r() * .22, w: .012 + r() * .02, d: r(), seed: r() });
  })();
  var DROPS = null, drops = [], nextDrop = 0;

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight; M = Math.min(W, H);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }

  function horizonY(e) {
    var base = H * (.40 + .22 * (1 - clamp(e.water, 0, 1)));
    return base * (1 - e.sink) - H * .12 * e.sink;
  }

  function drawWash(e) {
    var w = washAt(e.sun), ov = clamp(e.cloud * .75 + e.fog * .25, 0, 1);
    if (ov > .02) {
      w = w.map(function (c, i) {
        var L = lum(c), flat = [L * .95, L, L * 1.06];
        var o = mix(c, flat, ov * (i === 1 ? .35 : .6));
        var dark = 1 - smooth(-8, 6, e.sun) * (.08 * ov + .18 * e.rain);
        return [o[0] * dark, o[1] * dark, o[2] * dark];
      });
    }
    var g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, col(w[0], 1)); g.addColorStop(.55, col(w[1], 1)); g.addColorStop(1, col(mix(w[2], [4, 7, 11], .45), 1));
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    if (e.sink > .08) {
      cx.fillStyle = col(family() ? [58, 8, 6] : [3, 8, 16], clamp(e.sink, 0, 1) * .85);
      cx.fillRect(0, 0, W, H);
    }
    var u7 = mod7(dayX), dist7 = Math.min(Math.abs(u7 - 6), 7 - Math.abs(u7 - 6));
    var fall = smooth(.15, 1, Math.max(0, 1 - dist7));
    if (fall > .02) {
      cx.fillStyle = col(family() ? [58, 8, 6] : [5, 8, 14], fall * .62);
      cx.fillRect(0, 0, W, H);
    }
  }

  function drawStars(e) {
    var dayDim = 1 - smooth(-10, 6, e.sun) * .9;
    dayDim *= .25 + .75 * clamp(e.dust + .35, 0, 1);
    if (e.room === 6) dayDim *= .35;
    var hy = horizonY(e), n = Math.round(FIELDSTARS.length * (.45 + .55 * dayDim));
    var cool = [223, 232, 255], warm = [255, 236, 205];
    for (var i = 0; i < n; i++) {
      var f = FIELDSTARS[i];
      var par = (f.z - .2) * 18;
      var x = ((W * .5 + f.u * W - lookX * par) % (W + 8) + (W + 8)) % (W + 8) - 4;
      var y = H * .42 + f.v * H * .7 - lookY * par;
      if (y < -4 || y > hy) continue;
      var tw = reduced ? 1 : .75 + .25 * Math.sin(tAcc * (1.1 + f.ph) + f.ph * 9);
      var rad = Math.max(.45, f.b * f.z * 1.35) * (M / 390 * .75 + .25);
      var a = clamp(f.b * f.z * 1.15 * tw, 0, 1) * dayDim;
      if (a < .02) continue;
      cx.globalAlpha = a; cx.fillStyle = col(f.w ? warm : cool, 1);
      cx.fillRect(x - rad / 2, y - rad / 2, rad, rad);
    }
    cx.globalAlpha = 1;
  }

  function drawClouds(e) {
    var ca = e.cloud; if (ca < .02) return;
    if (!hazeTex) hazeTex = makeHaze();
    var S = 520 * Math.max(1, M / 390), hy = horizonY(e);
    var wind = e.wind, ox = ((tAcc * (8 + wind * 46) + lookX * 24) % S + S) % S;
    var rgb = mapped(mix(washAt(e.sun)[1], [150, 140, 150], .35));
    var sheet = tint(hazeTex, rgb);
    cx.save(); cx.globalCompositeOperation = 'screen'; cx.globalAlpha = Math.min(.5, ca * .34);
    var Si = Math.round(S);
    for (var x = Math.floor(-ox); x < W; x += Si) cx.drawImage(sheet, x, -S * .2 + lookY * 10, Si, Math.max(1, hy + S * .15));
    cx.restore(); cx.globalAlpha = 1;
  }

  function drawHaze(e) {
    var amt = Math.max(e.fog, e.haze * .65); if (amt < .02) return;
    if (!hazeTex) hazeTex = makeHaze();
    var rgb = mapped(mix([160, 150, 148], washAt(e.sun)[2], .35));
    [[.06, 5, 1], [.035, -3.5, 1.5]].forEach(function (L, j) {
      var S = 440 * L[2] * Math.max(1, M / 700);
      var ox = ((tAcc * L[1] + lookX * 30 * L[2]) % S + S) % S;
      var oy = ((tAcc * L[1] * .3 * (j ? -1 : 1) + lookY * 16) % S + S) % S;
      cx.save(); cx.globalCompositeOperation = 'screen'; cx.globalAlpha = Math.min(.8, amt * L[0] * 1.5);
      var t2 = tint(hazeTex, rgb);
      for (var x = -ox; x < W; x += S) for (var y = -oy; y < H; y += S) cx.drawImage(t2, Math.floor(x), Math.floor(y), Math.ceil(S) + 1, Math.ceil(S) + 1);
      cx.restore();
    });
    cx.globalAlpha = 1;
  }

  function drawRain(e) {
    var ra = e.rain; if (ra < .02) return;
    if (!DROPS) { DROPS = []; for (var i = 0; i < 220; i++) DROPS.push([Math.random(), Math.random(), .6 + Math.random() * .8]); }
    var hy = Math.max(horizonY(e), H * .2), wind = e.wind, lean = .1 + wind * .28, n = Math.round(DROPS.length * Math.min(1, ra));
    cx.lineWidth = 1; cx.strokeStyle = col([200, 214, 230], .2 * Math.min(1, ra));
    cx.beginPath();
    for (var i = 0; i < n; i++) {
      var d = DROPS[i];
      if (!reduced) d[1] += .012 * d[2];
      if (d[1] > 1) { d[1] -= 1; d[0] = Math.random(); }
      var X = d[0] * (W + 40) - 20 + d[1] * H * lean * .15, Y = d[1] * hy, L2 = 9 * d[2] * (M / 390 + .35);
      cx.moveTo(X, Y); cx.lineTo(X - L2 * lean, Y - L2);
    }
    cx.stroke();
  }

  function traceJ(ctx, r) {
    var sc = r / 23, ox = 13 * sc, oy = 2 * sc;
    var dist = Math.hypot(ox, oy), ang = Math.atan2(oy, ox), half = Math.acos(clamp(dist / (2 * r), -1, 1));
    ctx.beginPath();
    ctx.arc(ox, oy, r, ang - Math.PI + half, ang + Math.PI - half, false);
    ctx.arc(0, 0, r, ang + half, ang - half, true);
    ctx.closePath();
  }
  /* one J moon, in the night room only (room 06, moon on the water). It fades with distance from that room. */
  function moonRoomK() { var d = mod7(dayX), dist = Math.min(Math.abs(d - 5), 7 - Math.abs(d - 5)); return 1 - smooth(.3, 1, dist); }
  function drawMoon(e) {
    var d = mod7(dayX);
    var dusk = d > 4.25 && d < 5 ? smooth(4.25, 4.94, d) * .4 : 0;
    var night = d >= 5 && d < 6.2 ? 1 - smooth(5.55, 6.15, Math.min(d, 6.15)) : 0;
    var a = Math.max(dusk, night) * (1 - e.cloud * .45) * (1 - e.sink) * moonRoomK();
    if (a < .04) { ui.moon = null; return; }
    var r = 22 * (M / 800 + .6), x = W * .78 - lookX * 10, y = H * .12 + lookY * 6;
    cx.save(); cx.translate(x, y);
    /* a soft light around the crescent, falling off by degrees: warm near the lit limb, cool and nearly gone far out */
    var hr = r * 6, hg = cx.createRadialGradient(r * .35, r * .1, r * .3, r * .35, r * .1, hr);
    hg.addColorStop(0, col([243, 236, 223], .34 * a)); hg.addColorStop(.14, col([243, 236, 223], .2 * a)); hg.addColorStop(.38, col([205, 218, 236], .07 * a)); hg.addColorStop(.7, col([190, 206, 230], .02 * a)); hg.addColorStop(1, col([190, 206, 230], 0));
    cx.fillStyle = hg; cx.fillRect(-hr + r * .35, -hr + r * .1, hr * 2, hr * 2);
    cx.shadowBlur = 16; cx.shadowColor = col([243, 236, 223], .5 * a);
    cx.fillStyle = col([243, 236, 223], .95 * a);
    /* the ii crescent: shadow sits left of the disc, so the lit limb is the J, never a C */
    traceJ(cx, r); cx.fill(); cx.restore();
    ui.moon = [x, y, a];
  }

  var reflC = null;
  function drawReflection(e) {
    if (e.water < .25 || e.sink > .9) return;
    var hy = horizonY(e);
    var shore = shoreRise();
    var bot = shore ? Math.min(H - shore, hy + H * (.34 + .2 * e.water)) : H;
    if (bot - hy < 8) return;
    var gg = cx.createLinearGradient(0, hy, 0, bot);
    gg.addColorStop(0, col([4, 7, 11], .28)); gg.addColorStop(1, col([4, 7, 11], .62));
    cx.fillStyle = gg; cx.fillRect(0, hy, W, bot - hy);
    var d = bot - hy, sh = Math.min(hy - 2, d * 1.08 + 4), sy0 = hy - 2 - sh;
    if (sh < 4 || sy0 < 0) { ui.water = [hy, bot]; return; }
    if (!reflC) reflC = document.createElement('canvas');
    var rw = cv.width, rh = Math.max(1, Math.round(sh * DPR));
    if (reflC.width !== rw || reflC.height !== rh) { reflC.width = rw; reflC.height = rh; }
    var rg = reflC.getContext('2d');
    rg.setTransform(1, 0, 0, 1, 0, 0);
    rg.clearRect(0, 0, rw, rh);
    rg.drawImage(cv, 0, Math.round(sy0 * DPR), rw, rh, 0, 0, rw, rh);
    for (var y = 0; y < d; y += 2) {
      var src = sh - y * 1.08; if (src < 0) break;
      var k = y / d;
      var off = (Math.sin(y * .21 + tAcc * 1.7) * .8 + Math.sin(y * .053 - tAcc * .9) * 1.6) * (.4 + k * 2.6);
      cx.globalAlpha = .34 * (1 - k * .65);
      cx.drawImage(reflC, 0, Math.max(0, Math.round(src * DPR) - Math.round(2 * DPR)), rw, Math.max(1, Math.round(2 * DPR)), off, hy + y, W, 2);
    }
    cx.globalAlpha = 1;
    ui.water = [hy, bot];
  }
  /* the J moon's reflection: the same crescent, flipped, squashed, broken into ripples that sway and fade with distance down the water */
  var moonC = null, moonCr = 0;
  function drawMoonReflection(e) {
    if (/nomr=1/.test(location.search)) return;
    if (!ui.moon || e.water < .25 || e.sink > .9) return;
    var a = ui.moon[2], mx = ui.moon[0], my = ui.moon[1], hy = horizonY(e); if (my >= hy - 4) return;
    var bot = ui.water ? ui.water[1] : H, r = 22 * (M / 800 + .6), half = r * 3, S = Math.ceil(half * 2 * DPR);
    if (!moonC) moonC = document.createElement('canvas');
    if (moonCr !== r || moonC.width !== S) {
      moonC.width = S; moonC.height = S; moonCr = r; var g = moonC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.translate(S / 2, S / 2); g.scale(DPR, DPR);
      var hg = g.createRadialGradient(r * .35, r * .1, r * .3, r * .35, r * .1, half); hg.addColorStop(0, 'rgba(243,236,223,.5)'); hg.addColorStop(.35, 'rgba(205,218,236,.16)'); hg.addColorStop(1, 'rgba(190,206,230,0)');
      g.fillStyle = hg; g.fillRect(-half, -half, half * 2, half * 2); g.fillStyle = 'rgba(243,236,223,.95)'; traceJ(g, r); g.fill();
    }
    var sq = 1 / 1.08, ry = hy + (hy - my) * sq, top = ry - half * sq; if (top > bot) return;
    var dd = Math.max(1, bot - hy), pass = 2 * sq;
    for (var sy = 0; sy < half * 2; sy += 2) {
      var dy = top + sy * sq; if (dy < hy || dy > bot) continue;
      var k = (dy - hy) / dd, srow = Math.max(0, Math.round((half * 2 - sy - 2) * DPR));
      var off = (Math.sin(dy * .21 + tAcc * 1.7) * 1.4 + Math.sin(dy * .053 - tAcc * .9) * 2.6) * (.7 + k * 2.8);
      var shim = .72 + .28 * Math.sin(dy * .45 + tAcc * 2.3);
      cx.globalAlpha = clamp(a * .5 * (1 - k * .62) * shim * (1 - bitK), 0, 1);
      cx.drawImage(moonC, 0, srow, S, Math.max(1, Math.round(2 * DPR)), mx - half + off, dy, half * 2, pass + .6);
    }
    cx.globalAlpha = 1;
  }

  function drawRipples(e) {
    ui.water = ui.water || [horizonY(e), H * .86];
    var hy = ui.water[0], wb = ui.water[1], now = performance.now();
    if (e.water > .3 && e.rain > .25 && !reduced && now > nextDrop) {
      nextDrop = now + 2400;
      drops.push({ x: W * (.15 + Math.random() * .7), y: hy + 10 + Math.random() * Math.max(12, wb - hy - 20), t: now, s: .35 });
    }
    drops = drops.filter(function (d) { return now - d.t < 1600 && d.y > hy - 4; });
    drops.forEach(function (d) {
      var depth = clamp((d.y - hy) / Math.max(1, wb - hy), .05, 1), sq = .18 + depth * .2;
      [0, .14, .28].forEach(function (lag, i) {
        var u = clamp(((now - d.t) / 1500 - lag) / (1 - lag), 0, 1); if (u <= 0) return;
        var r = 9 * (1 + (1 - Math.pow(1 - u, 3)) * 15) * d.s * (.5 + depth * .7);
        cx.lineWidth = 1 + bitK * 2; cx.strokeStyle = col([232, 228, 220], (1 - u) * (.45 + bitK * .4) * (1 - i * .22) * (.5 + depth * .5) * (e.sink > .5 ? .3 : 1));
        cx.beginPath(); cx.ellipse(d.x, d.y, r, r * sq, 0, 0, 6.283); cx.stroke();
      });
    });
  }

  function drawDust(e) {
    var a0 = e.dust; if (a0 < .02) return;
    var gw = glow(mapped(redK > .04 ? redHi() : [232, 226, 216]));
    DUST.forEach(function (d) {
      var x = W * .5 + d.u * W - lookX * d.z * 22, y = H * .5 + d.v * H - lookY * d.z * 14;
      var rad = d.rad * (M / 390);
      cx.globalAlpha = d.a * a0; cx.drawImage(gw, x - rad, y - rad, rad * 2, rad * 2);
    });
    cx.globalAlpha = 1;
  }

  function roomW(i) {
    var d = mod7(dayX), dist = Math.min(Math.abs(d - i), 7 - Math.abs(d - i));
    return 1 - smooth(.18, .62, dist);
  }
  function shoreRise() {
    var w = roomW(3);
    if (w < .02 || scene.fg < .04) return 0;
    return Math.min(H * .22, 180) * (.4 + scene.tall * .75) * w;
  }
  function kept(seed) { return seed < .2 + scene.tall * .8; }
  var scC = null, scx = null;
  function clearScenery() {
    if (!scC) { scC = document.createElement('canvas'); scx = scC.getContext('2d'); }
    var w = Math.max(1, Math.round(W)), h = Math.max(1, Math.round(H));
    if (scC.width !== w || scC.height !== h) { scC.width = w; scC.height = h; }
    scx.setTransform(1, 0, 0, 1, 0, 0);
    scx.clearRect(0, 0, w, h);
    scx.shadowBlur = 0;
    return scx;
  }
  function blitScenery(blur) {
    cx.save();
    cx.filter = blur > .6 ? ('blur(' + blur.toFixed(1) + 'px)') : 'none';
    cx.drawImage(scC, 0, 0, W, H);
    cx.restore();
  }
  function mistPx(px) { return px * (.7 + M / 780); }
  function fir(g, x, base, h, half, rgb, alpha) {
    var grd = g.createLinearGradient(x, base - h, x, base);
    grd.addColorStop(0, col(rgb, 0));
    grd.addColorStop(.34, col(rgb, alpha * .5));
    grd.addColorStop(1, col(rgb, alpha));
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x, base - h);
    g.quadraticCurveTo(x + half * .5, base - h * .62, x + half * .62, base - h * .3);
    g.quadraticCurveTo(x + half * .15, base - h * .2, x - half * .62, base - h * .3);
    g.quadraticCurveTo(x - half * .5, base - h * .62, x, base - h);
    g.fill();
    g.beginPath();
    g.moveTo(x, base - h * .5);
    g.quadraticCurveTo(x + half * .9, base - h * .16, x + half * .82, base);
    g.quadraticCurveTo(x, base - h * .06, x - half * .82, base);
    g.quadraticCurveTo(x - half * .9, base - h * .16, x, base - h * .5);
    g.fill();
  }
  function drawTrees(g, e, far) {
    var a = scene.fg * roomW(0); if (a < .02) return;
    var hy = horizonY(e), sky = washAt(e.sun)[1], scale = .4 + scene.tall * .9;
    TREES.forEach(function (t) {
      if (!kept(t.seed)) return;
      var near = t.d >= .5;
      if (far === near) return;
      var fade = far ? (1 - scene.deep * (1 - t.d) * .85) : (1 - scene.deep * .12);
      var rgb = mix([6, 10, 16], sky, far ? scene.deep * (1 - t.d) * .8 : scene.deep * .12);
      var par = 8 + t.d * 22, x = t.x * W - lookX * par * .2;
      var base = hy + H * (.04 + t.d * .1);
      var h = t.h * H * scale * (.75 + t.d * .7);
      var half = Math.max(8, t.w * W * 7) * (.85 + scene.soft * .2);
      fir(g, x, base, h, half, rgb, a * (.45 + t.d * .5) * fade);
    });
  }
  function drawReeds(g, e, farPass) {
    var a = scene.fg * roomW(2); if (a < .02) return;
    var scale = .35 + scene.tall * .9;
    REEDS.forEach(function (rd) {
      if (!kept(rd.seed)) return;
      var far = 1 - rd.h / .24;
      if (farPass ? far < .45 : far >= .45) return;
      var x = rd.x * W - lookX * (10 + far * 14), y = H * (.72 + far * .08) + lookY * 6;
      var h = rd.h * H * scale;
      var lean = (rd.lean - .5) * 24 + Math.sin(tAcc * (.6 + rd.lean) + rd.x * 8) * (8 + e.wind * 26);
      var rgb = mix([10, 16, 18], washAt(e.sun)[2], scene.deep * far * .7);
      g.strokeStyle = col(rgb, a * (.35 + (1 - far) * .4) * (1 - scene.deep * far * .55));
      g.lineWidth = 1 + scene.soft * (1.2 + far * 2.4);
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y + h); g.quadraticCurveTo(x + lean * .4, y + h * .45, x + lean, y); g.stroke();
    });
    g.lineWidth = 1;
  }
  function drawMullions(g, e) {
    var a = scene.fg * roomW(1); if (a < .02) return;
    var n = 1 + Math.round(scene.tall * 2);
    var reach = .35 + scene.tall * .65;
    g.strokeStyle = col([12, 16, 24], a * (.22 + (1 - scene.soft) * .25));
    g.lineWidth = 1 + scene.soft * 7;
    g.lineCap = 'round';
    for (var i = 1; i <= n; i++) {
      var x = W * i / (n + 1) + lookX * 4;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H * reach); g.stroke();
    }
    g.lineWidth = 1;
  }
  function drawScenery(e) {
    var a = scene.fg;
    var w0 = roomW(0), w1 = roomW(1), w2 = roomW(2);
    if (a > .015 && (w0 > .02 || w2 > .02)) {
      var g = clearScenery();
      drawTrees(g, e, true);
      drawReeds(g, e, true);
      blitScenery(mistPx((1.5 + scene.soft * 16) * (.4 + scene.deep * 1.15)));
      g = clearScenery();
      drawTrees(g, e, false);
      drawReeds(g, e, false);
      blitScenery(mistPx(.4 + scene.soft * 7 * (1 - scene.deep * .2)));
    }
    if (a > .015 && w1 > .02) {
      var g2 = clearScenery();
      drawMullions(g2, e);
      blitScenery(mistPx(.3 + scene.soft * 5));
      if (e.rain > .15) {
        cx.strokeStyle = col([210, 220, 230], .16 * e.rain * a * w1);
        cx.lineWidth = 1;
        for (var i = 0; i < 40; i++) {
          var yy = ((tAcc * 18 + i * 47) % (H + 30)) - 10;
          var xx = (i * 97) % W;
          cx.beginPath(); cx.moveTo(xx, yy); cx.lineTo(xx - 1, yy - 7); cx.stroke();
        }
      }
    }
    if (w0 > .04 && scene.deep > .02 && a > .02) {
      var hy = horizonY(e), mist = washAt(e.sun)[1];
      var fog = cx.createLinearGradient(0, hy - H * (.02 + scene.deep * .22), 0, hy + H * (.08 + scene.deep * .2));
      fog.addColorStop(0, col(mist, 0));
      fog.addColorStop(.55, col(mist, .34 * scene.deep * a * w0));
      fog.addColorStop(1, col(mist, .08 * scene.deep * a));
      cx.fillStyle = fog; cx.fillRect(0, hy - H * .28, W, H * .55);
    }
    var rise = shoreRise();
    if (rise > 3) {
      var top = ui.water ? ui.water[1] : horizonY(e) + H * .16;
      var lift = mistPx(10 + scene.soft * 64 + scene.deep * 36);
      var sand = cx.createLinearGradient(0, top - lift, 0, H);
      var span = Math.max(1, H - (top - lift));
      sand.addColorStop(0, col([90, 84, 74], 0));
      sand.addColorStop(clamp(lift / span, 0, .45), col([74, 68, 58], .22 * a));
      sand.addColorStop(clamp((lift + span * .22) / span, 0, 1), col([62, 56, 48], .7 * a));
      sand.addColorStop(1, col([38, 34, 30], .88 * a));
      cx.fillStyle = sand; cx.fillRect(0, top - lift, W, H - (top - lift));
      if (scene.deep > .04) {
        var bank = cx.createLinearGradient(0, top - lift, 0, top + 30);
        var haze = washAt(e.sun)[2];
        bank.addColorStop(0, col(haze, 0));
        bank.addColorStop(1, col(haze, .22 * scene.deep * a));
        cx.fillStyle = bank; cx.fillRect(0, top - lift, W, lift + 30);
      }
      var n = Math.max(0, Math.round(scene.tall * 9));
      cx.save();
      cx.shadowBlur = 1 + scene.soft * 12;
      cx.shadowColor = col([28, 26, 24], .5 * a);
      cx.fillStyle = col([28, 26, 24], .4 * a);
      for (var p = 0; p < n; p++) {
        var px = ((p * 97 + 40) % 100) / 100 * W - lookX * (4 + p);
        var py = top + 16 + (p % 4) * (10 + scene.tall * 10);
        cx.beginPath(); cx.ellipse(px, py, 5 + (p % 3) * 3, 2.2, 0, 0, 6.283); cx.fill();
      }
      cx.restore();
    }
  }
  function drawForeground(e) {
    drawScenery(e);
    if (e.sink > .35) {
      var NC = 11, NR = 8, amp = 10 + e.sink * 16;
      cx.strokeStyle = col([180, 200, 210], .16 * e.sink);
      cx.lineWidth = .8;
      for (var j = 0; j < NR; j++) for (var i2 = 0; i2 < NC; i2++) {
        var ux = i2 / (NC - 1), uy = j / (NR - 1);
        var x1 = ux * W + Math.sin(ux * 7 + uy * 3 + tAcc) * amp;
        var y1 = uy * H + Math.cos(uy * 6 - tAcc * .8) * amp * .6;
        if (i2 + 1 < NC) {
          var x2 = (i2 + 1) / (NC - 1) * W + Math.sin((i2 + 1) / (NC - 1) * 7 + uy * 3 + tAcc) * amp;
          var y2 = uy * H + Math.cos(uy * 6 - tAcc * .8 + .2) * amp * .6;
          cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
        }
        if (j + 1 < NR) {
          var uy2 = (j + 1) / (NR - 1);
          var y3 = uy2 * H + Math.cos(uy2 * 6 - tAcc * .8) * amp * .6;
          cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x1, y3); cx.stroke();
        }
      }
    }
  }

  function drawBed() {
    var lamp = veil.lamp; if (lamp < .012) return;
    var warm = mix([148, 168, 198], [232, 176, 112], veil.temp);
    warm = warm.map(function (v) { return Math.min(232, v); });
    var amb = lamp * (1 - veil.lkey * .72);
    cx.fillStyle = col(warm, amb * .2);
    cx.fillRect(0, 0, W, H);
    var x = veil.lx * W, y = veil.ly * H, rad = Math.max(W, H) * (.5 + (1 - veil.lkey) * .22);
    var g = cx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, col(warm, lamp * (.16 + veil.lkey * .26)));
    g.addColorStop(.5, col(warm, lamp * .07));
    g.addColorStop(1, col(warm, 0));
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  }
  function drawFront(e) {
    var a = veil.front; if (a < .012) return;
    var n = 2 + Math.round(veil.fdens * 5), soft = .3 + veil.fsoft * .85, hy = horizonY(e);
    var mist = mix(washAt(e.sun)[1], [214, 176, 132], veil.temp * .4);
    var i, x, y, rad, g;
    for (i = 0; i < n; i++) {
      x = ((.12 + i * .17) % .9) * W + Math.sin(tAcc * .12 + i) * 10;
      y = hy + ((i % 3) - 1) * H * .06 * (0.4 + veil.fdens);
      rad = (70 + soft * 200) * (M / 900 + .65);
      g = cx.createRadialGradient(x, y, rad * .08, x, y, rad);
      g.addColorStop(0, col(mist, a * .14 * soft));
      g.addColorStop(1, col(mist, 0));
      cx.fillStyle = g; cx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g = cx.createLinearGradient(0, hy - H * (.04 + soft * .18), 0, hy + H * (.1 + veil.fdens * .16));
    g.addColorStop(0, col(mist, 0));
    g.addColorStop(.55, col(mist, a * .26));
    g.addColorStop(1, col(mist, a * .04));
    cx.fillStyle = g; cx.fillRect(0, hy - H * .28, W, H * .52);
  }
  function drawVignette() {
    var lamp = veil.lamp; if (lamp < .02) return;
    var g = cx.createRadialGradient(W * .5, H * .46, Math.min(W, H) * .18, W * .5, H * .5, Math.max(W, H) * .72);
    g.addColorStop(0, col([0, 0, 0], 0));
    g.addColorStop(1, col([10, 8, 12], .26 * lamp));
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
  function bitPaper() { return [142, 142, 140]; }
  function cam() {
    var z = zoom;
    cx.setTransform(DPR * z, 0, 0, DPR * z, W * (1 - z) / 2 * DPR, H * (1 - z) / 2 * DPR);
  }
  function hash2(x, y) {
    var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var bitSmall = null, bitSX = null, gridTile = null, bitMean = -1, gridX = 0, gridY = 0, gridT = 0;
  var FLECKS = (function () {
    var r = rndf(21), a = [], i;
    for (i = 0; i < 56; i++) a.push({ u: r(), v: r(), s: r() < .72 ? 2 : 3, rose: r() < .45 ? [179, 60, 52] : (r() < .5 ? [176, 92, 98] : [214, 156, 158]), ph: r() * 6.28, sp: .12 + r() * .38 });
    return a;
  })();
  var JMOONS = [
    { u: .8, v: .15, s: 1, ph: .2, sp: .05 },
    { u: .16, v: .24, s: .48, ph: 1.3, sp: .07 },
    { u: .58, v: .18, s: .3, ph: 2.1, sp: .06 },
    { u: .9, v: .46, s: .22, ph: 3.2, sp: .09 },
    { u: .34, v: .62, s: .36, ph: 4.1, sp: .04 },
    { u: .62, v: .74, s: .2, ph: 5, sp: .08 },
    { u: .08, v: .78, s: .16, ph: .6, sp: .1 }
  ];
  var SMARKS = (function () {
    var r = rndf(33), a = [], i;
    for (i = 0; i < 26; i++) a.push({ u: r(), v: r(), s: 3 + r() * 6, ph: r() * 6.28, rot: r() * 3.14 });
    return a;
  })();
  function ensureGrid() {
    if (gridTile) return gridTile;
    gridTile = document.createElement('canvas');
    var s = 96, g = gridTile.getContext('2d'), step = 12, x, y;
    gridTile.width = gridTile.height = s;
    g.clearRect(0, 0, s, s);
    g.fillStyle = 'rgba(42,41,38,.9)';
    g.font = '11px ui-monospace, monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (y = 6; y < s; y += step) for (x = 6; x < s; x += step) g.fillText('·', x, y);
    return gridTile;
  }
  function ditherScene(k) {
    var cell = 4, sw = Math.max(2, Math.ceil(cv.width / cell)), sh = Math.max(2, Math.ceil(cv.height / cell));
    if (!bitSmall) { bitSmall = document.createElement('canvas'); bitSX = bitSmall.getContext('2d', { willReadFrequently: true }); }
    if (bitSmall.width !== sw || bitSmall.height !== sh) { bitSmall.width = sw; bitSmall.height = sh; }
    bitSX.setTransform(1, 0, 0, 1, 0, 0);
    bitSX.imageSmoothingEnabled = false;
    bitSX.drawImage(cv, 0, 0, sw, sh);
    var img = bitSX.getImageData(0, 0, sw, sh), d = img.data, n = sw * sh, p, i, x, y, lum, v, ink;
    /* level the dither to the room itself, so mist, rain and water print as ink */
    var contrast = 1.6 + bitCx * 4.4, bright = .5 + bitBx * .3, thr = .22 + bitTh * .5, gAmt = bitGrain;
    var mean = bitMean < 0 ? .2 : bitMean, sum = 0, rowThr = thr, clearRows = 170 * DPR / cell, inkA = 210;
    for (p = 0, i = 0; p < n; p++, i += 4) {
      x = p % sw; y = (p / sw) | 0;
      /* a slow swell in the threshold: the ink edge breathes, row by row */
      if (x === 0) { rowThr = thr + (reduced ? 0 : Math.sin(tAcc * .45 + y * .035) * .022); inkA = 210 * smooth(clearRows * .45, clearRows, y) * (1 - .8 * smooth(sh - clearRows * .7, sh - clearRows * .2, y)); }
      lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      sum += lum;
      v = (lum - mean) * contrast + bright;
      v += (BAYER4[(x & 3) + ((y & 3) << 2)] / 16 - .5) * (.18 + gAmt * .45);
      v += (hash2(x, y) - .5) * gAmt * .35;
      ink = v < rowThr;
      if (ink) { d[i] = 42; d[i + 1] = 40; d[i + 2] = 38; d[i + 3] = inkA; }
      else d[i + 3] = 0;
    }
    bitMean = bitMean < 0 ? sum / n : bitMean + (sum / n - bitMean) * .05;
    bitSX.putImageData(img, 0, 0);
    cx.save();
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalAlpha = k * .9;
    cx.fillStyle = rgba(bitPaper(), 1);
    cx.fillRect(0, 0, cv.width, cv.height);
    cx.imageSmoothingEnabled = false;
    cx.globalAlpha = Math.min(1, k * .92);
    cx.drawImage(bitSmall, 0, 0, cv.width, cv.height);
    cx.restore();
    cx.imageSmoothingEnabled = true;
    cx.globalAlpha = 1;
  }
  function drawBitLayer(k, e) {
    ui.jmoon = null;
    if (k < .012) return;
    ditherScene(k);
    var tile = ensureGrid(), ts = 96;
    var drift = reduced ? 0 : tAcc;
    /* the dot field moves with the room's wind, and nearly rests where there is none */
    var gdt = clamp(drift - gridT, 0, .05), wind = e ? e.wind : .2; gridT = drift;
    gridX += gdt * (1.2 + wind * 14); gridY += gdt * (.6 + wind * 3);
    var ox = ((gridX + lookX * 16) % ts + ts) % ts;
    var oy = ((gridY + lookY * 10) % ts + ts) % ts;
    var x, y;
    cx.save();
    cx.globalAlpha = bitGrid * .62 * k;
    cx.imageSmoothingEnabled = false;
    for (y = -ts; y < H + ts; y += ts) for (x = -ts; x < W + ts; x += ts) cx.drawImage(tile, x - ox, y - oy);
    cx.restore();
    cx.imageSmoothingEnabled = true;
    var mk = moonRoomK();
    JMOONS.forEach(function (jm, i) {
      if (i > 0 || mk < .02) return;
      var mx = (jm.u + Math.sin(drift * jm.sp + jm.ph) * .02) * W - lookX * (6 + i);
      var my = (jm.v + Math.cos(drift * jm.sp + jm.ph) * .015) * H - lookY * 5;
      var r = (10 + jm.s * 16) * (M / 800 + .55);
      var a = (.55 + .2 * Math.sin(drift * .35 + jm.ph)) * k * mk;
      cx.save(); cx.translate(mx, my);
      cx.fillStyle = rgba([42, 40, 38], .22 * a);
      traceJ(cx, r * 1.04); cx.fill();
      cx.fillStyle = rgba([236, 232, 226], a);
      traceJ(cx, r); cx.fill();
      cx.restore();
      if (i === 0) ui.jmoon = [mx, my, r];
    });
    cx.lineWidth = 1;
    SMARKS.forEach(function (s) {
      var sx = s.u * W - lookX * 12, sy = s.v * H - lookY * 8;
      var a = (.28 + .22 * Math.sin(drift * .4 + s.ph)) * k;
      var rot = s.rot + (reduced ? 0 : drift * .05);
      cx.save(); cx.translate(sx, sy); cx.rotate(rot);
      cx.strokeStyle = rgba([42, 40, 38], a);
      cx.beginPath();
      cx.moveTo(-s.s, 0); cx.lineTo(s.s, 0);
      cx.moveTo(0, -s.s); cx.lineTo(0, s.s);
      cx.moveTo(-s.s * .65, -s.s * .65); cx.lineTo(s.s * .65, s.s * .65);
      cx.moveTo(-s.s * .65, s.s * .65); cx.lineTo(s.s * .65, -s.s * .65);
      cx.stroke();
      cx.restore();
    });
    bitDial.style.setProperty('--px', (-lookX * 7) + 'px');
    bitDial.style.setProperty('--py', (-lookY * 5) + 'px');
  }
  function paintDials() {
    var nodes = bitDial.querySelectorAll('.rdial');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i], v = el.getAttribute('data-bit') === 'contrast' ? bitCx : bitBx;
      var needle = el.querySelector('.needle');
      if (needle) needle.style.transform = 'rotate(' + ((v * 240 - 120).toFixed(2)) + 'deg)';
      el.setAttribute('aria-valuenow', v.toFixed(2));
    }
  }
  function dialFromPoint(el, clientX, clientY) {
    var face = el.querySelector('svg') || el, r = face.getBoundingClientRect();
    var deg = Math.atan2(clientY - (r.top + r.height / 2), clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    var rel = ((deg + 90 + 540) % 360) - 180;
    return clamp((rel + 120) / 240, 0, 1);
  }

  var CONST_ON = (function () {   // the one switch, config.js; ?constellation=0 or 1 overrides it for a look
    var m = /[?&]constellation=([01])(?:&|$)/.exec(location.search);
    if (m) return m[1] === '1';
    return !(window.ISO_CONFIG && window.ISO_CONFIG.constellation === false);
  })();
  function constBox() {
    var base = nav === 'C' ? 156 : 118;
    var s = base + openK * Math.min(340, M * .8 - base);
    var x0 = nav === 'C' ? 78 : 92, y0 = H - s - 22;
    var x = x0 + (W * .5 - s * .5 - x0) * openK - lookX * 10 + (reduced ? 0 : Math.cos(tAcc * .23) * 2);
    var y = y0 + (H * .46 - s * .5 - y0) * openK - lookY * 8 + (reduced ? 0 : Math.sin(tAcc * .35) * 3);
    return { x: x, y: y, s: s };
  }
  function drawConstellation() {
    if (!CONST_ON) { ui.box = null; ui.stars = []; return; }
    var b = constBox(); ui.box = b; ui.stars = [];
    var gw = glow(accent([214, 226, 236]));
    var pts = SHAPE.s.map(function (p, i) {
      var x = b.x + p[0] * b.s, y = b.y + p[1] * b.s;
      ui.stars.push({ x: x, y: y, i: i, quiet: p[3] === 1 });
      return [x, y, p];
    });
    cx.lineWidth = 1; cx.strokeStyle = col([214, 226, 236], .28 + openK * .25);
    SHAPE.e.forEach(function (ed) {
      var a = pts[ed[0]], c = pts[ed[1]];
      cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(c[0], c[1]); cx.stroke();
      var dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy) || 1;
      for (var k = 1; k < 7; k++) {
        var u = k / 7, pk = LOST[(ed[0] * 5 + k) % LOST.length];
        var x = a[0] + dx * u + (-dy / len) * (pk - .5) * (4 + openK * 6);
        var y = a[1] + dy * u + (dx / len) * (pk - .5) * (4 + openK * 6);
        cx.fillStyle = col([232, 228, 220], .45 + pk * .4);
        cx.fillRect(x - .7, y - .7, 1.4, 1.4);
      }
    });
    pts.forEach(function (p, i) {
      var br = p[2][2], a = (.55 + br * .4) * (p[2][3] ? .45 : 1);
      if (bitK < .4) sdot(p[0], p[1], .6 + br * 1.3, a, gw, 8 + br * 14);
      cx.fillStyle = col([244, 248, 255], a);
      cx.fillRect(p[0] - .8, p[1] - .8, 1.6, 1.6);
      var ri = ROOMSTAR.indexOf(i);
      if (ri >= 0 && openK > .45) {
        cx.font = '400 10px "Julius Sans One", Poppins, sans-serif';
        var flip = p[0] + 12 + cx.measureText(PRE[ri].name).width > W - 8;
        cx.textAlign = flip ? 'right' : 'left'; cx.textBaseline = 'middle';
        cx.fillStyle = col([232, 228, 220], .45 + openK * .5);
        cx.fillText(PRE[ri].name, p[0] + (flip ? -8 : 8), p[1]);
      }
    });
  }

  function dialAng(d) { return -Math.PI / 2 + (mod7(d) / 7) * Math.PI * 2; }
  function dialGeom() {
    var big = nav === 'B';
    var cx0 = W * .5 + lookX * 6, cy0 = H * (W < H ? (big ? .6 : .74) : .78) - lookY * 4;
    var rad = Math.min(M * (big ? .2 : .13), big ? 108 : 78);
    return { x: cx0, y: cy0, rad: rad, span: rad * 2 };
  }
  function drawDial(e) {
    if (nav === 'C' || nav === 'D') { ui.dial = null; return; }
    var g = dialGeom(); ui.dial = g;
    var d = mod7(dayX);
    var dialA = (nav === 'A' ? .55 : 1) * (1 - clamp(openK * 1.2, 0, 1));
    if (dialA < .02) { ui.dial = null; return; }
    cx.globalAlpha = dialA;
    cx.strokeStyle = col([232, 228, 220], .16);
    cx.lineWidth = 1; cx.beginPath(); cx.arc(g.x, g.y, g.rad, 0, 6.283); cx.stroke();
    if (nav === 'B' && detentK > .02) {
      cx.strokeStyle = col([232, 228, 220], detentK * .55);
      cx.beginPath(); cx.arc(g.x, g.y, g.rad + 8, 0, 6.283); cx.stroke();
    }
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    for (var i = 0; i < 7; i++) {
      var a = dialAng(i), x = g.x + Math.cos(a) * g.rad, y = g.y + Math.sin(a) * g.rad;
      var dd = Math.min(Math.abs(d - i), 7 - Math.abs(d - i));
      var near = 1 - Math.min(1, dd);
      cx.fillStyle = col([232, 228, 220], .28 + near * .6);
      cx.beginPath(); cx.arc(x, y, 2 + near * 1.4, 0, 6.283); cx.fill();
      if (nav === 'B') {
        var lx = g.x + Math.cos(a) * (g.rad + 18), ly = g.y + Math.sin(a) * (g.rad + 18);
        cx.font = '400 10px "Julius Sans One", Poppins, sans-serif';
        cx.fillStyle = col([232, 228, 220], near > .55 ? .9 : .38);
        cx.fillText(near > .55 ? PRE[i].name : PRE[i].id, lx, ly);
      }
    }
    var ha = dialAng(d), hx = g.x + Math.cos(ha) * g.rad, hy = g.y + Math.sin(ha) * g.rad;
    var gw = glow(accent([255, 236, 214]));
    if (bitK < .4) sdot(hx, hy, 3.2, .9, gw, 28);
    ui.dial.handle = [hx, hy];
    if (nav === 'A') {
      cx.font = '400 11px "Julius Sans One", Poppins, sans-serif';
      cx.fillStyle = col([232, 228, 220], .7);
      cx.fillText(PRE[Math.round(d) % 7].name, g.x, g.y);
    }
    if (e.room === 4 && e.sink > .02) {
      cx.fillStyle = col([232, 228, 220], .4);
      cx.fillRect(g.x - 1, g.y + g.rad + 6, 2, 6 + e.sink * 18);
    }
    cx.globalAlpha = 1;
  }

  function drawOrb() {
    var x = W * (.82 - bitK * .24) + Math.sin(tAcc * .2) * (reduced ? 0 : 10) - lookX * 16;
    var y = H * .3 + Math.cos(tAcc * .17) * (reduced ? 0 : 8) - lookY * 10;
    var R = Math.min(54, M * .07);
    ui.orb = { x: x, y: y, r: R + 16 };
    var gw = glow(accent([255, 214, 186]));
    cx.save(); cx.translate(x, y); cx.rotate(orbAng);
    if (bitK < .4) sdot(0, 0, 4, .85, gw, R * 2.1);
    cx.strokeStyle = col([232, 228, 220], .2); cx.lineWidth = 1;
    for (var i = 0; i < LOST.length; i++) {
      var a = i / LOST.length * 6.2832, rr = R * (.72 + LOST[i] * .36);
      var px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      cx.fillStyle = col([244, 248, 255], .35 + LOST[i] * .55);
      cx.fillRect(px - .7, py - .7, 1.4, 1.4);
    }
    cx.restore();
  }

  function drawOverview() {
    cx.fillStyle = col(family() ? [58, 8, 6] : [3, 5, 11], .5);
    cx.fillRect(0, 0, W, H);
    ui.names = [];
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillStyle = col([232, 228, 220], .45);
    cx.font = '400 11px "Julius Sans One", Poppins, sans-serif';
    cx.fillText('silent sounds of the in between', W / 2, H * .16);
    var d = mod7(dayX);
    for (var i = 0; i < 7; i++) {
      var x = W / 2, y = H * .5 + (i - 3) * Math.min(46, H * .07);
      var on = Math.round(d) % 7 === i;
      cx.fillStyle = col([232, 228, 220], on ? .95 : .4);
      cx.font = (on ? '400 15px ' : '400 12px ') + '"Julius Sans One", Poppins, sans-serif';
      cx.fillText(PRE[i].id + '  ' + PRE[i].name, x, y);
      ui.names.push({ i: i, x: x, y: y });
    }
  }

  function frame(dt) {
    var tau = reduced ? .05 : 1.25;
    dayX = toward(dayX, dayT, dt, tau);
    sinkX = toward(sinkX, nearer() === 4 ? sinkT : 0, dt, tau);
    lookX = toward(lookX, lookXT, dt, reduced ? .05 : .45);
    lookY = toward(lookY, lookYT, dt, reduced ? .05 : .45);
    if (!hubHold && performance.now() > openUntil) openT = 0;
    var openGoal = nav === 'C' ? Math.max(openT, .28) : openT;
    openK = toward(openK, openGoal, dt, reduced ? .05 : .45);
    zoom = toward(zoom, zoomT, dt, reduced ? .08 : .38);
    detentK = toward(detentK, 0, dt, .2);
    if (Math.abs(dayX - dayT) < .04) {
      if (dayT >= 7) { dayT -= 7; dayX -= 7; }
      if (dayT <= -1) { dayT += 7; dayX += 7; }
    }
    if (!reduced) tAcc += dt;
    var e = envNow();
    var st = reduced ? .05 : 1.15;
    scene.fg = toward(scene.fg, e.fg, dt, st);
    scene.soft = toward(scene.soft, e.soft, dt, st);
    scene.tall = toward(scene.tall, e.tall, dt, st);
    scene.deep = toward(scene.deep, e.deep, dt, st);
    veil.front = toward(veil.front, e.front, dt, st);
    veil.fdens = toward(veil.fdens, e.fdens, dt, st);
    veil.fsoft = toward(veil.fsoft, e.fsoft, dt, st);
    veil.lamp = toward(veil.lamp, e.lamp, dt, st);
    veil.temp = toward(veil.temp, e.temp, dt, st);
    veil.lkey = toward(veil.lkey, e.lkey, dt, st);
    veil.lx = toward(veil.lx, e.lx, dt, st);
    veil.ly = toward(veil.ly, e.ly, dt, st);
    bitBx = toward(bitBx, bitBt, dt, st);
    bitCx = toward(bitCx, bitCt, dt, st);
    inkBx = toward(inkBx, inkBt, dt, st);
    inkCx = toward(inkCx, inkCt, dt, st);
    redK = toward(redK, family() ? 1 : 0, dt, st);
    bitK = toward(bitK, look === '1bit' ? 1 : 0, dt, st);
    if (zoom < .999) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = look === '1bit' ? '#8E8E8C' : family() ? '#3a0806' : '#03050b'; cx.fillRect(0, 0, cv.width, cv.height); }
    cam();
    ui.moon = null; ui.water = null;
    drawWash(e); drawBed(); drawStars(e); drawClouds(e); drawRain(e); drawMoon(e); drawHaze(e);
    drawReflection(e); drawMoonReflection(e); drawRipples(e); drawDust(e); drawForeground(e); drawFront(e); drawVignette();
    if (bitK > .015) drawBitLayer(bitK, e);
    else ui.jmoon = null;
    overGrey = bitK;
    drawConstellation(); drawOrb(); drawDial(e);
    if (overview) drawOverview();
    overGrey = 0;
    paintDials();
    bitDial.classList.toggle('on', bitK > .08);
    bitDial.setAttribute('aria-hidden', bitK > .08 ? 'false' : 'true');
    if (family() || redK > .04) {
      var rt = redText();
      document.documentElement.style.setProperty('--ink', 'rgb(' + (rt[0] | 0) + ',' + (rt[1] | 0) + ',' + (rt[2] | 0) + ')');
    } else document.documentElement.style.removeProperty('--ink');
    if (over && over.room !== e.room && Math.abs(dayX - dayT) < .08 && !(document.activeElement && document.activeElement.tagName === 'INPUT')) over = null;
    followAudio(e);
    var top = look === '1bit' ? bitPaper() : family() ? [58, 8, 6] : washAt(e.sun)[0];
    var glass = 'rgba(' + (top[0] | 0) + ',' + (top[1] | 0) + ',' + (top[2] | 0) + ',';
    if (padOn) {
      var face = mix(top, family() ? [210, 58, 42] : [232, 228, 220], .1);
      padEl.style.background = 'rgb(' + (face[0] | 0) + ',' + (face[1] | 0) + ',' + (face[2] | 0) + ')';
    }
    glass += '.38)';
    tuneEl.style.background = glass;
    if (tuneOn) buildTune(e);
    updateChrome(e);
  }
  function loop(ts) {
    var dt = Math.min(.05, last ? (ts - last) / 1000 : .016); last = ts;
    frame(dt); requestAnimationFrame(loop);
  }

  /* ---------- tune ---------- */
  var tuneBuilt = '';
  function slider(k, label, min, max, step, val, aria) {
    return '<div class="row"><span>' + label + '</span><input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" aria-label="' + (aria || label) + '"></div>';
  }
  function buildTune(e) {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    var sig = (window.ISOLibUI ? ISOLibUI.sig() : '') + (owner ? 'o' : 'v') + nearer() + look + ':' + (toggles.rain ? 1 : 0) + (toggles.haze ? 1 : 0) + (toggles.cloud ? 1 : 0) + (toggles.dust ? 1 : 0) + (toggles.fog ? 1 : 0) + (toggles.fg ? 1 : 0) + (toggles.front ? 1 : 0) + (toggles.lamp ? 1 : 0);
    if (sig === tuneBuilt) return;
    tuneBuilt = sig;
    var nr = nearer(), p = PRE[nr];
    var names = { fg: 'scenery', cloud: 'clouds', front: 'front' };
    var tog = ['rain', 'cloud', 'haze', 'dust', 'fog', 'fg', 'front'].map(function (k) {
      return '<button type="button" data-k="' + k + '"' + (toggles[k] !== false ? ' class="on"' : '') + '>' + (names[k] || k) + '</button>';
    }).join('');
    var html = '<h2>tune</h2><div class="who"><button type="button" data-who="visit"' + (owner ? '' : ' class="on"') + '>visit</button><button type="button" data-who="owner"' + (owner ? ' class="on"' : '') + '>owner</button></div>';
    html += slider('atmo', 'atmosphere', 0, 1, .01, atmo);
    var o = over && over.room === nr ? over : {};
    html += slider('lamp', 'brightness', 0, 1, .01, toggles.lamp === false ? 0 : (o.lamp != null ? o.lamp : p.lamp), 'brightness');
    html += slider('temp', 'warmth', 0, 1, .01, o.temp != null ? o.temp : p.temp, 'warmth');
    html += '<div class="togs">' + tog + '</div>';
    html += '<details open><summary>1bit</summary>' + slider('bitc', 'contrast', 0, 1, .01, bitCt, 'contrast') + slider('bitb', 'brightness', 0, 1, .01, bitBt, 'brightness') + slider('bitth', 'threshold', 0, 1, .01, bitTh, 'threshold') + slider('bitgr', 'grain', 0, 1, .01, bitGrain, 'grain') + slider('bitgd', 'grid opacity', 0, 1, .01, bitGrid, 'grid opacity') + slider('bitfl', 'fleck amount', 0, 1, .01, bitFleck, 'fleck amount') + '</details>';
    if (owner) {
      html += '<details open><summary>atmosphere front</summary>' + slider('front', 'opacity', 0, 1, .01, toggles.front === false ? 0 : (o.front != null ? o.front : p.front), 'opacity') + slider('fdens', 'density', 0, 1, .01, o.fdens != null ? o.fdens : p.fdens, 'density') + slider('fsoft', 'softness', 0, 1, .01, o.fsoft != null ? o.fsoft : p.fsoft, 'softness') + '</details>';
      html += '<details open><summary>lighting</summary><div class="togs"><button type="button" data-k="lamp"' + (toggles.lamp !== false ? ' class="on"' : '') + '>lighting</button></div>' + slider('lamp', 'intensity', 0, 1, .01, toggles.lamp === false ? 0 : (o.lamp != null ? o.lamp : p.lamp), 'intensity') + slider('temp', 'warmth', 0, 1, .01, o.temp != null ? o.temp : p.temp, 'colour') + slider('lx', 'place', 0, 1, .01, o.lx != null ? o.lx : p.lx, 'place') + slider('ly', 'height', 0, 1, .01, o.ly != null ? o.ly : p.ly, 'height') + slider('lkey', 'balance', 0, 1, .01, o.lkey != null ? o.lkey : p.lkey, 'ambient key') + '</details>';
      html += '<details open><summary>scenery</summary>' + slider('soft', 'soft', 0, 1, .01, o.soft != null ? o.soft : p.soft, 'softness') + slider('fg', 'opacity', 0, 1, .01, o.fg != null ? o.fg : p.fg, 'opacity') + slider('tall', 'height', 0, 1, .01, o.tall != null ? o.tall : p.tall, 'height') + slider('deep', 'depth', 0, 1, .01, o.deep != null ? o.deep : p.deep, 'depth haze') + '</details>';
      html += '<details open><summary>light</summary>' + slider('sun', 'sun', -30, 60, .5, o.sun != null ? o.sun : p.sun) + slider('level', 'level', 0, 1, .01, o.level != null ? o.level : p.level) + '</details>';
      html += '<details open><summary>weather</summary>' + slider('rain', 'rain', 0, 1, .01, o.rain != null ? o.rain : p.rain) + slider('cloud', 'clouds', 0, 1, .01, o.cloud != null ? o.cloud : p.cloud) + slider('wind', 'wind', 0, 1, .01, o.wind != null ? o.wind : p.wind) + '</details>';
      html += '<details open><summary>atmosphere</summary>' + slider('haze', 'haze', 0, 1, .01, o.haze != null ? o.haze : p.haze) + slider('dust', 'dust', 0, 1, .01, o.dust != null ? o.dust : p.dust) + slider('fog', 'fog', 0, 1, .01, o.fog != null ? o.fog : p.fog) + '</details>';
      html += '<details><summary>safelight text</summary>' + slider('inkc', 'colour', 0, 1, .01, inkCt, 'text colour') + slider('inkb', 'brightness', 0, 1, .01, inkBt, 'text brightness') + '</details>';
      html += '<details><summary>sound</summary>' + slider('bed', 'blend', 0, 2, .01, o.bed != null ? o.bed : p.bed) + slider('warm', 'warmth', 0, 1, .01, o.warm != null ? o.warm : p.warm) + '</details>';
      html += '<details><summary>water</summary>' + slider('sink', 'under', 0, 1, .01, sinkT) + '</details>';
    }
    if (window.ISOLibUI) html += ISOLibUI.tuneHTML();
    if (tuneEl.innerHTML !== html) tuneEl.innerHTML = html;
  }
  function showTune(on) {
    tuneOn = on; tuneEl.hidden = !on; tuneBuilt = '';
    if (on) buildTune(envNow());
  }
  tuneEl.addEventListener('input', function (e) {
    var t = e.target, k = t.getAttribute('data-k'); if (!k) return;
    var v = +t.value;
    if (k === 'atmo') { atmo = v; return; }
    if (k === 'sink') { sinkT = v; return; }
    if (k === 'bitc') { bitCt = v; return; }
    if (k === 'bitb') { bitBt = v; return; }
    if (k === 'bitth') { bitTh = v; return; }
    if (k === 'bitgr') { bitGrain = v; return; }
    if (k === 'bitgd') { bitGrid = v; return; }
    if (k === 'bitfl') { bitFleck = v; return; }
    if (k === 'inkc') { inkCt = v; return; }
    if (k === 'inkb') { inkBt = v; return; }
    if (k === 'lamp' || k === 'front') toggles[k] = v > .02 ? true : toggles[k];
    if (!over || over.room !== nearer()) over = { room: nearer() };
    over[k] = v;
  });
  tuneEl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.who) { owner = b.dataset.who === 'owner'; tuneBuilt = ''; buildTune(envNow()); return; }
    var k = b.dataset.k; if (!k) return;
    toggles[k] = b.classList.contains('on') ? false : true;
    b.classList.toggle('on', toggles[k] !== false);
    tuneBuilt = '';
  });

  /* ---------- input ---------- */
  function uiHit(e) {
    return e.target.closest && e.target.closest('#tune,#mark,#reddot,#modepad,#bitbtn,#bitdials,#archive,#navpill,#back,#roomlist,#roomnow,#arrows,#dots,#quick,#slideCap');
  }
  function toWorld(x, y) {
    var z = zoom || 1;
    return { x: (x - W / 2) / z + W / 2, y: (y - H / 2) / z + H / 2 };
  }
  function countPts() { var n = 0, k; for (k in pts) if (Object.prototype.hasOwnProperty.call(pts, k)) n++; return n; }
  function pinchSpan() {
    var a = null, b = null, k;
    for (k in pts) {
      if (!Object.prototype.hasOwnProperty.call(pts, k)) continue;
      if (!a) a = pts[k]; else { b = pts[k]; break; }
    }
    if (!a || !b) return 1;
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }
  var hubHold = false;
  function openHub() { if (!CONST_ON) return; openT = 1; hubHold = true; overview = false; }
  function closeHub() { openT = 0; openUntil = 0; hubHold = false; }
  function goRoom(i) {
    i = ((i % 7) + 7) % 7;
    var here = mod7(dayT), base = dayT - here, target = base + i, diff = target - dayT;
    if (diff > 3.5) target -= 7;
    if (diff < -3.5) target += 7;
    dayT = target;
  }
  function detent() { detentK = 1; try { if (navigator.vibrate) navigator.vibrate(10); } catch (err) {} }
  function closeList() { listOn = false; var el = document.getElementById('roomlist'); if (el) { el.classList.remove('on'); el.hidden = true; } }
  function openList() { listOn = true; var el = document.getElementById('roomlist'); if (el) { el.hidden = false; el.classList.add('on'); } }
  function closeQuick() { quickOn = false; var el = document.getElementById('quick'); if (el) { el.classList.remove('on'); el.hidden = true; } }
  function openQuick() { quickOn = true; var el = document.getElementById('quick'); if (el) { el.hidden = false; el.classList.add('on'); } }
  function back() {
    if (window.ISOPlayer && ISOPlayer.on()) { ISOPlayer.close(); return; }
    if (quickOn) { closeQuick(); return; }
    if (listOn) { closeList(); return; }
    if (padOn) { closePad(); return; }
    if (tuneOn) { showTune(false); return; }
    if (zoomT > 1.08) { zoomT = 1; return; }
    if (openT > .4 || openK > .55) { closeHub(); return; }
    if (overview) { overview = false; return; }
    openHub();
  }
  function hitStar(x, y) {
    var best = null, bd = 22 + openK * 12;
    ui.stars.forEach(function (s) { if (s.quiet) return; var d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } });
    return best;
  }
  var drag = null, holdT = 0, pressT = 0;
  function clearPress() { if (pressT) { clearTimeout(pressT); pressT = 0; } }
  function down(e) {
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    startBed();
    if (countPts() >= 2 && !uiHit(e)) {
      clearPress();
      drag = { kind: 'pinch', span: pinchSpan(), z: zoomT };
      return;
    }
    if (padOn && !(e.target.closest && (e.target.closest('#modepad') || e.target.closest('#reddot')))) { closePad(); return; }
    if (quickOn && !(e.target.closest && e.target.closest('#quick'))) { closeQuick(); return; }
    if (uiHit(e)) return;
    var w = toWorld(e.clientX, e.clientY), x = w.x, y = w.y, sx = e.clientX, sy = e.clientY;
    if (overview) {
      var name = null, nd = 46;
      ui.names.forEach(function (n) { var dn = Math.hypot((n.x - x) * .35, n.y - y); if (dn < nd) { nd = dn; name = n; } });
      if (name) goRoom(name.i);
      overview = false;
      return;
    }
    var st = hitStar(x, y);
    if (st || (ui.box && x > ui.box.x && x < ui.box.x + ui.box.s && y > ui.box.y && y < ui.box.y + ui.box.s)) {
      drag = { kind: 'const', sx: sx, sy: sy, star: st }; openT = 1; openUntil = performance.now() + 2200; return;
    }
    if (ui.orb && Math.hypot(ui.orb.x - x, ui.orb.y - y) < ui.orb.r) { drag = { kind: 'orb', sx: sx, sy: sy, a: orbAng }; return; }
    if (ui.dial && nav === 'A') {
      var gA = ui.dial, picked = null, bd = 30, i;
      for (i = 0; i < 7; i++) {
        var ang = dialAng(i), tx = gA.x + Math.cos(ang) * gA.rad, ty = gA.y + Math.sin(ang) * gA.rad;
        var dist = Math.hypot(tx - x, ty - y);
        if (dist < bd) { bd = dist; picked = i; }
      }
      if (picked != null) { dayT = picked; return; }
      if (Math.hypot(gA.x - x, gA.y - y) < gA.rad + 26) return;
    } else if (ui.dial && nav === 'B' && Math.hypot(ui.dial.x - x, ui.dial.y - y) < ui.dial.rad + 42) {
      drag = { kind: 'dial', sx: sx, sy: sy, day: dayT, sink: sinkT, detent: Math.round(mod7(dayT)) };
      tuneEl.classList.add('away'); return;
    }
    if (hubHold) { closeHub(); return; }
    var hy = ui.water ? ui.water[0] : H * .62;
    if (y > hy && y < H * .94 && Math.abs(x - W * .5) < W * .42) drops.push({ x: x, y: y, t: performance.now(), s: 1 });
    drag = { kind: 'look', sx: sx, sy: sy, lx: lookXT, ly: lookYT, day: dayT, sink: sinkT, room: nearer(), t: performance.now() };
    clearPress();
    pressT = setTimeout(function () {
      pressT = 0;
      if (drag && drag.kind === 'look' && Math.hypot(drag.sx - sx, drag.sy - sy) < 14) { drag = null; openQuick(); }
    }, 560);
  }
  function move(e) {
    if (pts[e.pointerId]) pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!drag) return;
    if (drag.kind === 'pinch') {
      var span = pinchSpan();
      zoomT = clamp(drag.z * (span / drag.span), .72, 1.85);
      if (zoomT < .8) { zoomT = 1; drag.z = 1; drag.span = span; openHub(); }
      return;
    }
    if (drag.kind === 'look' && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 12) clearPress();
    if (drag.kind === 'dial') {
      dayT = drag.day + (e.clientX - drag.sx) / 78;
      var rd = Math.round(mod7(dayT));
      if (rd !== drag.detent) { drag.detent = rd; detent(); }
      if (nearer() === 4 || Math.abs(mod7(drag.day) - 4) < .6) sinkT = clamp(drag.sink + (e.clientY - drag.sy) / 200, 0, 1);
    } else if (drag.kind === 'orb') orbAng = drag.a + (e.clientX - drag.sx) * .01;
    else if (drag.kind === 'look') {
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (drag.room === 4 && Math.abs(dy) > Math.abs(dx) + 8) sinkT = clamp(drag.sink + dy / 220, 0, 1);
      else if (nav === 'D' && (drag.slide || Math.abs(dx) > Math.abs(dy) + 8)) { drag.slide = true; dayT = Math.round(drag.day) - clamp(dx / (W * .55), -1, 1); }
      else { lookXT = clamp(drag.lx + dx / 280, -1.2, 1.2); lookYT = clamp(drag.ly + dy / 280, -.8, .8); }
    } else if (drag.kind === 'const') { openT = 1; openUntil = performance.now() + 1800; }
  }
  function up(e) {
    delete pts[e.pointerId];
    clearPress();
    if (!drag) return;
    var d = drag; drag = null; tuneEl.classList.remove('away');
    if (countPts() >= 1) return;
    if (d.kind === 'edge' && e.clientX - d.sx > 56 && Math.abs(e.clientY - d.sy) < 80) back();
    else if (d.kind === 'dial') { var snapped = Math.round(dayT); if (Math.round(mod7(d.day)) !== Math.round(mod7(snapped))) detent(); dayT = snapped; }
    else if (d.kind === 'const') {
      var w = toWorld(e.clientX, e.clientY);
      var st = d.star || hitStar(w.x, w.y);
      if (st && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 18) {
        chime(392 + SHAPE.s[st.i][2] * 520);
        var ri = ROOMSTAR.indexOf(st.i);
        if (ri >= 0) { goRoom(ri); closeHub(); }
      } else openUntil = performance.now() + (reduced ? 400 : 1700);
    } else if (d.kind === 'orb' && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) chime(466);
    else if (d.kind === 'look') {
      var dx2 = e.clientX - d.sx, dy2 = e.clientY - d.sy, dt = performance.now() - d.t;
      if (nav === 'D' && Math.abs(dx2) > 46 && Math.abs(dx2) > Math.abs(dy2) * 1.25 && dt < 740) {
        dayT = Math.round(d.day) + (dx2 < 0 ? 1 : -1);
        lookXT = d.lx; lookYT = d.ly;
      } else if (d.slide) dayT = Math.round(dayT);
    }
  }
  window.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', function (e) { if (e && e.pointerId != null) delete pts[e.pointerId]; drag = null; clearPress(); tuneEl.classList.remove('away'); });
  window.addEventListener('keydown', function (e) {
    if (window.ISOPlayer && ISOPlayer.on()) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.isContentEditable)) { if (e.key === 'Escape') { e.target.blur(); back(); } return; }
    if (e.key === 'Escape') back();
    else if (e.key === 'ArrowRight') dayT = Math.round(dayT) + 1;
    else if (e.key === 'ArrowLeft') dayT = Math.round(dayT) - 1;
  });
  window.addEventListener('wheel', function (e) {
    if (window.ISOPlayer && ISOPlayer.on()) return;
    if (e.target && e.target.closest && e.target.closest('#tune,#archive,#roomlist,#quick')) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      zoomT = clamp(zoomT * (e.deltaY > 0 ? .96 : 1.04), .72, 1.85);
      if (zoomT < .8) { zoomT = 1; openHub(); }
      return;
    }
    wheelAcc += e.deltaY;
    var step = nav === 'B' ? 42 : 64;
    if (Math.abs(wheelAcc) > step) {
      dayT = Math.round(dayT) + (wheelAcc > 0 ? 1 : -1);
      wheelAcc = 0;
      if (nav === 'B') detent();
    }
  }, { passive: false });
  markEl.addEventListener('pointerdown', function (e) {
    e.stopPropagation(); startBed();
    holdT = setTimeout(function () { holdT = 0; showTune(true); overview = false; }, 550);
  });
  markEl.addEventListener('pointerup', function (e) {
    e.stopPropagation();
    if (holdT) { clearTimeout(holdT); holdT = 0; if (tuneOn) showTune(false); else overview = !overview; }
  });
  markEl.addEventListener('pointerleave', function () { if (holdT) { clearTimeout(holdT); holdT = 0; } });
  /* The red dot, as on the live sky: a tap switches red mode, a hold of about 500 ms opens the pad. */
  var padOn = false, redHold = null, RING = 100.53;
  function buzz(ms) { try { if (window.ISOFeel) ISOFeel.tick('pad'); } catch (e) {} try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function markPad() {
    var buttons = padEl.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle('on', buttons[i].getAttribute('data-look') === look);
  }
  function openPad() {
    padOn = true; padEl.setAttribute('aria-hidden', 'false');
    markPad();
    requestAnimationFrame(function () { padEl.classList.add('on'); });
  }
  function closePad() {
    padOn = false; padEl.classList.remove('on'); padEl.setAttribute('aria-hidden', 'true');
  }
  function ringAt(p) {
    var c = redEl.querySelector('.holdring circle'); if (!c) return;
    var u = clamp(p, 0, 1);
    c.style.strokeDashoffset = String(RING * (1 - u));
    redEl.classList.toggle('holding', u > .02 && u < 1);
  }
  function holdTick() {
    if (!redHold || redHold.fired) return;
    var u = (performance.now() - redHold.t0) / 500;
    var e = u < 1 ? u * u * (3 - 2 * u) : 1;
    ringAt(e);
    if (u >= 1) { redHold.fired = true; ringAt(0); openPad(); buzz(12); return; }
    redHold.raf = requestAnimationFrame(holdTick);
  }
  redEl.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation(); startBed();
    try { redEl.setPointerCapture(e.pointerId); } catch (x) {}
    if (redHold && redHold.raf) cancelAnimationFrame(redHold.raf);
    redHold = { t0: performance.now(), x: e.clientX, y: e.clientY, fired: false };
    ringAt(0.001);
    redHold.raf = requestAnimationFrame(holdTick);
  });
  redEl.addEventListener('pointermove', function (e) {
    if (!redHold || redHold.fired) return;
    if (Math.hypot(e.clientX - redHold.x, e.clientY - redHold.y) > 14) {
      if (redHold.raf) cancelAnimationFrame(redHold.raf);
      redHold = { cancelled: true }; ringAt(0);
    }
  });
  redEl.addEventListener('pointerup', function (e) {
    e.stopPropagation();
    var h = redHold; redHold = null;
    if (h && h.raf) cancelAnimationFrame(h.raf);
    ringAt(0);
    if (!h || h.cancelled || h.fired) return;
    if (padOn) { closePad(); buzz(6); return; }
    setLook(family() ? 'night' : 'red');
    buzz(6);
  });
  redEl.addEventListener('pointercancel', function () {
    if (redHold && redHold.raf) cancelAnimationFrame(redHold.raf);
    redHold = null; ringAt(0);
  });
  padEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  padEl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (setLook(b.getAttribute('data-look'))) { buzz(6); closePad(); }
  });
  bitEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  bitEl.addEventListener('click', function () { setLook(look === '1bit' ? 'night' : '1bit'); startBed(); buzz(6); });
  (function mountDials() {
    var ticks = '', i, a, rad, x1, y1, x2, y2;
    for (i = 0; i < 24; i++) {
      a = (-210 + i * (240 / 23)) * Math.PI / 180;
      x1 = 40 + Math.cos(a) * 28; y1 = 40 + Math.sin(a) * 28;
      x2 = 40 + Math.cos(a) * 33; y2 = 40 + Math.sin(a) * 33;
      ticks += '<line x1="' + x1.toFixed(2) + '" y1="' + y1.toFixed(2) + '" x2="' + x2.toFixed(2) + '" y2="' + y2.toFixed(2) + '"/>';
    }
    bitDial.querySelectorAll('.rdial').forEach(function (el) {
      var word = el.getAttribute('data-bit') === 'contrast' ? 'contrast' : 'bright';
      el.innerHTML = '<svg viewBox="0 0 80 80" aria-hidden="true"><g class="ticks">' + ticks + '</g><g class="needle"><line x1="40" y1="44" x2="40" y2="16"/></g><circle cx="40" cy="40" r="2" fill="#2a2926"/></svg><b>' + word + '</b>';
    });
  })();
  var dialDrag = null;
  function setDial(el, x, y) {
    var v = dialFromPoint(el, x, y), k = el.getAttribute('data-bit');
    if (k === 'contrast') bitCt = v;
    else bitBt = v;
    if (window.ISOFeel) ISOFeel.tick('val', v);
    try { localStorage.setItem('iso-v3e-bit', JSON.stringify({ b: bitBt, c: bitCt })); } catch (e) {}
  }
  bitDial.addEventListener('pointerdown', function (e) {
    var el = e.target.closest('.rdial'); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    dialDrag = el; setDial(el, e.clientX, e.clientY);
  });
  bitDial.addEventListener('pointermove', function (e) { if (dialDrag) setDial(dialDrag, e.clientX, e.clientY); });
  bitDial.addEventListener('pointerup', function () { dialDrag = null; });
  bitDial.addEventListener('pointercancel', function () { dialDrag = null; });

  try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', function (ev) { if (q.get('reduce') !== '1') reduced = ev.matches; }); } catch (e) {}
  window.addEventListener('resize', resize);
  var capEdit = false, chromeRoom = -1;
  var ARCH = ['forest', 'rain', 'wind', 'land', 'water', 'night', 'noise'];
  function copyFor(i) {
    var base = (window.ISO_COPY && ISO_COPY.rooms && ISO_COPY.rooms[i]) || { title: '', hint: '' };
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem('iso-v3-copy') || '{}')[PRE[i].id] || {}; } catch (err) {}
    return { title: saved.title || base.title || '', hint: saved.hint || base.hint || '', name: PRE[i].name };
  }
  function updateChrome(e) {
    var n = e.room;
    var now = document.getElementById('roomnow');
    if (now && now.textContent !== PRE[n].name) now.textContent = PRE[n].name;
    var dots = document.querySelectorAll('#dots button');
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === n);
    var lbs = document.querySelectorAll('#roomlist button');
    for (var j = 0; j < lbs.length; j++) lbs[j].classList.toggle('on', +lbs[j].getAttribute('data-room') === n);
    if (!capEdit) {
      var c = copyFor(n), t = document.getElementById('slideTitle'), h = document.getElementById('slideHint'), nm = document.getElementById('slideName');
      if (t && t.textContent !== c.title) t.textContent = c.title;
      if (h && h.textContent !== c.hint) h.textContent = c.hint;
      if (nm && nm.textContent !== c.name) nm.textContent = c.name;
    }
    chromeRoom = n;
    document.getElementById('back').classList.toggle('rest', !(padOn || tuneOn || listOn || quickOn || overview || hubHold || zoomT > 1.08 || (window.ISOPlayer && ISOPlayer.on())));
  }
  function saveCopy() {
    var i = nearer(), all = {};
    try { all = JSON.parse(localStorage.getItem('iso-v3-copy') || '{}'); } catch (err) {}
    all[PRE[i].id] = {
      title: document.getElementById('slideTitle').textContent.replace(/\s+/g, ' ').trim(),
      hint: document.getElementById('slideHint').textContent.replace(/\s+/g, ' ').trim()
    };
    try { localStorage.setItem('iso-v3-copy', JSON.stringify(all)); } catch (err) {}
  }
  function lockCap() {
    capEdit = false;
    var cap = document.getElementById('slideCap');
    cap.classList.remove('unlocked');
    document.getElementById('slideTitle').removeAttribute('contenteditable');
    document.getElementById('slideHint').removeAttribute('contenteditable');
  }
  (function wireCap() {
    var cap = document.getElementById('slideCap'), hold = 0, x0 = 0, y0 = 0;
    cap.addEventListener('pointerdown', function (e) {
      if (capEdit || !owner) return;
      e.stopPropagation();
      x0 = e.clientX; y0 = e.clientY;
      var t0 = performance.now();
      function tick() {
        if (!hold) return;
        if (performance.now() - t0 > 640) {
          capEdit = true; hold = 0;
          cap.classList.add('unlocked');
          var title = document.getElementById('slideTitle');
          title.setAttribute('contenteditable', 'true');
          document.getElementById('slideHint').setAttribute('contenteditable', 'true');
          title.focus();
          return;
        }
        hold = requestAnimationFrame(tick);
      }
      hold = requestAnimationFrame(tick);
    });
    cap.addEventListener('pointermove', function (e) { if (hold && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) { cancelAnimationFrame(hold); hold = 0; } });
    cap.addEventListener('pointerup', function () { if (hold) { cancelAnimationFrame(hold); hold = 0; } });
    cap.addEventListener('pointercancel', function () { if (hold) { cancelAnimationFrame(hold); hold = 0; } });
    ['slideTitle', 'slideHint'].forEach(function (id) {
      document.getElementById(id).addEventListener('blur', function () {
        saveCopy();
        setTimeout(function () { if (!cap.contains(document.activeElement)) lockCap(); }, 40);
      });
    });
  })();
  function setNav(id, quiet) {
    if ('ABCD'.indexOf(id) < 0) return;
    nav = id;
    var root = document.documentElement;
    root.classList.remove('nav-a', 'nav-b', 'nav-c', 'nav-d');
    root.classList.add('nav-' + id.toLowerCase());
    var buttons = document.querySelectorAll('#navpill button');
    for (var i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute('data-nav') === id;
      buttons[i].classList.toggle('on', on);
      buttons[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (id !== 'A') closeList();
    try {
      var u = new URL(location.href);
      u.searchParams.set('nav', id);
      history.replaceState(null, '', u);
    } catch (err) {}
    if (!quiet) showHint();
  }
  function showHint() {
    var el = document.getElementById('hint');
    var words = { A: 'tap a room', B: 'drag the dial', C: 'tap the corner stars', D: 'slide to the next room' };
    try { if (sessionStorage.getItem('iso-hint-' + nav)) return; } catch (err) {}
    el.textContent = words[nav];
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add('on'); });
    setTimeout(function () { el.classList.remove('on'); }, 3800);
    setTimeout(function () { el.hidden = true; }, 5400);
    try { sessionStorage.setItem('iso-hint-' + nav, '1'); } catch (err) {}
  }
  (function buildNav() {
    var list = '', dots = '', i;
    for (i = 0; i < 7; i++) {
      list += '<button type="button" data-room="' + i + '">' + PRE[i].name + '</button>';
      dots += '<button type="button" data-room="' + i + '" aria-label="' + PRE[i].name + '"></button>';
    }
    document.getElementById('roomlist').innerHTML = list;
    document.getElementById('dots').innerHTML = dots;
    document.getElementById('roomnow').hidden = false;
    document.getElementById('dots').hidden = false;
  })();
  document.getElementById('navpill').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    setNav(b.getAttribute('data-nav'));
  });
  document.getElementById('back').addEventListener('click', function (e) { e.stopPropagation(); back(); });
  document.getElementById('roomnow').addEventListener('click', function (e) {
    e.stopPropagation();
    if (listOn) closeList(); else openList();
  });
  document.getElementById('roomlist').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    goRoom(+b.getAttribute('data-room')); closeList();
  });
  document.getElementById('dots').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    goRoom(+b.getAttribute('data-room'));
  });
  document.getElementById('arrows').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    dayT = Math.round(dayT) + (+b.getAttribute('data-dir') || 1);
  });
  document.getElementById('quick').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var k = b.getAttribute('data-open');
    closeQuick();
    if (k === 'tune') { showTune(true); return; }
    if (window.ISOPlayer) ISOPlayer.open(k, ARCH[nearer()] || 'all');
  });
  ['roomlist', 'quick', 'arrows', 'dots', 'navpill', 'back', 'roomnow'].forEach(function (id) {
    document.getElementById(id).addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  });
  setNav(nav, true);
  showHint();
  var lq = q.get('look');
  if (lq === '1bit' || lq === 'bit') setLook('1bit');
  else if (lq) setLook(lq);
  resize(); paintLook(); requestAnimationFrame(loop);

  var ISO = {
    rooms: PRE.map(function (p) { return { id: p.id, name: p.name, when: p.when }; }),
    day: function () { return mod7(dayX); },
    target: function () { return dayT; },
    room: function () { return nearer(); },
    setDay: function (v) { dayT = v; },
    next: function () { dayT = Math.round(dayT) + 1; },
    prev: function () { dayT = Math.round(dayT) - 1; },
    sink: function () { return sinkX; },
    setSink: function (v) { sinkT = clamp(v, 0, 1); },
    ripple: function (x, y) { drops.push({ x: x, y: y, t: performance.now(), s: 1 }); },
    openTune: function () { showTune(true); },
    closeTune: function () { showTune(false); },
    tuneOpen: function () { return tuneOn; },
    setRain: function (v) { toggles.rain = v > .02; if (!over || over.room !== nearer()) over = { room: nearer() }; over.rain = v; tuneBuilt = ''; },
    setHaze: function (v) { toggles.haze = v > .02; if (!over || over.room !== nearer()) over = { room: nearer() }; over.haze = v; tuneBuilt = ''; },
    setAtmo: function (v) { atmo = clamp(v, 0, 1); tuneBuilt = ''; },
    toggle: function (k) { toggles[k] = toggles[k] === false; tuneBuilt = ''; return toggles[k] !== false; },
    setLook: setLook,
    look: function () { return look; },
    openConst: function () { openT = 1; openUntil = performance.now() + 4000; },
    closeConst: function () { openT = 0; openUntil = 0; },
    tapStar: function (i) { chime(392 + (SHAPE.s[i] ? SHAPE.s[i][2] : .5) * 520); openT = 1; openUntil = performance.now() + 1500; },
    overview: function (on) { overview = on != null ? !!on : !overview; },
    overviewOn: function () { return overview; },
    back: back,
    level: function () { return padOn ? 'pad' : (tuneOn ? 'tune' : (openK > .35 ? 'const' : (overview ? 'overview' : 'room'))); },
    padOpen: function () { return padOn; },
    openPad: openPad,
    closePad: closePad,
    moon: function () { return ui.moon; },
    jmoon: function () { return ui.jmoon || null; },
    veil: function () { return { front: veil.front, fdens: veil.fdens, fsoft: veil.fsoft, lamp: veil.lamp, temp: veil.temp, lkey: veil.lkey, lx: veil.lx, ly: veil.ly, bit: bitK, red: redK }; },
    scene: function () { return { fg: scene.fg, soft: scene.soft, tall: scene.tall, deep: scene.deep }; },
    env: envNow,
    dial: function () { return ui.dial; },
    orb: function () { return ui.orb; },
    stars: function () { return ui.stars; },
    field: FIELD,
    loadField: function (id, buf) { if (buf && FIELD[id]) fieldBuf[id] = buf; },
    start: startBed,
    beginRec: function () {
      startBed();
      if (!recDest || typeof MediaRecorder === 'undefined') return false;
      var mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      try { recOrder = new MediaRecorder(recDest.stream, { mimeType: mime }); } catch (e) { return false; }
      recBits = [];
      recOrder.ondataavailable = function (ev) { if (ev.data && ev.data.size) recBits.push(ev.data); };
      recOrder.start(200);
      return true;
    },
    endRec: function () {
      return new Promise(function (res) {
        if (!recOrder) { res(''); return; }
        var rec = recOrder; recOrder = null;
        rec.onstop = function () {
          var blob = new Blob(recBits, { type: rec.mimeType || 'audio/webm' });
          var r = new FileReader();
          r.onload = function () { res(String(r.result || '')); };
          r.readAsDataURL(blob);
        };
        try { rec.stop(); } catch (e) { res(''); }
      });
    },
    sound: function () { return { on: audioOn, layer: layerNow }; },
    reduced: function () { return reduced; }
  };
  ISO.setLamp = function (v) { gLamp = clamp(v, 0, 1); if (over && over.room === nearer()) delete over.lamp; toggles.lamp = true; tuneBuilt = ''; };
  ISO.lamp = function () { return gLamp != null ? gLamp : envNow().lamp; };
  ISO.setWarm = function (v) { gTemp = v == null ? null : clamp(v, 0, 1); tuneBuilt = ''; };
  ISO.atmo = function () { return atmo; };
  ISO.bitVals = function () { return { bright: bitBt, contrast: bitCt, shownBright: bitBx, shownContrast: bitCx }; };
  ISO.constellation = function () { return CONST_ON; };
  ISO.rebuildTune = function () { tuneBuilt = ''; if (tuneOn) buildTune(envNow()); };
  window.ISO = ISO; window.__iso = ISO;
})();
