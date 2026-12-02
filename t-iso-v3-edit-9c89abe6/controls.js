/* controls. Two layers.
   The simplest one is the default: a vertical slider on the left (intensity) and one on the right (dimmer). Touch the sky and it answers. Swipe for the next environment.
   Tucked behind a tiny ii mark: a settings bar with a lighting dial, a style toggle (woven, golden, 1-bit, lo-fi, and a hidden 80's two layers deep),
   red mode that stays, and the order modes (woven, selected, shuffler, light, colour). Everything answers live. */
(function () {
  'use strict';
  var L = window.ISOLib, doc = document.documentElement;
  function el(tag, attrs, kids) {
    var e = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ISO() { return window.ISO; }

  /* ---------- the feel: every control answers with a small sound as well as what you see ---------- */
  var FX = { ctx: null, count: 0, last: null, at: 0 };
  function fxOn() { return !(window.ISO_CONFIG && ISO_CONFIG.uiSound === false); }
  function fxCtx() { if (FX.ctx) return FX.ctx; var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { FX.ctx = new AC(); } catch (e) { return null; } return FX.ctx; }
  function tone(freq, dur, gain, type, when) {
    var c = fxCtx(); if (!c) return; if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    var t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(.00001, t); g.gain.linearRampToValueAtTime(gain, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .03);
  }
  var feel = window.ISOFeel = {
    fx: FX,
    tick: function (kind, v) {   // kind: val (a dial or slider moving, v 0..1), snap, pad, hold, pick, sector
      if (!fxOn()) return; var now = performance.now(), f, d = .07, g = .022, ty = 'sine';
      if (kind === 'val') { if (now - FX.at < 55) return; f = 196 * Math.pow(2, 2.4 * clamp(v == null ? .5 : v, 0, 1)); d = .06; }
      else if (kind === 'snap') { f = 880; d = .05; g = .03; ty = 'triangle'; }
      else if (kind === 'pad') { f = 330; d = .07; }
      else if (kind === 'hold') { f = 262; d = .16; g = .03; tone(392, .22, .026, 'sine', .09); }
      else if (kind === 'sector') { f = 523 * Math.pow(2, (v || 0) / 6); d = .05; g = .02; ty = 'triangle'; }
      else if (kind === 'pick') { f = 392; d = .2; g = .032; tone(587, .3, .026, 'sine', .08); }
      else { f = 330; }
      FX.at = now; FX.count++; FX.last = { kind: kind, freq: Math.round(f), v: v == null ? null : +(+v).toFixed(3) }; tone(f, d, g, ty);
    }
  };
  /* the dials and sliders keep where you left them */
  var DIALS = {}; try { DIALS = JSON.parse(read('iso-v3e-dials') || '{}'); } catch (e) { DIALS = {}; }
  function saveDial(k, v) { DIALS[k] = +(+v).toFixed(3); store('iso-v3e-dials', JSON.stringify(DIALS)); }

  var mark = el('button', { type: 'button', id: 'iimark', 'aria-label': 'settings', 'aria-expanded': 'false', text: 'ii' });
  /* ---------- 1. the simplest controls: two vertical sliders ---------- */
  function slider(side, label, get, set) {
    var thumb = el('i', { class: 'th' }), fill = el('b', { class: 'fl' }), track = el('span', { class: 'tr' }, [fill, thumb]);
    var val = el('span', { class: 'vv', 'aria-hidden': 'true' });
    var box = el('div', { class: 'vsl ' + side, role: 'slider', tabindex: '0', 'aria-label': label, 'aria-orientation': 'vertical', 'aria-valuemin': '0', 'aria-valuemax': '100' }, [el('span', { class: 'lb', text: label }), track, val]);
    var v = 0.5, shown = .5, raf = 0, active = false;
    function paint() { var y = (1 - shown) * 100; thumb.style.top = y + '%'; fill.style.top = y + '%'; val.textContent = Math.round(shown * 100); box.setAttribute('aria-valuenow', Math.round(v * 100)); box.classList.toggle('act', active); }
    function loop() { shown += (v - shown) * .28; if (Math.abs(v - shown) < .002) shown = v; paint(); raf = Math.abs(v - shown) > 0 ? requestAnimationFrame(loop) : 0; }
    function put(x) { v = clamp(x, 0, 1); set(v); feel.tick('val', v); if (!raf) raf = requestAnimationFrame(loop); }
    function at(e) { var r = track.getBoundingClientRect(); return 1 - (e.clientY - r.top) / r.height; }
    box.addEventListener('pointerdown', function (e) { e.stopPropagation(); box.setPointerCapture(e.pointerId); active = true; put(at(e)); });
    box.addEventListener('pointermove', function (e) { if (active) put(at(e)); });
    var up = function () { active = false; paint(); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('keydown', function (e) { var d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? .05 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -.05 : 0; if (d) { e.preventDefault(); put(v + d); } });
    box.sync = function () { if (active) return; v = clamp(get(), 0, 1); if (Math.abs(v - shown) > .004) { shown = v; } paint(); };
    box.setV = put; box.value = function () { return v; };
    paint(); return box;
  }
  function inArchive() { var a = document.getElementById('archive'); return !!(a && a.classList.contains('on')); }
  var calmT = setTimeout(function () { mark.classList.add('warm'); }, 9000);
  function warm() { clearTimeout(calmT); mark.classList.add('warm'); }
  var inten = slider('l', 'intensity', function () { return inArchive() ? (window.ISOPlayer ? ISOPlayer.pace() : .5) : ISO() ? ISO().atmo() : .5; }, function (v) { warm(); if (inArchive()) { if (window.ISOPlayer) ISOPlayer.setPace(v); } else if (ISO()) ISO().setAtmo(v); saveDial(inArchive() ? 'pace' : 'atmo', v); });
  var dimm = slider('r', 'dimmer', function () { return ISO() ? ISO().lamp() : .5; }, function (v) { warm(); if (ISO()) ISO().setLamp(v); document.documentElement.style.setProperty('--lamp', v.toFixed(3)); saveDial('lamp', v); });
  var sl = el('div', { id: 'vsliders' }, [inten, dimm]); document.body.appendChild(sl);
  function slidersVisible() {
    var I = ISO(); if (!I || !I.level) return false;
    if (inArchive()) return !bar.classList.contains('on') && !(window.ISOWall && ISOWall.isOpen());
    return I.level() === 'room' && !bar.classList.contains('on');
  }
  setInterval(function () { doc.classList.toggle('arch-on', inArchive()); sl.classList.toggle('on', slidersVisible()); if (sl.classList.contains('on')) { inten.sync(); dimm.sync(); } }, 300);

  /* ---------- 2. the settings bar behind the ii mark ---------- */
  var bar = el('aside', { id: 'ibar', 'aria-label': 'settings', hidden: true });
  document.body.appendChild(bar); document.body.appendChild(mark);
  var layer = 'main', style = read('iso-v3e-style') || 'woven', prevLook = 'night';

  function setStyle(id) {
    style = id; store('iso-v3e-style', id === 'woven' ? null : id);
    var I = ISO(); if (id === 'golden' || id === 'eighties' || id === 'lofi' || id === 'woven') { if (I && I.look() === '1bit') I.setLook('night'); }
    if (id === 'woven' || id === 'lofi') { doc.removeAttribute('data-style'); if (id === 'lofi') doc.setAttribute('data-style', 'lofi'); if (I) I.setWarm(null); }
    else if (id === '1bit') { doc.removeAttribute('data-style'); if (I) { I.setWarm(null); I.setLook('1bit'); } }
    else { doc.setAttribute('data-style', id); if (I) I.setWarm(id === 'golden' ? .92 : .12); }
    if (id === 'woven') doc.removeAttribute('data-style');
    render();
  }
  function curStyle() { var I = ISO(); return I && I.look() === '1bit' ? '1bit' : style === '1bit' ? 'woven' : style; }
  function toggleRed() {
    var I = ISO(); if (!I) return;
    if (I.look() === 'red') { I.setLook(prevLook === 'red' ? 'night' : prevLook); store('iso-v3e-red', null); }
    else { prevLook = I.look(); I.setLook('red'); store('iso-v3e-red', '1'); }
    render();
  }

  /* hold a pad to go one layer deeper */
  var holdT = 0;
  function pad(label, on, cfg) {
    cfg = cfg || {};
    var b = el('button', { type: 'button', class: 'pad' + (cfg.on ? ' on' : ''), 'aria-pressed': cfg.on == null ? false : cfg.on ? 'true' : 'false', 'data-pad': cfg.id || label, text: label });
    var fired = false, t = 0;
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); fired = false; if (cfg.deep) { b.classList.add('holding'); t = setTimeout(function () { fired = true; b.classList.remove('holding'); feel.tick('hold'); cfg.deep(); }, 650); } });
    var end = function () { clearTimeout(t); b.classList.remove('holding'); };
    b.addEventListener('pointerup', end); b.addEventListener('pointerleave', end); b.addEventListener('pointercancel', end);
    b.addEventListener('click', function (e) { e.stopPropagation(); if (fired) { fired = false; return; } feel.tick('pad'); on(); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    return b;
  }
  /* the lighting dial: turn it, it clicks to a quarter when you let go */
  var dialV = null;
  function dial() {
    var W = 84, R = 32, A0 = -135, A1 = 135, svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('viewBox', '-42 -42 84 84'); svg.setAttribute('width', W); svg.setAttribute('height', W); svg.setAttribute('aria-hidden', 'true');
    function arc(a0, a1) { var p = function (a) { var r = (a - 90) * Math.PI / 180; return [R * Math.cos(r), R * Math.sin(r)]; }, s = p(a0), e = p(a1); return 'M' + s[0] + ' ' + s[1] + ' A' + R + ' ' + R + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + e[0] + ' ' + e[1]; }
    var track = document.createElementNS(svgNS, 'path'); track.setAttribute('d', arc(A0, A1)); track.setAttribute('class', 'dtr');
    var fillp = document.createElementNS(svgNS, 'path'); fillp.setAttribute('class', 'dfl');
    var knob = document.createElementNS(svgNS, 'line'); knob.setAttribute('class', 'dkn'); knob.setAttribute('x1', 0); knob.setAttribute('y1', -10); knob.setAttribute('x2', 0); knob.setAttribute('y2', -R + 3);
    var core = document.createElementNS(svgNS, 'circle'); core.setAttribute('r', 22); core.setAttribute('class', 'dcore');
    [track, fillp, core, knob].forEach(function (n) { svg.appendChild(n); });
    var box = el('div', { class: 'dial', role: 'slider', tabindex: '0', 'aria-label': 'lighting', 'aria-valuemin': '0', 'aria-valuemax': '100' }, [svg, el('span', { class: 'dl', text: 'lighting' })]);
    var v = ISO() ? ISO().lamp() : .5, shown = v, drag = false, raf = 0;
    function paint() { var a = A0 + shown * (A1 - A0); fillp.setAttribute('d', shown > .01 ? arc(A0, a) : ''); knob.setAttribute('transform', 'rotate(' + a + ')'); box.setAttribute('aria-valuenow', Math.round(v * 100)); }
    function anim() { shown += (v - shown) * .22; if (Math.abs(v - shown) < .002) shown = v; paint(); raf = shown !== v ? requestAnimationFrame(anim) : 0; }
    function put(x, snap) { v = clamp(x, 0, 1); if (snap) v = Math.round(v * 4) / 4; if (ISO()) ISO().setLamp(v); saveDial('lamp', v); feel.tick(snap ? 'snap' : 'val', v); document.documentElement.style.setProperty('--lamp', v.toFixed(3)); if (!drag || snap) { if (!raf) raf = requestAnimationFrame(anim); } else { shown = v; paint(); } }
    function angleOf(e) { var r = svg.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2), a = Math.atan2(x, -y) * 180 / Math.PI; return clamp((a - A0) / (A1 - A0), 0, 1); }
    box.addEventListener('pointerdown', function (e) { e.stopPropagation(); box.setPointerCapture(e.pointerId); drag = true; put(angleOf(e)); });
    box.addEventListener('pointermove', function (e) { if (drag) put(angleOf(e)); });
    var up = function () { if (!drag) return; drag = false; put(v, true); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('keydown', function (e) { var d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? .25 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -.25 : 0; if (d) { e.preventDefault(); put(Math.round((v + d) * 4) / 4, true); } });
    paint(); box.value = function () { return v; }; box.put = put; return box;
  }
  /* the ᑕᐣᓯ mark is the centre of the bar and a hold pad: hold it and the chrome turns 1-bit (and back). The pictures never change colour. */
  function markPad(on) {
    var b = el('button', { type: 'button', class: 'markpad' + (on ? ' on' : ''), id: 'markpad', 'aria-pressed': on ? 'true' : 'false', 'aria-label': '1-bit: hold to switch' }, [el('b', { lang: 'cr', class: 'glyph', text: (document.querySelector('#mark .glyph') || {}).textContent || 'ᑕᐣᓯ' }), el('span', { class: 'ml', text: 'hold: 1-bit' })]);
    var t = 0, fired = false;
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); fired = false; b.classList.add('holding'); t = setTimeout(function () { fired = true; b.classList.remove('holding'); feel.tick('hold'); var I = ISO(); if (I) { if (I.look() === '1bit') { setStyle(style === '1bit' ? 'woven' : style); I.setLook('night'); } else setStyle('1bit'); } render(); }, 650); });
    var end = function () { clearTimeout(t); b.classList.remove('holding'); };
    b.addEventListener('pointerup', end); b.addEventListener('pointerleave', end); b.addEventListener('pointercancel', end);
    b.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); b.classList.add('holding'); t = setTimeout(function () { b.classList.remove('holding'); var I = ISO(); if (I) { if (I.look() === '1bit') I.setLook('night'); else setStyle('1bit'); } render(); }, 650); } });
    b.addEventListener('keyup', end); b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('click', function (e) { e.stopPropagation(); });
    return b;
  }
  function row(cls, kids) { return el('div', { class: cls }, kids); }
  function note(t) { return el('p', { class: 'note', text: t }); }
  function render() {
    var I = ISO(), look = I ? I.look() : 'night', red = look === 'red', cs = curStyle(), seq = L.data().sequence;
    bar.innerHTML = ''; bar.setAttribute('data-layer', layer);
    if (layer === 'main') {
      dialV = dial();
      bar.appendChild(row('main', [
        dialV, markPad(look === '1bit'),
        row('pads', [
          pad('rooms', function () { open(false); if (window.ISORooms) ISORooms.open(); }, { id: 'rooms' }),
          pad('style: ' + (cs === 'eighties' ? "80's" : cs === 'lofi' ? 'lo-fi' : cs), function () { layer = 'style'; render(); }, { id: 'style' }),
          pad('order: ' + seq, function () { layer = 'order'; render(); }, { id: 'order' }),
          pad('player: ' + ['simple', 'more', 'all'][window.ISOPlayer ? ISOPlayer.layer() : 0], function () { if (window.ISOPlayer) ISOPlayer.layer((ISOPlayer.layer() + 1) % 3); render(); }, { id: 'layer' }),
          pad('red mode', toggleRed, { id: 'red', on: red })
        ])
      ]));
      bar.appendChild(note('turn the dial to light the room. tap a pad to go one layer deeper.'));
    } else if (layer === 'style') {
      bar.appendChild(row('pads wide', [
        pad('woven', function () { setStyle('woven'); }, { id: 'woven', on: cs === 'woven' }),
        pad('golden', function () { setStyle('golden'); }, { id: 'golden', on: cs === 'golden' }),
        pad('1-bit', function () { setStyle('1bit'); }, { id: '1bit', on: cs === '1bit' }),
        pad('lo-fi', function () { setStyle('lofi'); }, { id: 'lofi', on: cs === 'lofi', deep: function () { layer = 'deep'; render(); } })
      ]));
      bar.appendChild(row('pads', [pad('back', function () { layer = 'main'; render(); }, { id: 'back' })]));
    } else if (layer === 'deep') {
      bar.appendChild(row('pads wide', [pad('80\u2019s', function () { setStyle('eighties'); }, { id: 'eighties', on: cs === 'eighties' })]));
      bar.appendChild(row('pads', [pad('back', function () { layer = 'style'; render(); }, { id: 'back' })]));
    } else if (layer === 'order') {
      bar.appendChild(row('pads wide', L.seqs.map(function (s) { return pad(s, function () { if (s === 'light' || s === 'colour') L.measure(L.data().items).then(function () { L.setSequence(s); }); else L.setSequence(s); }, { id: s, on: seq === s }); })));
      bar.appendChild(row('pads', [pad('back', function () { layer = 'main'; render(); }, { id: 'back' })]));
    }
  }
  function open(on) {
    mark.setAttribute('aria-expanded', on ? 'true' : 'false'); bar.hidden = false; if (on) { layer = 'main'; render(); }
    requestAnimationFrame(function () { bar.classList.toggle('on', on); if (!on) setTimeout(function () { if (!bar.classList.contains('on')) bar.hidden = true; }, 900); });
  }
  /* the hook for the jurors-only section (not built yet): hold the ii mark and, only when config.js has jurors: true,
     the page fires an "iso-jurors" event. The section will listen for it and use the same hold-to-unlock pattern as the editor. */
  var jT = 0, jFired = false;
  mark.addEventListener('click', function (e) { e.stopPropagation(); if (jFired) { jFired = false; return; } open(!bar.classList.contains('on')); });
  mark.addEventListener('pointerdown', function (e) { e.stopPropagation(); jFired = false; if (window.ISO_CONFIG && ISO_CONFIG.jurors) jT = setTimeout(function () { jFired = true; feel.tick('hold'); document.dispatchEvent(new CustomEvent('iso-jurors', { detail: { from: 'ii-mark' } })); }, 1400); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { mark.addEventListener(n, function () { clearTimeout(jT); }); });
  bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  bar.addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bar.classList.contains('on')) { e.stopPropagation(); if (layer !== 'main') { layer = layer === 'deep' ? 'style' : 'main'; render(); } else open(false); } }, true);
  L.on(function () { if (bar.classList.contains('on') && layer !== 'main') render(); });

  /* what the visitor last chose comes back */
  function boot() {
    var I = ISO(); if (!I || !I.setLook) return setTimeout(boot, 120);
    var st = read('iso-v3e-style');
    if (st === 'golden' || st === 'eighties' || st === 'lofi') { style = st; doc.setAttribute('data-style', st); if (st === 'golden') I.setWarm(.92); if (st === 'eighties') I.setWarm(.12); }
    if (read('iso-v3e-red') === '1') I.setLook('red');
    if (DIALS.lamp != null) { I.setLamp(DIALS.lamp); doc.style.setProperty('--lamp', String(DIALS.lamp)); }
    if (DIALS.atmo != null && I.setAtmo) I.setAtmo(DIALS.atmo);
    dimm.sync(); inten.sync();
  }
  boot();
  (function paceBack() { if (DIALS.pace == null) return; if (window.ISOPlayer && ISOPlayer.setPace) ISOPlayer.setPace(DIALS.pace); else setTimeout(paceBack, 200); })();
  /* the Tune menu's sliders (atmosphere, brightness, contrast, warmth ...) answer with a number and a sound too */
  document.addEventListener('input', function (e) { var t = e.target; if (!t || t.type !== 'range' || !t.closest || !t.closest('#tune')) return; var row = t.closest('.row'), sp = row && row.querySelector('span'), mn = +t.min, mx = +t.max, f = mx > mn ? (+t.value - mn) / (mx - mn) : 0; if (sp) sp.setAttribute('data-v', (+t.value).toFixed(2)); feel.tick('val', f); }, true);
  window.ISOControls = { toggleRed: toggleRed, dials: function () { return JSON.parse(JSON.stringify(DIALS)); }, open: open, setStyle: setStyle, layer: function () { return layer; }, style: curStyle, sliders: { intensity: inten, dimmer: dimm } };
})();
