/* Visuals stay on Google. Nothing is copied here. A frame is drawn only after its preview responds; otherwise a sign-in line. */
(function () {
  'use strict';

  var ROOMS = '13FKMoST8JfTyzdaRl-B1tZGpNltN_H80HpKacSnq4YA';
  var PICKS_1 = '1DpKbb3GMlN_8Oz8TLe6YHNvs6hOVwR6TGCQ9gujPkh4';
  var PICKS_3 = '1d0DM4XN4ZWMyt32DEWjNsDXdukTnEfHUcqR08v6cfJU';

  function pageId(n) { return n === 1 ? 'p' : ('slide' + (n < 10 ? '0' : '') + n); }
  function sheetLabel(n) {
    var num = (n < 10 ? '0' : '') + n;
    if (n === 8) return 'sheet 08 · dial';
    if (n === 9) return 'sheet 09 · desktop';
    if (n === 10) return 'sheet 10 · overview';
    return 'sheet ' + num;
  }
  function slide(n) {
    var id = pageId(n);
    return {
      kind: 'slide',
      label: sheetLabel(n),
      embed: 'https://docs.google.com/presentation/d/' + ROOMS + '/embed?start=false&loop=false&delayms=60000&slide=id.' + id,
      open: 'https://docs.google.com/presentation/d/' + ROOMS + '/edit#slide=id.' + id,
      probe: 'https://docs.google.com/presentation/d/' + ROOMS + '/export/png?pageid=' + id
    };
  }
  function deck(id, label) {
    return {
      kind: 'slide',
      label: label,
      embed: 'https://docs.google.com/presentation/d/' + id + '/embed?start=false&loop=false&delayms=60000',
      open: 'https://docs.google.com/presentation/d/' + id + '/edit',
      probe: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w400'
    };
  }
  function clip(id, label, tall) {
    return {
      kind: 'video',
      label: label,
      tall: !!tall,
      embed: 'https://drive.google.com/file/d/' + id + '/preview',
      open: 'https://drive.google.com/file/d/' + id + '/view',
      probe: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w400'
    };
  }

  var rooms = [1, 2, 3, 4, 5, 6, 7].map(slide);
  var GROUPS = [
    { id: 'format', blocks: [slide(10)] },
    { id: 'story', blocks: [slide(10), { strip: rooms }] },
    { id: 'vision', blocks: [
      deck(PICKS_1, 'photo picks · sheet 1'),
      deck(PICKS_3, 'photo picks · sheet 3'),
      { kind: 'note', text: "1bit ᑕᐣᓯ is the white 80's 1-bit look; reference to come.", slot: "80's 1-bit reference · coming" }
    ] },
    { id: 'exists', blocks: [
      clip('1ULvTqP1xOJnYuAlqS4p55V9bUmGS8d6e', 'atmosphere opening'),
      clip('1Ma72KREalIses28EI4bVk06wXgTTX9iE', 'weather, rain and clouds'),
      clip('1RAMZvPO0qSyRSz_AYJfkXH0Pf5neRYzX', 'Tune, shaped live'),
      clip('1FzWku7230mzQ8mGKna0skQ4l38ZpqYyC', 'red mode'),
      clip('11gkixyjmkwR5X0y97Wz7VpqWRyn7--K3', 'sky with white noise bed'),
      clip('1kqAjqH0g3_vOUaEsSEbGROHFlxr7XAUE', 'past work')
    ] },
    { id: 'builds', blocks: [
      slide(8),
      slide(9),
      clip('1chbosqhQVLg5UzmAKTyGl5BkjTEsVVMj', 'water room'),
      clip('1j7W2yZAKCiVLMBFejYQ9MrQVjR72gaSc', 'water room, vertical', true),
      clip('1KBo6YVbGlhsS7t_0T-FR9GwohZwNYhRb', 'rooms in progress'),
      clip('1rpKEFJygNUfcPxpaKiC4LLt51F58_WqW', 'controls and magic')
    ] }
  ];

  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var frame = en.target;
      if (frame.closest('[hidden]')) return;
      io.unobserve(frame);
      reveal(frame);
    });
  }, { rootMargin: '240px 0px' });

  function arm(root) {
    var frames = root.querySelectorAll('.vis-frame');
    [].forEach.call(frames, function (frame) { if (frame.dataset.state) return; io.observe(frame); });
  }
  function disarm(root) {
    [].forEach.call(root.querySelectorAll('.vis-frame'), function (frame) {
      if (!frame.dataset.state) io.unobserve(frame);
    });
  }
  function reveal(frame) {
    if (frame.dataset.state) return;
    frame.dataset.state = 'wait';
    var settled = false, probe = new Image();
    function finish(ok) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!ok || !probe.naturalWidth) {
        frame.dataset.state = 'miss';
        var fb = frame.querySelector('.vis-fallback');
        if (fb) fb.hidden = false;
        return;
      }
      frame.dataset.state = 'show';
      var el = document.createElement('iframe');
      el.title = frame.dataset.label || '';
      el.setAttribute('loading', 'lazy');
      el.setAttribute('allow', 'fullscreen');
      el.setAttribute('allowfullscreen', '');
      el.addEventListener('load', function () { frame.classList.add('on'); });
      frame.classList.add('ready');
      frame.appendChild(el);
      el.src = frame.dataset.embed;
    }
    var timer = setTimeout(function () { finish(false); }, 12000);
    probe.onload = function () { finish(true); };
    probe.onerror = function () { finish(false); };
    probe.src = frame.dataset.probe;
  }

  function link(href) {
    var a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'open in Drive';
    return a;
  }
  function figure(item) {
    if (item.kind === 'note') {
      var note = document.createElement('div');
      note.className = 'vis-note';
      var p = document.createElement('p');
      p.textContent = item.text;
      var slot = document.createElement('div');
      slot.className = 'vis-coming';
      slot.textContent = item.slot;
      note.appendChild(p);
      note.appendChild(slot);
      return note;
    }
    var fig = document.createElement('figure');
    fig.className = 'vis';
    var cap = document.createElement('figcaption');
    var lab = document.createElement('span');
    lab.textContent = item.label;
    cap.appendChild(lab);
    cap.appendChild(link(item.open));
    var frame = document.createElement('div');
    frame.className = 'vis-frame' + (item.tall ? ' tall' : '');
    frame.dataset.kind = item.kind;
    frame.dataset.embed = item.embed;
    frame.dataset.probe = item.probe;
    frame.dataset.label = item.label;
    var fb = document.createElement('p');
    fb.className = 'vis-fallback';
    fb.hidden = true;
    fb.textContent = 'sign in to Google to see this';
    frame.appendChild(fb);
    fig.appendChild(cap);
    fig.appendChild(frame);
    return fig;
  }
  function items(g) {
    var frag = document.createDocumentFragment();
    g.blocks.forEach(function (block) {
      if (block.strip) {
        var row = document.createElement('div');
        row.className = 'vis-strip';
        block.strip.forEach(function (item) { row.appendChild(figure(item)); });
        frag.appendChild(row);
      } else frag.appendChild(figure(block));
    });
    return frag;
  }
  function setOpen(btn, panel, open) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      panel.hidden = false;
      requestAnimationFrame(function () { panel.classList.add('open'); arm(panel); });
    } else {
      panel.classList.remove('open');
      disarm(panel);
      setTimeout(function () { if (btn.getAttribute('aria-expanded') !== 'true') panel.hidden = true; }, reduced ? 0 : 700);
    }
  }

  function mount(sections) {
    var byId = {};
    sections.forEach(function (s) { byId[s.id] = s; });
    GROUPS.forEach(function (g) {
      var s = byId[g.id];
      if (!s || !s.el || s.el.querySelector('.visuals')) return;
      var wrap = document.createElement('div');
      wrap.className = 'visuals';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'act vis-toggle';
      btn.textContent = 'visuals';
      btn.setAttribute('aria-expanded', 'false');
      var panel = document.createElement('div');
      panel.className = 'vis-panel';
      panel.id = 'vis-' + g.id;
      panel.hidden = true;
      btn.setAttribute('aria-controls', panel.id);
      panel.appendChild(items(g));
      btn.addEventListener('click', function () { setOpen(btn, panel, btn.getAttribute('aria-expanded') !== 'true'); });
      wrap.appendChild(btn);
      wrap.appendChild(panel);
      s.el.appendChild(wrap);
    });

    var ov = document.getElementById('overview');
    var allBtn = document.getElementById('all-visuals');
    if (!ov || !allBtn) return;
    ov.textContent = '';
    GROUPS.forEach(function (g) {
      var s = byId[g.id];
      if (!s) return;
      var block = document.createElement('section');
      block.className = 'ov-sec';
      var h = document.createElement('h2');
      h.textContent = s.title;
      block.appendChild(h);
      block.appendChild(items(g));
      ov.appendChild(block);
    });
    if (!allBtn.dataset.wired) {
      allBtn.dataset.wired = '1';
      allBtn.addEventListener('click', function () {
        var on = allBtn.getAttribute('aria-pressed') !== 'true';
        allBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) {
          ov.hidden = false;
          requestAnimationFrame(function () {
            ov.classList.add('open');
            arm(ov);
            ov.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          });
        } else {
          ov.classList.remove('open');
          disarm(ov);
          setTimeout(function () { if (allBtn.getAttribute('aria-pressed') !== 'true') ov.hidden = true; }, reduced ? 0 : 700);
        }
      });
    }
  }

  window.ISOVisuals = { mount: mount };
})();
