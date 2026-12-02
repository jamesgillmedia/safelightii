/* the library editor. Hold the edit control to unlock it, hold it again to lock it.
   While it is unlocked: add (drop or choose files), remove, reorder (drag, or the little arrows), retitle, caption,
   tag by room or theme, link items, put items in the cycle. Everything goes through library.js, so every view follows at once. */
(function () {
  'use strict';
  var L = window.ISOLib, root = document.getElementById('archive');
  var HOLD = 650;
  var editing = false, drawerOpen = false, openRow = null, tuneOpen = false, unsubs = [], rowSubs = [], msgT = 0;

  function el(tag, attrs, kids) {
    var e = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function allowed() {
    try { if (/[?&]owner=1(?:&|$)/.test(location.search)) { localStorage.setItem('iso-v3e-owner', '1'); return true; } if (/[?&]owner=0(?:&|$)/.test(location.search)) { localStorage.removeItem('iso-v3e-owner'); return false; } if (localStorage.getItem('iso-v3e-owner') === '1') return true; } catch (e) {}
    var h = location.hostname; return location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\./.test(h) || /\.local$/.test(h);
  }
  var ALLOW = allowed();

  /* ---------- hold to unlock, hold to lock ---------- */
  var holdT = 0, holdEl = null, holdFn = null;
  function holdStart(node, fn) { if (holdT) return; holdEl = node; holdFn = fn; node.classList.add('holding'); holdT = setTimeout(function () { holdT = -1; node.classList.remove('holding'); if (window.ISOFeel) ISOFeel.tick('hold'); fn(true); }, HOLD); }
  function holdStop() { if (holdT > 0) { clearTimeout(holdT); node_end(); if (holdFn) holdFn(false); } else if (holdT === -1) { node_end(); } }
  function node_end() { if (holdEl) holdEl.classList.remove('holding'); holdT = 0; holdEl = null; holdFn = null; }
  function holdable(node, fn) {
    node.addEventListener('pointerdown', function (e) { if (e.button) return; e.stopPropagation(); holdStart(node, fn); });
    node.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); holdStart(node, fn); } });
    node.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') holdStop(); });
    node.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    node.addEventListener('click', function (e) { e.stopPropagation(); });
  }
  window.addEventListener('pointerup', holdStop); window.addEventListener('pointercancel', holdStop);

  /* ---------- the controls ---------- */
  var top = root.querySelector('.top-btns'), trB = document.getElementById('tr');
  var editB = el('button', { type: 'button', id: 'editb', 'aria-pressed': 'false', 'aria-label': 'edit the library: hold to unlock', hidden: !ALLOW, text: 'edit' });
  top.insertBefore(editB, trB);
  var drawer = el('aside', { id: 'libed', 'aria-label': 'library editor', hidden: true });
  var msg = el('p', { class: 'lmsg', 'aria-live': 'polite' });
  var lockB = el('button', { type: 'button', class: 'holdb', id: 'lockb', text: 'hold to lock' });
  var closeB = el('button', { type: 'button', id: 'libclose', text: 'close' });
  var sheetSel = el('select', { id: 'addto', 'aria-label': 'add to' });
  var fileIn = el('input', { type: 'file', multiple: true, accept: 'image/*,video/*', hidden: true, id: 'libfile' });
  var impIn = el('input', { type: 'file', accept: 'application/json,.json', hidden: true, id: 'libimp' });
  var chooseB = el('button', { type: 'button', id: 'libchoose', text: 'choose files' });
  var drop = el('div', { class: 'drop', id: 'libdrop' }, [el('span', { text: 'drop images or video here' }), chooseB, el('label', {}, [el('span', { text: 'into ' }), sheetSel])]);
  var list = el('ul', { id: 'liblist', class: 'liblist' });
  var prevBox = el('div', { class: 'prev', id: 'libprevw' });
  var archSum = el('summary', { text: 'removed' }), archList = el('ul', { id: 'libarch', class: 'liblist arch' });
  var archD = el('details', { id: 'libarchd' }, [archSum, archList]);
  var dataD = el('details', { id: 'libdata' }, [el('summary', { text: 'save and share' })]);
  drawer.appendChild(el('header', {}, [el('b', { text: 'library' }), el('span', { class: 'ed', text: 'editing' }), closeB, lockB]));
  drawer.appendChild(el('div', { class: 'scroll' }, [drop, prevBox, el('p', { class: 'hint', id: 'libhint' }), list, archD, dataD, msg]));
  drawer.appendChild(fileIn); drawer.appendChild(impIn);
  root.appendChild(drawer);

  function say(t, ms) { msg.textContent = t; clearTimeout(msgT); if (t) msgT = setTimeout(function () { msg.textContent = ''; }, ms || 5200); }
  function view() { return window.ISOPlayer && ISOPlayer.view ? ISOPlayer.view() : { group: 'photos' }; }
  function scope() {   // what the list shows: the sheet on screen
    var g = view().group, D = L.data();
    if (g === 'cycle') return { id: 'cycle', items: L.cycleItems(), move: 'cycle' };
    if (g === 'all') return { id: 'all', items: D.items.slice(), move: 'flat' };
    return { id: g, items: D.items.filter(function (it) { return it.group === g; }), move: 'flat' };
  }
  function plural(n) { return 'linked to ' + n + ' place' + (n === 1 ? '' : 's'); }
  function thumb(it) { var s = L.repSrc(it), i = el('img', { alt: '', loading: 'lazy', decoding: 'async' }); if (s) i.src = L.media.url(s); else i.className = 'none'; return i; }

  /* ---------- lock and unlock ---------- */
  function setEditing(on) {
    editing = on; if (!on) { drawerOpen = false; openRow = null; L.setPreview({ tiers: ['public'], unapproved: false }); }
    else { drawerOpen = true; if (window.ISOPlayer && ISOPlayer.layer) ISOPlayer.layer(2); L.setPreview({ tiers: ['public', 'inspiring', 'held'], unapproved: true }); }
    sync(); if (on) say('unlocked. hold again to lock.', 3200);
  }
  function setDrawer(on) { drawerOpen = on; sync(); }
  function sync() {
    editB.setAttribute('aria-pressed', editing ? 'true' : 'false');
    editB.textContent = editing ? 'editing' : 'edit';
    editB.setAttribute('aria-label', editing ? 'library editing: tap to show or hide, hold to lock' : 'edit the library: hold to unlock');
    root.classList.toggle('editing', editing);
    drawer.hidden = !editing; drawer.classList.toggle('on', editing && drawerOpen);
    if (editing) { renderAll(); } else teardown();
    var t = document.getElementById('tune'); if (t && window.ISO && ISO.rebuildTune) ISO.rebuildTune();
    document.dispatchEvent(new CustomEvent('iso-lib-edit', { detail: { editing: editing } }));
  }
  holdable(editB, function (done) {
    if (done) { setEditing(!editing); return; }
    if (editing) setDrawer(!drawerOpen);   // a tap shows or hides the editor
  });
  holdable(lockB, function (done) { if (done) setEditing(false); });
  closeB.addEventListener('click', function () { setDrawer(false); });
  drawer.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  drawer.addEventListener('click', function (e) { e.stopPropagation(); });

  /* ---------- the list ---------- */
  function teardown() { unsubs.forEach(function (f) { f(); }); unsubs = []; rowSubs.forEach(function (f) { f(); }); rowSubs = []; }
  function renderAll() {
    teardown();
    var D = L.data();
    sheetSel.innerHTML = ''; D.groups.forEach(function (g) { sheetSel.appendChild(el('option', { value: g.id, text: g.title || g.id })); });
    var v = view().group; sheetSel.value = D.groups.some(function (g) { return g.id === v; }) ? v : 'photos';
    renderList(); renderArch(); renderData(); renderPrev();
    // the layer above the rows: what the sheet is made of, what is removed, the library as a whole
    unsubs.push(L.on(function (ev) {
      if (!editing) return;
      var sc = scope(), t = ev.touched || [];
      var structural = t.some(function (id) { return id === 'sheet:' + sc.id || id === 'seq:cycle' || id === 'seq:order' || (sc.id === 'all' && /^sheet:/.test(id)); }) || ev.op === 'import' || ev.op === 'reset' || ev.op === 'sync';
      var added = t.some(function (id) { var it = L.get(id); return !it && /^(?!sheet:|room:|theme:|seq:)/.test(id); });
      if (structural || added) renderList();
      renderArch(); renderData(); renderPrev();
    }));
    unsubs.push(function () { });
    window.__libView = view;
  }
  function renderPrev() {   // what the site shows while you edit: tiers and approval
    var p = L.preview(); prevBox.innerHTML = ''; prevBox.appendChild(el('span', { class: 'lab', text: 'showing' }));
    L.tiers.slice().reverse().forEach(function (t) {
      var on = p.tiers.indexOf(t.id) >= 0, b = el('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-show': t.id, text: t.label });
      b.addEventListener('click', function () { var q = L.preview(), i = q.tiers.indexOf(t.id); if (i >= 0) q.tiers.splice(i, 1); else q.tiers.push(t.id); L.setPreview(q); });
      prevBox.appendChild(b);
    });
    var ub = el('button', { type: 'button', class: 'chip' + (p.unapproved ? ' on' : ''), 'aria-pressed': p.unapproved ? 'true' : 'false', 'data-show': 'unapproved', text: 'not approved yet' });
    ub.addEventListener('click', function () { var q = L.preview(); q.unapproved = !q.unapproved; L.setPreview(q); });
    prevBox.appendChild(ub);
  }
  function renderList() {
    rowSubs.forEach(function (f) { f(); }); rowSubs = [];
    var sc = scope(), act = document.activeElement, keep = act && list.contains(act) ? { id: act.closest('li') && act.closest('li').dataset.id, cls: act.className } : null;
    list.innerHTML = '';
    document.getElementById('libhint').textContent = sc.id === 'cycle' ? 'the cycle, in its own order.' : sc.id === 'all' ? 'everything, in the library order.' : '';
    if (!sc.items.length) list.appendChild(el('li', { class: 'empty', text: 'nothing here yet. drop a file above.' }));
    var ids = sc.items.map(function (i) { return i.id; });
    sc.items.forEach(function (it) { list.appendChild(row(it, sc, ids)); });
    if (keep && keep.id) { var li = list.querySelector('li[data-id="' + keep.id + '"]'); if (li) { var f = li.querySelector('.' + String(keep.cls).split(' ')[0]); if (f && f.focus) f.focus({ preventScroll: true }); } }
  }
  function fillRow(li, it) {
    var D = L.data(), t = li.querySelector('.t'), c = li.querySelector('.c');
    if (document.activeElement !== t) t.value = it.title || '';
    if (c && document.activeElement !== c) c.value = it.caption || '';
    var places = L.places(it.id); li.querySelector('.pl').textContent = plural(places.length);
    var pl = li.querySelector('.places'); if (pl) pl.textContent = places.map(function (p) { return p.kind + ': ' + p.label; }).join(' · ');
    var tg = li.querySelector('.tagc'); if (tg) { tg.innerHTML = ''; D.rooms.forEach(function (r) { var on = it.rooms.indexOf(r.id) >= 0; var b = el('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-tag': r.id, text: r.label }); b.addEventListener('click', function () { L.toggleTag(it.id, r.id); }); tg.appendChild(b); }); }
    var tc = li.querySelector('.tierc'); if (tc) { tc.innerHTML = ''; L.tiers.forEach(function (t) { var on = it.tier === t.id, b = el('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-tier': t.id, text: t.label }); b.addEventListener('click', function () { L.setTier(it.id, t.id); }); tc.appendChild(b); }); }
    var ap = li.querySelector('.appr'); if (ap) ap.checked = it.approved === true;
    var bd = li.querySelector('.bd'); if (bd) { var tl = L.tiers.filter(function (t) { return t.id === it.tier; })[0].label; bd.textContent = (L.visible(it) ? '' : 'hidden: ') + tl + (it.approved === true ? '' : ' · not approved'); bd.classList.toggle('off', !L.visible(it)); }
    var lk = li.querySelector('.lk'); if (lk) fillLinks(lk, it);
    var cy = li.querySelector('.cyc'); if (cy) cy.checked = L.inCycle(it.id);
    li.querySelector('img').src = L.repSrc(it) ? L.media.url(L.repSrc(it)) : '';
  }
  function fillLinks(box, it) {
    var D = L.data(); box.innerHTML = '';
    (it.links || []).forEach(function (l) { var o = L.get(l); if (!o) return; var b = el('button', { type: 'button', class: 'chip on', 'data-link': l, 'aria-label': 'unlink ' + o.title, text: o.title + ' ×' }); b.addEventListener('click', function () { L.link(it.id, l, false); }); box.appendChild(b); });
    var sel = el('select', { class: 'ladd', 'aria-label': 'link to' }, [el('option', { value: '', text: 'link to…' })]);
    D.items.forEach(function (o) { if (o.id !== it.id && (it.links || []).indexOf(o.id) < 0) sel.appendChild(el('option', { value: o.id, text: o.title + ' · ' + o.group })); });
    sel.addEventListener('change', function () { if (sel.value) L.link(it.id, sel.value, true); });
    var ps = el('select', { class: 'padd', 'aria-label': 'only with' }, [el('option', { value: '', text: 'only with…' })]);
    function below(id, x) { var o = L.get(x); while (o) { if (o.id === id) return true; o = o.companionOf ? L.get(o.companionOf) : null; } return false; }
    D.items.forEach(function (o) { if (o.id !== it.id && !below(it.id, o.id)) ps.appendChild(el('option', { value: o.id, text: o.title + ' · ' + o.group })); });
    ps.value = it.companionOf || '';
    ps.addEventListener('change', function () { L.setParent(it.id, ps.value); });
    box.appendChild(sel); box.appendChild(ps);
  }
  function row(it, sc, ids) {
    var li = el('li', { class: 'it' + (openRow === it.id ? ' open' : ''), 'data-id': it.id });
    var grab = el('span', { class: 'grab', role: 'button', tabindex: '0', 'aria-label': 'drag to reorder ' + it.title, text: '⠿' });
    var t = el('input', { class: 't', type: 'text', 'aria-label': 'title', spellcheck: 'false' });
    var up = el('button', { type: 'button', class: 'up', 'aria-label': 'move up', text: '▲' }), dn = el('button', { type: 'button', class: 'dn', 'aria-label': 'move down', text: '▼' });
    var more = el('button', { type: 'button', class: 'mo', 'aria-expanded': openRow === it.id ? 'true' : 'false', 'aria-label': 'more', text: '⋯' });
    var rm = el('button', { type: 'button', class: 'rm', 'aria-label': 'remove ' + it.title, text: 'remove' });
    var main = el('div', { class: 'rowm' }, [grab, thumb(it), el('span', { class: 'tt' }, [t, el('em', { class: 'pl' }), el('em', { class: 'bd' })]), up, dn, more, rm]);
    var cap = el('input', { class: 'c', type: 'text', placeholder: 'caption', 'aria-label': 'caption', spellcheck: 'false' });
    var cyc = el('input', { class: 'cyc', type: 'checkbox', 'aria-label': 'in the cycle' });
    var det = el('div', { class: 'more' }, [
      el('label', { class: 'fld' }, [el('span', { text: 'caption' }), cap]),
      el('div', { class: 'fld' }, [el('span', { text: 'rooms and themes' }), el('div', { class: 'tagc' }), el('input', { class: 'newtag', type: 'text', placeholder: 'new theme, then enter', 'aria-label': 'new theme', spellcheck: 'false' })]),
      el('div', { class: 'fld' }, [el('span', { text: 'linked' }), el('div', { class: 'lk' })]),
      el('div', { class: 'fld' }, [el('span', { text: 'tier' }), el('div', { class: 'tierc' }), el('label', { class: 'inl' }, [el('input', { class: 'appr', type: 'checkbox', 'aria-label': 'approved' }), el('span', { text: 'approved' })])]),
      el('label', { class: 'fld inl' }, [cyc, el('span', { text: 'in the cycle' })]),
      el('p', { class: 'places' })
    ]);
    li.appendChild(main); li.appendChild(det);
    fillRow(li, it);
    var dt = 0;
    function later(k, v) { clearTimeout(dt); dt = setTimeout(function () { var p = {}; p[k] = v; L.update(it.id, p); }, 220); }
    t.addEventListener('input', function () { later('title', t.value.replace(/\s+/g, ' ').trim()); });
    cap.addEventListener('input', function () { later('caption', cap.value.replace(/\s+/g, ' ').trim()); });
    [t, cap].forEach(function (i) { i.addEventListener('blur', function () { clearTimeout(dt); var k = i === t ? 'title' : 'caption', cur = L.get(it.id); if (cur && (cur[k] || '') !== i.value.replace(/\s+/g, ' ').trim()) { var p = {}; p[k] = i.value.replace(/\s+/g, ' ').trim(); L.update(it.id, p); } }); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') i.blur(); e.stopPropagation(); }); });
    cyc.addEventListener('change', function () { L.toggleCycle(it.id); });
    det.querySelector('.appr').addEventListener('change', function (e) { L.setApproved(it.id, e.target.checked); });
    li.querySelector('.newtag').addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { var v = e.target.value.trim(); if (!v) return; var id = L.addTag(v); if (id && L.get(it.id).rooms.indexOf(id) < 0) L.toggleTag(it.id, id); e.target.value = ''; } });
    up.addEventListener('click', function () { L.step(it.id, -1, sc.move, ids); });
    dn.addEventListener('click', function () { L.step(it.id, 1, sc.move, ids); });
    more.addEventListener('click', function () { openRow = openRow === it.id ? null : it.id; li.classList.toggle('open', openRow === it.id); more.setAttribute('aria-expanded', openRow === it.id ? 'true' : 'false'); });
    rm.addEventListener('click', function () { var n = it.title; L.archive(it.id); say('removed ' + n + ' from everywhere. it waits under removed.'); });
    main.querySelector('img').addEventListener('click', function () { if (window.ISOPlayer) ISOPlayer.showItem(it.id); });
    rowSubs.push(L.subscribe(it.id, function (ev) { if (ev.kind === 'changed') { var cur = L.get(it.id); if (cur) { it = cur; fillRow(li, cur); } } }));
    drag(grab, li, it, sc);
    grab.addEventListener('keydown', function (e) { if (e.key === 'ArrowUp') { e.preventDefault(); L.step(it.id, -1, sc.move, ids); } else if (e.key === 'ArrowDown') { e.preventDefault(); L.step(it.id, 1, sc.move, ids); } });
    return li;
  }
  function drag(grab, li, it, sc) {
    var st = null;
    grab.addEventListener('pointerdown', function (e) {
      if (e.button) return; e.preventDefault(); e.stopPropagation(); grab.setPointerCapture(e.pointerId);
      st = { y: e.clientY, h: li.offsetHeight, before: undefined }; li.classList.add('dragging'); list.classList.add('dragging');
    });
    grab.addEventListener('pointermove', function (e) {
      if (!st) return; var dy = e.clientY - st.y; li.style.transform = 'translateY(' + dy + 'px)';
      var rows = [].slice.call(list.querySelectorAll('li.it')).filter(function (x) { return x !== li; }), before = null, hit = null;
      for (var i = 0; i < rows.length; i++) { var r = rows[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { hit = rows[i]; break; } }
      rows.forEach(function (x) { x.classList.remove('dropbefore'); }); list.classList.remove('dropend');
      if (hit) { hit.classList.add('dropbefore'); before = hit.dataset.id; } else list.classList.add('dropend');
      st.before = before;
    });
    function end(e, commit) {
      if (!st) return; var b = st.before; st = null; li.classList.remove('dragging'); list.classList.remove('dragging', 'dropend'); li.style.transform = '';
      [].forEach.call(list.querySelectorAll('.dropbefore'), function (x) { x.classList.remove('dropbefore'); });
      if (commit && b !== undefined) L.move(it.id, b, sc.move);
    }
    grab.addEventListener('pointerup', function (e) { end(e, true); }); grab.addEventListener('pointercancel', function (e) { end(e, false); });
  }

  /* ---------- removed: waiting here, and coming back to everywhere they were ---------- */
  var sure = null;
  function renderArch() {
    var D = L.data(), roots = D.archive.filter(function (a) { return !a.cause; });
    archSum.textContent = 'removed (' + roots.length + ')';
    archList.innerHTML = '';
    if (!roots.length) archList.appendChild(el('li', { class: 'empty', text: 'nothing removed.' }));
    roots.forEach(function (a) {
      var kids = D.archive.filter(function (x) { return x.cause === a.id; }).length;
      var back = el('button', { type: 'button', class: 'back', 'aria-label': 'bring back ' + a.item.title, text: 'bring back' });
      var del = el('button', { type: 'button', class: 'del', text: sure === a.id ? 'sure? delete for good' : 'delete for good' });
      back.addEventListener('click', function () { var n = a.item.title; L.restore(a.id); say(n + ' is back everywhere it was.'); });
      del.addEventListener('click', function () { if (sure === a.id) { sure = null; L.purge(a.id); say('deleted for good.'); } else { sure = a.id; del.textContent = 'sure? delete for good'; setTimeout(function () { if (sure === a.id) { sure = null; del.textContent = 'delete for good'; } }, 4000); } });
      archList.appendChild(el('li', { class: 'it', 'data-id': a.id }, [el('div', { class: 'rowm' }, [thumb(a.item), el('span', { class: 'tt' }, [el('span', { class: 'ttl', text: a.item.title }), el('em', { class: 'pl', text: a.item.group + (kids ? ' · and ' + kids + ' with it' : '') })]), back, del])]));
    });
  }

  /* ---------- save and share ---------- */
  function download(name, blob) {
    var a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function renderData() {
    var summ = dataD.querySelector('summary'), keepOpen = dataD.open; dataD.innerHTML = ''; dataD.appendChild(summ);
    var added = L.addedPaths().length;
    var b1 = el('button', { type: 'button', id: 'libexp', text: 'export library.json' }), b2 = el('button', { type: 'button', id: 'libzip', text: 'export with added files (.zip)' }), b3 = el('button', { type: 'button', id: 'libimpb', text: 'import library.json' });
    b1.addEventListener('click', function () { download('library.json', new Blob([L.exportText()], { type: 'application/json' })); say('library.json saved. put it in the site folder, in place of the old one.'); });
    b2.addEventListener('click', function () { L.zip().then(function (z) { download('library-and-added-files.zip', z); say('zip saved. open it into the site folder.'); }); });
    b3.addEventListener('click', function () { impIn.click(); });
    var box = el('div', { class: 'btns' }, [b1]); if (added) box.appendChild(b2); box.appendChild(b3);
    var prev = L.hasPrev() ? el('button', { type: 'button', id: 'libprev', text: 'bring back the earlier edits' }) : null;
    if (prev) prev.addEventListener('click', function () { L.usePrev(); say('earlier edits are back.'); });
    var rs = el('button', { type: 'button', id: 'libreset', text: 'start again from library.json' });
    rs.addEventListener('click', function () { L.resetToFile(); say('back to the file. your edits are kept under earlier edits.'); });
    box.appendChild(rs); if (prev) box.appendChild(prev);
    dataD.appendChild(box);
    dataD.appendChild(el('p', { class: 'hint', text: 'edits are saved in this browser as you go. export when you want the site folder to carry them.' + (added ? ' ' + added + ' added file' + (added === 1 ? '' : 's') + ' live in this browser until you export the zip.' : '') }));
    if (L.notice()) dataD.appendChild(el('p', { class: 'hint', text: L.notice() }));
    dataD.open = keepOpen;
  }
  impIn.addEventListener('change', function () {
    var f = impIn.files[0]; if (!f) return;
    f.text().then(function (t) { var e = L.importText(t); say(e || 'library imported. the earlier edits are kept under earlier edits.'); impIn.value = ''; });
  });

  /* ---------- adding files ---------- */
  function loadImg(blob) { return new Promise(function (res) { var u = URL.createObjectURL(blob), im = new Image(); im.onload = function () { res({ im: im, url: u }); }; im.onerror = function () { URL.revokeObjectURL(u); res(null); }; im.src = u; }); }
  function titleOf(name) { return name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function frameBlob(src, w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h); return new Promise(function (res) { c.toBlob(res, 'image/jpeg', .92); }); }
  function addImage(file, group) {
    return loadImg(file).then(function (r) {
      if (!r) return say('could not read ' + file.name + '. try a jpg, png or webp.', 7000);
      var p = L.uniquePath(file.name); URL.revokeObjectURL(r.url);
      return L.media.put(p, file).then(function () {
        var G = L.groupOf(group), type = group === 'rooms' ? 'room' : group === 'films' ? 'film' : group === 'clips' ? 'clip' : 'photo';
        var o = { group: group, type: type, title: titleOf(file.name), rooms: [] };
        if (type === 'photo' || type === 'room') o.src = p; else o.frames = [p];
        return L.add(o);
      });
    });
  }
  function addVideo(file, group) {
    say('reading ' + file.name + '…', 30000);
    return new Promise(function (res) {
      var u = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = u;
      v.onerror = function () { URL.revokeObjectURL(u); say('could not read ' + file.name + '. try an mp4.', 7000); res(null); };
      v.onloadedmetadata = function () {
        var dur = v.duration || 1, N = Math.max(4, Math.min(12, Math.round(dur / 2))), W = Math.min(1280, v.videoWidth || 1280), H = Math.round(W * (v.videoHeight || 720) / (v.videoWidth || 1280));
        var p = L.uniquePath(file.name), base = p.replace(/\.[^.]+$/, ''), frames = [], i = 0;
        function next() {
          if (i >= N) { URL.revokeObjectURL(u); return L.media.put(p, file).then(function () { return L.add({ group: group, type: 'clip', title: titleOf(file.name), src: p, frames: frames, rate: +(N / dur).toFixed(3), rooms: [] }); }).then(res); }
          v.currentTime = Math.min(dur - .05, dur * (i + .5) / N);
        }
        v.onseeked = function () {
          frameBlob(v, W, H).then(function (b) { var fp = base + '-f' + ('0' + (i + 1)).slice(-2) + '.jpg'; frames.push(fp); i++; return L.media.put(fp, b); }).then(next);
        };
        next();
      };
    });
  }
  function addFiles(files, grp) {
    files = [].slice.call(files || []).filter(function (f) { return /^(image|video)\//.test(f.type) || /\.(jpe?g|png|webp|gif|avif|mp4|mov|m4v|webm)$/i.test(f.name); });
    if (!files.length) return say('nothing to add. drop images or video.');
    var group = grp || sheetSel.value || 'photos', n = 0, chain = Promise.resolve();
    files.forEach(function (f) { chain = chain.then(function () { return (/^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name) ? addVideo(f, group) : addImage(f, group)).then(function (it) { if (it) n++; }); }); });
    chain.then(function () { if (n) { say('added ' + n + ' to ' + group + '.'); L.cleanMedia(); if (window.ISOPlayer && ISOPlayer.view().group !== 'all' && ISOPlayer.view().group !== group) ISOPlayer.openSheet(group); } });
  }
  chooseB.addEventListener('click', function () { fileIn.click(); });
  fileIn.addEventListener('change', function () { addFiles(fileIn.files); fileIn.value = ''; });
  ['dragenter', 'dragover'].forEach(function (n) { root.addEventListener(n, function (e) { if (!editing) return; e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (n) { root.addEventListener(n, function (e) { drop.classList.remove('over'); if (n === 'drop' && editing) { e.preventDefault(); if (!drawerOpen) setDrawer(true); addFiles(e.dataTransfer && e.dataTransfer.files); } }); });

  /* ---------- the Tune menu: library is one fold, then the editor behind it ---------- */
  var tune = document.getElementById('tune');
  window.ISOLibUI = {
    allowed: function () { return ALLOW; },
    editing: function () { return editing; },
    sig: function () { return (ALLOW ? 'L' : 'l') + (editing ? 1 : 0) + (tuneOpen ? 1 : 0) + L.data().sequence + L.data().items.length; },
    tuneHTML: function () {
      if (!ALLOW) return '';
      var D = L.data(), seqs = L.seqs.map(function (s) { return '<button type="button" data-libseq="' + s + '"' + (D.sequence === s ? ' class="on"' : '') + '>' + s + '</button>'; }).join('');
      return '<details class="lib" data-lib' + (tuneOpen ? ' open' : '') + '><summary>library</summary>' +
        '<div class="togs"><button type="button" data-libhold class="holdb">' + (editing ? 'hold to lock' : 'hold to unlock') + '</button>' +
        (editing ? '<button type="button" data-libopen>open the editor</button>' : '') + '<button type="button" data-libview>open the library</button></div>' +
        '<div class="togs">' + seqs + '</div></details>';
    },
    setEditing: setEditing, open: function () { setDrawer(true); }, say: say, addFiles: addFiles
  };
  if (tune) {
    tune.addEventListener('toggle', function (e) { if (e.target.matches && e.target.matches('details.lib')) tuneOpen = e.target.open; }, true);
    tune.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('[data-libhold]'); if (!b) return; e.stopPropagation(); holdStart(b, function (done) { if (done) setEditing(!editing); }); });
    tune.addEventListener('keydown', function (e) { var b = e.target.closest && e.target.closest('[data-libhold]'); if (b && (e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); holdStart(b, function (done) { if (done) setEditing(!editing); }); } });
    tune.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') holdStop(); });
    tune.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.dataset.libseq) { var m = b.dataset.libseq; if (m === 'light' || m === 'colour') L.measure(L.data().items).then(function () { L.setSequence(m); }); else L.setSequence(m); }
      else if (b.dataset.libopen) { if (window.ISOPlayer) ISOPlayer.open('photos', 'all'); setDrawer(true); }
      else if (b.dataset.libview) { if (window.ISOPlayer) ISOPlayer.open('photos', 'all'); }
    });
  }
  L.on(function () { if (tune && !tune.hidden && window.ISO && ISO.rebuildTune) ISO.rebuildTune(); });
  if (/[?&]owner=1(?:&|$)/.test(location.search)) (function lay() { if (window.ISOPlayer && ISOPlayer.layer && L.data()) ISOPlayer.layer(2); else setTimeout(lay, 150); })();
})();
