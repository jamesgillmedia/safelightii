/* Application text. The wording lives in content.json (a copy is also in #seed, so the page still opens if that file cannot be fetched). Edits stay in this browser. A saved copy is used only when its version matches content.json. */
(function () {
  'use strict';

  var STORE = 'tisotext:v2', MODE_KEY = 'tisotext:mode', HOLD_MS = 1000;
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var C = null, sections = [], byId = {};
  var edits = {}, stale = {};
  var els = {};
  var storageOk = true, saveTimer = 0, savedTimer = 0, toastTimer = 0, undoSnap = null;

  /* ---------- mode ---------- */
  function setMode(m, remember) {
    root.setAttribute('data-mode', m);
    [].forEach.call(document.querySelectorAll('.modes button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === m)); });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', m === 'red' ? '#090203' : '#0e0d0b');
    if (remember) { try { localStorage.setItem(MODE_KEY, m); } catch (e) {} }
  }
  setMode(root.getAttribute('data-mode') === 'red' ? 'red' : 'bit', false);
  [].forEach.call(document.querySelectorAll('.modes button'), function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode, true); }); });

  /* ---------- grain: scattered by hand-ish rules, not a regular pattern ---------- */
  (function grain() {
    try { drawGrain(); } catch (e) {}
    function drawGrain() {
    var n = 512, c = document.createElement('canvas'), g, im, d, i, x, y, s = 0x2f6b9d1;
    c.width = c.height = n; g = c.getContext('2d'); if (!g) return;
    function rnd() { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    var G = 12, field = [];
    for (i = 0; i < G * G; i++) field.push(rnd());
    function f(px, py) {
      var gx = px / n * G, gy = py / n * G, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      var a = field[(y0 % G) * G + (x0 % G)], b = field[(y0 % G) * G + ((x0 + 1) % G)], c2 = field[((y0 + 1) % G) * G + (x0 % G)], d2 = field[((y0 + 1) % G) * G + ((x0 + 1) % G)];
      return (a + (b - a) * tx) * (1 - ty) + (c2 + (d2 - c2) * tx) * ty;
    }
    im = g.createImageData(n, n); d = im.data;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var p = .035 + .2 * Math.pow(f(x, y), 1.6);
      if (rnd() < p) { var a = 140 + rnd() * 115; i = (y * n + x) * 4; d[i + 3] = a; if (rnd() < .18 && x < n - 1) d[i + 7] = a * .7; }
    }
    g.putImageData(im, 0, 0);
    var url = 'url(' + c.toDataURL('image/png') + ')', gr = $('grain');
    if (!gr) return;
    gr.style.webkitMaskImage = url; gr.style.maskImage = url;
    }
  })();

  /* ---------- storage ---------- */
  function hash(str) { var h = 5381, i; for (i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return String(h >>> 0); }
  function loadStore(version) {
    edits = {}; stale = {};
    try { localStorage.removeItem('tisotext:v1'); } catch (e) {}
    var raw;
    try { raw = localStorage.getItem(STORE); }
    catch (e) { storageOk = false; return; }
    if (raw == null || raw === '') return;
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object' || o.v !== version || !o.edits || typeof o.edits !== 'object') return;
      edits = o.edits;
      stale = (o.stale && typeof o.stale === 'object') ? o.stale : {};
    } catch (e) { edits = {}; stale = {}; }
  }
  function writeNow() {
    saveTimer = 0;
    if (!C) return;
    try { localStorage.setItem(STORE, JSON.stringify({ v: C.version || 0, edits: edits, stale: stale })); storageOk = true; flashSaved(true); }
    catch (e) { storageOk = false; flashSaved(false); }
  }
  function queueSave() { clearTimeout(saveTimer); saveTimer = setTimeout(writeNow, 250); }
  function flushSave() { if (saveTimer) { clearTimeout(saveTimer); writeNow(); } }
  function flashSaved(ok) {
    var el = els.saved; clearTimeout(savedTimer);
    el.textContent = ok ? 'Saved' : 'Not saved: storage is unavailable';
    el.classList.toggle('warn', !ok); el.classList.add('on');
    if (ok) savedTimer = setTimeout(function () { el.classList.remove('on'); }, 900);
  }

  /* ---------- text helpers ---------- */
  function current(id) { var s = byId[id], e = edits[id]; return e && e.b === hash(s.body) ? e.t : s.body; }
  function isEdited(id) { return current(id) !== byId[id].body; }
  function words(t) { var m = t.trim().match(/\S+/g); return m ? m.length : 0; }
  function chars(t) { return Array.from(t).length; }
  function fmt(n) { return n.toLocaleString('en-CA'); }
  var MARK = /\[your words[^\]\n]*\]/gi;
  function clean(t) {
    return t.replace(MARK, '').replace(/[ \t]+$/gm, '').replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
  }
  function isLead(s) { return !!(s && (s.role === 'title' || s.id === 'title-block')); }
  function fileText(kind) {
    var out = [], i, s, lead = null;
    for (i = 0; i < sections.length; i++) if (isLead(sections[i])) { lead = sections[i]; break; }
    var head = (lead && lead.title) || (C && C.title) || '';
    out.push(kind === 'md' ? '# ' + head : head);
    if (lead) { var b = current(lead.id).trim(); if (b) out.push(b); }
    else if (C && C.subtitle) out.push(C.subtitle);
    for (i = 0; i < sections.length; i++) {
      s = sections[i]; if (s === lead) continue;
      out.push((kind === 'md' ? '## ' : '') + s.title, current(s.id).trim());
    }
    return out.join('\n\n') + '\n';
  }
  function allClean() {
    var out = [], i, s, lead = null;
    for (i = 0; i < sections.length; i++) if (isLead(sections[i])) { lead = sections[i]; break; }
    for (i = 0; i < sections.length; i++) {
      s = sections[i];
      var body = clean(current(s.id));
      out.push(s === lead ? (s.title + (body ? '\n\n' + body : '')) : (s.title + '\n\n' + body));
    }
    return out.join('\n\n\n') + '\n';
  }

  /* ---------- feedback ---------- */
  function toast(msg, undo) {
    var t = els.toast; clearTimeout(toastTimer);
    t.textContent = msg; t.classList.remove('act-on');
    if (undo) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo';
      b.addEventListener('click', function () { undo(); t.classList.remove('on', 'act-on'); });
      t.appendChild(b); t.classList.add('act-on');
    }
    t.classList.add('on');
    toastTimer = setTimeout(function () { t.classList.remove('on', 'act-on'); }, undo ? 9000 : 2600);
  }
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); else fallback();
  }
  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function stamp() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  /* ---------- sections ---------- */
  function renderRead(s, text) {
    var box = s.read; box.textContent = '';
    if (!text) { var e = document.createElement('span'); e.className = 'empty'; e.textContent = 'Tap to write'; box.appendChild(e); return; }
    var last = 0, m; MARK.lastIndex = 0;
    while ((m = MARK.exec(text))) {
      if (m.index > last) box.appendChild(document.createTextNode(text.slice(last, m.index)));
      var sp = document.createElement('span'); sp.className = 'mk'; sp.textContent = m[0]; box.appendChild(sp); last = m.index + m[0].length;
    }
    if (last < text.length) box.appendChild(document.createTextNode(text.slice(last)));
    if (/\n$/.test(text)) box.appendChild(document.createTextNode('\u200b'));
  }
  function paintCount(s, text) {
    var w = words(text), c = chars(text), line, over = 0, n;
    if (s.limit) {
      n = s.limitUnit === 'words' ? w : c; over = Math.max(0, n - s.limit);
      line = fmt(n) + ' / ' + fmt(s.limit) + ' ' + (s.limitUnit === 'words' ? 'words · ' + fmt(c) + ' characters' : 'characters · ' + fmt(w) + ' words');
      if (over) line += ' · over by ' + fmt(over);
      s.meterFill.style.width = Math.min(100, n / s.limit * 100) + '%';
      s.meter.classList.toggle('over', over > 0);
    } else line = fmt(w) + ' words · ' + fmt(c) + ' characters';
    s.count.textContent = line; s.count.classList.toggle('over', over > 0);
  }
  function paintState(s) {
    var ed = isEdited(s.id);
    s.el.classList.toggle('edited', ed); s.reset.disabled = !ed;
    var st = stale[s.id] != null && !ed;
    s.stale.hidden = !st;
    updateChangesCount();
  }
  function paint(s, text) { if (text == null) text = current(s.id); renderRead(s, text); paintCount(s, text); paintState(s); }
  function grow(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }

  function setText(s, text) {
    var o = s.body;
    if (text === o) delete edits[s.id]; else edits[s.id] = { t: text, b: hash(o) };
    if (text !== o) delete stale[s.id];
    queueSave();
  }

  function enterEdit(s, offset) {
    if (s.el.classList.contains('editing')) return;
    var text = current(s.id);
    s.ta.value = text; s.el.classList.add('editing'); grow(s.ta);
    s.ta.focus({ preventScroll: true });
    var o = offset == null ? text.length : Math.min(offset, text.length);
    try { s.ta.setSelectionRange(o, o); } catch (e) {}
  }
  function leaveEdit(s) {
    if (!s.el.classList.contains('editing')) return;
    s.el.classList.remove('editing'); flushSave(); paint(s);
  }
  function offsetAt(s, x, y) {
    var r = null, pos;
    if (document.caretPositionFromPoint) { pos = document.caretPositionFromPoint(x, y); if (pos) { r = document.createRange(); r.setStart(pos.offsetNode, pos.offset); } }
    else if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
    if (!r || !s.read.contains(r.startContainer)) return null;
    var pre = document.createRange(); pre.selectNodeContents(s.read); pre.setEnd(r.startContainer, r.startOffset);
    return pre.toString().replace(/\u200b/g, '').length;
  }

  function holdButton(btn, onDone, idleLabel) {
    var t = 0, hint = 0;
    function start(ev) {
      if (btn.disabled || t) return; if (ev && ev.cancelable) ev.preventDefault();
      clearTimeout(hint); btn.textContent = idleLabel; btn.classList.add('holding');
      t = setTimeout(function () {
        t = 0; btn.classList.remove('holding'); btn.classList.add('done'); onDone();
        setTimeout(function () { btn.classList.remove('done'); }, 900);
      }, HOLD_MS);
    }
    function stop() {
      if (!t) return; clearTimeout(t); t = 0; btn.classList.remove('holding');
      btn.textContent = 'Hold to reset'; hint = setTimeout(function () { btn.textContent = idleLabel; }, 1800);
    }
    btn.addEventListener('pointerdown', start);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { btn.addEventListener(n, stop); });
    btn.addEventListener('blur', stop);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
    btn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') stop(); });
  }

  function build() {
    var host = $('sections');
    sections.forEach(function (s) {
      var a = document.createElement('article'); a.className = 'sec'; a.dataset.id = s.id; a.setAttribute('aria-label', s.title);
      var h = '<header class="sec-h"><h2></h2>' + (s.help ? '<p class="help"></p>' : '') + '<p class="count"></p>' + (s.limit ? '<div class="meter"><i></i></div>' : '') + '</header>' +
        '<div class="body"><div class="read" tabindex="0" role="textbox" aria-multiline="true" aria-readonly="true"></div><textarea class="ta" spellcheck="true" rows="2"></textarea></div>' +
        '<p class="stale" hidden>Your earlier edit was kept because the original text changed. <button type="button" data-a="restore">Restore it</button></p>' +
        '<div class="acts"><button type="button" class="act" data-a="copy">Copy</button><button type="button" class="act hold" data-a="reset">Reset section to original</button><span class="tag">Edited</span></div>';
      a.innerHTML = h;
      var h2 = a.querySelector('h2');
      if (s.role === 'title') {
        a.classList.add('is-title');
        var mk = document.createElement('span'); mk.className = 'mark'; mk.setAttribute('aria-hidden', 'true');
        var tx = document.createElement('span'); tx.className = 'h2t'; tx.textContent = s.title;
        h2.appendChild(mk); h2.appendChild(tx);
      } else h2.textContent = s.title;
      if (s.help) a.querySelector('.help').textContent = s.help;
      s.el = a; s.count = a.querySelector('.count'); s.meter = a.querySelector('.meter'); s.meterFill = s.meter && s.meter.firstChild;
      s.read = a.querySelector('.read'); s.ta = a.querySelector('.ta'); s.stale = a.querySelector('.stale'); s.reset = a.querySelector('[data-a="reset"]');
      s.read.setAttribute('aria-label', s.title);
      if (s.role === 'title') { a.querySelector('.body').after(s.count); $('title-slot').appendChild(a); }
      else host.appendChild(a);

      a.querySelector('.body').addEventListener('click', function (e) { if (window.getSelection && String(window.getSelection())) return; enterEdit(s, offsetAt(s, e.clientX, e.clientY)); });
      s.read.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterEdit(s); } });
      s.ta.addEventListener('input', function () { setText(s, s.ta.value); grow(s.ta); paintCount(s, s.ta.value); paintState(s); });
      s.ta.addEventListener('keydown', function (e) { if (e.key === 'Escape') { leaveEdit(s); s.read.focus({ preventScroll: true }); } });
      s.ta.addEventListener('focusout', function (e) { if (!e.relatedTarget || !s.el.contains(e.relatedTarget)) leaveEdit(s); });
      a.querySelector('[data-a="copy"]').addEventListener('click', function () {
        var t = clean(s.el.classList.contains('editing') ? s.ta.value : current(s.id));
        copyText(t, function (ok) { toast(ok ? 'Copied' : 'Copy was blocked: select the text and copy it'); });
      });
      a.querySelector('[data-a="restore"]').addEventListener('click', function () {
        var t = stale[s.id]; if (t == null) return; setText(s, t); delete stale[s.id]; queueSave(); paint(s);
      });
      holdButton(s.reset, function () {
        var wasEditing = s.el.classList.contains('editing');
        delete edits[s.id]; delete stale[s.id]; queueSave();
        if (wasEditing) { s.ta.value = s.body; grow(s.ta); }
        paint(s, s.body); toast('Section reset');
      }, 'Reset section to original');
      paint(s);
    });
    try { if (window.ISOVisuals) window.ISOVisuals.mount(sections); } catch (e) {}
  }

  function updateChangesCount() {
    var n = sections.filter(function (s) { return isEdited(s.id); }).length;
    els.changes.textContent = n ? 'Changes · ' + n : 'Changes';
  }

  /* ---------- import ---------- */
  function parseImport(text) {
    var lines = text.replace(/\r\n?/g, '\n').split('\n'), titles = {}, found = {}, cur = null, buf = [], i;
    sections.forEach(function (s) { titles[s.title.trim().toLowerCase()] = s.id; });
    function close() { if (cur) found[cur] = buf.join('\n').trim(); buf = []; }
    for (i = 0; i < lines.length; i++) {
      var raw = lines[i].trim(), key = raw.replace(/^#{1,6}\s*/, '').trim().toLowerCase();
      var blankBefore = i === 0 || lines[i - 1].trim() === '', blankAfter = i === lines.length - 1 || lines[i + 1].trim() === '';
      if (key && titles[key] && blankBefore && blankAfter && !(key === raw.toLowerCase() && raw.length > 120)) { close(); cur = titles[key]; continue; }
      if (cur) buf.push(lines[i]);
    }
    close(); return found;
  }
  function doImport(text) {
    var found = parseImport(text), ids = Object.keys(found);
    if (!ids.length) { toast('No sections found in that file'); return; }
    ids = ids.filter(function (id) { return found[id] !== current(id).trim(); });
    if (!ids.length) { toast('Nothing to restore: the file matches what is here'); return; }
    var snap = JSON.stringify({ edits: edits, stale: stale });
    ids.forEach(function (id) { var s = byId[id]; setText(s, found[id]); if (s.el.classList.contains('editing')) s.el.classList.remove('editing'); paint(s); });
    flushSave();
    toast('Restored ' + ids.length + (ids.length === 1 ? ' section' : ' sections'), function () {
      var o = JSON.parse(snap); edits = o.edits; stale = o.stale; queueSave(); sections.forEach(function (s) { paint(s); }); flushSave();
    });
  }

  /* ---------- tools ---------- */
  function wireTools() {
    $('copy-all').addEventListener('click', function () {
      var pending = sections.filter(function (s) { return /\[your words[^\]\n]*\]/i.test(current(s.id)); }).length;
      copyText(allClean(), function (ok) {
        if (!ok) { toast('Copy was blocked: download the .txt instead'); return; }
        toast(pending ? 'Copied all · ' + pending + (pending === 1 ? ' section still has' : ' sections still have') + ' [your words]' : 'Copied all');
      });
    });
    $('dl-txt').addEventListener('click', function () { download('application-text-' + stamp() + '.txt', fileText('txt'), 'text/plain'); toast('Downloaded .txt'); });
    $('dl-md').addEventListener('click', function () { download('application-text-' + stamp() + '.md', fileText('md'), 'text/markdown'); toast('Downloaded .md'); });
    $('import').addEventListener('click', function () { els.file.value = ''; els.file.click(); });
    els.file.addEventListener('change', function () {
      var f = els.file.files && els.file.files[0]; if (!f) return;
      var r = new FileReader(); r.onload = function () { doImport(String(r.result || '')); }; r.onerror = function () { toast('That file could not be read'); }; r.readAsText(f);
    });
    els.changes.addEventListener('click', function () {
      var on = els.changes.getAttribute('aria-pressed') !== 'true';
      els.changes.setAttribute('aria-pressed', String(on)); els.sections.classList.toggle('show-changes', on);
    });
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushSave(); });
    window.addEventListener('resize', function () { sections.forEach(function (s) { if (s.el.classList.contains('editing')) grow(s.ta); }); });
  }

  /* ---------- start ---------- */
  var toolsWired = false, booted = false, shown = '';
  function fail(msg) { var m = $('msg'); if (!m) return; m.textContent = msg; m.hidden = false; var app = $('app'); if (app) { app.classList.add('ready'); app.style.opacity = '1'; } }
  function fingerprint(c) {
    return String(c && c.version || 0) + '\n' + ((c && c.sections) || []).map(function (s) { return s.id + '\n' + s.title + '\n' + String(s.body || ''); }).join('\n');
  }
  function readSeed() {
    var el = $('seed'); if (!el || !el.textContent.trim()) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }
  function applyContent(c) {
    C = c; C.version = +c.version || 0; byId = {};
    sections = (c.sections || []).map(function (s) {
      s.body = String(s.body || ''); s.title = String(s.title || s.id || '');
      s.limit = +s.limit > 0 ? +s.limit : 0; s.limitUnit = s.limitUnit === 'words' ? 'words' : 'characters';
      byId[s.id] = s; return s;
    });
    loadStore(C.version);
    Object.keys(edits).forEach(function (id) { if (!byId[id]) delete edits[id]; });
    Object.keys(stale).forEach(function (id) { if (!byId[id]) delete stale[id]; });
    sections.forEach(function (s) {
      var e = edits[s.id];
      if (e && e.b !== hash(s.body)) { if (e.t != null) stale[s.id] = e.t; delete edits[s.id]; }
    });
    document.title = c.title || (sections[0] && sections[0].title) || document.title;
    $('title-slot').textContent = ''; $('sections').textContent = '';
    build();
    if (!toolsWired) { wireTools(); toolsWired = true; }
    updateChangesCount();
    if (!storageOk) flashSaved(false);
    requestAnimationFrame(function () { requestAnimationFrame(function () { $('app').classList.add('ready'); }); });
  }
  function boot(c) {
    if (!c || !c.sections || !c.sections.length) return false;
    try { applyContent(c); shown = fingerprint(c); booted = true; return true; } catch (e) { return false; }
  }
  function untouched() { return !saveTimer && !Object.keys(edits).length && !document.querySelector('.editing'); }
  els.saved = $('saved'); els.toast = $('toast'); els.file = $('file'); els.changes = $('changes'); els.sections = $('sections');
  var seed = readSeed();
  if (seed) boot(seed);
  fetch('content.json?v=' + ((seed && seed.version) || 2), { cache: 'no-store' }).then(function (r) {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }).then(function (c) {
    if (!c || !c.sections || !c.sections.length) throw new Error('empty');
    var fp = fingerprint(c), seedV = seed && +seed.version || 0, fileV = +c.version || 0;
    if (!booted) { if (!boot(c)) fail('The text could not be read.'); return; }
    if (fileV >= seedV && fp !== shown && untouched()) boot(c);
  }).catch(function () {
    if (!booted) fail('The text could not be read. Open this folder through a web server rather than as a file.');
  });
})();
