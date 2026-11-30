/* field rooms · standalone player.
   The behaviour follows the site's archive player: one frame at a time, two layers that dissolve into each other,
   a rail that scrubs the whole set, a tap on the left or right edge to step and one in the middle to play or pause,
   watch (each frame holds, then the next fades in), step (stop-motion for a clip's frames) and present (nothing on
   screen but the frame). Everything it shows comes from manifest.json. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var app = $('app'), stage = $('stage'), layers = [].slice.call(stage.querySelectorAll('.layer')), slotEl = $('slot'),
      tabsEl = $('tabs'), reelsEl = $('reels'), capEl = document.querySelector('.cap'), capT = $('cap-t'), capS = $('cap-s'),
      rail = $('rail'), paceIn = $('pace'), paceL = $('pace-l'), playB = document.querySelector('[data-a="play"]'),
      toneB = $('tone'), sndB = $('snd'), msg = $('msg');
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var params = new URLSearchParams(location.search);

  var M, ink = '#0e0d0b', paper = '#ebe3d1', inkRGB = [14, 13, 11], paperRGB = [235, 227, 209];
  var groups = [], group = null, reels = [], reel = 0, frames = [];
  var pos = 0, top = 0, mode = 'watch', prevMode = 'watch', playing = false, acc = 0, lastT = 0, tone = 'colour', token = 0;
  var pace = { hold: 9, fps: 6 }, viewW = 0, viewH = 0, dpr = 1, noiseT = 0, noiseLive = false, capT0 = 0;

  /* ---------- manifest ---------- */
  function hex(h) { h = String(h).replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function expand(it) {   // an item's frames: a src pattern with a count, or a list of srcs
    var out = [], n;
    if (Array.isArray(it.frames)) out = it.frames.slice();
    else if (it.src && it.frames > 1) {
      for (n = 1; n <= it.frames; n++) out.push(it.src.replace(/\{(n+)\}/, function (m, d) { var s = String(n); while (s.length < d.length) s = '0' + s; return s; }));
    } else if (it.src) out = [it.src];
    return out;
  }
  function framesOf(it, k, count) {   // one item -> the frames the player steps through
    var srcs = expand(it);
    if (!srcs.length) return [{ item: it, src: null, i: 0, n: 1, k: k, count: count }];
    return srcs.map(function (s, i) { return { item: it, src: s, i: i, n: srcs.length, k: k, count: count }; });
  }
  function build() {
    var items = M.items.filter(function (it) { return it.group === group.id; });
    reels = []; frames = [];
    if (group.view === 'reels') {
      reels = items.map(function (it, k) { return { item: it, frames: framesOf(it, k, items.length) }; });
      reel = clamp(reel, 0, reels.length - 1); frames = reels[reel] ? reels[reel].frames : [];
    } else {
      items.forEach(function (it, k) { frames = frames.concat(framesOf(it, k, items.length)); });
    }
  }

  /* ---------- images ---------- */
  var imgs = {};
  function load(src) {
    if (!src) return Promise.resolve(null);
    if (!imgs[src]) imgs[src] = new Promise(function (res) { var im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; });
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
  var toneCache = {}, toneKeys = [];
  function cellSize() { return Math.max(2, Math.round(dpr * 1.5)); }
  function twoTone(im, r, cell, key) {   // two tones only: levels stretched, then an ordered dither into ink and paper
    if (toneCache[key]) return toneCache[key];
    var w = Math.max(1, Math.round(r.dw / cell)), h = Math.max(1, Math.round(r.dh / cell));
    var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(im, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h), p = d.data, Y = new Float32Array(w * h), hist = new Uint32Array(256), i, j;
    for (i = 0, j = 0; i < p.length; i += 4, j++) { var y = .2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2]; Y[j] = y; hist[y | 0]++; }
    var lo = 0, hi = 255, a = 0, tot = w * h;
    for (i = 0; i < 256; i++) { a += hist[i]; if (a >= tot * .02) { lo = i; break; } }
    a = 0; for (i = 255; i >= 0; i--) { a += hist[i]; if (a >= tot * .02) { hi = i; break; } }
    if (hi - lo < 24) { lo = Math.max(0, lo - 12); hi = Math.min(255, hi + 12); }
    for (j = 0, i = 0; j < Y.length; j++, i += 4) {
      var px = j % w, py = (j / w) | 0, v = Math.pow(clamp((Y[j] - lo) / (hi - lo), 0, 1), .92), on = v > (BAYER[py & 7][px & 7] + .5) / 64, rgb = on ? paperRGB : inkRGB;
      p[i] = rgb[0]; p[i + 1] = rgb[1]; p[i + 2] = rgb[2]; p[i + 3] = 255;
    }
    x.putImageData(d, 0, 0); toneCache[key] = c; toneKeys.push(key); if (toneKeys.length > 48) delete toneCache[toneKeys.shift()];
    return c;
  }
  var grainC = null;
  function grain(ctx, W, H, density, cell) {   // a field of single-cell specks: paper on ink, drawn small and scaled up unsmoothed
    var cols = Math.ceil(W / cell), rows = Math.ceil(H / cell), two = tone === 'two', i, k;
    if (!grainC) grainC = document.createElement('canvas');
    if (grainC.width !== cols || grainC.height !== rows) { grainC.width = cols; grainC.height = rows; }
    var g = grainC.getContext('2d'), d = g.createImageData(cols, rows), p = d.data, a = two ? 1 : .55;
    var sp = [Math.round(inkRGB[0] + (paperRGB[0] - inkRGB[0]) * a), Math.round(inkRGB[1] + (paperRGB[1] - inkRGB[1]) * a), Math.round(inkRGB[2] + (paperRGB[2] - inkRGB[2]) * a)];
    for (i = 0, k = 0; k < cols * rows; k++, i += 4) { var on = Math.random() < density, c = on ? sp : inkRGB; p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255; }
    g.putImageData(d, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(grainC, 0, 0, cols, rows, 0, 0, cols * cell, rows * cell);
  }
  function paint(canvas, f, im) {   // draws one frame into a layer; returns true if it is a live grain
    var ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, cell = cellSize(), it = f.item;
    ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = true;
    if (!im) {
      var live = it.visual === 'grain';
      grain(ctx, W, H, live ? .13 : .05, cell); return live;
    }
    var fit = it.fit || (it.type === 'room' ? 'cover' : 'contain'), r = fitRect(im.naturalWidth, im.naturalHeight, W, H, fit);
    if (tone === 'two') {
      try {
        var c = twoTone(im, r, cell, f.src + '|' + W + 'x' + H + '|' + fit + '|' + paper + ink + '|' + cell);
        ctx.imageSmoothingEnabled = false; ctx.drawImage(c, 0, 0, c.width, c.height, r.dx, r.dy, r.dw, r.dh); return false;
      } catch (e) { ctx.imageSmoothingEnabled = true; }
    }
    ctx.drawImage(im, r.sx, r.sy, r.sw, r.sh, r.dx, r.dy, r.dw, r.dh);
    return false;
  }
  function size() {
    var b = stage.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.round(b.width * dpr); viewH = Math.round(b.height * dpr);
    layers.forEach(function (l) { if (l.width !== viewW || l.height !== viewH) { l.width = viewW; l.height = viewH; } });
  }

  /* ---------- showing a frame ---------- */
  function fadeFor(kind) { return reduced ? 300 : kind === 'slow' ? 2200 : kind === 'step' ? Math.min(220, 700 / pace.fps) : 260; }
  function show(k, kind, first) {
    pos = clamp(k, 0, frames.length - 1); var f = frames[pos], my = ++token; if (!f) return;
    kind = kind || 'scrub'; acc = 0;
    var fade = first ? 1600 : fadeFor(kind); document.documentElement.style.setProperty('--fade', fade + 'ms');
    load(f.src).then(function (im) {
      if (my !== token) return;
      if (viewW !== Math.round(stage.getBoundingClientRect().width * dpr)) size();
      var front = layers[top], back = layers[1 - top];
      back.classList.add('reset'); back.classList.remove('drift'); void back.offsetWidth;
      noiseLive = paint(back, f, im);
      back.classList.remove('reset'); void back.offsetWidth;
      var live = f.item.type === 'room' && im && !reduced; back.classList.toggle('drift', live);
      back.classList.add('on'); front.classList.remove('on'); top = 1 - top;
      var isSlot = !im; slotEl.classList.toggle('on', isSlot);
      if (isSlot) slotEl.firstElementChild.textContent = f.item.slot || (f.src ? 'missing: ' + f.src : 'to come');
      caption(f, kind);
      rail.value = pos;
      sound(f.item);
    });
    preload(pos + 1, group.view === 'reels' ? 4 : 1);
  }
  function tc(f) { var r = f.item.rate; if (!r) return ''; var s = Math.floor(f.i / r); return ' · ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function caption(f, kind) {
    var it = f.item, sub = [];
    if (group.view === 'reels') { if (f.n > 1) sub.push('frame ' + (f.i + 1) + ' / ' + f.n + tc(f)); else sub.push(it.type === 'placeholder' ? 'placeholder' : 'still'); }
    else sub.push((f.k + 1) + ' / ' + f.count);
    if (f.n > 1 && group.view !== 'reels') sub.push('frame ' + (f.i + 1) + ' / ' + f.n);
    if (it.note) sub.push(it.note);
    if (it.slot && group.view !== 'reels') sub.push(it.slot);
    var apply = function () { capT.textContent = it.title || ''; capS.textContent = sub.join(' · '); capEl.classList.remove('out'); };
    var same = capT.textContent === (it.title || '');
    if (kind === 'slow' && !same) { capEl.classList.add('out'); clearTimeout(capT0); capT0 = setTimeout(apply, 700); } else { clearTimeout(capT0); apply(); }
  }

  /* ---------- sound: only if the manifest gives an item an audio src ---------- */
  var aud = null, audSrc = null, soundOn = false;
  function ramp(a, to, ms, done) {
    var from = a.volume, t0 = performance.now();
    (function step(t) { var k = clamp((t - t0) / ms, 0, 1), e = k * k * (3 - 2 * k); a.volume = from + (to - from) * e; if (k < 1) requestAnimationFrame(step); else if (done) done(); })(t0);
  }
  function sound(it) {
    var want = soundOn && it.audio ? it.audio : null; if (want === audSrc) return; audSrc = want;
    var old = aud; aud = null;
    if (old) ramp(old, 0, 2500, function () { old.pause(); });
    if (want) { var a = new Audio(want); a.loop = true; a.volume = 0; aud = a; a.play().then(function () { ramp(a, .8, 3000); }).catch(function () {}); }
  }
  function anyAudio() { return M.items.some(function (it) { return it.audio; }); }

  /* ---------- controls ---------- */
  function setPlaying(v) { playing = !!v; acc = 0; lastT = performance.now(); playB.textContent = playing ? 'pause' : 'play'; }
  function step(d, kind) { if (!frames.length) return; var n = pos + d; if (n < 0 || n >= frames.length) { if (group.view === 'reels') n = (n + frames.length) % frames.length; else n = clamp(n, 0, frames.length - 1); } show(n, kind || 'scrub'); }
  function paceUI() {
    var w = mode === 'step';
    paceIn.min = w ? 1 : 3; paceIn.max = w ? 12 : 20; paceIn.step = 1; paceIn.value = w ? pace.fps : pace.hold;
    paceL.textContent = w ? pace.fps + ' frames a second' : pace.hold + ' s a frame';
  }
  function setMode(m) {
    if (m === 'present') { prevMode = mode === 'present' ? prevMode : mode; document.body.classList.add('present'); mode = 'present'; setPlaying(true); try { var e = document.documentElement; if (e.requestFullscreen) e.requestFullscreen().catch(function () {}); } catch (x) {} syncModes(); return; }
    document.body.classList.remove('present'); try { if (document.fullscreenElement) document.exitFullscreen(); } catch (x) {}
    mode = m; if (m !== 'present') setPlaying(true); paceUI(); syncModes();
  }
  function syncModes() { [].forEach.call(document.querySelectorAll('[data-m]'), function (b) { b.setAttribute('aria-pressed', b.dataset.m === mode ? 'true' : 'false'); }); }
  function setTone(t) {
    tone = t; document.body.classList.toggle('two', t === 'two'); toneB.setAttribute('aria-pressed', t === 'two' ? 'true' : 'false'); store.set('iso-tone', t);
    if (frames.length) show(pos, 'scrub');
  }
  function drawReels() {
    reelsEl.innerHTML = ''; reelsEl.hidden = group.view !== 'reels'; if (reelsEl.hidden) return;
    reels.forEach(function (r, k) {
      var b = document.createElement('button'), first = r.frames[0]; b.type = 'button'; b.setAttribute('aria-label', r.item.title);
      if (first.src) { var im = document.createElement('img'); im.src = first.src; im.alt = ''; im.loading = 'lazy'; b.appendChild(im); } else { b.className = 'ph'; b.textContent = '—'; }
      b.title = r.item.title; b.addEventListener('click', function () { selectReel(k); }); reelsEl.appendChild(b);
    });
    syncReels();
  }
  function syncReels() { [].forEach.call(reelsEl.children, function (b, k) { b.setAttribute('aria-current', k === reel ? 'true' : 'false'); }); }
  function selectReel(k) { reel = k; frames = reels[k].frames; syncReels(); railSet(); preload(0, frames.length); setPlaying(false); show(0, 'scrub'); }
  function railSet() { rail.max = Math.max(0, frames.length - 1); rail.disabled = frames.length < 2; }
  function openGroup(id, at) {
    var g = groups.filter(function (x) { return x.id === id; })[0] || groups[0]; group = g; reel = 0; build();
    [].forEach.call(tabsEl.children, function (b) { b.setAttribute('aria-current', b.dataset.id === g.id ? 'true' : 'false'); });
    pace.hold = g.hold || pace.hold; pace.fps = g.fps || pace.fps; drawReels(); railSet();
    mode = g.mode === 'step' ? 'step' : 'watch'; document.body.classList.remove('present'); paceUI(); syncModes();
    show(clamp(at || 0, 0, frames.length - 1), 'slow', true);
    setPlaying(group.view !== 'reels' && !params.has('pause'));
    preload(1, 2);
  }

  /* ---------- the clock ---------- */
  function tick(t) {
    requestAnimationFrame(tick); var dt = Math.min(.25, (t - lastT) / 1000); lastT = t;
    if (document.hidden) return;
    if (playing && frames.length > 1) {
      acc += dt; var per = mode === 'step' ? 1 / pace.fps : pace.hold;
      if (acc >= per) {
        if (pos >= frames.length - 1) {
          if (mode === 'step' || group.view === 'reels') show(0, 'step');
          else { setPlaying(false); }
        } else show(pos + 1, mode === 'step' ? 'step' : 'slow');
      }
    }
    if (noiseLive && t - noiseT > 120) {   // a live grain drifts slowly, redrawn in place
      noiseT = t; var l = layers[top]; paint(l, frames[pos], null);
    }
  }

  /* ---------- wiring ---------- */
  function wire() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'prev') { setPlaying(false); step(-1); }
      else if (b.dataset.a === 'next') { setPlaying(false); step(1); }
      else if (b.dataset.a === 'play') { if (!playing && pos >= frames.length - 1 && group.view !== 'reels') show(0, 'slow'); setPlaying(!playing); }
      else if (b.dataset.m) { if (b.dataset.m === mode) return; setMode(b.dataset.m); }
    });
    toneB.addEventListener('click', function () { setTone(tone === 'two' ? 'colour' : 'two'); });
    sndB.addEventListener('click', function () { soundOn = !soundOn; sndB.setAttribute('aria-pressed', soundOn); sndB.textContent = soundOn ? 'sound on' : 'sound off'; audSrc = null; sound(frames[pos].item); });
    rail.addEventListener('input', function () { setPlaying(false); var k = +rail.value; if (k !== pos) show(k, 'scrub'); });
    paceIn.addEventListener('input', function () { if (mode === 'step') pace.fps = +paceIn.value; else pace.hold = +paceIn.value; paceUI(); acc = 0; });

    var down = null;   // the stage: edge taps step, a middle tap plays or pauses, a sideways swipe steps
    stage.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    stage.addEventListener('pointerup', function (e) {
      if (!down) return; var dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
      if (mode === 'present') { setMode(prevMode); return; }
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) { setPlaying(false); step(dx < 0 ? 1 : -1); return; }
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) return;
      var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x < .25) { setPlaying(false); step(-1); } else if (x > .75) { setPlaying(false); step(1); } else setPlaying(!playing);
    });
    stage.addEventListener('pointercancel', function () { down = null; });
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && mode === 'present') setMode(prevMode); });
    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      var k = e.key;
      if (k === 'ArrowRight') { setPlaying(false); step(1); } else if (k === 'ArrowLeft') { setPlaying(false); step(-1); }
      else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPlaying(!playing); }
      else if (k === 'p') setMode(mode === 'present' ? prevMode : 'present'); else if (k === 't') setTone(tone === 'two' ? 'colour' : 'two');
      else if (k === 'Escape' && mode === 'present') setMode(prevMode);
    });
    var rz = 0, rw = 0, rh = 0; new ResizeObserver(function (es) { var r = es[0].contentRect; if (Math.abs(r.width - rw) < 1 && Math.abs(r.height - rh) < 1) return; var first = !rw; rw = r.width; rh = r.height; if (first) return; clearTimeout(rz); rz = setTimeout(function () { size(); show(pos, 'scrub'); }, 120); }).observe(stage);
    document.addEventListener('visibilitychange', function () { lastT = performance.now(); });
  }

  /* ---------- start ---------- */
  function fail(text) { msg.hidden = false; msg.textContent = text; app.classList.add('ready'); }
  fetch('manifest.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (m) {
    M = m; if (m.palette) { ink = m.palette.ink || ink; paper = m.palette.paper || paper; inkRGB = hex(ink); paperRGB = hex(paper); document.documentElement.style.setProperty('--ink', ink); document.documentElement.style.setProperty('--paper', paper); }
    $('line').textContent = m.line || m.title || ''; document.title = (m.title || 'field rooms') + ' · concept preview';
    groups = (m.groups || []).filter(function (g) { return m.items.some(function (it) { return it.group === g.id; }); });
    if (!groups.length) throw 0;
    groups.forEach(function (g) { var b = document.createElement('button'); b.type = 'button'; b.dataset.id = g.id; b.textContent = g.title || g.id; b.addEventListener('click', function () { if (group !== g) { setPlaying(false); openGroup(g.id); } }); tabsEl.appendChild(b); });
    if (anyAudio()) sndB.hidden = false;
    tone = params.get('tone') === 'two' || (!params.has('tone') && store.get('iso-tone') === 'two') ? 'two' : 'colour';
    document.body.classList.toggle('two', tone === 'two'); toneB.setAttribute('aria-pressed', tone === 'two' ? 'true' : 'false');
    size(); wire(); lastT = performance.now(); requestAnimationFrame(tick);
    openGroup(params.get('g') || groups[0].id, +params.get('i') || 0);
    if (params.has('r') && group.view === 'reels') selectReel(clamp(+params.get('r') || 0, 0, reels.length - 1)), show(clamp(+params.get('i') || 0, 0, frames.length - 1), 'scrub', true);
    requestAnimationFrame(function () { app.classList.add('ready'); });
  }).catch(function () { fail('the manifest could not be read. serve this folder over http and reload.'); });
})();
