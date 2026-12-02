/* field rooms · standalone player.
   The behaviour follows the site's archive player: one frame at a time, two layers that dissolve into each other,
   a rail that scrubs the whole set, a tap on the left or right edge to step and one in the middle to play or pause,
   watch (each frame holds, then the next fades in), step (stop-motion for a clip's frames) and present (nothing on
   screen but the frame). The edge dial steps through treatments, per item. Everything shown comes from library.json (a graph), read through library.js. */
(function () {
  'use strict';

  var root = document.getElementById('archive');
  var $ = function (id) { return document.getElementById(id); };
  var app = $('app'), stage = $('stage'), layers = [].slice.call(stage.querySelectorAll('.layer')), slotEl = $('slot'),
      tabsEl = $('tabs'), roomNav = $('roomnav'), reelsEl = $('reels'), stripEl = $('strip'), capEl = root.querySelector('.cap'), capT = $('cap-t'), capS = $('cap-s'),
      rail = $('rail'), paceIn = $('pace'), paceL = $('pace-l'), playB = root.querySelector('[data-a="play"]'),
      trB = $('tr'), sndB = $('snd'), msg = $('msg'), zone = $('gzone'), dzone = $('dzone'), ddot = $('ddot'), dgrab = $('dgrab'), slotsEl = $('slots'), dialSvg = $('gsvg'), dialLab = $('glab'), gdot = $('gdot');
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var params = new URLSearchParams(location.search);
  var NS = 'http://www.w3.org/2000/svg';

  var M, ink = '#0e0d0b', paper = '#ebe3d1', inkRGB = [14, 13, 11], paperRGB = [235, 227, 209];
  var groups = [], baseGroups = [], group = null, reels = [], reel = 0, frames = [];
  var pos = 0, top = 0, mode = 'watch', prevMode = 'watch', playing = false, acc = 0, lastT = 0, token = 0;
  var pace = { hold: 9, fps: 6 }, viewW = 0, viewH = 0, dpr = 1, noiseT = 0, noiseLive = false, capT0 = 0;
  var paceTouched = false, depth = 0, depthT = 0, dAud = [], dTicks = [], dBuilt = null;
  var T = [], TD = {}, treat = {}, forceT = null, curTr = null, stripItem = null, roomF = 'all';

  /* ---------- manifest ---------- */
  function hex(h) { h = String(h).replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function pattern(src, n) { return src.replace(/\{(n+)\}/, function (m, d) { var s = String(n); while (s.length < d.length) s = '0' + s; return s; }); }
  function isVideo(s) { return /\.(mp4|webm|mov|m4v)$/i.test(s || ''); }
  function expand(it) {   // an item's frames: a list, a pattern with a count, or a single image. A clip's src is the clip itself, not a frame.
    var fr = it.frames, out = [], n, src, count;
    if (Array.isArray(fr)) return fr.slice();
    if (fr && typeof fr === 'object') { src = fr.src; count = fr.count || 0; }
    else if (it.src && fr > 1 && !isVideo(it.src)) { src = it.src; count = fr; }
    else if (it.src && !isVideo(it.src)) return [it.src];
    else return [];
    for (n = 1; n <= count; n++) out.push(pattern(src, n));
    return out;
  }
  function framesOf(it, k, count) {   // one item -> the frames the player steps through
    var srcs = expand(it);
    if (group && group.rep && srcs.length > 1) srcs = [srcs[0]];   // the all and cycle sheets show each item once
    if (!srcs.length) return [{ item: it, src: null, i: 0, n: 1, k: k, count: count }];
    return srcs.map(function (s, i) { return { item: it, src: s, i: i, n: srcs.length, k: k, count: count }; });
  }
  function itemsOf(g) {   // the items of a sheet, in the library's own order (selected); the library alone decides what exists
    var list = g.virtual === 'cycle' ? ISOLib.cycleItems() : (g.virtual === 'all' ? M.items : M.items.filter(function (it) { return it.group === g.id; })).filter(ISOLib.visible);
    return list;
  }
  function build() {
    var items = ISOLib.order(itemsOf(group).filter(function (it) { return roomF === 'all' || it.rooms.indexOf(roomF) >= 0; }));
    reels = []; frames = [];
    if (group.view === 'reels') {
      reels = items.map(function (it, k) { return { item: it, frames: framesOf(it, k, items.length) }; });
      reel = clamp(reel, 0, reels.length - 1); frames = reels[reel] ? reels[reel].frames : [];
    } else {
      items.forEach(function (it, k) { frames = frames.concat(framesOf(it, k, items.length)); });
    }
  }

  /* ---------- treatments ---------- */
  function prep(tr) {   // stops -> a 256-step ramp
    if (tr._lut || !tr.stops) return tr;
    var st = tr.stops.map(hex), n = st.length - 1, lut = new Uint8ClampedArray(256 * 3), i, c;
    for (i = 0; i < 256; i++) { var u = i / 255 * n, a = Math.min(n - 1, Math.floor(u)), f = u - a; for (c = 0; c < 3; c++) lut[i * 3 + c] = st[a][c] + (st[a + 1][c] - st[a][c]) * f; }
    tr._lut = lut; tr._lo = st[0]; tr._hi = st[n]; return tr;
  }
  function avail(it) { return it && it.treatments ? T.filter(function (t) { return it.treatments.indexOf(t.id) >= 0; }) : T; }
  function defaultFor(it) {
    var g = ISOLib.groupOf(it.group), id = forceT || it.treatment || (g && g.treatment) || 'original', av = avail(it);
    return TD[id] && av.indexOf(TD[id]) >= 0 ? TD[id] : av[0];
  }
  function trOf(it) { var t = TD[treat[it.id]]; if (!t || avail(it).indexOf(t) < 0) t = defaultFor(it); return t; }
  function applyUI(tr) {   // the page's own two tones follow the treatment, eased by the stylesheet
    var u = tr.ui || (tr.kind === 'dither' && tr.stops ? { ink: tr.stops[0], paper: tr.stops[tr.stops.length - 1] } : M.palette) || {};
    root.style.setProperty('--ink', u.ink || ink); root.style.setProperty('--paper', u.paper || paper);
    root.dataset.t = tr.id;
  }

  /* ---------- images ---------- */
  var imgs = {};
  function load(src) {
    if (!src) return Promise.resolve(null);
    if (!imgs[src]) imgs[src] = new Promise(function (res) { var im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = ISOLib.media.url(src); });
    return imgs[src];
  }
  function preload(from, n) { for (var i = 0; i < n; i++) { var f = frames[from + i]; if (f && f.src) load(f.src); } }

  /* ---------- drawing ---------- */
  function fitRect(iw, ih, bw, bh, fit) {
    var ia = iw / ih, ba = bw / bh, cover = fit === 'cover';
    if (cover) { var crop = 1 - Math.min(ia / ba, ba / ia); if (crop > .6) cover = false; }
    if (cover) {
      var sw = ia > ba ? ih * ba : iw, sh = ia > ba ? ih : iw / ba;
      return { sx: (iw - sw) / 2, sy: (ih - sh) / 2, sw: sw, sh: sh, dx: 0, dy: 0, dw: bw, dh: bh };
    }
    var s = Math.min(bw / iw, bh / ih), dw = Math.round(iw * s), dh = Math.round(ih * s);
    return { sx: 0, sy: 0, sw: iw, sh: ih, dx: Math.round((bw - dw) / 2), dy: Math.round((bh - dh) / 2), dw: dw, dh: dh };
  }
  var BAYER = (function () {
    var m = [[0]], n = 1;
    while (n < 8) { var o = []; for (var y = 0; y < n * 2; y++) { o[y] = []; for (var x = 0; x < n * 2; x++) { var v = m[y % n][x % n] * 4; o[y][x] = v + [[0, 2], [3, 1]][Math.floor(y / n)][Math.floor(x / n)]; } } m = o; n *= 2; }
    return m;
  })();
  var cache = {}, cacheKeys = [];
  function cellSize() { return Math.max(2, Math.round(dpr * 1.5)); }
  function remap(im, r, tr, cell, key) {   // dither: ordered, two tones only. ramp: luminance through the treatment's stops. Levels are stretched first.
    if (cache[key]) return cache[key];
    var dith = tr.kind === 'dither', sc = dith ? 1 / cell : Math.min(1, 720 / Math.max(r.dw, r.dh));
    var w = Math.max(1, Math.round(r.dw * sc)), h = Math.max(1, Math.round(r.dh * sc));
    var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(im, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h), p = d.data, Y = new Float32Array(w * h), hist = new Uint32Array(256), i, j;
    for (i = 0, j = 0; i < p.length; i += 4, j++) { var y = .2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2]; Y[j] = y; hist[y | 0]++; }
    var lo = 0, hi = 255, a = 0, tot = w * h;
    for (i = 0; i < 256; i++) { a += hist[i]; if (a >= tot * .02) { lo = i; break; } }
    a = 0; for (i = 255; i >= 0; i--) { a += hist[i]; if (a >= tot * .02) { hi = i; break; } }
    if (hi - lo < 24) { lo = Math.max(0, lo - 12); hi = Math.min(255, hi + 12); }
    for (j = 0, i = 0; j < Y.length; j++, i += 4) {
      var v = Math.pow(clamp((Y[j] - lo) / (hi - lo), 0, 1), .92);
      if (dith) { var px = j % w, py = (j / w) | 0, rgb = v > (BAYER[py & 7][px & 7] + .5) / 64 ? tr._hi : tr._lo; p[i] = rgb[0]; p[i + 1] = rgb[1]; p[i + 2] = rgb[2]; }
      else { var k = Math.round(v * 255) * 3; p[i] = tr._lut[k]; p[i + 1] = tr._lut[k + 1]; p[i + 2] = tr._lut[k + 2]; }
      p[i + 3] = 255;
    }
    x.putImageData(d, 0, 0); cache[key] = c; cacheKeys.push(key); if (cacheKeys.length > 36) delete cache[cacheKeys.shift()];
    return c;
  }
  var grainC = null;
  function grain(ctx, W, H, density, cell, tr) {   // single-cell specks, drawn small and scaled up unsmoothed
    if (!(W > 0 && H > 0 && cell > 0)) return;   // not laid out yet
    var cols = Math.ceil(W / cell), rows = Math.ceil(H / cell), i, k, mapped = tr._lut && (tr.kind === 'dither' || tr.kind === 'ramp');
    if (!grainC) grainC = document.createElement('canvas');
    if (grainC.width !== cols || grainC.height !== rows) { grainC.width = cols; grainC.height = rows; }
    var g = grainC.getContext('2d'), d = g.createImageData(cols, rows), p = d.data, lo = mapped ? tr._lo : inkRGB, hi = mapped ? tr._hi : paperRGB, a = mapped ? 1 : .55;
    var sp = [0, 1, 2].map(function (c) { return Math.round(lo[c] + (hi[c] - lo[c]) * a); });
    for (i = 0, k = 0; k < cols * rows; k++, i += 4) { var c = Math.random() < density ? sp : lo; p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255; }
    g.putImageData(d, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(grainC, 0, 0, cols, rows, 0, 0, cols * cell, rows * cell);
  }
  function chrome(ctx, r, f) {   // the archive viewer's gate: a hairline edge and the frame's number
    var u = dpr, pad = Math.round(7 * u), pr = paperRGB.join(','), fs = Math.round(10 * u);
    ctx.save(); ctx.lineWidth = Math.max(1, Math.round(u)); ctx.strokeStyle = 'rgba(' + pr + ',.38)';
    ctx.strokeRect(r.dx + pad + .5, r.dy + pad + .5, r.dw - pad * 2 - 1, r.dh - pad * 2 - 1);
    if (f.n > 1) {
      var t = 'fr ' + ('00' + (f.i + 1)).slice(-3) + ' / ' + ('00' + f.n).slice(-3) + tcOf(f);
      ctx.font = '300 ' + fs + 'px ui-monospace, Menlo, Consolas, monospace'; var tw = ctx.measureText(t).width, bx = r.dx + pad * 2, by = r.dy + r.dh - pad * 2 - fs * 1.9;
      ctx.fillStyle = 'rgba(' + inkRGB.join(',') + ',.6)'; ctx.fillRect(bx, by, tw + fs * 1.2, fs * 1.9);
      ctx.fillStyle = 'rgba(' + pr + ',.92)'; ctx.textBaseline = 'middle'; ctx.fillText(t, bx + fs * .6, by + fs * .98);
    }
    ctx.restore();
  }
  function paint(canvas, f, im, tr) {   // draws one frame into a layer under a treatment; returns true if it is a live grain
    var ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, cell = cellSize(), it = f.item;
    prep(tr); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = true;
    if (it.type === 'depth') { renderDepth(ctx, W, H, tr); if (tr.kind === 'archive') chrome(ctx, { dx: 0, dy: 0, dw: W, dh: H }, f); return 'depth'; }
    if (!im) { var live = it.visual === 'grain'; grain(ctx, W, H, live ? .13 : .05, cell, tr); return live; }
    var fit = it.fit || (it.type === 'room' ? 'cover' : 'contain'), r = fitRect(im.naturalWidth, im.naturalHeight, W, H, fit), done = false;
    if ((tr.kind === 'dither' || tr.kind === 'ramp') && tr._lut) {
      try {
        var c = remap(im, r, tr, cell, f.src + '|' + tr.id + '|' + W + 'x' + H + '|' + fit + '|' + cell);
        ctx.imageSmoothingEnabled = tr.kind === 'ramp'; ctx.drawImage(c, 0, 0, c.width, c.height, r.dx, r.dy, r.dw, r.dh); done = true;
      } catch (e) { ctx.imageSmoothingEnabled = true; }
    }
    if (!done) ctx.drawImage(im, r.sx, r.sy, r.sw, r.sh, r.dx, r.dy, r.dw, r.dh);
    if (tr.kind === 'archive') chrome(ctx, r, f);
    return false;
  }
  function size() {
    var b = stage.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.round(b.width * dpr); viewH = Math.round(b.height * dpr);
    layers.forEach(function (l) { if (l.width !== viewW || l.height !== viewH) { l.width = viewW; l.height = viewH; } });
  }

  /* ---------- showing a frame ---------- */
  function fadeFor(kind) { return reduced ? 300 : kind === 'slow' ? 2200 : kind === 'treat' ? 1400 : kind === 'drag' ? 520 : kind === 'step' ? Math.min(220, 700 / pace.fps) : 260; }
  function show(k, kind, first) {
    pos = clamp(k, 0, frames.length - 1); var f = frames[pos], my = ++token; if (!f) return;
    kind = kind || 'scrub'; acc = 0;
    var fade = first ? 1600 : fadeFor(kind), tr = trOf(f.item); root.style.setProperty('--fade', fade + 'ms');
    load(f.src).then(function (im) {
      if (my !== token) return;
      if (viewW !== Math.round(stage.getBoundingClientRect().width * dpr)) size();
      var front = layers[top], back = layers[1 - top];
      back.classList.add('reset'); back.classList.remove('drift'); void back.offsetWidth;
      noiseLive = paint(back, f, im, tr);
      back.classList.remove('reset'); void back.offsetWidth;
      back.classList.toggle('drift', f.item.type === 'room' && !!im && !reduced);
      back.classList.add('on'); front.classList.remove('on'); top = 1 - top;
      slotEl.classList.toggle('on', !im && f.item.type !== 'depth');
      if (!im && f.item.type !== 'depth') slotEl.firstElementChild.textContent = f.item.slot || (f.src ? 'missing: ' + f.src : 'to come');
      curTr = tr; applyUI(tr); trB.textContent = tr.label; syncDial(); syncStrip(f); syncDepthUI(f.item); paceUI();
      caption(f, kind); rail.value = pos; sound(f.item); saveHold();
    });
    preload(pos + 1, group.view === 'reels' ? 4 : 1);
  }
  function tcOf(f) { var r = f.item.rate; if (!r) return ''; var s = Math.floor(f.i / r); return ' · ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function caption(f, kind) {
    var it = f.item, sub = [];
    if (group.view === 'reels') { if (f.n > 1) sub.push('frame ' + (f.i + 1) + ' / ' + f.n + tcOf(f)); else sub.push(it.type === 'placeholder' ? 'placeholder' : 'still'); }
    else sub.push((f.k + 1) + ' / ' + f.count);
    if (f.n > 1 && group.view !== 'reels') sub.push('frame ' + (f.i + 1) + ' / ' + f.n);
    if (it.note) sub.push(it.note);
    if (it.caption) sub.push(it.caption);
    var also = (it.links || []).map(function (l) { var o = ISOLib.get(l); return o ? o.title : ''; }).filter(Boolean);
    if (also.length) sub.push('also: ' + also.join(', '));
    if (it.slot && group.view !== 'reels') sub.push(it.slot);
    var apply = function () {
      capT.textContent = it.title || ''; capS.textContent = sub.join(' · ');
      if (isVideo(it.src)) { capS.appendChild(document.createTextNode(' · ')); var a = document.createElement('a'); a.href = ISOLib.media.url(it.src); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'clip ↗'; capS.appendChild(a); }
      capEl.classList.remove('out');
    };
    var same = capT.dataset.k === String(it.id); capT.dataset.k = it.id;
    if (kind === 'slow' && !same) { capEl.classList.add('out'); clearTimeout(capT0); capT0 = setTimeout(apply, 700); } else { clearTimeout(capT0); apply(); }
  }

  /* ---------- archive strip: the item's own frames, as a contact strip ---------- */
  function syncStrip(f) {
    var on = curTr && curTr.kind === 'archive' && f.n > 1;
    stripEl.hidden = !on; if (!on) { stripItem = null; return; }
    if (stripItem !== f.item) {
      stripItem = f.item; stripEl.innerHTML = '';
      frames.forEach(function (g, idx) {
        if (g.item !== f.item) return; var b = document.createElement('button'), im = document.createElement('img');
        b.type = 'button'; b.dataset.idx = idx; b.setAttribute('aria-label', 'frame ' + (g.i + 1)); im.src = ISOLib.media.url(g.src); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; b.appendChild(im);
        b.addEventListener('click', function () { setPlaying(false); show(idx, 'scrub'); }); stripEl.appendChild(b);
      });
    }
    [].forEach.call(stripEl.children, function (b) { var on2 = +b.dataset.idx === pos; b.setAttribute('aria-current', on2 ? 'true' : 'false'); if (on2) { var l = b.offsetLeft - stripEl.clientWidth / 2 + b.offsetWidth / 2; stripEl.scrollTo({ left: l, behavior: reduced ? 'auto' : 'smooth' }); } });
  }

  /* ---------- sound: only if the manifest gives an item an audio src ---------- */
  var aud = null, audSrc = null, soundOn = false;
  function ramp(a, to, ms, done) {
    var from = a.volume, t0 = performance.now();
    (function step(t) { var k = clamp((t - t0) / ms, 0, 1), e = k * k * (3 - 2 * k); a.volume = from + (to - from) * e; if (k < 1) requestAnimationFrame(step); else if (done) done(); })(t0);
  }
  function sound(it) {
    soundDepth(it);
    var want = soundOn && it.audio ? it.audio : null; if (want === audSrc) return; audSrc = want;
    var old = aud; aud = null;
    if (old) ramp(old, 0, 2500, function () { old.pause(); });
    if (want) { var a = new Audio(want); a.loop = true; a.volume = 0; aud = a; a.play().then(function () { ramp(a, .8, 3000); }).catch(function () {}); }
  }
  function anyAudio() { return M.items.some(function (it) { return it.audio || (it.sounds && it.sounds.some(function (s) { return s.src; })); }); }

  /* ---------- water: a depth line from the moon on the surface, through the surface line, to light under it ---------- */
  var STOPS = [{ d: 0, l: 'surface' }, { d: .5, l: 'surface line' }, { d: .74, l: 'underwater' }, { d: 1, l: 'deep' }];
  var sm = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  var sm5 = function (x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
  var hash = function (i, j) { var h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  var DC = null, dcol = null, drow = null, dwob = null, dcx = null;
  function renderDepth(ctx, W, H, tr) {
    prep(tr);
    var dith = tr.kind === 'dither' && tr._lut, ramp = tr.kind === 'ramp' && tr._lut, g = dith ? 4 : Math.max(5, Math.round(dpr * 3));
    var cols = Math.max(8, Math.round(W / g)), rows = Math.max(8, Math.round(H / g)), t = performance.now() / 1000, d = depth, ar = W / H;
    if (!DC) DC = document.createElement('canvas');
    if (DC.width !== cols || DC.height !== rows) { DC.width = cols; DC.height = rows; }
    var dc = DC.getContext('2d'), img = dc.createImageData(cols, rows), px = img.data, i, j, k = 0;
    if (!dcol || dcol.length !== cols) { dcol = new Float32Array(cols); dwob = new Float32Array(cols); dcx = new Float32Array(cols * 3); }
    for (i = 0; i < cols; i++) {
      var x = i / (cols - 1); dcol[i] = x; dwob[i] = Math.sin(x * 9 + t * .45) * .004 + Math.sin(x * 23 - t * .7) * .0022;
      dcx[i * 3] = x * 11; dcx[i * 3 + 1] = x * 17; dcx[i * 3 + 2] = x * 7;
    }
    var u = sm(.42, .58, d), vlBase = .44 - .62 * sm5(d), mx = .7, deepFade = 1 - .4 * sm(.78, 1, d), ts = Math.floor(t * 1.2);
    var capAmp = Math.pow(1 - clamp((d - .5) * 2, 0, 1), 1.4) * .9 + .07, shaftAmp = 1 - clamp((d - .5) * 1.6, 0, 1);
    var lineGain = (.35 + .65 * sm(.3, .5, d)) * (1 - .3 * sm(.8, 1, d));
    var bayer = BAYER, lo = tr._lo || inkRGB, hi = tr._hi || paperRGB, lut = tr._lut;
    for (j = 0; j < rows; j++) {
      var v = j / (rows - 1), R1 = Math.sin(v * 9 + t * .35) * 1.6 + t * .5, R2 = Math.sin(v * 6 - t * .28) * 1.3 - t * .4, R3 = Math.sin(v * 13 + t * .22) * 1.1 + t * .3;
      for (i = 0; i < cols; i++, k += 4) {
        var x2 = dcol[i], vl = vlBase + dwob[i], rel = v - vl, r = 0, gg = 0, b = 0, sr = 0, sg = 0, sb = 0, ur = 0, ug = 0, ub = 0, n;
        if (u < 1) {
          if (rel < 0) {   // sky: stars and a crescent, a little of the light that falls toward the line
            var kk = v / Math.max(vl, .02); sr = 5 + kk * kk * 16; sg = 10 + kk * kk * 30; sb = 20 + kk * kk * 46;
            var hh = hash(i, j); if (hh > .988) { var s = (hh - .988) / .012, tw = .5 + .5 * Math.sin(t * .6 + hh * 60), a = (30 + 150 * s) * tw * (1 - kk * .85); sr += a; sg += a; sb += a * .95; }
            var mr = .062, my = Math.max(vl, .1) * .38 + .02, dx = (x2 - mx) * ar, dy = v - my, dd = Math.sqrt(dx * dx + dy * dy);
            var dx2 = dx + mr * .5, dy2 = dy - mr * .2, d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
            var cres = (1 - sm(mr - .004, mr + .004, dd)) * sm(mr * .92 - .004, mr * .92 + .004, d2), glow = Math.exp(-dd * 7) * .2;
            sr += cres * 232 + glow * 70; sg += cres * 228 + glow * 74; sb += cres * 214 + glow * 80;
          } else {   // the surface seen from above: a path of moon on dark water, with slow rings
            var t0 = rel / (1 - vl + .001), z = 1 / (t0 * 2.6 + .1), wx = (x2 - .5) * ar * z, near = 1 - t0;
            sr = 6 + 10 * near; sg = 14 + 18 * near; sb = 26 + 30 * near;
            var kx = (x2 - mx) * ar, spread = .05 + t0 * .13, refl = Math.exp(-(kx * kx) / (spread * spread)) * .75 * (1 - .5 * t0);
            var st = .5 + .5 * Math.sin(z * 5.5 - t * .7 + Math.sin(wx * 2.2 + t * .3) * 1.4);
            var r1 = Math.sqrt((wx - .35) * (wx - .35) + (z - 2.3) * (z - 2.3)), r2 = Math.sqrt((wx + .7) * (wx + .7) + (z - 3.6) * (z - 3.6)), r3 = Math.sqrt((wx - 1.1) * (wx - 1.1) + (z - 4.4) * (z - 4.4));
            var ring = Math.sin(r1 * 7 - t * .9) * Math.exp(-r1 * .55) + Math.sin(r2 * 6 - t * .75 + 1) * Math.exp(-r2 * .5) * .8 + Math.sin(r3 * 8 - t * 1.0 + 2) * Math.exp(-r3 * .6) * .7;
            var mm = refl * (.22 + .78 * st * st) + Math.max(0, ring) * .16 * Math.exp(-(kx * kx) / .3);
            sr += mm * 190 + ring * 7; sg += mm * 190 + ring * 9; sb += mm * 182 + ring * 12;
          }
        }
        if (u > 0) {   // from below: muted light, soft caustics, the line as a bright, wavering lid
          var fall = clamp(rel * 1.15 + (d - .5) * 1.1, 0, 1), fw = Math.pow(1 - fall, .8);
          ur = 6 + 44 * fw; ug = 14 + 68 * fw; ub = 18 + 76 * fw;
          if (rel < 0) { var gl = Math.exp(rel * 9); ur += 24 * gl; ug += 40 * gl; ub += 56 * gl; }
          else {
            var amp = capAmp * Math.exp(-rel * 1.6);
            var a1 = Math.sin(dcx[i * 3] + R1), a2 = Math.sin(dcx[i * 3 + 1] - R2), a3 = Math.sin(dcx[i * 3 + 2] * 1.3 - R3), a4 = Math.sin(dcx[i * 3 + 1] * .7 + R2 * 1.3);
            var cc = Math.pow(Math.max(0, 1 - Math.abs(a1 + a2 * .7) * .55), 3.2) * .7 + Math.pow(Math.max(0, 1 - Math.abs(a3 - a4) * .6), 4) * .4;
            ur += 150 * cc * amp * .42; ug += 200 * cc * amp * .42; ub += 205 * cc * amp * .42;
            var sh = Math.pow(.5 + .5 * Math.sin(x2 * 6.5 + Math.sin(t * .21) * 2 + v * 1.2), 3) * Math.exp(-rel * 1.4) * shaftAmp * .18;
            ur += 90 * sh; ug += 140 * sh; ub += 150 * sh;
            if (hash(i, (j + ts) % rows) > .993) { ur += 30; ug += 42; ub += 44; }
          }
        }
        r = sr + (ur - sr) * u; gg = sg + (ug - sg) * u; b = sb + (ub - sb) * u;
        n = Math.exp(-(rel / .0045) * (rel / .0045)) * .62 + Math.exp(-Math.abs(rel) * 38) * .12; n *= lineGain;
        r += 232 * n; gg += 228 * n; b += 214 * n;
        r *= deepFade; gg *= deepFade; b *= deepFade;
        if (dith) { var Y = (.2126 * r + .7152 * gg + .0722 * b) / 255 * .95, c2 = Y > (bayer[j & 7][i & 7] + .5) / 64 ? hi : lo; r = c2[0]; gg = c2[1]; b = c2[2]; }
        else if (ramp) { var q = Math.round(clamp((.2126 * r + .7152 * gg + .0722 * b) / 255 * 1.35, 0, 1) * 255) * 3; r = lut[q]; gg = lut[q + 1]; b = lut[q + 2]; }
        px[k] = r > 234 ? 234 : r; px[k + 1] = gg > 229 ? 229 : gg; px[k + 2] = b > 216 ? 216 : b; px[k + 3] = 255;
      }
    }
    dc.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = !dith; ctx.drawImage(DC, 0, 0, cols, rows, 0, 0, W, H);
  }
  function soundGain(s, d) { var k = sm(s.fade[0], s.fade[1], d); if (s.dir === 'in') return Math.sin(k * Math.PI / 2); return Math.cos(k * Math.PI / 2); }
  function buildDepthUI(it) {
    if (dBuilt === it) return; dBuilt = it;
    dTicks.forEach(function (b) { b.remove(); }); dTicks = [];
    STOPS.forEach(function (s) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'dz-t'; b.textContent = s.l; b.style.top = (s.d * 100) + '%'; b.dataset.d = s.d;
      b.addEventListener('click', function (e) { e.stopPropagation(); depthT = s.d; }); dzone.appendChild(b); dTicks.push(b);
    });
    slotsEl.innerHTML = '';
    (it.sounds || []).forEach(function (s) {
      var p = document.createElement('p'), a = document.createElement('span'), bar = document.createElement('i');
      a.textContent = s.label + (s.src ? '' : ' · '); if (!s.src) { var tc2 = document.createElement('b'); tc2.textContent = 'to come'; a.appendChild(tc2); }
      p.appendChild(a); p.appendChild(bar); slotsEl.appendChild(p);
    });
  }
  function syncDepthUI(it) {
    var on = it.type === 'depth'; dzone.hidden = !on; slotsEl.hidden = !on || !(it.sounds || []).length; if (!on) return;
    buildDepthUI(it); if (!it._dinit) { it._dinit = true; var q = params.get('d'); depth = depthT = clamp(q !== null ? +q : it.depth || 0, 0, 1); }
    updateDepthUI();
  }
  function updateDepthUI() {
    var it = cur(); if (!it || it.type !== 'depth') return; ddot.style.top = (depth * 100) + '%';
    var near = 0, bd = 9; STOPS.forEach(function (s, i) { if (Math.abs(s.d - depth) < bd) { bd = Math.abs(s.d - depth); near = i; } });
    dTicks.forEach(function (b, i) { b.setAttribute('aria-current', i === near ? 'true' : 'false'); });
    [].forEach.call(slotsEl.children, function (p, i) { var s = (it.sounds || [])[i]; if (s) p.lastChild.style.transform = 'scaleX(' + soundGain(s, depth).toFixed(3) + ')'; });
    if (dAud.length) dAud.forEach(function (a, i) { if (a) a.volume = clamp(soundGain(it.sounds[i], depth) * .8, 0, 1); });
  }
  function soundDepth(it) {
    var has = soundOn && it.sounds && it.sounds.some(function (s) { return s.src; });
    if (has && !dAud.length) dAud = it.sounds.map(function (s) { if (!s.src) return null; var a = new Audio(s.src); a.loop = true; a.volume = 0; a.play().catch(function () {}); return a; });
    else if (!has && dAud.length) { dAud.forEach(function (a) { if (a) ramp(a, 0, 2000, function () { a.pause(); }); }); dAud = []; }
  }
  function wireDepth() {
    var drag = null;
    ['pointerdown', 'pointerup'].forEach(function (ev) { dzone.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    var setFrom = function (y) { var r = dzone.getBoundingClientRect(); depthT = clamp((y - r.top) / r.height, 0, 1); };
    dgrab.addEventListener('pointerdown', function (e) { e.stopPropagation(); dgrab.setPointerCapture(e.pointerId); drag = true; setFrom(e.clientY); });
    dgrab.addEventListener('pointermove', function (e) { if (drag) setFrom(e.clientY); });
    var up = function (e) { drag = null; e.stopPropagation(); }; dgrab.addEventListener('pointerup', up); dgrab.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) { var it = cur(); if (!it || it.type !== 'depth') return; e.preventDefault(); depthT = clamp(depthT + e.deltaY * .0009, 0, 1); }, { passive: false });
  }
  function stepDepth(d) {
    var it = cur(); if (!it || it.type !== 'depth') return false; var i = 0; STOPS.forEach(function (s, k) { if (depthT >= s.d - .02) i = k; });
    depthT = STOPS[clamp(i + d, 0, STOPS.length - 1)].d; return true;
  }

  /* ---------- the dial: an arc on the right edge that steps through treatments, per item ---------- */
  var R = 60, SPAN = 110, A0 = 180 - SPAN / 2, CX = 118, CY = 75;
  var dv = 0, dvT = 0, dragging = null, dialHide = 0, lastApply = 0;
  var ang = function (v, n) { return (A0 + (n > 1 ? v / (n - 1) : 0) * SPAN) * Math.PI / 180; };
  var ptAt = function (r, a) { return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
  function cur() { var f = frames[pos]; return f ? f.item : null; }
  function idxOf(it) { return Math.max(0, avail(it).indexOf(trOf(it))); }
  function mk(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function drawDial() {
    var it = cur(); if (!it) return; var av = avail(it), n = av.length; while (dialSvg.firstChild) dialSvg.removeChild(dialSvg.firstChild);
    var p0 = ptAt(R, ang(0, n)), p1 = ptAt(R, ang(n - 1, n)), pv = ptAt(R, ang(dv, n));
    var dd = 'M' + p0[0] + ' ' + p0[1] + ' A' + R + ' ' + R + ' 0 0 1 ' + p1[0] + ' ' + p1[1];
    dialSvg.appendChild(mk('path', { d: dd, class: 'band' })); dialSvg.appendChild(mk('path', { d: dd, class: 'arc' }));
    if (dv > .02) dialSvg.appendChild(mk('path', { d: 'M' + p0[0] + ' ' + p0[1] + ' A' + R + ' ' + R + ' 0 0 1 ' + pv[0] + ' ' + pv[1], class: 'fill' }));
    for (var i = 0; i < n; i++) { var a = ang(i, n), s = ptAt(R - 4, a), e = ptAt(R + 4, a); dialSvg.appendChild(mk('line', { x1: s[0], y1: s[1], x2: e[0], y2: e[1], class: 'tick' })); }
    dialSvg.appendChild(mk('circle', { cx: pv[0], cy: pv[1], r: 3.6, class: 'mark' }));
    gdot.style.top = (p0[1] + (p1[1] - p0[1]) * (n > 1 ? dv / (n - 1) : 0)) + 'px';
    dialLab.style.top = pv[1] + 'px'; dialLab.textContent = av[clamp(Math.round(dv), 0, n - 1)].label;
  }
  function syncDial() { var it = cur(); if (!it) return; var av = avail(it); zone.hidden = av.length < 2; if (zone.hidden) return; if (!dragging) { dvT = idxOf(it); if (Math.abs(dv - dvT) > 3) dv = dvT; } drawDial(); }
  function raiseDial(ms) { zone.classList.add('up'); clearTimeout(dialHide); if (!dragging) dialHide = setTimeout(function () { zone.classList.remove('up'); }, ms || 1800); }
  function setTreatment(id, kind) {
    var it = cur(); if (!it || !TD[id] || trOf(it) === TD[id]) return;
    treat[it.id] = id; lastApply = performance.now(); show(pos, kind || 'treat');
  }
  function stepTreatment(d) {
    var it = cur(); if (!it) return; var av = avail(it); if (av.length < 2) return; var i = (idxOf(it) + d + av.length) % av.length;
    dvT = i; raiseDial(2200); setTreatment(av[i].id, 'treat');
  }
  function dragTo(y) {
    var it = cur(), av = avail(it), n = av.length, r = zone.getBoundingClientRect(), y0 = r.top + ptAt(R, ang(0, n))[1], y1 = r.top + ptAt(R, ang(n - 1, n))[1];
    var v = clamp((y - y0) / (y1 - y0) * (n - 1), 0, n - 1); dvT = v; var i = Math.round(v);
    if (i !== idxOf(it) && performance.now() - lastApply > 240) setTreatment(av[i].id, 'drag');
  }
  function wireDial() {
    zone.addEventListener('pointerdown', function (e) { e.stopPropagation(); zone.setPointerCapture(e.pointerId); dragging = { y: e.clientY, moved: false }; raiseDial(); });
    zone.addEventListener('pointermove', function (e) { if (!dragging) return; if (Math.abs(e.clientY - dragging.y) > 6) dragging.moved = true; if (dragging.moved) dragTo(e.clientY); });
    var up = function (e) {
      if (!dragging) return; var d = dragging; dragging = null; e.stopPropagation(); var it = cur(), av = avail(it);
      if (!d.moved) { stepTreatment(1); return; }
      var i = Math.round(dvT); dvT = i; if (av[i]) setTreatment(av[i].id, 'treat'); raiseDial(1600);
    };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    zone.addEventListener('click', function (e) { e.stopPropagation(); });
    trB.addEventListener('click', function () { stepTreatment(1); });
  }

  /* ---------- controls ---------- */
  function setPlaying(v) { playing = !!v; acc = 0; lastT = performance.now(); playB.textContent = playing ? 'pause' : 'play'; }
  function step(d, kind) { if (!frames.length) return; var n = pos + d; if (n < 0 || n >= frames.length) { if (group.view === 'reels') n = (n + frames.length) % frames.length; else n = clamp(n, 0, frames.length - 1); } show(n, kind || 'scrub'); }
  function paceUI() {
    var w = mode === 'step';
    paceIn.min = w ? 1 : 3; paceIn.max = w ? 12 : 20; paceIn.step = 1; paceIn.value = w ? pace.fps : pace.hold;
    var ih = cur() && !paceTouched && cur().hold;
    paceL.textContent = w ? pace.fps + ' frames a second' : ih ? ih + ' s in this room' : pace.hold + ' s a frame';
  }
  function setMode(m) {
    if (m === 'present') { prevMode = mode === 'present' ? prevMode : mode; root.classList.add('present'); mode = 'present'; setPlaying(true); try { var e = document.documentElement; if (e.requestFullscreen) e.requestFullscreen().catch(function () {}); } catch (x) {} syncModes(); return; }
    root.classList.remove('present'); try { if (document.fullscreenElement) document.exitFullscreen(); } catch (x) {}
    mode = m; setPlaying(true); paceUI(); syncModes();
  }
  function syncModes() { [].forEach.call(root.querySelectorAll('[data-m]'), function (b) { b.setAttribute('aria-pressed', b.dataset.m === mode ? 'true' : 'false'); }); }
  function drawReels() {
    reelsEl.innerHTML = ''; reelsEl.hidden = group.view !== 'reels'; if (reelsEl.hidden) return;
    reels.forEach(function (r, k) {
      var b = document.createElement('button'), first = r.frames[0]; b.type = 'button'; b.setAttribute('aria-label', r.item.title);
      if (first.src) { var im = document.createElement('img'); im.src = ISOLib.media.url(first.src); im.alt = ''; im.loading = 'lazy'; b.appendChild(im); } else { b.className = 'ph'; b.textContent = '—'; }
      b.title = r.item.title; b.addEventListener('click', function () { selectReel(k); }); reelsEl.appendChild(b);
    });
    syncReels();
  }
  function drawRooms() {   // the group's environment rooms, as a filter
    roomNav.innerHTML = ''; var have = {};
    itemsOf(group).forEach(function (it) { it.rooms.forEach(function (r) { have[r] = 1; }); });
    var list = (M.rooms || []).filter(function (r) { return have[r.id]; });
    roomNav.hidden = group.filter === false || list.length < 2; if (roomNav.hidden) return;
    [{ id: 'all', label: 'all' }].concat(list).forEach(function (r) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.room = r.id; b.textContent = r.label;
      b.setAttribute('aria-pressed', r.id === roomF ? 'true' : 'false'); b.addEventListener('click', function () { setRoom(r.id); }); roomNav.appendChild(b);
    });
  }
  function setRoom(id) {
    if (id === roomF) return; roomF = id; setPlaying(false); reel = 0; build(); drawRooms(); drawReels(); railSet(); stripItem = null; preload(1, 2);
    show(0, 'slow'); setPlaying(group.view !== 'reels');
  }
  function syncReels() { [].forEach.call(reelsEl.children, function (b, k) { b.setAttribute('aria-current', k === reel ? 'true' : 'false'); }); }
  function selectReel(k) { reel = k; frames = reels[k].frames; syncReels(); railSet(); preload(0, Math.min(frames.length, 12)); setPlaying(false); show(0, 'scrub'); }
  function railSet() { rail.max = Math.max(0, frames.length - 1); rail.disabled = frames.length < 2; }
  /* a sheet remembers where you were when you leave it, and puts you back when you return */
  var HELD = {}; try { HELD = JSON.parse(sessionStorage.getItem('iso-v3e-hold') || '{}'); } catch (e) {}
  function holdKey(g, r) { return g + '|' + (r || 'all'); }
  function saveHold() {
    if (!group || !frames[pos]) return;
    HELD[holdKey(group.id, roomF)] = { item: frames[pos].item.id, i: frames[pos].i, room: roomF };
    HELD.last = holdKey(group.id, roomF);
    try { sessionStorage.setItem('iso-v3e-hold', JSON.stringify(HELD)); } catch (e) {}
  }
  function heldFor(g, r) { var h = HELD[holdKey(g, r)]; return h && ISOLib.get(h.item) && ISOLib.visible(ISOLib.get(h.item)) ? h : null; }
  function openGroup(id, at, room) {
    var g = groups.filter(function (x) { return x.id === id; })[0] || groups[0]; group = g; reel = 0; roomF = room || 'all'; build(); if (!frames.length) { roomF = 'all'; build(); } drawRooms();
    [].forEach.call(tabsEl.children, function (b) { b.setAttribute('aria-current', b.dataset.id === g.id ? 'true' : 'false'); });
    pace.hold = g.hold || pace.hold; pace.fps = g.fps || pace.fps; drawReels(); railSet(); stripItem = null;
    mode = g.mode === 'step' ? 'step' : 'watch'; root.classList.remove('present'); paceUI(); syncModes();
    show(clamp(at || 0, 0, frames.length - 1), 'slow', true);
    setPlaying(group.view !== 'reels' && !params.has('pause'));
    preload(1, 2);
    document.dispatchEvent(new CustomEvent('iso-group', { detail: { group: g.id, room: roomF } }));
  }

  /* ---------- the clock ---------- */
  function tick(t) {
    requestAnimationFrame(tick); var dt = Math.min(.25, (t - lastT) / 1000); lastT = t;
    if (document.hidden) return;
    if (playing && frames.length > 1) {
      acc += dt; var per = mode === 'step' ? 1 / pace.fps : ((!paceTouched && frames[pos].item.hold) || pace.hold);
      if (acc >= per) {
        if (pos >= frames.length - 1) {
          if (mode === 'step' || group.view === 'reels') show(0, 'step');
          else { setPlaying(false); }
        } else show(pos + 1, mode === 'step' ? 'step' : 'slow');
      }
    }
    var ci = frames[pos] && frames[pos].item;
    if (ci && ci.type === 'depth' && Math.abs(depthT - depth) > 1e-4) { var dd = depthT - depth, stp = clamp(dd * (1 - Math.pow(.22, dt)), -.3 * dt, .3 * dt); depth += stp; updateDepthUI(); }
    if (noiseLive && t - noiseT > (noiseLive === 'depth' ? 42 : 120)) { noiseT = t; paint(layers[top], frames[pos], null, curTr || trOf(frames[pos].item)); }
    if (Math.abs(dv - dvT) > .003) { dv += (dvT - dv) * (1 - Math.pow(.0008, dt)); if (Math.abs(dv - dvT) <= .003) dv = dvT; if (!zone.hidden) drawDial(); }
  }

  /* ---------- wiring ---------- */
  function wire() {
    document.addEventListener('click', function (e) {
      if (!root.classList.contains('on') || !root.contains(e.target)) return;
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'prev') { setPlaying(false); step(-1); }
      else if (b.dataset.a === 'next') { setPlaying(false); step(1); }
      else if (b.dataset.a === 'play') { if (!playing && pos >= frames.length - 1 && group.view !== 'reels') show(0, 'slow'); setPlaying(!playing); }
      else if (b.dataset.m) { if (b.dataset.m === mode) return; setMode(b.dataset.m); }
    });
    sndB.addEventListener('click', function () { soundOn = !soundOn; sndB.setAttribute('aria-pressed', soundOn); sndB.textContent = soundOn ? 'sound on' : 'sound off'; audSrc = null; sound(frames[pos].item); });
    rail.addEventListener('input', function () { setPlaying(false); var k = +rail.value; if (k !== pos) show(k, 'scrub'); });
    paceIn.addEventListener('input', function () { paceTouched = true; if (mode === 'step') pace.fps = +paceIn.value; else pace.hold = +paceIn.value; paceUI(); acc = 0; });
    wireDial(); wireDepth();

    var down = null;   // the stage: edge taps step, a middle tap plays or pauses, a sideways swipe steps
    stage.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, ly: e.clientY, v: false }; });
    stage.addEventListener('pointermove', function (e) {
      var it = cur(); if (!down || !it || it.type !== 'depth') return; var dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.v && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.2) down.v = true;
      if (down.v) { depthT = clamp(depthT + (e.clientY - down.ly) / (stage.getBoundingClientRect().height * .7), 0, 1); down.ly = e.clientY; }
    });
    stage.addEventListener('pointerup', function (e) {
      if (!down) return; var dx = e.clientX - down.x, dy = e.clientY - down.y, vert = down.v; down = null; if (vert) return;
      if (mode === 'present') { setMode(prevMode); return; }
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) { setPlaying(false); step(dx < 0 ? 1 : -1); return; }
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) return;
      var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x < .25) { setPlaying(false); step(-1); } else if (x > .75) { setPlaying(false); step(1); } else setPlaying(!playing);
    });
    stage.addEventListener('pointercancel', function () { down = null; });
    /* pinch out opens the wall of the sheet; the wheel steps item by item and snaps on to the next sheet at the end */
    var pp = {}, pd0 = 0;
    stage.addEventListener('pointerdown', function (e) { pp[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(pp); if (k.length === 2) { down = null; pd0 = Math.hypot(pp[k[0]][0] - pp[k[1]][0], pp[k[0]][1] - pp[k[1]][1]); } });
    stage.addEventListener('pointermove', function (e) {
      if (!pp[e.pointerId]) return; pp[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(pp);
      if (k.length === 2 && pd0) { var d = Math.hypot(pp[k[0]][0] - pp[k[1]][0], pp[k[0]][1] - pp[k[1]][1]); if (d / pd0 < .75) { pd0 = 0; pp = {}; document.dispatchEvent(new CustomEvent('iso-wall', { detail: { open: true } })); } }
    });
    var pend = function (e) { delete pp[e.pointerId]; if (!Object.keys(pp).length) pd0 = 0; };
    stage.addEventListener('pointerup', pend); stage.addEventListener('pointercancel', pend);
    var wacc = 0, wt = 0, wlast = 0;
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (e.ctrlKey) { if (e.deltaY > 8) document.dispatchEvent(new CustomEvent('iso-wall', { detail: { open: true } })); return; }
      wacc += e.deltaY; clearTimeout(wt); wt = setTimeout(function () { wacc = 0; }, 200);
      var now = performance.now(); if (Math.abs(wacc) < 60 || now - wlast < 650) return;
      var d = wacc > 0 ? 1 : -1; wacc = 0; wlast = now; setPlaying(false);
      var n = pos + d;
      if (group.view === 'reels') { if (frames.length > 1 && n >= 0 && n < frames.length) { show(n, 'scrub'); return; } }
      else if (n >= 0 && n < frames.length) { show(n, 'slow'); return; }
      var gi = groups.indexOf(group), ng = groups[gi + d];   // the end of the sheet: snap on to the next one
      if (ng) openGroup(ng.id, d > 0 ? 0 : 99999);
    }, { passive: false });
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && mode === 'present') setMode(prevMode); });
    document.addEventListener('keydown', function (e) {
      if (!root.classList.contains('on')) return;
      if (e.target.isContentEditable) return;
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      var k = e.key;
      if (k === 'ArrowRight') { setPlaying(false); step(1); } else if (k === 'ArrowLeft') { setPlaying(false); step(-1); }
      else if (k === 'ArrowUp') { e.preventDefault(); stepTreatment(1); } else if (k === 'ArrowDown') { e.preventDefault(); stepTreatment(-1); }
      else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPlaying(!playing); }
      else if (k === '[' ) stepDepth(-1); else if (k === ']') stepDepth(1);
      else if (k === 'p') setMode(mode === 'present' ? prevMode : 'present'); else if (k === 't') stepTreatment(1);
      else if (k === 'Escape' && mode === 'present') setMode(prevMode);
    });
    var rz = 0, rw = 0, rh = 0; new ResizeObserver(function (es) { var r = es[0].contentRect; if (Math.abs(r.width - rw) < 1 && Math.abs(r.height - rh) < 1) return; var first = !rw; rw = r.width; rh = r.height; if (first) return; clearTimeout(rz); rz = setTimeout(function () { size(); show(pos, 'scrub'); }, 120); }).observe(stage);
    document.addEventListener('visibilitychange', function () { lastT = performance.now(); });
  }

  /* ---------- start ---------- */
  function liveGroups() {   // the sheets that have something in them, then the two made from the whole library
    var g = (M.groups || []).filter(function (x) { return M.items.some(function (it) { return it.group === x.id && ISOLib.visible(it); }); });
    if (M.items.some(ISOLib.visible)) g.push({ id: 'all', title: 'all', view: 'set', mode: 'watch', hold: 8, treatment: 'original', virtual: 'all', rep: true, filter: true });
    if (ISOLib.cycleItems().length) g.push({ id: 'cycle', title: 'cycle', view: 'set', mode: 'watch', hold: 8, treatment: 'original', virtual: 'cycle', rep: true, filter: true });
    return g;
  }
  function drawTabs() {
    tabsEl.innerHTML = '';
    groups.forEach(function (g) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.id = g.id; b.textContent = g.title || g.id;
      b.setAttribute('aria-current', group && g.id === group.id ? 'true' : 'false');
      b.addEventListener('click', function () { if (group.id !== g.id) { setPlaying(false); openGroup(g.id); } }); tabsEl.appendChild(b);
    });
  }
  function ordUI() { ordB.textContent = ISOLib.data().sequence; ordB.setAttribute('aria-label', 'order: ' + ISOLib.data().sequence + ', next'); }
  function needStats() { var m = ISOLib.data().sequence; return m === 'light' || m === 'colour'; }
  function refresh() {   // the library changed: every part of the player follows at once, without a reload
    if (!M) return;
    M = ISOLib.data(); ordUI();
    var cf = frames[pos], cid = cf && cf.item.id, ci = cf ? cf.i : 0, gid = group && group.id, sameSrc = cf && cf.src, sameTitle = cf && cf.item.title, shown = cf;
    groups = liveGroups();
    if (!groups.length) { frames = []; reels = []; drawTabs(); drawReels(); drawRooms(); railSet(); show0(); return; }
    group = groups.filter(function (g) { return g.id === gid; })[0] || groups[0];
    drawTabs();
    var tok = needStats() ? ISOLib.measure(itemsOf(group)) : null;
    function go() {
      build(); if (!frames.length && roomF !== 'all') { roomF = 'all'; build(); }
      drawRooms();
      var np = -1, ri = -1;
      if (group.view === 'reels' && reels.length) {
        reels.forEach(function (r, k) { if (r.item.id === cid) ri = k; });
        reel = ri >= 0 ? ri : clamp(reel, 0, reels.length - 1); frames = reels[reel].frames;
        if (ri >= 0) frames.forEach(function (f, k) { if (np < 0 && f.i === ci) np = k; });
      } else {
        frames.forEach(function (f, k) { if (np < 0 && f.item.id === cid && f.i === ci) np = k; });
        if (np < 0) frames.forEach(function (f, k) { if (np < 0 && f.item.id === cid) np = k; });
      }
      drawReels(); railSet(); stripItem = null;
      if (np < 0) np = clamp(pos, 0, frames.length - 1);
      var nf = frames[np];
      if (nf && cf && nf.item.id === cid && nf.src === sameSrc && group.id === gid) { pos = np; caption(nf, 'scrub'); rail.value = pos; syncReels(); syncStrip(nf); syncDepthUI(nf.item); paceUI(); }
      else if (nf) { pos = np; show(np, group.id === gid ? 'scrub' : 'slow'); }
      else show0();
    }
    if (tok) tok.then(go); else go();
  }
  function show0() { capT.textContent = ''; capS.textContent = ''; slotEl.classList.remove('on'); [].forEach.call(layers, function (l) { l.classList.remove('on'); }); }
  var ordB = null;
  function wireOrder() {
    ordB = document.createElement('button'); ordB.type = 'button'; ordB.id = 'ord'; trB.parentNode.insertBefore(ordB, trB);
    ordB.addEventListener('click', function () {
      var q = ISOLib.seqs, n = q[(q.indexOf(ISOLib.data().sequence) + 1) % q.length];
      if (n === 'light' || n === 'colour') ISOLib.measure(M.items).then(function () { ISOLib.setSequence(n); }); else ISOLib.setSequence(n);
    });
  }
  function fail(text) { msg.hidden = false; msg.textContent = text; app.classList.add('ready'); }
  ISOLib.load().then(function (m) {
    M = m; if (m.palette) { ink = m.palette.ink || ink; paper = m.palette.paper || paper; inkRGB = hex(ink); paperRGB = hex(paper); }
    T = (m.treatments && m.treatments.length ? m.treatments : [{ id: 'original', label: 'original', kind: 'original' }]).map(prep); T.forEach(function (t) { TD[t.id] = t; });
    var q = params.get('t') || (params.get('tone') === 'two' ? 'twobit' : null); if (q && TD[q]) forceT = q;
    $('line').textContent = m.line || m.title || '';
    groups = liveGroups();
    if (!groups.length) throw 0;
    wireOrder(); ordUI(); drawTabs();
    if (anyAudio()) sndB.hidden = false;
    size(); wire(); lastT = performance.now(); requestAnimationFrame(tick);
    openGroup(params.get('g') || groups[0].id, +params.get('i') || 0, params.get('room'));
    if (!root.classList.contains('on')) setPlaying(false);
    if (params.has('r') && group.view === 'reels') { selectReel(clamp(+params.get('r') || 0, 0, reels.length - 1)); show(clamp(+params.get('i') || 0, 0, frames.length - 1), 'scrub', true); }
    window.ISOPlayer.layer(/[?&]owner=1(?:&|$)/.test(location.search) ? 2 : 0);
    requestAnimationFrame(function () { app.classList.add('ready'); });
    ISOLib.on(function () { refresh(); });
    if (queued) { var q2 = queued; queued = null; window.ISOPlayer.open(q2[0], q2[1]); }
  }).catch(function () { fail('the manifest could not be read. serve this folder over http and reload.'); });

  var queued = null;
  window.ISOPlayer = {
    open: function (g, room) {
      root.hidden = false; root.setAttribute('aria-hidden', 'false'); root.classList.add('on');
      if (!M) { queued = [g || 'photos', room || 'all']; return; }
      setPlaying(false);
      var h = heldFor(g || 'photos', room || 'all'), at = 0;
      openGroup(g || 'photos', 0, room || 'all');
      if (h) { ISOPlayer.showItem(h.item); var k = -1; frames.forEach(function (f, n) { if (k < 0 && f.item.id === h.item && f.i === h.i) k = n; }); if (k >= 0) show(k, 'scrub', true); }
      setPlaying(group.view !== 'reels');
    },
    close: function () { root.classList.remove('on'); root.setAttribute('aria-hidden', 'true'); setPlaying(false); },
    on: function () { return root.classList.contains('on'); },
    refresh: refresh,
    items: function () { return ISOLib.order(itemsOf(group).filter(function (it) { return roomF === 'all' || it.rooms.indexOf(roomF) >= 0; })); },
    pause: function () { setPlaying(false); },
    group: function () { return group; },
    frameNow: function () { return frames[pos] || null; },
    gotoFrame: function (k) { setPlaying(false); show(clamp(k, 0, frames.length - 1), 'scrub'); },
    hold: saveHold,
    setPace: function (v) { v = clamp(v, 0, 1); paceTouched = true; pace.hold = Math.round(20 - 17 * v); pace.fps = Math.round(1 + 11 * v); acc = 0; paceUI(); },
    pace: function () { return mode === 'step' ? (pace.fps - 1) / 11 : (20 - pace.hold) / 17; },
    layer: function (n) { if (n == null) return +(app.dataset.layer || 0); app.dataset.layer = String(n); app.classList.toggle('simple', n < 1); app.classList.toggle('more', n >= 1); app.classList.toggle('all', n >= 2); document.dispatchEvent(new CustomEvent('iso-layer', { detail: { layer: n } })); },
    view: function () { return { group: group && group.id, room: roomF, item: frames[pos] ? frames[pos].item.id : null, frame: pos, frames: frames.length, reels: reels.length }; },
    showItem: function (id) { var k = -1; frames.forEach(function (f, n) { if (k < 0 && f.item.id === id) k = n; }); if (k < 0) return false; if (group.view === 'reels') { var r = -1; reels.forEach(function (x, n) { if (x.item.id === id) r = n; }); if (r >= 0) selectReel(r); else return false; } else { setPlaying(false); show(k, 'scrub'); } return true; },
    openSheet: function (id) { if (group && group.id === id) return; setPlaying(false); openGroup(id); }
  };
})();
