/* ii rooms. The eight rooms things exist in: space (the lead, biggest, opens first), light (second), film, photography, objects, sound, interface, words.
   The tiny ii mark is the way in. A room is a library room: an item can live in several, and removing it anywhere updates them all.
   Navigation is the site's own: tap a star to go in, hold to peek, orbit by dragging round, pinch (or ctrl-wheel) to go into the lead room.
   A room with nothing approved yet is shown quietly as ready, not broken. */
(function () {
  'use strict';
  var L = window.ISOLib, doc = document.documentElement; if (!L) return;
  var CATS = [
    { id: 'space', label: 'space', big: 1 }, { id: 'light', label: 'light', big: 2 },
    { id: 'film', label: 'film' }, { id: 'photography', label: 'photography' }, { id: 'objects', label: 'objects' },
    { id: 'sound', label: 'sound' }, { id: 'interface', label: 'interface' }, { id: 'words', label: 'words' }
  ];
  function el(t, a, k) { var e = document.createElement(t); a = a || {}; Object.keys(a).forEach(function (n) { if (n === 'text') e.textContent = a[n]; else if (n === 'class') e.className = a[n]; else if (a[n] != null && a[n] !== false) e.setAttribute(n, a[n]); }); (k || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  function tick(k, v) { if (window.ISOFeel) ISOFeel.tick(k, v); }
  var NS = 'http://www.w3.org/2000/svg';
  var sec = el('section', { id: 'iirooms', 'aria-label': 'ii rooms', hidden: 'hidden' });
  var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'irl'); svg.setAttribute('aria-hidden', 'true');
  var title = el('p', { class: 'irt', text: 'ii' }), sub = el('p', { class: 'irs', text: 'rooms' }), peek = el('p', { class: 'irp', 'aria-live': 'polite' });
  var closeB = el('button', { type: 'button', class: 'irc', text: 'close' });
  var field = el('div', { class: 'irf' });
  [svg, title, sub, field, peek, closeB].forEach(function (n) { sec.appendChild(n); }); document.body.appendChild(sec);
  var stars = {}, edges = [], ang = 0, tang = 0, raf = 0, open = false, focus = 'space';
  var POS = { space: [0, 0], light: [.62, -.5] };   // the lead sits at the centre, light beside it, the rest orbit
  var ORBIT = ['film', 'photography', 'objects', 'sound', 'interface', 'words'];
  CATS.forEach(function (c) {
    var b = el('button', { type: 'button', class: 'irs-star' + (c.big ? ' big' + c.big : ''), 'data-room': c.id, 'aria-label': c.label }, [el('i', { class: 'dot' }), el('span', { class: 'nm', text: c.label }), el('span', { class: 'ct' })]);
    field.appendChild(b); stars[c.id] = b;
  });
  var lines = [];
  CATS.forEach(function (c, i) { if (c.id === 'space') return; var ln = document.createElementNS(NS, 'line'); ln.setAttribute('class', 'irline'); svg.appendChild(ln); lines.push([c.id, ln]); });
  function count(id) { return L.visibleItems().filter(function (it) { return it.rooms.indexOf(id) >= 0; }).length; }
  function geom() { var w = sec.clientWidth || innerWidth, h = sec.clientHeight || innerHeight; return { w: w, h: h, cx: w / 2, cy: h * .46, R: Math.min(w * .36, h * .27) }; }
  function layout() {
    var g = geom(), p = {};
    p.space = [g.cx, g.cy]; p.light = [g.cx + Math.cos(ang - .95) * g.R * .62, g.cy + Math.sin(ang - .95) * g.R * .62];
    ORBIT.forEach(function (id, i) { var a = ang + i * Math.PI * 2 / ORBIT.length - Math.PI / 2 + .3; p[id] = [g.cx + Math.cos(a) * g.R * 1.28, g.cy + Math.sin(a) * g.R * 1.28]; });
    CATS.forEach(function (c) { var s = stars[c.id], q = p[c.id], hw = Math.min(g.w / 2, Math.max(s.offsetWidth || 0, (s.querySelector('.nm') || s).scrollWidth || 0) / 2 + 8); s.style.left = Math.max(hw, Math.min(g.w - hw, q[0])) + 'px'; s.style.top = q[1] + 'px'; });
    svg.setAttribute('viewBox', '0 0 ' + g.w + ' ' + g.h); svg.setAttribute('width', g.w); svg.setAttribute('height', g.h);
    lines.forEach(function (l) { var q = p[l[0]]; l[1].setAttribute('x1', g.cx); l[1].setAttribute('y1', g.cy); l[1].setAttribute('x2', q[0]); l[1].setAttribute('y2', q[1]); });
  }
  function frame() { ang += (tang - ang) * .16; if (Math.abs(tang - ang) < .0006) { ang = tang; raf = 0; } else raf = requestAnimationFrame(frame); layout(); }
  function spin(a) { tang = a; if (!raf) raf = requestAnimationFrame(frame); }
  function refresh() {
    CATS.forEach(function (c) {
      var n = count(c.id), s = stars[c.id]; s.classList.toggle('ready', n === 0); s.classList.toggle('focus', focus === c.id);
      s.querySelector('.ct').textContent = n ? String(n) : 'ready'; s.setAttribute('aria-label', c.label + (n ? ', ' + n + ' items' : ', ready, nothing approved yet'));
    });
  }
  function say(t) { peek.textContent = t || ''; peek.classList.toggle('on', !!t); }
  function enter(id) {
    var n = count(id);
    if (!n) { focus = id; refresh(); say(id + ' is ready. nothing approved here yet.'); tick('pad'); return; }
    tick('pick'); api.close(); if (window.ISOPlayer) { ISOPlayer.layer && ISOPlayer.view; ISOPlayer.open('all', id); }
    document.dispatchEvent(new CustomEvent('iso-room', { detail: { room: id } }));
  }
  function titlesOf(id) { return L.visibleItems().filter(function (it) { return it.rooms.indexOf(id) >= 0; }).slice(0, 3).map(function (it) { return it.title; }); }
  CATS.forEach(function (c) {
    var b = stars[c.id], t = 0, fired = false;
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); fired = false; b.classList.add('holding'); t = setTimeout(function () { fired = true; b.classList.remove('holding'); focus = c.id; refresh(); var n = count(c.id); say(c.label + (n ? ' · ' + n + (n === 1 ? ' item' : ' items') + ' · ' + titlesOf(c.id).join(', ') : ' · ready')); tick('hold'); }, 450); });
    var end = function () { clearTimeout(t); b.classList.remove('holding'); }; b.addEventListener('pointerup', end); b.addEventListener('pointerleave', end); b.addEventListener('pointercancel', end);
    b.addEventListener('click', function (e) { e.stopPropagation(); if (fired) { fired = false; return; } if (focus === c.id || c.id !== 'space') enter(c.id); else { focus = c.id; refresh(); enter(c.id); } });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  /* orbit: drag round the centre; pinch or ctrl-wheel goes into the lead room */
  var drag = null, pp = {}, pd0 = 0;
  sec.addEventListener('pointerdown', function (e) {
    pp[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(pp);
    if (k.length === 2) pd0 = Math.hypot(pp[k[0]][0] - pp[k[1]][0], pp[k[0]][1] - pp[k[1]][1]);
    else { var g = geom(), r = sec.getBoundingClientRect(); drag = { a: Math.atan2(e.clientY - r.top - g.cy, e.clientX - r.left - g.cx), t: tang, id: e.pointerId }; }
  });
  sec.addEventListener('pointermove', function (e) {
    if (pp[e.pointerId]) pp[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(pp);
    if (k.length === 2 && pd0) { var d = Math.hypot(pp[k[0]][0] - pp[k[1]][0], pp[k[0]][1] - pp[k[1]][1]); if (d / pd0 > 1.3) { pd0 = 0; pp = {}; drag = null; enter(focus); } return; }
    if (drag && drag.id === e.pointerId) { var g = geom(), r = sec.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - g.cy, e.clientX - r.left - g.cx), d2 = a - drag.a; while (d2 > Math.PI) d2 -= 2 * Math.PI; while (d2 < -Math.PI) d2 += 2 * Math.PI; if (Math.abs(d2) > .004) { drag.a = a; spin(tang + d2); say(''); } }
  });
  function up(e) { delete pp[e.pointerId]; pd0 = 0; if (drag && drag.id === e.pointerId) { drag = null; tick('snap'); } }
  sec.addEventListener('pointerup', up); sec.addEventListener('pointercancel', up);
  sec.addEventListener('wheel', function (e) { if (e.ctrlKey) { e.preventDefault(); if (e.deltaY < -8) enter(focus); } else spin(tang + e.deltaY * .003); }, { passive: false });
  closeB.addEventListener('click', function () { api.close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { e.stopPropagation(); api.close(); } }, true);
  L.on(function () { if (open) refresh(); });
  addEventListener('resize', function () { if (open) layout(); });
  var api = window.ISORooms = {
    cats: CATS.map(function (c) { return c.id; }),
    open: function () { open = true; focus = 'space'; sec.hidden = false; say(''); refresh(); layout(); requestAnimationFrame(function () { sec.classList.add('on'); }); tick('hold'); },
    close: function () { open = false; sec.classList.remove('on'); setTimeout(function () { if (!open) sec.hidden = true; }, 700); },
    isOpen: function () { return open; }, count: count, focus: function () { return focus; }, spin: spin, angle: function () { return ang; }, enter: enter
  };
})();
