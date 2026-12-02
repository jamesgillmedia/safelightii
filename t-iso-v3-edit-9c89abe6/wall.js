/* the photo wall. The outer frame is the photo lab (dark table, a red safelight in the corner, a lab label).
   The inside is the archive: numbered cards in a grid, each picture in its own true colours.
   Tap a card to open it in the viewer. In edit mode, hold a card and a small x appears: tap it and the work leaves everywhere. */
(function () {
  'use strict';
  var L = window.ISOLib, app = document.getElementById('app'), root = document.getElementById('archive');
  var wall = document.createElement('section'); wall.id = 'wall'; wall.hidden = true; wall.setAttribute('aria-label', 'wall');
  var head = document.createElement('div'); head.className = 'whead';
  var lab = document.createElement('span'); lab.className = 'wlab';
  var ctr = document.createElement('span'); ctr.className = 'wcount';
  var vb = document.createElement('button'); vb.type = 'button'; vb.className = 'wview'; vb.textContent = 'viewer';
  head.appendChild(lab); head.appendChild(ctr); head.appendChild(vb);
  var cards = document.createElement('div'); cards.className = 'cards'; cards.setAttribute('role', 'list');
  var toast = document.createElement('p'); toast.className = 'wtoast'; toast.setAttribute('aria-live', 'polite');
  wall.appendChild(head); wall.appendChild(cards); wall.appendChild(toast);
  var panel = document.getElementById('panel'); app.insertBefore(wall, document.getElementById('stage'));
  var open = false, armed = null, toastT = 0, KEY = 'iso-v3e-wall';
  var pref = {}; try { pref = JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) {}
  function keep() { try { sessionStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) {} }
  function pad(n) { return ('00' + n).slice(-3); }
  function sheet() { return window.ISOPlayer && ISOPlayer.group ? ISOPlayer.group() : null; }
  function editing() { return !!(window.ISOLibUI && ISOLibUI.editing()); }

  function say(t, undo) {
    toast.textContent = t; toast.classList.add('on');
    if (undo) { var b = document.createElement('button'); b.type = 'button'; b.textContent = 'undo'; b.addEventListener('click', function () { undo(); toast.classList.remove('on'); }); toast.appendChild(b); }
    clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('on'); }, 6000);
  }
  function render() {
    if (!open) return;
    var g = sheet(), items = ISOPlayer.items(), act = document.activeElement;
    lab.textContent = g ? (g.virtual ? g.title : g.title) : '';
    ctr.textContent = items.length + ' work' + (items.length === 1 ? '' : 's');
    cards.innerHTML = ''; armed = null;
    wall.classList.toggle('editing', editing());
    items.forEach(function (it, i) {
      var li = document.createElement('div'); li.className = 'card'; li.setAttribute('role', 'listitem'); li.dataset.id = it.id; li.style.setProperty('--d', Math.min(i, 14) * 40 + 'ms');
      var n = document.createElement('span'); n.className = 'cn'; n.textContent = pad(i + 1);
      var fr = document.createElement('button'); fr.type = 'button'; fr.className = 'cf'; fr.setAttribute('aria-label', 'open ' + it.title);
      var src = L.repSrc(it), im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false;
      if (src) im.src = L.media.url(src); else fr.classList.add('none');
      im.addEventListener('load', function () { li.classList.add('in'); }); im.addEventListener('error', function () { li.classList.add('in'); });
      fr.appendChild(im);
      var cap = document.createElement('span'); cap.className = 'cc'; cap.textContent = it.title;
      var x = document.createElement('button'); x.type = 'button'; x.className = 'cx'; x.setAttribute('aria-label', 'remove ' + it.title); x.textContent = '\u00d7';
      li.appendChild(n); li.appendChild(fr); li.appendChild(cap); li.appendChild(x); cards.appendChild(li);
      setTimeout(function () { li.classList.add('in'); }, 900);
      press(li, fr, x, it);
    });
  }
  function disarm() { if (armed) { armed.classList.remove('armed'); armed = null; } }
  function press(li, fr, x, it) {
    var t = 0, sx = 0, sy = 0, fired = false;
    fr.addEventListener('pointerdown', function (e) {
      if (e.button) return; fired = false; sx = e.clientX; sy = e.clientY;
      if (!editing()) return;
      li.classList.add('holding');
      t = setTimeout(function () { fired = true; li.classList.remove('holding'); disarm(); li.classList.add('armed'); armed = li; if (window.ISOFeel) ISOFeel.tick('hold'); }, 480);
    });
    fr.addEventListener('pointermove', function (e) { if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) { clearTimeout(t); t = 0; li.classList.remove('holding'); } });
    var end = function () { clearTimeout(t); t = 0; li.classList.remove('holding'); };
    fr.addEventListener('pointerup', end); fr.addEventListener('pointercancel', end); fr.addEventListener('pointerleave', end);
    fr.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    fr.addEventListener('click', function (e) {
      if (fired) { fired = false; return; }
      if (armed) { disarm(); return; }
      pref[sheet().id] = 0; keep(); close(); ISOPlayer.showItem(it.id);
    });
    x.addEventListener('click', function (e) {
      e.stopPropagation(); var id = it.id, title = it.title; L.archive(id);
      say('removed ' + title + ' from everywhere.', function () { L.restore(id); });
    });
  }
  function show(on) {
    open = on; wall.hidden = !on; app.classList.toggle('walled', on); document.getElementById('wallb').setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) { ISOPlayer.pause(); render(); requestAnimationFrame(function () { wall.classList.add('on'); }); } else { wall.classList.remove('on'); disarm(); }
  }
  function close() { show(false); }
  vb.addEventListener('click', function () { var g = sheet(); if (g) { pref[g.id] = 0; keep(); } close(); });
  document.getElementById('wallb').addEventListener('click', function (e) { e.stopPropagation(); var g = sheet(); if (g) { pref[g.id] = open ? 0 : 1; keep(); } show(!open); });
  document.addEventListener('click', function (e) { if (armed && !e.target.closest('.card.armed')) disarm(); });
  document.addEventListener('iso-wall', function (e) { if (e.detail && e.detail.open && !open) show(true); });
  document.addEventListener('iso-group', function (e) {   // a sheet opens the way you left it; photos open on the wall the first time
    var g = e.detail.group, want = pref[g] != null ? !!pref[g] : g === 'photos';
    if (want !== open) show(want); else if (open) render();
  });
  document.addEventListener('iso-lib-edit', function () { if (open) wall.classList.toggle('editing', editing()); disarm(); });
  L.on(function () { if (open) render(); });
  // pinch in on the wall goes back to the viewer
  var pp = {}, d0 = 0;
  wall.addEventListener('pointerdown', function (e) { pp[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(pp); if (k.length === 2) d0 = Math.hypot(pp[k[0]][0] - pp[k[1]][0], pp[k[0]][1] - pp[k[1]][1]); });
  wall.addEventListener('pointermove', function (e) { if (!pp[e.pointerId]) return; pp[e.pointerId] = [e.clientX, e.clientY]; var k = Object.keys(pp); if (k.length === 2 && d0) { var d = Math.hypot(pp[k[0]][0] - pp[k[1]][0], pp[k[0]][1] - pp[k[1]][1]); if (d / d0 > 1.3) { d0 = 0; pp = {}; var g = sheet(); if (g) { pref[g.id] = 0; keep(); } close(); } } });
  var pe = function (e) { delete pp[e.pointerId]; if (!Object.keys(pp).length) d0 = 0; };
  wall.addEventListener('pointerup', pe); wall.addEventListener('pointercancel', pe);
  window.ISOWall = { open: function () { show(true); }, close: close, isOpen: function () { return open; } };
})();
