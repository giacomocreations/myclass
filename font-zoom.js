// ═══════════════════════════════════════════════════════════════
//  English Drills — A− / A+ per ingrandire il testo delle attività
//  Lo zoom vale per il contenuto della pagina, NON per i pulsanti A−/A+:
//  così restano fermi nello stesso punto e si può cliccare di seguito.
//  Lo zoom va sul <body> (i pulsanti stanno fuori, in <html>): così si
//  somma a quello che la pagina mette già sui suoi elementi (es. la
//  Modalità LIM ingrandisce .container a 1.22) invece di sostituirlo.
//  La scelta resta su questo computer (vale per tutte le attività).
//
//  DrillZoom.attach(doc) mette gli stessi pulsanti in un'altra finestra
//  della pagina (es. la finestra docente dell'Oral test), con una sua
//  grandezza ricordata a parte: si ingrandisce il tuo schermo, non la LIM.
//  ⚠️ Se modifichi questo file alza CACHE_VERSION in sw.js.
// ═══════════════════════════════════════════════════════════════
(function () {
  var MIN = 0.8, MAX = 2;

  function install(doc, KEY) {
    if (!doc || !doc.body || doc.getElementById('drill-zoom')) return;
    var z = 1;
    try {
      var v = parseFloat(localStorage.getItem(KEY));
      if (v >= MIN && v <= MAX) z = v;
    } catch (e) {}

    var css = doc.createElement('style');
    css.textContent =
      '#drill-zoom{position:fixed;right:14px;bottom:14px;z-index:2147483000;display:flex;align-items:center;gap:2px;' +
      'padding:3px 4px;background:rgba(20,20,30,.82);border:1px solid rgba(255,255,255,.18);border-radius:20px;' +
      'box-shadow:0 4px 16px rgba(0,0,0,.35);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);' +
      'font:700 13px/1 -apple-system,"Segoe UI",system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none;}' +
      '#drill-zoom button{border:none;background:transparent;color:#fff;cursor:pointer;font:inherit;font-weight:800;' +
      'padding:6px 10px;border-radius:14px;line-height:1;letter-spacing:0;text-transform:none;transition:none;margin:0;box-shadow:none;min-width:0;width:auto;height:auto;outline:none;}' +
      '#drill-zoom button:hover{background:rgba(255,255,255,.14);}' +
      '#drill-zoom .dz-minus{font-size:14px;}#drill-zoom .dz-plus{font-size:18px;}' +
      '#drill-zoom .dz-lbl{font-size:12px;font-weight:600;opacity:.75;width:46px;padding:6px 0;text-align:center;font-variant-numeric:tabular-nums;}' +
      '@media print{#drill-zoom{display:none!important;}}';
    (doc.head || doc.documentElement).appendChild(css);

    var box = doc.createElement('div');
    box.id = 'drill-zoom';
    box.innerHTML =
      '<button type="button" class="dz-minus" title="Riduci il testo">A−</button>' +
      '<button type="button" class="dz-lbl" title="Torna al 100%"></button>' +
      '<button type="button" class="dz-plus" title="Ingrandisci il testo">A+</button>';
    var lbl = box.querySelector('.dz-lbl');

    function apply() {
      doc.body.style.zoom = z === 1 ? '' : String(z);
      lbl.textContent = Math.round(z * 100) + '%';
    }
    function step(dir, e) {
      if (e) e.stopPropagation();   // i clic non arrivano ai gestori della pagina
      z = dir === 0 ? 1 : Math.min(MAX, Math.max(MIN, Math.round((z + dir * 0.1) * 10) / 10));
      try { localStorage.setItem(KEY, String(z)); } catch (e2) {}
      apply();
    }
    box.querySelector('.dz-minus').addEventListener('click', function (e) { step(-1, e); });
    box.querySelector('.dz-plus').addEventListener('click', function (e) { step(1, e); });
    lbl.addEventListener('click', function (e) { step(0, e); });
    // Trascinamento: mouse = tieni premuto il tasto sinistro e muovi;
    // touch (tablet/cellulare) = tocco prolungato, poi trascina.
    // Posizione ricordata (in % dello schermo) e tenuta dentro lo schermo.
    var PKEY = KEY + '_pos', win = doc.defaultView || window;
    function clampPos(l, t) {
      var w = box.offsetWidth, h = box.offsetHeight;
      return [Math.max(0, Math.min(win.innerWidth - w, l)), Math.max(0, Math.min(win.innerHeight - h, t))];
    }
    function place(l, t) {
      var c = clampPos(l, t);
      box.style.left = c[0] + 'px'; box.style.top = c[1] + 'px';
      box.style.right = 'auto'; box.style.bottom = 'auto';
    }
    try {
      var sp = JSON.parse(localStorage.getItem(PKEY));
      if (sp && isFinite(sp.x) && isFinite(sp.y)) {
        doc.documentElement.appendChild(box);
        place(sp.x * win.innerWidth, sp.y * win.innerHeight);
      }
    } catch (e) {}
    win.addEventListener('resize', function () {
      if (box.style.left) place(box.offsetLeft, box.offsetTop);
    });
    var drag = null, suppress = false;
    box.style.touchAction = 'manipulation';
    box.addEventListener('contextmenu', function (e) { if (drag) e.preventDefault(); });
    box.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var r = box.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top,
               touch: e.pointerType !== 'mouse', on: false, timer: null };
      if (drag.touch) {
        drag.timer = setTimeout(function () {
          if (!drag) return;
          drag.on = true;
          box.style.touchAction = 'none';
          box.style.outline = '2px solid rgba(255,255,255,.7)';
          try { box.setPointerCapture(drag.id); } catch (e2) {}
          if (navigator.vibrate) try { navigator.vibrate(15); } catch (e3) {}
        }, 450);
      }
    });
    box.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.on) {
        if (Math.abs(dx) + Math.abs(dy) < 5) return;
        if (drag.touch) { clearTimeout(drag.timer); drag = null; return; } // era uno scroll
        drag.on = true;
        try { box.setPointerCapture(drag.id); } catch (e2) {}
      }
      e.preventDefault();
      place(drag.ox + dx, drag.oy + dy);
    });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      clearTimeout(drag.timer);
      var moved = drag.on;
      drag = null;
      box.style.outline = ''; box.style.touchAction = 'manipulation';
      if (moved) {
        suppress = true; setTimeout(function () { suppress = false; }, 0);
        try {
          localStorage.setItem(PKEY, JSON.stringify({ x: box.offsetLeft / win.innerWidth, y: box.offsetTop / win.innerHeight }));
        } catch (e2) {}
      }
    }
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    // Dopo un trascinamento il rilascio non deve contare come clic su A−/A+
    box.addEventListener('click', function (e) {
      if (suppress) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    // Fuori dal <body>: lo zoom non lo sposta né lo ingrandisce
    if (!box.parentNode) doc.documentElement.appendChild(box);
    apply();
  }

  window.DrillZoom = {
    attach: function (doc, key) { install(doc, key || 'drill_zoom_docente'); }
  };

  function init() { install(document, 'drill_zoom'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
