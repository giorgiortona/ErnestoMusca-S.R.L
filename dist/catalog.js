/* Catalogo: una pagina che si scorre e da cui si entra nelle famiglie.
     catalogo.html                           tutte le linee una dopo l'altra: per ognuna la fascia del suo colore
                                             (nome, frase, numeri, foto) e le schede delle sue famiglie
     catalogo.html#detergenza                la stessa pagina, portata alla linea
     catalogo.html#detergenza/lavastoviglie  una famiglia: i prodotti
   In alto la barra con le linee e la ricerca: scorrendo, la linea che si sta leggendo si colora; un clic porta alla
   linea. Da una famiglia, Indietro riporta al punto della pagina da cui si era entrati.
   La ricerca guarda tutto il catalogo mentre si scrive, senza badare a maiuscole e accenti e accettando singolare e
   plurale ("piatti" trova "piatto"); i risultati sono raggruppati per famiglia e un clic apre la famiglia con il
   prodotto evidenziato. */
(function () {
  'use strict';
  var data = window.EM, util = window.EMutil;
  if (!data || !util) return;
  var esc = util.esc;
  var root = document.documentElement;
  var view = document.getElementById('cx-view');
  var nav = document.getElementById('cat-nav');
  var search = document.getElementById('cat-search');
  var tools = document.querySelector('.cx-tools');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var baseTitle = document.title;

  /* ---------------------------------------------------------------- dati */
  // minuscole e senza accenti, carattere per carattere (così le posizioni restano quelle del testo originale)
  function norm(s) { return Array.from(String(s)).map(function (ch) { return (ch.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() || ' ')[0]; }).join(''); }
  var slug = function (s) { return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  var countItems = function (l) { return l.families.reduce(function (n, f) { return n + f.items.length; }, 0); };
  var small = function (src) { return src.replace(/\.webp(\?.*)?$/, '-600.webp$1'); };
  var lineById = {};
  data.lines.forEach(function (l) {
    lineById[l.id] = l;
    l.families.forEach(function (f) { f.slug = slug(f.name); });
  });
  // l'indice della ricerca: ogni prodotto con il testo normalizzato, la sua famiglia e la sua linea
  var index = [];
  data.lines.forEach(function (l) {
    l.families.forEach(function (f) {
      f.items.forEach(function (t) { index.push({ line: l, fam: f, text: t, n: norm(t), ctx: norm(f.name + ' ' + l.title + ' ' + l.short) }); });
    });
  });

  // evidenzia le parole cercate nel testo originale
  function marked(t, terms) {
    if (!terms || !terms.length) return esc(t);
    var chars = Array.from(t), n = norm(t), hit = chars.map(function () { return false; });
    terms.forEach(function (q) { var i = n.indexOf(q); while (i >= 0) { for (var j = i; j < i + q.length; j++) hit[j] = true; i = n.indexOf(q, i + q.length); } });
    var out = '', open = false;
    chars.forEach(function (ch, i) {
      if (hit[i] && !open) { out += '<mark>'; open = true; }
      if (!hit[i] && open) { out += '</mark>'; open = false; }
      out += esc(ch);
    });
    return out + (open ? '</mark>' : '');
  }
  // una riga prodotto: il nome in evidenza e, sotto, formato e dettagli (il testo dopo la prima virgola)
  function itemHTML(t, terms) {
    var c = t.indexOf(', '), name = c > 0 ? t.slice(0, c) : t, spec = c > 0 ? t.slice(c + 2) : '';
    spec = spec ? spec.charAt(0).toUpperCase() + spec.slice(1) : '';
    return '<span class="cx-item__name">' + marked(name, terms) + '</span>' + (spec ? '<span class="cx-item__spec">' + marked(spec, terms) + '</span>' : '');
  }

  /* ---------------------------------------------------------------- la barra: un bottone per linea */
  data.lines.forEach(function (l) {
    var a = document.createElement('a');
    a.className = 'cx-chip'; a.href = '#' + l.id; a.dataset.line = l.id;
    a.style.setProperty('--lc', l.color);
    a.textContent = l.short;
    nav.appendChild(a);
  });
  var chips = [].slice.call(nav.querySelectorAll('.cx-chip'));
  function markChip(id) {
    chips.forEach(function (c) {
      var on = c.dataset.line === id;
      c.classList.toggle('is-on', on);
      if (on) c.setAttribute('aria-current', 'page'); else c.removeAttribute('aria-current');
      if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: c.offsetLeft - nav.clientWidth / 2 + c.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
    });
    if (tools) tools.style.setProperty('--lc', id && lineById[id] ? lineById[id].color : '#15120f');
  }

  /* ---------------------------------------------------------------- le tre viste */
  function crumbs(parts) {
    return '<nav class="cx-crumbs" aria-label="Percorso">' + parts.map(function (p, i) {
      return i < parts.length - 1 ? '<a href="' + p[1] + '">' + esc(p[0]) + '</a><span aria-hidden="true">/</span>' : '<span aria-current="page">' + esc(p[0]) + '</span>';
    }).join('') + '</nav>';
  }
  var arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function cta(l) {
    return '<div class="wrap cx-cta"><a class="cx-cta__btn" href="index.html?linea=' + l.id + '#preventivo">Chiedi un preventivo per ' + esc(l.short.toLowerCase()) + '<span aria-hidden="true">→</span></a></div>';
  }

  // la pagina che si scorre: tutte le linee, ognuna con la fascia del suo colore e le schede delle famiglie
  function viewScroll() {
    return data.lines.map(function (l) {
      return '<section class="cx-line" id="' + l.id + '" data-line="' + l.id + '" style="--lc:' + l.color + '" aria-labelledby="t-' + l.id + '">' +
        '<header class="cx-hero"><div class="wrap cx-hero__in">' +
          '<div class="cx-hero__copy">' +
            '<h2 class="cx-hero__title" id="t-' + l.id + '">' + esc(l.title) + '</h2>' +
            '<p class="cx-hero__claim">' + esc(l.claim || '') + '</p>' +
            '<p class="cx-hero__stats"><span><b>' + countItems(l) + '</b> prodotti</span><span><b>' + l.families.length + '</b> famiglie</span></p>' +
          '</div>' +
          '<figure class="cx-hero__pic"><img src="' + l.image + '" srcset="' + small(l.image) + ' 600w, ' + l.image + ' 1000w" sizes="(max-width: 900px) 90vw, 32vw" alt="" width="1000" height="1250" loading="lazy" decoding="async"></figure>' +
        '</div></header>' +
        '<div class="wrap cx-cards-head"><h3>Scegli una famiglia</h3></div>' +
        '<div class="wrap cx-cards">' + l.families.map(function (f) {
          return '<a class="cx-card" href="#' + l.id + '/' + f.slug + '">' +
            '<span class="cx-card__pic"><img src="' + (f.image || l.image) + '" alt="" width="1000" height="1250" loading="lazy" decoding="async"></span>' +
            '<span class="cx-card__body"><span class="cx-card__name">' + esc(f.name) + '</span><span class="cx-card__count">' + f.items.length + '</span><i class="cx-card__go">' + arrow + '</i></span></a>';
        }).join('') + '</div>' +
        cta(l) + '</section>';
    }).join('');
  }

  // 3. una famiglia: i prodotti, e le famiglie vicine per continuare
  function viewFamily(l, f, terms) {
    var i = l.families.indexOf(f), prev = l.families[i - 1], next = l.families[i + 1];
    // evidenziati i prodotti che rispondono a tutta la ricerca (con il nome della famiglia), non a una parola sola
    var ctx = norm(f.name + ' ' + l.title + ' ' + l.short);
    var isHit = function (t) { var n = norm(t), all = n + ' ' + ctx; return !!(terms && terms.length && terms.every(function (q) { return all.indexOf(q) >= 0; }) && terms.some(function (q) { return n.indexOf(q) >= 0; })); };
    return '<section class="cx-line cx-family" style="--lc:' + l.color + '" aria-labelledby="t-fam">' +
      '<header class="cx-band"><div class="wrap">' + crumbs([['Catalogo', 'catalogo.html'], [l.short, '#' + l.id], [f.name, '']]) +
        '<h2 class="cx-band__title" id="t-fam">' + esc(f.name) + '</h2>' +
        '<p class="cx-band__sub"><b>' + f.items.length + '</b> prodotti · ' + esc(l.title) + '</p></div></header>' +
      '<div class="wrap cx-fam">' +
        '<figure class="cx-fam__pic"><img src="' + (f.image || l.image) + '" alt="" width="1000" height="1250" decoding="async"></figure>' +
        '<ul class="cx-items">' + f.items.map(function (t) {
          var hit = isHit(t);
          return '<li class="cx-item' + (hit ? ' is-hit' : '') + '">' + itemHTML(t, hit ? terms : null) + '</li>';
        }).join('') + '</ul>' +
      '</div>' +
      '<nav class="wrap cx-pager" aria-label="Altre famiglie">' +
        (prev ? '<a class="cx-pager__a" href="#' + l.id + '/' + prev.slug + '"><small>← Famiglia precedente</small>' + esc(prev.name) + '</a>' : '<a class="cx-pager__a" href="#' + l.id + '"><small>← Torna alla linea</small>' + esc(l.short) + '</a>') +
        (next ? '<a class="cx-pager__a cx-pager__a--next" href="#' + l.id + '/' + next.slug + '"><small>Famiglia successiva →</small>' + esc(next.name) + '</a>' : '<a class="cx-pager__a cx-pager__a--next" href="#' + l.id + '"><small>Torna alla linea →</small>' + esc(l.short) + '</a>') +
      '</nav>' + cta(l) + '</section>';
  }

  /* ---------------------------------------------------------------- ricerca */
  // le parole cercate: senza accenti; le parole lunghe perdono l'ultima vocale, così singolare e plurale si trovano
  function termsOf(q) {
    return norm(q).replace(/[^a-z0-9×.,/ ]+/g, ' ').split(/\s+/).filter(Boolean).map(function (w) {
      return w.length >= 4 && /[aeiou]$/.test(w) ? w.slice(0, -1) : w;
    });
  }
  function find(q) {
    var terms = termsOf(q); if (!terms.length) return { terms: terms, groups: [] };
    var groups = {}, order = [];
    index.forEach(function (it) {
      var all = it.n + ' ' + it.ctx;
      if (!terms.every(function (w) { return all.indexOf(w) >= 0; })) return;
      // conta di più una parola trovata nel nome del prodotto che nella famiglia o nella linea
      var score = terms.reduce(function (s, w) { return s + (it.n.indexOf(w) >= 0 ? 2 : 1); }, 0);
      var key = it.line.id + '/' + it.fam.slug;
      if (!groups[key]) { groups[key] = { fam: it.fam, line: it.line, items: [], best: 0 }; order.push(key); }
      groups[key].items.push({ it: it, score: score });
      groups[key].best = Math.max(groups[key].best, score);
    });
    var list = order.map(function (k) { return groups[k]; });
    list.sort(function (a, b) { return b.best - a.best || b.items.length - a.items.length; });
    list.forEach(function (g) { g.items.sort(function (a, b) { return b.score - a.score; }); });
    return { terms: terms, groups: list };
  }
  function viewResults(q) {
    var r = find(q), n = r.groups.reduce(function (s, g) { return s + g.items.length; }, 0);
    if (!n) return '<div class="wrap cx-results"><p class="cx-results__count">Nessun prodotto per “' + esc(q) + '”.</p>' +
      '<p class="cx-results__hint">Prova con un’altra parola, oppure scrivici: lo cerchiamo noi.</p>' +
      '<a class="cx-cta__btn" style="--lc:#c52d25" href="index.html#preventivo">Chiedilo nel preventivo<span aria-hidden="true">→</span></a></div>';
    return '<div class="wrap cx-results"><p class="cx-results__count"><b>' + n + '</b> ' + (n === 1 ? 'prodotto' : 'prodotti') + ' per “' + esc(q) + '”</p>' +
      r.groups.map(function (g) {
        var href = '#' + g.line.id + '/' + g.fam.slug;
        return '<section class="cx-group" style="--lc:' + g.line.color + '">' +
          '<a class="cx-group__head" href="' + href + '" data-q="' + esc(q) + '"><span class="cx-group__line">' + esc(g.line.short) + '</span><span class="cx-group__name">' + esc(g.fam.name) + '</span><span class="cx-group__go">Apri la famiglia ' + arrow + '</span></a>' +
          '<ul class="cx-items cx-items--results">' + g.items.map(function (x) { return '<li class="cx-item"><a href="' + href + '" data-q="' + esc(q) + '">' + itemHTML(x.it.text, r.terms) + '</a></li>'; }).join('') + '</ul></section>';
      }).join('') + '</div>';
  }

  /* ---------------------------------------------------------------- navigazione tra le viste */
  var bar = document.querySelector('.cx-progress i');
  var navH = function () { return document.querySelector('.nav').offsetHeight + tools.offsetHeight; };
  var pendingTerms = null;   // le parole da evidenziare nella famiglia aperta da un risultato
  var mode = '';             // 'scroll' | 'family' | 'search'
  var saved = null;          // dove si era nella pagina prima di entrare in una famiglia
  function route() { var h = decodeURIComponent(location.hash.slice(1)).split('/'); return { line: lineById[h[0]] || null, fam: h[1] || '' }; }

  // porta all'inizio di una linea, appena sotto la barra
  function goTo(id, smooth) {
    var el = document.getElementById(id); if (!el) return;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY - navH() + 1, behavior: smooth && !reduced ? 'smooth' : 'auto' });
  }

  // scorrendo: la linea che si sta leggendo si colora nella barra, e la riga sotto la barra avanza
  var current = null;
  function spy() {
    if (mode !== 'scroll') return;
    var y = navH() + innerHeight * .25, cur = '';
    [].forEach.call(view.querySelectorAll('.cx-line'), function (sec) { if (sec.getBoundingClientRect().top <= y) cur = sec.dataset.line; });
    if (cur !== current) { current = cur; markChip(cur); }
    if (bar) {
      var r = view.getBoundingClientRect();
      bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, (y - r.top) / Math.max(1, r.height))).toFixed(4) + ')';
    }
  }
  var queued = false;
  addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; spy(); }); } }, { passive: true });
  addEventListener('resize', spy);

  // fasce e schede salgono appena quando arrivano sullo schermo
  var io = 'IntersectionObserver' in window && !reduced ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' }) : null;
  function reveal() { if (!io) return; root.classList.add('cx-anim'); [].forEach.call(view.querySelectorAll('.cx-hero, .cx-card'), function (n) { io.observe(n); }); }

  var swapT = 0;
  function render(opts) {
    opts = opts || {};
    var q = search.value.trim(), r = route(), html, title = baseTitle, lineId = '', next;
    var fam = r.line && r.line.families.filter(function (x) { return x.slug === r.fam; })[0];
    if (q) { next = 'search'; html = viewResults(q); title = 'Ricerca: ' + q + ' · Catalogo Ernesto Musca'; }
    else if (fam) { next = 'family'; html = viewFamily(r.line, fam, pendingTerms); title = fam.name + ' · ' + r.line.title + ' · Ernesto Musca'; lineId = r.line.id; pendingTerms = null; }
    else next = 'scroll';

    // già sulla pagina che si scorre e si chiede solo una linea: ci si va, senza ridisegnare
    if (next === 'scroll' && mode === 'scroll') { if (r.line) goTo(r.line.id, true); return; }

    // si entra in una famiglia dalla pagina che si scorre: si ricorda il punto per il ritorno
    if (mode === 'scroll' && next === 'family') saved = { y: scrollY };
    root.classList.toggle('cx-deep', next !== 'scroll');
    if (next === 'scroll') { html = viewScroll(); current = null; } else markChip(lineId);
    if (bar) bar.style.transform = next === 'scroll' ? '' : 'scaleX(0)';
    document.title = title;
    var wasMode = mode; mode = next;

    var swap = function () {
      view.innerHTML = html;
      view.classList.remove('is-out');
      if (next === 'scroll') {
        reveal();
        // di ritorno da una famiglia si riprende da dove si era; altrimenti la linea chiesta, o l'inizio
        if (saved && wasMode === 'family') { var y = saved.y; saved = null; [].forEach.call(view.querySelectorAll('.cx-hero, .cx-card'), function (n) { n.classList.add('is-in'); }); scrollTo({ top: y, behavior: 'auto' }); }
        else if (r.line) goTo(r.line.id, false);
        else if (opts.scroll !== false) scrollTo({ top: 0, behavior: 'auto' });
        spy();
        return;
      }
      if (opts.scroll === false) return;
      // famiglia e risultati partono appena sotto la barra
      var top = view.getBoundingClientRect().top + scrollY - navH();
      if (next === 'search' && scrollY < top) top = scrollY;   // mentre si scrive la pagina non salta
      scrollTo({ top: Math.max(0, top), behavior: 'auto' });
      var hit = view.querySelector('.cx-item.is-hit');
      if (hit) hit.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    };
    clearTimeout(swapT);
    if (reduced || opts.instant || !wasMode) swap();
    else { view.classList.add('is-out'); swapT = setTimeout(swap, 180); }
  }

  addEventListener('hashchange', function () { if (search.value) search.value = ''; render(); });
  // i bottoni delle linee: sulla pagina che si scorre portano alla linea senza ricaricare nulla
  nav.addEventListener('click', function (e) {
    var a = e.target.closest('.cx-chip'); if (!a) return;
    if (mode === 'scroll' && !search.value) { e.preventDefault(); goTo(a.dataset.line, true); history.replaceState(null, '', '#' + a.dataset.line); }
    // da una famiglia o dalla ricerca: si va alla linea chiesta, non al punto di prima
    else { saved = null; if (search.value) search.value = ''; }
  });
  // un clic su un risultato apre la famiglia con le parole cercate evidenziate
  view.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-q]'); if (!a) return;
    pendingTerms = termsOf(a.dataset.q);
    search.value = '';
    if (a.getAttribute('href') === location.hash) { e.preventDefault(); render(); }
  });
  var typing = 0;
  search.addEventListener('input', function () { clearTimeout(typing); typing = setTimeout(function () { render({ instant: true }); }, 90); });
  search.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { search.value = ''; render({ instant: true }); }
    // Invio apre il primo risultato
    if (e.key === 'Enter') { var first = view.querySelector('.cx-group__head'); if (first) { e.preventDefault(); first.click(); } }
  });

  // il browser non deve rimettere lui la pagina a caso quando si torna indietro: ci pensa render()
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  render({ instant: true, scroll: !!location.hash });
  // a pagina caricata (immagini e caratteri al loro posto) si ripete il salto alla linea chiesta
  addEventListener('load', function () { var r = route(); if (mode === 'scroll' && r.line) goTo(r.line.id, false); });
})();
