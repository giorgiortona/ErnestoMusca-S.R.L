/* Ernesto Musca — lo script del sito. Validazione del modulo, barra azioni e momenti sono di assets/system.js. */
(function () {
  'use strict';
  var root = document.documentElement;
  var data = window.EM || { lines: [], brands: [] };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var el = function (tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var brandById = {};
  data.brands.forEach(function (b) { brandById[b.id] = b; });
  window.EMutil = { esc: esc, brandById: brandById };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  // la versione leggera di una foto: assets/01_detergenza.webp?v=3 → assets/01_detergenza-600.webp?v=3
  var small = function (src) { return src.replace(/\.webp(\?.*)?$/, '-600.webp$1'); };
  // testo chiaro o scuro sopra un colore, secondo la sua luminanza
  var inkOn = function (hex) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .3 ? '#15120f' : '#ffffff';
  };

  /* Hero 3D: l'avanzamento dello scroll, esposto come --p per il CSS e per la scena (hero3d.js) */
  var hero = document.getElementById('hero');
  function updateHero() {
    if (!hero) return;
    var r = hero.getBoundingClientRect();
    var p = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
    hero.style.setProperty('--p', p.toFixed(4));
    // c0: il marchio da solo; c1: il titolo; c2: la seconda frase
    var s = function (a, b) { return clamp((p - a) / (b - a), 0, 1); };
    var sm = function (k) { return k * k * (3 - 2 * k); };
    hero.style.setProperty('--c0', (1 - s(.01, .06)).toFixed(3));
    hero.style.setProperty('--c1', (sm(s(.16, .28)) * (1 - sm(s(.56, .64)))).toFixed(3));
    hero.style.setProperty('--c2', (sm(s(.68, .8))).toFixed(3));
    window.EMheroProgress = p;
  }
  if (hero) setTimeout(function () { document.body.classList.add('is-ready'); }, 60);

  /* Linee: sei schede grandi in fila. Il clic su una scheda la porta avanti (quella attiva passa alla successiva),
     le frecce e lo scorrimento col dito fanno lo stesso. Il catalogo si apre solo dal bottone sotto. */
  var lx = $('#linee'), track = $('#lx-track');
  if (lx && track && data.lines.length) {
    var N = data.lines.length, cur = 0;
    var count = $('.lx-count b', lx), lead = $('#lx-lead'), link = $('#lx-link');
    data.lines.forEach(function (l, i) {
      var li = el('li', 'lx-card');
      li.setAttribute('aria-roledescription', 'scheda');
      li.setAttribute('aria-label', (i + 1) + ' di ' + N + ': ' + l.title);
      li.innerHTML = '<button type="button" class="lx-hit" aria-label="' + esc(l.title) + ', mostra la linea successiva">' +
        '<span class="lx-pic"><img src="' + l.image + '" srcset="' + small(l.image) + ' 600w, ' + l.image + ' 1000w" sizes="(max-width: 760px) 74vw, min(36vw, 46vh)" alt="" width="1000" height="1250" decoding="async"' + (i > 1 ? ' loading="lazy"' : '') + '></span>' +
        '<span class="lx-title"><span class="lx-n">' + l.n + '</span>' + esc(l.title) + '</span></button>';
      track.appendChild(li);
    });
    var cards = $$('.lx-card', track);
    var go = function (i) {
      cur = (i + N) % N;
      var c = cards[cur], first = cards[0];
      track.style.transform = 'translate3d(' + (-(c.offsetLeft - first.offsetLeft)) + 'px,0,0)';
      cards.forEach(function (x, k) { x.classList.toggle('is-on', k === cur); x.classList.toggle('is-past', k < cur); x.setAttribute('aria-hidden', String(k !== cur)); });
      count.textContent = pad(cur + 1);
      lead.textContent = data.lines[cur].lead || '';
      link.href = 'catalogo.html#' + data.lines[cur].id;
      link.textContent = 'Vedi ' + data.lines[cur].short + ' nel catalogo';
    };
    track.addEventListener('click', function (e) {
      var card = e.target.closest('.lx-card'); if (!card) return;
      var i = cards.indexOf(card);
      go(i === cur ? cur + 1 : i);
    });
    $$('.lx-btn', lx).forEach(function (b) { b.addEventListener('click', function () { go(cur + +b.dataset.dir); }); });
    lx.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { go(cur + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(cur - 1); e.preventDefault(); }
    });
    // col dito: uno scorrimento di lato cambia scheda (e non diventa un clic)
    var sx = 0, sy = 0, swiped = false;
    track.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; swiped = false; });
    track.addEventListener('pointerup', function (e) {
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; go(cur + (dx < 0 ? 1 : -1)); }
    });
    track.addEventListener('click', function (e) { if (swiped) { e.stopImmediatePropagation(); swiped = false; } }, true);
    addEventListener('resize', function () { track.classList.add('is-jump'); go(cur); void track.offsetWidth; track.classList.remove('is-jump'); });
    go(0);
  }

  /* Marchi: scroll ibrido. Ogni marchio è una schermata del suo colore; tra un marchio e il successivo cambia il modo
     in cui si passa: il parallelepipedo che gira (verso l'alto, di lato, verso il basso) si alterna a transizioni
     piane (cerchio, carte impilate, apertura dal centro, taglio diagonale, zoom). Bastano due facce: quella del
     marchio corrente e quella del successivo. Ogni marchio resta fermo un po' prima di cambiare. */
  var bx = $('#marchi'), prism = $('#bx-prism');
  var bxFaces = [], bxPos = 0, bxTarget = 0, bxFrame = 0, bxW = 0, bxH = 0;
  var B = data.brands.length;
  // la transizione di ogni passaggio, nell'ordine (poi si ricomincia)
  var TURNS = ['cubeUp', 'circle', 'stack', 'cubeRight', 'doors', 'diagonal', 'cubeDown', 'zoom', 'cubeLeft'];
  function fillFace(f, i) {
    if (f.i === i) return; f.i = i;
    var b = data.brands[i];
    f.el.style.setProperty('--c', b.color || '#15120f');
    f.el.style.setProperty('--ink', inkOn(b.color || '#15120f'));
    f.n.textContent = pad(i + 1) + ' / ' + pad(B);
    f.name.textContent = b.name;
    f.what.textContent = b.what || '';
    f.more.href = 'marchi.html#marchio-' + b.id;
    f.more.textContent = 'Scopri ' + b.name;
    f.img.src = b.photo || '';
    f.logo.innerHTML = b.logo ? '<img src="' + b.logo + '" alt="">' : '<b>' + esc(b.name) + '</b>';
  }
  if (bx && prism && B) {
    bx.style.setProperty('--n', B);
    for (var k = 0; k < 2; k++) {
      var face = el('div', 'bx-face',
        '<div class="wrap bx-inner"><div class="bx-copy"><p class="bx-n"></p><h3 class="bx-name"></h3><p class="bx-what"></p><a class="bx-more" href="marchi.html"></a></div>' +
        '<figure class="bx-pic"><img alt="" width="1000" height="1250" decoding="async"><span class="bx-logo"></span></figure></div><div class="bx-shade" aria-hidden="true"></div>');
      prism.appendChild(face);
      bxFaces.push({ el: face, i: -1, inner: $('.bx-inner', face), copy: $('.bx-copy', face), n: $('.bx-n', face), name: $('.bx-name', face), what: $('.bx-what', face), more: $('.bx-more', face), img: $('.bx-pic img', face), logo: $('.bx-logo', face), shade: $('.bx-shade', face) });
    }
    // le foto dei marchi si caricano e si decodificano quando la sezione si avvicina
    var warm = function () { data.brands.forEach(function (b) { if (b.photo) { var im = new Image(); im.src = b.photo; if (im.decode) im.decode().catch(function () {}); } }); };
    if ('IntersectionObserver' in window) { var wo = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { warm(); wo.disconnect(); } }, { rootMargin: '600px' }); wo.observe(bx); } else warm();
  }
  function measureBrands() { if (!prism) return; bxW = prism.offsetWidth; bxH = prism.offsetHeight; }
  // azzera gli stili scritti dal fotogramma precedente: ogni transizione parte da una faccia pulita
  function resetFace(fc) {
    var s = fc.el.style; s.transform = ''; s.clipPath = ''; s.opacity = ''; s.zIndex = ''; s.boxShadow = ''; s.borderRadius = ''; s.visibility = '';
    fc.copy.style.transform = ''; fc.copy.style.opacity = ''; fc.shade.style.opacity = '0';
  }
  function paintBrands() {
    var i = Math.min(B - 1, Math.floor(bxPos)), f = bxPos - i;
    if (i >= B - 1) { i = B - 1; f = 0; }
    // la faccia che ha già il marchio corrente resta quella davanti: niente foto ricaricate al cambio
    var cur = bxFaces[0].i === i ? bxFaces[0] : bxFaces[1].i === i ? bxFaces[1] : bxFaces[0];
    var nxt = cur === bxFaces[0] ? bxFaces[1] : bxFaces[0];
    fillFace(cur, i); if (i < B - 1) fillFace(nxt, i + 1);
    resetFace(cur); resetFace(nxt);
    prism.style.transform = '';
    var kind = TURNS[i % TURNS.length];
    // il 3D serve solo al parallelepipedo: nelle transizioni piane conta l'ordine delle facce (z-index)
    prism.style.transformStyle = kind.indexOf('cube') === 0 && f > 0 ? 'preserve-3d' : 'flat';
    var sm = function (a, b) { var k = clamp((f - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    var dark = function (a) { return Math.min(.75, (1 - Math.cos(a * Math.PI / 2)) * .9).toFixed(3); };
    var ns = nxt.el.style, cs = cur.el.style;
    if (f <= 0 || i >= B - 1) {
      ns.visibility = 'hidden';
    } else if (kind.indexOf('cube') === 0) {
      // il parallelepipedo: la faccia nuova sta sul lato da cui arriva, il solido gira di 90°
      var X = kind === 'cubeUp' || kind === 'cubeDown';
      var sign = kind === 'cubeUp' || kind === 'cubeLeft' ? 1 : -1;
      var half = (X ? bxH : bxW) / 2, ang = f * 90 * sign;
      var sc = reduced ? 1 : 1 - (X ? .16 : .22) * Math.sin(Math.PI * f);
      prism.style.transform = 'translateZ(' + (-half) + 'px) scale(' + sc.toFixed(4) + ') rotate' + (X ? 'X' : 'Y') + '(' + ang.toFixed(3) + 'deg)';
      cs.transform = 'translateZ(' + half + 'px)';
      ns.transform = 'rotate' + (X ? 'X' : 'Y') + '(' + (-90 * sign) + 'deg) translateZ(' + half + 'px)';
      cur.shade.style.opacity = dark(f); nxt.shade.style.opacity = dark(1 - f);
    } else {
      // transizioni piane: il nuovo marchio sta sopra e si rivela, il vecchio arretra e si scurisce sotto
      ns.zIndex = 2; cs.zIndex = 1;
      cur.shade.style.opacity = (sm(0, 1) * .55).toFixed(3);
      var rise = 1 - sm(.35, 1);   // il testo del nuovo marchio sale con un po' di ritardo
      nxt.copy.style.transform = 'translateY(' + (rise * 56).toFixed(1) + 'px)';
      nxt.copy.style.opacity = (1 - rise).toFixed(3);
      var phone = innerWidth <= 900;
      if (kind === 'circle') {
        // un cerchio che si apre dal centro della foto
        var R = sm(0, 1) * Math.hypot(bxW, bxH) * 1.05;
        ns.clipPath = 'circle(' + R.toFixed(1) + 'px at ' + (phone ? '50% 68%' : '74% 50%') + ')';
        cs.transform = 'scale(' + (1 - .06 * sm(0, 1)).toFixed(4) + ')';
      } else if (kind === 'stack') {
        // il nuovo sale da sotto come una carta sopra la precedente, che arretra
        var up = 1 - sm(0, 1);
        ns.transform = 'translateY(' + (up * 100).toFixed(2) + '%)';
        ns.borderRadius = (up * 40).toFixed(1) + 'px ' + (up * 40).toFixed(1) + 'px 0 0';
        ns.boxShadow = '0 -30px 80px rgba(0,0,0,' + (.5 * up).toFixed(3) + ')';
        cs.transform = 'scale(' + (1 - .1 * sm(0, 1)).toFixed(4) + ') translateY(' + (-4 * sm(0, 1)).toFixed(2) + '%)';
        cs.borderRadius = (sm(0, 1) * 40).toFixed(1) + 'px';
      } else if (kind === 'doors') {
        // si apre dal centro verso l'alto e il basso, come due ante
        var g = ((1 - sm(0, 1)) * 50).toFixed(2);
        ns.clipPath = 'inset(' + g + '% 0 ' + g + '% 0)';
        cs.transform = 'scale(' + (1 + .06 * sm(0, 1)).toFixed(4) + ')';
      } else if (kind === 'diagonal') {
        // un taglio obliquo che attraversa lo schermo da sinistra
        var x = sm(0, 1) * 140;
        ns.clipPath = 'polygon(0 0, ' + x.toFixed(2) + '% 0, ' + (x - 40).toFixed(2) + '% 100%, 0 100%)';
        cs.transform = 'translateX(' + (8 * sm(0, 1)).toFixed(2) + '%)';
      } else if (kind === 'zoom') {
        // il vecchio si ingrandisce e svanisce, il nuovo arriva da dietro
        ns.zIndex = 1; cs.zIndex = 2;
        cs.transform = 'scale(' + (1 + .35 * sm(0, 1)).toFixed(4) + ')';
        cs.opacity = (1 - sm(.05, .55)).toFixed(3);
        cur.shade.style.opacity = '0';
        ns.transform = 'scale(' + (.86 + .14 * sm(0, 1)).toFixed(4) + ')';
        nxt.shade.style.opacity = ((1 - sm(0, 1)) * .5).toFixed(3);
      }
    }
    var front = f < .5 ? cur : nxt;
    bxFaces.forEach(function (fc) { var on = fc === front; fc.el.setAttribute('aria-hidden', String(!on)); fc.more.tabIndex = on ? 0 : -1; });
    bx.style.setProperty('--bp', (bxPos / Math.max(1, B - 1)).toFixed(4));
  }
  function animateBrands() {
    bxPos += (bxTarget - bxPos) * .12;
    if (Math.abs(bxTarget - bxPos) < .0008) bxPos = bxTarget;
    paintBrands();
    bxFrame = bxPos !== bxTarget ? requestAnimationFrame(animateBrands) : 0;
  }
  function updateBrands() {
    if (!bx || !bxFaces.length) return;
    var r = bx.getBoundingClientRect();
    var raw = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1) * (B - 1);
    var i = Math.min(B - 2, Math.floor(raw)), f = raw - i;
    var t = clamp((f - .25) / .6, 0, 1); t = t * t * (3 - 2 * t);   // fermo, poi gira, poi fermo
    bxTarget = raw >= B - 1 ? B - 1 : i + t;
    if (reduced) { bxPos = Math.round(bxTarget); paintBrands(); return; }
    // un salto lungo (un'ancora, il tasto Fine) arriva subito, senza far girare tutte le facce
    if (Math.abs(bxTarget - bxPos) > 1.5) { bxPos = bxTarget; paintBrands(); return; }
    if (!bxFrame) bxFrame = requestAnimationFrame(animateBrands);
  }
  if (prism) { measureBrands(); addEventListener('resize', function () { measureBrands(); paintBrands(); }); paintBrands(); }

  /* Azienda: la foto si allarga appena entra, il testo sale */
  var az = $('#azienda');
  function updateAz() {
    if (!az || reduced) return;
    var r = az.getBoundingClientRect();
    az.style.setProperty('--ap', clamp(1 - r.top / innerHeight, 0, 1).toFixed(3));
  }

  /* Un solo ciclo per gli effetti legati allo scroll */
  var queued = false;
  function frame() { queued = false; updateHero(); updateBrands(); updateAz(); }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  frame();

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

  /* Menu aperto su pc: la sfumatura rossa del pannello segue il cursore, morbida, e si ferma quando lo raggiunge */
  var menuGlow = $('#em-menu');
  if (menuGlow && matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced) {
    var mgx = innerWidth * .7, mgy = innerHeight * .4, mtx = mgx, mty = mgy, mgFrame = 0;
    var mgStep = function () {
      mgx += (mtx - mgx) * .1; mgy += (mty - mgy) * .1;
      menuGlow.style.setProperty('--mx', mgx.toFixed(1) + 'px'); menuGlow.style.setProperty('--my', mgy.toFixed(1) + 'px');
      mgFrame = Math.abs(mtx - mgx) + Math.abs(mty - mgy) > .5 ? requestAnimationFrame(mgStep) : 0;
    };
    menuGlow.addEventListener('pointermove', function (e) {
      mtx = e.clientX; mty = e.clientY;
      if (!mgFrame) mgFrame = requestAnimationFrame(mgStep);
    }, { passive: true });
  }

  /* Menu: si apre a tutto schermo con le voci grandi; Esc o un clic su una voce lo chiude */
  var burger = $('.em-burger'), emMenu = $('#em-menu');
  if (burger && emMenu) {
    var openMenu = function (open) {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu');
      $('.em-burger__label', burger).textContent = open ? 'Chiudi' : 'Menu';
      root.classList.toggle('em-menu-open', open);
      if (open) {
        emMenu.hidden = false;
        void emMenu.offsetWidth;
        emMenu.classList.add('is-open');
        setTimeout(function () { var f = $('.em-link', emMenu); if (f) f.focus({ preventScroll: true }); }, reduced ? 0 : 350);
      } else {
        emMenu.classList.remove('is-open');
        setTimeout(function () { if (!emMenu.classList.contains('is-open')) emMenu.hidden = true; }, reduced ? 0 : 600);
      }
    };
    burger.addEventListener('click', function () { openMenu(burger.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { openMenu(false); burger.focus(); } });
    $$('a', emMenu).forEach(function (a) { a.addEventListener('click', function () { openMenu(false); }); });

    // su pc: sopra il bottone, un riquadro che cambia passando sulle voci (Preventivo resta senza immagine).
    // Home: il marchio in 3D dell'apertura; Catalogo: cucina e ristorazione; Marchi: le facce del parallelepipedo, una al secondo
    var menuSide = $('.em-menu__side', emMenu);
    if (menuSide) {
      var picsBox = el('div', 'em-menu__pics'), slidesFor = {};
      picsBox.setAttribute('aria-hidden', 'true');
      var addSlide = function (href, html, cls) {
        var s = el('div', 'em-menu__slide' + (cls ? ' ' + cls : ''), html);
        picsBox.appendChild(s); (slidesFor[href] = slidesFor[href] || []).push(s);
      };
      var pic = function (src) { return '<img src="' + src + '" alt="" decoding="async" loading="lazy">'; };
      addSlide('index.html', pic('assets/menu-logo-3d.webp'), 'is-mark');
      addSlide('catalogo.html', pic('assets/famiglie/detergenza-7.webp'));
      data.brands.forEach(function (b) {
        addSlide('marchi.html', pic(b.photo) + '<span class="em-menu__brand-logo">' + (b.logo ? '<img src="' + b.logo + '" alt="" loading="lazy">' : '<b>' + esc(b.name) + '</b>') + '</span>');
        picsBox.lastChild.style.setProperty('--c', b.color || '#15120f');
      });
      addSlide('index.html#azienda', pic('assets/07_magazzino-800.webp'));
      menuSide.insertBefore(picsBox, menuSide.firstChild);
      var curLink = $('.em-link[aria-current]', emMenu) || $('.em-link', emMenu);
      var cycleT = 0;
      var setOn = function (s) {
        picsBox.classList.toggle('is-empty', !s);
        picsBox.classList.toggle('is-mark', !!s && s.classList.contains('is-mark'));
        $$('.em-menu__slide', picsBox).forEach(function (x) { x.classList.toggle('is-on', x === s); });
      };
      var showPic = function (a) {
        var list = slidesFor[a.getAttribute('href')] || [], k = 0;
        clearInterval(cycleT);
        setOn(list[0]);
        // più immagini per la stessa voce (i marchi): si alternano ogni secondo finché il cursore resta lì
        if (list.length > 1 && !reduced) cycleT = setInterval(function () { k = (k + 1) % list.length; setOn(list[k]); }, 1000);
      };
      showPic(curLink); clearInterval(cycleT);
      // le immagini si caricano appena si apre il menu, così il cambio è immediato
      burger.addEventListener('click', function () { $$('img', picsBox).forEach(function (im) { im.loading = 'eager'; }); }, { once: true });
      $$('.em-link', emMenu).forEach(function (a) {
        var show = function () { showPic(a); };
        a.addEventListener('mouseenter', show);
        a.addEventListener('focus', show);
      });
      $('.em-menu__links', emMenu).addEventListener('mouseleave', function () { showPic(curLink); clearInterval(cycleT); });
      burger.addEventListener('click', function () { if (burger.getAttribute('aria-expanded') !== 'true') clearInterval(cycleT); });
    }
  }

  /* Telefono: la barra "Richiedi un preventivo" si toglie quando il modulo o il footer sono sullo schermo */
  var barOff = $$('#preventivo, .site-footer');
  if (barOff.length && 'IntersectionObserver' in window) {
    var onScreen = [];
    var bo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var k = onScreen.indexOf(e.target);
        if (e.isIntersecting && k < 0) onScreen.push(e.target);
        if (!e.isIntersecting && k >= 0) onScreen.splice(k, 1);
      });
      root.classList.toggle('em-bar-off', onScreen.length > 0);
    }, { threshold: .05 });
    barOff.forEach(function (n) { bo.observe(n); });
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
