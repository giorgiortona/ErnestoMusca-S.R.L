/* Catalogo: ogni linea si apre con una fascia del suo colore (nome grande, una frase, i numeri e la foto), poi le
   famiglie: a sinistra la foto della famiglia, ferma mentre si scorre il suo elenco, a destra il nome grande e i
   prodotti su due colonne. In alto la barra con la ricerca e le sei linee: un clic porta alla linea, e la linea che
   si sta leggendo si colora da sola. La ricerca guarda tutto il catalogo e lascia solo le famiglie che contengono
   la parola cercata. Un link da fuori (catalogo.html#carta) porta direttamente alla linea. */
(function () {
  'use strict';
  var data = window.EM, util = window.EMutil;
  if (!data || !util) return;
  var esc = util.esc;
  var root = document.documentElement;
  var linesBox = document.getElementById('cat-lines');
  var nav = document.getElementById('cat-nav');
  var search = document.getElementById('cat-search');
  var empty = document.getElementById('cat-empty');
  var tools = document.querySelector('.cx-tools');
  var bar = document.querySelector('.cx-progress i');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var countItems = function (l) { return l.families.reduce(function (n, f) { return n + f.items.length; }, 0); };

  // una riga prodotto: il nome in evidenza e, sotto, formato e dettagli (il testo dopo la prima virgola)
  function hl(t, q) {
    var i = q ? t.toLowerCase().indexOf(q) : -1;
    return i >= 0 ? esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)) : esc(t);
  }
  function itemHTML(t, q) {
    var c = t.indexOf(', '), name = c > 0 ? t.slice(0, c) : t, spec = c > 0 ? t.slice(c + 2) : '';
    spec = spec ? spec.charAt(0).toUpperCase() + spec.slice(1) : '';
    return '<span class="cx-item__name">' + hl(name, q) + '</span>' + (spec ? '<span class="cx-item__spec">' + hl(spec, q) + '</span>' : '');
  }
  var small = function (src) { return src.replace(/\.webp(\?.*)?$/, '-600.webp$1'); };

  /* La barra: un bottone per linea, con il pallino del suo colore */
  data.lines.forEach(function (l) {
    var a = document.createElement('a');
    a.className = 'cx-chip'; a.href = '#' + l.id; a.dataset.line = l.id;
    a.style.setProperty('--lc', l.color);
    a.textContent = l.short;
    nav.appendChild(a);
  });
  var chips = [].slice.call(nav.querySelectorAll('.cx-chip'));

  /* Le linee */
  var sections = [];
  data.lines.forEach(function (line) {
    var sec = document.createElement('section');
    sec.className = 'cx-line'; sec.id = line.id; sec.dataset.line = line.id;
    sec.style.setProperty('--lc', line.color);
    sec.setAttribute('aria-labelledby', 't-' + line.id);
    var n = countItems(line);
    var html =
      '<header class="cx-hero"><div class="wrap cx-hero__in">' +
        '<div class="cx-hero__copy">' +
          '<h2 class="cx-hero__title" id="t-' + line.id + '">' + esc(line.title) + '</h2>' +
          '<p class="cx-hero__claim">' + esc(line.claim || line.lead || '') + '</p>' +
          '<p class="cx-hero__stats"><span><b>' + n + '</b> prodotti</span><span><b>' + line.families.length + '</b> famiglie</span></p>' +
        '</div>' +
        '<figure class="cx-hero__pic"><img src="' + line.image + '" srcset="' + small(line.image) + ' 600w, ' + line.image + ' 1000w" sizes="(max-width: 900px) 90vw, 36vw" alt="" width="1000" height="1250" loading="lazy" decoding="async"></figure>' +
      '</div></header>' +
      '<div class="wrap cx-fams">';
    line.families.forEach(function (f, i) {
      html += '<article class="cx-fam" data-text="' + esc((f.name + ' ' + f.items.join(' ')).toLowerCase()) + '">' +
        '<figure class="cx-fam__pic"><img src="' + (f.image || line.image) + '" alt="" width="1000" height="1250" loading="lazy" decoding="async"></figure>' +
        '<div class="cx-fam__body">' +
          '<h3 class="cx-fam__title">' + esc(f.name) + '<span class="cx-fam__count">' + f.items.length + '</span></h3>' +
          '<ul class="cx-items">' + f.items.map(function (t) { return '<li class="cx-item" data-item="' + esc(t) + '">' + itemHTML(t, '') + '</li>'; }).join('') + '</ul>' +
        '</div></article>';
    });
    html += '</div><div class="wrap cx-cta"><a class="cx-cta__btn" href="index.html?linea=' + line.id + '#preventivo">Chiedi un preventivo per ' + esc(line.short.toLowerCase()) + '<span aria-hidden="true">→</span></a></div>';
    sec.innerHTML = html;
    linesBox.appendChild(sec);
    sections.push({ line: line, el: sec, fams: [].slice.call(sec.querySelectorAll('.cx-fam')) });
  });

  /* Le famiglie entrano salendo appena quando arrivano sullo schermo */
  if ('IntersectionObserver' in window && !reduced) {
    root.classList.add('cx-anim');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    [].forEach.call(linesBox.querySelectorAll('.cx-fam, .cx-hero'), function (n) { io.observe(n); });
  }

  /* La linea che si sta leggendo: il suo bottone si colora, la barra prende il suo colore e mostra quanto manca */
  var toolsH = function () { return (document.querySelector('.nav') || { offsetHeight: 0 }).offsetHeight + (tools ? tools.offsetHeight : 0); };
  var current = '';
  function spy() {
    var y = toolsH() + innerHeight * .25, cur = null;
    sections.forEach(function (s) { if (!s.el.hidden && s.el.getBoundingClientRect().top <= y) cur = s; });
    var id = cur ? cur.line.id : '';
    if (id !== current) {
      current = id;
      chips.forEach(function (c) {
        var on = c.dataset.line === id;
        c.classList.toggle('is-on', on);
        if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
        // su telefono il bottone attivo scorre in vista nella fila
        if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: c.offsetLeft - nav.clientWidth / 2 + c.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
      });
      if (tools) tools.style.setProperty('--lc', cur ? cur.line.color : '#15120f');
    }
    if (bar) {
      var r = linesBox.getBoundingClientRect();
      bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, (y - r.top) / Math.max(1, r.height))).toFixed(4) + ')';
    }
  }
  var queued = false;
  addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; spy(); }); } }, { passive: true });
  addEventListener('resize', spy);

  // porta all'inizio di una linea, appena sotto la barra
  function goTo(id, smooth) {
    var el = document.getElementById(id); if (!el || el.hidden) return;
    var top = el.getBoundingClientRect().top + scrollY - toolsH() + 1;
    scrollTo({ top: top, behavior: smooth && !reduced ? 'smooth' : 'auto' });
  }
  nav.addEventListener('click', function (e) {
    var a = e.target.closest('.cx-chip'); if (!a) return;
    e.preventDefault();
    if (search.value) { search.value = ''; apply(); }
    goTo(a.dataset.line, true);
    history.replaceState(null, '', '#' + a.dataset.line);
  });

  /* Ricerca: lascia solo le famiglie con la parola cercata, evidenziata */
  function apply() {
    var q = search.value.trim().toLowerCase(), any = false;
    sections.forEach(function (s) {
      var shown = 0;
      s.fams.forEach(function (fam) {
        var match = !q || fam.dataset.text.indexOf(q) >= 0;
        fam.hidden = !match;
        if (match) shown++;
        [].forEach.call(fam.querySelectorAll('.cx-item'), function (li) {
          li.innerHTML = itemHTML(li.dataset.item, q);
          li.classList.toggle('is-dim', !!q && li.dataset.item.toLowerCase().indexOf(q) < 0 && fam.querySelector('.cx-fam__title').textContent.toLowerCase().indexOf(q) < 0);
        });
      });
      s.el.hidden = shown === 0;
      if (shown) any = true;
    });
    empty.hidden = any;
    root.classList.toggle('cx-searching', !!q);
    chips.forEach(function (c) { var s = document.getElementById(c.dataset.line); c.classList.toggle('is-off', !!s && s.hidden); });
    current = ''; spy();
  }
  var searchT = 0;
  search.addEventListener('input', function () {
    clearTimeout(searchT);
    searchT = setTimeout(function () {
      apply();
      // il primo risultato in vista
      var first = sections.filter(function (s) { return !s.el.hidden; })[0];
      if (search.value.trim() && first) goTo(first.line.id, false);
    }, 120);
  });

  // le ancore (anche quelle del browser) si fermano appena sotto la barra, non dietro
  function margins() { var h = toolsH() + 'px'; sections.forEach(function (s) { s.el.style.scrollMarginTop = h; }); }
  margins(); addEventListener('resize', margins);

  // un link da fuori (catalogo.html#carta) apre direttamente la linea: subito e di nuovo a pagina caricata,
  // perché il browser salta all'ancora per conto suo quando finisce di caricare
  var hash = location.hash.slice(1);
  if (data.lines.some(function (l) { return l.id === hash; })) {
    requestAnimationFrame(function () { goTo(hash, false); spy(); });
    addEventListener('load', function () { setTimeout(function () { goTo(hash, false); spy(); }, 0); });
  }
  // cambio di ancora senza ricaricare (indietro, link interni): si torna a tutto il catalogo e si va alla linea
  addEventListener('hashchange', function () {
    var id = location.hash.slice(1);
    if (!data.lines.some(function (l) { return l.id === id; })) return;
    if (search.value) { search.value = ''; apply(); }
    goTo(id, true);
  });
  spy();
})();
