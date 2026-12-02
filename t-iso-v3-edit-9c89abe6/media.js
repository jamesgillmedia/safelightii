/* the MEDIA page: the project archive (only this project's clips and films), with filters, easy remove and add,
   and "go deeper": the full archive, where whole films open on a clip selector (choose in and out) and the pieces you pick are linked in.
   Same library underneath: adding links it, removing leaves it everywhere. */
(function () {
  'use strict';
  var L = window.ISOLib, root = document.getElementById('archive'); if (!L || !root) return;
  var open = false, deeper = false, filt = { project: 'all', type: 'all', theme: 'all', light: 'all', colour: 'all', tier: 'all' }, pick = null, DEEP = null, toastT = 0;
  function el(t, a, k) { var e = document.createElement(t); a = a || {}; Object.keys(a).forEach(function (n) { if (n === 'text') e.textContent = a[n]; else if (n === 'class') e.className = a[n]; else if (a[n] != null && a[n] !== false) e.setAttribute(n, a[n]); }); (k || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  var sec = el('section', { id: 'media', 'aria-label': 'media', hidden: 'hidden' });
  var head = el('div', { class: 'mhead' }), title = el('span', { class: 'mlab', text: 'media' }), sub = el('span', { class: 'msub' });
  var deepB = el('button', { type: 'button', class: 'mdeep', text: 'go deeper' }), closeB = el('button', { type: 'button', class: 'mclose', text: 'close' });
  head.appendChild(title); head.appendChild(sub); head.appendChild(deepB); head.appendChild(closeB);
  var fbox = el('div', { class: 'mfilters' }), grid = el('div', { class: 'mgrid', role: 'list' }), selbox = el('div', { class: 'msel', hidden: 'hidden' });
  var add = el('div', { class: 'madd' }), fileIn = el('input', { type: 'file', multiple: 'multiple', accept: 'image/*,video/*', hidden: 'hidden' }), addB = el('button', { type: 'button', text: 'add clips or stills' });
  var toast = el('p', { class: 'mtoast', 'aria-live': 'polite' });
  add.appendChild(addB); add.appendChild(fileIn);
  var fdet = el('details', { class: 'mfd' }, [el('summary', { text: 'filters' }), fbox]); fdet.id = 'mfd';
  [head, fdet, add, grid, selbox, toast].forEach(function (n) { sec.appendChild(n); }); root.appendChild(sec);
  function say(t, undo) { toast.textContent = t; toast.classList.add('on'); if (undo) { var b = el('button', { type: 'button', text: 'undo' }); b.addEventListener('click', function () { undo(); toast.classList.remove('on'); }); toast.appendChild(b); } clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('on'); }, 6000); }
  function editing() { return !!(window.ISOLibUI && ISOLibUI.editing()); }

  /* what each item is, for the filters */
  var KIND = { photo: 'still', room: 'space', depth: 'space', sequence: 'space', film: 'film', clip: 'clip', placeholder: 'clip' };
  function kindOf(it) { return it.group === 'photos' ? 'still' : (KIND[it.type] || 'clip'); }
  function themeOf(it) { return ['water', 'land', 'light'].filter(function (t) { return it.rooms.indexOf(t) >= 0; }); }
  function lightOf(it) { var s = L.statsFor(it); return !s ? null : s[0] < .28 ? 'dark' : s[0] < .5 ? 'mid' : 'bright'; }
  function colourOf(it) { var s = L.statsFor(it); if (!s) return null; if (s[2] < .12) return 'grey'; var h = s[1]; return (h < 50 || h >= 330) ? 'warm' : h < 170 ? 'green' : h < 270 ? 'cool' : 'violet'; }
  function projectOf(it) { return it.companionOf || (it.type === 'film' ? it.id : ''); }
  function match(it) {
    if (filt.project !== 'all' && projectOf(it) !== filt.project) return false;
    if (filt.type !== 'all' && kindOf(it) !== filt.type) return false;
    if (filt.theme !== 'all' && themeOf(it).indexOf(filt.theme) < 0) return false;
    if (filt.light !== 'all' && lightOf(it) !== filt.light) return false;
    if (filt.colour !== 'all' && colourOf(it) !== filt.colour) return false;
    if (filt.tier !== 'all' && it.tier !== filt.tier) return false;
    return true;
  }
  function chips(name, opts) {
    var row = el('div', { class: 'frow', 'data-f': name }, [el('span', { class: 'fl', text: name })]);
    ['all'].concat(opts).forEach(function (o) { var v = o.id || o, lb = o.label || o, b = el('button', { type: 'button', class: 'fchip' + (filt[name] === v ? ' on' : ''), 'data-v': v, 'aria-pressed': filt[name] === v ? 'true' : 'false', text: lb }); b.addEventListener('click', function () { filt[name] = v; render(); }); row.appendChild(b); });
    return row;
  }
  function drawFilters() {
    fbox.textContent = '';
    var films = L.data().items.filter(function (i) { return i.type === 'film' && L.visible(i); }).map(function (i) { return { id: i.id, label: i.title }; });
    fbox.appendChild(chips('project', films)); fbox.appendChild(chips('type', ['still', 'clip', 'film', 'space']));
    fbox.appendChild(chips('theme', ['water', 'land', 'light'])); fbox.appendChild(chips('light', ['dark', 'mid', 'bright']));
    fbox.appendChild(chips('colour', ['warm', 'cool', 'green', 'violet', 'grey']));
    var tiers = editing() ? ['public', 'inspiring', 'held'] : ['public']; fbox.appendChild(chips('tier', tiers));
  }
  function card(it) {
    var li = el('div', { class: 'mcard', role: 'listitem', 'data-id': it.id }), s = L.repSrc(it);
    var f = el('button', { type: 'button', class: 'mf', 'aria-label': 'open ' + it.title }), im = el('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' });
    if (s) im.src = L.media.url(s); else f.classList.add('none');
    f.appendChild(im); if (!s) f.appendChild(el('span', { class: 'mtc', text: 'to come' }));
    var x = el('button', { type: 'button', class: 'mx', 'aria-label': 'remove ' + it.title, text: '\u00d7' });
    li.appendChild(f); li.appendChild(x);
    li.appendChild(el('span', { class: 'mt', text: it.title })); li.appendChild(el('span', { class: 'mk', text: kindOf(it) + (it.companionOf ? ' · from ' + ((L.get(it.companionOf) || {}).title || '') : '') + (it.tier !== 'public' ? ' · ' + it.tier : '') }));
    var t = 0, fired = false;
    f.addEventListener('pointerdown', function () { fired = false; if (!editing()) return; li.classList.add('holding'); t = setTimeout(function () { fired = true; li.classList.remove('holding'); li.classList.add('armed'); if (window.ISOFeel) ISOFeel.tick('hold'); }, 480); });
    var end = function () { clearTimeout(t); li.classList.remove('holding'); }; f.addEventListener('pointerup', end); f.addEventListener('pointerleave', end); f.addEventListener('pointercancel', end);
    f.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    f.addEventListener('click', function () { if (fired) { fired = false; return; } if (li.classList.contains('armed')) { li.classList.remove('armed'); return; } if (it.type === 'film' && L.framesOf(it).length > 1) openSelector(it, false); });
    x.addEventListener('click', function (e) { e.stopPropagation(); var id = it.id, title = it.title; L.archive(id); say('removed ' + title + ' everywhere. ', function () { L.restore(id); }); });
    return li;
  }
  /* ---------- the clip selector: choose shots and the in and out of a piece ---------- */
  function openSelector(it, fromDeep) {
    var fr = it.__frames || L.framesOf(it); pick = { item: it, deep: !!fromDeep, a: 0, b: fr.length - 1, frames: fr }; renderSel();
  }
  function renderSel() {
    selbox.textContent = ''; if (!pick) { selbox.hidden = true; sec.classList.remove('picking'); return; }
    sec.classList.add('picking'); selbox.hidden = false;
    var it = pick.item, n = pick.frames.length;
    var pv = el('div', { class: 'selpv' }), im = el('img', { alt: '' }); pv.appendChild(im);
    var info = el('p', { class: 'selinfo' }), strip = el('div', { class: 'selstrip' });
    var A = el('input', { type: 'range', min: 0, max: n - 1, value: pick.a, 'aria-label': 'in' }), B = el('input', { type: 'range', min: 0, max: n - 1, value: pick.b, 'aria-label': 'out' });
    function src(k) { return pick.deep ? pick.frames[k] : L.media.url(pick.frames[k]); }
    pick.frames.forEach(function (p, k) { var t = el('img', { alt: '', loading: 'lazy', 'data-k': k }); t.src = src(k); t.addEventListener('click', function () { im.src = src(k); }); strip.appendChild(t); });
    function upd(show) {
      if (+A.value > +B.value) { if (show === 'a') B.value = A.value; else A.value = B.value; }
      pick.a = +A.value; pick.b = +B.value; im.src = src(show === 'b' ? pick.b : pick.a);
      [].forEach.call(strip.children, function (t, k) { t.classList.toggle('in', k >= pick.a && k <= pick.b); });
      var sec2 = it.rate ? ' · ' + ((pick.b - pick.a + 1) / it.rate).toFixed(1) + 's' : '';
      info.textContent = 'in ' + (pick.a + 1) + ' · out ' + (pick.b + 1) + ' of ' + n + sec2;
    }
    A.addEventListener('input', function () { upd('a'); }); B.addEventListener('input', function () { upd('b'); }); upd('a');
    var go = el('button', { type: 'button', class: 'selgo', text: 'add this part to the project' }), cancel = el('button', { type: 'button', class: 'selno', text: 'back' });
    go.addEventListener('click', function () {
      var seg = pick.frames.slice(pick.a, pick.b + 1), parent = it, deep = pick.deep, a = pick.a, b = pick.b;
      var done = function (paths) {
        var o = L.add({ group: 'clips', type: 'clip', title: it.title + ' · ' + (a + 1) + '–' + (b + 1), frames: paths, rate: it.rate || undefined, rooms: (it.rooms || []).filter(function (r) { return ['water', 'land', 'light'].indexOf(r) >= 0; }), tier: it.tier || 'public', approved: it.approved !== false && !deep });
        if (!deep && L.get(parent.id)) L.setParent(o.id, parent.id);
        say('added ' + o.title + ' to the project.'); pick = null; renderSel(); render();
      };
      if (!deep) return done(seg);
      Promise.all(seg.map(function (u, k) { return fetch(u).then(function (r) { return r.blob(); }).then(function (bl) { var p = L.uniquePath(it.id + '-' + (a + k + 1) + '.' + (bl.type.indexOf('png') >= 0 ? 'png' : 'jpg')); return L.media.put(p, bl).then(function () { return p; }); }); })).then(done, function () { say('could not read that piece.'); });
    });
    cancel.addEventListener('click', function () { pick = null; renderSel(); });
    selbox.appendChild(el('p', { class: 'selt', text: it.title })); selbox.appendChild(pv); selbox.appendChild(strip);
    selbox.appendChild(el('label', { class: 'sell' }, [el('span', { text: 'in' }), A])); selbox.appendChild(el('label', { class: 'sell' }, [el('span', { text: 'out' }), B]));
    selbox.appendChild(info); selbox.appendChild(el('div', { class: 'selbtns' }, [go, cancel]));
  }
  /* ---------- go deeper: the full archive ---------- */
  function loadDeep() {
    if (DEEP) return Promise.resolve(DEEP);
    return fetch('archive-full.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { DEEP = (j.items || []).filter(function (x) { return x && x.tier === 'public' && x.approved !== false && x.frames && x.frames.length; }); return DEEP; }, function () { DEEP = []; return DEEP; });
  }
  function renderDeep() {
    grid.textContent = ''; loadDeep().then(function (items) {
      if (!deeper) return; grid.textContent = '';
      if (!items.length) { grid.appendChild(el('p', { class: 'mnone', text: 'the full archive file is not here yet. put archive-full.json beside library.json (public, approved films with their frames), then go deeper again.' })); return; }
      items.forEach(function (x) {
        var li = el('div', { class: 'mcard', role: 'listitem' }), f = el('button', { type: 'button', class: 'mf', 'aria-label': 'open ' + x.title }), im = el('img', { alt: '', loading: 'lazy', src: x.frames[Math.floor(x.frames.length / 2)] });
        f.appendChild(im); li.appendChild(f); li.appendChild(el('span', { class: 'mt', text: x.title })); li.appendChild(el('span', { class: 'mk', text: (x.project || 'film') + ' · ' + x.frames.length + ' frames' }));
        f.addEventListener('click', function () { openSelector({ id: x.id, title: x.title, rate: x.rate, rooms: x.rooms || [], tier: 'public', approved: true, __frames: x.frames }, true); });
        grid.appendChild(li);
      });
    });
  }
  function render() {
    if (!open) return; sec.classList.toggle('deeper', deeper); deepB.textContent = deeper ? 'project archive' : 'go deeper'; deepB.setAttribute('aria-pressed', deeper ? 'true' : 'false');
    title.textContent = deeper ? 'full archive' : 'media'; add.hidden = deeper || !editing(); fdet.hidden = deeper;
    if (deeper) { sub.textContent = 'choose shots from complete pieces'; renderSel(); return renderDeep(); }
    var all = L.data().items.filter(function (it) { return L.visible(it) && (it.group === 'clips' || it.group === 'films' || filt.type === 'still'); });
    L.measure(all).then(function () {
      if (!open || deeper) return; drawFilters(); var items = all.filter(match);
      sub.textContent = 'project archive · ' + items.length + (items.length === 1 ? ' piece' : ' pieces');
      grid.textContent = ''; if (!items.length) grid.appendChild(el('p', { class: 'mnone', text: 'nothing matches these filters.' }));
      items.forEach(function (it) { grid.appendChild(card(it)); }); renderSel();
    });
  }
  deepB.addEventListener('click', function () { deeper = !deeper; pick = null; render(); });
  closeB.addEventListener('click', function () { api.close(); });
  addB.addEventListener('click', function () { fileIn.click(); });
  fileIn.addEventListener('change', function () { var sel = document.getElementById('addto'); if (sel) sel.value = 'clips'; if (window.ISOLibUI) ISOLibUI.addFiles(fileIn.files, 'clips'); fileIn.value = ''; });
  L.on(function () { if (open && !deeper) render(); });
  document.addEventListener('iso-lib-edit', function () { if (open) render(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { if (pick) { pick = null; renderSel(); } else api.close(); } });
  var api = window.ISOMedia = {
    open: function () { open = true; deeper = false; pick = null; sec.hidden = false; if (window.ISOWall && ISOWall.isOpen()) ISOWall.close(); if (window.ISOPlayer) ISOPlayer.pause(); render(); requestAnimationFrame(function () { sec.classList.add('on'); }); },
    close: function () { open = false; sec.classList.remove('on'); setTimeout(function () { if (!open) sec.hidden = true; }, 700); },
    isOpen: function () { return open; }, filters: function () { return filt; }, setFilter: function (k, v) { filt[k] = v; render(); }, deeper: function (on) { deeper = !!on; render(); }
  };
  var top = root.querySelector('.top-btns'), mb = el('button', { type: 'button', id: 'mediab', text: 'media' }); if (window.ISOLibUI && !ISOLibUI.allowed()) mb.hidden = true; if (top) top.insertBefore(mb, top.firstChild); mb.addEventListener('click', function () { open ? api.close() : api.open(); });
})();
