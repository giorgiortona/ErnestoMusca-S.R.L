/* Ernesto Musca — lo script del sito. Menu, hover, validazione del modulo e momenti sono di assets/system.js. */
(function () {
  'use strict';
  var root = document.documentElement;
  var data = window.EM || { lines: [], brands: [] };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var el = function (tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  var brandById = {};
  data.brands.forEach(function (b) { brandById[b.id] = b; });
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  window.EMutil = { esc: esc, brandById: brandById };
  var countItems = function (l) { return l.families.reduce(function (n, f) { return n + f.items.length; }, 0); };

  /* Intro: la scritta del footer su fondo scuro che si riempie di rosso, come al passaggio del mouse, poi il sipario sale.
     Parte quando si entra nel sito o lo si ricarica (la riga in <head> mette html.em-intro prima del primo fotogramma)
     e al clic sul logo: in home si rigioca sul posto, dalle altre pagine il sipario copre e porta alla home. */
  var introOn = false;
  function playIntro(fromClick) {
    if (introOn) return; introOn = true;
    var layer = el('div', 'em-intro__layer' + (fromClick ? ' is-closed' : ''),
      '<div class="em-intro__word"><img src="assets/mark.svg" alt="" width="120" height="124"><span>Ernesto Musca</span></div>');
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    root.classList.add('em-intro', 'has-intro');
    void layer.offsetWidth;
    var timers = [], at = function (ms, fn) { timers.push(setTimeout(fn, ms)); };
    var start = fromClick ? 650 : 80;
    if (fromClick) { layer.classList.remove('is-closed'); at(650, function () { scrollTo({ top: 0, behavior: 'instant' }); }); }
    at(start, function () { layer.classList.add('is-in'); });
    at(start + 650, function () { layer.classList.add('is-lit'); });
    var lift = function () {
      timers.forEach(clearTimeout);
      layer.classList.add('is-in', 'is-lit', 'is-gone');
      root.classList.remove('em-intro');
      setTimeout(function () { layer.remove(); root.classList.remove('has-intro'); introOn = false; }, 950);
    };
    at(start + 650 + 1500, lift);
    layer.addEventListener('click', lift);
    addEventListener('keydown', function k(e) { if (e.key === 'Escape') { removeEventListener('keydown', k); if (introOn) lift(); } });
  }
  if (root.classList.contains('em-intro')) {
    if (/[?&]intro\b/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
    playIntro(false);
  }
  $$('.nav__logo').forEach(function (logo) {
    logo.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      var home = /(^|\/)(index\.html)?$/.test(location.pathname);
      e.preventDefault();
      var b = $('.em-burger[aria-expanded="true"]'); if (b) b.click();
      if (reduced) { if (home) scrollTo({ top: 0, behavior: 'instant' }); else location.href = 'index.html'; return; }
      if (home) { playIntro(true); return; }
      // dalle altre pagine: il sipario copre, poi la home riparte con l'intro intera
      var cover = el('div', 'em-intro__layer is-closed');
      cover.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cover); void cover.offsetWidth; cover.classList.remove('is-closed');
      setTimeout(function () { location.href = 'index.html?intro'; }, 700);
    });
  });

  /* Hero 3D: l'avanzamento dello scroll, esposto come --p per il CSS e per la scena (hero3d.js) */
  var hero = document.getElementById('hero');
  function updateHero() {
    if (!hero) return;
    var r = hero.getBoundingClientRect();
    var p = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
    hero.style.setProperty('--p', p.toFixed(4));
    window.EMheroProgress = p;
  }
  if (hero) setTimeout(function () { document.body.classList.add('is-ready'); }, 60);

  /* Linee: card dai dati, scorrimento orizzontale agganciato allo scroll verticale */
  var linesSection = $('#linee'), track = $('#lines-track'), lineCards = [];
  if (track) {
    data.lines.forEach(function (line) {
      var card = el('a', 'line-card');
      card.href = 'catalogo.html#' + line.id;
      card.innerHTML =
        '<div class="line-media"><img src="' + line.image + '" alt="" width="800" height="1000" loading="lazy"><span class="line-num" aria-hidden="true">' + line.n + '</span></div>' +
        '<div class="line-body"><h3>' + esc(line.title) + '</h3><p class="line-lead">' + esc(line.lead || '') + '</p>' +
        '<div class="line-foot"><span class="line-count">' + countItems(line) + ' prodotti · ' + line.families.length + ' famiglie</span>' +
        '<span class="line-link" aria-hidden="true"><span>→</span></span></div></div>';
      track.appendChild(card); lineCards.push(card);
    });
    var total = data.lines.reduce(function (n, l) { return n + countItems(l); }, 0);
    var end = el('div', 'line-card end');
    end.innerHTML = '<div><h3>Tutto il catalogo in una pagina</h3><p>' + total + ' prodotti, famiglia per famiglia, con ricerca e filtri.</p></div><a class="btn" href="catalogo.html">Apri il catalogo</a>';
    track.appendChild(end);
  }
  var pinLines = false, trackShift = 0, lineTarget = 0, lineCurrent = 0, lineFrame = 0, lineTime = 0, cardCenters = [];
  var count = $('.lines-count b'), bar = $('.lines-bar');
  function paintLines() {
    track.style.transform = 'translate3d(' + (-lineCurrent).toFixed(2) + 'px,0,0)';
    var p = trackShift ? lineCurrent / trackShift : 0;
    if (bar) bar.style.setProperty('--lp', p.toFixed(4));
    if (count) count.textContent = String(Math.min(data.lines.length, 1 + Math.floor(p * data.lines.length * .999))).padStart(2, '0');
    lineCards.forEach(function (c, i) {
      c.style.setProperty('--shift', clamp((cardCenters[i] - lineCurrent - innerWidth / 2) / innerWidth, -1, 1).toFixed(3));
    });
  }
  function animateLines(now) {
    var dt = lineTime ? Math.min(now - lineTime, 64) : 16;
    lineTime = now;
    lineCurrent += (lineTarget - lineCurrent) * (1 - Math.exp(-dt / 75));
    if (Math.abs(lineTarget - lineCurrent) < .15) lineCurrent = lineTarget;
    paintLines();
    if (lineCurrent !== lineTarget) lineFrame = requestAnimationFrame(animateLines);
    else { lineFrame = 0; lineTime = 0; }
  }
  function layoutLines() {
    if (!linesSection || !track) return;
    cancelAnimationFrame(lineFrame); lineFrame = 0; lineTime = 0;
    pinLines = !reduced && innerWidth > 760 && innerHeight > 600;
    linesSection.classList.toggle('lines-native', !pinLines);
    track.style.transform = '';
    if (!pinLines) { linesSection.style.height = ''; return; }
    trackShift = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    cardCenters = lineCards.map(function (c) { return c.offsetLeft + c.offsetWidth / 2; });
    linesSection.style.height = (innerHeight + trackShift) + 'px';
    lineCurrent = lineTarget = clamp(-linesSection.getBoundingClientRect().top, 0, trackShift);
    paintLines();
  }
  function updateLines() {
    if (!linesSection || !pinLines) return;
    var r = linesSection.getBoundingClientRect();
    lineTarget = clamp(-r.top, 0, trackShift);
    // i salti lunghi (ancore, ricerca nella pagina) si fermano subito invece di far scorrere tutta la fila
    if (r.top > 0 || r.bottom < innerHeight || Math.abs(lineTarget - lineCurrent) > innerWidth) { lineCurrent = lineTarget; paintLines(); }
    else if (!lineFrame && lineCurrent !== lineTarget) lineFrame = requestAnimationFrame(animateLines);
  }
  // con la tastiera, la card che riceve il focus viene portata in vista
  if (track) track.addEventListener('focusin', function (e) {
    if (!pinLines) return;
    var card = e.target.closest('.line-card');
    var padL = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    if (card) scrollTo({ top: scrollY + linesSection.getBoundingClientRect().top + clamp(card.offsetLeft - padL, 0, trackShift), behavior: 'auto' });
  });

  /* Marchi: dieci card, con le linee in cui il marchio compare */
  var brandGrid = $('#brand-grid');
  if (brandGrid) {
    data.brands.forEach(function (b) {
      var card = el('a', 'brand-card');
      card.href = 'marchi.html#marchio-' + b.id;
      card.innerHTML =
        '<div class="brand-top"><span>' + esc(b.since) + '</span><span class="brand-dots" aria-hidden="true">' +
        data.lines.map(function (l) { return '<i class="' + (b.lines.indexOf(l.id) >= 0 ? 'on' : '') + '"></i>'; }).join('') + '</span></div>' +
        '<div class="brand-logo">' + (b.logo ? '<img src="' + b.logo + '" alt="" loading="lazy">' : '<span class="brand-wordmark" aria-hidden="true">' + esc(b.name) + '</span>') + '</div>' +
        '<h3 class="brand-name">' + esc(b.name) + '</h3><p class="brand-place">' + esc(b.place) + '</p>';
      brandGrid.appendChild(card);
    });
  }

  /* Menu "Linee": passando su una linea, la scheda a destra mostra la sua foto, il nome e i numeri */
  var menuCard = $('.nav__menu .menu-card');
  if (menuCard) {
    var panel = $('.panel', menuCard), cardTitle = $('.t-card', menuCard), cardLine = $('.t-small', menuCard);
    var base = { img: $('img', panel), title: cardTitle.textContent, line: cardLine.textContent, href: menuCard.getAttribute('href') };
    base.img.classList.add('is-on');
    var pics = {};
    data.lines.forEach(function (l) {
      var img = el('img', 'frame__img');
      img.src = l.image; img.alt = ''; img.loading = 'lazy';
      panel.appendChild(img); pics[l.id] = img;
    });
    var showLine = function (l) {
      var on = l ? pics[l.id] : base.img;
      $$('img', panel).forEach(function (i) { i.classList.toggle('is-on', i === on); });
      cardTitle.textContent = l ? l.title : base.title;
      cardLine.textContent = l ? countItems(l) + ' prodotti · ' + l.families.length + ' famiglie' : base.line;
      menuCard.setAttribute('href', l ? 'catalogo.html#' + l.id : base.href);
    };
    $$('.nav__menu .menu-col a').forEach(function (a) {
      var id = (a.getAttribute('href').split('#')[1] || ''), l = data.lines.filter(function (x) { return x.id === id; })[0];
      if (!l) return;
      a.addEventListener('mouseenter', function () { showLine(l); });
      a.addEventListener('focus', function () { showLine(l); });
    });
    // le foto si caricano la prima volta che il menu si apre, poi il cambio è immediato
    var item = menuCard.closest('.nav__item');
    if (item) {
      item.addEventListener('mouseenter', function () { Object.keys(pics).forEach(function (k) { pics[k].loading = 'eager'; }); }, { once: true });
      item.addEventListener('mouseleave', function () { showLine(null); });
    }
  }

  /* Un solo ciclo per gli effetti legati allo scroll */
  var queued = false;
  function frame() { queued = false; updateHero(); updateLines(); }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', function () { layoutLines(); queue(); });
  addEventListener('load', function () { layoutLines(); queue(); });
  layoutLines(); frame();
  if (document.fonts) document.fonts.ready.then(function () { layoutLines(); queue(); });

  /* Preventivo: le linee come scelte; dal catalogo (index.html?linea=carta#preventivo) arriva già selezionata */
  var chips = $('#form-chips'), form = $('#request-form');
  if (chips) {
    var pre = new URLSearchParams(location.search).get('linea');
    data.lines.concat([{ id: 'completa', title: 'Una fornitura completa', short: 'Fornitura completa' }]).forEach(function (l) {
      var lab = el('label', 'chip');
      lab.innerHTML = '<input type="checkbox" name="linee" value="' + esc(l.title) + '"' + (pre === l.id ? ' checked' : '') + '><span>' + esc(l.short || l.title) + '</span>';
      chips.appendChild(lab);
    });
  }
  // system.js controlla i campi; questo gestore si registra dopo il suo, quindi parte solo se il modulo è valido
  if (form) addEventListener('load', function () {
    form.addEventListener('submit', function (e) {
      if (e.defaultPrevented) return;
      e.preventDefault();
      var fd = new FormData(form), linee = fd.getAll('linee');
      var what = linee.length ? linee.join(', ') : 'Una fornitura per la mia attività';
      var subject = 'Richiesta di preventivo: ' + what;
      var body = 'Buongiorno,\n\nsono ' + fd.get('name') + (fd.get('company') ? ' di ' + fd.get('company') : '') + '.\nMi interessa: ' + what + '.\n\n' + fd.get('message') + '\n\nEmail: ' + fd.get('email') + '\n\nGrazie,\n' + fd.get('name');
      location.href = 'mailto:info@ernestomusca.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      var st = $('[data-form-status]', form);
      if (st) st.textContent = 'Richiesta preparata: completa l’invio nella tua app email. Se non si apre, scrivi a info@ernestomusca.com.';
    });
  });

  /* Contatti: il modulo email è il pannello di partenza; telefono mostra WhatsApp.
     Con il mouse basta passarci sopra, al tocco o al clic si sceglie il pannello. */
  var panels = $('.contact-panels');
  if (panels) {
    var panelLinks = $$('[data-panel]');
    var hoverable = matchMedia('(hover: hover) and (pointer: fine)').matches;
    var showPanel = function (name) {
      panels.dataset.active = name;
      panelLinks.forEach(function (a) { a.classList.toggle('is-active', a.dataset.panel === name); });
      $$('.contact-panels > *').forEach(function (p) {
        var on = (name === 'whatsapp') === p.classList.contains('wa-panel');
        p.setAttribute('aria-hidden', String(!on));
        $$('a, input, textarea, button, select', p).forEach(function (f) { if (on) f.removeAttribute('tabindex'); else f.setAttribute('tabindex', '-1'); });
      });
    };
    panelLinks.forEach(function (a) {
      if (hoverable) a.addEventListener('mouseenter', function () { showPanel(a.dataset.panel); });
      a.addEventListener('click', function (e) {
        // su telefono il primo tocco mostra il pannello; se è già attivo, il link chiama o scrive
        if (!hoverable && panels.dataset.active === a.dataset.panel) return;
        e.preventDefault();
        showPanel(a.dataset.panel);
        if (innerWidth <= 1023) panels.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      });
    });
    showPanel('email');
  }

  /* Il ventaglio in home: cinque carte che avanzano ogni secondo e mostrano, una dopo l'altra, tutte le foto
     delle famiglie del catalogo. Si ferma col mouse sopra o col focus; fermo per chi riduce il movimento. */
  var fan = $('.catalog-cta__deck');
  if (fan && data.lines.length) {
    var pics = [];
    data.lines.forEach(function (l) { l.families.forEach(function (f) { if (f.image) pics.push(f.image); }); });
    var STATES = ['is-out', 'is-left', 'is-center', 'is-right', 'is-next'];
    var next = 0, cards = [];
    fan.innerHTML = '';
    STATES.forEach(function (st, i) {
      var c = el('span', 'catalog-cta__card ' + st);
      var img = new Image(); img.alt = ''; img.width = 1000; img.height = 1250; img.decoding = 'async';
      img.src = pics[(i + pics.length - 1) % pics.length];
      c.appendChild(img); fan.appendChild(c); cards.push({ el: c, s: i });
    });
    next = 4;
    var preload = function (n) { var im = new Image(); im.src = pics[n % pics.length]; };
    preload(next + 1);
    var paused = false, timer = 0;
    var step = function () {
      if (paused || document.hidden) return;
      cards.forEach(function (c) {
        if (c.s === 0) {
          // la carta uscita a sinistra torna in fondo al mazzo, senza animazione, con la foto successiva
          c.s = 4; c.el.classList.add('is-jump');
          next = (next + 1) % pics.length;
          c.el.firstChild.src = pics[next];
          c.el.className = 'catalog-cta__card is-jump ' + STATES[4];
          void c.el.offsetWidth; c.el.classList.remove('is-jump');
          preload(next + 1);
        } else {
          c.s -= 1;
          c.el.className = 'catalog-cta__card ' + STATES[c.s];
        }
      });
    };
    if (!reduced) timer = setInterval(step, 1000);
    fan.addEventListener('mouseenter', function () { paused = true; });
    fan.addEventListener('mouseleave', function () { paused = false; });
    fan.addEventListener('focus', function () { paused = true; });
    fan.addEventListener('blur', function () { paused = false; });
  }

  /* Menu burger: si apre a tutto schermo; al passaggio o al tocco di una voce cambia la frase a lato */
  var burger = $('.em-burger'), emMenu = $('#em-menu');
  if (burger && emMenu) {
    var desc = $('.em-menu__desc', emMenu), base = desc.textContent, swapT = 0;
    // le foto in alto a destra: una per voce, cambia con la voce indicata
    var MENU_PICS = { 'index.html': 'assets/00_hero.webp', 'catalogo.html': 'assets/famiglie/detergenza-4.webp', 'marchi.html': 'assets/famiglie/carta-1.webp', 'index.html#azienda': 'assets/07_magazzino.webp' }; // Preventivo resta senza foto
    var picsBox = el('div', 'em-menu__pics'), picFor = {};
    picsBox.setAttribute('aria-hidden', 'true');
    $$('.em-link', emMenu).forEach(function (a) {
      var src = MENU_PICS[a.getAttribute('href')]; if (!src) return;
      var im = new Image(); im.alt = ''; im.decoding = 'async'; im.loading = 'lazy'; im.src = src;
      picsBox.appendChild(im); picFor[a.getAttribute('href')] = im;
    });
    $('.em-menu__side', emMenu).insertBefore(picsBox, desc);
    // su pc, sotto le voci: il logo e i due modi di chiedere un preventivo (il bottone in alto si nasconde a menu aperto)
    var navLinks = $('.em-menu__links', emMenu), menuMain = el('div', 'em-menu__main');
    navLinks.parentNode.insertBefore(menuMain, navLinks); menuMain.appendChild(navLinks);
    var menuFoot = el('div', 'em-menu__foot',
      '<div class="em-menu__brand"><img src="assets/mark.svg" alt="" width="44" height="45"><span>Ernesto Musca</span></div>' +
      '<div class="em-menu__ctas">' +
        '<a class="btn btn--primary" href="index.html#preventivo">Richiedi un preventivo</a>' +
        '<a class="btn btn-wa" href="https://wa.me/393246029841?text=Buongiorno%20Filippo%2C%20vorrei%20un%20preventivo%20per%20" target="_blank" rel="noopener"><span class="wa-dot" aria-hidden="true"></span>Preventivo su WhatsApp</a>' +
      '</div>');
    menuMain.appendChild(menuFoot);
    menuFoot.addEventListener('click', function (e) { if (e.target.closest('a') && burger.getAttribute('aria-expanded') === 'true') burger.click(); });
    var curLink = $('.em-link[aria-current]', emMenu) || $('.em-link', emMenu);
    var showPic = function (a) { var on = picFor[a.getAttribute('href')]; picsBox.classList.toggle('is-empty', !on); $$('img', picsBox).forEach(function (im) { im.classList.toggle('is-on', im === on); }); };
    showPic(curLink);
    var setDesc = function (t) {
      if (desc.textContent === t) return;
      clearTimeout(swapT); desc.classList.add('is-swapping');
      swapT = setTimeout(function () { desc.textContent = t; desc.classList.remove('is-swapping'); }, reduced ? 0 : 180);
    };
    var openMenu = function (open) {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu');
      $('.em-burger__label', burger).textContent = open ? 'Chiudi' : 'Menu';
      root.classList.toggle('em-menu-open', open);
      if (open) {
        emMenu.hidden = false;
        void emMenu.offsetWidth; // il menu appare prima di animarsi, senza dipendere dal prossimo fotogramma
        emMenu.classList.add('is-open');
        setTimeout(function () { var f = $('.em-link', emMenu); if (f) f.focus({ preventScroll: true }); }, reduced ? 0 : 350);
      } else {
        emMenu.classList.remove('is-open');
        setTimeout(function () { if (!emMenu.classList.contains('is-open')) emMenu.hidden = true; }, reduced ? 0 : 700);
      }
    };
    burger.addEventListener('click', function () { openMenu(burger.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { openMenu(false); burger.focus(); } });
    $$('.em-link', emMenu).forEach(function (a) {
      var show = function () { $$('.em-link', emMenu).forEach(function (x) { x.classList.toggle('is-on', x === a); }); setDesc(a.dataset.desc); showPic(a); };
      a.addEventListener('mouseenter', show);
      a.addEventListener('focus', show);
      a.addEventListener('touchstart', show, { passive: true });
      a.addEventListener('click', function () { openMenu(false); });
    });
    $('.em-menu__links', emMenu).addEventListener('mouseleave', function () { $$('.em-link', emMenu).forEach(function (x) { x.classList.remove('is-on'); }); setDesc(base); showPic(curLink); });
  }

  /* Pagine legali: nell'indice resta segnata la sezione che si sta leggendo */
  var toc = $$('.legal-toc a');
  if (toc.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        toc.forEach(function (a) { a.classList.toggle('is-current', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    $$('.legal-section').forEach(function (s) { io.observe(s); });
  }
})();
