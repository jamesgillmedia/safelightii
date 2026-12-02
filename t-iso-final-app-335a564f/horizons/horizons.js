/* SSIB Horizons Photo Lab · self-contained (horizons/horizons.js + horizons/horizons.css + horizons/data.js + horizons/img/).
   RECREATED, not copied: it is built on the idea of Gill's earlier photo lab (/workspace/gs-photo-lab/photo-lab/js/horizon.js, the "Horizon + contact sheet"):
   every photograph on one line of light, darkest to brightest (or round the colour wheel), measured from the pictures; the contact sheet is the same set,
   numbered, in the same order; the standing print has its reflection under the line; hearts are kept on this device.
   Media: ONLY the ISO project's own pictures (the site's room photographs, the film-chapter landscape, three stills from the art cuts). Nothing else.
   It is a layer ON the page (zooms up out of the horizon strip in the project sheet), like the reel. Config: window.HZ_PHOTOS (data.js). */
(function () {
  'use strict';
  var P = window.HZ_PHOTOS || [], mount = document.getElementById('hz-mount');
  if (!P.length || !mount) return;
  var $ = function (s, r) { return (r || document).querySelector(s); }, EASE = 'cubic-bezier(.2,.8,.2,1)';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KEY = 'ssib-hz-hearts', BASE = (function () { var s = document.currentScript; return s ? s.src.replace(/horizons\.js.*$/, '') : 'horizons/'; })();
  var mode = 'light', L = [], pos = 0, target = 0, raf = 0, opened = false, root, W = 0, H = 0, els = [], hearts = {}, favOnly = false, drag = null, lastFocus = null;
  try { hearts = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { hearts = {}; }
  function saveH() { try { localStorage.setItem(KEY, JSON.stringify(hearts)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return ('0' + n).slice(-2); }
  function order() {
    var cur = L[Math.round(pos)];
    L = P.filter(function (p) { return !favOnly || hearts[p.f]; });
    if (mode === 'light') L.sort(function (a, b) { return a.lum - b.lum; });
    else L.sort(function (a, b) { var ga = a.sat < .06, gb = b.sat < .06; if (ga !== gb) return ga ? 1 : -1; if (ga) return a.lum - b.lum; return ((a.hue + .92) % 1) - ((b.hue + .92) % 1); });
    var k = cur ? L.indexOf(cur) : -1; pos = target = k < 0 ? Math.min(Math.max(0, Math.round(pos)), Math.max(0, L.length - 1)) : k;
  }
  /* ---------- embedded horizon strip in the project sheet ---------- */
  var emb = document.createElement('div');
  emb.className = 'hze'; emb.tabIndex = 0; emb.setAttribute('role', 'button');
  emb.setAttribute('aria-label', 'Open the Horizons Photo Lab. Every picture stands on one line of light, darkest to lightest.');
  mount.appendChild(emb);
  function buildEmbed() {
    var h = emb.clientHeight || 120, w = emb.clientWidth || 300, S = P.slice().sort(function (a, b) { return a.lum - b.lum; }), n = S.length, html = '<i class="ln"></i>';
    var gap = Math.max(2, w * .01), pw = (w - 12 - gap * (n - 1)) / n, ph = h * .5, x = 6;
    S.forEach(function (p) {
      html += '<div class="pr" style="left:' + x + 'px;width:' + pw + 'px;height:' + ph + 'px;background-image:url(' + BASE + 'img/' + p.f + ')"></div>' +
        '<div class="rf" style="left:' + x + 'px;width:' + pw + 'px;height:' + ph + 'px;background-image:url(' + BASE + 'img/' + p.f + ')"></div>';
      x += pw + gap;
    });
    emb.innerHTML = html;
  }
  buildEmbed(); setTimeout(buildEmbed, 400); addEventListener('resize', buildEmbed);

  /* ---------- the layer ---------- */
  function ensure() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'hz'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Horizons Photo Lab');
    root.innerHTML =
      '<div class="hz-grid" aria-hidden="true"></div>' +
      '<div class="hz-top"><button class="hz-chip hz-caps" data-a="back" aria-label="Back to the page">‹ back</button><span class="hz-sp"></span>' +
        '<button class="hz-chip hz-caps" data-a="sort">by light</button><button class="hz-chip hz-caps" data-a="view" aria-pressed="false">sheet</button>' +
        '<button class="hz-chip hz-caps" data-a="favs" aria-pressed="false">♥ <span class="n">0</span></button><button class="hz-chip hz-caps" data-a="tune" aria-expanded="false" aria-controls="hz-tune">tune</button></div>' +
      '<div class="hz-tune" id="hz-tune" role="group" aria-label="Live tune"></div>' +
      '<div class="hz-pics">' +
      '<div class="hz-st" tabindex="0" aria-label="The horizon. Slide sideways to move along the line; tap a print to pick it; tap the standing print for the whole picture."><i class="hz-ln"></i><span class="hz-e hz-caps e0"></span><span class="hz-e hz-caps e1"></span></div>' +
      '<div class="hz-sheet"><div class="hz-gr"></div></div>' +
      '<div class="hz-bot"><div class="hz-info"><div class="hz-caps n"></div><div class="t"></div></div>' +
        '<button class="hz-heart" data-a="heart" aria-pressed="false" aria-label="Heart this picture"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.5 3 12 3 8.8 3 6.2 5 4.3 7.4 4.3c1.9 0 3.5 1 4.6 2.7 1.1-1.7 2.7-2.7 4.6-2.7C19 4.3 21 6.2 21 8.8 21 12 19 15.5 12 21z"/></svg></button></div>' +
      '<div class="hz-full" role="dialog" aria-label="The whole picture">' +
        '<div class="hz-full-top"><button class="hz-chip hz-caps" data-a="closefull" aria-label="Back to the horizon">‹ back</button></div>' +
        '<div class="hz-full-pic"><img alt=""></div>' +
        '<div class="hz-full-rail" aria-label="Pictures, along the bottom"></div></div></div>';
    document.body.appendChild(root);
    var tp = $('.hz-tune', root), th = '';
    [['t-dith', 'dither'], ['t-fleck', 'flecks'], ['t-grid', 'grid'], ['t-text', 'text']].forEach(function (p) {
      var s = document.getElementById(p[0]); if (!s) return;
      th += '<label><span>' + p[1] + '</span><input type="range" data-page="' + p[0] + '" min="' + s.min + '" max="' + s.max + '" value="' + s.value + '" aria-label="' + p[1] + '"></label>';
    });
    th += '<div class="sep"></div><label><span>exposure</span><input type="range" data-h="ex" min="-100" max="100" value="0" aria-label="Exposure of the prints, view only"></label>' +
      '<label><span>spread</span><input type="range" data-h="sp" min="60" max="160" value="100" aria-label="Spacing along the line"></label>' +
      '<div class="tn">Live. Nothing is saved. Exposure only changes the view; the pictures keep their own colours.</div>';
    tp.innerHTML = th;
    // prints
    var st = $('.hz-st', root);
    P.forEach(function (p) {
      var d = document.createElement('div'); d.className = 'hz-p'; d.setAttribute('data-f', p.f);
      d.innerHTML = '<img alt="' + esc(p.t) + '" src="' + BASE + 'img/' + p.f + '" draggable="false"><div class="rf"><img alt="" src="' + BASE + 'img/' + p.f + '"></div>';
      st.appendChild(d); els.push(d);
    });
    var gr = $('.hz-gr', root);
    P.forEach(function (p) {
      var b = document.createElement('button'); b.className = 'hz-c'; b.setAttribute('data-f', p.f); b.setAttribute('aria-label', p.t);
      b.innerHTML = '<img alt="" loading="lazy" src="' + BASE + 'img/' + p.f + '"><b></b>';
      gr.appendChild(b);
    });
    wire();
  }
  var SP = 1;
  function geom() {
    var land = innerWidth >= innerHeight, st = document.getElementById('stage');
    root.classList.toggle('land', land);
    var r = { left: 0, top: 0, width: innerWidth, height: innerHeight };
    root.style.left = r.left + 'px'; root.style.top = r.top + 'px'; root.style.width = r.width + 'px'; root.style.height = r.height + 'px';
    var s = $('.hz-st', root); W = s.clientWidth; H = s.clientHeight;
    var ln = $('.hz-ln', root); ln.style.top = Math.round(H * .66) + 'px';
    var e0 = $('.e0', root), e1 = $('.e1', root); e0.style.left = '12px'; e1.style.right = '12px'; e0.style.top = e1.style.top = Math.round(H * .66 + 8) + 'px';
  }
  function layout() {
    var HY = H * .66, Hs = Math.min(HY - 14, H * .5), cx = W / 2, n = L.length, gap = 12 * SP;
    var fi = {}; L.forEach(function (p, i) { fi[p.f] = i; });
    var dims = L.map(function (p, i) {
      var ad = Math.abs(i - pos), asp = p.w / p.h, sc = 1 - Math.min(1, ad) * .62, ht = Hs * sc, wd = ht * asp, maxw = W * (ad < .5 ? .8 : .42);
      if (wd > maxw) { wd = maxw; ht = wd / asp; }
      return { w: wd, h: ht };
    });
    var S = [], acc = 0;                                  // slot centres: prints stand side by side, never overlapping
    dims.forEach(function (d, i) { S.push(acc + d.w / 2); acc += d.w + gap; });
    var f0 = Math.max(0, Math.min(n - 1, Math.floor(pos))), f1 = Math.min(n - 1, f0 + 1), fr = pos - f0;
    var Sp = n ? S[f0] + (S[f1] - S[f0]) * fr : 0;
    els.forEach(function (el, k) {
      var f = el.getAttribute('data-f'), i = fi[f];
      if (i === undefined) { el.style.display = 'none'; return; }
      var d = i - pos, ad = Math.abs(d);
      if (ad > 7.5) { el.style.display = 'none'; return; }
      var x = cx + (S[i] - Sp) * (1 + (ad < 1 ? 0 : 0));
      el.style.display = ''; el.style.width = dims[i].w + 'px'; el.style.height = dims[i].h + 'px';
      el.style.transform = 'translate3d(' + (x - dims[i].w / 2).toFixed(1) + 'px,' + (HY - dims[i].h).toFixed(1) + 'px,0)';
      el.style.opacity = ad < 1 ? 1 - ad * .25 : Math.max(0, .75 - (ad - 1) * .12);
      el.style.zIndex = 100 - Math.round(ad * 10);
      el.classList.toggle('fav', !!hearts[f]);
    });
  }
  function ui() {
    var p = L[Math.round(pos)];
    $('.hz-bot .n', root).textContent = L.length ? pad(Math.round(pos) + 1) + ' / ' + pad(L.length) : '';
    $('.hz-bot .t', root).textContent = p ? p.t : 'no hearts yet';
    var hb = $('.hz-heart', root); hb.setAttribute('aria-pressed', p ? !!hearts[p.f] : false); hb.disabled = !p;
    $('.hz-top .n', root).textContent = Object.keys(hearts).length;
    $('.e0', root).textContent = mode === 'light' ? 'darker' : 'warm'; $('.e1', root).textContent = mode === 'light' ? 'lighter' : 'greys';
    $('[data-a=sort]', root).textContent = mode === 'light' ? 'by light' : 'by colour';
    var fi = {}; L.forEach(function (q, i) { fi[q.f] = i; });
    root.querySelectorAll('.hz-c').forEach(function (b) {
      var f = b.getAttribute('data-f'), i = fi[f];
      b.style.display = i === undefined ? 'none' : ''; b.style.order = i === undefined ? 999 : i;
      if (i !== undefined) { $('b', b).textContent = pad(i + 1); b.classList.toggle('cur', i === Math.round(pos)); b.classList.toggle('fav', !!hearts[f]); }
    });
  }
  function loop() {
    raf = 0; if (!opened) return;
    var d = target - pos;
    if (Math.abs(d) > .002) { pos += d * (reduce ? 1 : .16); if (Math.abs(target - pos) < .002) pos = target; }
    layout(); var r = Math.round(pos); if (r !== loop.r) { loop.r = r; ui(); }
    raf = requestAnimationFrame(loop);
  }
  function setTarget(v) { target = Math.min(L.length - 1, Math.max(0, v)); }
  function wire() {
    var st = $('.hz-st', root);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'), c = e.target.closest('.hz-c');
      if (c) { var i = L.findIndex(function (p) { return p.f === c.getAttribute('data-f'); }); if (i >= 0) { pos = target = i; root.classList.remove('sheetv'); $('[data-a=view]', root).setAttribute('aria-pressed', 'false'); $('[data-a=view]', root).textContent = 'sheet'; ui(); layout(); } return; }
      if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'back') close();
      else if (a === 'sort') { mode = mode === 'light' ? 'colour' : 'light'; order(); ui(); layout(); }
      else if (a === 'view') { var on = !root.classList.contains('sheetv'); root.classList.toggle('sheetv', on); b.setAttribute('aria-pressed', on); b.textContent = on ? 'horizon' : 'sheet'; ui(); }
      else if (a === 'favs') { favOnly = !favOnly; b.setAttribute('aria-pressed', favOnly); order(); ui(); layout(); }
      else if (a === 'heart') toggleHeart();
      else if (a === 'tune') { var o = !$('.hz-tune', root).classList.contains('open'); $('.hz-tune', root).classList.toggle('open', o); b.setAttribute('aria-expanded', o); }
      else if (a === 'closefull') $('.hz-full', root).classList.remove('on');
    });
    $('.hz-tune', root).addEventListener('input', function (e) {
      var inp = e.target, pg = inp.getAttribute('data-page'), h = inp.getAttribute('data-h');
      if (pg) { var s = document.getElementById(pg); s.value = inp.value; s.dispatchEvent(new Event('input', { bubbles: true })); if (pg === 't-grid') root.style.setProperty('--gk', (inp.value / 55).toFixed(2)); if (pg === 't-text') root.style.fontSize = (inp.value / 100) + 'em'; }
      else if (h === 'ex') { var box = root.querySelector('.hz-pics') || root; box.style.setProperty('--ex', (1 + inp.value / 160).toFixed(3)); }
      else if (h === 'sp') { SP = inp.value / 100; layout(); }
    });
    // slide along the line; tap a print to pick it, tap the standing print for the whole picture
    st.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { x: e.clientX, y: e.clientY, p0: target, moved: false, t: e.target }; });
    addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 7) drag.moved = true;
      if (drag.moved) { target = Math.min(L.length - 1, Math.max(0, drag.p0 - dx / (W * .22))); if (reduce) pos = target; }
    });
    addEventListener('pointerup', function (e) {
      if (!drag) return; var d = drag; drag = null;
      if (d.moved) { target = Math.round(target); return; }
      var el = document.elementFromPoint(e.clientX, e.clientY), pr = el && el.closest && el.closest('.hz-p');
      if (!pr) return; var f = pr.getAttribute('data-f'), i = L.findIndex(function (p) { return p.f === f; });
      if (i < 0) return;
      if (i === Math.round(pos)) openFull(i);
      else target = i;
    });
    st.addEventListener('wheel', function (e) { e.preventDefault(); var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (e.deltaMode === 1) d *= 32; setTarget(target + d / 160); clearTimeout(wheel.t); wheel.t = setTimeout(function () { target = Math.round(target); }, 140); }, { passive: false });
    function wheel() {}
    document.addEventListener('keydown', function (e) {
      if (!opened || e.target.closest('input')) return;
      if (e.key === 'Escape') { e.preventDefault(); var fu = $('.hz-full', root); if (fu.classList.contains('on')) fu.classList.remove('on'); else close(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setTarget(Math.round(target) + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setTarget(Math.round(target) - 1); }
      else if ((e.key === 'h' || e.key === 'H') && !e.target.closest('button')) toggleHeart();
    });
    addEventListener('resize', function () { if (opened) { geom(); layout(); } });
  }

  function fillRail(curF) {
    var rail = $('.hz-full-rail', root); if (!rail) return;
    rail.innerHTML = '';
    L.forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button'; if (p.f === curF) b.className = 'on';
      b.setAttribute('aria-label', p.t);
      b.innerHTML = '<img alt="" src="' + BASE + 'img/' + p.f + '">';
      b.addEventListener('click', function () { pos = target = i; ui(); layout(); openFull(i); });
      rail.appendChild(b);
    });
    var on = rail.querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function openFull(i) {
    var p = L[i]; if (!p) return;
    var tp = $('.hz-tune', root), tb = $('[data-a=tune]', root);
    if (tp) tp.classList.remove('open');
    if (tb) tb.setAttribute('aria-expanded', 'false');
    var fu = $('.hz-full', root);
    $('.hz-full-pic img', fu).src = BASE + 'img/' + p.f;
    $('.hz-full-pic img', fu).alt = p.t;
    fillRail(p.f);
    fu.classList.add('on');
  }
  function toggleHeart() {

    var p = L[Math.round(pos)]; if (!p) return;
    if (hearts[p.f]) delete hearts[p.f]; else hearts[p.f] = 1;
    saveH(); ui(); layout();
  }
  function open(from, startAt) {
    ensure(); if (opened) return; lastFocus = document.activeElement; opened = true;
    root.hidden = false; geom(); order();
    if (startAt) { var k = L.findIndex(function (p) { return p.f === startAt; }); if (k >= 0) pos = target = k; }
    else { pos = target = Math.floor((L.length - 1) / 2); }
    if (!reduce && from && root.animate) {
      var R = root.getBoundingClientRect();
      root.animate([{ clipPath: 'inset(' + Math.max(0, from.top - R.top) + 'px ' + Math.max(0, R.right - from.right) + 'px ' + Math.max(0, R.bottom - from.bottom) + 'px ' + Math.max(0, from.left - R.left) + 'px)' }, { clipPath: 'inset(0px 0px 0px 0px)' }], { duration: 560, easing: EASE });
    }
    loop.r = -1; ui(); layout(); if (!raf) raf = requestAnimationFrame(loop);
    try { $('.hz-st', root).focus({ preventScroll: true }); } catch (e) {}
  }
  function close() {
    if (!opened) return; var from = emb.getBoundingClientRect();
    var done = function () { opened = false; root.hidden = true; $('.hz-full', root).classList.remove('on'); if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {} };
    if (!reduce && root.animate) {
      var R = root.getBoundingClientRect(), a = root.animate([{ clipPath: 'inset(0px 0px 0px 0px)' }, { clipPath: 'inset(' + Math.max(0, from.top - R.top) + 'px ' + Math.max(0, R.right - from.right) + 'px ' + Math.max(0, R.bottom - from.bottom) + 'px ' + Math.max(0, from.left - R.left) + 'px)' }], { duration: 420, easing: EASE });
      a.onfinish = done; a.oncancel = done;
    } else done();
  }
  emb.addEventListener('click', function () { open(emb.getBoundingClientRect()); });
  emb.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(emb.getBoundingClientRect()); } });
  window.SSIBHorizons = { open: function () { open(emb.getBoundingClientRect()); }, close: close, state: function () { return { open: opened, pos: pos, n: L.length, hearts: Object.keys(hearts).length, mode: mode }; } };
})();
