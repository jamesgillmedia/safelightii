/* the jurors' drawer. Open to anyone who finds it: hold the ii mark, or add ?jurors=1 to the address.
   Visuals and clips go in (from the library, public and approved only). The four written parts, concept, proof, team and support,
   hold a quiet placeholder until Gill confirms the words. No application text lives here. */
(function () {
  'use strict';
  var L = window.ISOLib; if (!L) return;
  function el(t, a, k) { var e = document.createElement(t); a = a || {}; Object.keys(a).forEach(function (n) { if (n === 'text') e.textContent = a[n]; else if (n === 'class') e.className = a[n]; else if (a[n] != null && a[n] !== false) e.setAttribute(n, a[n]); }); (k || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  var sec = el('section', { id: 'jurors', 'aria-label': 'jurors', hidden: 'hidden' }), closeB = el('button', { type: 'button', class: 'jc', text: 'close' });
  var body = el('div', { class: 'jb' }); sec.appendChild(el('p', { class: 'jt', text: 'jurors' })); sec.appendChild(body); sec.appendChild(closeB); document.body.appendChild(sec);
  var open = false;
  var PARTS = [
    { id: 'concept', label: 'concept', pick: function (it) { return it.type === 'photo' || it.type === 'room'; }, rooms: ['space', 'light'] },
    { id: 'proof', label: 'proof', pick: function (it) { return it.type === 'film' || it.type === 'clip'; }, rooms: ['film'] },
    { id: 'team', label: 'team' }, { id: 'support', label: 'support' }
  ];
  function render() {
    body.textContent = '';
    PARTS.forEach(function (p) {
      var s = el('section', { class: 'jp', 'data-part': p.id }, [el('h2', { text: p.label })]);
      var seen = {}, items = p.pick ? L.visibleItems().filter(function (it) { return p.pick(it) && p.rooms.some(function (r) { return it.rooms.indexOf(r) >= 0; }) && L.repSrc(it); }).filter(function (it) { var k = L.repSrc(it); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 6) : [];
      if (items.length) { var g = el('div', { class: 'jg' }); items.forEach(function (it) { var im = el('img', { alt: it.title, loading: 'lazy', decoding: 'async' }); im.src = L.media.url(L.repSrc(it)); g.appendChild(im); }); s.appendChild(g); }
      s.appendChild(el('p', { class: 'jq', text: 'to come' }));
      body.appendChild(s);
    });
  }
  var api = window.ISOJurors = {
    open: function () { open = true; sec.hidden = false; render(); requestAnimationFrame(function () { sec.classList.add('on'); }); },
    close: function () { open = false; sec.classList.remove('on'); setTimeout(function () { if (!open) sec.hidden = true; }, 700); },
    isOpen: function () { return open; }
  };
  closeB.addEventListener('click', api.close);
  document.addEventListener('iso-jurors', api.open);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { e.stopPropagation(); api.close(); } }, true);
  L.on(function () { if (open) render(); });
  if (/[?&]jurors=1(?:&|$)/.test(location.search)) setTimeout(api.open, 600);
})();
