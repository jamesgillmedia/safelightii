/* the library. One file is the source of truth: library.json, a graph.
   Nodes: items, sheets (photos, films, clips, rooms), rooms, themes (tags) and the cycle.
   Edges: item in sheet, item in room, item in theme, item in cycle, item linked to item, item with its parent item.
   Every change is a change to the graph. The graph tells every view that references a node, at once (subscribe).
   Every part of the site (the rooms, the sets, the player, the tags, the cycle, the links) reads items from here and nowhere else.
   An item that leaves the library leaves all of them at once. An item brought back returns to all of them.
   Edits are kept in this browser (localStorage). Added files are kept in this browser too (IndexedDB) until they are saved into media/added.
   Export gives library.json (and a zip with the added files). Put them in the folder and the site reads them. */
(function () {
  'use strict';
  var KEY = 'iso-v3e-lib', KEYP = 'iso-v3e-lib-prev';
  var S = {};   // public
  var LIB = null, listeners = [], notice = '', fileText = '', fileHash = '';
  var SEQS = ['selected', 'woven', 'shuffler', 'light', 'colour'];
  var TIERS = [{ id: 'held', label: 'held back' }, { id: 'inspiring', label: 'inspiring from' }, { id: 'public', label: 'public' }];
  var TIERNODE = { held: 'tier:held-back', inspiring: 'tier:inspiring-from', public: 'tier:public' };
  var TIERID = { 'tier:held-back': 'held', 'tier:inspiring-from': 'inspiring', 'tier:public': 'public' };
  var PREVIEW = { tiers: ['public'], unapproved: false };   // what shows. the default is public and approved only

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item'; }
  function hash(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length.toString(36); }
  function isVideo(s) { return /\.(mp4|webm|mov|m4v)$/i.test(s || ''); }
  function pattern(src, n) { return src.replace(/\{(n+)\}/, function (m, d) { var s = String(n); while (s.length < d.length) s = '0' + s; return s; }); }

  /* ---------- added files: kept in this browser until they are saved into the folder ---------- */
  var MEDIA = { map: {}, urls: {}, db: null };
  function idb() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('iso-v3e-media', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('f'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  MEDIA.ready = idb().then(function (db) {
    MEDIA.db = db; if (!db) return;
    return new Promise(function (res) {
      var tx = db.transaction('f', 'readonly'), st = tx.objectStore('f'), req = st.openCursor();
      req.onsuccess = function () { var c = req.result; if (c) { MEDIA.map[c.key] = c.value; c.continue(); } else res(); };
      req.onerror = function () { res(); };
    });
  });
  MEDIA.reload = function () {
    if (!MEDIA.db) return Promise.resolve();
    return new Promise(function (res) {
      var tx = MEDIA.db.transaction('f', 'readonly'), req = tx.objectStore('f').openCursor(), seen = {};
      req.onsuccess = function () { var c = req.result; if (c) { if (!MEDIA.map[c.key]) MEDIA.map[c.key] = c.value; seen[c.key] = 1; c.continue(); } else { Object.keys(MEDIA.map).forEach(function (k) { if (!seen[k]) delete MEDIA.map[k]; }); res(); } };
      req.onerror = function () { res(); };
    });
  };
  MEDIA.url = function (p) {
    if (!p) return p;
    var b = MEDIA.map[p]; if (!b) return p;
    return MEDIA.urls[p] || (MEDIA.urls[p] = URL.createObjectURL(b));
  };
  MEDIA.put = function (p, blob) {
    MEDIA.map[p] = blob; if (MEDIA.urls[p]) { URL.revokeObjectURL(MEDIA.urls[p]); delete MEDIA.urls[p]; }
    return new Promise(function (res) {
      if (!MEDIA.db) return res();
      var tx = MEDIA.db.transaction('f', 'readwrite'); tx.objectStore('f').put(blob, p); tx.oncomplete = tx.onerror = function () { res(); };
    });
  };
  MEDIA.del = function (p) {
    delete MEDIA.map[p]; if (MEDIA.urls[p]) { URL.revokeObjectURL(MEDIA.urls[p]); delete MEDIA.urls[p]; }
    return new Promise(function (res) {
      if (!MEDIA.db) return res();
      var tx = MEDIA.db.transaction('f', 'readwrite'); tx.objectStore('f').delete(p); tx.oncomplete = tx.onerror = function () { res(); };
    });
  };
  S.media = MEDIA;

  /* ---------- tiers: held back, inspiring from, public. only public and approved items show unless the owner previews more ---------- */
  S.tiers = TIERS;
  S.visible = function (it) { return !!it && PREVIEW.tiers.indexOf(it.tier) >= 0 && (it.approved === true || PREVIEW.unapproved); };
  S.visibleItems = function () { return LIB.items.filter(S.visible); };
  S.preview = function () { return { tiers: PREVIEW.tiers.slice(), unapproved: PREVIEW.unapproved }; };
  S.setPreview = function (p) {
    PREVIEW = { tiers: (p.tiers || []).filter(function (t) { return TIERNODE[t]; }), unapproved: !!p.unapproved };
    notify('preview');
  };
  S.setTier = function (id, tier) { var it = byId(id); if (!it || !TIERNODE[tier]) return; it.tier = tier; changed('tier'); };
  S.setApproved = function (id, on) { var it = byId(id); if (!it) return; it.approved = !!on; changed('tier'); };

  /* ---------- reading ---------- */
  function framesOf(it) {   // every picture an item uses, as paths
    var fr = it.frames, out = [], n;
    if (Array.isArray(fr)) return fr.slice();
    if (fr && typeof fr === 'object') { for (n = 1; n <= (fr.count || 0); n++) out.push(pattern(fr.src, n)); return out; }
    if (it.src && !isVideo(it.src)) return [it.src];
    return [];
  }
  function repSrc(it) { var f = framesOf(it); return f.length ? f[Math.floor((f.length - 1) / 2) > 3 ? 0 : 0] : null; }
  S.framesOf = framesOf; S.repSrc = repSrc;
  function filesOf(it) {   // paths an item owns (for the added-files zip)
    var o = framesOf(it); if (it.src && o.indexOf(it.src) < 0) o.push(it.src); return o;
  }

  /* ---------- keeping it tidy: no reference may point at something that is not in the library ---------- */
  function liveIds() { var o = {}; LIB.items.forEach(function (it) { o[it.id] = it; }); return o; }
  function archIds() { var o = {}; LIB.archive.forEach(function (a) { o[a.id] = a; }); return o; }
  function audit(lib) {   // returns what is wrong, empty when clean
    lib = lib || LIB; var bad = [], live = {}, arch = {}, tags = {};
    lib.items.forEach(function (it) { if (live[it.id]) bad.push('duplicate id ' + it.id); live[it.id] = it; });
    lib.archive.forEach(function (a) { if (arch[a.id]) bad.push('duplicate archive ' + a.id); if (live[a.id]) bad.push('both live and archived ' + a.id); arch[a.id] = a; });
    (lib.rooms || []).forEach(function (r) { tags[r.id] = 1; });
    lib.items.forEach(function (it) {
      (it.links || []).forEach(function (l) { if (!live[l]) bad.push(it.id + ' links to missing ' + l); if (l === it.id) bad.push(it.id + ' links to itself'); });
      if (it.companionOf && !live[it.companionOf]) bad.push(it.id + ' belongs to missing ' + it.companionOf);
      (it.rooms || []).forEach(function (r) { if (!tags[r]) bad.push(it.id + ' has unknown tag ' + r); });
    });
    (lib.cycles || []).forEach(function (c) { c.items.forEach(function (id) { if (!live[id]) bad.push('cycle ' + c.id + ' holds missing ' + id); }); });
    lib.archive.forEach(function (a) {
      var r = a.refs || {};
      (r.links || []).forEach(function (l) { if (!live[l.from] && !arch[l.from]) bad.push('archive ' + a.id + ' remembers a link from missing ' + l.from); });
      if (a.cause && !arch[a.cause]) bad.push('archive ' + a.id + ' has missing cause ' + a.cause);
      if (a.item.companionOf && !live[a.item.companionOf] && !arch[a.item.companionOf]) bad.push('archived ' + a.id + ' belongs to missing ' + a.item.companionOf);
    });
    return bad;
  }
  S.audit = function () { return audit(); };
  function heal(lib) {
    var live = {}, arch = {}, tags = {}, seen = {}, i;
    lib.items = lib.items.filter(function (it) { if (!it || !it.id || seen[it.id]) return false; seen[it.id] = 1; return true; });
    lib.archive = (lib.archive || []).filter(function (a) { if (!a || !a.item || !a.id || seen[a.id]) return false; seen[a.id] = 1; return true; });
    lib.items.forEach(function (it) { live[it.id] = 1; }); lib.archive.forEach(function (a) { arch[a.id] = 1; });
    lib.rooms = lib.rooms || []; lib.rooms.forEach(function (r) { tags[r.id] = r; });
    lib.cycles = lib.cycles && lib.cycles.length ? lib.cycles : [{ id: 'cycle', items: [] }];
    function fix(it) {
      if (!TIERNODE[it.tier]) it.tier = 'held';
      it.rooms = (it.rooms || (it.room ? [it.room] : [])).filter(function (r, k, a) { return a.indexOf(r) === k; }); delete it.room;
      it.rooms.forEach(function (r) { if (!tags[r]) { tags[r] = { id: r, label: String(r).replace(/-/g, ' '), custom: true }; lib.rooms.push(tags[r]); } });
    }
    lib.items.forEach(function (it) {
      fix(it);
      if (it.links) { it.links = it.links.filter(function (l, k, a) { return live[l] && l !== it.id && a.indexOf(l) === k; }); if (!it.links.length) delete it.links; }
      if (it.companionOf && (!live[it.companionOf] || it.companionOf === it.id)) delete it.companionOf;
    });
    lib.cycles.forEach(function (c) { c.items = (c.items || []).filter(function (id, k, a) { return live[id] && a.indexOf(id) === k; }); });
    lib.archive.forEach(function (a) {
      fix(a.item); a.refs = a.refs || {}; a.refs.links = (a.refs.links || []).filter(function (l) { return live[l.from] || arch[l.from]; });
      a.refs.cycles = (a.refs.cycles || []);
      if (a.cause && !arch[a.cause]) delete a.cause;
      if (a.item.companionOf && !live[a.item.companionOf] && !arch[a.item.companionOf]) delete a.item.companionOf;
      if (a.item.links) a.item.links = a.item.links.filter(function (l) { return live[l] || arch[l]; });
    });
    lib.rooms = lib.rooms.filter(function (r) {   // a tag somebody made that nothing uses any more goes away
      if (!r.custom) return true;
      return lib.items.some(function (it) { return it.rooms.indexOf(r.id) >= 0; }) || lib.archive.some(function (a) { return a.item.rooms.indexOf(r.id) >= 0; });
    });
    if (SEQS.indexOf(lib.sequence) < 0) lib.sequence = 'selected';
    return lib;
  }
  function prepare(lib) {
    var used = {};
    lib.items.forEach(function (it) { if (it.id) used[it.id] = 1; });
    lib.archive = lib.archive || [];
    lib.archive.forEach(function (a) { if (a.id) used[a.id] = 1; });
    lib.items.forEach(function (it) { if (!it.id) { var b = slug((it.group || '') + '-' + (it.title || it.type)), n = 1, id = b; while (used[id]) id = b + '-' + (++n); it.id = id; used[id] = 1; } });
    return heal(lib);
  }


  /* ---------- the file is a graph: nodes and edges. In memory the same graph is kept as items that carry their own edges. ---------- */
  var OWN = { group: 1, rooms: 1, links: 1, companionOf: 1, tier: 1 };
  function itemEdges(it, themes) {   // the edges an item has, as written in the file
    var e = [{ from: it.id, rel: 'in', to: 'sheet:' + it.group }];
    (it.rooms || []).forEach(function (r) { e.push({ from: it.id, rel: themes[r] ? 'theme' : 'room', to: (themes[r] ? 'theme:' : 'room:') + r }); });
    if (it.companionOf) e.push({ from: it.id, rel: 'with', to: it.companionOf });
    e.push({ from: it.id, rel: 'tier', to: TIERNODE[it.tier] || TIERNODE.held });
    return e;
  }
  function graphOut(lib) {
    var themes = {}, nodes = [], edges = [], done = {};
    lib.rooms.forEach(function (r) { if (r.custom) themes[r.id] = 1; });
    lib.groups.forEach(function (g) { var n = clone(g); n.kind = 'sheet'; n.id = 'sheet:' + g.id; n = Object.assign({ id: n.id, kind: 'sheet' }, n); nodes.push(n); });
    lib.rooms.forEach(function (r) { nodes.push({ id: (r.custom ? 'theme:' : 'room:') + r.id, kind: r.custom ? 'theme' : 'room', label: r.label }); });
    lib.cycles.forEach(function (c) { nodes.push({ id: 'seq:' + c.id, kind: 'sequence', title: c.id }); });
    TIERS.forEach(function (t) { nodes.push({ id: TIERNODE[t.id], kind: 'tier', label: t.label }); });
    function plain(it) { var n = { id: it.id, kind: 'item' }; Object.keys(it).forEach(function (k) { if (k !== 'id' && !OWN[k]) n[k] = it[k]; }); return n; }
    lib.items.forEach(function (it) { nodes.push(plain(it)); });
    lib.items.forEach(function (it) {
      itemEdges(it, themes).forEach(function (x) { edges.push(x); });
      (it.links || []).forEach(function (l) { var k = [it.id, l].sort().join('|'); if (!done[k]) { done[k] = 1; edges.push({ from: it.id, rel: 'link', to: l }); } });
    });
    lib.cycles.forEach(function (c) { c.items.forEach(function (id) { edges.push({ from: id, rel: 'cycle', to: 'seq:' + c.id }); }); });
    var out = { format: 'graph', version: 2, rev: lib.rev, sequence: lib.sequence };
    Object.keys(lib).forEach(function (k) { if (['items', 'groups', 'rooms', 'cycles', 'archive', 'version', 'rev', 'sequence', 'format', 'nodes', 'edges'].indexOf(k) < 0) out[k] = lib[k]; });
    out.nodes = nodes; out.edges = edges;
    out.archive = lib.archive.map(function (a) {
      var r = a.refs || {}, rem = [];
      (r.links || []).forEach(function (l) { rem.push({ from: l.from, rel: 'link' }); });
      (r.cycles || []).forEach(function (c) { rem.push({ rel: 'cycle', to: 'seq:' + c.id, i: c.i }); });
      var ed = itemEdges(a.item, themes); (a.item.links || []).forEach(function (l) { ed.push({ from: a.id, rel: 'link', to: l }); });
      var e = { id: a.id, node: plain(a.item), edges: ed, remembered: rem, at: a.at, archivedAt: a.archivedAt };
      if (a.cause) e.cause = a.cause; return e;
    });
    return out;
  }
  function graphIn(g) {
    if (!g || !g.nodes) return g;   // already flat
    var lib = { version: 1, rev: g.rev, sequence: g.sequence, groups: [], rooms: [], items: [], cycles: [], archive: [] }, idx = {};
    Object.keys(g).forEach(function (k) { if (['nodes', 'edges', 'archive', 'format', 'version', 'rev', 'sequence'].indexOf(k) < 0) lib[k] = g[k]; });
    g.nodes.forEach(function (n) {
      var c = clone(n), k = c.kind; delete c.kind;
      if (k === 'sheet') { c.id = c.id.replace(/^sheet:/, ''); lib.groups.push(c); }
      else if (k === 'room' || k === 'theme') { var r = { id: c.id.replace(/^(room|theme):/, ''), label: c.label }; if (k === 'theme') r.custom = true; lib.rooms.push(r); }
      else if (k === 'sequence') lib.cycles.push({ id: c.id.replace(/^seq:/, ''), items: [] });
      else if (k === 'item') { c.rooms = []; lib.items.push(c); idx[c.id] = c; }
    });
    function apply(it, e, byCycle) {
      var t = String(e.to || '');
      if (e.rel === 'in') it.group = t.replace(/^sheet:/, '');
      else if (e.rel === 'room' || e.rel === 'theme') it.rooms.push(t.replace(/^(room|theme):/, ''));
      else if (e.rel === 'with') it.companionOf = t;
      else if (e.rel === 'tier') it.tier = TIERID[t] || 'held';
      else if (e.rel === 'link') { (it.links = it.links || []).push(t); }
    }
    (g.edges || []).forEach(function (e) {
      var it = idx[e.from];
      if (e.rel === 'link') { var o = idx[e.to]; if (it && o) { (it.links = it.links || []).push(o.id); (o.links = o.links || []).push(it.id); } return; }
      if (e.rel === 'cycle') { var c = lib.cycles.filter(function (x) { return 'seq:' + x.id === e.to; })[0]; if (c && it) c.items.push(it.id); return; }
      if (it) apply(it, e);
    });
    (g.archive || []).forEach(function (a) {
      var it = clone(a.node); delete it.kind; it.rooms = []; var refs = { links: [], cycles: [] };
      (a.edges || []).forEach(function (e) { if (e.rel === 'link') (it.links = it.links || []).push(e.to); else apply(it, e); });
      (a.remembered || []).forEach(function (r) { if (r.rel === 'link') refs.links.push({ from: r.from }); else if (r.rel === 'cycle') refs.cycles.push({ id: String(r.to).replace(/^seq:/, ''), i: r.i }); });
      var en = { id: a.id || it.id, item: it, at: a.at || 0, refs: refs, archivedAt: a.archivedAt }; if (a.cause) en.cause = a.cause; lib.archive.push(en);
    });
    if (!lib.cycles.length) lib.cycles = [{ id: 'cycle', items: [] }];
    return lib;
  }
  S.graph = function () { return graphOut(LIB); };
  S.places = function (id) {   // everywhere a node is referenced: sheet, rooms, themes, the cycle, linked items, its parent, its companions
    var it = byId(id); if (!it) return [];
    var out = [], g = S.groupOf(it.group); out.push({ kind: 'sheet', id: 'sheet:' + it.group, label: g ? (g.title || g.id) : it.group });
    it.rooms.forEach(function (r) { var t = LIB.rooms.filter(function (x) { return x.id === r; })[0]; out.push({ kind: t && t.custom ? 'theme' : 'room', id: nid('tag', r), label: t ? t.label : r }); });
    if (S.inCycle(id)) out.push({ kind: 'sequence', id: 'seq:cycle', label: 'cycle' });
    out.push({ kind: 'tier', id: TIERNODE[it.tier], label: TIERS.filter(function (t) { return t.id === it.tier; })[0].label + (it.approved === true ? ', approved' : ', not approved') });
    (it.links || []).forEach(function (l) { var o = byId(l); if (o) out.push({ kind: 'item', id: l, label: o.title }); });
    if (it.companionOf) { var p = byId(it.companionOf); if (p) out.push({ kind: 'parent', id: p.id, label: p.title }); }
    LIB.items.forEach(function (o) { if (o.companionOf === id) out.push({ kind: 'companion', id: o.id, label: o.title }); });
    return out;
  };

  /* ---------- load and save ---------- */
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ hashes: S.known, lib: LIB })); } catch (e) { S.saveError = true; }
  }
  /* ---------- the graph tells everyone: any change notifies the nodes it touched and everything that watches them ---------- */
  var subs = {}, sigs = {};
  function signatures() {
    var o = {}, sheets = {}, tags = {}, i;
    LIB.items.forEach(function (it) {
      o[it.id] = 'L' + JSON.stringify(it);
      (sheets[it.group] = sheets[it.group] || []).push(it.id);
      it.rooms.forEach(function (r) { (tags[r] = tags[r] || []).push(it.id); });
    });
    LIB.archive.forEach(function (a) { o[a.id] = 'A'; });
    LIB.groups.forEach(function (g) { o[nid('sheet', g.id)] = 'S' + JSON.stringify(g) + (sheets[g.id] || []).join(','); });
    LIB.rooms.forEach(function (r) { o[nid('tag', r)] = 'T' + JSON.stringify(r) + (tags[r.id] || []).join(','); });
    LIB.cycles.forEach(function (c) { o['seq:' + c.id] = 'C' + c.items.join(','); });
    o['seq:order'] = 'O' + LIB.sequence;
    o['view:preview'] = 'V' + PREVIEW.tiers.join(',') + PREVIEW.unapproved;
    TIERS.forEach(function (t) { o[TIERNODE[t.id]] = 'R' + LIB.items.filter(function (it) { return it.tier === t.id; }).map(function (it) { return it.id; }).join(','); });
    return o;
  }
  function nid(kind, g) { var id = g && g.id ? g.id : g; return kind === 'tag' ? (isTheme(id) ? 'theme:' : 'room:') + id : kind + ':' + id; }
  function isTheme(id) { var r = LIB.rooms.filter(function (x) { return x.id === id; })[0]; return !!(r && r.custom); }
  function emit(touched, op, before) {
    var after = sigs;
    touched.forEach(function (id) {
      var b = before[id], a = after[id], kind = !b ? 'added' : !a ? 'purged' : a === 'A' ? 'removed' : b === 'A' ? 'restored' : 'changed';
      (subs[id] || []).slice().forEach(function (f) { try { f({ id: id, kind: kind, op: op, touched: touched }); } catch (e) { if (window.console) console.error(e); } });
    });
    (subs['*'] || []).slice().forEach(function (f) { try { f({ id: '*', kind: 'changed', op: op, touched: touched }); } catch (e) { if (window.console) console.error(e); } });
  }
  S.subscribe = function (id, f) {
    (subs[id] = subs[id] || []).push(f);
    return function () { subs[id] = (subs[id] || []).filter(function (x) { return x !== f; }); };
  };
  S.on = function (f) { return S.subscribe('*', f); };
  function notify(op) {
    var before = sigs; sigs = signatures(); var touched = [], seen = {};
    Object.keys(before).concat(Object.keys(sigs)).forEach(function (k) { if (!seen[k]) { seen[k] = 1; if (before[k] !== sigs[k]) touched.push(k); } });
    if (touched.length) emit(touched, op, before);
  }
  function changed(what) {
    heal(LIB); save();
    var bad = audit(); if (bad.length && window.console) console.warn('library:', bad);
    notify(what);
  }
  window.addEventListener('storage', function (e) {   // another tab changed the library: this one follows
    if (e.key !== KEY || !e.newValue || !LIB) return;
    try {
      var st = JSON.parse(e.newValue); LIB = prepare(graphIn(st.lib)); S.known = st.hashes || S.known;
      MEDIA.reload().then(function () { notify('sync'); });
    } catch (x) {}
  });
  S.known = [];
  S.load = function () {
    return MEDIA.ready.then(function () { return fetch('library.json', { cache: 'no-cache' }); }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
      fileText = t; fileHash = hash(t);
      var file = graphIn(JSON.parse(t)), stored = null;
      try { stored = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
      if (stored && stored.lib && stored.hashes && stored.hashes.indexOf(fileHash) >= 0) { LIB = prepare(graphIn(stored.lib)); S.known = stored.hashes; }
      else {
        if (stored && stored.lib) { try { localStorage.setItem(KEYP, JSON.stringify(stored)); } catch (e) {} notice = 'a different library.json was found. the edits kept in this browser are saved under previous.'; }
        LIB = prepare(file); S.known = [fileHash];
      }
      sigs = signatures(); save(); return LIB;
    });
  };
  S.data = function () { return LIB; };
  S.notice = function () { return notice; };
  S.clearNotice = function () { notice = ''; };
  S.hasPrev = function () { try { return !!localStorage.getItem(KEYP); } catch (e) { return false; } };
  S.usePrev = function () {
    var p = null; try { p = JSON.parse(localStorage.getItem(KEYP) || 'null'); } catch (e) {}
    if (!p || !p.lib) return false; LIB = prepare(graphIn(p.lib)); S.known = (p.hashes || []).concat([fileHash]); notice = ''; try { localStorage.removeItem(KEYP); } catch (e) {} changed('reset'); return true;
  };
  S.resetToFile = function () {
    try { localStorage.setItem(KEYP, JSON.stringify({ hashes: S.known, lib: LIB })); } catch (e) {}
    LIB = prepare(graphIn(JSON.parse(fileText))); S.known = [fileHash]; changed('reset');
  };
  function clean(o) { return JSON.stringify(graphOut(o), function (k, v) { return k.charAt(0) === '_' ? undefined : v; }, 1) + '\n'; }
  S.json = function () { return clean(LIB); };
  S.exportText = function () { var t = clean(LIB); S.known.push(hash(t)); save(); return t; };
  S.importText = function (t) {
    var lib; try { lib = JSON.parse(t); } catch (e) { return 'that is not a library.json'; }
    if (!lib || !(Array.isArray(lib.items) || Array.isArray(lib.nodes))) return 'that is not a library.json';
    try { localStorage.setItem(KEYP, JSON.stringify({ hashes: S.known, lib: LIB })); } catch (e) {}
    LIB = prepare(graphIn(lib)); S.known.push(hash(clean(LIB))); S.known.push(hash(t)); changed('import'); return '';
  };

  /* ---------- items ---------- */
  function byId(id) { return LIB.items.filter(function (it) { return it.id === id; })[0] || null; }
  S.get = byId;
  S.groupOf = function (id) { return LIB.groups.filter(function (g) { return g.id === id; })[0]; };
  function uniqueId(base) {
    var used = {}; LIB.items.forEach(function (it) { used[it.id] = 1; }); LIB.archive.forEach(function (a) { used[a.id] = 1; });
    var id = base, n = 1; while (used[id]) id = base + '-' + (++n); return id;
  }
  S.uniquePath = function (name) {   // media/added/<name>, never over something already there
    var base = 'media/added/' + slug(name.replace(/\.[^.]+$/, '')), ext = (name.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase(), p = base + ext, n = 1;
    var taken = {}; LIB.items.concat(LIB.archive.map(function (a) { return a.item; })).forEach(function (it) { filesOf(it).forEach(function (f) { taken[f] = 1; }); });
    while (taken[p] || MEDIA.map[p]) p = base + '-' + (++n) + ext;
    return p;
  };
  S.add = function (o) {   // {group,type,title,src,frames,rooms,caption}
    var g = o.group, it = { id: uniqueId(slug(g + '-' + o.title)), group: g, type: o.type || 'photo', title: o.title, tier: o.tier || 'held', approved: !!o.approved };
    if (o.src) it.src = o.src; if (o.frames) it.frames = o.frames; if (o.rate) it.rate = o.rate; it.rooms = (o.rooms || []).slice(); if (o.caption) it.caption = o.caption;
    var at = -1; LIB.items.forEach(function (x, i) { if (x.group === g) at = i; });
    if (at < 0) LIB.items.push(it); else LIB.items.splice(at + 1, 0, it);
    if (!S.groupOf(g)) LIB.groups.push({ id: g, title: g, view: 'set', mode: 'watch', hold: 8, treatment: 'original' });
    delete stats[repSrc(it)]; changed('add'); return it;
  };
  S.update = function (id, patch) {
    var it = byId(id); if (!it) return;
    Object.keys(patch).forEach(function (k) { if (patch[k] === '' || patch[k] == null) delete it[k]; else it[k] = patch[k]; });
    changed('update');
  };
  S.setTags = function (id, tags) { var it = byId(id); if (!it) return; it.rooms = tags.slice(); changed('tags'); };
  S.toggleTag = function (id, tag) {
    var it = byId(id); if (!it) return; var i = it.rooms.indexOf(tag); if (i >= 0) it.rooms.splice(i, 1); else it.rooms.push(tag); changed('tags');
  };
  S.addTag = function (label) {
    var id = slug(label); if (id === 'item') return null;
    if (!LIB.rooms.some(function (r) { return r.id === id; })) LIB.rooms.push({ id: id, label: String(label).toLowerCase().trim(), custom: true });
    changed('tags'); return id;
  };
  S.link = function (a, b, on) {
    var x = byId(a), y = byId(b); if (!x || !y || a === b) return;
    [[x, b], [y, a]].forEach(function (p) {
      var l = p[0].links || (p[0].links = []), i = l.indexOf(p[1]);
      if (on && i < 0) l.push(p[1]); if (!on && i >= 0) l.splice(i, 1); if (!l.length) delete p[0].links;
    });
    changed('links');
  };
  S.setParent = function (id, parent) {
    var it = byId(id); if (!it) return; if (!parent || parent === id || !byId(parent) || byId(parent).companionOf === id) delete it.companionOf; else it.companionOf = parent; changed('links');
  };
  function cycle() { return LIB.cycles[0]; }
  S.inCycle = function (id) { return cycle().items.indexOf(id) >= 0; };
  S.toggleCycle = function (id) { var c = cycle(), i = c.items.indexOf(id); if (i >= 0) c.items.splice(i, 1); else if (byId(id)) c.items.push(id); changed('cycle'); };
  S.cycleItems = function (all) { return cycle().items.map(byId).filter(function (it) { return it && (all || S.visible(it)); }); };
  S.move = function (id, beforeId, scope) {   // put id just before beforeId (or at the end)
    if (id === beforeId) return;
    if (scope === 'cycle') {
      var c = cycle().items, i = c.indexOf(id); if (i < 0) return; c.splice(i, 1);
      var j = beforeId ? c.indexOf(beforeId) : -1; if (j < 0) c.push(id); else c.splice(j, 0, id);
    } else {
      var a = LIB.items, k = -1; a.forEach(function (x, n) { if (x.id === id) k = n; }); if (k < 0) return;
      var it = a.splice(k, 1)[0], b = -1; if (beforeId) a.forEach(function (x, n) { if (x.id === beforeId) b = n; });
      if (b < 0) { var last = -1; a.forEach(function (x, n) { if (x.group === it.group) last = n; }); if (last < 0) a.push(it); else a.splice(last + 1, 0, it); } else a.splice(b, 0, it);
    }
    LIB.sequence = 'selected'; changed('move');
  };
  S.step = function (id, d, scope, list) {   // one place up (-1) or down (1) among the ids of the list on screen
    var i = list.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= list.length) return;
    S.move(id, d < 0 ? list[j] : (list[j + 1] || null), scope);
  };

  /* ---------- the archive: leaving removes the item from everything; coming back puts it back ---------- */
  function descendants(id) {   // items that only exist beside this one
    var out = [], todo = [id], seen = {};
    while (todo.length) { var p = todo.pop(); LIB.items.forEach(function (it) { if (it.companionOf === p && !seen[it.id]) { seen[it.id] = 1; out.push(it.id); todo.push(it.id); } }); }
    return out;
  }
  S.archive = function (id) {
    var root = byId(id); if (!root) return;
    var ids = [id].concat(descendants(id)), idx = {}, i;
    LIB.items.forEach(function (it, n) { idx[it.id] = n; });
    var entries = ids.map(function (x) {
      var it = byId(x), refs = { links: [], cycles: [] };
      LIB.items.forEach(function (o) { if (o.links && o.links.indexOf(x) >= 0) refs.links.push({ from: o.id }); });
      LIB.cycles.forEach(function (c) { var k = c.items.indexOf(x); if (k >= 0) refs.cycles.push({ id: c.id, i: k }); });
      return { id: x, item: clone(it), at: idx[x], refs: refs, cause: x === id ? undefined : id, archivedAt: Date.now() };
    });
    var gone = {}; ids.forEach(function (x) { gone[x] = 1; });
    LIB.items = LIB.items.filter(function (it) { return !gone[it.id]; });
    LIB.items.forEach(function (o) { if (o.links) { o.links = o.links.filter(function (l) { return !gone[l]; }); if (!o.links.length) delete o.links; } });
    LIB.cycles.forEach(function (c) { c.items = c.items.filter(function (x) { return !gone[x]; }); });
    // an item that was already waiting in the archive and remembered a link from a leaving item keeps it as is
    entries.forEach(function (e) { LIB.archive.push(e); });
    changed('archive');
  };
  S.restore = function (id) {
    var e = archIds()[id]; if (!e) return;
    if (e.cause && archIds()[e.cause]) return S.restore(e.cause);
    var set = LIB.archive.filter(function (a) { return a.id === id || a.cause === id; }).sort(function (a, b) { return a.at - b.at; });
    var back = {}; set.forEach(function (a) { back[a.id] = 1; });
    LIB.archive = LIB.archive.filter(function (a) { return !back[a.id]; });
    set.forEach(function (a) { var it = clone(a.item); LIB.items.splice(Math.min(a.at, LIB.items.length), 0, it); });
    var live = liveIds(), arch = archIds();
    set.forEach(function (a) {
      var it = live[a.id] || byId(a.id), r = a.refs || {};
      (r.links || []).forEach(function (l) {
        var o = liveIds()[l.from] || (arch[l.from] && arch[l.from].item);
        if (o) { o.links = o.links || []; if (o.links.indexOf(a.id) < 0) o.links.push(a.id); }
      });
      (r.cycles || []).forEach(function (cr) {
        var c = LIB.cycles.filter(function (x) { return x.id === cr.id; })[0]; if (!c || c.items.indexOf(a.id) >= 0) return;
        c.items.splice(Math.min(cr.i, c.items.length), 0, a.id);
      });
    });
    // links the restored items held to things that are still away wait in the archive until those return
    changed('restore');
  };
  S.purge = function (id) {   // delete for good: the item and every memory of it
    var e = archIds()[id]; if (!e) return;
    var gone = {}; gone[id] = 1; LIB.archive.forEach(function (a) { if (a.cause === id) gone[a.id] = 1; });
    LIB.archive = LIB.archive.filter(function (a) { return !gone[a.id]; });
    LIB.archive.forEach(function (a) {
      a.refs.links = a.refs.links.filter(function (l) { return !gone[l.from]; });
      if (a.item.links) a.item.links = a.item.links.filter(function (l) { return !gone[l]; });
      if (a.item.companionOf && gone[a.item.companionOf]) delete a.item.companionOf;
    });
    Object.keys(gone).forEach(function (g) { delete stats[g]; });
    changed('purge');
  };
  S.setSequence = function (m) { if (SEQS.indexOf(m) < 0) return; LIB.sequence = m; if (m === 'shuffler') S.seed = (Math.random() * 1e9) | 0; changed('sequence'); };
  S.seqs = SEQS;

  /* ---------- the order things are shown in ---------- */
  var stats = {};
  try { stats = JSON.parse(localStorage.getItem('iso-v3e-stats') || '{}'); } catch (e) {}
  S.statsFor = function (it) { var s = repSrc(it); return s ? stats[s] : null; };
  function measure(src) {
    return new Promise(function (res) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () {
        try {
          var N = 24, c = document.createElement('canvas'); c.width = c.height = N; var x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(im, 0, 0, N, N); var d = x.getImageData(0, 0, N, N).data, L = 0, sx = 0, sy = 0, sw = 0, sa = 0, n = N * N, i;
          for (i = 0; i < d.length; i += 4) {
            var r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn, h = 0, s = mx ? dl / mx : 0;
            L += .2126 * r + .7152 * g + .0722 * b;
            if (dl > 0) { h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; h *= 60; if (h < 0) h += 360; }
            var w = s * mx; sx += Math.cos(h * Math.PI / 180) * w; sy += Math.sin(h * Math.PI / 180) * w; sw += w; sa += s;
          }
          var hue = sw > 0 ? Math.atan2(sy, sx) * 180 / Math.PI : 0; if (hue < 0) hue += 360;
          res([+(L / n).toFixed(4), +hue.toFixed(1), +(sa / n).toFixed(4)]);
        } catch (e) { res(null); }
      };
      im.onerror = function () { res(null); }; im.src = MEDIA.url(src);
    });
  }
  S.measure = function (items) {   // fills in brightness and hue from each item's first picture
    var todo = items.map(repSrc).filter(function (s, i, a) { return s && !stats[s] && a.indexOf(s) === i; });
    return Promise.all(todo.map(function (s) { return measure(s).then(function (v) { if (v) stats[s] = v; }); })).then(function () {
      try { localStorage.setItem('iso-v3e-stats', JSON.stringify(stats)); } catch (e) {}
    });
  };
  function rng(sd) { sd = (sd >>> 0) || 1; return function () { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }; }
  S.seed = 12345;
  S.order = function (items, mode) {
    mode = mode || LIB.sequence; var out = items.slice(), i;
    if (mode === 'woven') {
      var order = [], by = {}; items.forEach(function (it) { if (!by[it.type]) { by[it.type] = []; order.push(it.type); } by[it.type].push(it); });
      out = []; var more = true; while (more) { more = false; order.forEach(function (t) { if (by[t].length) { out.push(by[t].shift()); more = true; } }); }
    } else if (mode === 'shuffler') {
      var r = rng(S.seed); for (i = out.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
    } else if (mode === 'light' || mode === 'colour') {
      var k = out.map(function (it, n) {
        var s = S.statsFor(it), key = Infinity;
        if (s) key = mode === 'light' ? s[0] : (s[2] < .12 ? -1 + s[0] : s[1] / 360);
        return { it: it, key: key, n: n };
      });
      k.sort(function (a, b) { return a.key === b.key ? a.n - b.n : a.key - b.key; });
      out = k.map(function (x) { return x.it; });
    }
    return out;
  };

  /* ---------- the added files as a zip (stored, not squeezed) ---------- */
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {   // [{name, data:Uint8Array}] -> Blob
    var parts = [], cen = [], off = 0, enc = new TextEncoder();
    function u16(n) { return [n & 255, (n >>> 8) & 255]; } function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function (f) {
      var nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      var h = new Uint8Array([0x50, 0x4b, 3, 4].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0)));
      parts.push(h, nm, f.data);
      cen.push(new Uint8Array([0x50, 0x4b, 1, 2].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += h.length + nm.length + sz;
    });
    var cl = 0; cen.forEach(function (c) { cl += c.length; });
    var end = new Uint8Array([0x50, 0x4b, 5, 6].concat(u16(0), u16(0), u16(files.length), u16(files.length), u32(cl), u32(off), u16(0)));
    return new Blob(parts.concat(cen, [end]), { type: 'application/zip' });
  }
  S.addedPaths = function () {
    var used = {}; LIB.items.concat(LIB.archive.map(function (a) { return a.item; })).forEach(function (it) { filesOf(it).forEach(function (f) { used[f] = 1; }); });
    return Object.keys(MEDIA.map).filter(function (p) { return used[p]; });
  };
  S.zip = function () {
    var text = S.exportText(), enc = new TextEncoder(), files = [{ name: 'library.json', data: enc.encode(text) }], paths = S.addedPaths();
    return Promise.all(paths.map(function (p) { return MEDIA.map[p].arrayBuffer().then(function (b) { files.push({ name: p, data: new Uint8Array(b) }); }); })).then(function () { return zip(files); });
  };
  S.cleanMedia = function () {   // forget stored files nothing uses
    var keep = {}; S.addedPaths().forEach(function (p) { keep[p] = 1; });
    return Promise.all(Object.keys(MEDIA.map).filter(function (p) { return !keep[p]; }).map(MEDIA.del));
  };

  window.ISOLib = S;
})();
