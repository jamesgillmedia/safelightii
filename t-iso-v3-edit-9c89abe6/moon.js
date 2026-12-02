/* the J moon is the menu dial.
   Hold it and a ring opens around it: turn toward a word to choose it, let go to pick it.
   Touch and drag it and it moves with you, eased, and stays where you put it (it comes back there next time).
   A quick tap still does what it always did: 1-bit on and off. The chrome here is always 1-bit; the pictures never are. */
(function () {
  'use strict';
  var bit = document.getElementById('bitbtn'); if (!bit) return;
  var L = window.ISOLib, doc = document.documentElement, KEY = 'iso-v3e-moon', HOLD = 420, MOVE = 9, DEAD = 26, R = 84;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ISO() { return window.ISO; }
  function tick(k, v) { if (window.ISOFeel) ISOFeel.tick(k, v); }
  var ITEMS = [
    { id: 'lighting', label: 'lighting', run: function () { if (window.ISOControls) ISOControls.open(true); } },
    { id: '1bit', label: '1-bit', run: function () { var I = ISO(); if (I) I.setLook(I.look() === '1bit' ? 'night' : '1bit'); } },
    { id: 'red', label: 'red', run: function () { if (window.ISOControls) ISOControls.toggleRed(); } },
    { id: 'order', label: 'order', run: function () { if (!L) return; var s = L.seqs, n = s[(s.indexOf(L.data().sequence) + 1) % s.length]; (n === 'light' || n === 'colour' ? L.measure(L.data().items) : Promise.resolve()).then(function () { L.setSequence(n); }); } },
    { id: 'tune', label: 'tune', run: function () { var I = ISO(); if (I && I.openTune) I.openTune(); } },
    { id: 'rooms', label: 'rooms', run: function () { if (window.ISORooms) ISORooms.open(); else { var m = document.getElementById('mark'); if (m) m.click(); } } }
  ];
  function openJurors(how) { if (window.ISOJurors) { ISOJurors.open(); api.last = 'jurors:' + how; } else document.dispatchEvent(new CustomEvent('iso-jurors', { detail: { from: how } })); }
  /* the menu */
  var NS = 'http://www.w3.org/2000/svg';
  var menu = document.createElement('div'); menu.id = 'moonmenu'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-hidden', 'true');
  var ring = document.createElementNS(NS, 'svg'); ring.setAttribute('viewBox', '-120 -120 240 240'); ring.setAttribute('class', 'mmring');
  ring.innerHTML = '<circle r="' + R + '" class="mmc"/><line class="mml" x1="0" y1="0" x2="0" y2="0"/>';
  menu.appendChild(ring);
  var els = ITEMS.map(function (it, i) {
    var a = -90 + i * 360 / ITEMS.length, b = document.createElement('span'); b.className = 'mmi'; b.setAttribute('role', 'menuitem'); b.setAttribute('data-id', it.id); b.textContent = it.label;
    b.style.left = (120 + Math.cos(a * Math.PI / 180) * R) + 'px'; b.style.top = (120 + Math.sin(a * Math.PI / 180) * R) + 'px'; menu.appendChild(b); return b;
  });
  document.body.appendChild(menu);
  var line = ring.querySelector('.mml');
  /* the progress ring: it fills, eased, while J is held on the keyboard or the moon is held long on touch */
  var CIRC = 2 * Math.PI * 27, jr = document.createElementNS(NS, 'svg'); jr.setAttribute('id', 'moonring'); jr.setAttribute('viewBox', '-32 -32 64 64'); jr.setAttribute('aria-hidden', 'true');
  jr.innerHTML = '<circle r="27" class="mrc"/>'; document.body.appendChild(jr); var jc = jr.firstChild; jc.style.strokeDasharray = CIRC;
  var ringRaf = 0, ringT0 = 0, ringDur = 1000, ringDone = null, ringOn = false;
  function ringSet(u) { jc.style.strokeDashoffset = String(CIRC * (1 - u)); }
  function ringStop() { ringOn = false; cancelAnimationFrame(ringRaf); ringRaf = 0; jr.classList.remove('on'); ringSet(0); }
  function ringRun(t0, dur, done) {
    ringStop(); ringOn = true; ringT0 = t0; ringDur = dur; ringDone = done; jr.classList.add('on'); api.ringAt = 0;
    (function step() { if (!ringOn) return; var u = Math.min(1, (performance.now() - ringT0) / ringDur), e = u * u * (3 - 2 * u); api.ringAt = e; ringSet(e); if (u >= 1) { var f = ringDone; ringStop(); if (f) f(); return; } ringRaf = requestAnimationFrame(step); })();
  }

  /* where the moon is: fractions of the screen, so it keeps its place at any size */
  var fx = null, fy = null, cx = 0, cy = 0, tx = 0, ty = 0, raf = 0;
  function home() { var r = bit.getBoundingClientRect(); return [(parseFloat(bit.dataset.hx) || 12) + 22, (parseFloat(bit.dataset.hy) || 12) + 22]; }
  function size() { return [doc.clientWidth || innerWidth, doc.clientHeight || innerHeight]; }
  function lim(x, y) { var s = size(); return [clamp(x, 30, s[0] - 30), clamp(y, 30, s[1] - 30)]; }
  function place(x, y) { jr.style.left = x + 'px'; jr.style.top = y + 'px'; bit.style.left = (x - 22) + 'px'; bit.style.top = (y - 22) + 'px'; bit.style.right = 'auto'; bit.style.bottom = 'auto'; }
  function loop() { cx += (tx - cx) * .3; cy += (ty - cy) * .3; if (Math.abs(tx - cx) < .3 && Math.abs(ty - cy) < .3) { cx = tx; cy = ty; raf = 0; } else raf = requestAnimationFrame(loop); place(cx, cy); }
  function go(x, y) { var p = lim(x, y); tx = p[0]; ty = p[1]; if (!raf) raf = requestAnimationFrame(loop); }
  function save() { var s = size(); try { localStorage.setItem(KEY, JSON.stringify({ x: +(tx / s[0]).toFixed(4), y: +(ty / s[1]).toFixed(4) })); } catch (e) {} }
  function restore() { var s = size(), r = bit.getBoundingClientRect(), v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    cx = tx = r.left + 22; cy = ty = r.top + 22; if (v && typeof v.x === 'number') { var p = lim(v.x * s[0], v.y * s[1]); cx = tx = p[0]; cy = ty = p[1]; place(cx, cy); } }
  restore(); addEventListener('resize', function () { var s = size(), v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} if (v) { var p = lim(v.x * s[0], v.y * s[1]); cx = tx = p[0]; cy = ty = p[1]; place(cx, cy); } });

  var st = { id: null, mode: '', x0: 0, y0: 0, t: 0, sel: -1, mc: [0, 0], off: [0, 0], suppress: false };
  function openMenu() {
    var s = size(), m = clamp(cx, R + 52, s[0] - R - 52), n = clamp(cy, R + 30, s[1] - R - 30); st.mc = [m, n];
    menu.style.left = m + 'px'; menu.style.top = n + 'px'; menu.setAttribute('aria-hidden', 'false'); menu.classList.add('on'); bit.classList.add('menuing'); st.mode = 'menu'; st.sel = -1; line.setAttribute('x2', 0); line.setAttribute('y2', 0);
    els.forEach(function (e) { e.classList.remove('sel'); }); tick('hold');
    ringRun(performance.now(), 1250, function () { if (st.mode === 'menu' && st.sel < 0) { closeMenu(); st.mode = 'long'; tick('pick'); openJurors('touch'); } });
  }
  function closeMenu() { menu.classList.remove('on'); menu.setAttribute('aria-hidden', 'true'); bit.classList.remove('menuing'); }
  function choose(x, y) {
    var dx = x - st.mc[0], dy = y - st.mc[1], d = Math.hypot(dx, dy), k = -1;
    if (d >= DEAD) { var a = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360 + 180 / ITEMS.length) % 360; k = Math.floor(a / (360 / ITEMS.length)) % ITEMS.length; }
    if (k !== st.sel) { if (k >= 0) ringStop(); st.sel = k; els.forEach(function (e, i) { e.classList.toggle('sel', i === k); }); if (k >= 0) tick('sector', k); }
    var L2 = Math.min(d, R - 18) / (d || 1); line.setAttribute('x2', k >= 0 ? dx * L2 : 0); line.setAttribute('y2', k >= 0 ? dy * L2 : 0);
  }
  bit.addEventListener('pointerdown', function (e) {
    if (e.button) return; e.stopPropagation(); if (st.id != null) return;
    st.id = e.pointerId; st.x0 = e.clientX; st.y0 = e.clientY; st.mode = 'down'; st.suppress = false; st.off = [cx - e.clientX, cy - e.clientY];
    try { bit.setPointerCapture(e.pointerId); } catch (x) {}
    clearTimeout(st.t); st.t = setTimeout(function () { if (st.mode === 'down') { st.suppress = true; openMenu(); } }, HOLD); bit.classList.add('pressing');
  });
  bit.addEventListener('pointermove', function (e) {
    if (e.pointerId !== st.id) return;
    if (st.mode === 'down' && Math.hypot(e.clientX - st.x0, e.clientY - st.y0) > MOVE) { clearTimeout(st.t); st.mode = 'drag'; st.suppress = true; bit.classList.add('dragging'); }
    if (st.mode === 'drag') go(e.clientX + st.off[0], e.clientY + st.off[1]);
    else if (st.mode === 'menu') choose(e.clientX, e.clientY);
  });
  function up(e) {
    if (e.pointerId !== st.id) return; clearTimeout(st.t); var m = st.mode; ringStop(); st.id = null; bit.classList.remove('pressing', 'dragging');
    try { bit.releasePointerCapture(e.pointerId); } catch (x) {}
    if (m === 'menu') { var it = ITEMS[st.sel]; closeMenu(); st.mode = ''; if (it && e.type === 'pointerup') { tick('pick'); it.run(); api.last = it.id; } else tick('pad'); }
    else if (m === 'long') { st.mode = ''; }
    else if (m === 'drag') { st.mode = ''; save(); tick('snap'); }
    else st.mode = '';
  }
  bit.addEventListener('pointerup', up); bit.addEventListener('pointercancel', up);
  bit.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('click', function (e) { if (st.suppress && e.target.closest && e.target.closest('#bitbtn')) { e.stopPropagation(); e.preventDefault(); st.suppress = false; } }, true);
  bit.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); var d = e.shiftKey ? 60 : 20; go(tx + (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0), ty + (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0)); clearTimeout(st.kt); st.kt = setTimeout(save, 250); tick('pad'); } });
  /* keyboard: hold J about a second for the jurors' drawer (a ring fills, eased). T opens Tune. Never while typing. */
  function typing(e) { var t = e.target; if (!t || !t.tagName) return false; var n = t.tagName; return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || t.isContentEditable; }
  var jDown = false;
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return; var k = e.key && e.key.toLowerCase();
    if (k === 'j') { if (e.repeat || jDown) return; jDown = true; var c = lim(cx, cy); ringRun(performance.now(), 1000, function () { jDown = false; tick('pick'); openJurors('keyboard'); api.last = 'jurors:keyboard'; }); }
    else if (k === 't' && !e.repeat) { var I = ISO(); if (I && I.openTune) { if (I.level && I.level() === 'tune' && I.closeTune) I.closeTune(); else I.openTune(); tick('pad'); api.last = 'tune:keyboard'; } }
  });
  document.addEventListener('keyup', function (e) { if (e.key && e.key.toLowerCase() === 'j' && jDown) { jDown = false; ringStop(); } });
  window.addEventListener('blur', function () { if (jDown) { jDown = false; ringStop(); } });
  /* touch: two fingers held still for about a second, anywhere, also open the jurors' drawer (a pinch moves, so it never fires) */
  var two = {}, twoOn = false;
  function twoStop() { if (twoOn) { twoOn = false; ringStop(); } }
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') return; two[e.pointerId] = [e.clientX, e.clientY];
    if (Object.keys(two).length === 2 && !twoOn) { twoOn = true; ringRun(performance.now(), 1000, function () { twoOn = false; two = {}; tick('pick'); openJurors('two-finger'); api.last = 'jurors:two-finger'; }); }
    else if (Object.keys(two).length > 2) twoStop();
  }, true);
  document.addEventListener('pointermove', function (e) { var p = two[e.pointerId]; if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 14) twoStop(); }, true);
  ['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function (e) { if (two[e.pointerId]) { delete two[e.pointerId]; twoStop(); } }, true); });
  bit.setAttribute('aria-label', '1bit: tap to switch. hold for the menu, hold longer for jurors. drag to move. keyboard: hold J for jurors, T for tune.');
  var api = window.ISOMoon = { items: ITEMS.map(function (i) { return i.id; }), pos: function () { return { x: cx, y: cy, tx: tx, ty: ty }; }, isOpen: function () { return menu.classList.contains('on'); }, selected: function () { return st.sel >= 0 ? ITEMS[st.sel].id : null; }, reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} bit.style.left = bit.style.top = ''; var r = bit.getBoundingClientRect(); cx = tx = r.left + 22; cy = ty = r.top + 22; }, last: null, ringAt: 0, ringOn: function () { return ringOn; } };
})();
