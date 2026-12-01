/* Catalogo: per ogni linea il testo scorre a sinistra e la foto resta ferma a destra.
   Scorrendo, la foto e l'etichetta seguono la famiglia di prodotti in lettura; passando con il mouse su un
   nome compare subito la sua foto. Filtro per linea e ricerca testuale come prima.
   Una famiglia può avere la sua foto (data.js: families[].image); senza, usa quella della linea. */
(function () {
  'use strict';
  var data = window.EM, util = window.EMutil;
  if (!data || !util) return;
  var esc = util.esc;
  var linesBox = document.getElementById('cat-lines');
  var filters = document.getElementById('cat-filters');
  var search = document.getElementById('cat-search');
  var empty = document.getElementById('cat-empty');
  var tools = document.querySelector('.cat-tools');
  var active = 'tutte';
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // una riga prodotto: il nome in evidenza e, sotto, formato e dettagli (il testo dopo la prima virgola)
  function hl(t, q) {
    var i = q ? t.toLowerCase().indexOf(q) : -1;
    return i >= 0 ? esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)) : esc(t);
  }
  function itemHTML(t, q) {
    var c = t.indexOf(', '), name = c > 0 ? t.slice(0, c) : t, spec = c > 0 ? t.slice(c + 2) : '';
    spec = spec ? spec.charAt(0).toUpperCase() + spec.slice(1) : '';
    return '<span class="item-name">' + hl(name, q) + '</span>' + (spec ? '<span class="item-spec">' + hl(spec, q) + '</span>' : '');
  }
  var countItems = function (l) { return l.families.reduce(function (n, f) { return n + f.items.length; }, 0); };
  var total = data.lines.reduce(function (n, l) { return n + countItems(l); }, 0);

  [{ id: 'tutte', short: 'Tutte', n: total }].concat(data.lines.map(function (l) { return { id: l.id, short: l.short, n: countItems(l) }; })).forEach(function (f) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'cat-filter'; b.dataset.filter = f.id;
    b.setAttribute('aria-pressed', String(f.id === active));
    b.innerHTML = esc(f.short) + '<b>' + f.n + '</b>';
    b.addEventListener('click', function () { setFilter(f.id, true); });
    filters.appendChild(b);
  });

  /* La fila dei filtri scorre di lato: una freccia lo dice e la fa scorrere; in fondo si gira e torna all'inizio */
  (function () {
    var wrap = document.createElement('div'); wrap.className = 'cat-filters-wrap';
    filters.parentNode.insertBefore(wrap, filters); wrap.appendChild(filters);
    var more = document.createElement('button');
    more.type = 'button'; more.className = 'cat-filters-more'; more.setAttribute('aria-label', 'Mostra altre linee');
    more.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    wrap.appendChild(more);
    function check() {
      var rest = filters.scrollWidth - filters.clientWidth - filters.scrollLeft;
      var over = filters.scrollWidth > filters.clientWidth + 4;
      wrap.classList.toggle('has-more', over && rest > 4);
      wrap.classList.toggle('at-end', over && rest <= 4);
      more.setAttribute('aria-label', rest <= 4 ? 'Torna alle prime linee' : 'Mostra altre linee');
    }
    more.addEventListener('click', function () {
      var atEnd = filters.scrollWidth - filters.clientWidth - filters.scrollLeft <= 4;
      filters.scrollTo({ left: atEnd ? 0 : filters.scrollLeft + filters.clientWidth * .7, behavior: reduced ? 'auto' : 'smooth' });
    });
    filters.addEventListener('scroll', check, { passive: true });
    addEventListener('resize', check);
    setTimeout(check, 0);
  })();

  /* Una sezione per linea: la colonna con la foto e la colonna con il testo */
  var views = [];
  data.lines.forEach(function (line, li) {
    var sec = document.createElement('section');
    sec.className = 'cat-line'; sec.id = line.id; sec.dataset.line = line.id;
    sec.setAttribute('aria-labelledby', 't-' + line.id);

    // il mazzo: una scheda per famiglia, una dietro l'altra in profondità
    var html = '<div class="cat-visual"><div class="cat-frame"><div class="cat-deck">' +
      line.families.map(function (f, i) {
        return '<div class="cat-card" data-card="' + i + '"><img src="' + (f.image || line.image) + '" alt="" width="1000" height="1250"' + (i > 2 ? ' loading="lazy"' : '') + '></div>';
      }).join('') +
      '</div><div class="cat-tag" aria-hidden="true"><span class="cat-tag__n">01</span><span class="cat-tag__name">' + esc(line.families[0].name) + '</span><span class="cat-tag__count">' + line.families[0].items.length + ' prodotti</span></div>' +
      '</div></div>' +
      '<div class="cat-text"><p class="cat-line__n">' + line.n + ' / ' + String(data.lines.length).padStart(2, '0') + '</p>' +
      '<h2 id="t-' + line.id + '">' + esc(line.title) + '</h2>' +
      (line.lead ? '<p class="cat-line__lead">' + esc(line.lead) + '</p>' : '') +
      '<div class="cat-families">';
    line.families.forEach(function (f, i) {
      var id = line.id + '-f' + i;
      html += '<div class="family open" data-fam="' + i + '" data-text="' + esc((f.name + ' ' + f.items.join(' ')).toLowerCase()) + '">' +
        '<button class="family-head" type="button" aria-expanded="true" aria-controls="' + id + '"><span class="family-n">' + String(i + 1).padStart(2, '0') + '</span><h3>' + esc(f.name) + '</h3><span class="count">' + f.items.length + ' prodotti</span><span class="pm" aria-hidden="true"></span></button>' +
        '<div class="family-body" id="' + id + '"><div>' +
        '<figure class="family-photo" aria-hidden="true"><img src="' + (f.image || line.image) + '" alt="" width="1000" height="1250" loading="lazy"></figure>' +
        '<div class="family-inner">' +
        '<ul class="family-items">' + f.items.map(function (t) { return '<li data-item="' + esc(t) + '">' + itemHTML(t, '') + '</li>'; }).join('') + '</ul>' +
        '<div class="family-foot"><a class="family-cta" href="index.html?linea=' + line.id + '#preventivo">Richiedi un preventivo<span aria-hidden="true">→</span></a></div>' +
        '</div></div></div></div>';
    });
    sec.innerHTML = html + '</div></div>';
    linesBox.appendChild(sec);
    views.push({
      line: line, sec: sec, cur: -1, hover: -1, p: 0, target: 0, order: [],
      cards: [].slice.call(sec.querySelectorAll('.cat-card')),
      tagN: sec.querySelector('.cat-tag__n'), tagName: sec.querySelector('.cat-tag__name'), tagCount: sec.querySelector('.cat-tag__count'),
      fams: [].slice.call(sec.querySelectorAll('.family'))
    });
  });

  /* Lo scroll 3D: p è la posizione nel mazzo (0 = prima famiglia visibile, 1.5 = a metà tra la seconda e la terza).
     La scheda davanti (d = 0) è piatta; quelle dopo (d > 0) aspettano dietro, più piccole, più in alto e più scure;
     quella appena letta (d < 0) si ribalta all'indietro e sale via. */
  var ease = function (t) { return t * t * (3 - 2 * t); };
  function render(v) {
    v.cards.forEach(function (c, i) {
      var k = v.order.indexOf(i);
      if (k < 0) { c.style.visibility = 'hidden'; return; }
      var d = k - v.p;
      if (d < -1.05 || d > 3.6) { c.style.visibility = 'hidden'; return; }
      c.style.visibility = '';
      var t, o = 1, dim = 0;
      if (reduced) { t = 'none'; o = Math.abs(d) < .5 ? 1 : 0; }
      else if (d < 0) {
        var q = -d;
        // all'inizio la scheda si alza e si inclina appena, poi si ribalta e vola via
        t = 'translate3d(0,' + (-Math.pow(q, 1.6) * 118).toFixed(2) + '%,' + (q * 60).toFixed(1) + 'px) rotateX(' + (q * 34).toFixed(2) + 'deg) rotateZ(' + (-q * 3).toFixed(2) + 'deg) scale(' + (1 - q * .06).toFixed(3) + ')';
        o = q < .65 ? 1 : Math.max(0, 1 - (q - .65) / .35);
      } else {
        t = 'translate3d(0,' + (-d * 6.5).toFixed(2) + '%,' + (-d * 150).toFixed(1) + 'px) rotateX(' + (d * 3).toFixed(2) + 'deg)';
        o = d > 2.6 ? Math.max(0, 3.6 - d) : 1;
        dim = Math.min(.55, d * .2);
      }
      c.style.transform = t; c.style.opacity = o.toFixed(3);
      c.style.zIndex = String(1000 - Math.round(d * 100));
      c.style.setProperty('--dim', dim.toFixed(3));
      // dentro la scheda davanti la foto scorre appena, così resta viva anche mentre si legge
      c.style.setProperty('--py', (Math.max(-1, Math.min(1, d)) * 8).toFixed(2) + '%');
    });
    var cur = v.order[Math.max(0, Math.min(v.order.length - 1, Math.round(v.p)))];
    if (cur != null && cur !== v.cur) {
      v.cur = cur;
      var f = v.line.families[cur];
      v.tagN.textContent = String(cur + 1).padStart(2, '0');
      v.tagName.textContent = f.name;
      v.tagCount.textContent = f.items.length + ' prodotti';
      v.fams.forEach(function (el) { el.classList.toggle('is-current', +el.dataset.fam === cur); });
    }
  }

  /* Dalla posizione di lettura. La scheda reagisce da subito: mentre si legge la famiglia si inclina e si alza di
     poco, in proporzione allo scroll (fino a 0.16); nell'ultimo 30% si ribalta e lascia il posto alla successiva. */
  function scrollTarget(v) {
    // su tablet e telefono la foto resta ferma in alto: si legge subito sotto di lei
    var vis = v.sec.querySelector('.cat-visual'), anchor = innerHeight * .42, k = 0, frac = 0;
    if (innerWidth < 1024 && vis) anchor = Math.min(innerHeight * .8, vis.getBoundingClientRect().bottom + 48);
    var tops = v.order.map(function (i) { return v.fams[i].getBoundingClientRect().top; });
    for (var j = 0; j < tops.length; j++) if (tops[j] <= anchor) k = j;
    if (k < tops.length - 1 && tops[0] <= anchor) frac = Math.max(0, Math.min(1, (anchor - tops[k]) / Math.max(1, tops[k + 1] - tops[k])));
    return k + (frac < .7 ? .16 * frac / .7 : .16 + .84 * ease((frac - .7) / .3));
  }
  var running = false;
  function tick() {
    var moving = false;
    if (innerWidth < 1024) { running = false; phonePhotos(); return; }
    views.forEach(function (v) {
      if (v.sec.hidden || !v.order.length) return;
      var r = v.sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      v.target = v.hover >= 0 && v.order.indexOf(v.hover) >= 0 ? v.order.indexOf(v.hover) : scrollTarget(v);
      var dp = v.target - v.p;
      var follow = v.hover >= 0 ? .18 : .55;
      if (Math.abs(dp) > .0015 && !reduced) { v.p += dp * follow; moving = true; } else v.p = v.target;
      render(v);
    });
    running = moving;
    if (moving) requestAnimationFrame(tick);
  }
  /* Su tablet e telefono: ogni famiglia ha la sua foto sotto il nome; scorrendo si raddrizza e si avvicina,
     come una scheda che arriva in primo piano, e la foto dentro scorre appena. */
  function phonePhotos() {
    var vh = innerHeight;
    [].forEach.call(linesBox.querySelectorAll('.family:not([hidden]) .family-photo'), function (fig) {
      var r = fig.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      var t = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / (vh * .75)));
      if (reduced) t = 0;
      fig.style.transform = 'perspective(900px) rotateX(' + (t * 16).toFixed(2) + 'deg) scale(' + (1 - Math.abs(t) * .07).toFixed(3) + ')';
      fig.style.opacity = (1 - Math.max(0, Math.abs(t) - .55) * 1.2).toFixed(3);
      fig.style.setProperty('--py', (t * 7).toFixed(2) + '%');
    });
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(tick); } }
  function syncOrder() { views.forEach(function (v) { v.order = v.fams.filter(function (el) { return !el.hidden; }).map(function (el) { return +el.dataset.fam; }); }); }
  syncOrder();
  // scorrendo, comanda lo scroll: un mouse fermo sull'elenco non fa più saltare il mazzo
  var lastScroll = 0, mx = -1, my = -1;
  addEventListener('scroll', function () { lastScroll = performance.now(); views.forEach(function (v) { v.hover = -1; }); if (innerWidth < 1024) phonePhotos(); kick(); }, { passive: true });
  document.addEventListener('mousemove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
  addEventListener('resize', function () { setTools(); kick(); });

  /* Al passaggio del mouse su un nome il mazzo scorre fino alla sua foto; uscendo torna alla lettura */
  if (canHover) views.forEach(function (v) {
    v.fams.forEach(function (el) {
      el.querySelector('.family-head').addEventListener('mouseenter', function (e) {
        // solo se è il mouse a muoversi: dopo uno scroll il browser segnala un passaggio anche col puntatore fermo
        if (performance.now() - lastScroll < 250 || (e.clientX === mx && e.clientY === my)) return;
        v.hover = +el.dataset.fam; kick();
      });
    });
    v.sec.querySelector('.cat-families').addEventListener('mouseleave', function () { v.hover = -1; kick(); });
  });
  // con la tastiera vale lo stesso del mouse
  linesBox.addEventListener('focusin', function (e) {
    var head = e.target.closest('.family-head'); if (!head) return;
    var sec = head.closest('.cat-line'), v = views.filter(function (x) { return x.sec === sec; })[0];
    if (v) { v.hover = +head.parentNode.dataset.fam; kick(); }
  });
  linesBox.addEventListener('focusout', function () { views.forEach(function (v) { v.hover = -1; }); kick(); });

  linesBox.addEventListener('click', function (e) {
    var head = e.target.closest('.family-head'); if (!head) return;
    var fam = head.parentNode, open = !fam.classList.contains('open');
    fam.classList.toggle('open', open); head.setAttribute('aria-expanded', String(open));
  });

  // la foto resta ferma subito sotto la barra di filtri e ricerca
  function setTools() { document.documentElement.style.setProperty('--tools', (tools ? tools.offsetHeight : 0) + 'px'); }
  setTools();

  function apply() {
    var q = search.value.trim().toLowerCase();
    // la ricerca guarda sempre tutto il catalogo: con un filtro attivo si torna a "Tutte"
    if (q && active !== 'tutte') {
      active = 'tutte';
      filters.querySelectorAll('.cat-filter').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filter === 'tutte')); });
    }
    var any = false;
    views.forEach(function (v) {
      var lineOk = active === 'tutte' || v.sec.dataset.line === active;
      var shown = 0;
      v.fams.forEach(function (fam) {
        var match = !q || fam.dataset.text.indexOf(q) >= 0;
        fam.hidden = !(lineOk && match);
        fam.querySelectorAll('li').forEach(function (li) {
          li.innerHTML = itemHTML(li.dataset.item, q);
        });
        if (q && match) { fam.classList.add('open'); fam.querySelector('.family-head').setAttribute('aria-expanded', 'true'); }
        if (!fam.hidden) shown++;
      });
      v.sec.hidden = !lineOk || shown === 0;
      if (!v.sec.hidden) any = true;
      v.cur = -1;
    });
    empty.hidden = any;
    syncOrder(); views.forEach(function (v) { v.p = 0; }); kick();
  }
  function setFilter(id, scroll) {
    active = id;
    filters.querySelectorAll('.cat-filter').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filter === id)); });
    apply();
    if (scroll) scrollToLine(id);
  }
  // porta all'inizio della linea scelta, sotto la barra di filtri e ricerca
  function scrollToLine(id) {
    var target = id === 'tutte' ? document.querySelector('.cat-line:not([hidden])') : document.getElementById(id);
    if (!target) return;
    var headerH = document.querySelector('.nav').offsetHeight;
    var top = target.getBoundingClientRect().top + scrollY - (tools ? tools.offsetHeight : 0) - headerH - 24;
    scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
  }
  search.addEventListener('input', apply);

  // un link da fuori (catalogo.html#carta) apre direttamente la linea
  var hash = location.hash.slice(1);
  if (data.lines.some(function (l) { return l.id === hash; })) {
    setFilter(hash, false);
    requestAnimationFrame(function () { scrollToLine(hash); });
  }
  views.forEach(function (v) { render(v); });
  kick();
})();
