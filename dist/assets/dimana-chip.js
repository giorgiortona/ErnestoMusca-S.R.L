/* Dimana · chip firma: ingresso + giro del tilt quando il footer è in vista. Autonomo, nessuna dipendenza. */
(function () {
  var chip = document.querySelector('[data-dm-chip]');
  if (!chip) return;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  document.documentElement.classList.add('dm-js');
  var timer = null, raf = 0;
  function reset() { cancelAnimationFrame(raf); chip.style.removeProperty('--x'); chip.style.removeProperty('--y'); }
  function sweep() {
    if (reduced && reduced.matches) return;
    reset();
    chip.classList.add('is-live');
    var t0 = null, dur = 2600;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur), a = p * Math.PI * 2, k = 1 - p * p;
      chip.style.setProperty('--x', (2 + Math.sin(a) * 2 * k).toFixed(2));
      chip.style.setProperty('--y', (2 + Math.cos(a + 0.8) * 1.6 * k).toFixed(2));
      if (p < 1) raf = requestAnimationFrame(step);
      else { reset(); if (!chip.matches(':hover')) chip.classList.remove('is-live'); }
    }
    raf = requestAnimationFrame(step);
  }
  chip.addEventListener('mouseenter', function () { reset(); chip.classList.remove('is-live'); });
  chip.addEventListener('focus', function () { chip.classList.add('is-live'); });
  chip.addEventListener('blur', function () { chip.classList.remove('is-live'); });
  if (!('IntersectionObserver' in window)) { chip.classList.add('is-in'); return; }
  var wasIn = false;
  new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      if (e.isIntersecting && !wasIn) { wasIn = true; chip.classList.add('is-in'); clearTimeout(timer); timer = setTimeout(sweep, 350); }
      else if (!e.isIntersecting && wasIn) { wasIn = false; clearTimeout(timer); reset(); chip.classList.remove('is-in', 'is-live'); }
    });
  }, { threshold: 0.6 }).observe(chip);
})();
